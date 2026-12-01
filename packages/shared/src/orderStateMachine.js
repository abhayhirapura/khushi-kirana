export const FULFILLMENT_TYPES = ['pickup', 'delivery', 'pos'];

export const PAYMENT_STATUSES = [
  'unpaid',
  'pending',
  'paid',
  'partially_refunded',
  'refunded',
  'khata_billed',
  'failed'
];

export const FULFILLMENT_STATUSES = [
  'placed',
  'confirmed',
  'packing',
  'ready_for_pickup',
  'collected',
  'out_for_delivery',
  'delivered',
  'completed',
  'cancelled'
];

const PICKUP_TRANSITIONS = {
  placed: ['confirmed', 'packing', 'cancelled'],
  confirmed: ['packing', 'ready_for_pickup', 'cancelled'],
  packing: ['ready_for_pickup', 'cancelled'],
  ready_for_pickup: ['collected', 'completed', 'cancelled'],
  collected: ['completed'],
  completed: [],
  cancelled: []
};

const DELIVERY_TRANSITIONS = {
  placed: ['confirmed', 'packing', 'cancelled'],
  confirmed: ['packing', 'out_for_delivery', 'cancelled'],
  packing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: ['completed'],
  completed: [],
  cancelled: []
};

export function isValidFulfillmentTransition(fulfillmentType, fromStatus, toStatus) {
  if (fromStatus === toStatus) return true;
  const map = fulfillmentType === 'delivery' ? DELIVERY_TRANSITIONS : PICKUP_TRANSITIONS;
  const allowed = map[fromStatus] || [];
  return allowed.includes(toStatus);
}

export function getAllowedNextStatuses(fulfillmentType, currentStatus) {
  const map = fulfillmentType === 'delivery' ? DELIVERY_TRANSITIONS : PICKUP_TRANSITIONS;
  return map[currentStatus] || [];
}
