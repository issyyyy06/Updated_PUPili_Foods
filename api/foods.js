// =========================================================================
// PUPili Foods — api/foods.js
// Menu Item CRUD & Availability Toggle for Stall Operators & Admins
// =========================================================================
const { ensureSchema, resolveAuthoritativeUser, writeAudit } = require('./_db');

function formatFoodRow(r) {
  return {
    id: r.food_code,
    dbId: Number(r.id),
    stallId: Number(r.stall_id),
    name: r.name,
    category: r.category,
    price: Number(r.price),
    rating: Number(r.rating || 4.5),
    popular: Boolean(r.is_popular),
    available: r.is_available === undefined ? true : Boolean(r.is_available),
    image: r.image_url || '',
    description: r.description || ''
  };
}

async function authorizeStallMenuWrite(db, dbUser, stallId) {
  if (!dbUser) return { ok: false, reason: 'Authentication required.' };
  const role = String(dbUser.role || '').toUpperCase();
  if (role === 'ADMIN') return { ok: true };

  const stallRes = await db.query('SELECT id, name, owner_id FROM stalls WHERE id = $1 LIMIT 1', [Number(stallId)]);
  const stall = stallRes.rows[0];
  if (!stall) return { ok: false, reason: 'Target stall not found.' };

  if (role === 'STAFF') {
    const isOwner =
      String(stall.owner_id) === String(dbUser.user_code) ||
      (dbUser.assigned_stall_id && Number(dbUser.assigned_stall_id) === Number(stall.id));
    if (isOwner) return { ok: true, stall };
  }
  return { ok: false, reason: 'Forbidden: You can only manage menu items for your assigned stall.' };
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = await ensureSchema();

    if (req.method === 'GET') {
      const rowsRes = await db.query('SELECT * FROM foods ORDER BY id ASC');
      return res.status(200).json({
        ok: true,
        foods: rowsRes.rows.map(formatFoodRow)
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = req.query.action || body.action || 'create';
    const dbUser = await resolveAuthoritativeUser(req, db, body);

    if (action === 'create') {
      const stallId = Number(body.stallId || 0);
      const authz = await authorizeStallMenuWrite(db, dbUser, stallId);
      if (!authz.ok) return res.status(403).json({ ok: false, reason: authz.reason });

      const name = String(body.name || '').trim();
      const category = String(body.category || 'Rice Meals').trim();
      const price = Number(body.price);
      const description = String(body.description || '').trim();
      const isPopular = body.popular ? 1 : 0;
      const isAvailable = body.available === false ? 0 : 1;
      const imageUrl = String(body.image || '').trim();

      if (name.length < 2) return res.status(400).json({ ok: false, reason: 'Dish name must be at least 2 characters.' });
      if (!Number.isFinite(price) || price <= 0 || price > 5000) {
        return res.status(400).json({ ok: false, reason: 'Please enter a valid price greater than ₱0.' });
      }

      const foodCode = `fd_${Date.now().toString(36)}`;
      const ins = await db.query(
        `INSERT INTO foods (food_code, stall_id, name, category, price, rating, is_popular, is_available, image_url, description, updated_at)
         VALUES ($1, $2, $3, $4, $5, 4.6, $6, $7, $8, $9, NOW())
         RETURNING *`,
        [foodCode, stallId, name, category, Number(price.toFixed(2)), isPopular, isAvailable, imageUrl, description]
      );

      await writeAudit(`${dbUser.full_name} (${dbUser.user_code})`, 'CREATE_FOOD', foodCode, `Added dish "${name}" (₱${price}) to Stall #${stallId}.`);
      return res.status(200).json({ ok: true, message: 'Menu item added!', food: formatFoodRow(ins.rows[0]) });
    }

    if (action === 'update') {
      const foodCode = String(body.id || body.foodCode || '').trim();
      const existingRes = await db.query('SELECT * FROM foods WHERE food_code = $1 LIMIT 1', [foodCode]);
      const existing = existingRes.rows[0];
      if (!existing) return res.status(404).json({ ok: false, reason: 'Menu item not found.' });

      const authz = await authorizeStallMenuWrite(db, dbUser, existing.stall_id);
      if (!authz.ok) return res.status(403).json({ ok: false, reason: authz.reason });

      const name = String(body.name ?? existing.name).trim();
      const category = String(body.category ?? existing.category).trim();
      const price = body.price !== undefined ? Number(body.price) : Number(existing.price);
      const description = String(body.description ?? existing.description ?? '').trim();
      const isPopular = body.popular !== undefined ? (body.popular ? 1 : 0) : existing.is_popular;
      const isAvailable = body.available !== undefined ? (body.available ? 1 : 0) : existing.is_available;

      const upd = await db.query(
        `UPDATE foods
         SET name = $1, category = $2, price = $3, description = $4, is_popular = $5, is_available = $6, updated_at = NOW()
         WHERE food_code = $7
         RETURNING *`,
        [name, category, Number(price.toFixed(2)), description, isPopular, isAvailable, foodCode]
      );

      await writeAudit(`${dbUser.full_name} (${dbUser.user_code})`, 'UPDATE_FOOD', foodCode, `Updated dish "${name}" (₱${price}).`);
      return res.status(200).json({ ok: true, message: 'Menu item updated!', food: formatFoodRow(upd.rows[0]) });
    }

    if (action === 'toggle_availability') {
      const foodCode = String(body.id || body.foodCode || '').trim();
      const existingRes = await db.query('SELECT * FROM foods WHERE food_code = $1 LIMIT 1', [foodCode]);
      const existing = existingRes.rows[0];
      if (!existing) return res.status(404).json({ ok: false, reason: 'Menu item not found.' });

      const authz = await authorizeStallMenuWrite(db, dbUser, existing.stall_id);
      if (!authz.ok) return res.status(403).json({ ok: false, reason: authz.reason });

      const nextAvail = existing.is_available ? 0 : 1;
      const upd = await db.query(
        'UPDATE foods SET is_available = $1, updated_at = NOW() WHERE food_code = $2 RETURNING *',
        [nextAvail, foodCode]
      );
      await writeAudit(`${dbUser.full_name} (${dbUser.user_code})`, 'TOGGLE_FOOD_AVAIL', foodCode, `Marked "${existing.name}" as ${nextAvail ? 'Available' : 'Sold Out'}.`);
      return res.status(200).json({
        ok: true,
        message: `${existing.name} marked as ${nextAvail ? 'Available' : 'Sold Out'}.`,
        food: formatFoodRow(upd.rows[0])
      });
    }

    if (action === 'delete') {
      const foodCode = String(body.id || body.foodCode || '').trim();
      const existingRes = await db.query('SELECT * FROM foods WHERE food_code = $1 LIMIT 1', [foodCode]);
      const existing = existingRes.rows[0];
      if (!existing) return res.status(404).json({ ok: false, reason: 'Menu item not found.' });

      const authz = await authorizeStallMenuWrite(db, dbUser, existing.stall_id);
      if (!authz.ok) return res.status(403).json({ ok: false, reason: authz.reason });

      await db.query('DELETE FROM foods WHERE food_code = $1', [foodCode]);
      await writeAudit(`${dbUser.full_name} (${dbUser.user_code})`, 'DELETE_FOOD', foodCode, `Deleted dish "${existing.name}".`);
      return res.status(200).json({ ok: true, message: 'Menu item removed.' });
    }

    return res.status(400).json({ ok: false, reason: 'Unsupported food action.' });
  } catch (err) {
    return res.status(500).json({ ok: false, reason: err.message });
  }
};