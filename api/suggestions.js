// =========================================================================
// PUPili Foods — api/suggestions.js
// Per-User Authenticated Suggestions & Admin Approval Promotion (Supabase)
// =========================================================================
const { ensureSchema, resolveAuthoritativeUser, writeAudit } = require('./_db');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = await ensureSchema();

    if (req.method === 'GET') {
      const rowsRes = await db.query('SELECT * FROM suggestions ORDER BY id DESC');
      const suggestions = rowsRes.rows.map(r => ({
        id: String(r.id),
        type: r.type,
        name: r.name,
        category: r.category,
        location: r.location,
        price: r.price || '',
        landmarkDirections: r.landmark_directions || '',
        description: r.description || '',
        status: r.status,
        userId: r.user_code || '',
        userEmail: r.user_email || '',
        anon: Boolean(r.is_anon),
        submittedBy: r.submitted_by,
        date: r.date_submitted instanceof Date
          ? r.date_submitted.toISOString().slice(0, 10)
          : String(r.date_submitted || '').slice(0, 10)
      }));
      return res.status(200).json({ ok: true, suggestions });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = req.query.action || body.action || 'create';
    const dbUser = await resolveAuthoritativeUser(req, db, body);

    if (action === 'create') {
      const type = body.type === 'Stall' ? 'Stall' : 'Food';
      const name = String(body.name || '').trim();
      const category = String(body.category || 'Rice Meals').trim();
      const location = String(body.location || 'PUP Lagoon Stalls').trim();
      const price = String(body.price || '₱50').trim();
      const landmark = String(body.landmarkDirections || '').trim();
      const description = String(body.description || '').trim();
      const isAnon = Boolean(body.anon);
      const userCode = (dbUser && dbUser.user_code) || String(body.userId || 'u-002').trim();
      const userEmail = ((dbUser && dbUser.email) || String(body.userEmail || '')).toLowerCase().trim();
      const rawAuthor = (dbUser && dbUser.full_name) || String(body.submittedBy || 'PUPian').trim();
      const submittedBy = isAnon ? 'Anonymous PUPian' : rawAuthor;
      const date = body.date || new Date().toISOString().slice(0, 10);

      if (!name || name.length < 2) {
        return res.status(400).json({ ok: false, reason: 'Please enter the name of the stall or dish.' });
      }

      const ins = await db.query(
        `INSERT INTO suggestions
          (type, name, category, location, price, landmark_directions, description, status, user_code, user_email, is_anon, submitted_by, date_submitted, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'Pending',$8,$9,$10,$11,$12,NOW())
         RETURNING id`,
        [type, name, category, location, price, landmark, description, userCode, userEmail, isAnon ? 1 : 0, submittedBy, date]
      );
      const newId = String(ins.rows[0].id);
      await writeAudit(`${rawAuthor} (${userCode})`, 'SUGGEST', newId, `Suggested ${type}: "${name}" at ${location}.`);

      return res.status(200).json({
        ok: true,
        message: 'Your suggestion has been saved to your account and sent for review!',
        suggestion: {
          id: newId,
          type,
          name,
          category,
          location,
          price,
          landmarkDirections: landmark,
          description,
          status: 'Pending',
          userId: userCode,
          userEmail,
          anon: isAnon,
          submittedBy,
          date
        }
      });
    }

    if (action === 'status') {
      if (!dbUser || !['ADMIN', 'STAFF'].includes(String(dbUser.role).toUpperCase())) {
        return res.status(403).json({ ok: false, reason: 'Only Staff or Administrators can change suggestion status.' });
      }

      const id = parseInt(String(body.id || '').replace(/\D/g, ''), 10) || 0;
      const status = body.status || 'Approved';
      const actor = `${dbUser.full_name} (${dbUser.role})`;

      if (id > 0) {
        await db.query('UPDATE suggestions SET status = $1, updated_at = NOW() WHERE id = $2', [status, id]);

        if (status === 'Approved') {
          const sgRes = await db.query('SELECT * FROM suggestions WHERE id = $1', [id]);
          const sg = sgRes.rows[0];
          if (sg) {
            const numPrice = Math.max(10, parseFloat(String(sg.price || '55').replace(/[^0-9.]/g, '')) || 55);
            if (sg.type === 'Stall') {
              const desc = (sg.description && sg.description.length >= 20)
                ? sg.description
                : `${sg.description || sg.name} — Community-suggested hidden stall approved by Admin.`;
              const landmark = sg.landmark_directions || `Community-spotted hidden gem at ${sg.location}.`;
              const history = JSON.stringify([{
                timestamp: new Date().toISOString(),
                from: 'PENDING',
                to: 'ACTIVE',
                action: 'Approved from community suggestion'
              }]);

              await db.query(
                `INSERT INTO stalls
                  (name, category, location, avg_price, contact_number, open_time, close_time, landmark_directions, walking_mins, is_hidden_gem, status, description, owner_id, date_added, history_json)
                 VALUES ($1,$2,$3,$4,'09170000000','08:00','19:00',$5,4,1,'ACTIVE',$6,$7,CURRENT_DATE,$8)
                 ON CONFLICT (name, location) DO NOTHING`,
                [sg.name, sg.category, sg.location, numPrice, landmark, desc, sg.user_code || 'u-002', history]
              );
            } else {
              await db.query(
                `INSERT INTO foods (food_code, stall_id, name, category, price, rating, is_popular, description)
                 VALUES ($1, 1, $2, $3, $4, 4.6, 1, $5)
                 ON CONFLICT (food_code) DO NOTHING`,
                [`fd_sg_${id}`, sg.name, sg.category, numPrice, sg.description || `Student-suggested dish at ${sg.location}.`]
              );
            }
            await writeAudit(actor, 'APPROVE_SUGGESTION', id, `Approved ${sg.type} suggestion "${sg.name}".`);
          }
        }
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ ok: false, reason: 'Unknown action' });
  } catch (err) {
    return res.status(500).json({ ok: false, reason: err.message });
  }
};