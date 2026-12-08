// =========================================================================
// PUPili Foods — api/stalls.js
// Vercel Serverless Stalls CRUD, Status Transitions & Audit Sync (PostgreSQL)
// =========================================================================
const { ensureSchema, writeAudit } = require('./_db');

function formatStallRow(row) {
  let history = [];
  try {
    history = JSON.parse(row.history_json || '[]');
  } catch (e) {
    history = [];
  }
  const dateStr = row.date_added instanceof Date
    ? row.date_added.toISOString().slice(0, 10)
    : String(row.date_added || '').slice(0, 10);

  return {
    id: Number(row.id),
    name: row.name,
    category: row.category,
    location: row.location,
    avgPrice: Number(row.avg_price),
    contactNumber: row.contact_number,
    openTime: row.open_time,
    closeTime: row.close_time,
    landmarkDirections: row.landmark_directions || '',
    walkingMins: Number(row.walking_mins || 3),
    isHiddenGem: Boolean(row.is_hidden_gem),
    lat: Number(row.latitude || 14.5995),
    lng: Number(row.longitude || 121.0075),
    status: row.status,
    description: row.description,
    reasonForSuspension: row.reason_for_suspension || '',
    ownerId: row.owner_id,
    dateAdded: dateStr,
    history
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = await ensureSchema();

    if (req.method === 'GET') {
      const stallsRes = await db.query('SELECT * FROM stalls ORDER BY id ASC');
      const auditRes = await db.query('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100');

      return res.status(200).json({
        ok: true,
        records: stallsRes.rows.map(formatStallRow),
        audit: auditRes.rows.map(a => ({
          timestamp: a.timestamp_iso,
          actor: a.actor,
          action: a.action,
          recordId: a.record_id,
          details: a.details
        }))
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = req.query.action || body.action || '';
    const actor = body.actor || 'Juan Dela Cruz (ADMIN)';

    if (action === 'create') {
      const s = body.stall || body;
      const history = s.history || [{
        timestamp: new Date().toISOString(),
        from: null,
        to: s.status || 'PENDING',
        action: 'Created'
      }];

      const ins = await db.query(
        `INSERT INTO stalls
          (name, category, location, avg_price, contact_number, open_time, close_time, landmark_directions, walking_mins, is_hidden_gem, latitude, longitude, status, description, reason_for_suspension, owner_id, date_added, history_json)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         RETURNING *`,
        [
          String(s.name || '').trim(),
          s.category,
          s.location,
          Number(s.avgPrice || 55),
          String(s.contactNumber || '09170000000').trim(),
          s.openTime || '08:00',
          s.closeTime || '18:00',
          String(s.landmarkDirections || '').trim(),
          Number(s.walkingMins || 3),
          s.isHiddenGem ? 1 : 0,
          Number(s.lat || 14.5995),
          Number(s.lng || 121.0075),
          s.status || 'PENDING',
          String(s.description || '').trim(),
          String(s.reasonForSuspension || '').trim(),
          s.ownerId || 'u-001',
          s.dateAdded || new Date().toISOString().slice(0, 10),
          JSON.stringify(history)
        ]
      );

      const created = ins.rows[0];
      await writeAudit(actor, 'CREATE', created.id, `Created stall "${created.name}" (${created.location}, ₱${created.avg_price}).`);
      return res.status(200).json({ ok: true, record: formatStallRow(created) });
    }

    if (action === 'update') {
      const s = body.stall || body;
      const id = Number(s.id || 0);
      await db.query(
        `UPDATE stalls SET
          name = $1, category = $2, location = $3, avg_price = $4, contact_number = $5,
          open_time = $6, close_time = $7, landmark_directions = $8, status = $9,
          description = $10, reason_for_suspension = $11, history_json = $12
         WHERE id = $13`,
        [
          String(s.name || '').trim(),
          s.category,
          s.location,
          Number(s.avgPrice || 55),
          String(s.contactNumber || '').trim(),
          s.openTime,
          s.closeTime,
          String(s.landmarkDirections || '').trim(),
          s.status,
          String(s.description || '').trim(),
          String(s.reasonForSuspension || '').trim(),
          JSON.stringify(s.history || []),
          id
        ]
      );
      await writeAudit(actor, 'UPDATE', id, `Updated stall "${s.name}".`);
      return res.status(200).json({ ok: true });
    }

    if (action === 'status') {
      const id = Number(body.id || 0);
      const status = body.status || 'ACTIVE';
      const history = body.history || [];
      await db.query('UPDATE stalls SET status = $1, history_json = $2 WHERE id = $3', [
        status,
        JSON.stringify(history),
        id
      ]);
      await writeAudit(actor, status === 'ARCHIVED' ? 'ARCHIVE/DELETE' : 'STATUS_CHANGE', id, `Changed stall #${id} status to ${status}.`);
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete') {
      const id = Number(body.id || 0);
      await db.query('DELETE FROM stalls WHERE id = $1', [id]);
      await writeAudit(actor, 'ARCHIVE/DELETE', id, `Permanently deleted stall #${id}.`);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ ok: false, reason: 'Unknown action' });
  } catch (err) {
    return res.status(500).json({ ok: false, reason: err.message });
  }
};