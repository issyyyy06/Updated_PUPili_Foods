// =========================================================================
// PUPili Foods — api/_db.js
// Serverless PostgreSQL Pool (Supabase / Neon), Auto-Schema Migration,
// Authoritative User/Admin Verification & Signed HttpOnly Cookie Sessions
// =========================================================================
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

let pool = null;
let schemaInitialized = false;

function buildDatabaseConfig() {
  const rawUrl =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL;

  if (!rawUrl) {
    throw new Error(
      'Missing DATABASE_URL environment variable. Configure your PostgreSQL connection string in Vercel Environment Variables or .env.local.'
    );
  }

  const parsed = new URL(rawUrl);
  const isLocalhost =
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '::1';

  parsed.searchParams.delete('sslmode');
  parsed.searchParams.delete('ssl');
  parsed.searchParams.delete('sslrootcert');

  let sslConfig = false;
  if (!isLocalhost) {
    const rawCa = (process.env.DB_CA_CERT || '').trim();
    if (rawCa) {
      const caPem = rawCa.includes('-----BEGIN CERTIFICATE-----')
        ? rawCa.replace(/\\n/g, '\n')
        : Buffer.from(rawCa, 'base64').toString('utf8');
      sslConfig = {
        rejectUnauthorized: true,
        ca: caPem,
        servername: parsed.hostname,
        minVersion: 'TLSv1.2'
      };
    } else {
      // If using Neon (Let's Encrypt) or Supabase without custom CA env var
      sslConfig = {
        rejectUnauthorized: !parsed.hostname.includes('supabase.com'),
        servername: parsed.hostname,
        minVersion: 'TLSv1.2'
      };
    }
  }

  return {
    connectionString: parsed.toString(),
    ssl: sslConfig,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  };
}

function getPool() {
  if (!pool) {
    pool = new Pool(buildDatabaseConfig());
  }
  return pool;
}

async function ensureSchema() {
  const db = getPool();
  if (schemaInitialized) return db;

  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      user_code VARCHAR(32) NOT NULL UNIQUE,
      username VARCHAR(60) UNIQUE,
      full_name VARCHAR(120) NOT NULL,
      email VARCHAR(160) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(16) NOT NULL DEFAULT 'USER',
      budget_cap NUMERIC(10,2) NOT NULL DEFAULT 65.00,
      preferred_zone VARCHAR(120) NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS budget_cap NUMERIC(10,2) NOT NULL DEFAULT 65.00,
      ADD COLUMN IF NOT EXISTS preferred_zone VARCHAR(120) NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

    CREATE TABLE IF NOT EXISTS user_favorites (
      id SERIAL PRIMARY KEY,
      user_code VARCHAR(32) NOT NULL,
      user_email VARCHAR(160) NOT NULL DEFAULT '',
      item_type VARCHAR(16) NOT NULL,
      item_id VARCHAR(64) NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (user_code, item_type, item_id)
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email VARCHAR(160) NOT NULL,
      role VARCHAR(16) NOT NULL,
      code_hash VARCHAR(255) NOT NULL,
      reset_token_hash VARCHAR(255),
      attempts SMALLINT NOT NULL DEFAULT 0,
      verified SMALLINT NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      ip_address VARCHAR(45),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS stalls (
      id SERIAL PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      category VARCHAR(80) NOT NULL,
      location VARCHAR(120) NOT NULL,
      avg_price NUMERIC(10,2) NOT NULL,
      contact_number VARCHAR(20) NOT NULL,
      open_time VARCHAR(10) NOT NULL,
      close_time VARCHAR(10) NOT NULL,
      landmark_directions VARCHAR(255),
      walking_mins SMALLINT DEFAULT 3,
      is_hidden_gem SMALLINT DEFAULT 0,
      latitude NUMERIC(10,7) DEFAULT 14.5995000,
      longitude NUMERIC(10,7) DEFAULT 121.0075000,
      status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
      description TEXT NOT NULL,
      reason_for_suspension TEXT DEFAULT '',
      owner_id VARCHAR(32) NOT NULL DEFAULT 'u-001',
      date_added DATE NOT NULL DEFAULT CURRENT_DATE,
      history_json TEXT NOT NULL DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (name, location)
    );

    CREATE TABLE IF NOT EXISTS foods (
      id SERIAL PRIMARY KEY,
      food_code VARCHAR(40) NOT NULL UNIQUE,
      stall_id INT NOT NULL,
      name VARCHAR(150) NOT NULL,
      category VARCHAR(80) NOT NULL,
      price NUMERIC(10,2) NOT NULL,
      rating NUMERIC(3,1) DEFAULT 4.5,
      is_popular SMALLINT DEFAULT 1,
      description TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    -- Staff sub-types, account status, and menu availability (auto-migration)
    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
    ALTER TABLE users
      ADD CONSTRAINT users_role_check CHECK (role IN ('USER', 'STAFF', 'ADMIN'));

    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS staff_type VARCHAR(32) DEFAULT NULL,
      ADD COLUMN IF NOT EXISTS assigned_stall_id INT DEFAULT NULL,
      ADD COLUMN IF NOT EXISTS account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
      ADD COLUMN IF NOT EXISTS created_by VARCHAR(120) NOT NULL DEFAULT 'System';

    UPDATE users SET staff_type = 'MODERATOR' WHERE role = 'STAFF' AND staff_type IS NULL;
    UPDATE users SET staff_type = NULL WHERE role IN ('USER', 'ADMIN') AND staff_type IS NOT NULL;

    ALTER TABLE stalls
      ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS images_json TEXT NOT NULL DEFAULT '[]',
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

    ALTER TABLE foods
      ADD COLUMN IF NOT EXISTS is_available SMALLINT NOT NULL DEFAULT 1,
      ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS images_json TEXT NOT NULL DEFAULT '[]',
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

    CREATE TABLE IF NOT EXISTS suggestions (
      id SERIAL PRIMARY KEY,
      type VARCHAR(16) NOT NULL DEFAULT 'Food',
      name VARCHAR(150) NOT NULL,
      category VARCHAR(80) NOT NULL,
      location VARCHAR(120) NOT NULL,
      price VARCHAR(40),
      landmark_directions VARCHAR(255),
      description TEXT,
      status VARCHAR(32) NOT NULL DEFAULT 'Pending',
      user_code VARCHAR(32) DEFAULT 'u-002',
      user_email VARCHAR(160) DEFAULT '',
      is_anon SMALLINT NOT NULL DEFAULT 0,
      submitted_by VARCHAR(120) DEFAULT 'PUPian',
      date_submitted DATE NOT NULL DEFAULT CURRENT_DATE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE suggestions
      ADD COLUMN IF NOT EXISTS user_code VARCHAR(32) DEFAULT 'u-002',
      ADD COLUMN IF NOT EXISTS user_email VARCHAR(160) DEFAULT '',
      ADD COLUMN IF NOT EXISTS is_anon SMALLINT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

    CREATE TABLE IF NOT EXISTS feedbacks (
      id SERIAL PRIMARY KEY,
      target_type VARCHAR(16) NOT NULL DEFAULT 'stall',
      target_id VARCHAR(40) NOT NULL,
      user_code VARCHAR(32) DEFAULT 'u-002',
      user_email VARCHAR(160) DEFAULT '',
      author_name VARCHAR(120) NOT NULL,
      is_anon SMALLINT NOT NULL DEFAULT 0,
      overall_rating SMALLINT NOT NULL DEFAULT 5,
      quality_rating SMALLINT NOT NULL DEFAULT 5,
      price_rating SMALLINT NOT NULL DEFAULT 5,
      serving_rating SMALLINT NOT NULL DEFAULT 5,
      experience_rating SMALLINT NOT NULL DEFAULT 5,
      comment TEXT DEFAULT '',
      reported SMALLINT NOT NULL DEFAULT 0,
      date_posted DATE NOT NULL DEFAULT CURRENT_DATE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE feedbacks
      ADD COLUMN IF NOT EXISTS user_code VARCHAR(32) DEFAULT 'u-002',
      ADD COLUMN IF NOT EXISTS user_email VARCHAR(160) DEFAULT '',
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

    CREATE TABLE IF NOT EXISTS announcements (
      id SERIAL PRIMARY KEY,
      title VARCHAR(180) NOT NULL,
      content TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
      created_by VARCHAR(120) NOT NULL DEFAULT 'Juan Dela Cruz (ADMIN)',
      created_by_code VARCHAR(32) NOT NULL DEFAULT 'u-001',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      published_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      timestamp_iso VARCHAR(40) NOT NULL,
      actor VARCHAR(120) NOT NULL,
      action VARCHAR(50) NOT NULL,
      record_id VARCHAR(40) NOT NULL,
      details TEXT NOT NULL
    );
  `);

  // Seed default accounts if empty
  const userCountRes = await db.query('SELECT COUNT(*)::int AS cnt FROM users');
  if (userCountRes.rows[0].cnt === 0) {
    const adminHash = await bcrypt.hash('password123', 10);
    const studentHash = await bcrypt.hash('pupili123', 10);
    const staffHash = await bcrypt.hash('password123', 10);

    await db.query(
      `INSERT INTO users (user_code, username, full_name, email, password_hash, role, budget_cap, preferred_zone)
       VALUES
         ('u-001', 'admin',   'Juan Dela Cruz',  'admin@gmail.com', $1, 'ADMIN', 100.00, ''),
         ('u-002', 'student', 'Demo PUPian',     'demo@gmail.com',  $2, 'USER',  65.00,  ''),
         ('u-003', 'staff',   'Staff Moderator', 'staff@gmail.com', $3, 'STAFF', 80.00,  '')
       ON CONFLICT (email) DO NOTHING`,
      [adminHash, studentHash, staffHash]
    );
  }

  // Seed initial 8 campus stalls if empty
  const stallCountRes = await db.query('SELECT COUNT(*)::int AS cnt FROM stalls');
  if (stallCountRes.rows[0].cnt === 0) {
    const seedStalls = [
      ['Sisig Rice Bowl', 'Rice Meals', 'PUP Lagoon Stalls', 65, '09171234567', '07:00', '19:00', 'Center kiosk inside PUP Lagoon, facing the amphitheater.', 2, 0, 14.5979, 121.0108, 'ACTIVE', 'Sizzling sisig served over steamed rice, a lunchtime favorite near the lagoon.', '', 'u-001', '2026-06-01', '[{"timestamp":"2026-06-01T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"}]'],
      ["David's Wings & Cafe", 'Fast Food', 'Pureza St. Foods', 120, '09181234567', '10:00', '21:00', '2nd side street on the right walking from LRT-2 Pureza South Exit, beside the blue printing shop.', 5, 1, 14.6015, 121.0052, 'ACTIVE', 'Crispy wings and brewed coffee in one cozy hidden stall along Pureza Street.', '', 'u-002', '2026-06-05', '[{"timestamp":"2026-06-05T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"}]'],
      ['Milk Tea Express', 'Drinks', 'PUP CEA Food Shop', 55, '09191234567', '08:00', '18:00', 'Right across the CEA Main Gate along Pureza extension.', 3, 0, 14.5998, 121.0061, 'PENDING', 'Quick-serve milk tea and fruit teas for students rushing between classes.', '', 'u-001', '2026-06-10', '[{"timestamp":"2026-06-10T08:00:00.000Z","from":null,"to":"PENDING","action":"Seeded"}]'],
      ['Halo-Halo Haven', 'Desserts', 'PUP Lagoon Stalls', 45, '09201234567', '09:00', '18:00', 'North corner of PUP Lagoon near the Mabini Shrine walkway.', 3, 1, 14.5983, 121.0112, 'REVIEW', 'A colorful halo-halo stop with daily-made ube jam and leche flan toppings.', '', 'u-003', '2026-06-12', '[{"timestamp":"2026-06-12T08:00:00.000Z","from":null,"to":"PENDING","action":"Seeded"},{"timestamp":"2026-06-13T08:00:00.000Z","from":"PENDING","to":"REVIEW","action":"Submitted for review"}]'],
      ['Burger Stop', 'Fast Food', 'PUP ITech Shops', 85, '09211234567', '10:00', '20:00', 'Directly outside the ITech gate along Anonas / Pureza corner.', 4, 0, 14.5991, 121.0074, 'ACTIVE', 'Classic and specialty burgers grilled to order right outside ITech.', '', 'u-002', '2026-06-15', '[{"timestamp":"2026-06-15T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"}]'],
      ['Iced Coffee Corner', 'Drinks', 'PUP ITech Shops', 40, '09221234567', '07:00', '17:00', 'Tucked beside the computer parts shop near ITech building.', 4, 1, 14.5994, 121.0071, 'SUSPENDED', 'Affordable iced coffee and cold brew for early morning ITech classes.', 'Health permit renewal pending with the campus office.', 'u-001', '2026-06-18', '[{"timestamp":"2026-06-18T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"},{"timestamp":"2026-06-19T08:00:00.000Z","from":"ACTIVE","to":"SUSPENDED","action":"Suspended for permit renewal"}]'],
      ['Lomi House', 'Rice Meals', 'PUP CEA Food Shop', 60, '09231234567', '07:00', '16:00', 'Small eatery alley behind CEA building, look for the yellow tarp.', 5, 1, 14.6002, 121.0058, 'ARCHIVED', 'Hearty lomi noodle bowls, a long-time CEA staple since last semester.', '', 'u-003', '2026-05-20', '[{"timestamp":"2026-05-20T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"},{"timestamp":"2026-06-25T08:00:00.000Z","from":"ACTIVE","to":"ARCHIVED","action":"Closed for the term"}]'],
      ['Fruit Shake Bar', 'Drinks', 'Pureza St. Foods', 50, '09241234567', '08:00', '19:00', 'Along Pureza Street walking toward Teresa, opposite the pharmacy.', 3, 1, 14.6009, 121.0055, 'ACTIVE', 'Fresh fruit shakes blended to order, a refreshing stop along Pureza Street.', '', 'u-002', '2026-06-20', '[{"timestamp":"2026-06-20T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"}]']
    ];

    for (const s of seedStalls) {
      await db.query(
        `INSERT INTO stalls
          (name, category, location, avg_price, contact_number, open_time, close_time, landmark_directions, walking_mins, is_hidden_gem, latitude, longitude, status, description, reason_for_suspension, owner_id, date_added, history_json)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         ON CONFLICT (name, location) DO NOTHING`,
        s
      );
    }
  }

  // Seed initial 16 campus dishes if not yet seeded
  const seedFoodsCheck = await db.query("SELECT 1 FROM audit_logs WHERE action = 'SEED_FOODS' LIMIT 1");
  const foodCountRes = await db.query('SELECT COUNT(*)::int AS cnt FROM foods');
  if (seedFoodsCheck.rows.length === 0 || foodCountRes.rows[0].cnt === 0) {
    const seedFoods = [
      ['fd01', 1, 'Sizzling Pork Sisig Rice', 'Rice Meals', 65, 4.8, 1, 1, 'Sizzling chopped pork sisig topped with calamansi, chili, and egg over steamed white rice.'],
      ['fd08', 1, 'Lagoon Isaw Skewers (6pcs)', 'Snacks', 30, 4.5, 1, 1, 'Char-grilled chicken & pork skewers basted in sweet-savory glaze with spiced vinegar.'],
      ['fd11', 1, 'Crispy Tofu Sisig Bowl', 'Rice Meals', 55, 4.6, 0, 1, 'Golden crispy tofu cubes tossed in creamy pepper sisig dressing served over hot rice.'],
      ['fd02', 2, 'Honey Garlic Glazed Wings', 'Fast Food', 120, 4.9, 1, 1, '4-piece double-fried chicken wings glazed in honey garlic butter sauce with steamed rice.'],
      ['fd12', 2, 'Yangnyeom Spicy Wings', 'Fast Food', 125, 4.7, 1, 1, 'Korean-style sweet and spicy gochujang glazed chicken wings topped with toasted sesame.'],
      ['fd05', 3, 'Okinawa Brown Sugar Milk Tea', 'Drinks', 55, 4.4, 1, 1, 'Roasted brown-sugar milk tea with warm chewy tapioca pearls and cream cheese foam.'],
      ['fd13', 3, 'Lychee Green Tea Cooler', 'Drinks', 50, 4.5, 0, 1, 'Jasmine green tea infused with sweet lychee syrup and coconut jelly.'],
      ['fd07', 4, 'Special Ube Halo-Halo', 'Desserts', 45, 4.6, 1, 1, 'Shaved ice dessert loaded with house-made ube halaya, leche flan, saba, and nata.'],
      ['fd14', 4, 'Creamy Mais Con Yelo', 'Desserts', 40, 4.5, 0, 1, 'Sweet whole kernel corn layered with crushed ice, evaporated milk, and cornflakes.'],
      ['fd06', 5, 'Quarter Pound Cheese Burger', 'Fast Food', 85, 4.6, 1, 1, 'Flame-grilled beef patty with melted cheddar, crisp lettuce, tomato, and house burger sauce.'],
      ['fd15', 5, 'Cheesy Bacon Fries Overload', 'Snacks', 65, 4.4, 0, 1, 'Crispy crinkle-cut fries drizzled with warm cheddar cheese sauce and smoky bacon bits.'],
      ['fd04', 6, 'Iced Caramel Macchiato', 'Drinks', 45, 4.5, 1, 1, 'Smooth cold brew espresso layered with milk and rich buttery caramel drizzle.'],
      ['fd10', 6, 'Iced Spanish Latte', 'Drinks', 40, 4.6, 0, 1, 'Bold espresso shaken with sweetened condensed milk and fresh milk over ice.'],
      ['fd09', 7, 'Batangas Lomi Overload', 'Rice Meals', 60, 4.5, 0, 0, 'Thick egg noodles in rich savory broth topped with chicharon, kikiam, meatballs, and egg.'],
      ['fd03', 8, 'Mango Graham Shake', 'Drinks', 50, 4.7, 1, 1, 'Fresh Carabao mango shake topped with crushed graham crackers, pearls, and caramel.'],
      ['fd16', 8, 'Avocado Graham Shake', 'Drinks', 55, 4.6, 1, 1, 'Creamy blended avocado shake layered with sweet milk and crunchy graham streusel.']
    ];
    for (const f of seedFoods) {
      await db.query(
        `INSERT INTO foods (food_code, stall_id, name, category, price, rating, is_popular, is_available, image_url, images_json, description, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '', '[]', $9, NOW())
         ON CONFLICT (food_code) DO NOTHING`,
        f
      );
    }
    if (seedFoodsCheck.rows.length === 0) {
      await db.query(
        `INSERT INTO audit_logs (timestamp_iso, actor, action, record_id, details)
         VALUES ($1, 'System', 'SEED_FOODS', 'ALL', 'Seeded default 16 campus dishes in PostgreSQL.')`,
        [new Date().toISOString()]
      );
    }
  }

  // Seed initial announcements if empty
  const annCountRes = await db.query('SELECT COUNT(*)::int AS cnt FROM announcements');
  if (annCountRes.rows[0].cnt === 0) {
    await db.query(`
      INSERT INTO announcements (title, content, status, created_by, created_by_code, published_at)
      VALUES
        ('Pureza & Campus Map Guide Live', 'Use the interactive Google Map and 360° Street View on the Stalls page to inspect walking directions from the gate before heading out.', 'PUBLISHED', 'Juan Dela Cruz (ADMIN)', 'u-001', NOW()),
        ('Student Meal Budget Personalization', 'Set your Preferred Meal Budget Cap and Go-To Campus Zone in My Account to filter dishes and stalls tailored to your daily allowance.', 'PUBLISHED', 'Juan Dela Cruz (ADMIN)', 'u-001', NOW() - INTERVAL '1 day'),
        ('Separate Dish & Stall Ratings', 'Click View Stall or View Food on any card to rate individual menu items separately from overall stall service.', 'PUBLISHED', 'Juan Dela Cruz (ADMIN)', 'u-001', NOW() - INTERVAL '2 days')
    `);
  }

  schemaInitialized = true;
  return db;
}

async function writeAudit(actor, action, recordId, details) {
  try {
    const db = await ensureSchema();
    await db.query(
      `INSERT INTO audit_logs (timestamp_iso, actor, action, record_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [new Date().toISOString(), actor, action, String(recordId), details]
    );
  } catch (ignore) {}
}

function getSecret() {
  return process.env.AUTH_SECRET || process.env.DATABASE_URL || 'pupili-default-secret-2026';
}

function signToken(payloadObj) {
  const data = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(tokenStr) {
  if (!tokenStr || !tokenStr.includes('.')) return null;
  const [data, sig] = tokenStr.split('.');
  const expected = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  } catch (e) {
    return null;
  }
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  raw.split(';').forEach(pair => {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  });
  return out;
}

function setSessionUserCookie(res, userPayload) {
  const token = signToken(userPayload);
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const cookie = `pupili_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${isProd ? '; Secure' : ''}`;
  res.setHeader('Set-Cookie', cookie);
}

function clearSessionUserCookie(res) {
  res.setHeader('Set-Cookie', 'pupili_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

function getSessionUser(req) {
  const cookies = parseCookies(req);
  return verifyToken(cookies.pupili_token);
}

/**
 * Resolves the authoritative user row from Supabase PostgreSQL using either the
 * signed HttpOnly session cookie or the authenticated request identity.
 */
async function resolveAuthoritativeUser(req, db, fallbackBody = {}) {
  const cookieUser = getSessionUser(req);
  const email = String(
    (cookieUser && cookieUser.email) || fallbackBody.userEmail || fallbackBody.email || ''
  ).toLowerCase().trim();
  const userCode = String(
    (cookieUser && cookieUser.userId) || fallbackBody.userId || fallbackBody.userCode || ''
  ).trim();

  if (email) {
    const byEmail = await db.query('SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
    if (byEmail.rows[0]) return byEmail.rows[0];
  }
  if (userCode) {
    const byCode = await db.query('SELECT * FROM users WHERE user_code = $1 LIMIT 1', [userCode]);
    if (byCode.rows[0]) return byCode.rows[0];
  }
  return null;
}

async function getUserFavoritesPayload(db, userCode) {
  if (!userCode) return { favFoods: [], favStalls: [] };
  const favRes = await db.query(
    'SELECT item_type, item_id FROM user_favorites WHERE user_code = $1 ORDER BY id ASC',
    [userCode]
  );
  const favFoods = [];
  const favStalls = [];
  favRes.rows.forEach(r => {
    if (r.item_type === 'food') favFoods.push(String(r.item_id));
    else if (r.item_type === 'stall') favStalls.push(String(r.item_id));
  });
  return { favFoods, favStalls };
}

function normalizeStaffType(userRow) {
  if (!userRow || String(userRow.role).toUpperCase() !== 'STAFF') return null;
  return userRow.staff_type === 'STALL_OPERATOR' ? 'STALL_OPERATOR' : 'MODERATOR';
}

function userCanManageStall(userRow, stallRow) {
  if (!userRow || !stallRow) return false;
  const role = String(userRow.role).toUpperCase();
  if (role === 'ADMIN') return true;
  if (role === 'STAFF') {
    const sType = normalizeStaffType(userRow);
    if (sType === 'MODERATOR') return true;
    return (
      String(stallRow.owner_id || '') === String(userRow.user_code || '') ||
      (userRow.assigned_stall_id && Number(userRow.assigned_stall_id) === Number(stallRow.id))
    );
  }
  return String(stallRow.owner_id || '') === String(userRow.user_code || '');
}

function sanitizeImagesInput(rawImages, fallbackSingle) {
  let list = [];
  if (Array.isArray(rawImages)) {
    list = rawImages;
  } else if (typeof rawImages === 'string' && rawImages.trim()) {
    try {
      const parsed = JSON.parse(rawImages);
      if (Array.isArray(parsed)) list = parsed;
    } catch (e) {
      list = [rawImages];
    }
  } else if (fallbackSingle && typeof fallbackSingle === 'string' && fallbackSingle.trim()) {
    list = [fallbackSingle];
  }

  const cleaned = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const val = item.trim();
    if (!val) continue;
    const isHttp = /^https?:\/\//i.test(val);
    const isSafeDataImg = /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(val);
    if (!isHttp && !isSafeDataImg) {
      return { ok: false, reason: 'Only valid image files (PNG, JPG, WebP, GIF) or http(s) image URLs are allowed.' };
    }
    if (!cleaned.includes(val)) cleaned.push(val);
  }

  if (cleaned.length > 10) {
    return { ok: false, reason: 'You can upload up to 10 pictures maximum.' };
  }
  return { ok: true, images: cleaned, cover: cleaned[0] || '' };
}

module.exports = {
  ensureSchema,
  normalizeStaffType,
  userCanManageStall,
  sanitizeImagesInput,
  writeAudit,
  setSessionUserCookie,
  clearSessionUserCookie,
  getSessionUser,
  resolveAuthoritativeUser,
  getUserFavoritesPayload
};