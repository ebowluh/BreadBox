// src/views/workbenchInspector.js
(() => {
  const rightDock = document.getElementById('right-dock');
  if (!rightDock) return;

  const pinSvg = `
    <svg viewBox="0 0 14 14" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 2.2h4l-.8 3.2 1.8 1.8v1.1H4V7.2l1.8-1.8z" />
      <path d="M7 8.3v4" />
    </svg>
  `;
  const pinBtn = (id) =>
    `<button class="pin-opt-btn" type="button" data-pin-id="${id}" title="Pin to Top Bar" aria-label="Pin option to top bar">${pinSvg}</button>`;

  rightDock.innerHTML = `
    <div id="rightOutlinerSlot" class="right-drawer-slot right-drawer-slot-top">
      <section id="rightOutlinerPane" class="right-popout-drawer right-outliner-pane" aria-label="Scene Outliner">
        <button id="btnPopoutOutliner" class="right-popout-tab right-popout-tab-top" type="button" aria-expanded="true" title="Pull Out / Tuck Outliner">
          <span class="popout-tab-arrow" aria-hidden="true">▶</span>
          <span class="popout-tab-label">Outliner</span>
          <span id="popoutOutlinerCount" class="popout-tab-badge mono">0P·0C</span>
        </button>

        <div class="right-drawer-body">
          <div class="dock-tabs">
            <span class="dock-title">Outliner</span>
            <button id="btnOutlinerAddCase" class="mini-btn hidden" title="Add an Enclosure / Case">+ Case</button>
            <span class="outliner-counts mono">
              <span id="partCount">0</span>P · <span id="cableCount">0</span>C
            </span>
            <button id="btnCollapseRight" class="dock-collapse-btn" type="button" title="Tuck Outliner">▶</button>
          </div>

          <div class="outliner-search-row">
            <input id="outlinerSearchInput" type="search" placeholder="Search parts..." />
            <div id="outlinerFilterTabs" class="outliner-filter-tabs" role="tablist" aria-label="Outliner Filter">
              <button class="outliner-filter-btn active" type="button" data-outliner-filter="parts">
                <span>Parts</span>
                <span id="outlinerPartsTabCount" class="outliner-tab-count mono">0</span>
              </button>
              <button class="outliner-filter-btn" type="button" data-outliner-filter="cables">
                <span>Cables</span>
                <span id="outlinerCablesTabCount" class="outliner-tab-count mono">0</span>
              </button>
            </div>
          </div>

          <div class="outliner-scroll">
            <div id="outlinerHardwareWrap">
              <div id="outlinerCaseSection" class="outliner-case-section hidden">
                <div class="outliner-group-label">Enclosure</div>
                <div id="outlinerCaseItem" class="part-item outliner-case-row">
                  <span id="outlinerCaseLabel" class="part-item-name">Enclosure</span>
                  <span class="part-item-controls" id="outlinerCaseControls">
                    <span class="part-tag tag-sky">CASE</span>
                  </span>
                </div>
              </div>

              <div id="scenePartsList" class="parts-list outliner-parts-list">
                <div class="empty-msg">No parts placed yet.</div>
              </div>
            </div>

            <div id="outlinerCablesWrap" class="hidden">
              <div id="cablesList" class="parts-list outliner-cables-list">
                <div class="empty-msg">Click any port or breadboard hole in 3D to route a wire.</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <div id="rightDrawersSplitter" class="right-drawers-splitter hidden" title="Drag to resize Outliner &amp; Properties"></div>

    <div id="rightInspectorSlot" class="right-drawer-slot right-drawer-slot-bottom">
      <section id="rightInspectorDrawer" class="right-popout-drawer right-inspector-pane" aria-label="Properties and Tools">
        <button id="btnPopoutInspector" class="right-popout-tab right-popout-tab-bottom" type="button" aria-expanded="true" title="Pull Out / Tuck Selected, Scene &amp; Tools">
          <span class="popout-tab-arrow" aria-hidden="true">▶</span>
          <span class="popout-tab-label">Properties</span>
          <span id="popoutInspectorBadge" class="popout-tab-dot hidden" aria-hidden="true"></span>
        </button>

        <div class="right-drawer-body">
          <nav class="inspector-top-tabs" aria-label="Inspector Sections">
            <button id="topTabSelected" class="insp-top-tab active" type="button" data-right-tab="inspector-selection" title="Selected Part, Hardware Options, or Cable">
              <span>Selected</span>
            </button>
            <button id="topTabScene" class="insp-top-tab" type="button" data-right-tab="inspector-scene" title="Environment, Grid, Lighting &amp; Camera">
              <span>Scene</span>
            </button>
            <button id="topTabTools" class="insp-top-tab" type="button" data-right-tab="inspector-tools" title="Fit Check, Power Sim &amp; BOM Export">
              <span>Check &amp; BOM</span>
              <span id="toolsFaultBadge" class="insp-fault-badge mono hidden">0</span>
            </button>
            <button id="btnCollapseInspectorDrawer" class="dock-collapse-btn insp-tuck-btn" type="button" title="Tuck Properties">▶</button>
          </nav>

      <div id="selectedSubTabs" class="insp-sub-tabs hidden" role="tablist" aria-label="Selected Part Tabs">
        <button class="insp-sub-tab active" type="button" data-right-tab="inspector-selection">Transform</button>
        <button class="insp-sub-tab" type="button" data-right-tab="inspector-hardware">
          <span>Options &amp; Ports</span>
          <span id="subTabPortsCount" class="insp-sub-count mono hidden">0</span>
          <span id="inspHardwareDot" class="insp-sub-dot hidden"></span>
        </button>
      </div>

      <div id="sceneSubTabs" class="insp-sub-tabs hidden" role="tablist" aria-label="Scene Sub-Tabs">
        <button class="insp-sub-tab active" type="button" data-scene-sub="env">Environment</button>
        <button class="insp-sub-tab" type="button" data-scene-sub="light">Lighting</button>
        <button class="insp-sub-tab" type="button" data-scene-sub="cam">Camera</button>
      </div>

      <div id="toolsSubTabs" class="insp-sub-tabs hidden" role="tablist" aria-label="Check &amp; BOM Sub-Tabs">
        <button class="insp-sub-tab active" type="button" data-tools-sub="fit">Fit &amp; Circuit</button>
        <button class="insp-sub-tab" type="button" data-tools-sub="power">Power Sim</button>
        <button class="insp-sub-tab" type="button" data-tools-sub="bom">Export BOM</button>
      </div>

      <div class="dock-scroll inspector-scroll">
        <!-- TAB 1: OBJECT TRANSFORM & PLACEMENT -->
        <div id="selectionEmptyHint" class="panel empty-inspector-hint">
          <h2>Nothing Selected</h2>
          <p class="hint" style="margin-top: 0; margin-bottom: 10px;">Click any part, cable, or port in the 3D view (or Outliner above) to edit or wire it. Hold Shift to multi-select.</p>
          <div class="btn-group">
            <button id="btnEmptyPickCase" class="btn btn-sand" type="button">Pick Case</button>
            <button id="btnEmptyGoScene" class="btn" type="button">Scene Setup</button>
            <button id="btnEmptyGoCheck" class="btn btn-sage" type="button">Run Check</button>
          </div>
        </div>

        <section id="multiSelectPanel" class="panel hidden">
          <div class="panel-head-row">
            <div class="panel-title-group">
              <h2>Multi-Selection</h2>
              <span id="multiSelectCountBadge" class="part-tag tag-sage">2 PARTS</span>
            </div>
            <button id="btnMultiFocus" class="mini-btn" type="button" title="Focus Camera on Selected Parts (.)">Focus</button>
          </div>

          <p class="hint" style="margin-top: 0; margin-bottom: 8px;">
            Shift+Click parts in 3D or the Outliner to add/remove. Drag the move gizmo to move all together.
          </p>

          <div id="multiSelectChips" class="multi-select-chips"></div>

          <div class="blender-prop-group" style="margin-top: 8px;">
            <div class="blender-prop-label">Align Centers &amp; Base</div>
            <div class="btn-group">
              <button id="btnAlignCenterX" class="btn btn-sky" type="button" title="Align all selected parts to shared X center">Align X</button>
              <button id="btnAlignCenterZ" class="btn btn-sky" type="button" title="Align all selected parts to shared Z center">Align Z</button>
              <button id="btnAlignBaseY" class="btn" type="button" title="Align bottoms to lowest Y">Align Y</button>
            </div>
          </div>

          <div class="btn-group" style="margin-top: 6px;">
            <button id="btnMultiResetRot" class="btn" type="button" title="Reset rotation of all selected parts to 0°">Reset Rot 0°</button>
            <button id="btnMultiDropFloor" class="btn" type="button" title="Drop all selected parts to mount floor">Drop Floor</button>
          </div>

          <div class="btn-group" style="margin-top: 6px;">
            <button id="btnMultiClearSel" class="btn" type="button">Clear</button>
            <button id="btnMultiDelete" class="btn btn-rose" type="button">Delete All</button>
          </div>
        </section>

        <section id="inspectorPanel" class="panel hidden">
          <div class="panel-head-row">
            <div class="panel-title-group">
              <h2>Transform</h2>
              <span id="partTypeBadge" class="part-tag tag-sage">PART</span>
            </div>
            <div class="panel-head-actions">
              <span id="partLockedBadge" class="part-tag tag-sand hidden">LOCKED</span>
              <button id="btnInspToggleHide" class="mini-btn" type="button" title="Hide / Show Selected Part">Hide</button>
              <button id="btnInspToggleLock" class="mini-btn" type="button" title="Lock / Unlock Selected Part">Lock</button>
              <button id="btnFocusPart" class="mini-btn" type="button" title="Focus Camera on Part (.)">Focus</button>
            </div>
          </div>

          <div id="partSimTelemetry" class="sim-telemetry-box hidden">
            <span id="partSimTelemetryText" class="sim-telemetry-text mono">0.00 V · 0.0 mA · 0.000 W</span>
            <button id="btnPartReplaceFried" class="mini-btn btn-rose hidden" type="button">Replace Part</button>
          </div>

          <button id="btnJumpHardwareTab" class="hw-jump-pill hidden" type="button">
            <span id="btnJumpHardwareText">Hardware &amp; Case Options</span>
            <span aria-hidden="true">→</span>
          </button>

          <div class="control-row">
            <div class="insp-label-pin-row">
              <label for="partNameInput">Name</label>
              ${pinBtn('part_rename')}
            </div>
            <input id="partNameInput" type="text" />
          </div>

          <div id="partMountRow" class="control-row">
            <label for="partMountSelect">Attached To</label>
            <select id="partMountSelect">
              <option value="world">World / Free (Floor Y=0)</option>
              <option value="base">Case Base (Bottom)</option>
              <option value="lid">Case Lid (Swings)</option>
            </select>
          </div>

          <div class="blender-prop-group">
            <div class="blender-prop-label">Location</div>
            <div class="blender-vec3">
              <label class="b-field"><span class="b-axis axis-x">X</span><input id="posX" type="number" step="1" /><span class="b-unit">mm</span></label>
              <label class="b-field"><span class="b-axis axis-y">Y</span><input id="posY" type="number" step="1" /><span class="b-unit">mm</span></label>
              <label class="b-field"><span class="b-axis axis-z">Z</span><input id="posZ" type="number" step="1" /><span class="b-unit">mm</span></label>
            </div>
          </div>

          <div class="blender-prop-group">
            <div class="blender-prop-label-row">
              <span class="blender-prop-label">Rotation</span>
              <span class="pin-inline-group">
                <button id="btnResetRotation" class="mini-btn" type="button" title="Reset Rotation to 0°">Reset 0°</button>
                ${pinBtn('part_reset_rot')}
              </span>
            </div>
            <div class="blender-vec3">
              <label class="b-field"><span class="b-axis axis-x">X</span><input id="rotX" type="number" step="5" /><span class="b-unit">°</span></label>
              <label class="b-field"><span class="b-axis axis-y">Y</span><input id="rotY" type="number" step="5" /><span class="b-unit">°</span></label>
              <label class="b-field"><span class="b-axis axis-z">Z</span><input id="rotZ" type="number" step="5" /><span class="b-unit">°</span></label>
            </div>
          </div>

          <div class="blender-prop-group">
            <div class="blender-prop-label">Dimensions</div>
            <div class="blender-vec3">
              <label class="b-field"><span class="b-axis">W</span><input id="dimPartW" type="number" step="0.5" min="2" /><span class="b-unit">mm</span></label>
              <label class="b-field"><span class="b-axis">D</span><input id="dimPartD" type="number" step="0.5" min="2" /><span class="b-unit">mm</span></label>
              <label class="b-field"><span class="b-axis">H</span><input id="dimPartH" type="number" step="0.5" min="1" /><span class="b-unit">mm</span></label>
            </div>
          </div>

          <div class="insp-action-sep" aria-hidden="true"></div>
          <div class="blender-prop-label">Quick Actions</div>
          <div class="btn-group">
            <button id="btnStackBelow" class="btn btn-sky">Stack on Surface Below</button>
          </div>
          <div class="btn-group" style="margin-top: 6px;">
            <div class="btn-pin-pair">
              <button id="btnDropFloor" class="btn">Drop to Floor</button>
              ${pinBtn('part_drop_floor')}
            </div>
            <div class="btn-pin-pair">
              <button id="btnCenterXZ" class="btn">Center X/Z</button>
              ${pinBtn('part_center_xz')}
            </div>
          </div>
          <div class="btn-group" style="margin-top: 6px;">
            <div class="btn-pin-pair">
              <button id="btnDuplicatePart" class="btn">Duplicate</button>
              ${pinBtn('part_duplicate')}
            </div>
            <div class="btn-pin-pair">
              <button id="btnDeletePart" class="btn btn-rose">Delete</button>
              ${pinBtn('part_delete')}
            </div>
          </div>
        </section>

        <!-- TAB 2: HARDWARE & CASE OPTIONS -->
        <div id="hardwareEmptyHint" class="panel empty-inspector-hint hidden">
          <h2>Hardware &amp; Case Options</h2>
          <p class="hint" style="margin-top: 0;">Select a part or enclosure to access its hardware-specific controls, pins, cutouts, or enclosure shading.</p>
        </div>

        <div id="hardwarePanel" class="hidden">
          <section class="panel hw-header-panel">
            <div class="panel-head-row" style="margin-bottom: 0;">
              <div>
                <h2>Hardware Options</h2>
                <div id="hwPartTitle" class="case-panel-title">Selected Part</div>
              </div>
              <span id="hwPartTag" class="part-tag tag-sand">PART</span>
            </div>
          </section>

          <div id="caseHardwareSection" class="hidden">
            <section class="panel">
              <div class="case-summary-head">
                <div>
                  <h2>Enclosure Settings</h2>
                  <div id="casePanelTitle" class="case-panel-title">Enclosure</div>
                </div>
                <button id="btnSwitchCasePanel" class="btn btn-sky" style="flex: 0 0 auto;">Change Case</button>
              </div>
              <p id="casePanelDesc" class="hint" style="margin-top: 4px; margin-bottom: 10px;"></p>

              <div class="control-row">
                <div class="insp-label-pin-row">
                  <label for="lidAngleSlider">
                    Lid Angle <span id="lidAngleVal" class="mono">95°</span>
                  </label>
                  ${pinBtn('case_lid')}
                </div>
                <input id="lidAngleSlider" type="range" min="0" max="115" step="1" value="95" />
                <div class="btn-group" style="margin-top: 4px;">
                  <button id="btnCloseLid" class="btn">Close (0°)</button>
                  <button id="btnOpenLid" class="btn btn-sand">Open (95°)</button>
                </div>
              </div>

              <div class="control-row">
                <div class="insp-label-pin-row">
                  <label for="viewModeSelect">Shell Shading</label>
                  ${pinBtn('case_shading')}
                </div>
                <select id="viewModeSelect">
                  <option value="clear" selected>Clear Shell (Outline)</option>
                  <option value="clear-no-outline">Clear (Clean)</option>
                  <option value="xray">X-Ray Ghost</option>
                  <option value="wire">Wireframe</option>
                </select>
              </div>

              <div class="toggle-pin-row">
                <label class="toggle-row">
                  <input id="chkRubberLiner" type="checkbox" checked />
                  <span>Protective Rubber Liner</span>
                </label>
                ${pinBtn('case_liner')}
              </div>
              <div class="toggle-pin-row">
                <label class="toggle-row">
                  <input id="chkClearanceBox" type="checkbox" />
                  <span>Show Usable Interior Bounds</span>
                </label>
                ${pinBtn('case_clearance')}
              </div>
            </section>

            <section class="panel readout-panel">
              <h2>Usable Interior Space</h2>
              <div class="readout-grid mono">
                <span>Width (X):</span><strong id="readWidth">--</strong>
                <span>Depth (Z):</span><strong id="readDepth">--</strong>
                <span>Base Height:</span><strong id="readBaseH">--</strong>
                <span>Lid Height:</span><strong id="readLidH">--</strong>
                <span>Total Height:</span><strong id="readTotalH">--</strong>
              </div>
            </section>

            <section class="panel">
              <div class="panel-head-row" style="margin-bottom: 6px;">
                <h2>Case Cutouts (<span id="caseHoleCount" class="mono">0</span>)</h2>
                <button id="btnClearCaseHoles" class="mini-btn btn-rose hidden">Clear All</button>
              </div>
              <div id="caseHolesList" class="parts-list">
                <div class="empty-msg">No holes cut yet (press H in viewport to cut).</div>
              </div>
            </section>
          </div>

          <div id="partHardwareSection" class="hidden">
            <div id="bbPluggedStatusBox" class="bb-socket-badge hidden">
              <div class="bb-socket-title">Seated in Breadboard Sockets (Y-Lift Only)</div>
              <div id="bbPluggedStatusText" class="bb-socket-sub mono"></div>
              <div class="control-row" style="margin-top: 6px; margin-bottom: 4px;">
                <label for="partPinLiftSlider">
                  Pin Height Lift <span id="partPinLiftVal" class="mono">0.0 mm</span>
                </label>
                <input id="partPinLiftSlider" type="range" min="0" max="22" step="0.5" value="0" />
              </div>
              <div class="btn-group" style="margin-top: 6px;">
                <button id="btnReplugBreadboard" class="btn btn-sky">Move / Re-plug</button>
                <button id="btnUnplugBreadboard" class="btn btn-rose">Unplug</button>
              </div>
            </div>

            <div id="breadboardPlugHelpers" class="panel context-panel hidden">
              <h2>Breadboard Insertion</h2>
              <p class="hint" style="margin-top: 0; margin-bottom: 8px;">Snap pins directly into any 2.54mm breadboard grid.</p>
              <button id="btnPlugToBreadboard" class="btn btn-sage" style="width: 100%;">
                Plug Pins Into Breadboard...
              </button>
            </div>

            <div id="breadboardHelpers" class="panel context-panel hidden">
              <h2>Breadboard Jumper Routing</h2>
              <p class="hint" style="margin-top: 0; margin-bottom: 8px;">Pick a wire color or hover any open breadboard socket in 3D.</p>
              <div class="btn-group">
                <select id="bbWireColorSelect">
                  <option value="dupont_red">Red (VCC)</option>
                  <option value="dupont_blk">Black (GND)</option>
                  <option value="dupont_yel">Yellow (Signal)</option>
                  <option value="dupont_grn">Green</option>
                  <option value="dupont_blu">Blue</option>
                  <option value="dupont_org">Orange</option>
                </select>
                <button id="btnRunBreadboardWire" class="btn btn-sage" style="flex: 0 0 auto;">Run Wire</button>
              </div>
            </div>

            <div id="ledHelpers" class="panel context-panel hidden">
              <h2>5mm LED Color</h2>
              <div class="preset-chips">
                <button class="chip-btn" data-led-color="#ef4444">Red</button>
                <button class="chip-btn" data-led-color="#22c55e">Grn</button>
                <button class="chip-btn" data-led-color="#3b82f6">Blu</button>
                <button class="chip-btn" data-led-color="#eab308">Yel</button>
                <button class="chip-btn" data-led-color="#f8fafc">Wht</button>
              </div>
            </div>

            <div id="resistorHelpers" class="panel context-panel hidden">
              <h2>Resistor Value (EIA Bands)</h2>
              <select id="resistorOhmsSelect">
                <option value="10">10 Ω (Brn-Blk-Blk-Gold)</option>
                <option value="47">47 Ω (Yel-Vio-Blk-Gold)</option>
                <option value="100">100 Ω (Brn-Blk-Brn-Gold)</option>
                <option value="220">220 Ω (Red-Red-Brn-Gold)</option>
                <option value="330">330 Ω (Org-Org-Brn-Gold)</option>
                <option value="470">470 Ω (Yel-Vio-Brn-Gold)</option>
                <option value="1k">1 kΩ (Brn-Blk-Red-Gold)</option>
                <option value="2.2k">2.2 kΩ (Red-Red-Red-Gold)</option>
                <option value="4.7k">4.7 kΩ (Yel-Vio-Red-Gold)</option>
                <option value="10k">10 kΩ (Brn-Blk-Org-Gold)</option>
                <option value="100k">100 kΩ (Brn-Blk-Yel-Gold)</option>
              </select>
            </div>

            <div id="switchHelpers" class="panel context-panel hidden">
              <h2>Rocker Power Switch</h2>
              <span id="switchStatusText" class="context-label">Rocker State: ON (Closed)</span>
              <button id="btnToggleMainSwitch" class="btn btn-rose" type="button" style="width: 100%;">Flip OFF</button>
            </div>

            <div id="tactSwitchHelpers" class="panel context-panel hidden">
              <h2>Tactile Push Button</h2>
              <span id="tactStatusText" class="context-label">Button: Normally Open</span>
              <div class="btn-group">
                <button id="btnHoldTactSwitch" class="btn btn-sand" type="button">Hold Push</button>
                <button id="btnLatchTactSwitch" class="btn btn-sage" type="button">Latch Closed</button>
              </div>
            </div>

            <div id="potentiometerHelpers" class="panel context-panel hidden">
              <h2>10kΩ Trim Potentiometer</h2>
              <div class="control-row" style="margin-bottom: 0;">
                <label for="potWiperSlider">
                  Wiper Split <span id="potWiperVal" class="mono">50% (5.0kΩ / 5.0kΩ)</span>
                </label>
                <input id="potWiperSlider" type="range" min="0" max="100" step="1" value="50" />
              </div>
            </div>

            <div id="computePowerHelpers" class="panel context-panel hidden">
              <h2>Board Power Status</h2>
              <span id="computePowerStatusText" class="context-label" style="margin-bottom: 0;">Unpowered (Connect 5V + GND)</span>
            </div>

            <div id="heatsinkHelpers" class="panel context-panel hidden">
              <h2>Pi 4B Cooling Mount &amp; GPIO</h2>
              <p class="hint" style="margin-top: 0; margin-bottom: 8px;">Snap onto the Raspberry Pi 4B SoC and auto-wire the 3 PWM fan leads.</p>
              <div class="btn-group">
                <button id="btnSnapHeatsinkPi" class="btn btn-lavender">Snap onto Pi 4B</button>
                <button id="btnWireHeatsinkPi" class="btn btn-lavender">Wire to GPIO</button>
              </div>
            </div>

            <div id="pi5CoolerHelpers" class="panel context-panel hidden">
              <h2>Pi 5 Cooler Mount &amp; PWM Fan</h2>
              <p class="hint" style="margin-top: 0; margin-bottom: 8px;">Snap onto Raspberry Pi 5 (60mm w/ bottom armor) and wire the 4-pin JST-SH PWM fan cable.</p>
              <div class="btn-group" style="margin-bottom: 6px;">
                <button id="btnSnapPi5Cooler" class="btn btn-lavender">Snap onto Pi 5</button>
                <button id="btnWirePi5Cooler" class="btn btn-lavender">Wire Fan to Pi 5</button>
              </div>
              <button id="btnTogglePi5ArmorBase" class="btn btn-sage" style="width: 100%; margin-bottom: 8px;">Remove Armor Bottom Case</button>
              <span id="pi5CoolerFanStatus" class="context-label">Fan Status: Unplugged</span>
              <button id="btnTogglePi5Fan" class="btn btn-sand" style="width: 100%;">Turn Fan ON</button>
            </div>

            <div id="batteryHelpers" class="panel context-panel hidden">
              <h2>BZ-717 Power Bank</h2>
              <span id="batteryPowerStatusText" class="context-label">USB Output: ON (5.05V)</span>
              <button id="btnToggleBatteryPower" class="btn btn-rose" type="button" style="width: 100%; margin-bottom: 6px;">Turn Output OFF</button>
              <button id="btnToggleBatteryCover" class="btn btn-sage" style="width: 100%;">Remove Rubber Port Cover</button>
            </div>

            <div id="aaHolderHelpers" class="panel context-panel hidden">
              <h2>Power Switch</h2>
              <span id="aaPowerStatusText" class="context-label">Power Switch: ON (3.0V)</span>
              <button id="btnToggleAaPower" class="btn btn-rose" style="width: 100%;">Turn OFF</button>
            </div>

            <div id="circleHelpers" class="panel context-panel hidden">
              <h2>Disc Appearance</h2>
              <div class="tweak-grid" style="margin-top: 0;">
                <label>Circle Color
                  <input id="partColorInput" type="color" value="#dfa88e" style="height: 28px; padding: 2px;" />
                </label>
                <label>Diameter (mm)
                  <input id="circleDiamInput" type="number" step="0.5" min="2" value="24" />
                </label>
              </div>
            </div>

            <div id="standoffHelpers" class="panel context-panel hidden">
              <h2>Standoff Height Presets (mm)</h2>
              <div class="preset-chips">
                <button class="chip-btn" data-h="15">15</button>
                <button class="chip-btn" data-h="20">20</button>
                <button class="chip-btn" data-h="25">25</button>
                <button class="chip-btn" data-h="30">30</button>
                <button class="chip-btn" data-h="35">35</button>
                <button class="chip-btn" data-h="40">40</button>
                <button class="chip-btn" data-h="45">45</button>
              </div>
            </div>

            <div id="acrylicHelpers" class="panel context-panel hidden">
              <h2>Acrylic Panel &amp; Cutouts</h2>
              <div class="control-row" style="margin-bottom: 8px;">
                <label for="acrylicRadiusInput">
                  Corner Radius <span id="acrylicRadiusVal" class="mono">8.0 mm</span>
                </label>
                <input id="acrylicRadiusInput" type="range" min="0" max="25" step="0.5" value="8" />
              </div>
              <div class="btn-group">
                <button id="btnSnapAcrylicStandoffs" class="btn btn-sand">Snap to Standoffs</button>
                <button id="btnFitAcrylicCase" class="btn">Fit Case Size</button>
              </div>
              <div class="panel-head-row" style="margin-top: 8px; margin-bottom: 2px;">
                <span class="hint" style="margin: 0;">Press <strong>H</strong> in viewport to cut holes.</span>
                <button id="btnClearAcrylicHoles" class="mini-btn btn-rose hidden">Clear Holes</button>
              </div>
              <div id="acrylicHolesList" class="holes-list"></div>
            </div>

            <div id="usbPlugHelpers" class="panel context-panel hidden">
              <h2>Direct USB Plug-In</h2>
              <div id="dongleConnectorRow" style="margin-bottom: 8px;">
                <span class="context-label">Dongle Plug Tip:</span>
                <div class="btn-group">
                  <button id="btnDongleUsbA" class="btn btn-sky">USB-A</button>
                  <button id="btnDongleUsbC" class="btn">USB-C</button>
                </div>
              </div>
              <label class="context-label" for="targetUsbPortSelect">Plug Directly Into Port:</label>
              <div class="btn-group">
                <select id="targetUsbPortSelect"></select>
                <button id="btnPlugIntoPort" class="btn btn-sky" style="flex: 0 0 auto;">Plug In</button>
              </div>
              <div class="btn-group" style="margin-top: 6px;">
                <button id="btnPickUsbC3D" class="btn btn-sky">Pick USB-C in 3D</button>
                <button id="btnPickUsbA3D" class="btn">Pick USB-A in 3D</button>
              </div>
            </div>

            <section id="partPortsSection" class="panel">
              <h2>Ports &amp; Connectors (<span id="partPortsCount" class="mono">0</span>)</h2>
              <div id="partPortsList" class="ports-summary-list">
                <div class="empty-msg">No connectors on this part.</div>
              </div>
            </section>
          </div>
        </div>

        <!-- TAB 3: CABLE PROPERTIES -->
        <section id="cableInspectorPanel" class="panel hidden">
          <h2>Cable Properties</h2>
          <div class="readout-grid mono" style="margin-bottom: 8px;">
            <span>Total Length:</span>
            <strong id="cableLengthReadout">--</strong>
          </div>

          <div class="control-row">
            <label for="cableNameInput">Label / Name</label>
            <input id="cableNameInput" type="text" placeholder="Optional wire label..." />
          </div>

          <div class="control-row">
            <div class="blender-prop-label-row">
              <label for="cableColorInput" style="margin-bottom: 0;">Jacket Color</label>
              <button id="btnResetCableColor" class="mini-btn" type="button" title="Reset to default wire color">Default</button>
            </div>
            <div class="cable-color-row">
              <div id="cableColorSwatches" class="cable-color-swatches"></div>
              <input id="cableColorInput" class="cable-color-picker" type="color" value="#dfa88e" title="Custom Cable Color" />
            </div>
          </div>

          <div id="cableHarnessHelpers" class="context-box hidden" style="margin-top: 0; margin-bottom: 8px;">
            <span id="cableHarnessLabel" class="context-label">4-Pin JST Splitter</span>
            <button id="btnDeleteHarness" class="btn btn-rose" style="width: 100%;">
              Delete Entire 4-Pin Harness
            </button>
          </div>

          <div class="cable-endpoints-box">
            <div class="cable-endpoint-row">
              <div class="cable-endpoint-info">
                <span class="cable-endpoint-tag">END A</span>
                <span id="cableEndALabel" class="cable-endpoint-name">--</span>
              </div>
              <button id="btnDetachEndA" class="mini-btn" type="button">Unplug A</button>
            </div>
            <div class="cable-endpoint-row">
              <div class="cable-endpoint-info">
                <span class="cable-endpoint-tag">END B</span>
                <span id="cableEndBLabel" class="cable-endpoint-name">--</span>
              </div>
              <button id="btnDetachEndB" class="mini-btn" type="button">Unplug B</button>
            </div>
          </div>

          <div id="cableFreeEndHelpers" class="context-box hidden" style="margin-top: 0; margin-bottom: 8px;">
            <span class="context-label">Floating Plug End (W: Move, E: Rotate):</span>
            <div class="btn-group" style="margin-bottom: 6px;">
              <button id="btnEditFreeUsbEnd" class="btn btn-sky">Move/Rotate Plug</button>
              <button id="btnEditCableBend" class="btn">Move Bend Node</button>
            </div>
            <button id="btnAttachFreeEnd" class="btn btn-sage" style="width: 100%;">
              Plug Floating End Into Port...
            </button>
          </div>

          <div class="blender-prop-group" style="margin-top: 4px; margin-bottom: 8px;">
            <div class="blender-prop-label-row">
              <span class="blender-prop-label">Bend Points</span>
              <span id="cableBendActiveLabel" class="mono" style="font-size: 10.5px; color: var(--pastel-sand);">Node 1 of 1</span>
            </div>
            <div class="btn-group" style="margin-bottom: 6px;">
              <button id="btnAddBendBefore" class="btn btn-sky" title="Insert a bend node before the selected node">+ Before</button>
              <button id="btnAddBendAfter" class="btn btn-sky" title="Insert a bend node after the selected node">+ After</button>
              <button id="btnRemoveBendPt" class="btn btn-rose" title="Remove currently selected bend node">- Remove</button>
            </div>
            <div class="btn-group">
              <button id="btnShortenCable" class="btn">Tighter</button>
              <button id="btnLengthenCable" class="btn">+Slack Loop</button>
            </div>
          </div>

          <div class="control-row">
            <label for="cablePlugLenInput">
              Plug Stick-Out <span id="cablePlugLenVal" class="mono">16 mm</span>
            </label>
            <input id="cablePlugLenInput" type="range" min="4" max="32" step="1" value="16" />
          </div>

          <div class="control-row">
            <label for="cableExitLeadInput">
              Wire Straight Before Turn <span id="cableExitLeadVal" class="mono">2 mm</span>
            </label>
            <input id="cableExitLeadInput" type="range" min="0" max="20" step="0.5" value="2" />
          </div>

          <button id="btnDeleteCable" class="btn btn-rose" style="width: 100%; margin-top: 4px;">
            Remove Cable
          </button>
        </section>

        <!-- TAB 4: SCENE, GRID, SNAP & LIGHTING -->
        <div id="sceneInspectorContainer" class="hidden">
          <div data-scene-panel="env" class="subtab-panel-stack">
            <section class="panel">
              <h2>Environment &amp; Grid</h2>

              <div class="control-row">
                <div class="insp-label-pin-row">
                  <label for="sceneEnvSelect">Backdrop</label>
                  ${pinBtn('scene_env')}
                </div>
                <select id="sceneEnvSelect">
                  <option value="void">Dark Void + Grid</option>
                  <option value="desk">Realistic Desk + ESD Work Mat</option>
                </select>
              </div>

              <div class="toggle-pin-row">
                <label class="toggle-row">
                  <input id="chkGrid" type="checkbox" checked />
                  <span>Show 10mm / 100mm Grid</span>
                </label>
                ${pinBtn('scene_grid')}
              </div>

              <div class="toggle-pin-row">
                <label class="toggle-row">
                  <input id="chkColoredPins" type="checkbox" />
                  <span>Signal-Colored Header Pins</span>
                </label>
                ${pinBtn('scene_colored_pins')}
              </div>
            </section>

            <section class="panel">
              <h2>Transform Gizmo</h2>

              <div class="control-row">
                <div class="insp-label-pin-row">
                  <label for="gizmoSpaceSelect">Orientation Space (X)</label>
                  ${pinBtn('scene_space')}
                </div>
                <select id="gizmoSpaceSelect">
                  <option value="local">Local</option>
                  <option value="world">Global (World)</option>
                </select>
              </div>

              <div class="control-row" style="margin-bottom: 0;">
                <div class="insp-label-pin-row">
                  <label for="gizmoSnapSelect">Snap Increment</label>
                  ${pinBtn('scene_snap')}
                </div>
                <select id="gizmoSnapSelect">
                  <option value="1">1 mm / 15°</option>
                  <option value="2.54">2.54 mm (BB) / 15°</option>
                  <option value="5">5 mm / 15°</option>
                  <option value="0">Smooth (Off)</option>
                </select>
              </div>
            </section>
          </div>

          <section class="panel hidden" data-scene-panel="light">
            <h2>Lighting</h2>

            <div class="control-row">
              <div class="insp-label-pin-row">
                <label for="sceneLightModeSelect">Lighting Mode</label>
                ${pinBtn('scene_light_mode')}
              </div>
              <select id="sceneLightModeSelect">
                <option value="full">Full (Studio Multi-Light)</option>
                <option value="source">Source (Single Overhead Lamp)</option>
              </select>
            </div>

            <div class="control-row" style="margin-bottom: 4px;">
              <label for="sceneLightIntensityInput">
                Brightness / Intensity <span id="sceneLightIntensityVal" class="mono">100%</span>
              </label>
              <input id="sceneLightIntensityInput" type="range" min="0.2" max="2.2" step="0.05" value="1" />
            </div>

            <div id="sceneSourceControls" class="context-box hidden" style="margin-top: 6px; margin-bottom: 0;">
              <span class="context-label">Overhead Source Lamp Angle</span>
              <div class="control-row" style="margin-bottom: 6px;">
                <label for="sceneSourceTiltInput">
                  Lamp Tilt Angle <span id="sceneSourceTiltVal" class="mono">24°</span>
                </label>
                <input id="sceneSourceTiltInput" type="range" min="0" max="70" step="1" value="24" />
              </div>
              <div class="control-row" style="margin-bottom: 0;">
                <label for="sceneSourceAzimuthInput">
                  Lamp Orbit Direction <span id="sceneSourceAzimuthVal" class="mono">38°</span>
                </label>
                <input id="sceneSourceAzimuthInput" type="range" min="0" max="360" step="2" value="38" />
              </div>
            </div>
          </section>

          <section class="panel hidden" data-scene-panel="cam">
            <h2>Camera Navigation</h2>

            <div class="control-row">
              <div class="insp-label-pin-row">
                <label for="sceneCamModeSelect">Navigation Mode</label>
                ${pinBtn('scene_cam_mode')}
              </div>
              <select id="sceneCamModeSelect">
                <option value="orbit">Orbit (Hold RMB + WASD to Fly)</option>
                <option value="fly">Fly Mode (WASD + Mouse Look)</option>
              </select>
            </div>

            <div class="control-row" style="margin-bottom: 0;">
              <label for="sceneFlySpeedInput">
                Fly Speed <span id="sceneFlySpeedVal" class="mono">220 mm/s</span>
              </label>
              <input id="sceneFlySpeedInput" type="range" min="40" max="800" step="10" value="220" />
            </div>
          </section>
        </div>

        <!-- TAB 5: LIVE POWER, FIT, ELECTRICAL CHECK & BOM -->
        <div id="toolsInspectorContainer" class="hidden">
          <section class="panel" data-tools-panel="fit">
            <h2>Fit &amp; Circuit Check</h2>
            <p class="hint" style="margin-top: 0; margin-bottom: 8px;">
              Checks enclosure clearances, part-vs-part overlaps, breadboard/wire shorts, 5V→3.3V hazards, missing shared ground, and floating cable ends.
            </p>
            <div class="btn-pin-pair" style="margin-bottom: 8px;">
              <button id="btnRunFitCheck" class="btn btn-sage">
                Run Fit &amp; Circuit Check
              </button>
              ${pinBtn('tools_fit_check')}
            </div>
            <div id="fitCheckResults" class="fit-results-list">
              <div class="empty-msg">Click above to inspect build clearances &amp; wiring safety.</div>
            </div>
          </section>

          <div data-tools-panel="power" class="subtab-panel-stack hidden">
            <section class="panel">
              <h2>Live Power &amp; X-Ray Flow</h2>
              <label class="toggle-row">
                <input id="chkSimPower" type="checkbox" checked />
                <span>Live DC Power Simulation</span>
              </label>
              <label class="toggle-row">
                <input id="chkSimXray" type="checkbox" checked />
                <span>Fiber-Optic X-Ray &amp; Copper Rails</span>
              </label>
              <div class="control-row" style="margin-top: 6px; margin-bottom: 0;">
                <label for="simFlowModeSelect">Current Flow Direction</label>
                <select id="simFlowModeSelect">
                  <option value="conventional">Conventional (+ → −)</option>
                  <option value="electron">Electron Flow (− → +)</option>
                </select>
              </div>
            </section>

            <section class="panel">
              <h2>Live DC Power Budget</h2>
              <div class="readout-grid mono" style="margin-bottom: 8px;">
                <span>Total Draw:</span><strong id="simTotalWatts">0.00 W</strong>
                <span>Current:</span><strong id="simTotalCurrent">0 mA</strong>
                <span>Active Sources:</span><strong id="simActiveSources">0</strong>
                <span>Faults:</span><strong id="simFaultCount">0</strong>
              </div>

              <div class="sim-watt-legend">
                <div class="sim-watt-bar"></div>
                <div class="sim-watt-labels mono">
                  <span>0V</span>
                  <span>0.05W</span>
                  <span>3W</span>
                  <span>15W</span>
                  <span>Fault</span>
                </div>
              </div>

              <label class="toggle-row" style="margin-top: 8px;">
                <input id="chkSimProtected" type="checkbox" />
                <span>Bench PSU Current-Limit (No Fry)</span>
              </label>

              <button id="btnResetFriedParts" class="btn btn-rose" type="button" style="width: 100%; margin-top: 6px;" disabled>
                Replace Fried Parts
              </button>
            </section>
          </div>

          <section class="panel hidden" data-tools-panel="bom">
            <h2>Bill of Materials (BOM)</h2>
            <p class="hint" style="margin-top: 0; margin-bottom: 8px;">
              Export a parts &amp; cable length sheet for your current workbench build.
            </p>
            <div class="btn-group">
              <div class="btn-pin-pair">
                <button id="btnExportBomCsv" class="btn btn-sand">Export .csv</button>
                ${pinBtn('tools_bom_csv')}
              </div>
              <div class="btn-pin-pair">
                <button id="btnExportBomTxt" class="btn">Export .txt</button>
                ${pinBtn('tools_bom_txt')}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
      </section>
    </div>
  `;
})();