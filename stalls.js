/* ==========================================================================
   PUPili Foods — stalls.js (Complete Master File)
   Connects stalls.html to core.js (Units 4–10) + Leaflet Map Integration
   ========================================================================== */
(function () {
  'use strict';

  let P = null;
  let searchDebounce;
  let leafletMap = null;
  let leafletMarkers = [];
  let stallPhotoMgr = null;

  const explorerState = {
    query: '',
    filters: { category: '', location: '', status: '', minPrice: '', maxPrice: '', hiddenGemOnly: false, openNowOnly: false },
    sort: { field: 'name', dir: 'asc' },
    page: 1,
    pageSize: 5
  };

  function esc(str) {
    if (P && typeof P.escapeHTML === 'function') return P.escapeHTML(str);
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function statusActionLabel(from, to) {
    const map = {
      'PENDING>REVIEW': 'Submitted for review',
      'REVIEW>ACTIVE': 'Approved',
      'REVIEW>PENDING': 'Returned for correction',
      'ACTIVE>SUSPENDED': 'Suspended',
      'ACTIVE>ARCHIVED': 'Closed',
      'SUSPENDED>ACTIVE': 'Reinstated',
      'SUSPENDED>ARCHIVED': 'Closed permanently'
    };
    return map[from + '>' + to] || 'Status changed';
  }

  /* ------------------------------------------------------------------
     1. LEAFLET MAP INITIALIZATION & MARKER SYNC
     ------------------------------------------------------------------ */
  function initLeafletMap() {
    const mapContainer = document.getElementById('leaflet-map');
    if (!mapContainer || !window.L) return;

    if (window.PUPILI && window.PUPILI.maps) {
  window.PUPILI.maps.init('campus-map', window.PUPILI.state.records);
    }
    }
  

  function updateMapMarkers(filteredRecords) {
    if (!leafletMap || !window.L) return;

    leafletMarkers.forEach(m => leafletMap.removeLayer(m));
    leafletMarkers = [];

    filteredRecords.forEach(r => {
      const lat = Number(r.lat) || 14.5995;
      const lng = Number(r.lng) || 121.0075;
      const ratingInfo = P.getStallRatingSummary(r.id);

      const marker = L.marker([lat, lng]).addTo(leafletMap);
      marker.bindPopup(`
        <div style="font-family:Inter,sans-serif;font-size:13px;line-height:1.4;max-width:200px;">
          <strong style="color:#7c1f2d;font-size:14px;">${esc(r.name)}</strong><br>
          <span style="color:#6f6b74;">${esc(r.location)}</span><br>
          <strong>₱${Number(r.avgPrice)}</strong> · ★ ${ratingInfo.avg.toFixed(1)}<br>
          <span style="font-size:11px;color:#3d6ea8;">${esc(r.landmarkDirections || r.description.slice(0, 50))}</span>
        </div>
      `);
      leafletMarkers.push(marker);
    });

    if (filteredRecords.length > 0 && leafletMarkers.length > 0) {
      const group = L.featureGroup(leafletMarkers);
      leafletMap.fitBounds(group.getBounds().pad(0.1));
    }
  }

  /* ------------------------------------------------------------------
     2. RENDER STALLS EXPLORER (Immediate display on page load)
     ------------------------------------------------------------------ */
  function renderRecordRow(record) {
    const row = document.createElement('article');
    row.className = 'record-row';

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

    let actionsHTML = '';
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
    } else if (!canStatus) {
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
            <div class="preview-meta">${esc(record.location)} &middot; ${esc(record.openTime)}–${esc(record.closeTime)}<br>${esc(record.landmarkDirections || record.description)}</div>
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
          <div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <span class="verify-badge ${record.status === 'ACTIVE' ? 'verified' : 'community'}">
                <i data-lucide="tag" style="width:11px;height:11px;"></i> ${esc(record.category)}
              </span>
              ${record.isHiddenGem ? `<span class="verify-badge review"><i data-lucide="sparkles" style="width:11px;height:11px;"></i> Hidden Spot</span>` : ''}
            </div>
            <h3 style="margin-top:4px;">${esc(record.name)}</h3>
          </div>
          <span class="price-tag" style="font-size:1.05rem;">₱${Number(record.avgPrice)}</span>
        </div>

        <div class="record-meta-list">
          <div class="record-meta"><i data-lucide="map-pin"></i> <span>${esc(record.location)}</span></div>
          ${record.landmarkDirections ? `<div class="record-meta"><i data-lucide="compass"></i> <span><strong>Freshman Guide:</strong> ${esc(record.landmarkDirections)}</span></div>` : ''}
          <div class="record-meta"><i data-lucide="clock"></i> <span>${esc(record.openTime)} – ${esc(record.closeTime)} &middot; Walk: ~${Number(record.walkingMins || 3)} mins from gate</span></div>
        </div>

        <p class="record-desc">${esc(record.description)}</p>
        ${record.status === 'SUSPENDED' && record.reasonForSuspension
          ? `<div class="suspension-note"><strong>Suspension reason:</strong> ${esc(record.reasonForSuspension)}</div>`
          : ''}

        <div class="record-actions">${actionsHTML}</div>
        <details class="history-log">
          <summary>Status history (${(record.history || []).length})</summary>
          <ul>${historyHTML}</ul>
        </details>
      </div>
    `;
    return row;
  }

  function renderExplorer() {
    const result = P.computePipeline(P.state.records, explorerState);
    explorerState.page = result.clampedPage;

    document.querySelectorAll('#stall-category-chips [data-cat-chip]').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.catChip === explorerState.filters.category);
    });

    const summary = document.getElementById('result-summary');
    if (summary) {
      if (result.total === 0) {
        summary.textContent = 'Showing 0 of 0 matching records.';
      } else {
        const start = (explorerState.page - 1) * explorerState.pageSize + 1;
        const end = Math.min(start + explorerState.pageSize - 1, result.total);
        summary.textContent = `Showing ${start}–${end} of ${result.total} matching records (Page ${explorerState.page} of ${result.totalPages}).`;
      }
    }

    const list = document.getElementById('record-list');
    if (list) {
      list.innerHTML = '';
      if (result.pageItems.length === 0) {
        list.innerHTML = `<p class="empty-state" style="grid-column:1/-1;">No stalls match your current filters.<br><span>Try clearing your search or resetting the filters above.</span></p>`;
      } else {
        result.pageItems.forEach(r => list.appendChild(renderRecordRow(r)));
      }
    }

    const pager = document.getElementById('pagination');
    if (pager) {
      pager.innerHTML = '';

      const prev = document.createElement('button');
      prev.type = 'button';
      prev.innerHTML = `<i data-lucide="chevron-left" style="width:15px;height:15px;"></i> Prev`;
      prev.disabled = explorerState.page <= 1;
      prev.addEventListener('click', () => {
        explorerState.page -= 1;
        renderExplorer();
      });
      pager.appendChild(prev);

      for (let p = 1; p <= result.totalPages; p++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = String(p);
        if (p === explorerState.page) b.setAttribute('aria-current', 'true');
        b.addEventListener('click', () => {
          explorerState.page = p;
          renderExplorer();
        });
        pager.appendChild(b);
      }

      const next = document.createElement('button');
      next.type = 'button';
      next.innerHTML = `Next <i data-lucide="chevron-right" style="width:15px;height:15px;"></i>`;
      next.disabled = explorerState.page >= result.totalPages;
      next.addEventListener('click', () => {
        explorerState.page += 1;
        renderExplorer();
      });
      pager.appendChild(next);
    }

    // Update map markers with filtered dataset
    const matchedFiltered = P.state.records.filter(r => P.matchesQuery(r, explorerState.query));
    const finalFiltered = P.applyFilters(matchedFiltered, explorerState.filters);
    updateMapMarkers(finalFiltered);

    P.refreshIcons();
  }

  function renderAll() {
    P.syncShellUI();
    renderExplorer();
  }

  /* ------------------------------------------------------------------
     3. UNIT 4 - Pop-up Modal Form Wiring
     ------------------------------------------------------------------ */
  function showErrors(errors) {
    document.querySelectorAll('[data-error-for]').forEach(el => { el.textContent = ''; });
    document.querySelectorAll('#stall-form .field').forEach(f => f.classList.remove('has-error'));

    const summary = document.getElementById('error-summary');
    const list = document.getElementById('error-summary-list');
    if (!summary || !list) return;
    list.innerHTML = '';

    const keys = Object.keys(errors);
    keys.forEach(field => {
      const msg = errors[field];
      const box = document.querySelector(`[data-error-for="${field}"]`);
      if (box) box.textContent = msg;
      const wrap = document.getElementById('field-' + field);
      if (wrap) wrap.classList.add('has-error');

      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = '#' + field;
      a.textContent = msg;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const input = document.getElementById(field);
        if (input) input.focus();
      });
      li.appendChild(a);
      list.appendChild(li);
    });

    summary.hidden = keys.length === 0;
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
    showErrors({});
  }

  function canCurrentUserUploadStallPhotos(record) {
    if (!P) return false;
    if (record) return P.canManagePictures('stall', record.id);
    const prefs = P.state.preferences || {};
    return prefs.role === 'ADMIN' || (prefs.role === 'STAFF' && prefs.staffType === 'STALL_OPERATOR');
  }

  function resetForm() {
    const form = document.getElementById('stall-form');
    if (form) form.reset();
    const heading = document.getElementById('form-heading');
    if (heading) heading.textContent = 'Add a Stall';
    const editingId = document.getElementById('editing-id');
    if (editingId) editingId.value = '';
    const submitBtn = document.getElementById('submit-btn');
    if (submitBtn) submitBtn.innerHTML = `<i data-lucide="check"></i> Save Stall`;
    const reasonField = document.getElementById('field-reasonForSuspension');
    if (reasonField) reasonField.classList.remove('active');
    const photoField = document.getElementById('field-stall-photos');
    if (photoField) photoField.hidden = !canCurrentUserUploadStallPhotos(null);
    if (stallPhotoMgr) stallPhotoMgr.setImages([]);
    showErrors({});
  }

  function fillFormForEdit(record) {
    const heading = document.getElementById('form-heading');
    if (heading) heading.textContent = `Edit Stall: ${record.name}`;
    const editingId = document.getElementById('editing-id');
    if (editingId) editingId.value = record.id;
    const nameEl = document.getElementById('name');
    if (nameEl) nameEl.value = record.name;
    const catEl = document.getElementById('category');
    if (catEl) catEl.value = record.category;
    const locEl = document.getElementById('location');
    if (locEl) locEl.value = record.location;
    const priceEl = document.getElementById('avgPrice');
    if (priceEl) priceEl.value = record.avgPrice;
    const phoneEl = document.getElementById('contactNumber');
    if (phoneEl) phoneEl.value = record.contactNumber;
    const openEl = document.getElementById('openTime');
    if (openEl) openEl.value = record.openTime;
    const closeEl = document.getElementById('closeTime');
    if (closeEl) closeEl.value = record.closeTime;
    const landmarkEl = document.getElementById('landmarkDirections');
    if (landmarkEl) landmarkEl.value = record.landmarkDirections || '';
    const statusEl = document.getElementById('status');
    if (statusEl) statusEl.value = record.status;
    const descEl = document.getElementById('description');
    if (descEl) descEl.value = record.description;
    const reasonEl = document.getElementById('reasonForSuspension');
    if (reasonEl) reasonEl.value = record.reasonForSuspension || '';
    const termsEl = document.getElementById('acceptedTerms');
    if (termsEl) termsEl.checked = true;

    const photoField = document.getElementById('field-stall-photos');
    if (photoField) photoField.hidden = !canCurrentUserUploadStallPhotos(record);
    if (stallPhotoMgr) stallPhotoMgr.setImages(P.getStallImages(record));

    const reasonField = document.getElementById('field-reasonForSuspension');
    if (reasonField) reasonField.classList.toggle('active', record.status === 'SUSPENDED');
    const submitBtn = document.getElementById('submit-btn');
    if (submitBtn) submitBtn.innerHTML = `<i data-lucide="check"></i> Save Changes`;
    openStallModal();
  }

  /* ------------------------------------------------------------------
     4. INITIALIZATION & EVENT WIRING
     ------------------------------------------------------------------ */
  function initializeStallsPage() {
    if (!window.PUPILI) return;
    P = window.PUPILI;
    P.initShell();
    initLeafletMap();

    const photoMount = document.getElementById('field-stall-photos');
    if (photoMount && typeof P.createPhotoManager === 'function') {
      stallPhotoMgr = P.createPhotoManager(photoMount, { max: 10, label: 'Stall Pictures' });
      photoMount.hidden = !canCurrentUserUploadStallPhotos(null);
    }

    // Check location query param (?location=...) or maxPrice (?maxPrice=...)
    const params = new URLSearchParams(window.location.search);
    const locParam = params.get('location');
    const maxPriceParam = params.get('maxPrice');
    const hiddenGemParam = params.get('hiddenGem');

    if (locParam) {
      const searchInput = document.getElementById('search-input');
      if (searchInput) searchInput.value = locParam;
      explorerState.query = locParam;
    }
    if (maxPriceParam) {
      const maxPriceInput = document.getElementById('filter-max-price');
      if (maxPriceInput) maxPriceInput.value = maxPriceParam;
      explorerState.filters.maxPrice = maxPriceParam;
    }
    if (hiddenGemParam) {
      explorerState.filters.hiddenGemOnly = true;
    }

    if (window.location.hash === '#add-stall') {
      setTimeout(() => { resetForm(); openStallModal(); }, 100);
    }

    // Suspension reason conditional toggle
    const statusSelect = document.getElementById('status');
    const reasonField = document.getElementById('field-reasonForSuspension');
    if (statusSelect && reasonField) {
      statusSelect.addEventListener('change', () => {
        reasonField.classList.toggle('active', statusSelect.value === 'SUSPENDED');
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

    // Stall Form Submission
    const stallForm = document.getElementById('stall-form');
    if (stallForm && !stallForm.dataset.wired) {
      stallForm.dataset.wired = '1';
      stallForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const editingId = document.getElementById('editing-id').value;
        const photoField = document.getElementById('field-stall-photos');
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
          const res = P.changeStallStatus(id, to, { actionLabel: statusActionLabel(record.status, to) });
          if (!res.ok) P.showToast('Rejected: ' + res.reason, 'alert-circle');
          else { P.showToast(`Status changed to ${to}`, 'check-circle'); renderAll(); }
        } else if (btn.dataset.action === 'archive') {
          const res = P.changeStallStatus(id, 'ARCHIVED', { actionLabel: 'Archived' });
          if (!res.ok) P.showToast('Rejected: ' + res.reason, 'alert-circle');
          else { P.showToast(`"${record.name}" archived`, 'archive'); renderAll(); }
        } else if (btn.dataset.action === 'delete') {
          const res = P.deleteStall(id);
          if (!res.ok) P.showToast('Rejected: ' + res.reason, 'alert-circle');
          else { P.showToast(`"${record.name}" deleted`, 'trash-2'); renderAll(); }
        }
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

    document.querySelectorAll('#stall-category-chips [data-cat-chip]').forEach(chip => {
      chip.addEventListener('click', () => {
        explorerState.filters.category = chip.dataset.catChip;
        const fCat = document.getElementById('filter-category');
        if (fCat) fCat.value = chip.dataset.catChip;
        explorerState.page = 1;
        renderExplorer();
      });
    });

    const bindEl = (id, evt, cb) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(evt, cb);
    };

    bindEl('filter-category', 'change', (e) => { explorerState.filters.category = e.target.value; explorerState.page = 1; renderExplorer(); });
    bindEl('filter-location', 'change', (e) => { explorerState.filters.location = e.target.value; explorerState.page = 1; renderExplorer(); });
    bindEl('filter-status', 'change', (e) => { explorerState.filters.status = e.target.value; explorerState.page = 1; renderExplorer(); });
    bindEl('filter-min-price', 'input', (e) => { explorerState.filters.minPrice = e.target.value; explorerState.page = 1; renderExplorer(); });
    bindEl('filter-max-price', 'input', (e) => { explorerState.filters.maxPrice = e.target.value; explorerState.page = 1; renderExplorer(); });
    bindEl('sort-field', 'change', (e) => { explorerState.sort.field = e.target.value; renderExplorer(); });
    bindEl('sort-dir', 'change', (e) => { explorerState.sort.dir = e.target.value; renderExplorer(); });
    bindEl('page-size', 'change', (e) => { explorerState.pageSize = Number(e.target.value); explorerState.page = 1; renderExplorer(); });

    const resetBtn = document.getElementById('btn-reset-explorer');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        explorerState.query = '';
        explorerState.filters = { category: '', location: '', status: '', minPrice: '', maxPrice: '', hiddenGemOnly: false, openNowOnly: false };
        explorerState.sort = { field: 'name', dir: 'asc' };
        explorerState.page = 1;
        explorerState.pageSize = 5;
        if (searchInput) searchInput.value = '';
        if (document.getElementById('filter-category')) document.getElementById('filter-category').value = '';
        if (document.getElementById('filter-location')) document.getElementById('filter-location').value = '';
        if (document.getElementById('filter-status')) document.getElementById('filter-status').value = '';
        if (document.getElementById('filter-min-price')) document.getElementById('filter-min-price').value = '';
        if (document.getElementById('filter-max-price')) document.getElementById('filter-max-price').value = '';
        if (document.getElementById('sort-field')) document.getElementById('sort-field').value = 'name';
        if (document.getElementById('sort-dir')) document.getElementById('sort-dir').value = 'asc';
        if (document.getElementById('page-size')) document.getElementById('page-size').value = '5';
        renderExplorer();
        P.showToast('Filters reset', 'rotate-ccw');
      });
    }

    window.addEventListener('pupili:rolechange', renderAll);
    window.addEventListener('pupili:feedbacks-updated', renderAll);

    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeStallsPage);
  } else {
    initializeStallsPage();
  }
})();