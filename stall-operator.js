/* ==========================================================================
   PUPili Foods — stall-operator.js
   Dedicated Stall Operator Dashboard: Stall Profile Editor, Menu CRUD,
   Daily Availability Toggles, and Student Review Monitoring.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.PUPILI;
  let activeStallId = null;
  let opStallPhotoMgr = null;
  let opDishPhotoMgr = null;

  function esc(str) {
    return P.escapeHTML(str);
  }

  function getOwnedStalls() {
    const prefs = P.state.preferences;
    if (prefs.role === 'ADMIN') return P.state.records;
    return P.state.records.filter(r =>
      String(r.ownerId) === String(prefs.userId) ||
      (prefs.assignedStallId && Number(r.id) === Number(prefs.assignedStallId))
    );
  }

  function isAuthorizedOperator() {
    const prefs = P.state.preferences;
    return prefs.role === 'ADMIN' || (prefs.role === 'STAFF' && prefs.staffType === 'STALL_OPERATOR');
  }

  function renderOperatorDashboard() {
    const allowed = isAuthorizedOperator();
    document.getElementById('operator-forbidden-box').hidden = allowed;
    document.getElementById('operator-workspace').hidden = !allowed;
    if (!allowed) return;

    const owned = getOwnedStalls();
    const switcherWrap = document.getElementById('op-stall-switcher-wrap');
    const selector = document.getElementById('op-stall-selector');

    if (!owned.length) {
      document.getElementById('op-subtitle').textContent = 'No campus stall is currently assigned to your account. Please ask an Administrator to assign your stall.';
      document.getElementById('op-kpi-grid').innerHTML = '';
      document.getElementById('op-menu-tbody').innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;">No stall assigned yet.</td></tr>`;
      return;
    }

    if (!activeStallId || !owned.some(s => Number(s.id) === Number(activeStallId))) {
      activeStallId = Number(owned[0].id);
    }

    if (owned.length > 1) {
      switcherWrap.hidden = false;
      selector.innerHTML = owned.map(s => `<option value="${s.id}" ${Number(s.id) === activeStallId ? 'selected' : ''}>${esc(s.name)} (${esc(s.location)})</option>`).join('');
    } else {
      switcherWrap.hidden = true;
    }

    const stall = owned.find(s => Number(s.id) === activeStallId) || owned[0];
    const dishes = P.getFoodsForStall(stall.id);
    const availCount = dishes.filter(d => d.available !== false).length;
    const ratingInfo = P.getStallRatingSummary(stall.id);

    document.getElementById('op-stall-status-badge').textContent = stall.status;
    document.getElementById('op-subtitle').textContent = `Managing "${stall.name}" · ${stall.location}`;

    // KPI Cards
    document.getElementById('op-kpi-grid').innerHTML = `
      <div class="stat-card kpi-card">
        <i data-lucide="utensils"></i>
        <strong>${dishes.length}</strong>
        <span>Total Menu Dishes</span>
      </div>
      <div class="stat-card kpi-card">
        <i data-lucide="check-circle-2"></i>
        <strong>${availCount} / ${dishes.length}</strong>
        <span>Available Today</span>
      </div>
      <div class="stat-card kpi-card">
        <i data-lucide="wallet"></i>
        <strong>₱${Number(stall.avgPrice)}</strong>
        <span>Listed Avg Price</span>
      </div>
      <div class="stat-card kpi-card">
        <i data-lucide="star"></i>
        <strong>${ratingInfo.count ? ratingInfo.avg.toFixed(1) + ' ★' : 'New'}</strong>
        <span>Student Rating (${ratingInfo.count})</span>
      </div>
    `;

    // Populate Stall Profile Form
    document.getElementById('op-name').value = stall.name || '';
    document.getElementById('op-category').value = stall.category || 'Rice Meals';
    document.getElementById('op-location').value = stall.location || 'PUP Lagoon Stalls';
    document.getElementById('op-price').value = Number(stall.avgPrice || 65);
    document.getElementById('op-contact').value = stall.contactNumber || '';
    document.getElementById('op-open').value = stall.openTime || '08:00';
    document.getElementById('op-close').value = stall.closeTime || '18:00';
    document.getElementById('op-walk').value = Number(stall.walkingMins || 3);
    document.getElementById('op-landmark').value = stall.landmarkDirections || '';
    document.getElementById('op-desc').value = stall.description || '';
    if (opStallPhotoMgr) {
      opStallPhotoMgr.setImages(P.getStallImages(stall));
    }

    // Render Menu Table
    const tbody = document.getElementById('op-menu-tbody');
    if (!dishes.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:20px;">No dishes listed yet. Click "Add Menu Item" to publish your first dish.</td></tr>`;
    } else {
      tbody.innerHTML = dishes.map(d => {
        const imgs = P.getFoodImages(d);
        const thumb = imgs[0] || P.PLACEHOLDER_IMG(d.name, 120, 90);
        return `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${esc(thumb)}" alt="${esc(d.name)}" class="admin-pic-thumb" />
              <div>
                <strong>${esc(d.name)}</strong>
                <div style="font-size:0.78rem;color:var(--text-muted);white-space:normal;">${esc(d.description || '')}</div>
              </div>
            </div>
          </td>
          <td>${esc(d.category)}</td>
          <td><strong>₱${Number(d.price)}</strong></td>
          <td>
            <button type="button" class="btn btn-secondary btn-small" data-dish-photos="${esc(d.id)}">
              <i data-lucide="images"></i> ${imgs.length}/10
            </button>
          </td>
          <td>
            <span class="status-tag ${d.available !== false ? 'approved' : 'rejected'}">
              ${d.available !== false ? 'Available' : 'Sold Out'}
            </span>
          </td>
          <td>
            <div class="moderation-actions">
              <button type="button" class="btn btn-secondary btn-small" data-dish-toggle="${esc(d.id)}">
                ${d.available !== false ? 'Mark Sold Out' : 'Restock'}
              </button>
              <button type="button" class="btn btn-secondary btn-small" data-dish-edit="${esc(d.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-small" data-dish-del="${esc(d.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
      }).join('');
    }

    // Render Student Reviews
    const revBox = document.getElementById('op-reviews-list');
    if (!ratingInfo.reviews.length) {
      revBox.innerHTML = `<div class="activity-item"><span class="activity-meta">No student ratings submitted for this stall yet.</span></div>`;
    } else {
      revBox.innerHTML = ratingInfo.reviews.slice(0, 6).map(r => `
        <div class="activity-item">
          <div>
            <strong>${esc(r.anon ? 'Anonymous PUPian' : r.name)}</strong> · <span class="activity-meta">${esc(r.date)}</span>
            <div class="activity-meta" style="margin-top:3px;">${esc(r.comment || 'Rated without written comment.')}</div>
          </div>
          <span class="rating"><i data-lucide="star"></i> ${Number(r.overall).toFixed(1)}</span>
        </div>
      `).join('');
    }

    P.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    P.initShell();
    opStallPhotoMgr = P.createPhotoManager(document.getElementById('op-stall-photos-wrap'), {
      max: 10,
      label: 'Stall Pictures'
    });
    opDishPhotoMgr = P.createPhotoManager(document.getElementById('op-dish-photos-wrap'), {
      max: 10,
      label: 'Dish / Food Pictures'
    });
    renderOperatorDashboard();

    window.addEventListener('pupili:rolechange', renderOperatorDashboard);
    window.addEventListener('pupili:foods-updated', renderOperatorDashboard);
    window.addEventListener('pupili:feedbacks-updated', renderOperatorDashboard);

    const selector = document.getElementById('op-stall-selector');
    if (selector) {
      selector.addEventListener('change', (e) => {
        activeStallId = Number(e.target.value);
        renderOperatorDashboard();
      });
    }

    document.getElementById('btn-preview-public-stall')?.addEventListener('click', () => {
      if (activeStallId) P.openStallDetails(activeStallId);
    });

    // Save Stall Profile
    document.getElementById('op-stall-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const stall = P.state.records.find(r => Number(r.id) === activeStallId);
      if (!stall) return;

      const stallImgs = opStallPhotoMgr ? opStallPhotoMgr.getImages() : P.getStallImages(stall);
      const res = P.updateStall(stall.id, {
        name: document.getElementById('op-name').value.trim(),
        category: document.getElementById('op-category').value,
        location: document.getElementById('op-location').value,
        avgPrice: Number(document.getElementById('op-price').value),
        contactNumber: document.getElementById('op-contact').value.trim(),
        openTime: document.getElementById('op-open').value,
        closeTime: document.getElementById('op-close').value,
        walkingMins: Number(document.getElementById('op-walk').value) || 3,
        landmarkDirections: document.getElementById('op-landmark').value.trim(),
        description: document.getElementById('op-desc').value.trim(),
        status: stall.status,
        reasonForSuspension: stall.reasonForSuspension || '',
        images: stallImgs,
        acceptedTerms: true
      });

      if (!res.ok) {
        const msg = res.reason || Object.values(res.errors || {})[0] || 'Could not update stall.';
        P.showToast(msg, 'alert-circle');
        return;
      }
      renderOperatorDashboard();
      P.showToast('Stall profile, hours & pictures saved!', 'check-circle');
    });

    // Open/Close Dish Form
    const dishForm = document.getElementById('op-dish-form');
    document.getElementById('btn-open-add-dish')?.addEventListener('click', () => {
      dishForm.reset();
      document.getElementById('op-dish-code').value = '';
      document.getElementById('op-dish-form-title').textContent = 'Add New Dish';
      if (opDishPhotoMgr) opDishPhotoMgr.setImages([]);
      dishForm.hidden = false;
    });
    document.getElementById('btn-cancel-dish-form')?.addEventListener('click', () => {
      dishForm.hidden = true;
    });

    // Save Dish (Create or Update in Supabase)
    dishForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = document.getElementById('op-dish-code').value.trim();
      const dishImgs = opDishPhotoMgr ? opDishPhotoMgr.getImages() : [];
      const payload = {
        action: code ? 'update' : 'create',
        id: code,
        stallId: activeStallId,
        name: document.getElementById('op-dish-name').value.trim(),
        category: document.getElementById('op-dish-category').value,
        price: Number(document.getElementById('op-dish-price').value),
        available: document.getElementById('op-dish-avail').value === '1',
        description: document.getElementById('op-dish-desc').value.trim(),
        images: dishImgs,
        image: dishImgs[0] || '',
        userId: P.state.preferences.userId,
        userEmail: P.state.preferences.email
      };

      const res = await fetch(`foods_api.php?action=${payload.action}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data || !data.ok) {
        P.showToast((data && data.reason) || 'Could not save dish.', 'alert-circle');
        return;
      }

      dishForm.hidden = true;
      const fdRes = await fetch('foods_api.php');
      const fdData = await fdRes.json();
      if (fdData && fdData.ok) P.lsSet(P.LS_KEYS.customFoods, fdData.foods);
      renderOperatorDashboard();
      P.showToast(data.message || 'Menu updated!', 'check-circle');
    });

    // Menu Table Actions (Toggle Availability / Edit / Delete)
    document.getElementById('op-menu-tbody')?.addEventListener('click', async (e) => {
      const toggleBtn = e.target.closest('[data-dish-toggle]');
      if (toggleBtn) {
        const res = await fetch('foods_api.php?action=toggle_availability', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'toggle_availability',
            id: toggleBtn.dataset.dishToggle,
            userId: P.state.preferences.userId,
            userEmail: P.state.preferences.email
          })
        });
        const data = await res.json();
        if (data && data.ok) {
          const fdRes = await fetch('foods_api.php');
          const fdData = await fdRes.json();
          if (fdData && fdData.ok) P.lsSet(P.LS_KEYS.customFoods, fdData.foods);
          renderOperatorDashboard();
          P.showToast(data.message, 'check-circle');
        }
        return;
      }

      const photosBtn = e.target.closest('[data-dish-photos]');
      if (photosBtn) {
        P.openPictureEditorModal({
          type: 'food',
          id: photosBtn.dataset.dishPhotos,
          onSaved: renderOperatorDashboard
        });
        return;
      }

      const editBtn = e.target.closest('[data-dish-edit]');
      if (editBtn) {
        const dish = P.getFoods().find(f => String(f.id) === String(editBtn.dataset.dishEdit));
        if (!dish) return;
        document.getElementById('op-dish-code').value = dish.id;
        document.getElementById('op-dish-form-title').textContent = `Edit Dish: ${dish.name}`;
        document.getElementById('op-dish-name').value = dish.name;
        document.getElementById('op-dish-category').value = dish.category;
        document.getElementById('op-dish-price').value = Number(dish.price);
        document.getElementById('op-dish-avail').value = dish.available !== false ? '1' : '0';
        document.getElementById('op-dish-desc').value = dish.description || '';
        if (opDishPhotoMgr) opDishPhotoMgr.setImages(P.getFoodImages(dish));
        dishForm.hidden = false;
        dishForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }

      const delBtn = e.target.closest('[data-dish-del]');
      if (delBtn) {
        const res = await fetch('foods_api.php?action=delete', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'delete',
            id: delBtn.dataset.dishDel,
            userId: P.state.preferences.userId,
            userEmail: P.state.preferences.email
          })
        });
        const data = await res.json();
        if (data && data.ok) {
          const fdRes = await fetch('foods_api.php');
          const fdData = await fdRes.json();
          if (fdData && fdData.ok) P.lsSet(P.LS_KEYS.customFoods, fdData.foods);
          renderOperatorDashboard();
          P.showToast('Dish deleted from menu.', 'trash-2');
        }
      }
    });
  });
})();