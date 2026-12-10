// src/views/workbenchViewport.js
(() => {
  const workspace = document.getElementById('workspace');
  if (!workspace) return;

  workspace.innerHTML = `
    <aside id="left-dock" class="dock dock-left">
      <button id="btnPopoutLeft" class="left-popout-tab" type="button" aria-expanded="true" title="Pull Out / Tuck Parts Tray &amp; Favorites">
        <span class="popout-tab-arrow" aria-hidden="true">◀</span>
        <span class="popout-tab-label">Parts</span>
        <span id="popoutLeftCount" class="popout-tab-badge mono hidden">0</span>
      </button>

      <div class="left-drawer-body">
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
          <button id="btnCollapseLeft" class="dock-collapse-btn" title="Tuck Parts Dock">◀</button>
        </div>

        <div class="left-dock-toolbar">
          <input id="leftDockSearchInput" class="left-dock-search" type="search" placeholder="Filter tray &amp; favorites..." />
          <button id="btnWorkbenchOpenShop" class="btn btn-peach left-dock-add-btn" type="button" title="Browse Parts Storage to stage or add parts">
            + Parts Storage
          </button>
        </div>

        <div id="left-tab-tray" class="left-tab-content active">
          <div class="dock-scroll">
            <div id="workbenchTrayList" class="wb-tray-list"></div>
          </div>
        </div>

        <div id="left-tab-favorites" class="left-tab-content">
          <div class="dock-scroll">
            <div id="workbenchFavoritesList" class="wb-tray-list"></div>
          </div>
        </div>
      </div>
    </aside>

    <div class="wb-center-col">
      <div id="wbPinnedOptionsBar" class="wb-pinned-bar hidden" aria-label="Pinned Quick Options">
        <div id="wbPinnedItems" class="wb-pinned-items"></div>
      </div>

      <section id="viewport-wrap">
        <div id="viewport"></div>

        <div id="portTooltip" class="port-tooltip hidden"></div>

        <div id="viewportDropOverlay" class="viewport-drop-hint hidden">
          Drop to place inside workbench
        </div>

        <div id="wbEmptyQuickStart" class="wb-empty-quickstart hidden" aria-label="Quick Start Workbench">
          <div class="wb-qs-head">
            <div>
              <div class="wb-qs-kicker mono">WORKBENCH QUICK START</div>
              <h3>Start a Cyberdeck or Circuit</h3>
            </div>
            <button id="btnDismissEmptyQuickStart" class="port-popup-close" type="button" title="Hide quick start card">×</button>
          </div>
          <p class="wb-qs-sub">
            Pick an enclosure to test-fit inside, stage hardware from Parts Storage, or load the wired example build to explore.
          </p>
          <div class="wb-qs-actions">
            <button id="btnQuickPickCase" class="btn btn-sand" type="button">1. Pick Enclosure</button>
            <button id="btnQuickOpenShop" class="btn btn-sage" type="button">2. Browse Parts</button>
            <button id="btnQuickLoadExample" class="btn btn-peach" type="button">Load Example Build</button>
          </div>
          <div class="wb-qs-hint mono">
            Tip: Click any 3D port to wire · Right-click for snap &amp; actions · Press <strong>?</strong> for shortcuts
          </div>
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

        <div id="vpBottomDock" class="vp-bottom-dock" aria-label="Workbench Controls Strip">
          <button id="btnPopoutBottom" class="bottom-popout-tab" type="button" aria-expanded="true" title="Hide / Show Viewport Controls">
            <span class="popout-tab-arrow" aria-hidden="true">▼</span>
            <span class="bottom-popout-label">Controls</span>
          </button>

          <div class="vp-bottom-bar">
            <div id="vpToolRail" class="vp-bottom-group" aria-label="Workbench Tools">
              <button id="btnRailTranslate" class="rail-btn active" title="Move Tool (W)">
                <svg viewBox="0 0 18 18" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 2v14M2 9h14M9 2L6.8 4.2M9 2l2.2 2.2M9 16l-2.2-2.2M9 16l2.2-2.2M2 9l2.2-2.2M2 9l2.2 2.2M16 9l-2.2-2.2M16 9l-2.2 2.2" />
                </svg>
                <span>Move</span>
                <kbd class="rail-kbd">W</kbd>
              </button>
              <button id="btnRailRotate" class="rail-btn" title="Rotate Tool (E)">
                <svg viewBox="0 0 18 18" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14.5 7.5A5.8 5.8 0 1 0 14 12.2" />
                  <path d="M15 4v3.8h-3.8" />
                </svg>
                <span>Rotate</span>
                <kbd class="rail-kbd">E</kbd>
              </button>
              <button id="btnRailHole" class="rail-btn" title="Cut Rectangular Hole (H)">
                <svg viewBox="0 0 18 18" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" />
                  <rect x="6" y="6" width="6" height="6" stroke-dasharray="1.8 1.5" />
                </svg>
                <span>Cut</span>
                <kbd class="rail-kbd">H</kbd>
              </button>
              <button id="btnRailMeasure" class="rail-btn" title="3D Point-to-Point Measure (M)">
                <svg viewBox="0 0 18 18" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 13.5L13.5 3l2 2L5 15.5z" />
                  <path d="M6.5 10l1.2 1.2M9 7.5l1.2 1.2M11.5 5l1.2 1.2" />
                </svg>
                <span>Measure</span>
                <kbd class="rail-kbd">M</kbd>
              </button>
            </div>

            <span class="vp-dock-sep" aria-hidden="true"></span>

            <div id="vpQuickHud" class="vp-bottom-group mono" aria-label="Power and Grid Controls">
              <button id="btnRailPowerSim" class="vp-hud-pill btn-active" type="button" title="Toggle Live DC Power Simulation (Volts=Speed, Watts=Color)">
                <svg viewBox="0 0 18 18" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M10.2 2.2L4.5 10h4.3l-1 5.8L13.5 8H9.2z" />
                </svg>
                <span id="hudPowerSimLabel">Power: ON</span>
              </button>
              <button id="btnRailXrayFlow" class="vp-hud-pill btn-active" type="button" title="Toggle Fiber-Optic X-Ray Wires &amp; Breadboard Copper Rails">
                <svg viewBox="0 0 18 18" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2.2 9s2.7-4.5 6.8-4.5S15.8 9 15.8 9s-2.7 4.5-6.8 4.5S2.2 9 2.2 9z" />
                  <circle cx="9" cy="9" r="2" />
                </svg>
                <span id="hudXrayFlowLabel">X-Ray: ON</span>
              </button>
              <button id="hudSnapBtn" class="vp-hud-pill" type="button" title="Cycle Snap Increment (1mm / 2.54mm / 5mm / Off)">Snap: 1mm</button>
              <button id="hudSpaceBtn" class="vp-hud-pill" type="button" title="Toggle Local / World Orientation (X)">Local</button>
              <button id="hudHelpBtn" class="vp-hud-pill vp-hud-help" type="button" title="Shortcuts &amp; Quick Guide (?)">? Help</button>
            </div>

            <span class="vp-dock-sep" aria-hidden="true"></span>

            <div id="vpAxisCluster" class="vp-bottom-group" aria-label="Camera Orientation">
              <button id="btnRailFocus" class="axis-btn axis-cam-btn" title="Focus Selected Part or Frame Build (.)">Focus</button>
              <button id="btnRailFly" class="axis-btn axis-cam-btn" title="Toggle WASD Fly Navigation (F)">Fly</button>
              <span class="axis-sep" aria-hidden="true"></span>
              <button id="btnCamTop" class="axis-btn axis-y" title="Top View (+Y)">Top</button>
              <button id="btnCamFront" class="axis-btn axis-z" title="Front View (+Z)">Front</button>
              <button id="btnCamSide" class="axis-btn axis-x" title="Side View (+X)">Side</button>
              <button id="btnCamIso" class="axis-btn axis-iso" title="Isometric 3D View">Iso</button>
            </div>
          </div>
        </div>

        <aside id="right-dock" class="dock-right-popouts" aria-label="Outliner and Inspector Drawers"></aside>
      </section>
    </div>
  `;
})();