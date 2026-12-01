import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

const generateToken = (user, { twoFactorVerified = false, isAdminSession = false } = {}) => {
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      tv: user.tokenVersion || 0,
      tfa: twoFactorVerified,
      adm: isAdminSession
    },
    config.jwtSecret,
    {
      expiresIn: isAdminSession ? config.adminJwtExpiresIn : config.jwtExpiresIn
    }
  );
};

export default generateToken;
