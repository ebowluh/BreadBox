import { appState } from '../core/state.js';
import { PART_CATALOG } from '../parts/index.js';
import { starSvg } from './shopController.js';

export function createShopTray(ctx) {
  const { actions } = appState;
  const shopTrayList = document.getElementById('shopTrayList');
  const shopTrayCount = document.getElementById('shopTrayCount');
  const navTrayBadge = document.getElementById('navTrayBadge');
  const leftTrayCountBadge = document.getElementById('leftTrayCountBadge');
  const leftFavCountBadge = document.getElementById('leftFavCountBadge');
  const workbenchTrayList = document.getElementById('workbenchTrayList');
  const workbenchFavoritesList = document.getElementById('workbenchFavoritesList');
  const leftDockSearchInput = document.getElementById('leftDockSearchInput');

  function matchesLeftDockFilter(meta) {
    const q = (leftDockSearchInput?.value || '').trim().toLowerCase();
    if (!q || !meta) return true;
    return (
      meta.label.toLowerCase().includes(q) ||
      meta.type.toLowerCase().includes(q) ||
      (meta.category && meta.category.toLowerCase().includes(q)) ||
      (meta.mountBadge && meta.mountBadge.toLowerCase().includes(q))
    );
  }

  leftDockSearchInput?.addEventListener('input', () => {
    renderTrayUIs();
  });

  function syncShopCardsTrayState() {
    ctx.renderDepartments?.();
    if (appState.activePartCategory === 'Tray') {
      ctx.renderShopGrid('fade');
      return;
    }
    ctx.shopCatalogContainer.querySelectorAll('.shop-card').forEach((card) => {
      const type = card.dataset.partType;
      const inTray = ctx.isInTray(type);
      card.classList.toggle('is-in-tray', inTray);
      const trBadge = card.querySelector('.thumb-badge-tr');
      if (trBadge) {
        trBadge.classList.toggle('is-in-tray', inTray);
        trBadge.classList.toggle('is-not-in-tray', !inTray);
        trBadge.textContent = inTray ? 'IN TRAY' : 'NOT IN TRAY';
      }
      const trayBtn = card.querySelector('[data-act="tray"]');
      if (trayBtn) {
        trayBtn.classList.toggle('btn-sage', inTray);
        trayBtn.title = inTray ? 'Remove from Parts Tray' : 'Stage in Parts Tray';
        trayBtn.textContent = inTray ? 'In Tray ✓' : 'Add to Tray';
      }
    });
  }

  function renderFavoritesUIs() {
    const favList = Array.isArray(appState.favoriteParts) ? appState.favoriteParts : [];
    if (leftFavCountBadge) {
      leftFavCountBadge.textContent = favList.length;
      leftFavCountBadge.classList.toggle('hidden', favList.length === 0);
    }

    if (!workbenchFavoritesList) return;
    workbenchFavoritesList.innerHTML = '';

    const filteredFavs = favList.filter((type) => {
      const meta = PART_CATALOG.find((p) => p.type === type);
      return meta && matchesLeftDockFilter(meta);
    });

    if (favList.length === 0) {
      workbenchFavoritesList.innerHTML = `
        <div class="empty-msg" style="padding:8px 4px;">
          No favorite parts yet. Star any part in <strong>Parts Storage</strong> to keep it handy here.
        </div>
      `;
      return;
    }

    if (filteredFavs.length === 0) {
      workbenchFavoritesList.innerHTML = '<div class="empty-msg" style="padding:8px 4px;">No favorites match filter.</div>';
      return;
    }

    filteredFavs.forEach((type) => {
      const meta = PART_CATALOG.find((p) => p.type === type);
      if (!meta) return;
      const placedCount = appState.placedParts.filter((p) => p.type === type).length;

      const card = document.createElement('div');
      card.className = 'wb-tray-card wb-fav-card';
      card.draggable = true;
      card.title = 'Click to place in center, or drag and drop onto the 3D scene';
      card.innerHTML = `
        ${ctx.buildThumbImgTag(type, 'tray-item-thumb', meta.label)}
        <div class="tray-item-info">
          <div class="tray-item-name">${meta.label}</div>
          <div class="tray-item-sub mono">${placedCount ? `${placedCount} in scene` : meta.mountBadge}</div>
        </div>
        <button class="wb-fav-unstar-btn" type="button" title="Remove from Favorites">${starSvg(true, 12)}</button>
      `;

      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/breadbox-part', type);
        e.dataTransfer.effectAllowed = 'copy';
      });

      card.addEventListener('click', (e) => {
        if (e.target.closest('.wb-fav-unstar-btn')) return;
        actions.spawnPart(type);
      });

      card.querySelector('.wb-fav-unstar-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        card.classList.add('is-removing');
        setTimeout(() => {
          ctx.toggleFavorite?.(type);
        }, 150);
      });

      workbenchFavoritesList.appendChild(card);
    });
  }

  function renderTrayUIs() {
    const totalCount = appState.trayItems.length;
    shopTrayCount.textContent = totalCount;
    if (navTrayBadge) {
      navTrayBadge.textContent = totalCount;
      navTrayBadge.classList.toggle('hidden', totalCount === 0);
    }
    if (leftTrayCountBadge) {
      leftTrayCountBadge.textContent = totalCount;
      leftTrayCountBadge.classList.toggle('hidden', totalCount === 0);
    }
    const popoutLeftCount = document.getElementById('popoutLeftCount');
    if (popoutLeftCount) {
      popoutLeftCount.textContent = totalCount;
      popoutLeftCount.classList.toggle('hidden', totalCount === 0);
    }

    shopTrayList.innerHTML = '';
    if (appState.trayItems.length === 0) {
      shopTrayList.innerHTML =
        '<div class="empty-msg">Stage parts from storage to reuse them in the Workbench.</div>';
    } else {
      appState.trayItems.forEach((entry) => {
        const meta = PART_CATALOG.find((p) => p.type === entry.type);
        if (!meta) return;
        const row = document.createElement('div');
        row.className = `tray-item ${ctx.lastAddedTrayType === entry.type ? 'is-entering' : ''}`;
        row.innerHTML = `
          ${ctx.buildThumbImgTag(entry.type, 'tray-item-thumb')}
          <div class="tray-item-info">
            <div class="tray-item-name">${meta.label}</div>
            <div class="tray-item-sub mono">${meta.mountBadge}</div>
          </div>
          <div class="tray-item-actions">
            <button class="mini-btn" data-tray-place title="Place in Workbench">Place</button>
            <button class="hole-del-btn" data-tray-del title="Remove from Tray">×</button>
          </div>
        `;
        row.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          ctx.selectInspectedPart(entry.type);
        });
        row.querySelector('[data-tray-place]').addEventListener('click', (e) => {
          e.stopPropagation();
          ctx.placePartNow(entry.type);
        });
        row.querySelector('[data-tray-del]').addEventListener('click', (e) => {
          e.stopPropagation();
          animateTrayRowRemoval(entry.type, row);
        });
        shopTrayList.appendChild(row);
      });
    }

    workbenchTrayList.innerHTML = '';
    const filteredTray = appState.trayItems.filter((entry) => {
      const meta = PART_CATALOG.find((p) => p.type === entry.type);
      return meta && matchesLeftDockFilter(meta);
    });

    if (appState.trayItems.length === 0) {
      workbenchTrayList.innerHTML = `
        <div class="empty-msg" style="padding:8px 4px;">
          Your tray is empty. Click <strong>+ Parts Storage</strong> above to stage components.
        </div>
      `;
    } else if (filteredTray.length === 0) {
      workbenchTrayList.innerHTML = '<div class="empty-msg" style="padding:8px 4px;">No tray parts match filter.</div>';
    } else {
      filteredTray.forEach((entry) => {
        const meta = PART_CATALOG.find((p) => p.type === entry.type);
        if (!meta) return;
        const placedCount = appState.placedParts.filter((p) => p.type === entry.type).length;

        const card = document.createElement('div');
        card.className = `wb-tray-card ${ctx.lastAddedTrayType === entry.type ? 'is-entering' : ''}`;
        card.draggable = true;
        card.title = 'Click to place in center, or drag and drop onto the 3D scene (unlimited uses)';
        card.innerHTML = `
          ${ctx.buildThumbImgTag(entry.type, 'tray-item-thumb')}
          <div class="tray-item-info">
            <div class="tray-item-name">${meta.label}</div>
            <div class="tray-item-sub mono">${placedCount ? `${placedCount} in scene` : meta.mountBadge}</div>
          </div>
          <button class="hole-del-btn" title="Remove from Tray">×</button>
        `;

        card.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/breadbox-part', entry.type);
          e.dataTransfer.effectAllowed = 'copy';
        });

        card.addEventListener('click', (e) => {
          if (e.target.closest('.hole-del-btn')) return;
          actions.spawnPart(entry.type);
        });

        card.querySelector('.hole-del-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          animateTrayRowRemoval(entry.type, card);
        });

        workbenchTrayList.appendChild(card);
      });
    }

    renderFavoritesUIs();

    const neededTypes = [
      ...appState.trayItems.map((t) => t.type),
      ...(Array.isArray(appState.favoriteParts) ? appState.favoriteParts : []),
    ];
    if (neededTypes.length > 0) {
      actions.ensureThumbnailsStarted?.(neededTypes);
    }
  }

  function addToTray(type) {
    if (!ctx.isInTray(type)) {
      appState.trayItems.push({ type });
      ctx.lastAddedTrayType = type;
    }
    renderTrayUIs();
    ctx.lastAddedTrayType = null;
    syncShopCardsTrayState();
    ctx.renderInspector(false);
  }

  function removeFromTray(type) {
    appState.trayItems = appState.trayItems.filter((t) => t.type !== type);
    renderTrayUIs();
    syncShopCardsTrayState();
    ctx.renderInspector(false);
  }

  function animateTrayRowRemoval(type, rowEl) {
    if (!rowEl) {
      removeFromTray(type);
      return;
    }
    rowEl.classList.add('is-removing');
    setTimeout(() => {
      removeFromTray(type);
    }, 150);
  }

  function toggleTray(type) {
    if (ctx.isInTray(type)) {
      removeFromTray(type);
    } else {
      addToTray(type);
    }
  }

  function clearTray() {
    appState.trayItems = [];
    renderTrayUIs();
    syncShopCardsTrayState();
    ctx.renderInspector(false);
  }

  return {
    addToTray,
    removeFromTray,
    toggleTray,
    clearTray,
    renderTrayUIs,
    renderFavoritesUIs,
    syncShopCardsTrayState,
    animateTrayRowRemoval,
  };
}