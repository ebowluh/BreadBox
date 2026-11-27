import { appState } from '../core/state.js';
import { PART_CATEGORIES, PART_CATALOG, CATEGORY_PASTELS } from '../parts/index.js';
import { generateAllPartThumbnails, getPartThumbnail } from '../core/partThumbnails.js';

export function initShopController() {
  const { actions } = appState;

  const shopCategoryList = document.getElementById('shopCategoryList');
  const shopGrid = document.getElementById('shopGrid');
  const partSearchInput = document.getElementById('partSearchInput');
  const catalogCount = document.getElementById('catalogCount');
  const shopHoverCard = document.getElementById('shopHoverCard');

  const shopTrayList = document.getElementById('shopTrayList');
  const shopTrayCount = document.getElementById('shopTrayCount');
  const navTrayBadge = document.getElementById('navTrayBadge');
  const workbenchTrayList = document.getElementById('workbenchTrayList');

  function getTrayEntry(type) {
    return appState.trayItems.find((t) => t.type === type);
  }

  function addToTray(type, delta = 1) {
    const existing = getTrayEntry(type);
    if (existing) {
      existing.qty += delta;
    } else {
      appState.trayItems.push({ type, qty: Math.max(1, delta) });
    }
    renderTrayUIs();
    renderShopGrid();
  }

  function removeFromTray(type) {
    appState.trayItems = appState.trayItems.filter((t) => t.type !== type);
    renderTrayUIs();
    renderShopGrid();
  }

  function clearTray() {
    appState.trayItems = [];
    renderTrayUIs();
    renderShopGrid();
  }

  function buildThumbImgTag(type, className, alt = '') {
    const thumbUrl = getPartThumbnail(type);
    if (thumbUrl) {
      return `<img class="${className}" data-thumb-type="${type}" src="${thumbUrl}" alt="${alt}" />`;
    }
    return `<img class="${className}" data-thumb-type="${type}" alt="${alt}" style="opacity:0;" />`;
  }

  function renderDepartments() {
    shopCategoryList.innerHTML = '';
    PART_CATEGORIES.forEach((cat) => {
      const count =
        cat === 'All'
          ? PART_CATALOG.length
          : PART_CATALOG.filter((p) => p.category === cat).length;
      const color = CATEGORY_PASTELS[cat] || '#94b8d0';
      const btn = document.createElement('button');
      btn.className = `shop-cat-btn ${appState.activePartCategory === cat ? 'active' : ''}`;
      btn.innerHTML = `
        <span><i class="dept-dot" style="background:${color};"></i>${cat}</span>
        <span class="part-tag">${count}</span>
      `;
      btn.addEventListener('click', () => {
        appState.activePartCategory = cat;
        renderDepartments();
        renderShopGrid();
      });
      shopCategoryList.appendChild(btn);
    });
  }

  function showHoverSpecs(item, clientX, clientY) {
    const specsHtml = Object.entries(item.specs || {})
      .map(
        ([k, v]) =>
          `<span class="hover-spec-k">${k}</span><span class="hover-spec-v">${v}</span>`
      )
      .join('');

    const d = item.dims || {};
    const dimsStr =
      d.w && d.d && d.h ? `${Number(d.w).toFixed(1)} × ${Number(d.d).toFixed(1)} × ${Number(d.h).toFixed(1)} mm` : '';

    shopHoverCard.innerHTML = `
      <div class="hover-card-title">${item.label}</div>
      <div class="hover-card-desc">${item.desc || ''}</div>
      <div class="hover-spec-grid">
        ${dimsStr ? `<span class="hover-spec-k">Size</span><span class="hover-spec-v mono">${dimsStr}</span>` : ''}
        ${specsHtml}
      </div>
    `;
    shopHoverCard.classList.remove('hidden');

    const cardW = 265;
    const cardH = shopHoverCard.offsetHeight || 175;
    let left = clientX + 16;
    let top = clientY + 14;
    if (left + cardW > window.innerWidth - 12) left = clientX - cardW - 14;
    if (top + cardH > window.innerHeight - 12) top = Math.max(12, window.innerHeight - cardH - 12);
    shopHoverCard.style.left = `${left}px`;
    shopHoverCard.style.top = `${top}px`;
  }

  function hideHoverSpecs() {
    shopHoverCard.classList.add('hidden');
  }

  function renderShopGrid() {
    const q = (appState.partSearchQuery || '').trim().toLowerCase();
    const cat = appState.activePartCategory;

    const filtered = PART_CATALOG.filter((item) => {
      const matchesCat = cat === 'All' || item.category === cat;
      const matchesSearch =
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.defaultName.toLowerCase().includes(q) ||
        (item.desc && item.desc.toLowerCase().includes(q)) ||
        Object.values(item.specs || {}).some((v) => String(v).toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });

    catalogCount.textContent = filtered.length;
    shopGrid.innerHTML = '';

    if (filtered.length === 0) {
      shopGrid.innerHTML = '<div class="empty-msg">No stored components match your search.</div>';
      return;
    }

    filtered.forEach((item) => {
      const d = item.dims || {};
      const dimsTxt =
        d.w && d.d && d.h ? `${Number(d.w).toFixed(0)} × ${Number(d.d).toFixed(0)} × ${Number(d.h).toFixed(0)} mm` : '';
      const pastel = CATEGORY_PASTELS[item.category] || '#94b8d0';
      const trayItem = getTrayEntry(item.type);

      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `
        <div class="shop-thumb-wrap">
          ${buildThumbImgTag(item.type, 'shop-thumb-img', item.label)}
          <span class="shop-cat-badge" style="color:${pastel};">${item.category}</span>
        </div>
        <div class="shop-card-body">
          <div class="shop-card-title">${item.label}</div>
          <div class="shop-card-dims">${dimsTxt}</div>
          <div class="shop-card-actions">
            <button class="btn ${trayItem ? 'btn-sage' : 'btn-sky'}" data-act="tray">
              ${trayItem ? `In Tray (${trayItem.qty}) +` : '+ Add to Tray'}
            </button>
          </div>
        </div>
      `;

      card.addEventListener('pointerenter', (e) => showHoverSpecs(item, e.clientX, e.clientY));
      card.addEventListener('pointermove', (e) => showHoverSpecs(item, e.clientX, e.clientY));
      card.addEventListener('pointerleave', hideHoverSpecs);

      card.querySelector('[data-act="tray"]').addEventListener('click', (e) => {
        e.stopPropagation();
        addToTray(item.type, 1);
      });

      shopGrid.appendChild(card);
    });
  }

  function renderTrayUIs() {
    const totalCount = appState.trayItems.reduce((sum, t) => sum + (t.qty || 1), 0);
    shopTrayCount.textContent = totalCount;
    navTrayBadge.textContent = totalCount;
    navTrayBadge.classList.toggle('hidden', totalCount === 0);

    // 1. Storage Tray Drawer
    shopTrayList.innerHTML = '';
    if (appState.trayItems.length === 0) {
      shopTrayList.innerHTML =
        '<div class="empty-msg">Add parts from storage to stage them in your tray.</div>';
    } else {
      appState.trayItems.forEach((entry) => {
        const meta = PART_CATALOG.find((p) => p.type === entry.type);
        if (!meta) return;
        const row = document.createElement('div');
        row.className = 'tray-item';
        row.innerHTML = `
          ${buildThumbImgTag(entry.type, 'tray-item-thumb')}
          <div class="tray-item-info">
            <div class="tray-item-name">${meta.label}</div>
            <div class="tray-item-sub">Qty: ${entry.qty} • ${(meta.defaultMount || 'base').toUpperCase()}</div>
          </div>
          <button class="hole-del-btn" title="Remove from Tray">×</button>
        `;
        row.querySelector('.hole-del-btn').addEventListener('click', () => removeFromTray(entry.type));
        shopTrayList.appendChild(row);
      });
    }

    // 2. Workbench Left-Panel Tray (Click OR Drag-and-Drop onto 3D Viewport)
    workbenchTrayList.innerHTML = '';
    if (appState.trayItems.length === 0) {
      workbenchTrayList.innerHTML = `
        <div class="empty-msg" style="padding:8px 4px;">
          Your tray is empty. Click <strong>Open Parts Storage</strong> above to stage components.
        </div>
      `;
    } else {
      appState.trayItems.forEach((entry) => {
        const meta = PART_CATALOG.find((p) => p.type === entry.type);
        if (!meta) return;
        const placedCount = appState.placedParts.filter((p) => p.type === entry.type).length;

        const card = document.createElement('div');
        card.className = 'wb-tray-card';
        card.draggable = true;
        card.title = 'Click to place in center, or drag and drop onto the 3D case';
        card.innerHTML = `
          ${buildThumbImgTag(entry.type, 'tray-item-thumb')}
          <div class="tray-item-info">
            <div class="tray-item-name">${meta.label}</div>
            <div class="tray-item-sub">Staged ×${entry.qty}${placedCount ? ` • ${placedCount} placed` : ''}</div>
          </div>
          <button class="hole-del-btn" title="Remove from Tray">×</button>
        `;

        card.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/deckforge-part', entry.type);
          e.dataTransfer.effectAllowed = 'copy';
        });

        card.addEventListener('click', (e) => {
          if (e.target.closest('.hole-del-btn')) return;
          actions.spawnPart(entry.type);
        });

        card.querySelector('.hole-del-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          removeFromTray(entry.type);
        });

        workbenchTrayList.appendChild(card);
      });
    }
  }

  function ensureThumbnailsStarted() {
    generateAllPartThumbnails((type, url) => {
      document.querySelectorAll(`img[data-thumb-type="${type}"]`).forEach((img) => {
        img.src = url;
        img.style.opacity = '1';
      });
    });
  }

  partSearchInput.addEventListener('input', (e) => {
    appState.partSearchQuery = e.target.value;
    renderShopGrid();
  });

  document.getElementById('btnClearTrayShop').addEventListener('click', clearTray);
  document.getElementById('btnShopGoWorkbench').addEventListener('click', () => {
    actions.setAppView('workbench');
  });
  document.getElementById('btnWorkbenchOpenShop').addEventListener('click', () => {
    actions.setAppView('shop');
  });

  document.getElementById('btnShopAddStandoffKit').addEventListener('click', () => {
    actions.setAppView('workbench');
    document.getElementById('btnPlace4Standoffs').click();
  });
  document.getElementById('btnShopAddSpeakerKit').addEventListener('click', () => {
    actions.setAppView('workbench');
    document.getElementById('btnPlaceSpeakerKit').click();
  });

  renderDepartments();
  renderShopGrid();
  renderTrayUIs();

  Object.assign(actions, {
    addToTray,
    removeFromTray,
    renderTrayUIs,
    renderShopGrid,
    ensureThumbnailsStarted,
    hideHoverSpecs,
  });
}