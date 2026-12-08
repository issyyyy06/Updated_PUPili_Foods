/* ==========================================================================
   PUPili Foods — categories.js
   Renders Campus Location Cards, Food Type Chips, and Student Budget Filters
   ========================================================================== */
(function () {
  'use strict';
  let activeChip = 'All';
  let activeBudget = 'all';

  function renderCategoriesPage() {
    const P = window.PUPILI;
    const allFoods = typeof P.getFoods === 'function' ? P.getFoods() : P.FOODS;

    // 1. Campus Location Cards with live stall counts
    const catGrid = document.getElementById('category-cards-grid');
    if (catGrid) {
      catGrid.innerHTML = P.CATEGORIES.map(cat => {
        const count = P.state.records.filter(r => r.location === cat.locationParam).length;
        return `
          <article class="card category-card">
            <span class="category-icon"><i data-lucide="${cat.icon}"></i></span>
            <h3>${cat.name} <span class="badge-soft">${count} stalls</span></h3>
            <p>${cat.desc}</p>
            <a href="stalls.html?location=${encodeURIComponent(cat.locationParam)}" class="btn btn-secondary">
              View Stalls <i data-lucide="arrow-right"></i>
            </a>
          </article>
        `;
      }).join('');
    }

    // 2. Food Type Chips
    const types = ['All', 'Rice Meals', 'Fast Food', 'Drinks', 'Desserts', 'Snacks'];
    const chipRow = document.getElementById('food-type-chips');
    if (chipRow) {
      chipRow.innerHTML = types.map(t =>
        `<button type="button" class="chip ${activeChip === t ? 'active' : ''}" data-chip="${t}">${t}</button>`
      ).join('');
      chipRow.querySelectorAll('[data-chip]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeChip = btn.dataset.chip;
          renderCategoriesPage();
        });
      });
    }

    // 3. Student Budget Quick-Filter Chips ("Petsa de Peligro")
    const budgetOptions = [
      { id: 'all', label: 'All Budgets' },
      { id: 'tipid50', label: 'Tipid ≤ ₱50' },
      { id: 'sakto65', label: 'Sakto ≤ ₱65' },
      { id: 'pureza', label: 'Pureza St. Only' }
    ];
    const budgetRow = document.getElementById('budget-filter-chips');
    if (budgetRow) {
      budgetRow.innerHTML = budgetOptions.map(b =>
        `<button type="button" class="chip chip-budget ${activeBudget === b.id ? 'active' : ''}" data-budget="${b.id}">${b.label}</button>`
      ).join('');
      budgetRow.querySelectorAll('[data-budget]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeBudget = btn.dataset.budget;
          renderCategoriesPage();
        });
      });
    }

    // 4. Filter Foods
    let filtered = activeChip === 'All' ? allFoods : allFoods.filter(f => f.category === activeChip);
    if (activeBudget === 'tipid50') {
      filtered = filtered.filter(f => Number(f.price) <= 50);
    } else if (activeBudget === 'sakto65') {
      filtered = filtered.filter(f => Number(f.price) <= 65);
    } else if (activeBudget === 'pureza') {
      filtered = filtered.filter(f => {
        const stall = P.state.records.find(s => Number(s.id) === Number(f.stallId));
        return stall && stall.location === 'Pureza St. Foods';
      });
    }

    const countLabel = document.getElementById('dishes-count-label');
    if (countLabel) {
      countLabel.textContent = `Showing ${filtered.length} of ${allFoods.length} campus dishes`;
    }

    const foodGrid = document.getElementById('category-foods-grid');
    const emptyEl = document.getElementById('category-foods-empty');
    if (foodGrid) {
      foodGrid.innerHTML = filtered.map(P.foodCardHTML).join('');
      foodGrid.hidden = filtered.length === 0;
      if (emptyEl) emptyEl.hidden = filtered.length !== 0;

      foodGrid.querySelectorAll('[data-fav-food]').forEach(btn => {
        btn.addEventListener('click', () => {
          btn.classList.toggle('active', P.toggleFavFood(btn.dataset.favFood));
        });
      });
    }

    P.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    window.PUPILI.initShell();
    renderCategoriesPage();
    window.addEventListener('pupili:rolechange', renderCategoriesPage);
    window.addEventListener('pupili:feedbacks-updated', renderCategoriesPage);
    window.addEventListener('pupili:foods-updated', renderCategoriesPage);
  });
})();