// src/views/settingsView.js
(() => {
  const stage = document.getElementById('viewStage');
  if (!stage) return;

  stage.insertAdjacentHTML(
    'beforeend',
    `
    <section id="view-settings" class="app-view" aria-label="Application Settings">
      <div id="settingsSubbar" class="settings-subbar">
        <div class="settings-subbar-left">
          <span class="settings-subbar-title">Settings</span>
          <div class="settings-search-wrap">
            <input
              id="settingsSearchInput"
              class="settings-search-input"
              type="text"
              placeholder="Filter settings &amp; keybinds..."
              autocomplete="off"
            />
          </div>
        </div>
        <div class="settings-subbar-right">
          <span id="settingsSaveBadge" class="settings-saved-pill">Saved on device</span>
          <button id="btnResetAllSettings" class="btn btn-ghost-danger" type="button">Reset to Defaults</button>
        </div>
      </div>

      <div class="settings-layout">
        <aside class="settings-sidebar" aria-label="Settings Categories">
          <div class="settings-nav-list">
            <button class="settings-nav-btn active" type="button" data-settings-cat="all">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
              </svg>
              <span>All Settings</span>
            </button>
            <button class="settings-nav-btn" type="button" data-settings-cat="startup">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 2.2v3.6M4.3 4.3a5.2 5.2 0 1 0 7.4 0" />
              </svg>
              <span>Startup &amp; Motion</span>
            </button>
            <button class="settings-nav-btn" type="button" data-settings-cat="theme">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="8" cy="8" r="5.5" />
                <circle cx="6.2" cy="6.6" r="0.8" fill="currentColor" />
                <circle cx="9.8" cy="6.6" r="0.8" fill="currentColor" />
                <circle cx="8" cy="10" r="0.8" fill="currentColor" />
              </svg>
              <span>Theme &amp; Backgrounds</span>
            </button>
            <button class="settings-nav-btn" type="button" data-settings-cat="graphics">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 2L13.5 5v6L8 14l-5.5-3V5L8 2z" />
              </svg>
              <span>Graphics Quality</span>
            </button>
            <button class="settings-nav-btn" type="button" data-settings-cat="server">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2.5" y="2.5" width="11" height="4.5" rx="1" />
                <rect x="2.5" y="9" width="11" height="4.5" rx="1" />
              </svg>
              <span>Session, Saves &amp; Server</span>
            </button>
            <button class="settings-nav-btn" type="button" data-settings-cat="keybinds">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <rect x="1.8" y="4" width="12.4" height="8" rx="1.4" />
                <path d="M4.5 7h1.2M7.4 7h1.2M10.3 7h1.2M5 9.6h6" />
              </svg>
              <span>Shortcuts &amp; Keybinds</span>
            </button>
            <button class="settings-nav-btn" type="button" data-settings-cat="about">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <circle cx="8" cy="8" r="5.8" />
                <path d="M8 7.3v3.5M8 5.2v.1" />
              </svg>
              <span>Updates &amp; App Info</span>
            </button>
          </div>

          <div class="settings-sidebar-footer">
            <div>BreadBox <strong id="settingsSidebarVersion" class="mono">v0.9.1</strong></div>
            <span>Stored on disk in <code>./breadbox_data/</code></span>
          </div>
        </aside>

        <div class="settings-content">
          <div class="settings-content-inner">

            <!-- STARTUP & MOTION -->
            <section class="settings-section" data-settings-section="startup">
              <div class="settings-section-head">
                <div>
                  <h2>Startup &amp; Motion</h2>
                  <p>Boot curtain behavior and UI animation density across the app.</p>
                </div>
              </div>

              <div class="settings-row" data-search="skip intro boot curtain press any key startup">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Skip Startup Intro</div>
                  <div class="settings-row-desc">Bypass the boot loading screen and "Press Any Key" gate on startup. The Home 3D preview defers briefly so the interface stays responsive.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setSkipIntro" type="checkbox" />
                  </label>
                </div>
              </div>

              <div class="settings-row" data-search="reduced motion animations swipe transition fade">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Reduced Motion</div>
                  <div class="settings-row-desc">Minimize page swipe slides, accordion transitions, spring-back physics, and hero title animations across all views.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setReducedMotion" type="checkbox" />
                  </label>
                </div>
              </div>

              <div class="settings-row" data-search="pin topbar navigation header auto hide bar">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Pin Top Navigation Bar</div>
                  <div class="settings-row-desc">Keep the top bar (Home, Parts Storage, Workbench, Settings) always visible instead of auto-hiding to the top edge.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setPinTopbar" type="checkbox" />
                  </label>
                </div>
              </div>
            </section>

            <!-- THEME & BACKGROUNDS -->
            <section class="settings-section" data-settings-section="theme">
              <div class="settings-section-head">
                <div>
                  <h2>Color Theme &amp; Backgrounds</h2>
                  <p>Customize surface palette, highlight accent, and Home backdrop pattern.</p>
                </div>
              </div>

              <div class="settings-row" data-search="color theme palette dark charcoal obsidian olive espresso contrast">
                <div class="settings-row-meta" style="width:100%;">
                  <div class="settings-row-title" style="margin-bottom:6px;">Surface Theme</div>
                  <div id="setThemeGrid" class="theme-grid"></div>
                </div>
              </div>

              <div class="settings-row" data-search="accent color hex sand sage peach lavender mauve rose">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Accent Color</div>
                  <div class="settings-row-desc">Applies to active navigation tabs, focus borders, sliders, and wordmark highlights.</div>
                  <div id="setAccentRow" class="accent-chip-row" style="margin-top:6px;"></div>
                </div>
                <div class="settings-row-control">
                  <input id="setCustomAccentHex" class="accent-color-input" type="color" title="Pick custom accent hex color" />
                </div>
              </div>

              <div class="settings-row" data-search="home background type cross field coming soon">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Home Background Style</div>
                  <div class="settings-row-desc">Choose the procedural pattern rendered behind the Home overview. Additional styles are coming soon.</div>
                </div>
                <div class="settings-row-control">
                  <select id="setBgType" class="settings-select"></select>
                </div>
              </div>

              <div class="settings-row" data-search="background motion animated static freeze">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Background Motion</div>
                  <div class="settings-row-desc">Keep the background pattern gently waving with cursor repulsion, or lock it to a static render.</div>
                </div>
                <div class="settings-row-control">
                  <select id="setBgMotion" class="settings-select">
                    <option value="animated">Animated + Cursor Reactive</option>
                    <option value="static">Static Pattern</option>
                  </select>
                </div>
              </div>

              <div class="settings-row" data-search="background brightness opacity contrast intensity">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Background Contrast</div>
                  <div class="settings-row-desc">Adjust visibility strength of the Home background pattern.</div>
                </div>
                <div class="settings-row-control">
                  <div class="settings-range-wrap">
                    <input id="setBgIntensity" type="range" min="0.3" max="1.6" step="0.05" />
                    <span id="setBgIntensityVal" class="settings-range-val mono">100%</span>
                  </div>
                </div>
              </div>
            </section>

            <!-- GRAPHICS QUALITY -->
            <section class="settings-section" data-settings-section="graphics">
              <div class="settings-section-head">
                <div>
                  <h2>Workbench Graphics Quality</h2>
                  <p>Tune 3D viewport sharpness, shadows, hardware pin styling, and Home preview rendering.</p>
                </div>
              </div>

              <div class="settings-row" data-search="graphics quality preset low balanced high ultra">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Quality Preset</div>
                  <div id="setGfxSummary" class="settings-row-desc">Applies render resolution, shadow filtering, and live 3D Home preview quality.</div>
                </div>
                <div class="settings-row-control">
                  <select id="setGraphicsPreset" class="settings-select">
                    <option value="low">Low (Performance)</option>
                    <option value="balanced">Balanced</option>
                    <option value="high">High (Default)</option>
                    <option value="ultra">Ultra</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
              </div>

              <div class="settings-row" data-search="resolution scale dpr sharpness pixel ratio">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Viewport Render Scale</div>
                  <div class="settings-row-desc">Pixel density multiplier used by both the Workbench and Home 3D WebGL renderers.</div>
                </div>
                <div class="settings-row-control">
                  <select id="setRenderScale" class="settings-select">
                    <option value="0.75">0.75× (Low Power)</option>
                    <option value="1">1.0× (Native 1:1)</option>
                    <option value="1.25">1.25× (Crisp)</option>
                    <option value="1.5">1.5× (High)</option>
                    <option value="2">2.0× (Supersampled)</option>
                    <option value="2.5">2.5× (Max)</option>
                  </select>
                </div>
              </div>

              <div class="settings-row" data-search="shadows lighting pcf soft">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Real-Time Shadows</div>
                  <div class="settings-row-desc">Enable cast shadows in Desk environment and Source lighting mode.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setShadowsEnabled" type="checkbox" />
                  </label>
                </div>
              </div>

              <div class="settings-row" data-search="shadow quality soft standard">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Shadow Filtering</div>
                  <div class="settings-row-desc">Soft PCF filtering produces smoother edges at slightly higher GPU cost.</div>
                </div>
                <div class="settings-row-control">
                  <select id="setShadowQuality" class="settings-select">
                    <option value="soft">Soft (PCF Soft)</option>
                    <option value="standard">Standard (Crisp)</option>
                  </select>
                </div>
              </div>

              <div class="settings-row" data-search="home 3d preview showcase disable">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Live Home 3D Preview</div>
                  <div class="settings-row-desc">Render the interactive <code>home.json</code> cyberdeck preview on the Home page.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setHomePreviewEnabled" type="checkbox" />
                  </label>
                </div>
              </div>

              <div class="settings-row" data-search="colored pins silver gpio header signals realistic">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Signal-Colored Header Pins</div>
                  <div class="settings-row-desc">Color-code GPIO/header pins by electrical role (5V, 3.3V, GND, I2C, SPI) instead of realistic plated silver pins. Also available in Workbench Scene tab.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setColoredPins" type="checkbox" />
                  </label>
                </div>
              </div>
            </section>

            <!-- SESSION, SAVES & LOCAL SERVER -->
            <section class="settings-section" data-settings-section="server">
              <div class="settings-section-head">
                <div>
                  <h2>Session Restore, Saves &amp; Local Server</h2>
                  <p>Everything persists directly on disk inside <code>./breadbox_data/</code> (no browser cache).</p>
                </div>
              </div>

              <div class="settings-row" data-search="restore session startup reopen resume build">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Restore Full Session on Startup</div>
                  <div class="settings-row-desc">Automatically save and reload your exact placed parts, enclosures, cables, and active project when refreshing or reopening BreadBox.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setRestoreSession" type="checkbox" />
                  </label>
                </div>
              </div>

              <div class="settings-row" data-search="startup page default home resume last page">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Startup Page</div>
                  <div class="settings-row-desc">Choose whether refreshing opens your last active tab or returns to Home while keeping your Workbench build loaded.</div>
                </div>
                <div class="settings-row-control">
                  <select id="setStartupPageMode" class="settings-select">
                    <option value="last_page">Resume Last Page (Default)</option>
                    <option value="always_home">Always Open Home First</option>
                  </select>
                </div>
              </div>

              <div class="settings-row" data-search="restore camera angle position orbit fly">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Save &amp; Restore Camera Angle</div>
                  <div class="settings-row-desc">Remember your exact 3D camera position, target, Orbit/Fly mode, and fly speed across reloads.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setRestoreCamera" type="checkbox" />
                  </label>
                </div>
              </div>

              <div class="settings-row" data-search="restore parts tray saved">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Save &amp; Restore Parts Tray</div>
                  <div class="settings-row-desc">Keep your staged Parts Tray items persisted in <code>./breadbox_data/session.json</code>.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setRestoreTray" type="checkbox" />
                  </label>
                </div>
              </div>

              <div class="settings-row" data-search="restore ui state docks tabs filters">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Save &amp; Restore Open Panels &amp; Filters</div>
                  <div class="settings-row-desc">Remember collapsed docks, active inspector tabs, Parts Storage filters, and Home Outliner state.</div>
                </div>
                <div class="settings-row-control">
                  <label class="toggle-row">
                    <input id="setRestoreUiState" type="checkbox" />
                  </label>
                </div>
              </div>

              <div class="settings-row" data-search="session file disk breadbox_data clear save now">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Live Session Data</div>
                  <div id="setDataFolderNote" class="settings-row-desc">Saved continuously to <code>./breadbox_data/session.json</code>.</div>
                </div>
                <div class="settings-row-control">
                  <button id="btnSaveSessionNow" class="btn btn-sage" type="button" style="flex:0 0 auto;">Save Session Now</button>
                  <button id="btnClearSessionData" class="btn btn-ghost-danger" type="button" style="flex:0 0 auto;">Clear Session</button>
                </div>
              </div>

              <div class="settings-row" data-search="autosave interval timer save debounce">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Project Auto-Save Interval</div>
                  <div class="settings-row-desc">Delay after an edit before writing <code>./saves/_autosave.json</code>.</div>
                </div>
                <div class="settings-row-control">
                  <select id="setAutosaveInterval" class="settings-select"></select>
                </div>
              </div>

              <div class="settings-row" data-search="localhost port server.py config 8123">
                <div class="settings-row-meta">
                  <div class="settings-row-title">Localhost Server Port</div>
                  <div id="setPortStatusNote" class="settings-row-desc">Saved to <code>./breadbox_data/server_config.json</code> for <code>server.py</code> &amp; <code>_server.bat</code> (restart server to bind a new port).</div>
                </div>
                <div class="settings-row-control">
                  <div class="settings-port-wrap">
                    <input id="setServerPort" class="settings-port-input" type="number" min="1024" max="65535" step="1" />
                    <button id="btnSaveServerPort" class="btn btn-sand" type="button">Apply Port</button>
                  </div>
                </div>
              </div>
            </section>

            <!-- KEYBINDINGS -->
            <section class="settings-section" data-settings-section="keybinds">
              <div class="settings-section-head">
                <div>
                  <h2>Shortcuts &amp; Custom Keybindings</h2>
                  <p>Click any binding pill and press a new key combination. Press <kbd class="mono">Esc</kbd> to cancel recording.</p>
                </div>
                <button id="btnResetAllKeybinds" class="btn" type="button" style="flex:0 0 auto;">Reset Keybinds</button>
              </div>

              <div id="setKeybindsContainer" class="keybind-groups"></div>
            </section>

            <!-- UPDATES & APP INFO -->
            <section class="settings-section" data-settings-section="about">
              <div class="settings-section-head">
                <div>
                  <h2>Updates &amp; App Info</h2>
                  <p>Check for newer BreadBox releases and inspect runtime environment details.</p>
                </div>
              </div>

              <div class="settings-row" data-search="update check latest version github repo release">
                <div class="settings-row-meta">
                  <div class="settings-row-title">GitHub Repository Slug</div>
                  <div class="settings-row-desc">Target repository (<code>owner/repo</code>) checked for latest releases.</div>
                </div>
                <div class="settings-row-control">
                  <input id="setUpdateRepo" type="text" class="settings-select mono" placeholder="ebowluh/BreadBox" />
                </div>
              </div>

              <div class="update-status-box">
                <div id="setUpdateStatusText" class="update-status-text">
                  Running BreadBox <strong class="mono">v0.9.1</strong>. Click Check Latest Version to compare against the latest release.
                </div>
                <div style="display:flex; gap:8px; align-items:center;">
                  <button id="btnInstallUpdate" class="btn btn-sage hidden" type="button" style="flex:0 0 auto;">Install Update</button>
                  <a id="btnOpenReleasePage" class="btn hidden" href="#" target="_blank" rel="noopener noreferrer" style="text-decoration:none; flex:0 0 auto;">View on GitHub</a>
                  <button id="btnCheckUpdates" class="btn btn-sand" type="button" style="flex:0 0 auto;">Check Latest Version</button>
                </div>
              </div>

              <div id="setAppInfoGrid" class="info-kv-grid"></div>
            </section>

          </div>
        </div>
      </div>
    </section>
    `
  );
})();