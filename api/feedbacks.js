// =========================================================================
// PUPili Foods — api/feedbacks.js
// Separate Stall ('stall') & Food ('food') Reviews API with Authoritative
// User Association, Update/Delete Support, and Verified Database Confirmation
// =========================================================================
const { ensureSchema, resolveAuthoritativeUser, writeAudit } = require('./_db');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = await ensureSchema();

    if (req.method === 'GET') {
      const rowsRes = await db.query('SELECT * FROM feedbacks ORDER BY updated_at DESC NULLS LAST, id DESC');
      const feedbacks = rowsRes.rows.map(r => ({
        id: Number(r.id),
        targetType: r.target_type === 'food' ? 'food' : 'stall',
        targetId: String(r.target_id),
        userId: r.user_code || '',
        userEmail: r.user_email || '',
        name: r.author_name,
        anon: Boolean(r.is_anon),
        overall: Number(r.overall_rating),
        quality: Number(r.quality_rating || r.overall_rating),
        price: Number(r.price_rating || r.overall_rating),
        serving: Number(r.serving_rating || r.overall_rating),
        experience: Number(r.experience_rating || r.overall_rating),
        comment: r.comment || '',
        reported: Boolean(r.reported),
        date: r.date_posted instanceof Date
          ? r.date_posted.toISOString().slice(0, 10)
          : String(r.date_posted || '').slice(0, 10)
      }));
      return res.status(200).json({ ok: true, feedbacks });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = req.query.action || body.action || 'save';
    const dbUser = await resolveAuthoritativeUser(req, db, body);

    if (action === 'delete') {
      const reviewId = Number(body.id || 0);
      if (!reviewId || !dbUser) {
        return res.status(401).json({ ok: false, reason: 'Unauthorized review deletion request.' });
      }
      const existing = await db.query('SELECT * FROM feedbacks WHERE id = $1 LIMIT 1', [reviewId]);
      const row = existing.rows[0];
      if (!row) {
        return res.status(404).json({ ok: false, reason: 'Review not found.' });
      }
      if (row.user_code !== dbUser.user_code && String(dbUser.role).toUpperCase() !== 'ADMIN') {
        return res.status(403).json({ ok: false, reason: 'You can only delete your own reviews.' });
      }
      await db.query('DELETE FROM feedbacks WHERE id = $1', [reviewId]);
      await writeAudit(`${dbUser.full_name} (${dbUser.user_code})`, 'DELETE_REVIEW', reviewId, 'Deleted review.');
      return res.status(200).json({ ok: true, message: 'Review deleted.' });
    }

    const targetType = body.targetType === 'food' ? 'food' : (body.targetType === 'stall' ? 'stall' : '');
    const targetId = String(body.targetId || '').trim();
    const overall = Number(body.overall);
    const comment = String(body.comment ?? '').trim().slice(0, 600);
    const isAnon = Boolean(body.anon);

    if (!targetType || !targetId) {
      return res.status(400).json({ ok: false, reason: 'Invalid rating target specified.' });
    }
    if (!Number.isFinite(overall) || overall < 1 || overall > 5) {
      return res.status(400).json({ ok: false, reason: 'Please select a valid star rating between 1 and 5.' });
    }

    const userCode = (dbUser && dbUser.user_code) || String(body.userId || 'u-002').trim();
    const userEmail = ((dbUser && dbUser.email) || String(body.userEmail || '')).toLowerCase().trim();
    const rawName = (dbUser && dbUser.full_name) || String(body.name || 'PUPian Student').trim();
    const authorName = isAnon ? 'Anonymous PUPian' : rawName.slice(0, 120);

    const quality = Math.min(5, Math.max(1, Number(body.quality || overall)));
    const price = Math.min(5, Math.max(1, Number(body.price || overall)));
    const serving = Math.min(5, Math.max(1, Number(body.serving || overall)));
    const experience = Math.min(5, Math.max(1, Number(body.experience || overall)));
    const datePosted = body.date || new Date().toISOString().slice(0, 10);

    let existingId = null;
    if (userCode && userCode !== 'guest') {
      const existingRes = await db.query(
        `SELECT id FROM feedbacks
         WHERE target_type = $1 AND target_id = $2 AND (user_code = $3 OR (user_email <> '' AND LOWER(user_email) = $4))
         ORDER BY id DESC LIMIT 1`,
        [targetType, targetId, userCode, userEmail]
      );
      if (existingRes.rows.length > 0) {
        existingId = existingRes.rows[0].id;
      }
    }

    if (existingId) {
      await db.query(
        `UPDATE feedbacks
         SET user_code = $1,
             user_email = $2,
             author_name = $3,
             is_anon = $4,
             overall_rating = $5,
             quality_rating = $6,
             price_rating = $7,
             serving_rating = $8,
             experience_rating = $9,
             comment = $10,
             date_posted = $11,
             updated_at = NOW()
         WHERE id = $12`,
        [userCode, userEmail, authorName, isAnon ? 1 : 0, overall, quality, price, serving, experience, comment, datePosted, existingId]
      );
      await writeAudit(`${rawName} (${userCode})`, 'UPDATE_RATING', `${targetType}:${targetId}`, `Updated ${targetType} rating to ${overall} stars.`);
      return res.status(200).json({
        ok: true,
        updated: true,
        id: Number(existingId),
        message: `Your ${targetType} review has been updated in Supabase!`
      });
    }

    const ins = await db.query(
      `INSERT INTO feedbacks
        (target_type, target_id, user_code, user_email, author_name, is_anon, overall_rating, quality_rating, price_rating, serving_rating, experience_rating, comment, date_posted, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())
       RETURNING id`,
      [targetType, targetId, userCode, userEmail, authorName, isAnon ? 1 : 0, overall, quality, price, serving, experience, comment, datePosted]
    );

    await writeAudit(`${rawName} (${userCode})`, 'CREATE_RATING', `${targetType}:${targetId}`, `Submitted ${overall}-star${targetType} rating.`);
    return res.status(200).json({
      ok: true,
      updated: false,
      id: Number(ins.rows[0].id),
      message: `Thank you! Your ${targetType} review has been saved to your account.`
    });
  } catch (err) {
    return res.status(500).json({ ok: false, reason: err.message });
  }
};