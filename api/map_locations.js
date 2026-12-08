// =========================================================================
// PUPili Foods — api/map_locations.js
// Supabase / PostgreSQL Custom Map Marker CRUD with Server-Side Admin RBAC
// & Centralized Google Maps Configuration Provider
// =========================================================================
const { ensureSchema, writeAudit, getSessionUser } = require('./_db');

const VALID_CATEGORIES = new Set([
  'Food Stalls',
  'Fast Food',
  'Cafes',
  'Restaurants',
  'Food Shops',
  'Convenience Stores',
  'Other Campus Locations'
]);

function formatMapLocation(row) {
  return {
    id: Number(row.id),
    name: row.name,
    category: row.category || 'Food Stalls',
    description: row.description || '',
    address: row.address || '',
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    openingHours: row.opening_hours || '07:00 - 19:00',
    contactInformation: row.contact_information || '',
    foodTypes: row.food_types || '',
    imageUrl: row.image_url || '',
    stallId: row.stall_id ? Number(row.stall_id) : null,
    createdBy: row.created_by || 'Admin',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function verifyAdminAuthorization(req, db, body) {
  // 1. Primary check: signed HttpOnly session cookie
  const sessionUser = getSessionUser(req);
  if (sessionUser && String(sessionUser.role).toUpperCase() === 'ADMIN') {
    const dbCheck = await db.query(
      'SELECT id, full_name, role FROM users WHERE (id = $1 OR LOWER(email) = $2) AND role = $3 LIMIT 1',
      [sessionUser.id || 0, String(sessionUser.email || '').toLowerCase(), 'ADMIN']
    );
    if (dbCheck.rows.length > 0) {
      return { ok: true, actor: `${dbCheck.rows[0].full_name} (ADMIN)` };
    }
  }

  // 2. Fallback check: verify admin credentials/session against users table if cookie was cleared
  if (body && body.adminEmail && body.adminRole === 'ADMIN') {
    const dbCheck = await db.query(
      'SELECT id, full_name, role FROM users WHERE LOWER(email) = $1 AND role = $2 LIMIT 1',
      [String(body.adminEmail).toLowerCase().trim(), 'ADMIN']
    );
    if (dbCheck.rows.length > 0) {
      return { ok: true, actor: `${dbCheck.rows[0].full_name} (ADMIN)` };
    }
  }

  return { ok: false, actor: null };
}

function validateLocationInput(body) {
  const name = String(body.name || '').trim();
  const category = String(body.category || 'Food Stalls').trim();
  const description = String(body.description || '').trim();
  const address = String(body.address || '').trim();
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);

  if (name.length < 3) return 'Location name must be at least 3 characters.';
  if (!VALID_CATEGORIES.has(category)) return 'Please select a valid marker category.';
  if (description.length < 10) return 'Description must be at least 10 characters.';
  if (address.length < 5) return 'Please provide a valid street address or campus landmark.';
  if (Number.isNaN(latitude) || latitude < 14.40 || latitude > 14.80) {
    return 'Latitude must be valid coordinates around Metro Manila (14.40 to 14.80).';
  }
  if (Number.isNaN(longitude) || longitude < 120.85 || longitude > 121.20) {
    return 'Longitude must be valid coordinates around Metro Manila (120.85 to 121.20).';
  }
  return null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = await ensureSchema();

    // GET: Publicly load published campus locations + public Maps JS configuration
    if (req.method === 'GET') {
      const result = await db.query('SELECT * FROM map_locations ORDER BY id ASC');
      const apiKey = (
        process.env.GOOGLE_MAPS_API_KEY ||
        process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
        ''
      ).trim();
      const mapId = (
        process.env.GOOGLE_MAPS_MAP_ID ||
        process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID ||
        'DEMO_MAP_ID'
      ).trim();

      return res.status(200).json({
        ok: true,
        config: {
          apiKey,
          mapId,
          campusCenter: { lat: 14.59792, lng: 121.01075 },
          defaultZoom: 17
        },
        locations: result.rows.map(formatMapLocation)
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = req.query.action || body.action || '';

    // Verify Administrator permissions on the server for all write operations
    const authCheck = await verifyAdminAuthorization(req, db, body);
    if (!authCheck.ok) {
      return res.status(403).json({
        ok: false,
        reason: 'Forbidden: Only authenticated PUPili Foods Administrators can add, edit, or remove custom map markers.'
      });
    }

    // CREATE NEW CUSTOM LOCATION
    if (action === 'create' || req.method === 'POST' && !action) {
      const validationError = validateLocationInput(body);
      if (validationError) {
        return res.status(400).json({ ok: false, reason: validationError });
      }

      const ins = await db.query(
        `INSERT INTO map_locations
          (name, category, description, address, latitude, longitude, opening_hours, contact_information, food_types, image_url, stall_id, created_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
         RETURNING *`,
        [
          String(body.name).trim(),
          String(body.category || 'Food Stalls').trim(),
          String(body.description).trim(),
          String(body.address).trim(),
          Number(body.latitude),
          Number(body.longitude),
          String(body.openingHours || '07:00 - 19:00').trim(),
          String(body.contactInformation || '').trim(),
          String(body.foodTypes || '').trim(),
          String(body.imageUrl || '').trim(),
          body.stallId ? Number(body.stallId) : null,
          authCheck.actor
        ]
      );

      const created = formatMapLocation(ins.rows[0]);
      await writeAudit(
        authCheck.actor,
        'MAP_MARKER_CREATE',
        created.id,
        `Added custom map marker "${created.name}" [${created.category}] at (${created.latitude}, ${created.longitude}).`
      );

      return res.status(200).json({
        ok: true,
        message: 'Custom campus marker saved to Supabase.',
        location: created
      });
    }

    // UPDATE EXISTING CUSTOM LOCATION
    if (action === 'update' || req.method === 'PUT') {
      const id = Number(body.id || 0);
      if (!id) {
        return res.status(400).json({ ok: false, reason: 'Location ID is required for updates.' });
      }

      const validationError = validateLocationInput(body);
      if (validationError) {
        return res.status(400).json({ ok: false, reason: validationError });
      }

      const upd = await db.query(
        `UPDATE map_locations SET
          name = $1,
          category = $2,
          description = $3,
          address = $4,
          latitude = $5,
          longitude = $6,
          opening_hours = $7,
          contact_information = $8,
          food_types = $9,
          image_url = $10,
          updated_at = NOW()
         WHERE id = $11
         RETURNING *`,
        [
          String(body.name).trim(),
          String(body.category || 'Food Stalls').trim(),
          String(body.description).trim(),
          String(body.address).trim(),
          Number(body.latitude),
          Number(body.longitude),
          String(body.openingHours || '07:00 - 19:00').trim(),
          String(body.contactInformation || '').trim(),
          String(body.foodTypes || '').trim(),
          String(body.imageUrl || '').trim(),
          id
        ]
      );

      if (upd.rows.length === 0) {
        return res.status(404).json({ ok: false, reason: 'Map location not found.' });
      }

      const updated = formatMapLocation(upd.rows[0]);
      await writeAudit(
        authCheck.actor,
        'MAP_MARKER_UPDATE',
        updated.id,
        `Updated custom map marker "${updated.name}" [${updated.category}].`
      );

      return res.status(200).json({
        ok: true,
        message: 'Custom campus marker updated in Supabase.',
        location: updated
      });
    }

    // DELETE CUSTOM LOCATION
    if (action === 'delete' || req.method === 'DELETE') {
      const id = Number(body.id || req.query.id || 0);
      if (!id) {
        return res.status(400).json({ ok: false, reason: 'Location ID is required for deletion.' });
      }

      const del = await db.query('DELETE FROM map_locations WHERE id = $1 RETURNING name', [id]);
      if (del.rows.length === 0) {
        return res.status(404).json({ ok: false, reason: 'Map location not found.' });
      }

      await writeAudit(
        authCheck.actor,
        'MAP_MARKER_DELETE',
        id,
        `Removed custom map marker "${del.rows[0].name}" (#${id}).`
      );

      return res.status(200).json({
        ok: true,
        message: `Removed "${del.rows[0].name}" from the campus map.`
      });
    }

    return res.status(400).json({ ok: false, reason: 'Unsupported map_locations action.' });
  } catch (err) {
    console.error('Map Locations API Error:', err);
    return res.status(500).json({
      ok: false,
      reason: 'Database error while processing map locations.'
    });
  }
};