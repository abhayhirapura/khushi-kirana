import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env.js';
import { sanitizeMongoPayload } from '../utils/sanitize.js';

export const securityHeaders = helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  hsts: config.nodeEnv === 'production' ? undefined : false
});

export function noSqlSanitizer(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeMongoPayload(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = sanitizeMongoPayload(req.query);
    for (const k of Object.keys(req.query)) {
      if (!(k in cleanQuery)) delete req.query[k];
      else req.query[k] = cleanQuery[k];
    }
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeMongoPayload(req.params);
  }
  next();
}

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.nodeEnv === 'test' ? 10000 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again in a few minutes.' }
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.nodeEnv === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please wait 15 minutes.' }
});

export const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Validation failed',
      errors: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    });
  }
  req.body = parsed.data;
  next();
};
