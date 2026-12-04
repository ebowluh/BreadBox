import { PART_CATALOG, CATEGORY_PASTELS } from '../parts/index.js';
import { starSvg } from './shopController.js';

export function createShopInspector(ctx) {
  const shopInspectorBody = document.getElementById('shopInspectorBody');
  const shopInspCatTag = document.getElementById('shopInspCatTag');

  function renderInspector(animateSwap = false) {
    if (!shopInspectorBody) return;
    const item = PART_CATALOG.find((p) => p.type === ctx.inspectedType);
    if (!item) {
      shopInspCatTag?.classList.add('hidden');
      shopInspectorBody.innerHTML =
        '<div class="empty-msg">Click any part card to inspect full specifications and dimensions.</div>';
      return;
    }

    const d = item.dims || {};
    const dimsStr =
      d.w && d.d && d.h
        ? `${Number(d.w).toFixed(1)} × ${Number(d.d).toFixed(1)} × ${Number(d.h).toFixed(1)} mm`
        : '--';
    const inTray = ctx.isInTray(item.type);
    const isFav = ctx.isFavorite ? ctx.isFavorite(item.type) : false;
    const pastel = CATEGORY_PASTELS[item.category] || '#d8c48a';

    if (shopInspCatTag) {
      shopInspCatTag.textContent = item.category.toUpperCase();
      shopInspCatTag.style.color = pastel;
      shopInspCatTag.classList.remove('hidden');
    }

    const specsHtml = Object.entries(item.specs || {})
      .map(
        ([k, v]) =>
          `<span class="insp-spec-k">${k}</span><span class="insp-spec-v mono">${v}</span>`
      )
      .join('');

    shopInspectorBody.innerHTML = `
      <div class="insp-hero-row">
        ${ctx.buildThumbImgTag(item.type, 'insp-thumb', item.label)}
        <div class="insp-title-block">
          <div class="insp-title-row">
            <div class="insp-title">${item.label}</div>
            <button class="insp-fav-btn ${isFav ? 'is-fav' : ''}" type="button" data-insp-act="favorite" aria-pressed="${isFav ? 'true' : 'false'}" title="${isFav ? 'Remove from Favorites' : 'Add to Favorites'}">
              ${starSvg(isFav, 13)}
            </button>
          </div>
          <div class="insp-dims mono">${dimsStr}</div>
          <div class="insp-badges">
            <span class="part-tag ${item.mountable ? 'tag-lavender' : ''}">${item.mountBadge}</span>
            <span class="part-tag ${inTray ? 'tag-sage' : ''}">${inTray ? 'IN TRAY' : 'NOT IN TRAY'}</span>
          </div>
        </div>
      </div>

      <div class="insp-desc">${item.desc || 'No description available.'}</div>

      <div class="insp-spec-grid">
        <span class="insp-spec-k">Default Mount</span>
        <span class="insp-spec-v mono">${(item.defaultMount || 'base').toUpperCase()}</span>
        ${specsHtml}
      </div>

      <div class="insp-actions">
        <button class="btn ${inTray ? 'btn-sage' : ''}" data-insp-act="tray">
          ${inTray ? 'In Tray ✓' : 'Add to Tray'}
        </button>
        <button class="btn btn-peach" data-insp-act="place">Place Now</button>
      </div>
    `;

    if (animateSwap) {
      shopInspectorBody.classList.remove('is-swap-in');
      void shopInspectorBody.offsetWidth;
      shopInspectorBody.classList.add('is-swap-in');
    }

    shopInspectorBody.querySelector('[data-insp-act="favorite"]')?.addEventListener('click', () => {
      ctx.toggleFavorite?.(item.type);
    });
    shopInspectorBody.querySelector('[data-insp-act="tray"]').addEventListener('click', () => {
      ctx.toggleTray(item.type);
    });
    shopInspectorBody.querySelector('[data-insp-act="place"]').addEventListener('click', () => {
      ctx.placePartNow(item.type);
    });
  }

  function selectInspectedPart(type) {
    const changed = ctx.inspectedType !== type;
    ctx.inspectedType = type;
    document.querySelectorAll('.shop-card').forEach((card) => {
      card.classList.toggle('is-selected', card.dataset.partType === type);
    });
    renderInspector(changed);
  }

  return { renderInspector, selectInspectedPart };
}