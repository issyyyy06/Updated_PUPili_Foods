/* ==========================================================================
   PUPili Foods — stall-operator.js
   Dedicated Stall Operator Console: Edit Assigned Stall Info & Hours,
   Manage 10 Pictures, Add/Edit/Delete Menu Dishes, and View Customer Reviews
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

  let activeStallId = null;
  let opStallPhotoMgr = null;
  let opDishPhotoMgr = null;

  function resolveOperatorStalls() {
    const role = P.state.preferences.role;
    const userId = P.state.preferences.userId;
    const assignedId = P.state.preferences.assignedStallId;

    if (role === 'ADMIN') return P.state.records.slice();
    return P.state.records.filter(
      r => r.ownerId === userId || (assignedId && Number(r.id) === Number(assignedId))
    );
  }

  function renderOperatorDashboard() {
    const role = P.state.preferences.role;
    const isAllowed = role === 'ADMIN' || (role === 'STAFF' && P.state.preferences.staffType === 'STALL_OPERATOR');
    const forbiddenEl = document.getElementById('operator-forbidden-box');
    const workspaceEl = document.getElementById('operator-workspace') || document.getElementById('op-workspace');

    if (!isAllowed) {
      if (forbiddenEl) forbiddenEl.hidden = false;
      if (workspaceEl) workspaceEl.hidden = true;
      return;
    }

    const ownedStalls = resolveOperatorStalls();
    const emptyEl = document.getElementById('op-no-stall') || forbiddenEl;
    const switcherWrap = document.getElementById('op-stall-switcher-wrap');
    const switcher = document.getElementById('op-stall-selector') || document.getElementById('op-stall-switcher');

    if (!ownedStalls.length) {
      if (emptyEl) emptyEl.hidden = false;
      if (workspaceEl) workspaceEl.hidden = true;
      return;
    }

    if (forbiddenEl) forbiddenEl.hidden = true;
    if (emptyEl) emptyEl.hidden = true;
    if (workspaceEl) workspaceEl.hidden = false;

    if (!activeStallId || !ownedStalls.some(s => Number(s.id) === Number(activeStallId))) {
      activeStallId = Number(ownedStalls[0].id);
    }

    if (switcherWrap) switcherWrap.hidden = ownedStalls.length <= 1;
    if (switcher) {
      switcher.hidden = ownedStalls.length <= 1;
      switcher.innerHTML = ownedStalls
        .map(s => `<option value="${s.id}" ${Number(s.id) === activeStallId ? 'selected' : ''}>${esc(s.name)} (${esc(s.location)})</option>`)
        .join('');
    }

    const stall = ownedStalls.find(s => Number(s.id) === activeStallId) || ownedStalls[0];
    const dishes = P.getFoodsForStall(stall.id);
    const ratingInfo = P.getStallRatingSummary(stall.id);
    const stallImgs = P.getStallImages(stall);

    // Header / Subtitle / Status Badge
    const statusBadge = document.getElementById('op-stall-status-badge');
    if (statusBadge) {
      statusBadge.textContent = stall.status || 'ACTIVE';
      statusBadge.className = `badge-soft status-${esc(stall.status || 'ACTIVE')}`;
    }

    const subtitleEl = document.getElementById('op-subtitle') || document.getElementById('op-stall-sub');
    if (subtitleEl) {
      subtitleEl.textContent = `Managing "${stall.name}" (${stall.location}) · Owner ID: ${stall.ownerId}`;
    }

    const legacyTitleEl = document.getElementById('op-stall-title');
    if (legacyTitleEl) legacyTitleEl.textContent = stall.name;

    // Populate Stall Profile Form
    document.getElementById('op-name').value = stall.name;
    document.getElementById('op-category').value = stall.category;
    document.getElementById('op-location').value = stall.location;
    document.getElementById('op-price').value = Number(stall.avgPrice);
    document.getElementById('op-contact').value = stall.contactNumber || '';
    document.getElementById('op-open').value = stall.openTime || '08:00';
    document.getElementById('op-close').value = stall.closeTime || '18:00';
    document.getElementById('op-walk').value = Number(stall.walkingMins || 3);
    document.getElementById('op-landmark').value = stall.landmarkDirections || '';
    document.getElementById('op-desc').value = stall.description || '';

    if (opStallPhotoMgr) {
      opStallPhotoMgr.setImages(stallImgs);
    }

    // KPI Summary
    const availCount = dishes.filter(d => d.available !== false).length;
    const ratingText = ratingInfo.count ? `★ ${ratingInfo.avg.toFixed(1)} (${ratingInfo.count})` : 'New (0)';

    const kpiGrid = document.getElementById('op-kpi-grid');
    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <article class="stat-card">
          <div class="stat-top"><span class="stat-label">Menu Items</span><i data-lucide="utensils"></i></div>
          <div class="stat-val">${dishes.length}</div>
          <div class="stat-sub">Total listed dishes</div>
        </article>
        <article class="stat-card">
          <div class="stat-top"><span class="stat-label">Available Today</span><i data-lucide="check-circle"></i></div>
          <div class="stat-val">${availCount}</div>
          <div class="stat-sub">${dishes.length - availCount} marked sold out</div>
        </article>
        <article class="stat-card">
          <div class="stat-top"><span class="stat-label">Stall Photos</span><i data-lucide="images"></i></div>
          <div class="stat-val">${stallImgs.length}/10</div>
          <div class="stat-sub">Gallery images uploaded</div>
        </article>
        <article class="stat-card">
          <div class="stat-top"><span class="stat-label">Student Rating</span><i data-lucide="star"></i></div>
          <div class="stat-val">${esc(ratingText)}</div>
          <div class="stat-sub">Verified student reviews</div>
        </article>
      `;
    }

    const legacyDishes = document.getElementById('op-kpi-dishes');
    if (legacyDishes) legacyDishes.textContent = String(dishes.length);
    const legacyAvail = document.getElementById('op-kpi-available');
    if (legacyAvail) legacyAvail.textContent = String(availCount);
    const legacyPhotos = document.getElementById('op-kpi-photos');
    if (legacyPhotos) legacyPhotos.textContent = `${stallImgs.length}/10`;
    const legacyRating = document.getElementById('op-kpi-rating');
    if (legacyRating) legacyRating.textContent = ratingText;

    // Render Menu Table
    const tbody = document.getElementById('op-menu-tbody');
    if (tbody) {
      if (!dishes.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:20px;">No menu dishes yet. Click "Add Menu Item" to publish your first food item!</td></tr>`;
      } else {
        tbody.innerHTML = dishes.map(d => {
          const dImgs = P.getFoodImages(d);
          const thumb = dImgs[0] || P.PLACEHOLDER_IMG(d.name, 120, 90);
          const isAvail = d.available !== false;
          return `
            <tr>
              <td>
                <div style="display:flex;align-items:center;gap:10px;">
                  <img src="${esc(thumb)}" alt="${esc(d.name)}" style="width:48px;height:48px;object-fit:cover;border-radius:8px;border:1px solid var(--border);" />
                  <div>
                    <strong>${esc(d.name)}</strong>
                    <div style="font-size:0.75rem;color:var(--text-muted);">${esc((d.description || '').slice(0, 65))}</div>
                  </div>
                </div>
              </td>
              <td>${esc(d.category)}</td>
              <td><strong>₱${Number(d.price)}</strong></td>
              <td><span class="verify-badge community">${dImgs.length}/10 Photos</span></td>
              <td>
                <button type="button" class="status-tag ${isAvail ? 'approved' : 'rejected'}" data-dish-toggle="${esc(d.id)}" style="cursor:pointer;border:none;">
                  ${isAvail ? 'Available' : 'Sold Out'}
                </button>
              </td>
              <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-small" data-dish-photos="${esc(d.id)}">Photos</button>
                  <button type="button" class="btn btn-secondary btn-small" data-dish-edit="${esc(d.id)}">Edit</button>
                  <button type="button" class="btn btn-danger btn-small" data-dish-del="${esc(d.id)}">Delete</button>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // Render Stall Reviews
    const revBox = document.getElementById('op-reviews-list');
    if (revBox) {
      if (!ratingInfo.reviews.length) {
        revBox.innerHTML = `<div class="activity-item"><span class="activity-meta">No student ratings submitted for this stall yet.</span></div>`;
      } else {
        revBox.innerHTML = ratingInfo.reviews.map(rv => `
          <div class="activity-item" style="align-items:flex-start;">
            <div>
              <strong>${esc(rv.anon ? 'Anonymous PUPian' : rv.name)}</strong>
              <div class="activity-meta">${esc(rv.comment || 'Rated this stall.')}</div>
              <small class="muted">${esc(rv.date || '')}</small>
            </div>
            <span class="rating"><i data-lucide="star"></i> ${Number(rv.overall).toFixed(1)}</span>
          </div>
        `).join('');
      }
    }

    P.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    P.initShell();

    const role = P.state.preferences.role;
    const isAllowed = role === 'ADMIN' || (role === 'STAFF' && P.state.preferences.staffType === 'STALL_OPERATOR');
    if (!isAllowed) {
      const forbiddenEl = document.getElementById('operator-forbidden-box');
      if (forbiddenEl) {
        forbiddenEl.hidden = false;
        P.refreshIcons();
        return;
      }
      window.location.href = 'dashboard.html';
      return;
    }

    const stallPhotosMount = document.getElementById('op-stall-photos-wrap');
    if (stallPhotosMount && typeof P.createPhotoManager === 'function') {
      opStallPhotoMgr = P.createPhotoManager(stallPhotosMount, {
        max: 10,
        label: 'Stall Gallery Pictures (Up to 10)'
      });
    }

    const dishPhotosMount = document.getElementById('op-dish-photos-wrap');
    if (dishPhotosMount && typeof P.createPhotoManager === 'function') {
      opDishPhotoMgr = P.createPhotoManager(dishPhotosMount, {
        max: 10,
        label: 'Dish Gallery Pictures (Up to 10)'
      });
    }

    renderOperatorDashboard();

    window.addEventListener('pupili:rolechange', renderOperatorDashboard);
    window.addEventListener('pupili:foods-updated', renderOperatorDashboard);
    window.addEventListener('pupili:feedbacks-updated', renderOperatorDashboard);

    const switcherEl = document.getElementById('op-stall-selector') || document.getElementById('op-stall-switcher');
    switcherEl?.addEventListener('change', (e) => {
      activeStallId = Number(e.target.value);
      renderOperatorDashboard();
    });

    const previewBtn = document.getElementById('btn-preview-public-stall') || document.getElementById('btn-op-preview-stall');
    previewBtn?.addEventListener('click', () => {
      if (activeStallId) P.openStallDetails(activeStallId);
    });

    // Save Stall Profile
    document.getElementById('op-stall-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const stall = P.state.records.find(r => Number(r.id) === activeStallId);
      if (!stall) return;

      const submitBtn = e.target.querySelector('button[type="submit"]');
      P.setButtonLoading(submitBtn, true, 'Updating...');
      try {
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
      } finally {
        P.setButtonLoading(submitBtn, false);
      }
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
      const submitBtn = dishForm.querySelector('button[type="submit"]');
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

      P.setButtonLoading(submitBtn, true, code ? 'Updating...' : 'Saving...');
      try {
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
      } catch (err) {
        P.showToast('Network error while saving dish.', 'alert-circle');
      } finally {
        P.setButtonLoading(submitBtn, false);
      }
    });

    // Menu Table Actions (Toggle Availability / Edit / Delete)
    document.getElementById('op-menu-tbody')?.addEventListener('click', async (e) => {
      const toggleBtn = e.target.closest('[data-dish-toggle]');
      if (toggleBtn) {
        P.setButtonLoading(toggleBtn, true, 'Updating...');
        try {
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
          } else {
            P.showToast((data && data.reason) || 'Could not toggle availability.', 'alert-circle');
          }
        } catch (err) {
          P.showToast('Network error updating availability.', 'alert-circle');
        } finally {
          P.setButtonLoading(toggleBtn, false);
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
        const dishId = delBtn.dataset.dishDel;
        const dishObj = P.getFoods().find(f => String(f.id) === String(dishId));
        P.confirmDelete({
          title: 'Delete Menu Item',
          itemName: dishObj ? dishObj.name : dishId,
          message: 'This dish will be permanently removed from your stall menu and student listings. This action cannot be undone.',
          confirmLabel: 'Confirm Delete',
          loadingLabel: 'Deleting...',
          onConfirm: async () => {
            const res = await fetch('foods_api.php?action=delete', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'delete',
                id: dishId,
                userId: P.state.preferences.userId,
                userEmail: P.state.preferences.email
              })
            });
            const data = await res.json();
            if (!data || !data.ok) {
              throw new Error((data && data.reason) || 'Could not delete dish.');
            }
            const fdRes = await fetch('foods_api.php');
            const fdData = await fdRes.json();
            if (fdData && fdData.ok) P.lsSet(P.LS_KEYS.customFoods, fdData.foods);
            renderOperatorDashboard();
            P.showToast('Dish deleted from menu.', 'trash-2');
          }
        });
      }
    });
  });
})();