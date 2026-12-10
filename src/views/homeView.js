(() => {
  const stage = document.getElementById('viewStage');
  if (!stage) return;

  stage.insertAdjacentHTML(
    'beforeend',
    `
    <main id="view-home" class="app-view active is-boot-intro">
      <div class="home-bg-layer" aria-hidden="true">
        <canvas id="homeCrossCanvas" class="home-bg-canvas"></canvas>
      </div>

      <div id="homeBootStage" class="boot-stage" aria-live="polite">
        <div id="homeBootGreeting" class="boot-greeting mono">
          <span>Initializing workbench for</span>
          <strong id="homeBootUsername">Builder</strong>
          <span class="meta-sep">·</span>
          <span class="boot-author">by ebowluh</span>
        </div>

        <div class="boot-gate-slot">
          <div id="homeBootProgressWrap" class="boot-progress-wrap">
            <div class="boot-progress-track">
              <div id="homeBootBarFill" class="boot-progress-fill"></div>
            </div>
            <div class="boot-progress-meta mono">
              <span id="homeBootStepLabel">Starting core modules...</span>
              <span id="homeBootPercent">0%</span>
            </div>
          </div>

          <button id="homeBootContinueBtn" class="boot-continue-prompt" type="button" tabindex="-1">
            <span class="boot-continue-main">PRESS ANY KEY TO CONTINUE</span>
            <span class="boot-continue-sub mono">or click anywhere to enter workbench</span>
          </button>
        </div>
      </div>

      <button id="btnHomeSwipeShop" class="home-side-cue home-side-cue-left" title="Swipe left to Parts Storage" aria-label="Go to Parts Storage">
        <svg class="home-side-cue-arrow" viewBox="0 0 16 28" width="13" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 4L3 14l9 10" />
        </svg>
        <span class="home-side-cue-label">Parts Storage</span>
      </button>

      <button id="btnHomeSwipeWorkbench" class="home-side-cue home-side-cue-right" title="Swipe right to Workbench" aria-label="Go to Workbench">
        <span class="home-side-cue-label">Workbench</span>
        <svg class="home-side-cue-arrow" viewBox="0 0 16 28" width="13" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 4l9 10-9 10" />
        </svg>
      </button>

      <button id="btnHomeScrollGuide" class="scroll-cue-btn" title="Scroll down for Guide &amp; FAQ" aria-label="Scroll down for Guide and FAQ">
        <span class="scroll-cue-label">Guide &amp; FAQ</span>
        <span class="scroll-cue-arrow-flip" aria-hidden="true">
          <svg class="scroll-cue-arrow" viewBox="0 0 28 16" width="22" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 3l10 10L24 3" />
          </svg>
        </span>
      </button>

      <div class="landing-shell">
        <section id="homeTopAnchor" class="landing-hero">
          <div class="landing-hero-header">
            <div class="landing-title-wrap">
              <h1 class="landing-title" aria-label="BreadBox"><span class="landing-title-bread" aria-hidden="true">Bread</span><span class="landing-title-box" aria-hidden="true">Box</span></h1>
            </div>

            <p class="landing-tagline">[&nbsp;&nbsp;&nbsp;Open Source&nbsp;&nbsp;&nbsp;&nbsp;&sdot;&nbsp;&nbsp;&nbsp;&nbsp;Free&nbsp;&nbsp;&nbsp;&nbsp;&sdot;&nbsp;&nbsp;&nbsp;&nbsp;Refined&nbsp;&nbsp;&nbsp;]</p>

            <p class="landing-subtitle">
              Test-fit millimeter-accurate enclosures, SBCs, displays, and 2.54mm breadboards in 3D.
              Route real port-to-port cables and check clearances locally before ordering hardware.
            </p>

            <div class="landing-cta-row">
              <button id="btnHomeGoWorkbench" class="btn btn-sage landing-cta-btn">Open Workbench</button>
              <button id="btnHomeOpenShop" class="btn landing-cta-btn">Browse Parts Storage</button>
            </div>

            <div class="landing-meta-line mono">
              <span>True-scale mm</span>
              <span class="meta-sep">·</span>
              <span>35+ hardware modules</span>
              <span class="meta-sep">·</span>
              <span>Local JSON saves</span>
            </div>
          </div>

          <div id="homeShowcaseFrame" class="showcase-frame" aria-label="Live 3D BreadBox Workbench Preview">
            <div class="showcase-chrome">
              <div class="showcase-chrome-left">
                <span class="showcase-win-marks" aria-hidden="true">
                  <i></i><i></i><i></i>
                </span>
                <span id="scChromeFile" class="showcase-file mono">home.json</span>
              </div>
              <div id="scChromeSpecs" class="showcase-chrome-center mono">
                <span>206 × 104 × 109 mm</span>
                <span class="meta-sep">·</span>
                <span>Lid 95°</span>
                <span class="meta-sep">·</span>
                <span>Live 3D</span>
              </div>
              <div class="showcase-chrome-right">
                <button
                  id="btnHomeShowcaseClose"
                  class="showcase-close-btn"
                  type="button"
                  title="Close preview"
                  aria-label="Close preview"
                >
                  <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                    <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
                  </svg>
                </button>
              </div>
            </div>

            <div class="showcase-body">
              <div id="homeShowcaseSidebar" class="showcase-sidebar" aria-hidden="true">
                <div class="showcase-sidebar-inner">
                  <div class="showcase-pane-title">Outliner</div>
                  <div id="homeShowcaseOutliner" class="showcase-outliner-list"></div>
                </div>
              </div>

              <div class="showcase-viewport">
                <button
                  id="btnToggleHomeOutliner"
                  class="showcase-outliner-tab"
                  type="button"
                  aria-expanded="false"
                  aria-controls="homeShowcaseSidebar"
                  title="Show Outliner"
                >
                  <svg class="showcase-tab-chevron" viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M4.5 2.5L8 6l-3.5 3.5" />
                  </svg>
                  <span>Outliner</span>
                </button>

                <div id="homePreviewCanvasHost" class="showcase-canvas-host is-loading"></div>

                <div id="homePreviewLoader" class="showcase-loader" aria-live="polite">
                  <span class="showcase-spinner" aria-hidden="true"></span>
                  <span class="showcase-loader-text mono">Loading 3D preview...</span>
                </div>

                <div class="showcase-triad mono" aria-hidden="true">
                  <span class="triad-x">X</span>
                  <span class="triad-y">Y</span>
                  <span class="triad-z">Z</span>
                </div>

                <div class="showcase-vp-hud mono">
                  <span>Orbit · Drag to Rotate · Scroll to Zoom</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="homeGuideSection" class="landing-guide">
          <div class="guide-block">
            <div class="guide-header">
              <h3>How BreadBox Works</h3>
              <p>From staging parts to wiring up a complete cyberdeck in four steps.</p>
            </div>

            <div class="guide-steps-grid">
              <article class="guide-card accent-sage">
                <div class="guide-step-num mono">01</div>
                <h4>Stage Parts in Storage</h4>
                <p>Open <strong>Parts Storage</strong> to browse enclosures, SBCs, displays, batteries, antennas, and breadboard parts. Add what you need to your tray.</p>
              </article>

              <article class="guide-card accent-peach">
                <div class="guide-step-num mono">02</div>
                <h4>Test-Fit in 3D</h4>
                <p>Click or drag parts from your tray into the <strong>Workbench</strong>. Move and rotate components on the base, lid, or standoffs with millimeter snapping.</p>
              </article>

              <article class="guide-card accent-lavender">
                <div class="guide-step-num mono">03</div>
                <h4>Wire &amp; Breadboard</h4>
                <p>Click any port to run USB, HDMI, audio, RF, or JST cables. Hover over 2.54mm breadboard holes to plug in components or route colored DuPont jumpers.</p>
              </article>

              <article class="guide-card accent-sand">
                <div class="guide-step-num mono">04</div>
                <h4>Cut Openings &amp; Save</h4>
                <p>Press <kbd>H</kbd> to drag rectangular cutouts directly onto acrylic panes or case walls. Open <strong>Projects</strong> in the Workbench anytime to save or load builds.</p>
              </article>
            </div>
          </div>

          <div class="guide-two-col">
            <div class="guide-block">
              <div class="guide-header">
                <h3>Viewport Controls</h3>
                <p>Essential shortcuts while working in 3D.</p>
              </div>
              <div class="shortcut-list">
                <div class="shortcut-row"><kbd>W</kbd><span>Move tool</span></div>
                <div class="shortcut-row"><kbd>E</kbd><span>Rotate tool</span></div>
                <div class="shortcut-row"><kbd>F / RMB+WASD</kbd><span>WASD Fly navigation (Shift = boost)</span></div>
                <div class="shortcut-row"><kbd>X</kbd><span>Toggle Local / World gizmo</span></div>
                <div class="shortcut-row"><kbd>H</kbd><span>Cut rectangular hole (Shift = square)</span></div>
                <div class="shortcut-row"><kbd>M</kbd><span>Point-to-point 3D ruler / measure</span></div>
                <div class="shortcut-row"><kbd>R</kbd><span>Rotate / flip part during breadboard plug-in</span></div>
                <div class="shortcut-row"><kbd>1 – 6</kbd><span>Pick DuPont jumper wire color</span></div>
                <div class="shortcut-row"><kbd>Ctrl + S</kbd><span>Save project to ./saves/</span></div>
                <div class="shortcut-row"><kbd>Ctrl + Z / Y</kbd><span>Undo / Redo</span></div>
                <div class="shortcut-row"><kbd>Del</kbd><span>Delete selected part or cable</span></div>
              </div>
            </div>

            <div class="guide-block">
              <div class="guide-header">
                <h3>Frequently Asked Questions</h3>
                <p>Common questions about files, hardware, and local storage.</p>
              </div>
              <div class="faq-list">
                <details class="faq-item" open>
                  <summary>Where are my saved cyberdeck projects?</summary>
                  <p>Inside the <strong>Workbench</strong> topbar, click <strong>Projects</strong> to browse all files in <code>./saves/</code>, resume your latest auto-save, import <code>.json</code> files, or start a blank build.</p>
                </details>
                <details class="faq-item">
                  <summary>How do I use my own logo on this page?</summary>
                  <p>Place an image named <code>logo.png</code> in the root BreadBox folder (next to <code>index.html</code>) and reload the page. BreadBox detects and displays it automatically in both the header and Home screen.</p>
                </details>
                <details class="faq-item">
                  <summary>How do breadboard components and pin lifts work?</summary>
                  <p>Select a breadboard-compatible part (like an LED, resistor, ESP32, or Pico W) and click <strong>Plug Pins Into Breadboard</strong>. Once seated, only vertical Y-lift is unlocked so pins stay aligned to the 2.54mm grid.</p>
                </details>
                <details class="faq-item">
                  <summary>Can I run BreadBox completely offline?</summary>
                  <p>Yes — Three.js and all fonts are vendored locally in <code>./vendor/three/</code> and <code>./fonts/</code>. Launch via <code>_server.bat</code> (or <code>python server.py</code>) for local project saving in <code>./saves/</code> and persistent settings in <code>./breadbox_data/</code>.</p>
                </details>
              </div>
            </div>
          </div>

          <footer class="landing-footer">
            <span class="mono">BreadBox v0.9 · Save Schema v9 · Three.js r170</span>
          </footer>
        </section>
      </div>
    </main>
    `
  );
})();