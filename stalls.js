/* ==========================================================================
   PUPili Foods — stalls.js
   Handles Stalls Explorer, Google Maps & Street View Integration,
   Pop-up Modal Stall Submission, and Persistence/Audit Logs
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

  let explorerState = {
    query: '',
    category: '',
    location: '',
    status: '',
    minPrice: '',
    maxPrice: '',
    sortField: 'name',
    sortDir: 'asc',
    page: 1,
    pageSize: 5
  };

  let searchDebounce = null;
  let stallPhotoMgr = null;

  /* ------------------------------------------------------------------
     1. GOOGLE MAPS INTERACTIVE CAMPUS DIRECTORY
     ------------------------------------------------------------------ */
  function initCampusMap(recordsList) {
    if (P && P.maps && typeof P.maps.init === 'function') {
      P.maps.init('leaflet-map', recordsList || P.state.records);
    }
  }

  function updateMapMarkers(filteredRecords) {
    if (P && P.maps && typeof P.maps.renderMarkers === 'function') {
      P.maps.renderMarkers('leaflet-map', filteredRecords);
    }
  }

  function statusActionLabel(from, to) {
    const map = {
      'PENDING>REVIEW': 'Submitted for review',
      'PENDING>ACTIVE': 'Approved',
      'REVIEW>ACTIVE': 'Approved',
      'REVIEW>PENDING': 'Returned to pending',
      'ACTIVE>SUSPENDED': 'Suspended',
      'SUSPENDED>ACTIVE': 'Reinstated'
    };
    return map[`${from}>${to}`] || `${from} to ${to}`;
  }

  /* ------------------------------------------------------------------
     2. RENDER STALLS EXPLORER (Immediate display on page load)
     ------------------------------------------------------------------ */
  function renderRecordRow(record) {
    const row = document.createElement('article');
    row.className = 'record-row uniform-listing-card';

    const role = P.state.preferences.role;
    const userId = P.state.preferences.userId;
    const canEdit = P.canEditRecord(role, userId, record);
    const canStatus = P.canChangeStatus(role, record);
    const canArch = P.canArchive(role);
    const canDel = P.canDelete(role);
    const nextStatuses = P.transitions[record.status] || [];
    const fav = P.isFavStall(record.id);
    const ratingInfo = P.getStallRatingSummary(record.id);
    const imgs = P.getStallImages(record);
    const canEditPics = P.canManagePictures('stall', record.id);

    let actionsHTML = `<button type="button" class="btn btn-primary btn-small" data-open-stall="${record.id}"><i data-lucide="store"></i> View Stall</button>`;
    if (canEdit) {
      actionsHTML += `<button type="button" class="btn btn-secondary btn-small" data-action="edit" data-id="${record.id}"><i data-lucide="pencil"></i> Edit</button>`;
    }
    if (canEditPics) {
      actionsHTML += `<button type="button" class="btn btn-secondary btn-small" data-action="photos" data-id="${record.id}"><i data-lucide="images"></i> Photos (${imgs.length}/10)</button>`;
    }
    if (canStatus && nextStatuses.length) {
      actionsHTML += `
        <select data-status-select="${record.id}" aria-label="Next status for ${esc(record.name)}">
          ${nextStatuses.map(s => `<option value="${s}">${s}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-primary btn-small" data-action="status" data-id="${record.id}">Update</button>`;
    } else if (!canStatus && (role === 'ADMIN' || role === 'STAFF')) {
      actionsHTML += `<span class="forbidden-msg">${record.status === 'ARCHIVED' ? 'Archived (terminal)' : 'View-only status'}</span>`;
    }
    if (canArch && record.status !== 'ARCHIVED' && (record.status === 'ACTIVE' || record.status === 'SUSPENDED')) {
      actionsHTML += `<button type="button" class="btn btn-secondary btn-small" data-action="archive" data-id="${record.id}">Archive</button>`;
    }
    if (canDel) {
      actionsHTML += `<button type="button" class="btn btn-danger btn-small" data-action="delete" data-id="${record.id}"><i data-lucide="trash-2"></i> Delete</button>`;
    }

    const historyHTML = (record.history || []).map(h =>
      `<li>${esc(new Date(h.timestamp).toLocaleString())} &mdash; ${h.from ? esc(h.from) + ' &rarr; ' : ''}${esc(h.to)} (${esc(h.action)})</li>`
    ).join('');

    const imgUrl = imgs[0] || P.PLACEHOLDER_IMG(`stall-${record.id}-${record.name}`);
    const commImg1 = imgs[1] || imgs[0] || P.PLACEHOLDER_IMG(`stall-${record.id}-comm-1`, 400, 260);
    const commImg2 = imgs[2] || imgs[0] || P.PLACEHOLDER_IMG(`stall-${record.id}-comm-2`, 400, 260);
    const descText = String(record.description || record.landmarkDirections || 'Campus food stall serving PUPians.').trim();
    const hasLongDesc = descText.length > 95;

    row.innerHTML = `
      <div class="record-media" data-open-stall="${record.id}" style="cursor:pointer;">
        <div class="media-3d-stage">
          <div class="media-3d-stack">
            <div class="photo-layer photo-main">
              <img src="${esc(imgUrl)}" alt="${esc(record.name)}" loading="lazy" />
            </div>
            <div class="photo-layer photo-sub sub-1">
              <img src="${esc(commImg1)}" alt="${esc(record.name)} community photo 1" loading="lazy" />
              <span class="photo-sub-tag">${imgs.length > 1 ? `Photo 2/${imgs.length}` : 'Community'}</span>
            </div>
            <div class="photo-layer photo-sub sub-2">
              <img src="${esc(commImg2)}" alt="${esc(record.name)} community photo 2" loading="lazy" />
              <span class="photo-sub-tag">Stall</span>
            </div>
          </div>

          <div class="media-3d-preview">
            <span class="preview-kicker">${esc(record.category)} &middot; ${esc(record.status)}</span>
            <div class="preview-title">${esc(record.name)}</div>
            <div class="preview-meta line-clamp-3">${esc(record.location)} &middot; ${esc(record.openTime)}–${esc(record.closeTime)}<br>${esc(record.landmarkDirections || descText)}</div>
            <div class="preview-Footer">
              <span>Avg ₱${Number(record.avgPrice)}</span>
              <span>★ ${ratingInfo.avg.toFixed(1)}</span>
            </div>
          </div>
        </div>

        <span class="status-badge status-${esc(record.status)}">${esc(record.status)}</span>
        <span class="hint-3d-pill">${imgs.length ? `${imgs.length} Photo${imgs.length > 1 ? 's' : ''}` : '3D Preview'}</span>
        <button type="button" class="heart-btn ${fav ? 'active' : ''}" data-fav-id="${record.id}" aria-label="Favorite ${esc(record.name)}">
          <i data-lucide="heart"></i>
        </button>
      </div>
      <div class="record-body">
        <div class="record-row-top">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <span class="verify-badge ${record.status === 'ACTIVE' ? 'verified' : 'community'}">
                <i data-lucide="tag" style="width:11px;height:11px;"></i> ${esc(record.category)}
              </span>
              ${record.isHiddenGem ? `<span class="verify-badge review"><i data-lucide="sparkles" style="width:11px;height:11px;"></i> Hidden Spot</span>` : ''}
            </div>
            <h3 class="card-title-clamp" data-open-stall="${record.id}" style="margin-top:4px;cursor:pointer;" title="${esc(record.name)}">${esc(record.name)}</h3>
          </div>
          <span class="price-tag" style="font-size:1.05rem;flex-shrink:0;">₱${Number(record.avgPrice)}</span>
        </div>

        <div class="record-meta-list">
          <div class="record-meta"><i data-lucide="map-pin"></i> <span>${esc(record.location)}</span></div>
          <div class="record-meta"><i data-lucide="clock"></i> <span>${esc(record.openTime)} – ${esc(record.closeTime)} &middot; Walk: ~${Number(record.walkingMins || 3)} mins</span></div>
        </div>

        <div class="card-desc-wrap">
          <p class="record-desc card-desc-clamp">${esc(descText)}</p>
          ${hasLongDesc ? `<button type="button" class="card-see-more-btn" data-open-stall="${record.id}">See More</button>` : ''}
        </div>

        ${record.status === 'SUSPENDED' && record.reasonForSuspension
          ? `<div class="suspension-note"><strong>Suspension reason:</strong> ${esc(record.reasonForSuspension)}</div>`
          : ''}

        <div class="record-actions">${actionsHTML}</div>
        ${(role === 'ADMIN' || role === 'STAFF') ? `
          <details class="history-log">
            <summary>Status history (${(record.history || []).length})</summary>
            <ul>${historyHTML}</ul>
          </details>
        ` : ''}
      </div>
    `;
    return row;
  }

  function renderExplorer() {
    const filterObj = {
      category: explorerState.category,
      location: explorerState.location,
      status: explorerState.status,
      minPrice: explorerState.minPrice,
      maxPrice: explorerState.maxPrice
    };

    const result = P.computePipeline(P.state.records, {
      query: explorerState.query,
      filters: filterObj,
      sort: { field: explorerState.sortField, dir: explorerState.sortDir },
      page: explorerState.page,
      pageSize: explorerState.pageSize
    });

    explorerState.page = result.clampedPage;

    const finalFiltered = P.applyFilters(
      P.state.records.filter(r => P.matchesQuery(r, explorerState.query)),
      filterObj
    );

    const summaryEl = document.getElementById('result-summary');
    if (summaryEl) {
      const total = result.total;
      const start = total === 0 ? 0 : (result.clampedPage - 1) * explorerState.pageSize + 1;
      const end = Math.min(total, result.clampedPage * explorerState.pageSize);
      summaryEl.textContent = `Showing ${start}–${end} of ${total} stalls` +
        (explorerState.maxPrice !== '' ? ` (within ₱${explorerState.maxPrice} budget)` : '');
    }

    const listEl = document.getElementById('record-list');
    const emptyEl = document.getElementById('empty-state');
    if (listEl) {
      listEl.innerHTML = '';
      if (result.pageItems.length === 0) {
        if (emptyEl) {
          emptyEl.hidden = false;
        } else {
          listEl.innerHTML = '<p class="subhead" style="padding:16px;">No stalls match your current filters.</p>';
        }
      } else {
        if (emptyEl) emptyEl.hidden = true;
        result.pageItems.forEach(rec => listEl.appendChild(renderRecordRow(rec)));
      }
    }

    // Pagination buttons
    const pagEl = document.getElementById('pagination');
    if (pagEl) {
      pagEl.innerHTML = '';
      if (result.totalPages > 1) {
        const prev = document.createElement('button');
        prev.type = 'button';
        prev.innerHTML = '<i data-lucide="chevron-left" style="width:15px;height:15px;"></i> Prev';
        prev.disabled = explorerState.page <= 1;
        prev.addEventListener('click', () => { explorerState.page--; renderExplorer(); });
        pagEl.appendChild(prev);

        for (let i = 1; i <= result.totalPages; i++) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = String(i);
          if (i === result.clampedPage) b.setAttribute('aria-current', 'true');
          b.addEventListener('click', () => { explorerState.page = i; renderExplorer(); });
          pagEl.appendChild(b);
        }

        const next = document.createElement('button');
        next.type = 'button';
        next.innerHTML = 'Next <i data-lucide="chevron-right" style="width:15px;height:15px;"></i>';
        next.disabled = explorerState.page >= result.totalPages;
        next.addEventListener('click', () => { explorerState.page++; renderExplorer(); });
        pagEl.appendChild(next);
      }
    }

    // Update map markers with filtered dataset
    updateMapMarkers(finalFiltered);

    P.refreshIcons();
  }

  function renderAll() {
    renderExplorer();
  }

  /* ------------------------------------------------------------------
     3. UNIT 4 Pop-up Modal Form Wiring
     ------------------------------------------------------------------ */
  function clearFormErrors() {
    document.querySelectorAll('#stall-form .field').forEach(f => f.classList.remove('has-error'));
    document.querySelectorAll('#stall-form .field-error').forEach(e => { e.textContent = ''; });
    const summary = document.getElementById('error-summary');
    if (summary) summary.hidden = true;
  }

  function showErrors(errors) {
    clearFormErrors();
    const keys = Object.keys(errors);
    const summary = document.getElementById('error-summary');
    const list = document.getElementById('error-summary-list');
    if (!summary || !list) return;
    list.innerHTML = '';
    keys.forEach(field => {
      const errEl = document.querySelector(`[data-error-for="${field}"]`) || document.getElementById(`err-${field}`);
      if (errEl) {
        errEl.textContent = errors[field];
        const fieldWrap = errEl.closest('.field');
        if (fieldWrap) fieldWrap.classList.add('has-error');
      }
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `#${field}`;
      a.textContent = errors[field];
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.getElementById(field);
        if (target) target.focus();
      });
      li.appendChild(a);
      list.appendChild(li);
    });
    summary.hidden = false;
    summary.focus();
  }

  function openStallModal() {
    const modal = document.getElementById('stall-form-modal');
    if (modal) {
      modal.hidden = false;
      P.refreshIcons();
    }
  }

  function closeStallModal() {
    const modal = document.getElementById('stall-form-modal');
    if (modal) modal.hidden = true;
  }

  function canCurrentUserUploadStallPhotos(record) {
    const role = P.state.preferences.role;
    const userId = P.state.preferences.userId;
    if (role === 'ADMIN') return true;
    if (role === 'STAFF' && P.state.preferences.staffType === 'STALL_OPERATOR') {
      if (!record) return true;
      return record.ownerId === userId || Number(P.state.preferences.assignedStallId) === Number(record.id);
    }
    return false;
  }

  function resetForm() {
    const form = document.getElementById('stall-form');
    if (form) form.reset();
    const editId = document.getElementById('editing-id');
    if (editId) editId.value = '';
    const title = document.getElementById('form-heading') || document.getElementById('form-modal-title');
    if (title) title.textContent = 'Add / Submit a Food Stall';
    const submitBtn = document.getElementById('submit-btn');
    if (submitBtn) submitBtn.innerHTML = `<i data-lucide="check"></i> Save Stall`;
    const reasonField = document.getElementById('field-reasonForSuspension') || document.getElementById('field-reason');
    if (reasonField) reasonField.classList.remove('active');
    const photoField = document.getElementById('field-stall-photos');
    if (photoField) photoField.hidden = !canCurrentUserUploadStallPhotos(null);
    if (stallPhotoMgr) stallPhotoMgr.setImages([]);
    clearFormErrors();
  }

  function fillFormForEdit(record) {
    clearFormErrors();
    document.getElementById('editing-id').value = record.id;
    document.getElementById('name').value = record.name;
    document.getElementById('category').value = record.category;
    document.getElementById('location').value = record.location;
    document.getElementById('avgPrice').value = record.avgPrice;
    document.getElementById('contactNumber').value = record.contactNumber;
    document.getElementById('openTime').value = record.openTime;
    document.getElementById('closeTime').value = record.closeTime;
    document.getElementById('landmarkDirections').value = record.landmarkDirections || '';
    document.getElementById('status').value = record.status;
    document.getElementById('description').value = record.description;
    document.getElementById('reasonForSuspension').value = record.reasonForSuspension || '';
    document.getElementById('acceptedTerms').checked = true;

    const reasonField = document.getElementById('field-reasonForSuspension') || document.getElementById('field-reason');
    if (reasonField) {
      if (record.status === 'SUSPENDED') reasonField.classList.add('active');
      else reasonField.classList.remove('active');
    }

    const photoField = document.getElementById('field-stall-photos');
    if (photoField) photoField.hidden = !canCurrentUserUploadStallPhotos(record);
    if (stallPhotoMgr) stallPhotoMgr.setImages(P.getStallImages(record));

    const title = document.getElementById('form-heading') || document.getElementById('form-modal-title');
    if (title) title.textContent = `Edit Stall: ${record.name}`;
    const submitBtn = document.getElementById('submit-btn');
    if (submitBtn) submitBtn.innerHTML = `<i data-lucide="check"></i> Save Changes`;
    openStallModal();
  }

  function syncCategoryChips(activeCategory) {
    document.querySelectorAll('#stall-category-chips [data-cat-chip]').forEach(chip => {
      chip.classList.toggle('active', (chip.dataset.catChip || '') === (activeCategory || ''));
    });
  }

  /* ------------------------------------------------------------------
     4. INITIALIZATION
     ------------------------------------------------------------------ */
  function initStallsPage() {
    P.initShell();

    // Initialize 10-photo uploader inside Add/Edit Stall modal
    const photoMount = document.getElementById('field-stall-photos') || document.getElementById('stall-photo-manager-mount');
    if (photoMount && typeof P.createPhotoManager === 'function') {
      stallPhotoMgr = P.createPhotoManager(photoMount, { max: 10, label: 'Stall Pictures' });
      photoMount.hidden = !canCurrentUserUploadStallPhotos(null);
    }

    // Parse URL query params (from Dashboard / Categories / Account links)
    const params = new URLSearchParams(window.location.search);
    if (params.get('category')) {
      explorerState.category = params.get('category');
      const catSel = document.getElementById('filter-category');
      if (catSel) catSel.value = explorerState.category;
      syncCategoryChips(explorerState.category);
    }
    if (params.get('location')) {
      explorerState.location = params.get('location');
      const locSel = document.getElementById('filter-location');
      if (locSel) locSel.value = explorerState.location;
    }
    if (params.get('minPrice')) {
      explorerState.minPrice = params.get('minPrice');
      const minInp = document.getElementById('filter-min-price');
      if (minInp) minInp.value = explorerState.minPrice;
    }
    if (params.get('maxPrice')) {
      explorerState.maxPrice = params.get('maxPrice');
      const maxInp = document.getElementById('filter-max-price');
      if (maxInp) maxInp.value = explorerState.maxPrice;
    }
    if (params.get('q')) {
      explorerState.query = params.get('q');
      const qInp = document.getElementById('search-input');
      if (qInp) qInp.value = explorerState.query;
    }
    if (params.get('openForm') === '1') {
      setTimeout(() => { resetForm(); openStallModal(); }, 100);
    }

    // Initialize Google Campus Map & Render Stalls Explorer immediately
    initCampusMap(P.state.records);
    renderAll();

    // Update map markers if user switches Light <-> Dark theme
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => {
        setTimeout(() => renderExplorer(), 60);
      });
    }

    // Modal open/close wiring
    const openBtn = document.getElementById('btn-open-stall-modal');
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        resetForm();
        openStallModal();
      });
    }
    const closeBtn = document.getElementById('btn-close-stall-modal');
    if (closeBtn) closeBtn.addEventListener('click', closeStallModal);
    const cancelBtn = document.getElementById('cancel-edit-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        resetForm();
        closeStallModal();
      });
    }
    const modalOverlay = document.getElementById('stall-form-modal');
    if (modalOverlay) {
      modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeStallModal();
      });
    }

    const statusSelect = document.getElementById('status');
    if (statusSelect) {
      statusSelect.addEventListener('change', (e) => {
        const reasonField = document.getElementById('field-reasonForSuspension') || document.getElementById('field-reason');
        if (reasonField) {
          if (e.target.value === 'SUSPENDED') reasonField.classList.add('active');
          else reasonField.classList.remove('active');
        }
      });
    }

    const stallForm = document.getElementById('stall-form');
    if (stallForm && !stallForm.dataset.wired) {
      stallForm.dataset.wired = '1';
      stallForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const editingId = document.getElementById('editing-id').value;
        const photoField = document.getElementById('field-stall-photos');
        const submitBtn = document.getElementById('submit-btn');

        const data = {
          name: document.getElementById('name').value,
          category: document.getElementById('category').value,
          location: document.getElementById('location').value,
          avgPrice: document.getElementById('avgPrice').value,
          contactNumber: document.getElementById('contactNumber').value,
          openTime: document.getElementById('openTime').value,
          closeTime: document.getElementById('closeTime').value,
          landmarkDirections: document.getElementById('landmarkDirections').value,
          status: document.getElementById('status').value,
          description: document.getElementById('description').value,
          reasonForSuspension: document.getElementById('reasonForSuspension').value,
          acceptedTerms: document.getElementById('acceptedTerms').checked,
          images: (stallPhotoMgr && photoField && !photoField.hidden) ? stallPhotoMgr.getImages() : undefined
        };

        P.setButtonLoading(submitBtn, true, editingId ? 'Updating...' : 'Saving...');
        try {
          const res = editingId ? P.updateStall(Number(editingId), data) : P.createStall(data);
          if (!res.ok) {
            if (res.errors) showErrors(res.errors);
            else P.showToast(res.reason || 'Action not permitted', 'alert-circle');
            return;
          }

          const banner = document.getElementById('success-banner');
          if (banner) {
            banner.textContent = `"${res.record.name}" was ${editingId ? 'updated' : 'created'} successfully.`;
            banner.classList.add('visible');
          }
          resetForm();
          closeStallModal();
          renderAll();
          P.showToast(`"${res.record.name}" saved!`, 'check-circle');
        } finally {
          P.setButtonLoading(submitBtn, false);
        }
      });
    }

    // Record List Action Clicks (Favorites, Edit, Status, Archive, Delete)
    const recordList = document.getElementById('record-list');
    if (recordList && !recordList.dataset.wired) {
      recordList.dataset.wired = '1';
      recordList.addEventListener('click', (e) => {
        const favBtn = e.target.closest('button[data-fav-id]');
        if (favBtn) {
          e.stopPropagation();
          const active = P.toggleFavStall(favBtn.dataset.favId);
          favBtn.classList.toggle('active', active);
          return;
        }

        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const record = P.state.records.find(r => r.id === id);
        if (!record) return;

        if (btn.dataset.action === 'edit') {
          fillFormForEdit(record);
        } else if (btn.dataset.action === 'photos') {
          P.openPictureEditorModal({ type: 'stall', id, onSaved: renderAll });
        } else if (btn.dataset.action === 'status') {
          const select = document.querySelector(`select[data-status-select="${id}"]`);
          const to = select ? select.value : 'ACTIVE';
          P.setButtonLoading(btn, true, 'Updating...');
          try {
            const res = P.changeStallStatus(id, to, { actionLabel: statusActionLabel(record.status, to) });
            if (!res.ok) P.showToast('Rejected: ' + res.reason, 'alert-circle');
            else { P.showToast(`Status changed to ${to}`, 'check-circle'); renderAll(); }
          } finally {
            P.setButtonLoading(btn, false);
          }
        } else if (btn.dataset.action === 'archive') {
          P.confirmDelete({
            title: 'Archive Food Stall',
            itemName: record.name,
            message: `Are you sure you want to archive "${record.name}"? Archived stalls are moved to terminal archive status.`,
            confirmLabel: 'Confirm Archive',
            loadingLabel: 'Archiving...',
            onConfirm: () => {
              const res = P.changeStallStatus(id, 'ARCHIVED', { actionLabel: 'Archived' });
              if (!res.ok) throw new Error(res.reason || 'Archive rejected');
              P.showToast(`"${record.name}" archived`, 'archive');
              renderAll();
            }
          });
        } else if (btn.dataset.action === 'delete') {
          P.confirmDelete({
            title: 'Delete Food Stall',
            itemName: record.name,
            message: `Are you sure you want to permanently delete "${record.name}" and its directory listing? This action cannot be undone.`,
            confirmLabel: 'Confirm Delete',
            loadingLabel: 'Deleting...',
            onConfirm: () => {
              const res = P.deleteStall(id);
              if (!res || !res.ok) {
                throw new Error((res && res.reason) || 'Action not permitted.');
              }
              P.showToast(`"${record.name}" deleted`, 'trash-2');
              renderAll();
            }
          });
        }
      });
    }

    // Quick Category Chips
    const chipContainer = document.getElementById('stall-category-chips');
    if (chipContainer) {
      chipContainer.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-cat-chip]');
        if (!chip) return;
        const val = chip.dataset.catChip || '';
        explorerState.category = val;
        explorerState.page = 1;
        const catSel = document.getElementById('filter-category');
        if (catSel) catSel.value = val;
        syncCategoryChips(val);
        renderExplorer();
      });
    }

    // Explorer Filter & Sort Inputs
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchDebounce);
        const val = e.target.value;
        searchDebounce = setTimeout(() => {
          explorerState.query = val;
          explorerState.page = 1;
          renderExplorer();
        }, 200);
      });
    }

    [
      ['filter-category', 'category'],
      ['filter-location', 'location'],
      ['filter-status', 'status'],
      ['sort-field', 'sortField'],
      ['sort-dir', 'sortDir']
    ].forEach(([elId, key]) => {
      const el = document.getElementById(elId);
      if (el) {
        el.addEventListener('change', (e) => {
          explorerState[key] = e.target.value;
          explorerState.page = 1;
          if (key === 'category') syncCategoryChips(e.target.value);
          renderExplorer();
        });
      }
    });

    const pageSizeSelect = document.getElementById('page-size');
    if (pageSizeSelect) {
      pageSizeSelect.addEventListener('change', (e) => {
        explorerState.pageSize = Math.max(1, Number(e.target.value) || 5);
        explorerState.page = 1;
        renderExplorer();
      });
    }

    const minPriceInput = document.getElementById('filter-min-price');
    if (minPriceInput) {
      minPriceInput.addEventListener('input', (e) => {
        explorerState.minPrice = e.target.value;
        explorerState.page = 1;
        renderExplorer();
      });
    }

    const maxPriceInput = document.getElementById('filter-max-price');
    if (maxPriceInput) {
      maxPriceInput.addEventListener('input', (e) => {
        explorerState.maxPrice = e.target.value;
        explorerState.page = 1;
        renderExplorer();
      });
    }

    const resetFiltersBtn = document.getElementById('btn-reset-explorer') || document.getElementById('btn-reset-filters');
    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener('click', () => {
        explorerState = {
          query: '',
          category: '',
          location: '',
          status: '',
          minPrice: '',
          maxPrice: '',
          sortField: 'name',
          sortDir: 'asc',
          page: 1,
          pageSize: Number(document.getElementById('page-size')?.value) || 5
        };
        if (document.getElementById('search-input')) document.getElementById('search-input').value = '';
        if (document.getElementById('filter-category')) document.getElementById('filter-category').value = '';
        if (document.getElementById('filter-location')) document.getElementById('filter-location').value = '';
        if (document.getElementById('filter-status')) document.getElementById('filter-status').value = '';
        if (document.getElementById('filter-min-price')) document.getElementById('filter-min-price').value = '';
        if (document.getElementById('filter-max-price')) document.getElementById('filter-max-price').value = '';
        if (document.getElementById('sort-field')) document.getElementById('sort-field').value = 'name';
        if (document.getElementById('sort-dir')) document.getElementById('sort-dir').value = 'asc';
        syncCategoryChips('');
        renderExplorer();
        P.showToast('Filters reset', 'rotate-ccw');
      });
    }

    window.addEventListener('pupili:rolechange', renderAll);
    window.addEventListener('pupili:feedbacks-updated', renderAll);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStallsPage);
  } else {
    initStallsPage();
  }
})();