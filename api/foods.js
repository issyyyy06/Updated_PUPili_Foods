// =========================================================================
// PUPili Foods — api/foods.js
// Menu Item CRUD & Availability Toggle for Stall Operators & Admins
// =========================================================================
const {
  ensureSchema,
  resolveAuthoritativeUser,
  normalizeStaffType,
  sanitizeImagesInput,
  writeAudit
} = require('./_db');

function parseFoodImages(r) {
  let images = [];
  try {
    const parsed = JSON.parse(r.images_json || '[]');
    if (Array.isArray(parsed)) {
      images = parsed.filter(u => typeof u === 'string' && u.trim()).slice(0, 10);
    }
  } catch (e) {
    images = [];
  }
  if (!images.length && r.image_url && String(r.image_url).trim()) {
    images = [String(r.image_url).trim()];
  }
  return images;
}

function formatFoodRow(r) {
  const images = parseFoodImages(r);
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
    image: images[0] || '',
    images,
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

  if (role === 'STAFF' && normalizeStaffType(dbUser) === 'STALL_OPERATOR') {
    const isOwner =
      String(stall.owner_id) === String(dbUser.user_code) ||
      (dbUser.assigned_stall_id && Number(dbUser.assigned_stall_id) === Number(stall.id));
    if (isOwner) return { ok: true, stall };
  }
  return { ok: false, reason: 'Forbidden: Only Administrators or the assigned Stall Operator can manage this dish.' };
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
      const imgCheck = sanitizeImagesInput(body.images, body.image);
      if (!imgCheck.ok) return res.status(400).json({ ok: false, reason: imgCheck.reason });

      if (name.length < 2) return res.status(400).json({ ok: false, reason: 'Dish name must be at least 2 characters.' });
      if (!Number.isFinite(price) || price <= 0 || price > 5000) {
        return res.status(400).json({ ok: false, reason: 'Please enter a valid price greater than ₱0.' });
      }

      const foodCode = `fd_${Date.now().toString(36)}`;
      const ins = await db.query(
        `INSERT INTO foods (food_code, stall_id, name, category, price, rating, is_popular, is_available, image_url, images_json, description, updated_at)
         VALUES ($1, $2, $3, $4, $5, 4.6, $6, $7, $8, $9, $10, NOW())
         RETURNING *`,
        [foodCode, stallId, name, category, Number(price.toFixed(2)), isPopular, isAvailable, imgCheck.cover, JSON.stringify(imgCheck.images), description]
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

      let nextCover = existing.image_url || '';
      let nextImagesJson = existing.images_json || '[]';
      if (body.images !== undefined || body.image !== undefined) {
        const imgCheck = sanitizeImagesInput(body.images, body.image);
        if (!imgCheck.ok) return res.status(400).json({ ok: false, reason: imgCheck.reason });
        nextCover = imgCheck.cover;
        nextImagesJson = JSON.stringify(imgCheck.images);
      }

      const upd = await db.query(
        `UPDATE foods
         SET name = $1, category = $2, price = $3, description = $4, is_popular = $5, is_available = $6,
             image_url = $7, images_json = $8, updated_at = NOW()
         WHERE food_code = $9
         RETURNING *`,
        [name, category, Number(price.toFixed(2)), description, isPopular, isAvailable, nextCover, nextImagesJson, foodCode]
      );

      await writeAudit(`${dbUser.full_name} (${dbUser.user_code})`, 'UPDATE_FOOD', foodCode, `Updated dish "${name}" (₱${price}).`);
      return res.status(200).json({ ok: true, message: 'Menu item updated!', food: formatFoodRow(upd.rows[0]) });
    }

    if (action === 'update_images') {
      const foodCode = String(body.id || body.foodCode || '').trim();
      const existingRes = await db.query('SELECT * FROM foods WHERE food_code = $1 LIMIT 1', [foodCode]);
      const existing = existingRes.rows[0];
      if (!existing) return res.status(404).json({ ok: false, reason: 'Menu item not found.' });

      const authz = await authorizeStallMenuWrite(db, dbUser, existing.stall_id);
      if (!authz.ok) return res.status(403).json({ ok: false, reason: authz.reason });

      const imgCheck = sanitizeImagesInput(body.images, body.image);
      if (!imgCheck.ok) return res.status(400).json({ ok: false, reason: imgCheck.reason });

      const upd = await db.query(
        `UPDATE foods SET image_url = $1, images_json = $2, updated_at = NOW() WHERE food_code = $3 RETURNING *`,
        [imgCheck.cover, JSON.stringify(imgCheck.images), foodCode]
      );

      await writeAudit(`${dbUser.full_name} (${dbUser.user_code})`, 'UPDATE_FOOD_IMAGES', foodCode, `Updated ${imgCheck.images.length} picture(s) for dish "${existing.name}".`);
      return res.status(200).json({
        ok: true,
        message: `Saved ${imgCheck.images.length} picture(s) for "${existing.name}" to Supabase!`,
        food: formatFoodRow(upd.rows[0])
      });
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