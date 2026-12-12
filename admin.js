/* ==========================================================================
   PUPili Foods — admin.js
   Powers the Admin Control Center: Live Unit 9 Metrics, Community Suggestion
   Moderation Queue, Unit 8 Persistence/Audit, and the Units 4–10 QA Suite.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.PUPILI;
  let pendingImportPayload = null;
  let adminPicsTab = 'stall';

  function renderAdminPictureManager() {
    const tbody = document.getElementById('admin-pics-tbody');
    const badge = document.getElementById('admin-pics-badge');
    if (!tbody || !P.isAdmin()) return;

    const query = (document.getElementById('admin-pics-search')?.value || '').trim().toLowerCase();
    document.querySelectorAll('#admin-pics-tabs [data-pics-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.picsTab === adminPicsTab);
    });

    if (adminPicsTab === 'stall') {
      const stalls = P.state.records.filter(s => {
        if (!query) return true;
        return `${s.name} ${s.category} ${s.location}`.toLowerCase().includes(query);
      });
      if (badge) badge.textContent = `${P.state.records.length} Stalls`;
      if (!stalls.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:20px;">No stalls match your search.</td></tr>`;
        return;
      }
      tbody.innerHTML = stalls.map(s => {
        const imgs = P.getStallImages(s);
        const thumb = imgs[0] || P.PLACEHOLDER_IMG(`stall-${s.id}-${s.name}`, 120, 90);
        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:10px;">
                <img src="${esc(thumb)}" alt="${esc(s.name)}" class="admin-pic-thumb" />
                <div>
                  <strong>${esc(s.name)}</strong>
                  <div style="font-size:0.76rem;color:var(--text-muted);">Stall #${esc(s.id)} · ${esc(s.status)}</div>
                </div>
              </div>
            </td>
            <td>${esc(s.category)}</td>
            <td>${esc(s.location)}</td>
            <td><span class="status-tag ${imgs.length ? 'approved' : 'pending'}">${imgs.length} / 10 photos</span></td>
            <td>
              <button type="button" class="btn btn-primary btn-small" data-admin-edit-pic-type="stall" data-admin-edit-pic-id="${esc(s.id)}">
                <i data-lucide="images"></i> Edit / Upload Photos
              </button>
            </td>
          </tr>
        `;
      }).join('');
    } else {
      const foods = P.getFoods().filter(f => {
        const stall = P.state.records.find(s => Number(s.id) === Number(f.stallId));
        if (!query) return true;
        return `${f.name} ${f.category} ${stall ? stall.name : ''}`.toLowerCase().includes(query);
      });
      if (badge) badge.textContent = `${P.getFoods().length} Foods`;
      if (!foods.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:20px;">No food items match your search.</td></tr>`;
        return;
      }
      tbody.innerHTML = foods.map(f => {
        const stall = P.state.records.find(s => Number(s.id) === Number(f.stallId));
        const imgs = P.getFoodImages(f);
        const thumb = imgs[0] || P.PLACEHOLDER_IMG(f.name, 120, 90);
        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:10px;">
                <img src="${esc(thumb)}" alt="${esc(f.name)}" class="admin-pic-thumb" />
                <div>
                  <strong>${esc(f.name)}</strong>
                  <div style="font-size:0.76rem;color:var(--text-muted);">₱${Number(f.price)} · ${f.available !== false ? 'Available' : 'Sold Out'}</div>
                </div>
              </div>
            </td>
            <td>${esc(f.category)}</td>
            <td>${esc(stall ? stall.name : `Stall #${f.stallId}`)}</td>
            <td><span class="status-tag ${imgs.length ? 'approved' : 'pending'}">${imgs.length} / 10 photos</span></td>
            <td>
              <button type="button" class="btn btn-primary btn-small" data-admin-edit-pic-type="food" data-admin-edit-pic-id="${esc(f.id)}">
                <i data-lucide="images"></i> Edit / Upload Photos
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }
    P.refreshIcons();
  }

  function esc(str) {
    if (P && typeof P.escapeHTML === 'function') return P.escapeHTML(str);
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function renderModerationQueue() {
    const tbody = document.getElementById('admin-suggestions-tbody');
    const badge = document.getElementById('pending-sg-badge');
    if (!tbody) return;

    const list = P.lsGet(P.LS_KEYS.suggestions, []);
    const pendingCount = list.filter(s => (s.status || 'Pending') === 'Pending').length;
    if (badge) badge.textContent = `${pendingCount} Pending`;

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:20px;">No community suggestions submitted yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(sg => {
      const status = sg.status || 'Pending';
      const statusClass = status.toLowerCase().replace(/\s+/g, '-');
      return `
        <tr>
          <td><strong>${esc(sg.name)}</strong></td>
          <td>${esc(sg.type || 'Food')}</td>
          <td>${esc(sg.category)}</td>
          <td>${esc(sg.location)}</td>
          <td>${esc(sg.price || '—')}</td>
          <td>${esc(sg.date)}</td>
          <td><span class="status-tag ${esc(statusClass)}">${esc(status)}</span></td>
          <td>
            <div class="moderation-actions">
              ${status !== 'Approved' ? `<button type="button" class="btn btn-primary btn-small" data-sg-action="Approved" data-sg-id="${esc(sg.id)}">Approve</button>` : ''}
              ${status === 'Pending' ? `<button type="button" class="btn btn-secondary btn-small" data-sg-action="Under Review" data-sg-id="${esc(sg.id)}">Review</button>` : ''}
              ${status !== 'Rejected' ? `<button type="button" class="btn btn-danger btn-small" data-sg-action="Rejected" data-sg-id="${esc(sg.id)}">Reject</button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function handleSuggestionModeration(sgId, newStatus) {
    if (typeof P.updateSuggestionStatus === 'function') {
      P.updateSuggestionStatus(sgId, newStatus);
    } else {
      const list = P.lsGet(P.LS_KEYS.suggestions, []);
      const target = list.find(item => String(item.id) === String(sgId));
      if (!target) return;
      target.status = newStatus;
      P.lsSet(P.LS_KEYS.suggestions, list);
    }
    renderAdminMetricsAndAudit();
    P.showToast(`Suggestion marked as ${newStatus}`, 'check-circle');
  }

  function renderAdminMetricsAndAudit() {
    const m = P.getMetrics(P.state.records);

    // KPI Cards
    const kpiGrid = document.getElementById('kpi-cards-grid');
    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="stat-card kpi-card">
          <i data-lucide="store"></i>
          <strong>${m.total}</strong>
          <span>Total Listed Stalls</span>
          <small class="kpi-rule">Rule: count(records)</small>
        </div>
        <div class="stat-card kpi-card">
          <i data-lucide="check-circle-2"></i>
          <strong>${m.activeRate}%</strong>
          <span>Active Stalls Rate (${m.activeCount}/${m.total})</span>
          <small class="kpi-rule">Rule: (Active ÷ Total) × 100</small>
        </div>
        <div class="stat-card kpi-card">
          <i data-lucide="wallet"></i>
          <strong>₱${m.avgCampusPrice}</strong>
          <span>Avg Campus Stall Price</span>
          <small class="kpi-rule">Rule: Σ(avgPrice) ÷ Total</small>
        </div>
        <div class="stat-card kpi-card">
          <i data-lucide="piggy-bank"></i>
          <strong>${m.budgetRate}%</strong>
          <span>Budget Stalls ≤ ₱65 (${m.budgetStallsCount}/${m.total})</span>
          <small class="kpi-rule">Rule: (Count ≤ ₱65 ÷ Total) × 100</small>
        </div>
      `;
    }

    const denomCat = document.getElementById('denom-cat');
    const denomLoc = document.getElementById('denom-loc');
    if (denomCat) denomCat.textContent = m.total;
    if (denomLoc) denomLoc.textContent = m.total;

    // CSS Bars
    const catBars = document.getElementById('bars-by-category');
    if (catBars) {
      catBars.innerHTML = m.categoryDistribution.map(item => `
        <div class="bar-row">
          <span class="bar-label">${esc(item.label)} <em>(${item.count})</em></span>
          <div class="bar-track" aria-hidden="true"><span class="bar-fill" style="width: ${item.pct}%"></span></div>
          <strong class="bar-pct">${item.pct}%</strong>
        </div>
      `).join('');
    }

    const locBars = document.getElementById('bars-by-location');
    if (locBars) {
      locBars.innerHTML = m.locationDistribution.map(item => `
        <div class="bar-row">
          <span class="bar-label">${esc(item.label)} <em>(${item.count})</em></span>
          <div class="bar-track" aria-hidden="true"><span class="bar-fill bar-fill-alt" style="width: ${item.pct}%"></span></div>
          <strong class="bar-pct">${item.pct}%</strong>
        </div>
      `).join('');
    }

    // Verification Table
    const verBody = document.getElementById('dashboard-verification-tbody');
    if (verBody) {
      const check = P.runUnit9DashboardVerificationTests();
      verBody.innerHTML = check.rows.map(r => `
        <tr>
          <td><strong>${esc(r.metric)}</strong></td>
          <td><code>${esc(r.formula)}</code></td>
          <td>${esc(r.manual)}</td>
          <td><strong>${esc(r.computed)}</strong></td>
          <td><span class="status-tag ${r.pass ? 'approved' : 'rejected'}">${r.pass ? 'MATCH (PASS)' : 'MISMATCH'}</span></td>
        </tr>
      `).join('');
    }

    // Moderation Queue
    renderModerationQueue();

    // Audit Trail
    const countEl = document.getElementById('audit-count');
    if (countEl) countEl.textContent = P.state.audit.length;

    const metaEl = document.getElementById('storage-status-meta');
    if (metaEl) {
      metaEl.textContent = `Saved in ${P.STORAGE_KEY} (v${P.SCHEMA_VERSION}) · ${P.state.records.length} stalls`;
    }

    const tbody = document.getElementById('audit-trail-tbody');
    if (tbody) {
      tbody.innerHTML = P.state.audit.map(entry => `
        <tr>
          <td>${esc(new Date(entry.timestamp).toLocaleString())}</td>
          <td><strong>${esc(entry.actor)}</strong></td>
          <td><span class="status-tag ${entry.action === 'CREATE' || entry.action === 'IMPORT' ? 'approved' : entry.action === 'RESET' || entry.action === 'ARCHIVE/DELETE' ? 'rejected' : 'review'}">${esc(entry.action)}</span></td>
          <td>#${esc(entry.recordId)}</td>
          <td>${esc(entry.details)}</td>
        </tr>
      `).join('');
    }

    P.refreshIcons();
  }

  function runCompleteSuite() {
    if (!P.isAdmin()) return;
    const u8 = P.runUnit8PersistenceTests();
    const u9 = P.runUnit9DashboardVerificationTests();
    const u10 = P.runUnit10QualitySuite();

    const out = document.getElementById('test-results');
    if (!out) return;

    const matrixHTML = (rows) => `
      <div class="table-wrap"><table class="test-table">
        <thead><tr><th>ID</th><th>Precondition</th><th>Action</th><th>Expected Result</th><th>Actual</th><th>Result</th></tr></thead>
        <tbody>${rows.map(r => `
          <tr>
            <td><strong>${esc(r.id)}</strong></td>
            <td>${esc(r.pre)}</td>
            <td>${esc(r.action)}</td>
            <td>${esc(r.expected)}</td>
            <td>${esc(r.actual)}</td>
            <td class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'PASS' : 'FAIL'}</td>
          </tr>`).join('')}
        </tbody>
      </table></div>`;

    out.innerHTML = `
      <div class="quality-score-banner">
        <div>
          <h3>Unit 10 Weighted Quality Score (Q)</h3>
          <p style="margin:0;font-size:0.86rem;opacity:0.9;">
            Formula: <code>Q = 0.30(F) + 0.20(R) + 0.20(A) + 0.15(V) + 0.15(C)</code><br>
            Substitution: <code>Q = 0.30(${u10.F.pct}) + 0.20(${u10.R.pct}) + 0.20(${u10.A.pct}) + 0.15(${u10.V.pct}) + 0.15(${u10.C.pct}) = ${u10.Q}%</code>
          </p>
        </div>
        <div class="quality-score-number">Q = ${u10.Q}%</div>
      </div>

      <div class="test-group">
        <h3>Unit 8 &mdash; Persistence, Schema Versioning &amp; Recovery Tests (${u8.passed} / ${u8.total} Passed)</h3>
        <div class="table-wrap"><table class="test-table">
          <thead><tr><th>ID</th><th>Persistence Scenario</th><th>Expected</th><th>Actual</th><th>Result</th></tr></thead>
          <tbody>${u8.rows.map(r => `
            <tr>
              <td><strong>${esc(r.id)}</strong></td>
              <td>${esc(r.desc)}</td>
              <td>${esc(r.expected)}</td>
              <td>${esc(r.actual)}</td>
              <td class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'PASS' : 'FAIL'}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>

      <div class="test-group">
        <h3>Unit 9 &mdash; Live Dashboard Metric Verification Table (${u9.passed} / ${u9.total} Matched)</h3>
        <div class="table-wrap"><table class="test-table">
          <thead><tr><th>Metric</th><th>Formula</th><th>Manual Count</th><th>Program-Calculated</th><th>Result</th></tr></thead>
          <tbody>${u9.rows.map(r => `
            <tr>
              <td><strong>${esc(r.metric)}</strong></td>
              <td><code>${esc(r.formula)}</code></td>
              <td>${esc(r.manual)}</td>
              <td>${esc(r.computed)}</td>
              <td class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'PASS' : 'FAIL'}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>

      <div class="test-group">
        <h3>Unit 10 (F) &mdash; 20 Functional Test Cases (${u10.F.passed} / ${u10.F.total} &middot; F = ${u10.F.pct}%)</h3>
        ${matrixHTML(u10.F.rows)}
      </div>

      <div class="test-group">
        <h3>Unit 10 (R) &mdash; 5 Responsive Viewport &amp; Zoom Tests (${u10.R.passed} / ${u10.R.total} &middot; R = ${u10.R.pct}%)</h3>
        ${matrixHTML(u10.R.rows)}
      </div>

      <div class="test-group">
        <h3>Unit 10 (A) &mdash; 5 Accessibility &amp; Keyboard Tests (${u10.A.passed} / ${u10.A.total} &middot; A = ${u10.A.pct}%)</h3>
        ${matrixHTML(u10.A.rows)}
      </div>

      <div class="test-group">
        <h3>Unit 10 (V) &mdash; 5 Negative &amp; Failure-Resilience Tests (${u10.V.passed} / ${u10.V.total} &middot; V = ${u10.V.pct}%)</h3>
        ${matrixHTML(u10.V.rows)}
      </div>

      <div class="test-group">
        <h3>Unit 10 &mdash; Technical Defense: Three Hardest Engineering Decisions</h3>
        <div class="defense-grid">
          <div class="defense-card">
            <h4>1. Single Versioned Storage Envelope (websys-prototype-v1)</h4>
            <p>Centralized records, preferences, and audit entries inside one schema-versioned envelope validated defensively by <code>validateEnvelope()</code>.</p>
          </div>
          <div class="defense-card">
            <h4>2. Pure State-Derived Dashboard Metrics</h4>
            <p><code>getMetrics(records)</code> derives all KPIs and CSS bar charts dynamically from state, guarding against zero-denominator NaN/Infinity errors.</p>
          </div>
          <div class="defense-card">
            <h4>3. Guarded State Machine + Role Capabilities</h4>
            <p>Separating pure state transitions from role permissions guarantees unauthorized role actions or illegal workflow jumps are blocked.</p>
          </div>
        </div>
      </div>
    `;

    P.showToast(`Units 4–10 Suite Executed (Q = ${u10.Q}%)`, 'check-circle');
  }

  function syncAdminGate() {
    const isAdm = P.isAdmin();
    document.getElementById('admin-forbidden-box').hidden = isAdm;
    document.getElementById('admin-Verification-suite').hidden = !isAdm;
    if (isAdm) {
      renderAdminMetricsAndAudit();
      renderAdminPictureManager();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    P.initShell();
    syncAdminGate();
    window.addEventListener('pupili:rolechange', syncAdminGate);
    window.addEventListener('pupili:foods-updated', () => {
      if (P.isAdmin()) renderAdminPictureManager();
    });
    window.addEventListener('pupili:suggestions-updated', () => {
      if (P.isAdmin()) renderModerationQueue();
    });

    document.getElementById('admin-pics-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pics-tab]');
      if (!btn) return;
      adminPicsTab = btn.dataset.picsTab;
      renderAdminPictureManager();
    });
    document.getElementById('admin-pics-search')?.addEventListener('input', renderAdminPictureManager);
    document.getElementById('admin-pics-tbody')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-admin-edit-pic-type]');
      if (!btn) return;
      P.openPictureEditorModal({
        type: btn.dataset.adminEditPicType,
        id: btn.dataset.adminEditPicId,
        onSaved: renderAdminPictureManager
      });
    });

    // Moderation Queue Click Delegation
    const sgTbody = document.getElementById('admin-suggestions-tbody');
    if (sgTbody) {
      sgTbody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-sg-action]');
        if (!btn) return;
        handleSuggestionModeration(btn.dataset.sgId, btn.dataset.sgAction);
      });
    }

    // Export JSON
    document.getElementById('btn-export-json').addEventListener('click', () => {
      const jsonStr = P.exportJSONString();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pupili-foods-backup-${P.todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      P.showToast('Exported JSON backup file', 'download');
    });

    // Import JSON
    const importInput = document.getElementById('import-json-input');
    const importModal = document.getElementById('import-confirm-modal');
    importInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const check = P.validateEnvelope(ev.target.result);
        if (!check.ok) {
          P.showToast(`Import rejected: ${check.reason}`, 'alert-circle');
          importInput.value = '';
          return;
        }
        pendingImportPayload = check.payload;
        document.getElementById('import-preview-msg').textContent =
          `Validated file "${file.name}" (Schema v${check.payload.schemaVersion}). Preview: ${check.payload.records.length} stall record(s) ready to import.`;
        importModal.hidden = false;
      };
      reader.readAsText(file);
    });

    document.getElementById('btn-confirm-import').addEventListener('click', () => {
      if (!pendingImportPayload) return;
      const mode = document.getElementById('import-mode-select').value;
      const res = P.importEnvelope(pendingImportPayload, mode);
      importModal.hidden = true;
      importInput.value = '';
      pendingImportPayload = null;
      if (res.ok) {
        renderAdminMetricsAndAudit();
        P.showToast(`Imported ${res.count} stall(s) (${mode})`, 'check-circle');
      }
    });
    document.getElementById('btn-close-import-modal').addEventListener('click', () => { importModal.hidden = true; importInput.value = ''; });
    document.getElementById('btn-cancel-import').addEventListener('click', () => { importModal.hidden = true; importInput.value = ''; });

    // Reset Data
    const resetModal = document.getElementById('reset-confirm-modal');
    document.getElementById('btn-open-reset-modal').addEventListener('click', () => {
      document.getElementById('reset-confirm-input').value = '';
      document.getElementById('reset-error-msg').textContent = '';
      resetModal.hidden = false;
    });
    document.getElementById('btn-confirm-reset').addEventListener('click', () => {
      const val = document.getElementById('reset-confirm-input').value;
      const res = P.resetToDefaults(val);
      if (!res.ok) {
        document.getElementById('reset-error-msg').textContent = res.reason;
        return;
      }
      resetModal.hidden = true;
      renderAdminMetricsAndAudit();
      P.showToast('Data reset to factory defaults', 'rotate-ccw');
    });
    document.getElementById('btn-close-reset-modal').addEventListener('click', () => { resetModal.hidden = true; });
    document.getElementById('btn-cancel-reset').addEventListener('click', () => { resetModal.hidden = true; });

    document.getElementById('run-tests-btn').addEventListener('click', runCompleteSuite);

    let cachedUsersList = [];

async function adminUsersPost(action, payload) {
  try {
    const res = await fetch(`admin_users_api.php?action=${action}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action }, payload))
    });
    const data = await res.json();
    return data && typeof data === 'object' ? data : { ok: false, reason: 'Unexpected server response.' };
  } catch (err) {
    return { ok: false, reason: 'Unable to reach the server.' };
  }
}

function populateStallDropdown(selectEl, selectedId = '') {
  if (!selectEl) return;
  const opts = ['<option value="">— None / Unassigned —</option>'];
  P.state.records.forEach(s => {
    opts.push(`<option value="${s.id}" ${Number(s.id) === Number(selectedId) ? 'selected' : ''}>#${s.id} ${esc(s.name)} (${esc(s.location)})</option>`);
  });
  selectEl.innerHTML = opts.join('');
}

async function fetchAndRenderAdminUsers() {
  if (!P.isAdmin()) return;
  const tbody = document.getElementById('admin-users-tbody');
  if (!tbody) return;

  try {
    const q = `admin_users_api.php?action=list_users&email=${encodeURIComponent(P.state.preferences.email || '')}&userId=${encodeURIComponent(P.state.preferences.userId || '')}`;
    const res = await fetch(q, { credentials: 'same-origin' });
    const data = await res.json();
    if (!data || !data.ok) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:20px;">${esc((data && data.reason) || 'Could not load accounts.')}</td></tr>`;
      return;
    }
    cachedUsersList = data.users || [];
    renderAdminUsersTable();
  } catch (err) {}
}

function renderAdminUsersTable() {
  const tbody = document.getElementById('admin-users-tbody');
  const badge = document.getElementById('users-count-badge');
  if (!tbody) return;

  const query = (document.getElementById('admin-user-search')?.value || '').trim().toLowerCase();
  const roleFilter = document.getElementById('admin-user-role-filter')?.value || '';

  const filtered = cachedUsersList.filter(u => {
    if (roleFilter === 'ADMIN' && u.role !== 'ADMIN') return false;
    if (roleFilter === 'USER' && u.role !== 'USER') return false;
    if (roleFilter === 'MODERATOR' && !(u.role === 'STAFF' && u.staffType === 'MODERATOR')) return false;
    if (roleFilter === 'STALL_OPERATOR' && !(u.role === 'STAFF' && u.staffType === 'STALL_OPERATOR')) return false;
    if (query) {
      const hay = `${u.userId} ${u.name} ${u.username} ${u.email} ${u.assignedStallName}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (badge) badge.textContent = `${cachedUsersList.length} Accounts`;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:20px;">No accounts match your filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(u => {
    const roleLabel = u.role === 'STAFF'
      ? `Staff (${u.staffType === 'STALL_OPERATOR' ? 'Stall Operator' : 'Moderator'})`
      : u.role;
    const isSelf = u.userId === P.state.preferences.userId;
    const stallOptions = ['<option value="">Unassigned</option>']
      .concat(P.state.records.map(s => `<option value="${s.id}" ${Number(s.id) === Number(u.assignedStallId) ? 'selected' : ''}>${esc(s.name)}</option>`))
      .join('');

    return `
      <tr>
        <td><code>${esc(u.userId)}</code></td>
        <td>
          <strong>${esc(u.name)}</strong>
          ${u.username ? `<div style="font-size:0.78rem;color:var(--text-muted);">@${esc(u.username)}</div>` : ''}
        </td>
        <td>${esc(u.email)}</td>
        <td><span class="status-tag ${u.role === 'ADMIN' ? 'approved' : u.role === 'STAFF' ? 'review' : 'pending'}">${esc(roleLabel)}</span></td>
        <td>
          ${u.role === 'STAFF' ? `
              <button type="button" class="btn btn-secondary btn-small" data-toggle-stafftype="${esc(u.userId)}" data-next-subtype="${u.staffType === 'STALL_OPERATOR' ? 'MODERATOR' : 'STALL_OPERATOR'}">
                Switch to ${u.staffType === 'STALL_OPERATOR' ? 'Moderator' : 'Operator'}
              </button>
            ` : ''}
            ${!isSelf ? `
              <button type="button" class="btn btn-secondary btn-small" data-toggle-user-status="${esc(u.userId)}" data-next-status="${u.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'}">
                ${u.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}
              </button>
              <button type="button" class="btn btn-danger btn-small" data-delete-user="${esc(u.userId)}">Delete</button>
            ` : `<span style="font-size:0.78rem;color:var(--text-muted);">Current Session</span>`}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

  const createForm = document.getElementById('admin-create-user-form');
  const roleSel = document.getElementById('new-user-role');
  const subtypeSel = document.getElementById('new-user-staff-type');

  function syncCreateUserFields() {
    const isStaff = roleSel?.value === 'STAFF';
    const isOp = isStaff && subtypeSel?.value === 'STALL_OPERATOR';
    document.getElementById('field-new-staff-type').hidden = !isStaff;
    document.getElementById('field-new-assigned-stall').hidden = !isOp;
    if (isOp) populateStallDropdown(document.getElementById('new-user-assigned-stall'));
  }

  roleSel?.addEventListener('change', syncCreateUserFields);
  subtypeSel?.addEventListener('change', syncCreateUserFields);

  document.getElementById('btn-toggle-create-user')?.addEventListener('click', () => {
    createForm.hidden = !createForm.hidden;
    syncCreateUserFields();
  });
  document.getElementById('btn-cancel-create-user')?.addEventListener('click', () => {
    createForm.hidden = true;
  });

  createForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = createForm.querySelector('button[type="submit"]');
    P.setButtonLoading(submitBtn, true, 'Creating...');
    try {
      const res = await fetch('admin_users_api.php?action=admin_create_user', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'admin_create_user',
          userId: P.state.preferences.userId,
          email: document.getElementById('new-user-email').value.trim(),
          name: document.getElementById('new-user-name').value.trim(),
          username: document.getElementById('new-user-username').value.trim(),
          password: document.getElementById('new-user-password').value,
          role: roleSel.value,
          staffType: subtypeSel.value,
          assignedStallId: document.getElementById('new-user-assigned-stall').value
        })
      });
      const data = await res.json();
      if (!data || !data.ok) {
        P.showToast((data && data.reason) || 'Could not create account.', 'alert-circle');
        return;
      }
      createForm.reset();
      createForm.hidden = true;
      await fetchAndRenderAdminUsers();
      P.showToast(data.message, 'check-circle');
    } catch (err) {
      P.showToast('Network error while creating account.', 'alert-circle');
    } finally {
      P.setButtonLoading(submitBtn, false);
    }
  });

  document.getElementById('admin-user-search')?.addEventListener('input', renderAdminUsersTable);
  document.getElementById('admin-user-role-filter')?.addEventListener('change', renderAdminUsersTable);

  document.getElementById('admin-users-tbody')?.addEventListener('change', async (e) => {
    const assignSel = e.target.closest('[data-assign-stall-user]');
    if (!assignSel) return;
    const targetUser = cachedUsersList.find(u => u.userId === assignSel.dataset.assignStallUser);
    if (!targetUser) return;

    const nextStallId = assignSel.value || null;
    const runAssignmentUpdate = async () => {
      assignSel.disabled = true;
      try {
        const upd = await adminUsersPost('admin_update_user', {
          userId: P.state.preferences.userId,
          targetUserId: targetUser.userId,
          role: targetUser.role,
          staffType: targetUser.staffType,
          assignedStallId: nextStallId,
          accountStatus: targetUser.accountStatus
        });
        if (!upd.ok) {
          P.showToast(upd.reason || 'Could not update account.', 'alert-circle');
          await fetchAndRenderAdminUsers();
          return;
        }
        await fetchAndRenderAdminUsers();
        P.showToast(nextStallId ? 'Stall assignment updated!' : 'Stall assignment removed.', 'check-circle');
      } finally {
        assignSel.disabled = false;
      }
    };

    if (!nextStallId && targetUser.assignedStallId) {
      const confirmed = await P.confirmDelete({
        title: 'Remove Stall Assignment',
        itemName: `${targetUser.name} (${targetUser.userId})`,
        message: 'Removing this stall assignment will unassign the operator from managing their stall and reassign ownership to Admin.',
        confirmLabel: 'Remove Assignment',
        loadingLabel: 'Removing...',
        onConfirm: runAssignmentUpdate
      });
      if (!confirmed) {
        await fetchAndRenderAdminUsers();
      }
    } else {
      await runAssignmentUpdate();
    }
  });

  document.getElementById('admin-users-tbody')?.addEventListener('click', async (e) => {
    const subBtn = e.target.closest('[data-toggle-stafftype]');
    if (subBtn) {
      const targetUser = cachedUsersList.find(u => u.userId === subBtn.dataset.toggleStafftype);
      if (!targetUser) return;
      P.setButtonLoading(subBtn, true, 'Updating...');
      try {
        const upd = await adminUsersPost('admin_update_user', {
          userId: P.state.preferences.userId,
          targetUserId: targetUser.userId,
          role: 'STAFF',
          staffType: subBtn.dataset.nextSubtype,
          assignedStallId: targetUser.assignedStallId,
          accountStatus: targetUser.accountStatus
        });
        if (!upd.ok) {
          P.showToast(upd.reason || 'Could not update account.', 'alert-circle');
          await fetchAndRenderAdminUsers();
          return;
        }
        await fetchAndRenderAdminUsers();
        P.showToast('Staff account type updated!', 'check-circle');
      } finally {
        P.setButtonLoading(subBtn, false);
      }
      return;
    }

    const statusBtn = e.target.closest('[data-toggle-user-status]');
    if (statusBtn) {
      const targetUser = cachedUsersList.find(u => u.userId === statusBtn.dataset.toggleUserStatus);
      if (!targetUser) return;
      P.setButtonLoading(statusBtn, true, 'Updating...');
      try {
        const upd = await adminUsersPost('admin_update_user', {
          userId: P.state.preferences.userId,
          targetUserId: targetUser.userId,
          role: targetUser.role,
          staffType: targetUser.staffType,
          assignedStallId: targetUser.assignedStallId,
          accountStatus: statusBtn.dataset.nextStatus
        });
        if (!upd.ok) {
          P.showToast(upd.reason || 'Could not update account.', 'alert-circle');
          await fetchAndRenderAdminUsers();
          return;
        }
        await fetchAndRenderAdminUsers();
        P.showToast(`Account ${statusBtn.dataset.nextStatus.toLowerCase()}.`, 'check-circle');
      } finally {
        P.setButtonLoading(statusBtn, false);
      }
      return;
    }

    const delBtn = e.target.closest('[data-delete-user]');
    if (delBtn) {
      const targetUserId = delBtn.dataset.deleteUser;
      const targetUser = cachedUsersList.find(u => u.userId === targetUserId);
      const displayLabel = targetUser ? `${targetUser.name} (${targetUser.role} · ${targetUser.userId})` : targetUserId;

      P.confirmDelete({
        title: 'Delete Account Permanently',
        itemName: displayLabel,
        message: 'Are you sure you want to permanently delete this account? Any stalls owned by this user will be reassigned to the Admin. This action cannot be undone.',
        confirmLabel: 'Confirm Delete',
        loadingLabel: 'Deleting...',
        onConfirm: async () => {
          const res = await fetch('admin_users_api.php?action=admin_delete_user', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'admin_delete_user',
              userId: P.state.preferences.userId,
              targetUserId
            })
          });
          const data = await res.json();
          if (!data || !data.ok) {
            throw new Error((data && data.reason) || 'Could not delete account.');
          }
          await fetchAndRenderAdminUsers();
          P.showToast('Account removed.', 'trash-2');
        }
      });
    }
  });

  window.addEventListener('pupili:rolechange', fetchAndRenderAdminUsers);
  fetchAndRenderAdminUsers();

  });
})();