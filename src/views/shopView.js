(() => {
  const stage = document.getElementById('viewStage');
  if (!stage) return;

  stage.insertAdjacentHTML(
    'beforeend',
    `
    <main id="view-shop" class="app-view">
      <div id="storageSubbar" class="wb-subbar storage-subbar">
        <div class="wb-subbar-group storage-search-group">
          <span class="subbar-label">Search</span>
          <div class="shop-search-wrap">
            <input id="partSearchInput" type="search" placeholder="Search cases, boards, displays, pins, specs..." />
          </div>
        </div>

        <div class="wb-subbar-group">
          <span class="subbar-label">Filter</span>
          <div id="shopQuickFilters" class="seg-group">
            <button class="tool-btn active" data-quick-filter="all">All</button>
            <button class="tool-btn" data-quick-filter="tray">In Tray</button>
            <button class="tool-btn" data-quick-filter="breadboard">Breadboard</button>
            <button class="tool-btn" data-quick-filter="mountable">Mountable</button>
            <button class="tool-btn" data-quick-filter="usb_power">USB / Power</button>
          </div>
        </div>

        <div class="wb-subbar-group">
          <span class="subbar-label">Sort</span>
          <select id="shopSortSelect" class="topbar-select" title="Sort Hardware Catalog">
            <option value="default">Category (Grouped)</option>
            <option value="name">Name (A–Z)</option>
            <option value="size_asc">Footprint (Smallest)</option>
            <option value="size_desc">Footprint (Largest)</option>
          </select>
          <span class="shop-count-label mono">
            <strong id="catalogCount">0</strong> parts
          </span>
        </div>
      </div>

      <div class="shop-shell">
        <aside class="shop-departments">
          <div class="dock-tabs">
            <span class="dock-title">Storage Bins</span>
          </div>
          <div class="shop-bins-scroll">
            <div id="shopCategoryList" class="shop-cat-list"></div>
          </div>
        </aside>

        <section class="shop-main">
          <div id="shopCatalogContainer" class="shop-catalog-scroll"></div>
        </section>

        <aside class="shop-right-dock">
          <div class="shop-inspector-pane">
            <div class="dock-tabs">
              <span class="dock-title">Component Inspector</span>
              <span id="shopInspCatTag" class="part-tag tag-sand hidden">PART</span>
            </div>
            <div id="shopInspectorBody" class="shop-inspector-scroll">
              <div class="empty-msg">Click any part card to inspect full specifications and dimensions.</div>
            </div>
          </div>

          <div class="shop-tray-pane">
            <div class="dock-tabs">
              <span class="dock-title">Parts Tray</span>
              <span class="outliner-counts mono"><span id="shopTrayCount">0</span> staged</span>
              <button id="btnClearTrayShop" class="mini-btn" title="Clear Tray">Clear</button>
            </div>

            <div id="shopTrayList" class="tray-list">
              <div class="empty-msg">Stage parts from storage to reuse them in the Workbench.</div>
            </div>

            <div class="tray-footer">
              <button id="btnShopGoWorkbench" class="btn btn-sage" style="width: 100%; padding: 8px 12px;">
                Open Workbench
              </button>
            </div>
          </div>
        </aside>
      </div>
    </main>
    `
  );
})();