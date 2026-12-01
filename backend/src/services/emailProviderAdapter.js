import { config } from '../config/env.js';

/**
 * Provider-independent Transactional Email Dispatcher over HTTPS (Port 443).
 * Render Free blocks outbound SMTP ports (25/465/587), so HTTP REST APIs (Brevo / Resend) are used.
 * Brevo Free offers 300 emails/day without requiring a custom domain (single-sender Gmail allowed).
 * Never exposes verification or reset codes when NODE_ENV === 'production'.
 */
export function getEmailProviderStatus() {
  const configuredProvider = String(process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
  const senderEmail = String(process.env.EMAIL_FROM || '').trim();
  const senderName = String(process.env.EMAIL_FROM_NAME || 'Khushi Kirana').trim();
  const brevoConfigured = Boolean(process.env.BREVO_API_KEY && senderEmail);
  const resendConfigured = Boolean(process.env.RESEND_API_KEY && senderEmail);

  let provider = configuredProvider;
  if (!provider) {
    if (brevoConfigured) provider = 'brevo';
    else if (resendConfigured) provider = 'resend';
    else provider = config.nodeEnv === 'production' ? 'disabled' : 'dev';
  }

  const disabled = provider === 'disabled' || provider === 'off' || provider === 'none';
  const externalEmailActive = !disabled && (
    (provider === 'brevo' && brevoConfigured) ||
    (provider === 'resend' && resendConfigured)
  );

  return {
    provider,
    senderEmail,
    senderName,
    emailDisabled: disabled,
    externalEmailActive,
    productionSafe: config.nodeEnv !== 'production' || externalEmailActive
  };
}

let emailDispatchOverrideForTests = null;
export function setEmailDispatchOverrideForTests(fn) {
  if (process.env.NODE_ENV === 'test') {
    emailDispatchOverrideForTests = fn;
  }
}

export async function dispatchAuthEmail({ to, subject, text, html, code, purpose = 'verification' }) {
  const status = getEmailProviderStatus();

  if (process.env.NODE_ENV === 'test' && typeof emailDispatchOverrideForTests === 'function') {
    return emailDispatchOverrideForTests({ to, subject, text, html, code, purpose });
  }

  if (status.emailDisabled || (config.nodeEnv === 'production' && !status.externalEmailActive)) {
    throw Object.assign(
      new Error('Email verification service is not configured for production yet. Configure BREVO_API_KEY + EMAIL_FROM (300/day free) or RESEND_API_KEY.'),
      { statusCode: 503 }
    );
  }

  if (status.provider === 'brevo' && status.externalEmailActive) {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-key': process.env.BREVO_API_KEY
      },
      body: JSON.stringify({
        sender: { email: status.senderEmail, name: status.senderName },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html || `<p>${text}</p>`
      })
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw Object.assign(new Error(`Email delivery failed (Brevo HTTP ${resp.status}): ${errText.slice(0, 120)}`), { statusCode: 502 });
    }
    return { deliveredVia: 'brevo' };
  }

  if (status.provider === 'resend' && status.externalEmailActive) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`
      },
      body: JSON.stringify({
        from: `${status.senderName} <${status.senderEmail}>`,
        to: [to],
        subject,
        text,
        html: html || `<p>${text}</p>`
      })
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw Object.assign(new Error(`Email delivery failed (Resend HTTP ${resp.status}): ${errText.slice(0, 120)}`), { statusCode: 502 });
    }
    return { deliveredVia: 'resend' };
  }

  return { deliveredVia: config.nodeEnv === 'test' ? 'test_stub' : 'dev_local' };
}
