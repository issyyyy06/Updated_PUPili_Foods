/* ==========================================================================
   PUPili Foods — suggestions.js
   Handles Student Food/Stall Suggestions, Landmark Guides, Status Filtering,
   and Admin/Staff Approval Promotion to Active Stalls
   ========================================================================== */
(function () {
  'use strict';
  const P = window.PUPILI;
  let suggestType = 'Stall';
  let activeStatusFilter = 'All';

  function esc(str) {
    if (P && typeof P.escapeHTML === 'function') return P.escapeHTML(str);
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function getSuggestions() {
    return P.lsGet(P.LS_KEYS.suggestions, []);
  }

  function canModerate() {
    const role = P.state.preferences.role;
    return role === 'ADMIN' || role === 'STAFF';
  }

  function renderTable() {
    const allList = getSuggestions();
    const filtered = activeStatusFilter === 'All'
      ? allList
      : allList.filter(sg => (sg.status || 'Pending') === activeStatusFilter);

    const tbody = document.getElementById('suggestions-tbody');
    const modHeader = document.getElementById('th-moderation-col');
    const isModerator = canModerate();

    if (modHeader) modHeader.hidden = !isModerator;

    document.querySelectorAll('#sg-filter-chips [data-sg-filter]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.sgFilter === activeStatusFilter);
    });

    if (!tbody) return;

    tbody.innerHTML = filtered.map(sg => {
      const status = sg.status || 'Pending';
      const statusClass = status.toLowerCase().replace(/\s+/g, '-');
      const landmarkText = sg.landmarkDirections || sg.description || '';

      const modCell = isModerator ? `
        <td>
          <div class="sg-moderation-btns">
            ${status !== 'Approved' ? `<button type="button" class="btn btn-primary btn-small" data-sg-action="Approved" data-sg-id="${esc(sg.id)}">Approve</button>` : ''}
            ${status === 'Pending' ? `<button type="button" class="btn btn-secondary btn-small" data-sg-action="Under Review" data-sg-id="${esc(sg.id)}">Review</button>` : ''}
            ${status !== 'Rejected' ? `<button type="button" class="btn btn-danger btn-small" data-sg-action="Rejected" data-sg-id="${esc(sg.id)}">Reject</button>` : ''}
          </div>
        </td>
      ` : '';

      return `
        <tr>
          <td>
            <strong>${esc(sg.name)}</strong>
            ${landmarkText ? `<span class="sg-landmark-note"><i data-lucide="compass" style="width:12px;height:12px;vertical-align:middle;"></i> ${esc(landmarkText)}</span>` : ''}
          </td>
          <td><span class="verify-badge ${sg.type === 'Stall' ? 'verified' : 'community'}">${esc(sg.type || 'Food')}</span></td>
          <td>${esc(sg.category)}</td>
          <td>${esc(sg.location)}</td>
          <td><strong>${esc(sg.price || '₱50')}</strong></td>
          <td>${esc(sg.submittedBy || 'PUPian')}</td>
          <td>${esc(sg.date)}</td>
          <td><span class="status-tag ${esc(statusClass)}">${esc(status)}</span></td>
          ${modCell}
        </tr>
      `;
    }).join('');

    document.getElementById('suggestions-empty').hidden = filtered.length !== 0;
    document.getElementById('suggestions-table').hidden = filtered.length === 0;
    P.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    P.initShell();
    renderTable();

    window.addEventListener('pupili:rolechange', renderTable);
    window.addEventListener('pupili:suggestions-updated', renderTable);

    // Filter chips
    document.querySelectorAll('#sg-filter-chips [data-sg-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeStatusFilter = btn.dataset.sgFilter;
        renderTable();
      });
    });

    // Moderation button clicks
    const tbody = document.getElementById('suggestions-tbody');
    if (tbody) {
      tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-sg-action]');
        if (!btn) return;
        const sgId = btn.dataset.sgId;
        const newStatus = btn.dataset.sgAction;
        P.setButtonLoading(btn, true, 'Updating...');
        try {
          if (typeof P.updateSuggestionStatus === 'function') {
            P.updateSuggestionStatus(sgId, newStatus);
          }
          renderTable();
          P.showToast(
            newStatus === 'Approved'
              ? 'Suggestion approved and published to directory!'
              : `Suggestion marked as ${newStatus}`,
            'check-circle'
          );
        } finally {
          P.setButtonLoading(btn, false);
        }
      });
    }

    // Modal open/close
    const modal = document.getElementById('modal-suggest');
    document.getElementById('btn-suggest-food').addEventListener('click', () => {
      suggestType = 'Food';
      document.getElementById('suggest-modal-title').textContent = 'Suggest a Campus Dish / Food';
      modal.hidden = false;
    });
    document.getElementById('btn-suggest-stall').addEventListener('click', () => {
      suggestType = 'Stall';
      document.getElementById('suggest-modal-title').textContent = 'Suggest a Hidden Stall';
      modal.hidden = false;
    });
    document.getElementById('btn-close-suggest').addEventListener('click', () => { modal.hidden = true; });
    document.getElementById('btn-cancel-suggest').addEventListener('click', () => { modal.hidden = true; });

    // Submit Suggestion Form
    document.getElementById('suggest-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const submitBtn = form.querySelector('button[type="submit"]');
      const rawPrice = document.getElementById('sg-price').value.trim();
      const formattedPrice = rawPrice.startsWith('₱') ? rawPrice : `₱${rawPrice.replace(/[^0-9.]/g, '') || '50'}`;

      const payload = {
        action: 'create',
        type: suggestType,
        name: document.getElementById('sg-name').value.trim(),
        location: document.getElementById('sg-location').value,
        category: document.getElementById('sg-category').value,
        price: formattedPrice,
        landmarkDirections: document.getElementById('sg-landmark').value.trim(),
        description: document.getElementById('sg-description').value.trim(),
        submittedBy: `${P.state.preferences.displayName} (${P.state.preferences.role})`,
        userId: P.state.preferences.userId,
        userEmail: P.state.preferences.email,
        date: P.todayISO()
      };

      P.setButtonLoading(submitBtn, true, 'Submitting...');
      try {
        const res = await fetch('suggestions_api.php?action=create', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        const list = getSuggestions();
        list.unshift((data && data.suggestion) || {
          id: 'sg_' + Date.now(),
          ...payload,
          status: 'Pending'
        });
        P.lsSet(P.LS_KEYS.suggestions, list);
        form.reset();
        modal.hidden = true;
        renderTable();
        P.showToast((data && data.message) || 'Suggestion submitted! Admins can now review and approve it.', 'check-circle');
      } catch (err) {
        const list = getSuggestions();
        list.unshift({
          id: 'sg_' + Date.now(),
          ...payload,
          status: 'Pending'
        });
        P.lsSet(P.LS_KEYS.suggestions, list);
        form.reset();
        modal.hidden = true;
        renderTable();
        P.showToast('Suggestion saved! Admins can now review and approve it.', 'check-circle');
      } finally {
        P.setButtonLoading(submitBtn, false);
      }
    });
  });
})();