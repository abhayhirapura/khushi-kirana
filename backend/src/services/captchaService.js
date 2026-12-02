import crypto from 'crypto';
import { config } from '../config/env.js';
import RateLimitBucket from '../models/RateLimitBucket.js';

const ALLOWED_CHALLENGE_ACTIONS = new Set([
  'register',
  'send_email_verification',
  'forgot_password',
  'checkout'
]);

function getChallengeHmacSecret() {
  return String(process.env.MOBILE_CHALLENGE_SECRET || config.jwtSecret || '').trim();
}

function signChallengePayload(encodedPayload) {
  return crypto
    .createHmac('sha256', getChallengeHmacSecret())
    .update(encodedPayload)
    .digest('hex');
}

/**
 * Issue a short-lived (2-minute), single-use cryptographic PoW challenge for native mobile requests.
 * Stored atomically in MongoDB so nonces can never be replayed, and bound to a specific action.
 */
export async function issueMobileClientChallenge({ action = 'checkout', req }) {
  const cleanAction = String(action || '').trim();
  if (!ALLOWED_CHALLENGE_ACTIONS.has(cleanAction)) {
    throw Object.assign(new Error('Unsupported challenge action'), { statusCode: 400 });
  }
  if (req?.headers?.origin) {
    throw Object.assign(
      new Error('Browser origins must use web verification instead of mobile challenge'),
      { statusCode: 403 }
    );
  }
  if (!getChallengeHmacSecret()) {
    throw Object.assign(new Error('Challenge signing secret missing'), { statusCode: 503 });
  }

  const nonce = crypto.randomBytes(16).toString('hex');
  const prefix = '000';
  const expiresAt = new Date(Date.now() + 120 * 1000);

  await RateLimitBucket.create({
    key: `mobile_challenge:${nonce}`,
    count: 0,
    resetAt: expiresAt
  });

  const payload = {
    nonce,
    action: cleanAction,
    prefix,
    exp: expiresAt.getTime()
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signChallengePayload(encodedPayload);

  return {
    challengeToken: `${encodedPayload}.${sig}`,
    nonce,
    action: cleanAction,
    prefix,
    expiresAt: expiresAt.toISOString()
  };
}

async function verifyMobileChallenge({ mobileChallenge, action, req }) {
  if (req?.headers?.origin) {
    throw Object.assign(
      new Error('Web browser requests must complete Cloudflare Turnstile verification.'),
      { statusCode: 403 }
    );
  }
  const tokenStr = String(mobileChallenge?.challengeToken || '').trim();
  const solution = String(mobileChallenge?.solution ?? '').trim();
  if (!tokenStr || !solution || !tokenStr.includes('.')) {
    throw Object.assign(
      new Error('Missing cryptographic anti-abuse challenge solution. Please update or retry from the Khushi Kirana app.'),
      { statusCode: 403 }
    );
  }

  const [encodedPayload, sigHex] = tokenStr.split('.');
  const expectedSigHex = signChallengePayload(encodedPayload);
  const sigBuf = Buffer.from(sigHex, 'utf8');
  const expectedBuf = Buffer.from(expectedSigHex, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw Object.assign(new Error('Invalid mobile security challenge signature.'), { statusCode: 403 });
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    throw Object.assign(new Error('Malformed mobile security challenge.'), { statusCode: 403 });
  }

  if (!payload?.nonce || !payload?.exp || Date.now() > Number(payload.exp)) {
    throw Object.assign(new Error('Mobile security challenge expired. Please try again.'), { statusCode: 403 });
  }
  if (payload.action !== action) {
    throw Object.assign(new Error('Security challenge action mismatch.'), { statusCode: 403 });
  }

  const prefix = String(payload.prefix || '000');
  const powHash = crypto
    .createHash('sha256')
    .update(`${payload.nonce}:${action}:${solution}`)
    .digest('hex');
  if (!powHash.startsWith(prefix)) {
    throw Object.assign(new Error('Security challenge proof verification failed.'), { statusCode: 403 });
  }

  const consumed = await RateLimitBucket.findOneAndUpdate(
    {
      key: `mobile_challenge:${payload.nonce}`,
      count: 0,
      resetAt: { $gt: new Date() }
    },
    { $set: { count: 1 } },
    { new: true }
  );
  if (!consumed) {
    throw Object.assign(
      new Error('Security challenge already used or expired. Please retry.'),
      { statusCode: 403 }
    );
  }

  return { verified: true, method: 'mobile_cryptographic_challenge' };
}

let testTurnstileVerifier = null;
export function setTurnstileVerifierForTests(fn) {
  if (process.env.NODE_ENV === 'test') {
    testTurnstileVerifier = fn;
  }
}

export function getCaptchaStatus() {
  const siteKey = String(process.env.TURNSTILE_SITE_KEY || '').trim();
  const secretKey = String(process.env.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET || '').trim();
  return {
    turnstileEnabled: Boolean(siteKey && secretKey),
    siteKey,
    secretConfigured: Boolean(secretKey)
  };
}

/**
 * Verifies Cloudflare Turnstile on Web requests and single-use HMAC+PoW cryptographic challenges on Mobile.
 * Never trusts spoofable static HTTP headers (like X-Khushi-App-Client) alone.
 * In NODE_ENV=production, Web checkout/registration fails closed (503) if Turnstile secret is not configured.
 */
export async function verifyAbuseProtection({
  req,
  source = 'web',
  captchaToken = '',
  mobileChallenge = null,
  action = 'checkout',
  requiredInDev = false
}) {
  const status = getCaptchaStatus();

  if (process.env.NODE_ENV === 'test' && typeof testTurnstileVerifier === 'function') {
    const ok = await testTurnstileVerifier({ token: captchaToken, mobileChallenge, source, action, req });
    if (!ok) {
      throw Object.assign(new Error('Security verification (CAPTCHA) failed. Please retry.'), { statusCode: 400 });
    }
    return { verified: true, method: 'test_verifier' };
  }

  if (source === 'mobile') {
    if (captchaToken && status.secretConfigured) {
      // Fall through cleanly if a genuine Cloudflare Turnstile token is provided
    } else {
      return verifyMobileChallenge({ mobileChallenge, action, req });
    }
  }

  // Web Turnstile Verification
  if (!status.secretConfigured) {
    if (config.nodeEnv === 'production' && process.env.ALLOW_UNPROTECTED_CHECKOUT !== 'true') {
      throw Object.assign(
        new Error('Order & signup bot protection (Cloudflare Turnstile) is not configured in production yet.'),
        { statusCode: 503 }
      );
    }
    if (requiredInDev) {
      throw Object.assign(new Error('CAPTCHA configuration required'), { statusCode: 503 });
    }
    return { verified: true, method: 'non_prod_bypass' };
  }

  const token = String(captchaToken || '').trim();
  if (!token || token.length > 2048) {
    throw Object.assign(new Error('Please complete the security verification check before continuing.'), { statusCode: 400 });
  }

  const secret = String(process.env.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET || '').trim();
  const form = new URLSearchParams({
    secret,
    response: token
  });
  const remoteIp = req?.ip || req?.headers?.['cf-connecting-ip'];
  if (remoteIp) form.append('remoteip', String(remoteIp));

  const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.timeout(10_000),
    body: form
  });
  if (!resp.ok) {
    throw Object.assign(new Error('Unable to reach security verification service. Please retry.'), { statusCode: 503 });
  }
  const result = await resp.json();
  if (!result.success) {
    throw Object.assign(new Error('Security check failed or expired. Please complete CAPTCHA again.'), { statusCode: 400 });
  }

  // Canonical Spin production rule: validate Turnstile hostname and reject localhost/unrelated hosts in production
  if (config.nodeEnv === 'production') {
    const configuredHosts = String(process.env.TURNSTILE_HOSTNAMES || '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    const derivedHosts = (config.customerOrigins || [])
      .map((o) => {
        try { return new URL(o).hostname.toLowerCase(); } catch { return ''; }
      })
      .filter(Boolean);
    const allowedHosts = new Set(
      (configuredHosts.length ? configuredHosts : derivedHosts).filter(
        (h) => h !== 'localhost' && h !== '127.0.0.1'
      )
    );
    const verifiedHost = String(result.hostname || '').trim().toLowerCase();
    if (!allowedHosts.size || !allowedHosts.has(verifiedHost)) {
      throw Object.assign(new Error('Security check hostname mismatch. Please retry on the official website.'), { statusCode: 400 });
    }
  }

  return { verified: true, method: 'cloudflare_turnstile' };
}
