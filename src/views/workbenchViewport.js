// src/views/workbenchViewport.js
(() => {
  const workspace = document.getElementById('workspace');
  if (!workspace) return;

  workspace.innerHTML = `
    <aside id="left-dock" class="dock dock-left">
      <div class="dock-tabs left-dock-tabs">
        <div class="left-tab-strip" role="tablist" aria-label="Left Dock Tabs">
          <button id="btnLeftTabTray" class="left-dock-tab active" type="button" data-left-tab="left-tab-tray" role="tab" aria-selected="true">
            <span>Tray</span>
            <span id="leftTrayCountBadge" class="left-tab-count mono hidden">0</span>
          </button>
          <button id="btnLeftTabFavorites" class="left-dock-tab" type="button" data-left-tab="left-tab-favorites" role="tab" aria-selected="false">
            <svg viewBox="0 0 14 14" width="11" height="11" fill="currentColor" aria-hidden="true">
              <path d="M7 1.1l1.76 3.57 3.94.57-2.85 2.78.67 3.92L7 10.09 3.48 11.94l.67-3.92L1.3 5.24l3.94-.57z" />
            </svg>
            <span>Favorites</span>
            <span id="leftFavCountBadge" class="left-tab-count mono hidden">0</span>
          </button>
        </div>
        <button id="btnCollapseLeft" class="dock-collapse-btn" title="Collapse Parts Dock">◀</button>
      </div>

      <div id="left-tab-tray" class="left-tab-content active">
        <div class="tray-workbench-head">
          <span class="hint" style="margin: 0;">Click or drag any staged part into 3D as many times as needed.</span>
          <button id="btnWorkbenchOpenShop" class="btn btn-peach" style="margin-top: 6px; width: 100%;">
            + Open Parts Storage
          </button>
        </div>

        <div class="dock-scroll">
          <div id="workbenchTrayList" class="wb-tray-list"></div>
        </div>
      </div>

      <div id="left-tab-favorites" class="left-tab-content">
        <div class="tray-workbench-head">
          <span class="hint" style="margin: 0;">Starred parts from Storage. Click or drag directly into 3D anytime.</span>
          <button id="btnWorkbenchFavOpenShop" class="btn btn-sand" style="margin-top: 6px; width: 100%;">
            Browse Parts Storage
          </button>
        </div>

        <div class="dock-scroll">
          <div id="workbenchFavoritesList" class="wb-tray-list"></div>
        </div>
      </div>
    </aside>

    <div class="wb-center-col">
      <div id="wbPinnedOptionsBar" class="wb-pinned-bar" aria-label="Pinned Quick Options">
        <div id="wbPinnedItems" class="wb-pinned-items"></div>
        <div class="wb-pinned-spacer"></div>
        <div id="wbPinnedExcavateSep" class="wb-pinned-sep hidden" aria-hidden="true"></div>
        <div class="wb-pinned-group">
          <button id="btnExcavateBuild" class="pinned-btn pinned-btn-danger" type="button" title="Clear all placed parts, enclosures, and cables from the workbench">Excavate</button>
        </div>
      </div>

      <section id="viewport-wrap">
        <button id="btnExpandLeft" class="dock-reopen dock-reopen-left hidden" title="Show Parts Tray &amp; Favorites">▶ Parts</button>

        <div id="viewport"></div>

        <div id="vpToolRail" class="vp-tool-rail" aria-label="Viewport Tools">
          <button id="btnRailTranslate" class="rail-btn active" title="Move Tool (W)">
            <svg viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 2v14M2 9h14M9 2L6.8 4.2M9 2l2.2 2.2M9 16l-2.2-2.2M9 16l2.2-2.2M2 9l2.2-2.2M2 9l2.2 2.2M16 9l-2.2-2.2M16 9l-2.2 2.2" />
            </svg>
          </button>
          <button id="btnRailRotate" class="rail-btn" title="Rotate Tool (E)">
            <svg viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14.5 7.5A5.8 5.8 0 1 0 14 12.2" />
              <path d="M15 4v3.8h-3.8" />
            </svg>
          </button>
          <div class="rail-sep"></div>
          <button id="btnRailHole" class="rail-btn" title="Cut Rectangular Hole (H)">
            <svg viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" />
              <rect x="6" y="6" width="6" height="6" stroke-dasharray="1.8 1.5" />
            </svg>
          </button>
          <button id="btnRailMeasure" class="rail-btn" title="3D Point-to-Point Measure (M)">
            <svg viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 13.5L13.5 3l2 2L5 15.5z" />
              <path d="M6.5 10l1.2 1.2M9 7.5l1.2 1.2M11.5 5l1.2 1.2" />
            </svg>
          </button>
          <div class="rail-sep"></div>
          <button id="btnRailFly" class="rail-btn" title="Toggle WASD Fly Navigation (F)">
            <svg viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2.5 9l13-5.5-4.5 12-2.6-4.1z" />
              <path d="M8.4 11.4L15.5 3.5" />
            </svg>
          </button>
          <button id="btnRailFocus" class="rail-btn" title="Focus Selected Part or Frame Build (.)">
            <svg viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 6.5V3h3.5M11.5 3H15v3.5M15 11.5V15h-3.5M6.5 15H3v-3.5" />
              <circle cx="9" cy="9" r="2.2" />
            </svg>
          </button>
          <div class="rail-sep"></div>
          <button id="btnRailPowerSim" class="rail-btn btn-active" title="Toggle Live DC Power Simulation (Volts=Speed, Watts=Color)">
            <svg viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10.2 2.2L4.5 10h4.3l-1 5.8L13.5 8H9.2z" />
            </svg>
          </button>
          <button id="btnRailXrayFlow" class="rail-btn btn-active" title="Toggle Fiber-Optic X-Ray Wires &amp; Breadboard Copper Rails">
            <svg viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2.2 9s2.7-4.5 6.8-4.5S15.8 9 15.8 9s-2.7 4.5-6.8 4.5S2.2 9 2.2 9z" />
              <circle cx="9" cy="9" r="2" />
            </svg>
          </button>
        </div>

        <div id="vpAxisCluster" class="vp-axis-cluster" aria-label="Camera Orientation">
          <div class="axis-triad-row">
            <button id="btnCamSide" class="axis-btn axis-x" title="Side View (+X)">X</button>
            <button id="btnCamTop" class="axis-btn axis-y" title="Top View (+Y)">Y</button>
            <button id="btnCamFront" class="axis-btn axis-z" title="Front View (+Z)">Z</button>
            <button id="btnCamIso" class="axis-btn axis-iso" title="Isometric Perspective">Iso</button>
          </div>
        </div>

        <div id="portTooltip" class="port-tooltip hidden"></div>

        <div id="viewportDropOverlay" class="viewport-drop-hint hidden">
          Drop to place inside workbench
        </div>

        <div class="vp-banner-stack">
          <div id="flyModeBanner" class="viewport-banner fly-banner hidden">
            <span><strong>Fly Mode:</strong> WASD Move · E/Space Up · Q/C Down · Shift Boost · Drag Look · Scroll Speed</span>
            <button id="btnExitFlyBanner" class="hud-btn">Orbit (F)</button>
          </div>

          <div id="holeStatusBanner" class="viewport-banner hidden">
            <span><strong>Cut Hole:</strong> Drag on surface (Shift = square)</span>
            <select id="holeTargetFilter" class="banner-select" title="Cut Hole Target Filter">
              <option value="auto">Target: Auto</option>
              <option value="acrylic">Acrylic Only</option>
              <option value="case">Case Only</option>
              <option value="liner">Liner Only</option>
            </select>
            <button id="btnExitHoleBanner" class="hud-btn">Done (Esc)</button>
          </div>

          <div id="measureBanner" class="viewport-banner measure-banner hidden">
            <span id="measureBannerText" class="mono">Measure: Click first point in 3D</span>
            <select id="measureUnitSelect" class="banner-select" title="Measure Units">
              <option value="all">mm / cm / in</option>
              <option value="mm">mm only</option>
              <option value="cm">cm only</option>
              <option value="in">in only</option>
            </select>
            <button id="btnClearMeasure" class="hud-btn">Done (Esc)</button>
          </div>

          <div id="cablePickBanner" class="cable-pick-banner hidden">
            <span id="cablePickBannerText"></span>
            <div id="bannerWireColors" class="banner-wire-colors hidden"></div>
            <button id="btnBannerRotateBB" class="hud-btn hidden">Rotate 90° (R)</button>
            <button id="btnBannerSkipWire" class="hud-btn hidden">Skip Wire</button>
            <button id="btnCancelCablePick" class="hud-btn">Cancel (Esc)</button>
          </div>
        </div>

        <div id="portCablePopup" class="port-cable-popup hidden">
          <div class="port-popup-header">
            <div class="port-popup-title-wrap">
              <span id="portCablePopupTitle" class="port-popup-title">Port</span>
              <span id="portCablePopupBadge" class="port-popup-badge">USB-C</span>
            </div>
            <button id="btnClosePortPopup" class="port-popup-close" title="Close (Esc)">×</button>
          </div>
          <div class="port-popup-sub">Select a cable for this port:</div>
          <div id="portCablePopupList" class="port-popup-list"></div>
        </div>

        <button id="btnExpandRight" class="dock-reopen dock-reopen-right hidden" title="Show Outliner &amp; Properties">Inspector ◀</button>
      </section>
    </div>

    <aside id="right-dock" class="dock dock-right"></aside>
  `;
})();