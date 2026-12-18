// =========================================================================
// PUPili Foods — api/stalls.js
// Vercel Serverless Stalls CRUD, Status Transitions & Audit Sync (PostgreSQL)
// =========================================================================
const {
  ensureSchema,
  resolveAuthoritativeUser,
  normalizeStaffType,
  sanitizeImagesInput,
  writeAudit
} = require('./_db');

function parseImagesRow(row) {
  let images = [];
  try {
    const parsed = JSON.parse(row.images_json || '[]');
    if (Array.isArray(parsed)) {
      images = parsed.filter(u => typeof u === 'string' && u.trim()).slice(0, 10);
    }
  } catch (e) {
    images = [];
  }
  if (!images.length && row.image_url && String(row.image_url).trim()) {
    images = [String(row.image_url).trim()];
  }
  return images;
}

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
  const images = parseImagesRow(row);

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
    image: images[0] || '',
    images,
    ownerId: row.owner_id,
    dateAdded: dateStr,
    history
  };
}

function canEditStallPictures(dbUser, stallRow) {
  if (!dbUser || !stallRow) return false;
  const role = String(dbUser.role || '').toUpperCase();
  if (role === 'ADMIN') return true;
  if (role === 'STAFF' && normalizeStaffType(dbUser) === 'STALL_OPERATOR') {
    return (
      String(stallRow.owner_id || '') === String(dbUser.user_code || '') ||
      (dbUser.assigned_stall_id && Number(dbUser.assigned_stall_id) === Number(stallRow.id))
    );
  }
  return false;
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
    const dbUser = await resolveAuthoritativeUser(req, db, body);
    const actor = body.actor || (dbUser ? `${dbUser.full_name} (${dbUser.role})` : 'Juan Dela Cruz (ADMIN)');

    if (action === 'create') {
      const s = body.stall || body;
      const imgCheck = sanitizeImagesInput(s.images, s.image);
      if (!imgCheck.ok) return res.status(400).json({ ok: false, reason: imgCheck.reason });

      const history = s.history || [{
        timestamp: new Date().toISOString(),
        from: null,
        to: s.status || 'PENDING',
        action: 'Created'
      }];

      const ins = await db.query(
        `INSERT INTO stalls
          (name, category, location, avg_price, contact_number, open_time, close_time, landmark_directions, walking_mins, is_hidden_gem, latitude, longitude, status, description, reason_for_suspension, image_url, images_json, owner_id, date_added, history_json)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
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
          imgCheck.cover,
          JSON.stringify(imgCheck.images),
          s.ownerId || (dbUser && dbUser.user_code) || 'u-001',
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
      const id = Number(s.id || body.id || 0);
      const existingRes = await db.query('SELECT * FROM stalls WHERE id = $1 LIMIT 1', [id]);
      const existing = existingRes.rows[0];
      if (!existing) return res.status(404).json({ ok: false, reason: 'Stall not found.' });

      let nextCover = existing.image_url || '';
      let nextImagesJson = existing.images_json || '[]';
      if (s.images !== undefined || s.image !== undefined) {
        if (!canEditStallPictures(dbUser, existing)) {
          return res.status(403).json({ ok: false, reason: 'Only Administrators or the assigned Staff Stall Operator can edit stall pictures.' });
        }
        const imgCheck = sanitizeImagesInput(s.images, s.image);
        if (!imgCheck.ok) return res.status(400).json({ ok: false, reason: imgCheck.reason });
        nextCover = imgCheck.cover;
        nextImagesJson = JSON.stringify(imgCheck.images);
      }

      const upd = await db.query(
        `UPDATE stalls SET
          name = $1, category = $2, location = $3, avg_price = $4, contact_number = $5,
          open_time = $6, close_time = $7, landmark_directions = $8, walking_mins = $9, status = $10,
          description = $11, reason_for_suspension = $12, history_json = $13,
          image_url = $14, images_json = $15, updated_at = NOW()
         WHERE id = $16
         RETURNING *`,
        [
          String(s.name ?? existing.name).trim(),
          s.category ?? existing.category,
          s.location ?? existing.location,
          Number(s.avgPrice ?? existing.avg_price ?? 55),
          String(s.contactNumber ?? existing.contact_number ?? '').trim(),
          s.openTime ?? existing.open_time,
          s.closeTime ?? existing.close_time,
          String(s.landmarkDirections ?? existing.landmark_directions ?? '').trim(),
          Number(s.walkingMins ?? existing.walking_mins ?? 3),
          s.status ?? existing.status,
          String(s.description ?? existing.description ?? '').trim(),
          String(s.reasonForSuspension ?? existing.reason_for_suspension ?? '').trim(),
          JSON.stringify(s.history || JSON.parse(existing.history_json || '[]')),
          nextCover,
          nextImagesJson,
          id
        ]
      );
      await writeAudit(actor, 'UPDATE', id, `Updated stall "${upd.rows[0].name}".`);
      return res.status(200).json({ ok: true, record: formatStallRow(upd.rows[0]) });
    }

    if (action === 'update_images') {
      const id = Number(body.id || body.stallId || 0);
      const existingRes = await db.query('SELECT * FROM stalls WHERE id = $1 LIMIT 1', [id]);
      const existing = existingRes.rows[0];
      if (!existing) return res.status(404).json({ ok: false, reason: 'Stall not found.' });

      if (!canEditStallPictures(dbUser, existing)) {
        return res.status(403).json({
          ok: false,
          reason: 'Forbidden: Only Administrators or the assigned Staff Stall Operator can edit stall pictures.'
        });
      }

      const imgCheck = sanitizeImagesInput(body.images, body.image);
      if (!imgCheck.ok) return res.status(400).json({ ok: false, reason: imgCheck.reason });

      const upd = await db.query(
        `UPDATE stalls SET image_url = $1, images_json = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
        [imgCheck.cover, JSON.stringify(imgCheck.images), id]
      );
      await writeAudit(actor, 'UPDATE_STALL_IMAGES', id, `Updated ${imgCheck.images.length} picture(s) for stall "${existing.name}".`);
      return res.status(200).json({
        ok: true,
        message: `Saved ${imgCheck.images.length} picture(s) for "${existing.name}" to Supabase!`,
        record: formatStallRow(upd.rows[0])
      });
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

    if (action === 'update_location') {
      const id = Number(body.id || 0);
      const lat = Number(body.latitude);
      const lng = Number(body.longitude);
      if (!id || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        return res.status(400).json({ ok: false, reason: 'Invalid stall id or coordinates.' });
      }
      await db.query('UPDATE stalls SET latitude = $1, longitude = $2, updated_at = NOW() WHERE id = $3', [
        lat,
        lng,
        id
      ]);
      await writeAudit(actor, 'UPDATE', id, `Updated map pin location for stall #${id} (${lat}, ${lng}).`);
      return res.status(200).json({ ok: true, latitude: lat, longitude: lng });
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