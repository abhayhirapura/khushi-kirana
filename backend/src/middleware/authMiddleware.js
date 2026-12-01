import jwt from 'jsonwebtoken';
import User, { ADMIN_ROLES, ROLE_PERMISSIONS } from '../models/User.js';
import { config } from '../config/env.js';

function extractBearerToken(req) {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    const parts = req.headers.authorization.split(' ');
    if (parts.length === 2 && parts[1]) return parts[1];
  }
  return null;
}

export const protect = async (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(decoded.id).select('-password -otpHash -twoFactorSecret');
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Not authorized, account inactive or not found' });
    }
    if (user.isBlocked) {
      return res.status(403).json({ message: 'Your account has been restricted by store management.' });
    }
    if ((user.tokenVersion || 0) !== (decoded.tv || 0)) {
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }
    req.user = user;
    req.authClaims = decoded;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};

export const optionalAuth = async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(decoded.id).select('-password -otpHash -twoFactorSecret');
    if (user && user.isActive && !user.isBlocked && (user.tokenVersion || 0) === (decoded.tv || 0)) {
      req.user = user;
      req.authClaims = decoded;
    }
  } catch {
    // Ignore invalid optional token for public endpoints
  }
  next();
};

export const requireRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Not authorized' });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Access denied, insufficient role privileges' });
  }
  return next();
};

export const requireAdminSession = (req, res, next) => {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role)) {
    return res.status(403).json({ message: 'Access denied, shopkeeper/admin account required' });
  }
  if (!req.authClaims?.adm) {
    return res.status(403).json({ message: 'Admin portal authentication required' });
  }
  if (req.user.twoFactorEnabled && !req.authClaims?.tfa) {
    return res.status(403).json({ message: 'Two-factor authentication verification required', requires2FA: true });
  }
  return next();
};

export const requirePermission = (permission) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Not authorized' });
  }
  const rolePerms = ROLE_PERMISSIONS[req.user.role] || [];
  const customPerms = req.user.permissions || [];
  if (rolePerms.includes('*') || rolePerms.includes(permission) || customPerms.includes(permission)) {
    return next();
  }
  return res.status(403).json({ message: `Access denied, missing permission: ${permission}` });
};

// Backwards-compatible aliases
export const admin = (req, res, next) => requireAdminSession(req, res, next);
export const delivery = requireRoles('delivery', 'owner', 'admin', 'staff');
