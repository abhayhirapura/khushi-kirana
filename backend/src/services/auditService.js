import { AuditLog } from '../models/Operations.js';

export async function recordAudit({
  actor = null,
  actorRole = 'system',
  action,
  entityType,
  entityId = '',
  before = undefined,
  after = undefined,
  req = null
}) {
  try {
    await AuditLog.create({
      actor: actor?._id || actor || undefined,
      actorRole: actor?.role || actorRole,
      action,
      entityType,
      entityId: entityId ? String(entityId) : undefined,
      before,
      after,
      ipAddress: req?.ip,
      userAgent: req?.headers?.['user-agent']
    });
  } catch (err) {
    console.error('[AUDIT_LOG_ERROR]', err.message);
  }
}
