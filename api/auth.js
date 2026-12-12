// =========================================================================
// PUPili Foods — api/auth.js
// Authentication, Authoritative Session Hydration, Student Meal & Profile
// Settings Persistence, and Per-User Favorites Sync in Supabase PostgreSQL
// =========================================================================
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const {
  ensureSchema,
  writeAudit,
  setSessionUserCookie,
  clearSessionUserCookie,
  getSessionUser,
  resolveAuthoritativeUser,
  getUserFavoritesPayload
} = require('./_db');
const { sendPasswordResetVerificationEmail } = require('./_email');

const VALID_CAMPUS_ZONES = new Set([
  '',
  'All Campus Zones',
  'Pureza St. Foods',
  'PUP Lagoon Stalls',
  'PUP CEA Food Shop',
  'PUP ITech Shops'
]);

function roleDisplayLabel(role) {
  if (role === 'ADMIN') return 'Admin';
  if (role === 'STAFF') return 'Staff';
  return 'Student / User';
}

function validatePasswordPolicy(pw) {
  if (!pw || pw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

async function buildFullUserResponse(db, userRow) {
  const favs = await getUserFavoritesPayload(db, userRow.user_code);
  const zone = userRow.preferred_zone === 'All Campus Zones' ? '' : (userRow.preferred_zone || '');
  const role = String(userRow.role || 'USER').toUpperCase();
  const staffType = role === 'STAFF'
    ? (userRow.staff_type === 'STALL_OPERATOR' ? 'STALL_OPERATOR' : 'MODERATOR')
    : null;

  return {
    id: userRow.id,
    userId: userRow.user_code,
    username: userRow.username || '',
    name: userRow.full_name,
    displayName: userRow.full_name,
    email: userRow.email.toLowerCase(),
    role,
    staffType,
    assignedStallId: userRow.assigned_stall_id ? Number(userRow.assigned_stall_id) : null,
    accountStatus: userRow.account_status || 'ACTIVE',
    budgetCap: Number(userRow.budget_cap) > 0 ? Number(userRow.budget_cap) : 65,
    preferredZone: zone,
    avatarUrl: userRow.avatar_url || '',
    favFoods: favs.favFoods,
    favStalls: favs.favStalls
  };
}

// Admin actions must come from a signed session cookie (never from request-body identity).
async function requireAdmin(req, db, deniedReason) {
  const cookieUser = getSessionUser(req);
  if (!cookieUser || !cookieUser.userId) return { error: deniedReason };
  const r = await db.query('SELECT * FROM users WHERE user_code = $1 LIMIT 1', [String(cookieUser.userId)]);
  const u = r.rows[0];
  if (!u || String(u.role).toUpperCase() !== 'ADMIN' || String(u.account_status || 'ACTIVE').toUpperCase() === 'SUSPENDED') {
    return { error: deniedReason };
  }
  return { admin: u };
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const action = req.query.action || body.action || '';

  try {
    const db = await ensureSchema();

    // 1. CHECK & HYDRATE AUTHORITATIVE SESSION FROM SUPABASE
    if (action === 'session') {
      const dbUser = await resolveAuthoritativeUser(req, db, req.query);
      if (!dbUser) {
        return res.status(200).json({ ok: true, authenticated: false, user: null });
      }
      if (String(dbUser.account_status || 'ACTIVE').toUpperCase() === 'SUSPENDED') {
        clearSessionUserCookie(res);
        return res.status(200).json({ ok: true, authenticated: false, user: null });
      }
      const fullUser = await buildFullUserResponse(db, dbUser);
      setSessionUserCookie(res, {
        id: fullUser.id,
        userId: fullUser.userId,
        username: fullUser.username,
        name: fullUser.name,
        email: fullUser.email,
        role: fullUser.role,
        budgetCap: fullUser.budgetCap,
        preferredZone: fullUser.preferredZone
      });
      return res.status(200).json({
        ok: true,
        authenticated: true,
        user: fullUser
      });
    }

    // 2. LOG OUT
    if (action === 'logout') {
      clearSessionUserCookie(res);
      return res.status(200).json({ ok: true });
    }

    // 3. UPDATE STUDENT MEAL & PROFILE SETTINGS (PERSISTED TO SUPABASE)
    if (action === 'update_profile') {
      let dbUser = await resolveAuthoritativeUser(req, db, body);
      if (!dbUser) {
        return res.status(401).json({
          ok: false,
          reason: 'Your session could not be verified. Please sign in again to save your preferences.'
        });
      }

      const rawName = String(body.displayName ?? body.name ?? dbUser.full_name).trim();
      if (rawName.length < 2 || rawName.length > 120) {
        return res.status(400).json({
          ok: false,
          reason: 'Display Name must be between 2 and 120 characters.'
        });
      }

      const rawBudget = Number(body.budgetCap);
      if (!Number.isFinite(rawBudget) || rawBudget <= 0 || rawBudget > 10000) {
        return res.status(400).json({
          ok: false,
          reason: 'Preferred Meal Budget Cap (₱) must be a positive amount greater than ₱0.'
        });
      }

      let rawZone = String(body.preferredZone ?? '').trim();
      if (!VALID_CAMPUS_ZONES.has(rawZone)) {
        return res.status(400).json({
          ok: false,
          reason: 'Please select a valid Go-To Campus Zone option.'
        });
      }
      if (rawZone === 'All Campus Zones') rawZone = '';

      const avatarUrl = body.avatarUrl !== undefined ? String(body.avatarUrl).trim() : (dbUser.avatar_url || '');

      const updRes = await db.query(
        `UPDATE users
         SET full_name = $1,
             budget_cap = $2,
             preferred_zone = $3,
             avatar_url = $4,
             updated_at = NOW()
         WHERE id = $5
         RETURNING *`,
        [rawName, Number(rawBudget.toFixed(2)), rawZone, avatarUrl, dbUser.id]
      );

      const updatedRow = updRes.rows[0];
      const fullUser = await buildFullUserResponse(db, updatedRow);

      setSessionUserCookie(res, {
        id: fullUser.id,
        userId: fullUser.userId,
        username: fullUser.username,
        name: fullUser.name,
        email: fullUser.email,
        role: fullUser.role,
        budgetCap: fullUser.budgetCap,
        preferredZone: fullUser.preferredZone
      });

      await writeAudit(
        `${fullUser.name} (${fullUser.role})`,
        'UPDATE_PROFILE',
        fullUser.userId,
        `Saved Student Meal & Profile Settings (Name: "${fullUser.name}", Budget Cap: ₱${fullUser.budgetCap}, Zone: "${fullUser.preferredZone || 'All Campus Zones'}").`
      );

      return res.status(200).json({
        ok: true,
        message: 'Student Meal & Profile Settings saved to your account!',
        user: fullUser
      });
    }

    // 4. TOGGLE OR SYNC FAVORITE STALL / FOOD IN SUPABASE
    if (action === 'toggle_favorite') {
      const dbUser = await resolveAuthoritativeUser(req, db, body);
      if (!dbUser) {
        return res.status(401).json({
          ok: false,
          reason: 'Please sign in to save favorites to your account.'
        });
      }

      const itemType = body.itemType === 'food' ? 'food' : (body.itemType === 'stall' ? 'stall' : '');
      const itemId = String(body.itemId || '').trim();
      if (!itemType || !itemId) {
        return res.status(400).json({ ok: false, reason: 'Invalid favorite item specified.' });
      }

      const existing = await db.query(
        `SELECT id FROM user_favorites
         WHERE user_code = $1 AND item_type = $2 AND item_id = $3
         LIMIT 1`,
        [dbUser.user_code, itemType, itemId]
      );

      let isFavorited = false;
      if (existing.rows.length > 0) {
        await db.query('DELETE FROM user_favorites WHERE id = $1', [existing.rows[0].id]);
        isFavorited = false;
      } else {
        await db.query(
          `INSERT INTO user_favorites (user_code, user_email, item_type, item_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_code, item_type, item_id) DO NOTHING`,
          [dbUser.user_code, dbUser.email.toLowerCase(), itemType, itemId]
        );
        isFavorited = true;
      }

      const favs = await getUserFavoritesPayload(db, dbUser.user_code);
      return res.status(200).json({
        ok: true,
        isFavorited,
        favFoods: favs.favFoods,
        favStalls: favs.favStalls
      });
    }

    // 5. STUDENT / USER REGISTRATION
    if (action === 'register') {
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const confirmPassword = String(body.confirmPassword ?? password);
      const requestedRole = String(body.role || 'USER').trim().toUpperCase();

      if (requestedRole !== 'USER') {
        return res.status(403).json({
          ok: false,
          reason: 'Only Student / User accounts can be registered publicly.'
        });
      }

      if (name.length < 2) {
        return res.status(400).json({ ok: false, reason: 'Please enter your full name.' });
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ ok: false, reason: 'Please enter a valid email address.' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ ok: false, reason: 'Passwords do not match.' });
      }
      const policyErr = validatePasswordPolicy(password);
      if (policyErr) {
        return res.status(400).json({ ok: false, reason: policyErr });
      }

      const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
      if (existing.rows.length > 0) {
        return res.status(409).json({
          ok: false,
          reason: 'An account with this email address already exists. Please sign in instead.'
        });
      }

      const maxRes = await db.query('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM users');
      let userCode = `u-${String(maxRes.rows[0].next_id).padStart(3, '0')}`;
      const codeDup = await db.query('SELECT id FROM users WHERE user_code = $1 LIMIT 1', [userCode]);
      if (codeDup.rows.length > 0) {
        userCode = `u-${Date.now().toString().slice(-5)}`;
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const insUser = await db.query(
        `INSERT INTO users (user_code, username, full_name, email, password_hash, role, budget_cap, preferred_zone)
         VALUES ($1, NULL, $2, $3, $4, 'USER', 65.00, '')
         RETURNING *`,
        [userCode, name, email, hashedPassword]
      );

      const fullUser = await buildFullUserResponse(db, insUser.rows[0]);

      setSessionUserCookie(res, {
        id: fullUser.id,
        userId: fullUser.userId,
        username: fullUser.username,
        name: fullUser.name,
        email: fullUser.email,
        role: fullUser.role,
        budgetCap: fullUser.budgetCap,
        preferredZone: fullUser.preferredZone
      });

      await writeAudit(`${name} (USER)`, 'CREATE_USER', userCode, `Registered and signed in new Student/User account (${email}).`);

      return res.status(200).json({
        ok: true,
        authenticated: true,
        message: 'Welcome to PUPili Foods! Redirecting to your dashboard...',
        user: fullUser
      });
    }

    // 6. ROLE-SCOPED LOGIN
    if (action === 'login') {
      const expectedRole = String(body.role || 'USER').trim().toUpperCase();
      if (!['USER', 'STAFF', 'ADMIN'].includes(expectedRole)) {
        return res.status(400).json({ ok: false, reason: 'Invalid authentication module selected.' });
      }

      const identifier = String(body.identifier || body.email || body.username || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!identifier || !password) {
        return res.status(400).json({
          ok: false,
          reason: expectedRole === 'USER'
            ? 'Please enter both your email address and password.'
            : 'Please enter both your username and password.'
        });
      }

      let userRes;
      if (expectedRole === 'USER') {
        userRes = await db.query('SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1', [identifier]);
      } else {
        userRes = await db.query(
          `SELECT * FROM users
           WHERE LOWER(username) = $1 OR LOWER(user_code) = $1 OR LOWER(email) = $1
           LIMIT 1`,
          [identifier]
        );
      }

      const user = userRes.rows[0];
      if (!user) {
        return res.status(401).json({
          ok: false,
          reason: 'Invalid credentials. Please verify your login details and try again.'
        });
      }

      const validPass = await bcrypt.compare(password, user.password_hash);
      if (!validPass) {
        return res.status(401).json({
          ok: false,
          reason: 'Invalid credentials. Please verify your login details and try again.'
        });
      }

      if (String(user.role).toUpperCase() !== expectedRole) {
        return res.status(403).json({
          ok: false,
          reason: `Access denied: this account is not authorized for the ${roleDisplayLabel(expectedRole)} module.`
        });
      }

      if (String(user.account_status || 'ACTIVE').toUpperCase() === 'SUSPENDED') {
        return res.status(403).json({
          ok: false,
          reason: 'This account has been suspended by an Administrator. Please contact PUPili Foods Admin.'
        });
      }

      const requestedStaffType = String(body.staffType || '').trim().toUpperCase();
      const actualStaffType = user.staff_type === 'STALL_OPERATOR' ? 'STALL_OPERATOR' : 'MODERATOR';
      if (expectedRole === 'STAFF' && ['MODERATOR', 'STALL_OPERATOR'].includes(requestedStaffType)) {
        if (actualStaffType !== requestedStaffType) {
          const label = requestedStaffType === 'STALL_OPERATOR' ? 'Stall Operator' : 'Staff Moderator';
          return res.status(403).json({
            ok: false,
            reason: `Access denied: this Staff account is not registered as a ${label}.`
          });
        }
      }

      const fullUser = await buildFullUserResponse(db, user);

      setSessionUserCookie(res, {
        id: fullUser.id,
        userId: fullUser.userId,
        username: fullUser.username,
        name: fullUser.name,
        email: fullUser.email,
        role: fullUser.role,
        budgetCap: fullUser.budgetCap,
        preferredZone: fullUser.preferredZone
      });

      await writeAudit(`${user.full_name} (${user.role})`, 'LOGIN', user.user_code, `Authenticated via ${expectedRole} module.`);

      return res.status(200).json({
        ok: true,
        user: fullUser
      });
    }

    // =========================================================================
    // ADMIN-ONLY: USER & STAFF ACCOUNT MANAGEMENT
    // =========================================================================
    if (action === 'list_users') {
      const gate = await requireAdmin(req, db, 'Admin privileges required.');
      if (gate.error) return res.status(403).json({ ok: false, reason: gate.error });

      const usersRes = await db.query(`
        SELECT u.id, u.user_code, u.username, u.full_name, u.email, u.role,
               u.staff_type, u.assigned_stall_id, u.account_status, u.budget_cap,
               u.preferred_zone, u.created_by, u.created_at,
               s.name AS assigned_stall_name
        FROM users u
        LEFT JOIN stalls s ON s.id = u.assigned_stall_id
        ORDER BY u.id ASC
      `);
      const stallsRes = await db.query('SELECT id, name, location, owner_id, status FROM stalls ORDER BY id ASC');

      const users = usersRes.rows.map(r => {
        const role = String(r.role).toUpperCase();
        const staffType = role === 'STAFF'
          ? (r.staff_type === 'STALL_OPERATOR' ? 'STALL_OPERATOR' : 'MODERATOR')
          : null;
        const ownedStalls = stallsRes.rows.filter(
          st => st.owner_id === r.user_code || (r.assigned_stall_id && Number(st.id) === Number(r.assigned_stall_id))
        );
        return {
          id: Number(r.id),
          userId: r.user_code,
          username: r.username || '',
          name: r.full_name,
          email: r.email.toLowerCase(),
          role,
          staffType,
          assignedStallId: r.assigned_stall_id ? Number(r.assigned_stall_id) : null,
          assignedStallName: r.assigned_stall_name || (ownedStalls[0] ? ownedStalls[0].name : ''),
          ownedStalls: ownedStalls.map(st => ({ id: Number(st.id), name: st.name, location: st.location, status: st.status })),
          accountStatus: r.account_status || 'ACTIVE',
          budgetCap: Number(r.budget_cap || 65),
          preferredZone: r.preferred_zone || '',
          createdBy: r.created_by || 'System',
          createdAt: r.created_at
        };
      });

      return res.status(200).json({ ok: true, users });
    }

    if (action === 'admin_create_user') {
      const gate = await requireAdmin(req, db, 'Only Administrators can create Staff or User accounts.');
      if (gate.error) return res.status(403).json({ ok: false, reason: gate.error });
      const adminUser = gate.admin;

      const fullName = String(body.name || body.fullName || '').trim();
      const username = String(body.username || '').trim().toLowerCase() || null;
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const role = String(body.role || 'STAFF').trim().toUpperCase();
      const rawStaffType = String(body.staffType || 'MODERATOR').trim().toUpperCase();
      const staffType = role === 'STAFF'
        ? (rawStaffType === 'STALL_OPERATOR' ? 'STALL_OPERATOR' : 'MODERATOR')
        : null;
      const assignedStallId = (role === 'STAFF' && staffType === 'STALL_OPERATOR' && Number(body.assignedStallId) > 0)
        ? Number(body.assignedStallId)
        : null;

      if (!['USER', 'STAFF', 'ADMIN'].includes(role)) {
        return res.status(400).json({ ok: false, reason: 'Invalid role selected.' });
      }
      if (fullName.length < 2) {
        return res.status(400).json({ ok: false, reason: 'Full name must be at least 2 characters.' });
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ ok: false, reason: 'Please provide a valid email address.' });
      }
      if (role !== 'USER' && (!username || username.length < 3)) {
        return res.status(400).json({ ok: false, reason: 'Staff and Admin accounts require a username (min 3 characters).' });
      }
      const pwErr = validatePasswordPolicy(password);
      if (pwErr) {
        return res.status(400).json({ ok: false, reason: pwErr });
      }

      const dupEmail = await db.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
      if (dupEmail.rows.length > 0) {
        return res.status(409).json({ ok: false, reason: 'An account with this email already exists.' });
      }
      if (username) {
        const dupUser = await db.query('SELECT id FROM users WHERE LOWER(username) = $1 LIMIT 1', [username]);
        if (dupUser.rows.length > 0) {
          return res.status(409).json({ ok: false, reason: 'That username is already taken.' });
        }
      }

      const maxRes = await db.query('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM users');
      let userCode = `u-${String(maxRes.rows[0].next_id).padStart(3, '0')}`;
      const dupCode = await db.query('SELECT id FROM users WHERE user_code = $1 LIMIT 1', [userCode]);
      if (dupCode.rows.length > 0) userCode = `u-${Date.now().toString().slice(-5)}`;

      const hash = await bcrypt.hash(password, 10);
      const actorLabel = `${adminUser.full_name} (ADMIN)`;

      const ins = await db.query(
        `INSERT INTO users
          (user_code, username, full_name, email, password_hash, role, staff_type, assigned_stall_id, account_status, budget_cap, preferred_zone, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE', 65.00, '', $9)
         RETURNING *`,
        [userCode, username, fullName, email, hash, role, staffType, assignedStallId, actorLabel]
      );

      if (assignedStallId) {
        await db.query('UPDATE stalls SET owner_id = $1, updated_at = NOW() WHERE id = $2', [userCode, assignedStallId]);
      }

      const subtypeNote = staffType ? ` [${staffType}]` : '';
      await writeAudit(actorLabel, 'CREATE_ACCOUNT', userCode, `Created ${role}${subtypeNote} account for "${fullName}" (${email}).`);

      return res.status(200).json({
        ok: true,
        message: `Created ${role === 'STAFF' ? (staffType === 'STALL_OPERATOR' ? 'Stall Operator' : 'Staff Moderator') : role} account for ${fullName}!`,
        user: await buildFullUserResponse(db, ins.rows[0])
      });
    }

    if (action === 'admin_update_user') {
      const gate = await requireAdmin(req, db, 'Only Administrators can update accounts.');
      if (gate.error) return res.status(403).json({ ok: false, reason: gate.error });
      const adminUser = gate.admin;

      const targetUserCode = String(body.targetUserId || body.userCode || '').trim();
      const existingRes = await db.query('SELECT * FROM users WHERE user_code = $1 LIMIT 1', [targetUserCode]);
      const target = existingRes.rows[0];
      if (!target) {
        return res.status(404).json({ ok: false, reason: 'User account not found.' });
      }

      const nextRole = String(body.role || target.role).trim().toUpperCase();
      if (!['USER', 'STAFF', 'ADMIN'].includes(nextRole)) {
        return res.status(400).json({ ok: false, reason: 'Invalid role selected.' });
      }
      const nextStaffType = nextRole === 'STAFF'
        ? (String(body.staffType || target.staff_type || 'MODERATOR').toUpperCase() === 'STALL_OPERATOR' ? 'STALL_OPERATOR' : 'MODERATOR')
        : null;
      const nextStatus = String(body.accountStatus || target.account_status || 'ACTIVE').toUpperCase() === 'SUSPENDED'
        ? 'SUSPENDED'
        : 'ACTIVE';
      const nextName = String(body.name || body.fullName || target.full_name).trim();
      const nextUsername = body.username !== undefined ? (String(body.username).trim().toLowerCase() || null) : target.username;
      const nextStallId = (nextRole === 'STAFF' && nextStaffType === 'STALL_OPERATOR' && Number(body.assignedStallId) > 0)
        ? Number(body.assignedStallId)
        : null;

      if (target.user_code === adminUser.user_code && (nextRole !== 'ADMIN' || nextStatus === 'SUSPENDED')) {
        return res.status(400).json({ ok: false, reason: 'You cannot demote or suspend your own active Admin account.' });
      }

      if (body.newPassword && String(body.newPassword).trim().length > 0) {
        const pwErr = validatePasswordPolicy(String(body.newPassword));
        if (pwErr) return res.status(400).json({ ok: false, reason: pwErr });
        const newHash = await bcrypt.hash(String(body.newPassword), 10);
        await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, target.id]);
      }

      await db.query(
        `UPDATE users
         SET full_name = $1,
             username = $2,
             role = $3,
             staff_type = $4,
             assigned_stall_id = $5,
             account_status = $6,
             updated_at = NOW()
         WHERE id = $7`,
        [nextName, nextUsername, nextRole, nextStaffType, nextStallId, nextStatus, target.id]
      );

      // Sync stall ownership in `stalls`
      if (target.assigned_stall_id && Number(target.assigned_stall_id) !== Number(nextStallId)) {
        await db.query(
          'UPDATE stalls SET owner_id = $1, updated_at = NOW() WHERE id = $2 AND owner_id = $3',
          ['u-001', Number(target.assigned_stall_id), target.user_code]
        );
      }
      if (nextStallId) {
        await db.query('UPDATE stalls SET owner_id = $1, updated_at = NOW() WHERE id = $2', [target.user_code, nextStallId]);
      }

      const actorLabel = `${adminUser.full_name} (ADMIN)`;
      await writeAudit(actorLabel, 'UPDATE_ACCOUNT', target.user_code, `Updated ${target.user_code} (${nextName}) -> ${nextRole}${nextStaffType ? ' / ' + nextStaffType : ''} (${nextStatus}).`);

      return res.status(200).json({ ok: true, message: `Updated account for ${nextName}.` });
    }

    if (action === 'admin_delete_user') {
      const gate = await requireAdmin(req, db, 'Only Administrators can delete accounts.');
      if (gate.error) return res.status(403).json({ ok: false, reason: gate.error });
      const adminUser = gate.admin;

      const targetUserCode = String(body.targetUserId || body.userCode || '').trim();
      if (!targetUserCode || targetUserCode === adminUser.user_code) {
        return res.status(400).json({ ok: false, reason: 'You cannot delete your own active Admin account.' });
      }

      const existing = await db.query('SELECT * FROM users WHERE user_code = $1 LIMIT 1', [targetUserCode]);
      if (!existing.rows[0]) {
        return res.status(404).json({ ok: false, reason: 'Account not found.' });
      }

      // Reassign any stalls owned by the deleted operator back to Admin (u-001)
      await db.query('UPDATE stalls SET owner_id = $1, updated_at = NOW() WHERE owner_id = $2', ['u-001', targetUserCode]);
      await db.query('DELETE FROM users WHERE user_code = $1', [targetUserCode]);

      const actorLabel = `${adminUser.full_name} (ADMIN)`;
      await writeAudit(actorLabel, 'DELETE_ACCOUNT', targetUserCode, `Deleted account ${existing.rows[0].full_name} (${targetUserCode}).`);

      return res.status(200).json({ ok: true, message: 'Account deleted and stall ownership reassigned.' });
    }

    // 7. FORGOT PASSWORD STEP 1: REQUEST 6-DIGIT CODE
    if (action === 'request_reset') {
      const email = String(body.email || '').trim().toLowerCase();
      const role = String(body.role || 'USER').trim().toUpperCase();
      const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '0.0.0.0').split(',')[0].trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ ok: false, reason: 'Please enter a valid email address.' });
      }

      const rateRes = await db.query(
        `SELECT COUNT(*)::int AS cnt FROM password_resets
         WHERE (LOWER(email) = $1 OR ip_address = $2)
           AND created_at >= (NOW() - INTERVAL '15 minutes')`,
        [email, clientIp]
      );
      if (rateRes.rows[0].cnt >= 5) {
        return res.status(429).json({
          ok: false,
          reason: 'Too many verification code requests. Please wait a few minutes before trying again.'
        });
      }

      const userRes = await db.query(
        'SELECT id, user_code, full_name, email, role FROM users WHERE LOWER(email) = $1 AND role = $2 LIMIT 1',
        [email, role]
      );
      const user = userRes.rows[0];
      if (!user) {
        return res.status(404).json({
          ok: false,
          reason: `No ${roleDisplayLabel(role)} account was found matching that email address.`
        });
      }

      const sixDigitCode = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
      const codeHash = await bcrypt.hash(sixDigitCode, 10);

      await db.query('UPDATE password_resets SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [user.id]);

      const insRes = await db.query(
        `INSERT INTO password_resets (user_id, email, role, code_hash, attempts, verified, expires_at, ip_address)
         VALUES ($1, $2, $3, $4, 0, 0, NOW() + INTERVAL '5 minutes', $5)
         RETURNING id`,
        [user.id, email, role, codeHash, clientIp]
      );

      const mailResult = await sendPasswordResetVerificationEmail(
        user.email,
        user.full_name,
        roleDisplayLabel(role),
        sixDigitCode,
        5
      );

      if (!mailResult.ok) {
        await db.query('DELETE FROM password_resets WHERE id = $1', [insRes.rows[0].id]);
        return res.status(502).json({ ok: false, reason: mailResult.error });
      }

      return res.status(200).json({
        ok: true,
        message: 'A 6-digit verification code has been sent to your email address. It will expire in 5 minutes.'
      });
    }

    // 8. FORGOT PASSWORD STEP 2: VERIFY 6-DIGIT CODE
    if (action === 'verify_code') {
      const email = String(body.email || '').trim().toLowerCase();
      const role = String(body.role || 'USER').trim().toUpperCase();
      const code = String(body.code || '').replace(/\D/g, '');

      if (!email || code.length !== 6) {
        return res.status(400).json({ ok: false, reason: 'Please enter the complete 6-digit verification code.' });
      }

      const resetRes = await db.query(
        `SELECT *, (expires_at < NOW()) AS is_expired
         FROM password_resets
         WHERE LOWER(email) = $1 AND role = $2 AND used_at IS NULL
         ORDER BY id DESC LIMIT 1`,
        [email, role]
      );
      const resetRow = resetRes.rows[0];

      if (!resetRow) {
        return res.status(400).json({ ok: false, reason: 'No active verification code found. Please request a new code.' });
      }
      if (resetRow.is_expired) {
        await db.query('UPDATE password_resets SET used_at = NOW() WHERE id = $1', [resetRow.id]);
        return res.status(410).json({ ok: false, reason: 'This verification code has expired (5-minute limit). Please request a new code.' });
      }
      if (resetRow.attempts >= 5) {
        await db.query('UPDATE password_resets SET used_at = NOW() WHERE id = $1', [resetRow.id]);
        return res.status(429).json({ ok: false, reason: 'Maximum verification attempts (5) exceeded. Please request a new code.' });
      }

      const isMatch = await bcrypt.compare(code, resetRow.code_hash);
      if (!isMatch) {
        const newAttempts = Number(resetRow.attempts) + 1;
        const remaining = Math.max(0, 5 - newAttempts);
        await db.query(
          `UPDATE password_resets
           SET attempts = $1, used_at = CASE WHEN $1 >= 5 THEN NOW() ELSE used_at END
           WHERE id = $2`,
          [newAttempts, resetRow.id]
        );
        return res.status(401).json({
          ok: false,
          reason: remaining > 0
            ? `Incorrect verification code. You have ${remaining} attempt(s) remaining.`
            : 'Maximum verification attempts exceeded. Please request a new code.'
        });
      }

      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenHash = await bcrypt.hash(resetToken, 10);

      await db.query(
        `UPDATE password_resets
         SET verified = 1, reset_token_hash = $1, expires_at = NOW() + INTERVAL '10 minutes'
         WHERE id = $2`,
        [resetTokenHash, resetRow.id]
      );

      return res.status(200).json({
        ok: true,
        resetToken,
        message: 'Verification successful. Please enter your new password.'
      });
    }

    // 9. FORGOT PASSWORD STEP 3: CHANGE PASSWORD
    if (action === 'reset_password') {
      const email = String(body.email || '').trim().toLowerCase();
      const role = String(body.role || 'USER').trim().toUpperCase();
      const resetToken = String(body.resetToken || '');
      const newPassword = String(body.newPassword || '');
      const confirmPassword = String(body.confirmPassword || '');

      if (!email || !resetToken) {
        return res.status(403).json({ ok: false, reason: 'Unauthorized password reset attempt. Please verify your 6-digit code first.' });
      }
      if (newPassword !== confirmPassword) {
        return res.status(400).json({ ok: false, reason: 'New passwords do not match.' });
      }
      const policyErr = validatePasswordPolicy(newPassword);
      if (policyErr) {
        return res.status(400).json({ ok: false, reason: policyErr });
      }

      const resetRes = await db.query(
        `SELECT *, (expires_at < NOW()) AS is_expired
         FROM password_resets
         WHERE LOWER(email) = $1 AND role = $2 AND verified = 1 AND used_at IS NULL
         ORDER BY id DESC LIMIT 1`,
        [email, role]
      );
      const resetRow = resetRes.rows[0];

      if (!resetRow || resetRow.is_expired || !resetRow.reset_token_hash) {
        return res.status(403).json({ ok: false, reason: 'Your password reset session has expired or is invalid. Please request a new code.' });
      }

      const validToken = await bcrypt.compare(resetToken, resetRow.reset_token_hash);
      if (!validToken) {
        return res.status(403).json({ ok: false, reason: 'Invalid password reset token. Please restart the verification process.' });
      }

      const newHash = await bcrypt.hash(newPassword, 10);
      await db.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2 AND role = $3', [newHash, resetRow.user_id, role]);
      await db.query('UPDATE password_resets SET used_at = NOW(), reset_token_hash = NULL WHERE user_id = $1', [resetRow.user_id]);

      clearSessionUserCookie(res);
      await writeAudit(`${email} (${role})`, 'PASSWORD_RESET', resetRow.user_id, 'Completed verified password reset.');

      return res.status(200).json({
        ok: true,
        message: 'Your password has been updated successfully! Please sign in with your new password.'
      });
    }

    return res.status(400).json({ ok: false, reason: 'Unsupported authentication action.' });
  } catch (err) {
    console.error('PUPili Auth API Error:', err);
    return res.status(500).json({
      ok: false,
      reason: 'A server error occurred while processing your request. Please try again.'
    });
  }
};