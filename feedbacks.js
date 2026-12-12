/* ==========================================================================
   PUPili Foods — feedbacks.js
   Manages Community Star Ratings (5 Dimensions), Target Selection, Stream,
   and Owner/Admin Confirmed Deletion
   ========================================================================== */
(function () {
  'use strict';
  const P = window.PUPILI;
  const ratingDraft = { overall: 5, quality: 5, price: 5, serving: 5, experience: 5 };

  function esc(str) {
    if (P && typeof P.escapeHTML === 'function') return P.escapeHTML(str);
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function getFeedbackList() {
    const saved = P.lsGet(P.LS_KEYS.feedback, null);
    if (saved) return saved;
    P.lsSet(P.LS_KEYS.feedback, P.SEED_FEEDBACK);
    return P.SEED_FEEDBACK.slice();
  }

  function canDeleteFeedback(fb) {
    const prefs = P.state.preferences || {};
    if (String(prefs.role || '').toUpperCase() === 'ADMIN') return true;
    if (fb.userId && prefs.userId && String(fb.userId) === String(prefs.userId)) return true;
    if (fb.userEmail && prefs.email && fb.userEmail.toLowerCase() === prefs.email.toLowerCase()) return true;
    return false;
  }

  function renderSummaryStrip() {
    const list = getFeedbackList();
    const strip = document.getElementById('feedback-summary-strip');
    if (!strip) return;

    const total = list.length;
    const avgOverall = total > 0 ? (list.reduce((acc, f) => acc + (Number(f.overall) || 5), 0) / total).toFixed(1) : '5.0';
    const stallReviews = list.filter(f => f.targetType === 'stall').length;
    const foodReviews = list.filter(f => f.targetType === 'food').length;

    strip.innerHTML = `
      <div class="stat-card">
        <i data-lucide="message-square"></i>
        <strong>${total}</strong>
        <span>Total Reviews</span>
      </div>
      <div class="stat-card">
        <i data-lucide="star"></i>
        <strong>★ ${avgOverall}</strong>
        <span>Avg Community Rating</span>
      </div>
      <div class="stat-card">
        <i data-lucide="store"></i>
        <strong>${stallReviews}</strong>
        <span>Stall Reviews</span>
      </div>
      <div class="stat-card">
        <i data-lucide="utensils"></i>
        <strong>${foodReviews}</strong>
        <span>Dish Reviews</span>
      </div>
    `;
    P.refreshIcons();
  }

  function renderStars() {
    document.querySelectorAll('.star-input').forEach(box => {
      const key = box.dataset.key;
      box.innerHTML = [1, 2, 3, 4, 5].map(n => `
        <button type="button" data-star="${n}" class="${ratingDraft[key] >= n ? 'filled' : ''}" aria-label="${n} stars"><i data-lucide="star"></i></button>
      `).join('');
      box.querySelectorAll('[data-star]').forEach(btn => {
        btn.addEventListener('click', () => {
          ratingDraft[key] = Number(btn.dataset.star);
          renderStars();
        });
      });
    });
    P.refreshIcons();
  }

  function renderFeedbackStream(filterType = 'all') {
    let list = getFeedbackList();
    if (filterType === 'stall') {
      list = list.filter(f => f.targetType === 'stall');
    } else if (filterType === 'food') {
      list = list.filter(f => f.targetType === 'food');
    }

    const container = document.getElementById('feedback-list');
    if (!container) return;

    if (!list.length) {
      container.innerHTML = `<p class="empty-state">No feedbacks found for this filter.<br><span>Be the first PUPian to share a review!</span></p>`;
      return;
    }

    container.innerHTML = list.map((fb, idx) => {
      let targetName = 'Campus Item';
      if (fb.targetType === 'stall') {
        const s = P.state.records.find(item => String(item.id) === String(fb.targetId));
        if (s) targetName = s.name;
      } else {
        const allFoods = typeof P.getFoods === 'function' ? P.getFoods() : P.FOODS;
        const f = allFoods.find(item => String(item.id) === String(fb.targetId));
        if (f) targetName = f.name;
      }

      const showDel = canDeleteFeedback(fb);
      const fbKey = fb.id !== undefined ? String(fb.id) : `idx_${idx}`;

      return `
        <article class="feedback-card">
          <div class="feedback-top">
            <div>
              <div class="feedback-target">${esc(fb.targetType === 'food' ? 'Dish Review' : 'Stall Review')} · <strong>${esc(targetName)}</strong></div>
              <div class="feedback-author">${esc(fb.anon ? 'Anonymous PUPian' : fb.name)}</div>
            </div>
            <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
              <span class="rating"><i data-lucide="star"></i> ${Number(fb.overall || 5).toFixed(1)}</span>
              <div class="feedback-date">${esc(fb.date)}</div>
              ${showDel ? `<button type="button" class="btn btn-danger btn-small" data-delete-feedback="${esc(fbKey)}" data-fb-target="${esc(targetName)}"><i data-lucide="trash-2"></i> Delete</button>` : ''}
            </div>
          </div>
          <p class="feedback-comment">${esc(fb.comment)}</p>
          <div class="feedback-subratings">
            <span class="feedback-subrating-pill">Quality: ${fb.quality || 5}/5</span>
            <span class="feedback-subrating-pill">Price: ${fb.price || 5}/5</span>
            <span class="feedback-subrating-pill">Serving: ${fb.serving || 5}/5</span>
            <span class="feedback-subrating-pill">Vibe: ${fb.experience || 5}/5</span>
          </div>
        </article>
      `;
    }).join('');
    P.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    P.initShell();

    const select = document.getElementById('fb-target');
    const allFoods = typeof P.getFoods === 'function' ? P.getFoods() : P.FOODS;
    if (select) {
      select.innerHTML =
        `<optgroup label="Campus Stalls">${P.state.records.map(s => `<option value="stall:${s.id}">${esc(s.name)} (${esc(s.location)})</option>`).join('')}</optgroup>` +
        `<optgroup label="Campus Dishes">${allFoods.map(f => `<option value="food:${f.id}">${esc(f.name)} (₱${f.price})</option>`).join('')}</optgroup>`;
    }

    renderSummaryStrip();
    renderStars();
    renderFeedbackStream('all');

    const filterSelect = document.getElementById('fb-filter-select');
    if (filterSelect) {
      filterSelect.addEventListener('change', (e) => {
        renderFeedbackStream(e.target.value);
      });
    }

    // Confirmed deletion for reviews
    const container = document.getElementById('feedback-list');
    if (container) {
      container.addEventListener('click', (e) => {
        const delBtn = e.target.closest('[data-delete-feedback]');
        if (!delBtn) return;
        const fbKey = delBtn.dataset.deleteFeedback;
        const targetLabel = delBtn.dataset.fbTarget || 'Review';

        P.confirmDelete({
          title: 'Delete Review',
          itemName: `Review for ${targetLabel}`,
          message: 'Are you sure you want to permanently delete this review? This action cannot be undone.',
          confirmLabel: 'Confirm Delete',
          loadingLabel: 'Deleting...',
          onConfirm: async () => {
            const numericId = Number(fbKey);
            if (Number.isFinite(numericId) && numericId > 0) {
              const res = await fetch('feedbacks_api.php?action=delete', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'delete',
                  id: numericId,
                  userId: P.state.preferences.userId,
                  userEmail: P.state.preferences.email
                })
              });
              const data = await res.json();
              if (!res.ok || !data || !data.ok) {
                throw new Error((data && data.reason) || 'Could not delete review.');
              }
            }
            const current = getFeedbackList();
            const updated = fbKey.startsWith('idx_')
              ? current.filter((_, i) => `idx_${i}` !== fbKey)
              : current.filter(item => String(item.id) !== fbKey);
            P.lsSet(P.LS_KEYS.feedback, updated);
            renderSummaryStrip();
            renderFeedbackStream(filterSelect ? filterSelect.value : 'all');
            P.showToast('Review deleted.', 'trash-2');
          }
        });
      });
    }

    const form = document.getElementById('feedback-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const comment = document.getElementById('fb-comment').value.trim();
        if (!comment) {
          P.showToast('Please enter your review comment', 'alert-circle');
          return;
        }
        const postAs = e.submitter ? e.submitter.dataset.postAs : 'pupian';
        const submitBtn = e.submitter || form.querySelector('button[type="submit"]');
        const [targetType, targetId] = select.value.split(':');

        P.setButtonLoading(submitBtn, true, 'Saving...');
        try {
          if (typeof P.submitTargetRating === 'function') {
            const res = await P.submitTargetRating({
              targetType,
              targetId,
              overall: ratingDraft.overall,
              quality: ratingDraft.quality,
              price: ratingDraft.price,
              serving: ratingDraft.serving,
              experience: ratingDraft.experience,
              comment,
              anon: postAs === 'anonymous'
            });
            if (!res.ok) {
              P.showToast(res.reason || 'Could not submit feedback.', 'alert-circle');
              return;
            }
          } else {
            const list = getFeedbackList();
            list.unshift({
              targetType,
              targetId,
              userId: P.state.preferences.userId,
              userEmail: P.state.preferences.email,
              name: postAs === 'anonymous' ? 'Anonymous PUPian' : P.state.preferences.displayName,
              anon: postAs === 'anonymous',
              overall: ratingDraft.overall,
              quality: ratingDraft.quality,
              price: ratingDraft.price,
              serving: ratingDraft.serving,
              experience: ratingDraft.experience,
              comment,
              date: P.todayISO(),
              reported: false
            });
            P.lsSet(P.LS_KEYS.feedback, list);
          }

          form.reset();
          renderSummaryStrip();
          renderFeedbackStream(filterSelect ? filterSelect.value : 'all');
          P.showToast('Feedback posted successfully! Stall ratings updated.', 'check-circle');
        } finally {
          P.setButtonLoading(submitBtn, false);
        }
      });
    }

    window.addEventListener('pupili:feedbacks-updated', () => {
      renderSummaryStrip();
      renderFeedbackStream(filterSelect ? filterSelect.value : 'all');
    });
  });
})();