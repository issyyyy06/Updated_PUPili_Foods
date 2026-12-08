/* ==========================================================================
   PUPili Foods — dashboard.js
   Renders the Unit 9 Live Verifiable Dashboard, Category Cards, Popular Foods,
   Featured Stalls, and Announcements from window.PUPILI (core.js).
   ========================================================================== */
(function () {
  'use strict';

  function renderLiveDashboardMetrics() {
    const P = window.PUPILI;
    if (!P) return;
    const m = P.getMetrics(P.state.records);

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

    const catBars = document.getElementById('bars-by-category');
    if (catBars) {
      catBars.innerHTML = m.categoryDistribution.map(item => `
        <div class="bar-row">
          <span class="bar-label">${P.escapeHTML(item.label)} <em>(${item.count})</em></span>
          <div class="bar-track" aria-hidden="true">
            <span class="bar-fill" style="width: ${item.pct}%"></span>
          </div>
          <strong class="bar-pct">${item.pct}%</strong>
        </div>
      `).join('');
    }

    const locBars = document.getElementById('bars-by-location');
    if (locBars) {
      locBars.innerHTML = m.locationDistribution.map(item => `
        <div class="bar-row">
          <span class="bar-label">${P.escapeHTML(item.label)} <em>(${item.count})</em></span>
          <div class="bar-track" aria-hidden="true">
            <span class="bar-fill bar-fill-alt" style="width: ${item.pct}%"></span>
          </div>
          <strong class="bar-pct">${item.pct}%</strong>
        </div>
      `).join('');
    }

    const verBody = document.getElementById('dashboard-verification-tbody');
    if (verBody) {
      const check = P.runUnit9DashboardVerificationTests();
      verBody.innerHTML = check.rows.map(r => `
        <tr>
          <td><strong>${P.escapeHTML(r.metric)}</strong></td>
          <td><code>${P.escapeHTML(r.formula)}</code></td>
          <td>${P.escapeHTML(r.manual)}</td>
          <td><strong>${P.escapeHTML(r.computed)}</strong></td>
          <td><span class="status-tag ${r.pass ? 'approved' : 'rejected'}">${r.pass ? 'MATCH (PASS)' : 'MISMATCH'}</span></td>
        </tr>
      `).join('');
    }
  }

  function renderHomeContent() {
    const P = window.PUPILI;
    if (!P) return;
    const allFoods = typeof P.getFoods === 'function' ? P.getFoods() : P.FOODS;

    const recBanner = document.getElementById('recovery-banner');
    if (recBanner) {
      if (P.state.recoveryNotice) {
        recBanner.textContent = P.state.recoveryNotice;
        recBanner.hidden = false;
      } else {
        recBanner.hidden = true;
      }
    }

    renderLiveDashboardMetrics();

    // Categories with live stall count badge
    const catEl = document.getElementById('category-cards');
    if (catEl) {
      catEl.innerHTML = P.CATEGORIES.map(cat => {
        const zoneCount = P.state.records.filter(r => r.location === cat.locationParam).length;
        return `
          <article class="card category-card">
            <span class="category-icon"><i data-lucide="${cat.icon}"></i></span>
            <h3>${P.escapeHTML(cat.name)} <span class="badge-soft">${zoneCount}</span></h3>
            <p>${P.escapeHTML(cat.desc)}</p>
            <a href="stalls.html?location=${encodeURIComponent(cat.locationParam)}" class="btn btn-secondary">
              View Stalls <i data-lucide="arrow-right"></i>
            </a>
          </article>
        `;
      }).join('');
    }

    // Popular Foods
    const popEl = document.getElementById('popular-foods');
    if (popEl) {
      popEl.innerHTML = allFoods.filter(f => f.popular).slice(0, 8).map(P.foodCardHTML).join('');
      popEl.querySelectorAll('[data-fav-food]').forEach(btn => {
        btn.addEventListener('click', () => {
          const active = P.toggleFavFood(btn.dataset.favFood);
          btn.classList.toggle('active', active);
        });
      });
    }

    // Featured Stalls
    const stEl = document.getElementById('featured-stalls');
    if (stEl) {
      const sortedStalls = [...P.state.records].sort((a, b) => (a.status === 'ACTIVE' ? -1 : 1) - (b.status === 'ACTIVE' ? -1 : 1));
      stEl.innerHTML = sortedStalls.slice(0, 4).map(P.stallCardSimpleHTML).join('');
      stEl.querySelectorAll('[data-fav-stall]').forEach(btn => {
        btn.addEventListener('click', () => {
          const active = P.toggleFavStall(btn.dataset.favStall);
          btn.classList.toggle('active', active);
        });
      });
    }

    // Announcements
    const annEl = document.getElementById('announce-list');
    if (annEl) {
      annEl.innerHTML = P.ANNOUNCEMENTS.map(a => `<li><span class="dot"></span>${P.escapeHTML(a)}</li>`).join('');
    }

    P.initShell();
    P.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const checkPUPILI = setInterval(() => {
      if (window.PUPILI) {
        clearInterval(checkPUPILI);
        window.PUPILI.initShell();
        renderHomeContent();
      }
    }, 20);

    window.addEventListener('pupili:rolechange', () => {
      if (window.PUPILI) {
        window.PUPILI.syncShellUI();
        renderHomeContent();
      }
    });
    window.addEventListener('pupili:feedbacks-updated', renderHomeContent);
    window.addEventListener('pupili:foods-updated', renderHomeContent);

    const heroForm = document.getElementById('hero-search-form');
    if (heroForm) {
      heroForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = document.getElementById('hero-search').value.trim();
        window.location.href = q ? `stalls.html?location=${encodeURIComponent(q)}` : 'stalls.html';
      });
    }
  });
})();
