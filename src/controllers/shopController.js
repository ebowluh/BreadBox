import { appState } from '../core/state.js';
import { getCachedAppData, scheduleAppDataWrite } from '../core/appData.js';
import { PART_CATEGORIES, PART_CATALOG, CATEGORY_PASTELS } from '../parts/index.js';
import { generateAllPartThumbnails, getPartThumbnail, prioritizePartThumbnails } from '../core/partThumbnails.js';
import { createShopInspector } from './shopInspector.js';
import { createShopTray } from './shopTray.js';

const SEARCH_ALIASES = {
  rpi: ['raspberry pi', 'pi 4', 'pi 5', 'pi4', 'pi5'],
  raspi: ['raspberry pi', 'pi 4', 'pi 5'],
  sbc: ['raspberry pi', 'pi4', 'pi5', 'compute'],
  batt: ['battery', 'power bank', 'aa', 'holder', 'lipo', 'bz-717'],
  lipo: ['battery', 'power bank', 'bz-717'],
  screen: ['display', 'lcd', 'oled', 'touchscreen', 'cyd'],
  tft: ['display', 'lcd', 'cyd', 'touch'],
  wifi: ['esp32', 'pico w', 'picow', 'alfa', 'wireless'],
  btn: ['switch', 'tact', 'button', 'rocker'],
  button: ['switch', 'tact', 'tactile', 'rocker'],
  pot: ['potentiometer', 'trim', 'knob', 'volpod'],
  knob: ['potentiometer', 'volpod', 'volume'],
  ant: ['antenna', 'sma', '2.4ghz'],
  rf: ['antenna', 'nrf24', 'adf4351', 'wireless'],
  res: ['resistor', 'ohm'],
  cap: ['capacitor', 'ceramic'],
  bb: ['breadboard', '2.54mm'],
};

function matchesPartSearch(item, rawQuery) {
  if (!rawQuery) return true;
  const tokens = rawQuery.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const specStr = Object.entries(item.specs || {})
    .map(([k, v]) => `${k} ${v}`)
    .join(' ');
  const haystack = `${item.type} ${item.label} ${item.defaultName} ${item.category} ${item.mountBadge} ${item.desc || ''} ${specStr}`.toLowerCase();

  return tokens.every((tok) => {
    if (haystack.includes(tok)) return true;
    const aliases = SEARCH_ALIASES[tok];
    return Array.isArray(aliases) && aliases.some((a) => haystack.includes(a));
  });
}

function loadSavedFavorites() {
  const validTypes = new Set(PART_CATALOG.map((p) => p.type));
  const prefs = getCachedAppData('preferences');
  const parsed = prefs?.favoriteParts;
  if (!Array.isArray(parsed)) return [];
  const seen = new Set();
  const clean = [];
  for (const type of parsed) {
    if (typeof type === 'string' && validTypes.has(type) && !seen.has(type)) {
      seen.add(type);
      clean.push(type);
    }
  }
  return clean;
}

function saveFavorites(list) {
  const prev = getCachedAppData('preferences') || {};
  scheduleAppDataWrite('preferences', { ...prev, favoriteParts: list }, 120);
}

export function traySvg(size = 12) {
  return `<svg viewBox="0 0 14 14" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.2h10l-.8 6H2.8z" /><path d="M4.5 5.2V3.8a2.5 2.5 0 0 1 5 0v1.4" /></svg>`;
}

export function starSvg(filled = false, size = 13) {
  return `<svg viewBox="0 0 14 14" width="${size}" height="${size}" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M7 1.2l1.75 3.55 3.92.57-2.84 2.76.67 3.91L7 10.14 3.5 11.99l.67-3.91-2.84-2.76 3.92-.57z" /></svg>`;
}

export function initShopController() {
  const { actions } = appState;

  const shopCategoryList = document.getElementById('shopCategoryList');
  const shopCatalogContainer = document.getElementById('shopCatalogContainer');
  const partSearchInput = document.getElementById('partSearchInput');
  const shopSortSelect = document.getElementById('shopSortSelect');
  const catalogCount = document.getElementById('catalogCount');

  appState.favoriteParts = loadSavedFavorites();

  const ctx = {
    sortBy: 'default',
    inspectedType: PART_CATALOG[0]?.type || null,
    lastAddedTrayType: null,
    shopCatalogContainer,
    isInTray: (type) => appState.trayItems.some((t) => t.type === type),
    isFavorite: (type) => appState.favoriteParts.includes(type),
    placePartNow: (type) => {
      actions.setAppView('workbench');
      actions.spawnPart(type);
    },
    buildThumbImgTag: (type, className, alt = '') => {
      const thumbUrl = getPartThumbnail(type);
      if (thumbUrl) {
        return `<img class="${className}" data-thumb-type="${type}" src="${thumbUrl}" alt="${alt}" />`;
      }
      return `<img class="${className}" data-thumb-type="${type}" alt="${alt}" style="opacity:0;" />`;
    },
  };

  appState.shopSortBy = ctx.sortBy;
  appState.shopInspectedType = ctx.inspectedType;

  const inspectorApi = createShopInspector(ctx);
  const trayApi = createShopTray(ctx);

  Object.assign(ctx, inspectorApi, trayApi);

  const origSelectInspected = ctx.selectInspectedPart;
  ctx.selectInspectedPart = (type) => {
    origSelectInspected(type);
    appState.shopInspectedType = ctx.inspectedType;
    actions.scheduleSessionSave?.();
  };

  function syncShopCardsFavoriteState() {
    if (appState.activePartCategory === 'Favorites') {
      renderShopGrid('fade');
      return;
    }
    shopCatalogContainer.querySelectorAll('.shop-card').forEach((card) => {
      const type = card.dataset.partType;
      const fav = ctx.isFavorite(type);
      card.classList.toggle('is-favorite', fav);
      const favBtn = card.querySelector('[data-act="favorite"]');
      if (favBtn) {
        favBtn.classList.toggle('is-fav', fav);
        favBtn.setAttribute('aria-pressed', fav ? 'true' : 'false');
        favBtn.title = fav ? 'Remove from Favorites' : 'Add to Favorites';
        favBtn.innerHTML = starSvg(fav, 13);
      }
    });
  }

  function toggleFavorite(type) {
    if (!PART_CATALOG.some((p) => p.type === type)) return;
    if (ctx.isFavorite(type)) {
      appState.favoriteParts = appState.favoriteParts.filter((t) => t !== type);
    } else {
      appState.favoriteParts = [...appState.favoriteParts, type];
    }
    saveFavorites(appState.favoriteParts);
    renderDepartments();
    syncShopCardsFavoriteState();
    ctx.renderInspector(false);
    trayApi.renderFavoritesUIs();
  }

  ctx.toggleFavorite = toggleFavorite;

  function getBadgeClass(item) {
    if (item.mountKind === 'bb') return 'is-bb';
    if (item.mountKind === 'port') return 'is-port';
    if (item.mountable) return 'is-mountable';
    return '';
  }

  function getCardSpecChips(item) {
    const entries = Object.entries(item.specs || {}).filter(([k]) => k !== 'Mount');
    return entries.slice(0, 2).map(([k, v]) => `${k}: ${v}`);
  }

  function getFootprintVolume(item) {
    const d = item.dims || {};
    return (Number(d.w) || 0) * (Number(d.d) || 0) * (Number(d.h) || 0);
  }

  function renderDepartments() {
    shopCategoryList.innerHTML = '';

    const bins = [
      { id: 'All', label: 'All', count: PART_CATALOG.length, isFav: false, isTray: false },
      { id: 'Tray', label: 'Tray', count: appState.trayItems.length, isFav: false, isTray: true },
      { id: 'Favorites', label: 'Favorites', count: appState.favoriteParts.length, isFav: true, isTray: false },
      ...PART_CATEGORIES.slice(1).map((cat) => ({
        id: cat,
        label: cat,
        count: PART_CATALOG.filter((p) => p.category === cat).length,
        isFav: false,
        isTray: false,
      })),
    ];

    bins.forEach((bin) => {
      const pastel = CATEGORY_PASTELS[bin.id] || '#d8c48a';
      const btn = document.createElement('button');
      btn.className = `shop-cat-btn ${bin.isTray ? 'is-tray-bin' : ''} ${bin.isFav ? 'is-favorites-bin' : ''} ${appState.activePartCategory === bin.id ? 'active' : ''}`;
      const indicatorHtml = bin.isFav
        ? `<span class="shop-cat-star">${starSvg(true, 11)}</span>`
        : bin.isTray
          ? `<span class="shop-cat-tray">${traySvg(11)}</span>`
          : `<span class="shop-cat-swatch" style="background:${pastel};"></span>`;

      btn.innerHTML = `
        <span class="shop-cat-label">
          ${indicatorHtml}
          <span>${bin.label}</span>
        </span>
        <span class="part-tag">${bin.count}</span>
      `;
      btn.addEventListener('click', () => {
        if (appState.activePartCategory === bin.id) return;
        appState.activePartCategory = bin.id;
        renderDepartments();
        renderShopGrid('stagger');
        actions.scheduleSessionSave?.();
      });
      shopCategoryList.appendChild(btn);
    });
  }

  function createPartCard(item, animMode = 'stagger', cardIdx = 0) {
    const d = item.dims || {};
    const dimsTxt =
      d.w && d.d && d.h
        ? `${Number(d.w).toFixed(0)} × ${Number(d.d).toFixed(0)} × ${Number(d.h).toFixed(0)} mm`
        : '';
    const pastel = CATEGORY_PASTELS[item.category] || '#d8c48a';
    const inTray = ctx.isInTray(item.type);
    const isFav = ctx.isFavorite(item.type);
    const badgeClass = getBadgeClass(item);
    const chips = getCardSpecChips(item);

    const card = document.createElement('div');
    card.className = `shop-card ${inTray ? 'is-in-tray' : ''} ${isFav ? 'is-favorite' : ''} ${ctx.inspectedType === item.type ? 'is-selected' : ''} ${animMode === 'stagger' ? 'is-stagger-in' : ''}`;
    card.dataset.partType = item.type;
    if (animMode === 'stagger') {
      card.style.setProperty('--stagger', `${Math.min(cardIdx, 10) * 18}ms`);
    }

    card.innerHTML = `
      <div class="shop-thumb-wrap">
        <span class="thumb-corner-badge thumb-badge-tl ${badgeClass}">${item.mountBadge}</span>
        <span class="thumb-corner-badge thumb-badge-tr ${inTray ? 'is-in-tray' : 'is-not-in-tray'}">${inTray ? 'IN TRAY' : 'NOT IN TRAY'}</span>
        <button class="shop-fav-btn ${isFav ? 'is-fav' : ''}" type="button" data-act="favorite" aria-pressed="${isFav ? 'true' : 'false'}" title="${isFav ? 'Remove from Favorites' : 'Add to Favorites'}">
          ${starSvg(isFav, 13)}
        </button>
        ${ctx.buildThumbImgTag(item.type, 'shop-thumb-img', item.label)}
      </div>
      <div class="shop-card-body">
        <div class="shop-card-meta">
          <span class="shop-card-cat" style="color:${pastel};">${item.category}</span>
          <span class="shop-card-dims">${dimsTxt}</span>
        </div>
        <div class="shop-card-title">${item.label}</div>
        <div class="shop-card-desc">${item.desc || ''}</div>
        ${
          chips.length
            ? `<div class="shop-card-chips">${chips
                .map((c) => `<span class="shop-spec-chip">${c}</span>`)
                .join('')}</div>`
            : ''
        }
        <div class="shop-card-actions">
          <button class="btn ${inTray ? 'btn-sage' : ''}" data-act="tray" title="${inTray ? 'Remove from Parts Tray' : 'Stage in Parts Tray'}">
            ${inTray ? 'In Tray ✓' : 'Add to Tray'}
          </button>
          <button class="btn btn-peach" data-act="place" title="Open Workbench and place immediately">
            Place Now
          </button>
        </div>
      </div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-act]')) return;
      ctx.selectInspectedPart(item.type);
    });

    card.querySelector('[data-act="favorite"]').addEventListener('click', (e) => {
      e.stopPropagation();
      if (appState.activePartCategory === 'Favorites' && ctx.isFavorite(item.type)) {
        card.classList.add('is-removing');
        setTimeout(() => toggleFavorite(item.type), 150);
      } else {
        toggleFavorite(item.type);
      }
    });

    card.querySelector('[data-act="tray"]').addEventListener('click', (e) => {
      e.stopPropagation();
      const changed = ctx.inspectedType !== item.type;
      ctx.inspectedType = item.type;
      appState.shopInspectedType = item.type;
      document.querySelectorAll('.shop-card').forEach((c) => {
        c.classList.toggle('is-selected', c.dataset.partType === item.type);
      });
      if (ctx.isInTray(item.type) && appState.activePartCategory === 'Tray') {
        card.classList.add('is-removing');
        setTimeout(() => {
          ctx.removeFromTray(item.type);
          if (changed) ctx.renderInspector(true);
        }, 150);
      } else {
        ctx.toggleTray(item.type);
        if (changed) ctx.renderInspector(true);
      }
      actions.scheduleSessionSave?.();
    });

    card.querySelector('[data-act="place"]').addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.placePartNow(item.type);
    });

    return card;
  }

  function appendGroupSection(title, pastelColor, items, animMode = 'stagger', startIndex = 0) {
    const section = document.createElement('section');
    section.className = `shop-group-section ${animMode === 'stagger' ? 'is-animated' : ''}`;
    section.innerHTML = `
      <div class="shop-group-header">
        <div class="shop-group-title-wrap">
          <span class="shop-group-bar" style="background:${pastelColor};"></span>
          <span class="shop-group-title">${title}</span>
        </div>
        <span class="shop-group-count mono">${items.length} ${items.length === 1 ? 'item' : 'items'}</span>
      </div>
      <div class="shop-grid"></div>
    `;
    const grid = section.querySelector('.shop-grid');
    items.forEach((item, idx) => grid.appendChild(createPartCard(item, animMode, startIndex + idx)));
    shopCatalogContainer.appendChild(section);
  }

  function renderShopGrid(animMode = 'stagger') {
    const q = (appState.partSearchQuery || '').trim().toLowerCase();
    const cat = appState.activePartCategory;

    let filtered = PART_CATALOG.filter((item) => {
      const matchesCat =
        cat === 'All'
          ? true
          : cat === 'Tray'
            ? ctx.isInTray(item.type)
            : cat === 'Favorites'
              ? ctx.isFavorite(item.type)
              : item.category === cat;
      const matchesSearch = matchesPartSearch(item, q);
      return matchesCat && matchesSearch;
    });

    if (ctx.sortBy === 'name') {
      filtered = [...filtered].sort((a, b) => a.label.localeCompare(b.label));
    } else if (ctx.sortBy === 'size_asc') {
      filtered = [...filtered].sort((a, b) => getFootprintVolume(a) - getFootprintVolume(b));
    } else if (ctx.sortBy === 'size_desc') {
      filtered = [...filtered].sort((a, b) => getFootprintVolume(b) - getFootprintVolume(a));
    }

    catalogCount.textContent = filtered.length;
    shopCatalogContainer.innerHTML = '';

    if (animMode === 'fade') {
      shopCatalogContainer.classList.remove('is-fade-in');
      void shopCatalogContainer.offsetWidth;
      shopCatalogContainer.classList.add('is-fade-in');
    } else {
      shopCatalogContainer.classList.remove('is-fade-in');
    }

    if (filtered.length === 0) {
      if (cat === 'Favorites' && appState.favoriteParts.length === 0 && !q) {
        shopCatalogContainer.innerHTML =
          '<div class="empty-msg">No favorite parts yet. Click the star icon on any part card to pin it here.</div>';
      } else if (cat === 'Tray' && appState.trayItems.length === 0 && !q) {
        shopCatalogContainer.innerHTML =
          '<div class="empty-msg">Your Parts Tray is empty. Click <strong>Add to Tray</strong> on any part card to stage it here.</div>';
      } else {
        shopCatalogContainer.innerHTML = `
          <div class="shop-empty-reset">
            <div class="empty-msg" style="padding:0;">No stored components match your search.</div>
            <button id="btnResetShopFilters" class="btn btn-sand" type="button" style="flex:0 0 auto;">Reset Search &amp; Bin</button>
          </div>
        `;
        document.getElementById('btnResetShopFilters')?.addEventListener('click', () => {
          appState.activePartCategory = 'All';
          appState.partSearchQuery = '';
          if (partSearchInput) partSearchInput.value = '';
          renderDepartments();
          renderShopGrid('fade');
          actions.scheduleSessionSave?.();
        });
      }
      return;
    }

    if (cat === 'All' && ctx.sortBy === 'default') {
      let runningIdx = 0;
      PART_CATEGORIES.slice(1).forEach((groupCat) => {
        const groupItems = filtered.filter((item) => item.category === groupCat);
        if (groupItems.length > 0) {
          appendGroupSection(groupCat, CATEGORY_PASTELS[groupCat] || '#d8c48a', groupItems, animMode, runningIdx);
          runningIdx += groupItems.length;
        }
      });
    } else {
    const heading =
        cat !== 'All'
          ? cat
          : ctx.sortBy === 'name'
            ? 'All Parts · Name (A–Z)'
            : ctx.sortBy === 'size_asc'
              ? 'All Parts · Smallest Footprint'
              : 'All Parts · Largest Footprint';
      const accent = CATEGORY_PASTELS[cat] || '#d8c48a';
      appendGroupSection(heading, accent, filtered, animMode, 0);
    }

    prioritizePartThumbnails(filtered.slice(0, 16).map((p) => p.type));
  }

  ctx.renderShopGrid = renderShopGrid;

  function applyShopSessionState(ui) {
    if (!ui) return;
    if (ui.shopCategory) {
      appState.activePartCategory = ui.shopCategory;
    }
    if (ui.shopSearch !== undefined) {
      appState.partSearchQuery = String(ui.shopSearch || '');
      if (partSearchInput) partSearchInput.value = appState.partSearchQuery;
    }
    if (ui.shopSort) {
      ctx.sortBy = ui.shopSort;
      appState.shopSortBy = ui.shopSort;
      if (shopSortSelect) shopSortSelect.value = ui.shopSort;
    }
    if (ui.shopInspectedType && PART_CATALOG.some((p) => p.type === ui.shopInspectedType)) {
      ctx.inspectedType = ui.shopInspectedType;
      appState.shopInspectedType = ui.shopInspectedType;
    }
    renderDepartments();
    renderShopGrid('fade');
    inspectorApi.renderInspector(false);
  }

  function ensureThumbnailsStarted(extraTypes = []) {
    const trayFirst = [
      ...(Array.isArray(extraTypes) ? extraTypes : []),
      ...appState.trayItems.map((t) => t.type),
      ...appState.favoriteParts,
    ];
    if (trayFirst.length > 0) prioritizePartThumbnails(trayFirst);
    generateAllPartThumbnails((type, url) => {
      document.querySelectorAll(`img[data-thumb-type="${type}"]`).forEach((img) => {
        img.src = url;
        img.style.opacity = '1';
      });
    });
  }

  partSearchInput.addEventListener('input', (e) => {
    appState.partSearchQuery = e.target.value;
    renderShopGrid('fade');
    actions.scheduleSessionSave?.();
  });

  shopSortSelect?.addEventListener('change', (e) => {
    ctx.sortBy = e.target.value || 'default';
    appState.shopSortBy = ctx.sortBy;
    renderShopGrid('stagger');
    actions.scheduleSessionSave?.();
  });

  document.getElementById('btnClearTrayShop').addEventListener('click', () => {
    trayApi.clearTray();
    actions.scheduleSessionSave?.();
  });
  document.getElementById('btnShopGoWorkbench').addEventListener('click', () => {
    actions.setAppView('workbench');
  });
  document.getElementById('btnWorkbenchOpenShop').addEventListener('click', () => {
    actions.setAppView('shop');
  });
  document.getElementById('btnWorkbenchFavOpenShop')?.addEventListener('click', () => {
    actions.setAppView('shop');
  });

  renderDepartments();
  renderShopGrid('stagger');
  inspectorApi.renderInspector(false);
  trayApi.renderTrayUIs();
  trayApi.renderFavoritesUIs();

  ctx.renderDepartments = renderDepartments;

  Object.assign(actions, {
    addToTray: trayApi.addToTray,
    removeFromTray: trayApi.removeFromTray,
    toggleTray: trayApi.toggleTray,
    toggleFavorite,
    applyShopSessionState,
    renderTrayUIs: trayApi.renderTrayUIs,
    renderFavoritesUIs: trayApi.renderFavoritesUIs,
    renderShopGrid,
    renderShopDepartments: renderDepartments,
    ensureThumbnailsStarted,
  });
}