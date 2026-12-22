const AuditLog = require("../models/AuditLog");
const { httpError } = require("../utils/httpError");

// actor là req.user ({ id, email, ... }) hoặc null khi thao tác do hệ thống thực hiện.
async function logAudit({ actor, action, targetType, targetId = "", details = {} }) {
  await AuditLog.create({
    actor: actor?.id || null,
    actorEmail: actor?.email || "",
    action,
    targetType,
    targetId: targetId ? String(targetId) : "",
    details,
  });
}

async function listAuditLogs(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 30));
  const filter = {};
  if (query.targetType !== undefined) {
    if (typeof query.targetType !== "string" || query.targetType.length > 40) {
      throw httpError(400, "Loại đối tượng nhật ký không hợp lệ.");
    }
    filter.targetType = query.targetType;
  }
  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);
  return { logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

module.exports = { logAudit, listAuditLogs };
