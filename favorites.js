/* ==========================================================================
   PUPili Foods — favorites.js
   Renders Bookmarked Campus Dishes & Stalls with Live Budget Calculation
   ========================================================================== */
(function () {
  'use strict';

  function renderFavoritesPage() {
    const P = window.PUPILI;
    const allFoods = typeof P.getFoods === 'function' ? P.getFoods() : P.FOODS;
    const favFoods = allFoods.filter(f => P.isFavFood(f.id));
    const favStalls = P.state.records.filter(s => P.isFavStall(s.id));

    // Update Summary Metrics
    const dishCountEl = document.getElementById('fav-dishes-count');
    const stallCountEl = document.getElementById('fav-stalls-count');
    const avgPriceEl = document.getElementById('fav-avg-price');
    const clearBtn = document.getElementById('btn-clear-favorites');

    if (dishCountEl) dishCountEl.textContent = String(favFoods.length);
    if (stallCountEl) stallCountEl.textContent = String(favStalls.length);
    if (avgPriceEl) {
      if (favFoods.length === 0) {
        avgPriceEl.textContent = '₱0';
      } else {
        const sum = favFoods.reduce((acc, f) => acc + (Number(f.price) || 0), 0);
        avgPriceEl.textContent = `₱${Math.round(sum / favFoods.length)}`;
      }
    }
    if (clearBtn) {
      clearBtn.disabled = favFoods.length === 0 && favStalls.length === 0;
    }

    // Render Favorite Foods
    const foodEl = document.getElementById('fav-foods');
    foodEl.innerHTML = favFoods.map(P.foodCardHTML).join('');
    document.getElementById('fav-foods-empty').hidden = favFoods.length !== 0;
    foodEl.hidden = favFoods.length === 0;
    foodEl.querySelectorAll('[data-fav-food]').forEach(btn => {
      btn.addEventListener('click', () => {
        P.toggleFavFood(btn.dataset.favFood);
        renderFavoritesPage();
      });
    });

    // Render Favorite Stalls
    const stallEl = document.getElementById('fav-stalls');
    stallEl.innerHTML = favStalls.map(P.stallCardSimpleHTML).join('');
    document.getElementById('fav-stalls-empty').hidden = favStalls.length !== 0;
    stallEl.hidden = favStalls.length === 0;
    stallEl.querySelectorAll('[data-fav-stall]').forEach(btn => {
      btn.addEventListener('click', () => {
        P.toggleFavStall(btn.dataset.favStall);
        renderFavoritesPage();
      });
    });

    P.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const P = window.PUPILI;
    P.initShell();
    renderFavoritesPage();

    window.addEventListener('pupili:rolechange', renderFavoritesPage);
    window.addEventListener('pupili:feedbacks-updated', renderFavoritesPage);
    window.addEventListener('pupili:foods-updated', renderFavoritesPage);

    const clearBtn = document.getElementById('btn-clear-favorites');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        P.confirmDelete({
          title: 'Clear Saved Favorites',
          itemName: 'All Saved Stalls & Dishes',
          message: 'Are you sure you want to remove all saved stalls and food items from your favorites list?',
          confirmLabel: 'Confirm Delete',
          loadingLabel: 'Clearing...',
          onConfirm: () => {
            P.lsSet(P.LS_KEYS.favFoods, []);
            P.lsSet(P.LS_KEYS.favStalls, []);
            renderFavoritesPage();
            P.showToast('Cleared all saved favorites', 'trash-2');
          }
        });
      });
    }
  });
})();