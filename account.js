/* ==========================================================================
   PUPili Foods — account.js
   Manages User Profile, Meal Budget Preferences, and Recent Activity Summary
   ========================================================================== */
(function () {
  'use strict';
  const P = window.PUPILI;

  function esc(str) {
    if (P && typeof P.escapeHTML === 'function') return P.escapeHTML(str);
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function renderAccount() {
    const prefs = P.state.preferences;
    const budgetCap = Number(prefs.budgetCap) || 65;

    document.getElementById('account-avatar').textContent = (prefs.displayName || 'P').charAt(0).toUpperCase();
    document.getElementById('account-name').textContent = prefs.displayName || 'Juan Dela Cruz';
    document.getElementById('account-email').textContent = prefs.email || 'student@pup.edu.ph';
    document.getElementById('account-role-badge').textContent = prefs.role || 'USER';
    document.getElementById('account-userid').textContent = `User ID: ${prefs.userId || 'u-002'}`;

    const nameInput = document.getElementById('pref-display-name');
    if (nameInput && document.activeElement !== nameInput) {
      nameInput.value = prefs.displayName || '';
    }
    const budgetInput = document.getElementById('pref-budget-cap');
    if (budgetInput && document.activeElement !== budgetInput) {
      budgetInput.value = budgetCap;
    }
    const zoneSelect = document.getElementById('pref-campus-zone');
    if (zoneSelect && document.activeElement !== zoneSelect) {
      zoneSelect.value = prefs.preferredZone || '';
    }

    const favCount = P.getFavFoods().length + P.getFavStalls().length;
    const allFeedbacks = P.lsGet(P.LS_KEYS.feedback, P.SEED_FEEDBACK);
    const allSuggestions = P.lsGet(P.LS_KEYS.suggestions, []);
    const affordableCount = P.state.records.filter(r => r.status === 'ACTIVE' && Number(r.avgPrice) <= budgetCap).length;

    document.getElementById('stat-favorites').textContent = favCount;
    document.getElementById('stat-feedback').textContent = allFeedbacks.length;
    document.getElementById('stat-suggestions').textContent = allSuggestions.length;
    document.getElementById('stat-affordable').textContent = affordableCount;

    const findBtn = document.getElementById('btn-find-budget-stalls');
    if (findBtn) {
      const params = new URLSearchParams();
      params.set('maxPrice', String(budgetCap));
      if (prefs.preferredZone) params.set('location', prefs.preferredZone);
      findBtn.href = `stalls.html?${params.toString()}`;
    }

    // Render Recent Suggestions
    const sgBox = document.getElementById('account-recent-suggestions');
    if (sgBox) {
      if (!allSuggestions.length) {
        sgBox.innerHTML = `<div class="activity-item"><span class="activity-meta">No suggestions submitted yet.</span><a href="suggestions.html" class="btn btn-ghost btn-small">Suggest Now</a></div>`;
      } else {
        sgBox.innerHTML = allSuggestions.slice(0, 4).map(sg => {
          const statusClass = String(sg.status || 'Pending').toLowerCase().replace(/\s+/g, '-');
          return `
            <div class="activity-item">
              <div>
                <strong>${esc(sg.name)}</strong>
                <div class="activity-meta">${esc(sg.type || 'Food')} · ${esc(sg.location)} · ${esc(sg.date)}</div>
              </div>
              <span class="status-tag ${esc(statusClass)}">${esc(sg.status || 'Pending')}</span>
            </div>
          `;
        }).join('');
      }
    }

    // Render Recent Feedbacks
    const fbBox = document.getElementById('account-recent-feedbacks');
    if (fbBox) {
      if (!allFeedbacks.length) {
        fbBox.innerHTML = `<div class="activity-item"><span class="activity-meta">No feedbacks submitted yet.</span><a href="feedbacks.html" class="btn btn-ghost btn-small">Write Feedback</a></div>`;
      } else {
        fbBox.innerHTML = allFeedbacks.slice(0, 4).map(fb => `
          <div class="activity-item">
            <div>
              <strong>${esc(fb.anon ? 'Anonymous PUPian' : fb.name)}</strong>
              <div class="activity-meta">${esc(fb.comment.slice(0, 65))}${fb.comment.length > 65 ? '...' : ''}</div>
            </div>
            <span class="rating"><i data-lucide="star"></i> ${Number(fb.overall || 5).toFixed(1)}</span>
          </div>
        `).join('');
      }
    }

    const roleLabel = prefs.role === 'STAFF'
      ? `Staff (${prefs.staffType === 'STALL_OPERATOR' ? 'Stall Operator' : 'Moderator'})`
      : (prefs.role || 'USER');
    document.getElementById('account-role-badge').textContent = roleLabel;

    P.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    P.initShell();
    renderAccount();

    window.addEventListener('pupili:rolechange', renderAccount);
    window.addEventListener('pupili:suggestions-updated', renderAccount);
    window.addEventListener('pupili:feedbacks-updated', renderAccount);
    window.addEventListener('pupili:profile-updated', renderAccount);

    const form = document.getElementById('profile-prefs-form');
    if (form && !form.dataset.supabaseProfileWired) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newName = document.getElementById('pref-display-name').value.trim();
        const newBudget = Number(document.getElementById('pref-budget-cap').value) || 65;
        const newZone = document.getElementById('pref-campus-zone').value;
        const submitBtn = form.querySelector('button[type="submit"]');

        if (newName.length < 2) {
          P.showToast('Display name must be at least 2 characters.', 'alert-circle');
          return;
        }

        P.setButtonLoading(submitBtn, true, 'Saving...');
        try {
          if (typeof P.saveProfilePreferencesToSupabase === 'function') {
            const res = await P.saveProfilePreferencesToSupabase({
              displayName: newName,
              budgetCap: Math.min(Math.max(newBudget, 20), 1000),
              preferredZone: newZone
            });
            if (!res.ok) {
              P.showToast(res.reason || 'Could not save preferences.', 'alert-circle');
              return;
            }
            renderAccount();
            P.showToast(res.message || 'Profile and meal budget preferences saved!', 'check-circle');
          } else {
            P.state.preferences.displayName = newName;
            P.state.preferences.budgetCap = Math.min(Math.max(newBudget, 20), 1000);
            P.state.preferences.preferredZone = newZone;
            P.saveState();
            P.syncShellUI();
            renderAccount();
            P.showToast('Profile and meal budget preferences saved!', 'check-circle');
          }
        } finally {
          P.setButtonLoading(submitBtn, false);
        }
      });
    }

    const handleLogout = () => {
      localStorage.removeItem('isLoggedIn');
    };
    const btnLogout = document.getElementById('btn-logout');
    const btnSidebarLogout = document.getElementById('btn-sidebar-logout');
    if (btnLogout) btnLogout.addEventListener('click', handleLogout);
    if (btnSidebarLogout) btnSidebarLogout.addEventListener('click', handleLogout);
  });
})();