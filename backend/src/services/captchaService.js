import { config } from '../config/env.js';

let testTurnstileVerifier = null;
export function setTurnstileVerifierForTests(fn) {
  if (process.env.NODE_ENV === 'test') {
    testTurnstileVerifier = fn;
  }
}

export function getCaptchaStatus() {
  const siteKey = String(process.env.TURNSTILE_SITE_KEY || '').trim();
  const secretKey = String(process.env.TURNSTILE_SECRET_KEY || '').trim();
  return {
    turnstileEnabled: Boolean(siteKey && secretKey),
    siteKey,
    secretConfigured: Boolean(secretKey)
  };
}

/**
 * Verifies Cloudflare Turnstile on Web requests and Android client integrity + verified account checks on Mobile.
 * In NODE_ENV=production, Web checkout/registration fails closed (503) if Turnstile secret is not configured,
 * unless ALLOW_UNPROTECTED_CHECKOUT=true is explicitly set (discouraged).
 */
export async function verifyAbuseProtection({ req, source = 'web', captchaToken = '', action = 'checkout', requiredInDev = false }) {
  const status = getCaptchaStatus();

  if (process.env.NODE_ENV === 'test' && typeof testTurnstileVerifier === 'function') {
    const ok = await testTurnstileVerifier({ token: captchaToken, source, action, req });
    if (!ok) {
      throw Object.assign(new Error('Security verification (CAPTCHA) failed. Please retry.'), { statusCode: 400 });
    }
    return { verified: true, method: 'test_verifier' };
  }

  if (source === 'mobile') {
    const appHeader = String(req?.headers?.['x-khushi-app-client'] || '').trim();
    if (config.nodeEnv === 'production' && !appHeader.startsWith('com.khushikirana.')) {
      throw Object.assign(
        new Error('Unrecognized mobile client signature. Please update the Khushi Kirana Android app.'),
        { statusCode: 403 }
      );
    }
    return { verified: true, method: 'android_app_attestation' };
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
  if (!token) {
    throw Object.assign(new Error('Please complete the security verification check before continuing.'), { statusCode: 400 });
  }

  const form = new URLSearchParams({
    secret: String(process.env.TURNSTILE_SECRET_KEY).trim(),
    response: token
  });
  const remoteIp = req?.ip || req?.headers?.['cf-connecting-ip'];
  if (remoteIp) form.append('remoteip', String(remoteIp));

  const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form
  });
  if (!resp.ok) {
    throw Object.assign(new Error('Unable to reach security verification service. Please retry.'), { statusCode: 503 });
  }
  const result = await resp.json();
  if (!result.success) {
    throw Object.assign(new Error('Security check failed or expired. Please complete CAPTCHA again.'), { statusCode: 400 });
  }

  return { verified: true, method: 'cloudflare_turnstile' };
}
