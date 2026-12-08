// =========================================================================
// PUPili Foods — api/announcements.js
// Admin-Managed Announcements API with Database-Level Role Authorization
// =========================================================================
const { ensureSchema, resolveAuthoritativeUser, writeAudit } = require('./_db');

function formatAnnouncement(r) {
  const pubDate = r.published_at || r.created_at;
  const dateStr = pubDate instanceof Date
    ? pubDate.toISOString().slice(0, 10)
    : String(pubDate || '').slice(0, 10);
  return {
    id: Number(r.id),
    title: r.title,
    content: r.content,
    status: r.status,
    createdBy: r.created_by,
    createdByCode: r.created_by_code,
    date: dateStr,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    publishedAt: r.published_at
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = await ensureSchema();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const dbUser = await resolveAuthoritativeUser(req, db, Object.assign({}, req.query || {}, body));
    const isAdminUser = Boolean(dbUser && String(dbUser.role).toUpperCase() === 'ADMIN');

    if (req.method === 'GET') {
      const includeAll = isAdminUser && (req.query.all === '1' || req.query.mode === 'admin');
      const query = includeAll
        ? 'SELECT * FROM announcements ORDER BY COALESCE(published_at, created_at) DESC, id DESC'
        : "SELECT * FROM announcements WHERE status = 'PUBLISHED' ORDER BY COALESCE(published_at, created_at) DESC, id DESC";
      const rowsRes = await db.query(query);
      return res.status(200).json({
        ok: true,
        isAdmin: isAdminUser,
        announcements: rowsRes.rows.map(formatAnnouncement)
      });
    }

    // All write operations require verified ADMIN role in the Supabase `users` table
    if (!isAdminUser) {
      return res.status(403).json({
        ok: false,
        reason: 'Forbidden: Only authorized Administrators can create, edit, publish, or delete announcements.'
      });
    }

    const action = req.query.action || body.action || 'create';
    const actorLabel = `${dbUser.full_name} (ADMIN)`;

    if (action === 'create') {
      const title = String(body.title || '').trim();
      const content = String(body.content || '').trim();
      const status = body.status === 'DRAFT' || body.status === 'UNPUBLISHED' ? body.status : 'PUBLISHED';

      if (title.length < 3 || title.length > 180) {
        return res.status(400).json({ ok: false, reason: 'Announcement title must be between 3 and 180 characters.' });
      }
      if (content.length < 5 || content.length > 2000) {
        return res.status(400).json({ ok: false, reason: 'Announcement content must be between 5 and 2000 characters.' });
      }

      const ins = await db.query(
        `INSERT INTO announcements (title, content, status, created_by, created_by_code, created_at, updated_at, published_at)
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), CASE WHEN $3 = 'PUBLISHED' THEN NOW() ELSE NULL END)
         RETURNING *`,
        [title, content, status, actorLabel, dbUser.user_code]
      );

      const created = formatAnnouncement(ins.rows[0]);
      await writeAudit(actorLabel, 'CREATE_ANNOUNCEMENT', created.id, `Created announcement "${created.title}" (${created.status}).`);
      return res.status(200).json({
        ok: true,
        message: status === 'PUBLISHED' ? 'Announcement published!' : 'Announcement saved as draft.',
        announcement: created
      });
    }

    if (action === 'update') {
      const id = Number(body.id || 0);
      const title = String(body.title || '').trim();
      const content = String(body.content || '').trim();
      const status = ['PUBLISHED', 'DRAFT', 'UNPUBLISHED'].includes(body.status) ? body.status : 'PUBLISHED';

      if (!id) return res.status(400).json({ ok: false, reason: 'Announcement ID is required.' });
      if (title.length < 3 || title.length > 180) {
        return res.status(400).json({ ok: false, reason: 'Announcement title must be between 3 and 180 characters.' });
      }
      if (content.length < 5 || content.length > 2000) {
        return res.status(400).json({ ok: false, reason: 'Announcement content must be between 5 and 2000 characters.' });
      }

      const upd = await db.query(
        `UPDATE announcements
         SET title = $1,
             content = $2,
             status = $3,
             updated_at = NOW(),
             published_at = CASE
               WHEN $3 = 'PUBLISHED' AND published_at IS NULL THEN NOW()
               ELSE published_at
             END
         WHERE id = $4
         RETURNING *`,
        [title, content, status, id]
      );

      if (!upd.rows[0]) {
        return res.status(404).json({ ok: false, reason: 'Announcement not found.' });
      }

      const updated = formatAnnouncement(upd.rows[0]);
      await writeAudit(actorLabel, 'UPDATE_ANNOUNCEMENT', id, `Updated announcement "${updated.title}" (${updated.status}).`);
      return res.status(200).json({
        ok: true,
        message: 'Announcement updated successfully!',
        announcement: updated
      });
    }

    if (action === 'status') {
      const id = Number(body.id || 0);
      const status = body.status === 'PUBLISHED' ? 'PUBLISHED' : 'UNPUBLISHED';
      if (!id) return res.status(400).json({ ok: false, reason: 'Announcement ID is required.' });

      const upd = await db.query(
        `UPDATE announcements
         SET status = $1,
             updated_at = NOW(),
             published_at = CASE WHEN $1 = 'PUBLISHED' THEN NOW() ELSE published_at END
         WHERE id = $2
         RETURNING *`,
        [status, id]
      );
      if (!upd.rows[0]) {
        return res.status(404).json({ ok: false, reason: 'Announcement not found.' });
      }
      const updated = formatAnnouncement(upd.rows[0]);
      await writeAudit(actorLabel, 'STATUS_ANNOUNCEMENT', id, `Changed announcement "${updated.title}" status to ${status}.`);
      return res.status(200).json({
        ok: true,
        message: status === 'PUBLISHED' ? 'Announcement published!' : 'Announcement unpublished.',
        announcement: updated
      });
    }

    if (action === 'delete') {
      const id = Number(body.id || 0);
      if (!id) return res.status(400).json({ ok: false, reason: 'Announcement ID is required.' });

      const del = await db.query('DELETE FROM announcements WHERE id = $1 RETURNING title', [id]);
      if (!del.rows[0]) {
        return res.status(404).json({ ok: false, reason: 'Announcement not found.' });
      }
      await writeAudit(actorLabel, 'DELETE_ANNOUNCEMENT', id, `Deleted announcement "${del.rows[0].title}".`);
      return res.status(200).json({
        ok: true,
        message: 'Announcement deleted permanently.'
      });
    }

    return res.status(400).json({ ok: false, reason: 'Unsupported announcement action.' });
  } catch (err) {
    console.error('Announcements API Error:', err);
    return res.status(500).json({ ok: false, reason: err.message || 'Server error.' });
  }
};