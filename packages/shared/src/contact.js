export const BUSINESS_CONTACT = {
  phone: '+91 9329341756',
  whatsappNumber: '+91 9329341756',
  customerSupportPhone: '+91 9329341756',
  telHref: 'tel:+919329341756',
  whatsappDigits: '919329341756'
};

export function normalizeIndianPhone(input = '') {
  const digits = String(input || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length > 10 && digits.startsWith('0')) return `+91${digits.slice(-10)}`;
  return `+${digits}`;
}

export function isValidIndianPhone(input = '') {
  const digits = String(input || '').replace(/\D/g, '');
  const ten = digits.length >= 10 ? digits.slice(-10) : '';
  return /^[6-9]\d{9}$/.test(ten);
}

export function buildTelUrl(phone = BUSINESS_CONTACT.phone) {
  const clean = normalizeIndianPhone(phone || BUSINESS_CONTACT.phone);
  return `tel:${clean || '+919329341756'}`;
}

export function buildWhatsAppUrl(whatsappNumber = BUSINESS_CONTACT.whatsappNumber, message = '') {
  const digits = String(whatsappNumber || BUSINESS_CONTACT.whatsappNumber).replace(/\D/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : (digits || BUSINESS_CONTACT.whatsappDigits);
  const textParam = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${withCountry}${textParam}`;
}

export function buildStoreMapsUrl(address = {}) {
  if (address?.googleMapsUrl && /^https?:\/\//i.test(address.googleMapsUrl)) {
    return address.googleMapsUrl;
  }
  if (typeof address?.latitude === 'number' && typeof address?.longitude === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${address.latitude},${address.longitude}`;
  }
  const parts = [
    address?.storeName,
    address?.street,
    address?.villageOrTown,
    address?.landmark,
    address?.district,
    address?.state,
    address?.pincode,
    address?.country
  ].filter(Boolean);
  if (parts.length === 0) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(', '))}`;
}

export function formatStoreAddress(address = {}) {
  const parts = [
    address?.street,
    address?.landmark && !String(address?.street || '').toLowerCase().includes(String(address.landmark).toLowerCase())
      ? address.landmark
      : '',
    address?.villageOrTown && !String(address?.street || '').toLowerCase().includes(String(address.villageOrTown).toLowerCase())
      ? address.villageOrTown
      : '',
    address?.district,
    address?.state,
    address?.pincode,
    address?.country
  ].filter(Boolean);
  return parts.join(', ');
}

export function isStoreAddressConfigured(address = {}) {
  return Boolean(
    address &&
    (address.street || address.villageOrTown) &&
    address.district &&
    address.state &&
    /^\d{6}$/.test(String(address.pincode || '').trim())
  );
}
