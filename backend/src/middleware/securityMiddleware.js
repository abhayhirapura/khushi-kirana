import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env.js';
import { sanitizeMongoPayload } from '../utils/sanitize.js';
import RateLimitBucket from '../models/RateLimitBucket.js';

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

/**
 * MongoDB-backed persistent rate limiter surviving container sleeps/restarts on Render Free.
 */
export function createPersistentRateLimiter({
  keyPrefix,
  windowMs = 15 * 60 * 1000,
  max = 20,
  testMax = 5000,
  keyGenerator = (req) => req.ip || 'unknown',
  message = 'Too many requests. Please wait a few minutes before retrying.'
}) {
  return async (req, res, next) => {
    try {
      const configuredTestMax = req.headers['x-test-rate-limit-max'] && config.nodeEnv === 'test'
        ? Number(req.headers['x-test-rate-limit-max'])
        : null;
      const limit = Number.isFinite(configuredTestMax) && configuredTestMax > 0
        ? configuredTestMax
        : (config.nodeEnv === 'test' ? testMax : max);

      const rawId = String(keyGenerator(req) || req.ip || 'unknown').toLowerCase().slice(0, 120);
      const bucketKey = `${keyPrefix}:${rawId}`;
      const now = Date.now();
      const nextReset = new Date(now + windowMs);

      let bucket = await RateLimitBucket.findOneAndUpdate(
        { key: bucketKey, resetAt: { $gt: new Date(now) } },
        { $inc: { count: 1 } },
        { new: true }
      );
      if (!bucket) {
        bucket = await RateLimitBucket.findOneAndUpdate(
          { key: bucketKey },
          { $set: { count: 1, resetAt: nextReset } },
          { upsert: true, new: true }
        );
      }

      if (bucket.count > limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt.getTime() - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSeconds));
        return res.status(429).json({ message, retryAfterSeconds });
      }
      return next();
    } catch {
      return next();
    }
  };
}
