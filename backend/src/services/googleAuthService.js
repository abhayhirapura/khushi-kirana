import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/env.js';

const oauthClient = new OAuth2Client();
let testGoogleVerifier = null;

export function setGoogleVerifierForTests(fn) {
  if (process.env.NODE_ENV === 'test') {
    testGoogleVerifier = fn;
  }
}

export function getGoogleAuthStatus() {
  const webClientId = String(process.env.GOOGLE_WEB_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '').trim();
  const androidClientId = String(process.env.GOOGLE_ANDROID_CLIENT_ID || '').trim();
  const audiences = [...new Set([webClientId, androidClientId].filter(Boolean))];
  return {
    enabled: audiences.length > 0,
    webClientId,
    androidClientId,
    audiences
  };
}

/**
 * Cryptographically validates a Google Identity ID Token against Google's JWK certs,
 * issuer, audience, expiration, and verified email claim.
 */
export async function verifyGoogleIdentityToken(idToken) {
  if (!idToken || typeof idToken !== 'string' || idToken.trim().length < 20) {
    throw Object.assign(new Error('Valid Google ID token is required'), { statusCode: 400 });
  }

  if (process.env.NODE_ENV === 'test' && typeof testGoogleVerifier === 'function') {
    const payload = await testGoogleVerifier(idToken.trim());
    return validateGoogleClaims(payload);
  }

  const status = getGoogleAuthStatus();
  if (!status.enabled) {
    throw Object.assign(
      new Error('Google Sign-In is not configured on the server yet (missing GOOGLE_WEB_CLIENT_ID).'),
      { statusCode: 503 }
    );
  }

  let ticket;
  try {
    ticket = await oauthClient.verifyIdToken({
      idToken: idToken.trim(),
      audience: status.audiences
    });
  } catch (err) {
    throw Object.assign(new Error(`Invalid or expired Google token: ${err.message}`), { statusCode: 401 });
  }

  return validateGoogleClaims(ticket.getPayload());
}

function validateGoogleClaims(payload) {
  if (!payload || !payload.sub || !payload.email) {
    throw Object.assign(new Error('Google token missing required identity claims'), { statusCode: 401 });
  }
  const validIssuers = ['accounts.google.com', 'https://accounts.google.com'];
  if (payload.iss && !validIssuers.includes(payload.iss)) {
    throw Object.assign(new Error('Invalid Google token issuer'), { statusCode: 401 });
  }
  if (payload.exp && Number(payload.exp) * 1000 <= Date.now()) {
    throw Object.assign(new Error('Google token has expired'), { statusCode: 401 });
  }
  if (payload.email_verified !== true) {
    throw Object.assign(new Error('Google account email is not verified'), { statusCode: 403 });
  }

  return {
    googleId: String(payload.sub),
    email: String(payload.email).trim().toLowerCase(),
    name: String(payload.name || payload.email.split('@')[0] || 'Customer').trim(),
    picture: payload.picture || ''
  };
}
