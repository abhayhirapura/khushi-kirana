import { NotificationLog } from '../models/Operations.js';
import User from '../models/User.js';

let ioInstance = null;

export function setSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

export function emitRealtimeEvent(room, event, payload) {
  if (ioInstance) {
    ioInstance.to(room).emit(event, payload);
  }
}

export async function sendNotification({
  recipientId = null,
  recipientRole = 'customer',
  channel = 'in_app',
  eventType,
  title,
  body,
  dedupeKey = null,
  metadata = {}
}) {
  try {
    if (dedupeKey) {
      const existing = await NotificationLog.findOne({ dedupeKey });
      if (existing) return existing;
    }

    // Respect customer consent for non-transactional or external channels
    if (recipientId && channel !== 'in_app') {
      const user = await User.findById(recipientId).select('notificationConsent');
      if (user?.notificationConsent && user.notificationConsent[channel] === false) {
        return null;
      }
    }

    const log = await NotificationLog.create({
      recipient: recipientId || undefined,
      recipientRole,
      channel,
      eventType,
      title,
      body,
      dedupeKey: dedupeKey || undefined,
      status: 'sent',
      metadata
    });

    if (recipientId) {
      emitRealtimeEvent(`user:${recipientId}`, 'notification', {
        id: log._id,
        eventType,
        title,
        body,
        metadata,
        createdAt: log.createdAt
      });
    }
    if (recipientRole === 'shopkeeper') {
      emitRealtimeEvent('shopkeeper', 'notification', {
        id: log._id,
        eventType,
        title,
        body,
        metadata,
        createdAt: log.createdAt
      });
    }

    return log;
  } catch (err) {
    if (err.code === 11000) return null; // duplicate dedupeKey
    console.error('[NOTIFICATION_ERROR]', err.message);
    return null;
  }
}
