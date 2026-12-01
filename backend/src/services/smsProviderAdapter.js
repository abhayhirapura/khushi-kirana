import { config } from '../config/env.js';

/**
 * Provider-independent OTP & Transactional SMS Dispatcher.
 * Defaults to local development/test mode when MSG91 or Twilio credentials are not set.
 * Never exposes OTPs when NODE_ENV === 'production'.
 */
export function getSmsProviderStatus() {
  const provider = (process.env.OTP_PROVIDER || 'dev').toLowerCase();
  const smsDisabled = provider === 'disabled' || provider === 'off' || provider === 'none';
  const msg91Configured = provider === 'msg91' && Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID);
  const fast2smsConfigured =
    provider === 'fast2sms' &&
    Boolean(process.env.FAST2SMS_API_KEY && process.env.FAST2SMS_SENDER_ID && process.env.FAST2SMS_TEMPLATE_ID);
  const twilioConfigured =
    provider === 'twilio' &&
    Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER);
  const externalSmsActive = !smsDisabled && (msg91Configured || fast2smsConfigured || twilioConfigured);

  return {
    provider,
    smsDisabled,
    externalSmsActive,
    whatsappCloudConfigured: Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    productionSafe: config.nodeEnv !== 'production' || externalSmsActive || smsDisabled
  };
}

export function isOtpLoginAllowed() {
  const status = getSmsProviderStatus();
  if (status.smsDisabled) return false;
  if (config.nodeEnv === 'production') {
    return Boolean(status.externalSmsActive);
  }
  return true;
}

export async function dispatchOtpSms({ phone, otp, expiresMinutes = 5 }) {
  const status = getSmsProviderStatus();

  if (!isOtpLoginAllowed()) {
    throw Object.assign(
      new Error('SMS OTP login is disabled. Use secure password login or configure MSG91/Twilio credentials.'),
      { statusCode: 503 }
    );
  }

  if (status.provider === 'msg91' && status.externalSmsActive) {
    const resp = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authkey: process.env.MSG91_AUTH_KEY
      },
      body: JSON.stringify({
        template_id: process.env.MSG91_TEMPLATE_ID,
        mobile: `91${phone}`,
        otp
      })
    });
    if (!resp.ok) {
      throw new Error(`MSG91 HTTP ${resp.status}`);
    }
    return { deliveredVia: 'msg91' };
  }

  if (status.provider === 'fast2sms' && status.externalSmsActive) {
    const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: process.env.FAST2SMS_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        route: 'dlt',
        sender_id: process.env.FAST2SMS_SENDER_ID,
        message: process.env.FAST2SMS_TEMPLATE_ID,
        variables_values: String(otp),
        numbers: String(phone)
      })
    });
    if (!resp.ok) {
      throw new Error(`Fast2SMS HTTP ${resp.status}`);
    }
    return { deliveredVia: 'fast2sms' };
  }

  if (status.provider === 'twilio' && status.externalSmsActive) {
    const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const body = new URLSearchParams({
      To: `+91${phone}`,
      From: process.env.TWILIO_FROM_NUMBER,
      Body: `Khushi Kirana OTP: ${otp}. Valid for ${expiresMinutes} minutes. Do not share.`
    });
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
      }
    );
    if (!resp.ok) {
      throw new Error(`Twilio HTTP ${resp.status}`);
    }
    return { deliveredVia: 'twilio' };
  }

  return { deliveredVia: config.nodeEnv === 'test' ? 'test_stub' : 'dev_local' };
}
