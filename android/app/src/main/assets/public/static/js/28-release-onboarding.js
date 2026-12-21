/* Photorium Release Hub: Automatic Versioning, Visual "What's New" Tour & First-Time Visual Onboarding */
(() => {
  if (window.__SG_RELEASE_ONBOARDING_INIT__) return;
  window.__SG_RELEASE_ONBOARDING_INIT__ = true;

  const SEEN_VERSION_KEY = 'sg.lastSeenVersion';
  const ONBOARDED_KEY = 'sg.onboardingCompleted';
  const DONT_SHOW_ONBOARDING_KEY = 'sg.onboarding.dontShowAgain';
  const DONT_SHOW_WN_KEY = 'sg.whatsNew.dontShowAgain';
  const GUEST_MODE_KEY = 'sg.guest.mode.v1';
  const PROFILE_KEY = 'sg.onboardingProfile.v1';

  const LRC_COMPARISON_ROWS = [
    {
      feat: 'Instant Entry & Devices',
      photorium: 'Try core tools right away as Guest, or sync Desktop WebGL2 + Mobile touch & PWA.',
      lightroom: 'Mandatory Creative Cloud account and desktop-only install.',
      win: 'Guest + Cross-Device',
    },
    {
      feat: 'RAW & Color Darkroom',
      photorium: '16-bit WebGL2 RAW, 4-Way Grading, Tone Curves, Golden Hour & Film Halation.',
      lightroom: 'Industry-standard Develop sliders & Tone Curve without film halation lab.',
      win: 'Pro + Darkroom Lab',
    },
    {
      feat: 'Subject-Aware AI',
      photorium: 'Per-photo subject masking, Built-in Offline AI, Gemini / ChatGPT & Local model support.',
      lightroom: 'Adaptive presets & Denoise locked to Adobe cloud.',
      win: 'Offline + Multi-Engine',
    },
    {
      feat: 'Membership & VIP',
      photorium: 'Free core Guest tools; optional 7-day trial -> $10/mo or $100/yr Pro via Whop, or VIP request.',
      lightroom: 'Ongoing Creative Cloud lock-in with cancellation fees.',
      win: 'Guest + Whop / VIP',
    },
  ];

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function compareSemver(a, b) {
    const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      const da = pa[i] || 0;
      const db = pb[i] || 0;
      if (da > db) return 1;
      if (da < db) return -1;
    }
    return 0;
  }

  function getUrlIntent() {
    try {
      const qs = new URLSearchParams(location.search || '');
      const auth = qs.get('auth');
      return {
        tour: qs.get('tour') === '1',
        guest: qs.get('guest') === '1',
        auth: auth === 'signin' || auth === 'signup' ? auth : '',
      };
    } catch (_) {
      return { tour: false, guest: false, auth: '' };
    }
  }

  function hasLegacyProfile() {
    try {
      if (localStorage.getItem(PROFILE_KEY)) return true;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PROFILE_KEY + ':')) return true;
      }
    } catch (_) {}
    return false;
  }

  function isDontShowOnboardingLocal() {
    try {
      return localStorage.getItem(DONT_SHOW_ONBOARDING_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function setDontShowOnboardingLocal(v) {
    try {
      if (v) localStorage.setItem(DONT_SHOW_ONBOARDING_KEY, '1');
      else localStorage.removeItem(DONT_SHOW_ONBOARDING_KEY);
    } catch (_) {}
  }

  function isDontShowWhatsNewLocal() {
    try {
      return localStorage.getItem(DONT_SHOW_WN_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function setDontShowWhatsNewLocal(v) {
    try {
      if (v) localStorage.setItem(DONT_SHOW_WN_KEY, '1');
      else localStorage.removeItem(DONT_SHOW_WN_KEY);
    } catch (_) {}
  }

  function isGuestModeLocal() {
    try {
      return localStorage.getItem(GUEST_MODE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function isOnboardingCompletedLocal() {
    try {
      if (isDontShowOnboardingLocal()) return true;
      if (localStorage.getItem(ONBOARDED_KEY) === '1') return true;
      if (hasLegacyProfile()) return true;
    } catch (_) {}
    return false;
  }

  function getLastSeenLocal() {
    try {
      return localStorage.getItem(SEEN_VERSION_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setLastSeenLocal(ver) {
    try {
      if (ver) localStorage.setItem(SEEN_VERSION_KEY, String(ver));
    } catch (_) {}
  }

  function getPreferredModeLocal() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.mode === 'beginner' || parsed.mode === 'pro')) return parsed.mode;
      }
    } catch (_) {}
    return 'pro';
  }

  function savePreferredModeLocal(mode) {
    const clean = mode === 'beginner' ? 'beginner' : 'pro';
    const payload = JSON.stringify({ mode: clean, isFirstRun: false, updatedAt: new Date().toISOString() });
    try {
      localStorage.setItem(PROFILE_KEY, payload);
      localStorage.setItem(ONBOARDED_KEY, '1');
    } catch (_) {}
    if (window.sgOnboardingAcademy && typeof window.sgOnboardingAcademy.setUiMode === 'function') {
      try {
        window.sgOnboardingAcademy.setUiMode(clean);
      } catch (_) {}
    }
    return clean;
  }

  const urlIntent = getUrlIntent();
  const urlForceTour = urlIntent.tour;

  let manifest = {
    currentVersion: window.__PHOTORIUM_VERSION__ || '1.86.2',
    releases: [],
  };
  let serverSeenInfo = null;
  let tourStep = 0;
  let tourSplitPos = 54;
  let tourMaskOn = true;
  let tourShowCompare = false;
  let tourDontShow = isDontShowOnboardingLocal();
  let selectedMode = getPreferredModeLocal();

  let wnStep = 0;
  let wnSplitPos = 56;
  let wnMaskOn = true;
  let wnShowLog = false;
  let wnSelectedVer = '';
  let wnDontShow = isDontShowWhatsNewLocal();
  let autoWhatsNewShown = false;

  if (urlIntent.guest) {
    try {
      window.sgWhopService?.setGuestMode?.(true);
      localStorage.setItem(GUEST_MODE_KEY, '1');
      document.cookie = 'sg_guest=1; path=/; SameSite=Lax';
      localStorage.setItem(ONBOARDED_KEY, '1');
    } catch (_) {}
  }

  const isAutomationEnv = typeof navigator !== 'undefined' && Boolean(navigator.webdriver);

  if (urlForceTour || (!isAutomationEnv && !urlIntent.guest && !urlIntent.auth && !isGuestModeLocal() && !isOnboardingCompletedLocal())) {
    window.__SG_ONBOARDING_ACTIVE__ = true;
  } else {
    window.__SG_ONBOARDING_ACTIVE__ = false;
  }

  let openTourTimer = null;
  let sessionTourDismissed = false;

  const tourOverlay = document.createElement('div');
  tourOverlay.id = 'sg-first-run-tour-fallback';
  tourOverlay.className = 'sg-rel-backdrop';
  tourOverlay.setAttribute('role', 'dialog');
  tourOverlay.setAttribute('aria-hidden', 'true');
  tourOverlay.setAttribute('aria-labelledby', 'sg-tour-title');
  tourOverlay.hidden = true;
  tourOverlay.inert = true;
  tourOverlay.style.display = 'none';
  document.body.appendChild(tourOverlay);

  const wnOverlay = document.createElement('div');
  wnOverlay.id = 'sg-whats-new-modal';
  wnOverlay.className = 'sg-rel-backdrop';
  wnOverlay.setAttribute('role', 'dialog');
  wnOverlay.setAttribute('aria-hidden', 'true');
  wnOverlay.setAttribute('aria-labelledby', 'sg-wn-title');
  wnOverlay.hidden = true;
  wnOverlay.inert = true;
  wnOverlay.style.display = 'none';
  document.body.appendChild(wnOverlay);

  function setTourVisible(visible) {
    if (!visible && openTourTimer) {
      clearTimeout(openTourTimer);
      openTourTimer = null;
    }
    tourOverlay.hidden = !visible;
    tourOverlay.inert = !visible;
    tourOverlay.style.display = visible ? '' : 'none';
    if (visible) {
      tourOverlay.setAttribute('aria-modal', 'true');
      tourOverlay.setAttribute('aria-hidden', 'false');
    } else {
      tourOverlay.removeAttribute('aria-modal');
      tourOverlay.setAttribute('aria-hidden', 'true');
    }
  }

  function setWnVisible(visible) {
    wnOverlay.hidden = !visible;
    wnOverlay.inert = !visible;
    wnOverlay.style.display = visible ? '' : 'none';
    if (visible) {
      wnOverlay.setAttribute('aria-modal', 'true');
      wnOverlay.setAttribute('aria-hidden', 'false');
    } else {
      wnOverlay.removeAttribute('aria-modal');
      wnOverlay.setAttribute('aria-hidden', 'true');
    }
  }

  function hasBlockingModalOrToolOpen() {
    try {
      if (document.querySelector('dialog[open]')) return true;
      if (document.body.classList.contains('lrc26-cmd-open')) return true;
    } catch (_) {}
    return false;
  }

  // Cancel any pending auto-tour popup whenever the user opens a studio dialog or switches tabs
  document.addEventListener('click', (ev) => {
    const t = ev.target && ev.target.closest ? ev.target.closest('#gs-open-btn, #ns-aicfg-btn, #ns-desktop-btn, #sg-cloud-btn, #sg-pub-btn, #tL, #tD, [id^="lrc-tab-"], #lrc26-cmd-btn, #hb, #sg-top-sorter-btn, #sg-tab-academy') : null;
    if (!t) return;
    sessionTourDismissed = true;
    try {
      localStorage.setItem(ONBOARDED_KEY, '1');
      const hasSignedIn = Boolean(window.sgFirebase?.getState?.()?.user || sessionStorage.getItem('sg.sessionToken'));
      if (!hasSignedIn) {
        window.sgWhopService?.setGuestMode?.(true);
      }
    } catch (_) {}
    if (openTourTimer) {
      clearTimeout(openTourTimer);
      openTourTimer = null;
    }
    if (!tourOverlay.hidden) setTourVisible(false);
    window.dispatchEvent(new Event('sg:close-onboarding'));
  }, true);

  async function persistSeenToServer(version, onboardingCompleted, mode) {
    try {
      await fetch('/api/version/seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: version || manifest.currentVersion,
          onboardingCompleted: Boolean(onboardingCompleted),
          preferredMode: mode || selectedMode,
        }),
      });
    } catch (_) {}
  }

  function updateVersionBadgesEverywhere(ver) {
    const cleanVer = String(ver || manifest.currentVersion || '1.86.2').replace(/^v/i, '');
    window.__PHOTORIUM_VERSION__ = cleanVer;
    if (typeof window.sgUpdateReleaseVersionLabels === 'function') {
      window.sgUpdateReleaseVersionLabels(cleanVer);
    }
    document.querySelectorAll('[data-sg-ver-label]').forEach((el) => {
      el.textContent = 'v' + cleanVer;
    });
    const vipCardVer = document.getElementById('stpro-vip-ver-badge');
    if (vipCardVer) {
      vipCardVer.textContent = `v${cleanVer} · What's New`;
    }
  }

  async function loadReleasesManifest() {
    const candidates = ['/api/version/releases', '/static/data/releases.json'];
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        const json = await res.json();
        if (json && (json.currentVersion || Array.isArray(json.releases))) {
          manifest = {
            currentVersion: String(json.currentVersion || '1.86.2'),
            releases: Array.isArray(json.releases) ? json.releases : [],
          };
          updateVersionBadgesEverywhere(manifest.currentVersion);
          return manifest;
        }
      } catch (_) {}
    }
    updateVersionBadgesEverywhere(manifest.currentVersion);
    return manifest;
  }

  async function fetchServerSeen() {
    try {
      const res = await fetch('/api/version/seen', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        serverSeenInfo = json;
        return json;
      }
    } catch (_) {}
    return null;
  }

  function renderTour() {
    const ver = manifest.currentVersion || '1.86.2';
    const isSignedInEntitled = Boolean(document.getElementById('sg-paywall')?.hidden && !window.__SG_ONBOARDING_ACTIVE__ && isOnboardingCompletedLocal());

    const stepDefs = [
      { id: 0, label: 'Develop Studio' },
      { id: 1, label: 'Smart AI Masks' },
      { id: 2, label: 'Enter Studio' },
    ];

    const titles = [
      ['Shape light before you export.', 'Drag across the frame to compare flat RAW capture against GPU grading.'],
      ['Isolate subjects, protect backgrounds.', 'Per-photo subject & depth masks — run Built-in Offline AI, Gemini, ChatGPT, or Local models.'],
      ['Start editing right away.', 'Try core tools immediately as Guest, or sign in later to sync across devices.'],
    ];

    let bodyHtml = '';
    if (tourStep === 0) {
      bodyHtml = `
        <div class="sg-vis-stage">
          <div class="sg-vis-compare">
            <img src="/assets/samples/golden_landscape.jpg" alt="Graded sample" class="sg-vis-img sg-vis-after" draggable="false" />
            <div class="sg-vis-before-clip" style="clip-path:inset(0 ${100 - tourSplitPos}% 0 0)">
              <img src="/assets/samples/golden_landscape.jpg" alt="Flat RAW sample" class="sg-vis-img sg-vis-before" draggable="false" />
            </div>
            <div class="sg-vis-divider" style="left:${tourSplitPos}%"></div>
            <span class="sg-vis-tag is-left">Before · Flat RAW</span>
            <span class="sg-vis-tag is-right">After · Photorium P3</span>
            <input type="range" min="10" max="90" value="${tourSplitPos}" class="sg-vis-range" id="sg-tour-split-range" aria-label="Before and after split" />
          </div>
          <div class="sg-vis-caption">
            <span>Drag across the image — exposure, curves &amp; 4-way color wheels run live on GPU.</span>
            <span class="sg-vis-mono" id="sg-tour-split-val">${tourSplitPos}%</span>
          </div>
        </div>
        <div class="sg-rel-mode-pick" style="margin-top:12px">
          <div class="sg-rel-mode-opts">
            <button type="button" class="sg-rel-mode-btn ${selectedMode === 'pro' ? 'on' : ''}" data-pick-mode="pro">
              <strong>Pro Darkroom Layout · Recommended</strong>
              <span>Full Develop panels, scopes, 3D LUTs &amp; local masks.</span>
            </button>
            <button type="button" class="sg-rel-mode-btn ${selectedMode === 'beginner' ? 'on' : ''}" data-pick-mode="beginner">
              <strong>Guided Quick-Edit</strong>
              <span>Clean essential sliders with streamlined visual presets.</span>
            </button>
          </div>
        </div>
      `;
    } else if (tourStep === 1) {
      const rowsHtml = LRC_COMPARISON_ROWS.map(
        (r) => `
          <tr>
            <td class="sg-lrc-cmp-feat">${esc(r.feat)}</td>
            <td class="sg-lrc-cmp-ph"><span class="sg-lrc-badge-win">${esc(r.win)}</span>${esc(r.photorium)}</td>
            <td class="sg-lrc-cmp-ad">${esc(r.lightroom)}</td>
          </tr>
        `
      ).join('');
      bodyHtml = `
        <div class="sg-vis-stage">
          <div class="sg-vis-compare">
            <img src="/assets/samples/portrait_studio.jpg" alt="Portrait subject mask demo" class="sg-vis-img ${tourMaskOn ? 'is-graded' : ''}" draggable="false" />
            ${tourMaskOn ? '<div class="sg-vis-mask-overlay"></div>' : ''}
            <span class="sg-vis-tag is-left">${tourMaskOn ? 'Subject Mask Active · Face & Hair' : 'Original Frame'}</span>
            <button type="button" class="sg-vis-toggle-btn" id="sg-tour-mask-btn">${tourMaskOn ? 'Hide Mask' : 'Show Mask'}</button>
          </div>
          <div class="sg-vis-triplets">
            <div><strong>Per-Photo Batch AI</strong><span>Detects each image&apos;s own subject and background separately.</span></div>
            <div><strong>Your Choice of Engine</strong><span>Built-in Offline out of the box, plus Gemini, ChatGPT &amp; Local models.</span></div>
            <div><strong>1–4 Style Variations</strong><span>Generate multiple graded looks and pick your favorite.</span></div>
          </div>
        </div>
        <div style="margin-top:10px">
          <button type="button" class="sg-vis-link-btn" id="sg-tour-cmp-toggle">${tourShowCompare ? 'Hide Lightroom Classic comparison' : 'Compare Photorium vs. Lightroom Classic →'}</button>
          ${tourShowCompare ? `
            <div class="sg-lrc-cmp-wrap" style="margin-top:8px">
              <table class="sg-lrc-cmp-table">
                <thead><tr><th>Area</th><th class="is-ph">Photorium v${esc(ver)}</th><th>Lightroom Classic</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          ` : ''}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="sg-vis-banner">
          <img src="/assets/samples/coastal_panorama.jpg" alt="Studio coastal preview" draggable="false" />
          <div class="sg-vis-banner-grad"></div>
          <div class="sg-vis-banner-text">
            <span>Core Tools Unlocked Locally</span>
            <strong>Edit RAW &amp; photos right away — no email required to start.</strong>
          </div>
        </div>
        <div class="sg-rel-feat-card" style="margin-top:12px">
          <div class="sg-rel-cta-stack" style="margin-top:0">
            <button type="button" class="sg-rel-btn sg-rel-btn--pri" data-tour-finish="guest">${isSignedInEntitled ? 'Return to Studio' : 'Try Core Studio as Guest →'}</button>
            <button type="button" class="sg-rel-btn" data-tour-finish="signin">Sign In</button>
            <button type="button" class="sg-rel-btn" data-tour-finish="signup">Create Account</button>
            <button type="button" class="sg-rel-btn" data-tour-finish="vip">Lifetime VIP</button>
          </div>
          <p style="margin-top:10px">Guest mode keeps your edits, masks, and exports local on this device. Optional <a href="/pricing" target="_blank" rel="noopener noreferrer" style="color:#38bdf8">Plans &amp; Pricing</a> are available anytime inside Profile.</p>
        </div>
      `;
    }

    tourOverlay.innerHTML = `
      <div class="sg-rel-card" role="document">
        <div class="sg-rel-head">
          <div>
            <div class="sg-rel-eyebrow">
              <span>Welcome Tour</span>
              <span class="sg-rel-pill-ver">v${esc(ver)}</span>
              <span>${tourStep + 1} / 3</span>
            </div>
            <h2 class="sg-rel-title" id="sg-tour-title">${esc(titles[tourStep][0])}</h2>
            <p class="sg-rel-sub">${esc(titles[tourStep][1])}</p>
          </div>
          <button type="button" class="sg-rel-close" data-tour-skip>Skip</button>
        </div>
        <div class="sg-rel-steps" role="tablist" aria-label="Onboarding steps">
          ${stepDefs
            .map(
              (s) => `
              <button type="button" class="sg-rel-step-ind ${s.id === tourStep ? 'is-active' : s.id < tourStep ? 'is-done' : ''}" data-tour-goto="${s.id}">
                <span class="num">${s.id < tourStep ? '✓' : s.id + 1}</span>
                <span class="lbl">${esc(s.label)}</span>
              </button>
            `
            )
            .join('')}
        </div>
        <div class="sg-rel-body">${bodyHtml}</div>
        <div class="sg-rel-foot">
          <div class="sg-rel-foot-left">
            <label class="sg-rel-dontshow">
              <input type="checkbox" id="sg-tour-dontshow" ${tourDontShow ? 'checked' : ''} />
              <span>Don&apos;t show again</span>
            </label>
          </div>
          <div class="sg-rel-foot-right">
            <button type="button" class="sg-rel-btn" data-tour-back ${tourStep === 0 ? 'disabled' : ''}>Back</button>
            ${
              tourStep < 2
                ? '<button type="button" class="sg-rel-btn sg-rel-btn--pri" data-tour-next>Next →</button>'
                : `<button type="button" class="sg-rel-btn sg-rel-btn--pri" data-tour-finish="guest">${isSignedInEntitled ? 'Done →' : 'Enter as Guest →'}</button>`
            }
          </div>
        </div>
      </div>
    `;

    const splitRange = tourOverlay.querySelector('#sg-tour-split-range');
    if (splitRange) {
      splitRange.addEventListener('input', (ev) => {
        tourSplitPos = Number(ev.target.value) || 54;
        const clip = tourOverlay.querySelector('.sg-vis-before-clip');
        const div = tourOverlay.querySelector('.sg-vis-divider');
        const val = tourOverlay.querySelector('#sg-tour-split-val');
        if (clip) clip.style.clipPath = `inset(0 ${100 - tourSplitPos}% 0 0)`;
        if (div) div.style.left = `${tourSplitPos}%`;
        if (val) val.textContent = `${tourSplitPos}%`;
      });
    }
    tourOverlay.querySelector('#sg-tour-mask-btn')?.addEventListener('click', () => {
      tourMaskOn = !tourMaskOn;
      renderTour();
    });
    tourOverlay.querySelector('#sg-tour-cmp-toggle')?.addEventListener('click', () => {
      tourShowCompare = !tourShowCompare;
      renderTour();
    });
    tourOverlay.querySelector('#sg-tour-dontshow')?.addEventListener('change', (ev) => {
      tourDontShow = Boolean(ev.target.checked);
      setDontShowOnboardingLocal(tourDontShow);
    });
    tourOverlay.querySelectorAll('[data-pick-mode]').forEach((btn) => {
      btn.onclick = () => {
        selectedMode = btn.dataset.pickMode === 'beginner' ? 'beginner' : 'pro';
        renderTour();
      };
    });
    tourOverlay.querySelectorAll('[data-tour-goto]').forEach((btn) => {
      btn.onclick = () => {
        tourStep = Math.max(0, Math.min(2, Number(btn.dataset.tourGoto) || 0));
        renderTour();
      };
    });
    tourOverlay.querySelector('[data-tour-back]')?.addEventListener('click', () => {
      if (tourStep > 0) {
        tourStep--;
        renderTour();
      }
    });
    tourOverlay.querySelector('[data-tour-next]')?.addEventListener('click', () => {
      if (tourStep < 2) {
        tourStep++;
        renderTour();
      }
    });
    tourOverlay.querySelectorAll('[data-tour-skip]').forEach((btn) => {
      btn.onclick = () => finishTour({ action: 'guest', skipped: true });
    });
    tourOverlay.querySelectorAll('[data-tour-finish]').forEach((btn) => {
      btn.onclick = () => finishTour({ action: btn.dataset.tourFinish || 'guest' });
    });
  }

  function completeOnboardingFlags() {
    savePreferredModeLocal(selectedMode);
    setDontShowOnboardingLocal(tourDontShow);
    setLastSeenLocal(manifest.currentVersion || '1.86.2');
    window.__SG_ONBOARDING_ACTIVE__ = false;
    persistSeenToServer(manifest.currentVersion || '1.86.2', true, selectedMode);
  }

  function finishTour(opts = {}) {
    sessionTourDismissed = true;
    completeOnboardingFlags();
    setTourVisible(false);
    const action = opts.action || 'guest';
    if (action === 'guest') {
      window.sgWhopService?.setGuestMode?.(true);
    } else if (action === 'signin' || action === 'signup') {
      window.sgWhopService?.setGuestMode?.(false);
    }
    if (typeof window.sgProceedToAuthFromOnboarding === 'function') {
      window.sgProceedToAuthFromOnboarding({
        mode: action === 'guest' ? 'guest' : action === 'signup' ? 'signup' : 'signin',
        openVip: action === 'vip',
      });
    }
    if (window.sgTrack) {
      window.sgTrack('onboarding_tour_complete', { action, preferredMode: selectedMode, step: tourStep + 1, skipped: Boolean(opts.skipped) });
    }
  }

  function openTour(startStep = 0, forceManual = false) {
    if (!forceManual && (isAutomationEnv || sessionTourDismissed || hasBlockingModalOrToolOpen() || isOnboardingCompletedLocal() || isGuestModeLocal())) {
      setTourVisible(false);
      return;
    }
    const cleanStep = Math.max(0, Math.min(2, Number(startStep) || 0));
    setWnVisible(false);
    if (window.sgOnboardingReact && typeof window.sgOnboardingReact.open === 'function') {
      setTourVisible(false);
      window.sgOnboardingReact.open(cleanStep);
      return;
    }
    window.__SG_PENDING_ONBOARDING_STEP__ = cleanStep;
    window.dispatchEvent(new CustomEvent('sg:open-onboarding', { detail: { step: cleanStep } }));
    if (openTourTimer) clearTimeout(openTourTimer);
    openTourTimer = setTimeout(() => {
      openTourTimer = null;
      if (!forceManual && (isAutomationEnv || sessionTourDismissed || hasBlockingModalOrToolOpen() || isOnboardingCompletedLocal() || isGuestModeLocal())) {
        setTourVisible(false);
        return;
      }
      if (window.sgOnboardingReact && typeof window.sgOnboardingReact.open === 'function') {
        setTourVisible(false);
        return;
      }
      tourStep = cleanStep;
      renderTour();
      setTourVisible(true);
    }, 350);
  }

  function renderWhatsNew(selectedVer) {
    const releases = manifest.releases && manifest.releases.length
      ? manifest.releases
      : [
          {
            version: manifest.currentVersion || '1.86.2',
            date: new Date().toISOString().slice(0, 10),
            title: `Photorium Studio v${manifest.currentVersion || '1.86.2'}`,
            highlights: ['Instant Guest Studio access, visual Before/After darkroom workflow, and per-photo subject AI masking.'],
            improvements: [],
            fixes: [],
          },
        ];

    if (selectedVer) wnSelectedVer = selectedVer;
    const activeRel = releases.find((r) => r.version === wnSelectedVer) || releases[0];
    const verLabel = activeRel.version || manifest.currentVersion || '1.86.2';

    const slides = [
      {
        pill: 'Develop Engine',
        title: 'Live Before/After Color Precision',
        desc: 'Drag across the frame — GPU tone curves, 4-way color wheels, and P3 color respond immediately.',
      },
      {
        pill: 'Subject-Aware AI',
        title: 'Per-Photo Subject Masking & Engine Choice',
        desc: 'Isolate subjects cleanly with Built-in Offline AI, or switch to Gemini, ChatGPT, or Local models.',
      },
      {
        pill: 'Instant Access',
        title: 'Friction-Free Guest Mode & Unified Desktop',
        desc: 'Open core tools immediately as Guest without upfront sign-up, plus a single unified Windows package.',
      },
    ];

    let visualBody = '';
    if (wnShowLog) {
      const tabsHtml = releases.length > 1
        ? `<div class="sg-wn-ver-tabs">${releases
            .slice(0, 6)
            .map(
              (r) =>
                `<button type="button" class="sg-wn-ver-tab ${r.version === activeRel.version ? 'on' : ''}" data-wn-ver="${esc(r.version)}">v${esc(r.version)}${r.version === manifest.currentVersion ? ' (Latest)' : ''}</button>`
            )
            .join('')}</div>`
        : '';
      const sec = (arr, title, cls, icon) => {
        if (!arr || !arr.length) return '';
        return `
          <div class="sg-wn-section">
            <h4 class="sg-wn-sec-hd ${cls}"><span>${icon}</span><span>${esc(title)}</span></h4>
            <ul class="sg-wn-list">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          </div>
        `;
      };
      visualBody = `
        ${tabsHtml}
        ${sec(activeRel.highlights, 'Highlights', 'sg-wn-sec-hd--hi', '✦')}
        ${sec(activeRel.improvements, 'Improvements', 'sg-wn-sec-hd--imp', '⚡')}
        ${sec(activeRel.fixes, 'Fixes & Polish', 'sg-wn-sec-hd--fix', '✓')}
      `;
    } else if (wnStep === 0) {
      visualBody = `
        <div class="sg-vis-stage">
          <div class="sg-vis-compare">
            <img src="/assets/samples/golden_landscape.jpg" alt="Graded sample" class="sg-vis-img sg-vis-after" draggable="false" />
            <div class="sg-vis-before-clip" style="clip-path:inset(0 ${100 - wnSplitPos}% 0 0)">
              <img src="/assets/samples/golden_landscape.jpg" alt="Flat RAW sample" class="sg-vis-img sg-vis-before" draggable="false" />
            </div>
            <div class="sg-vis-divider" style="left:${wnSplitPos}%"></div>
            <span class="sg-vis-tag is-left">Before</span>
            <span class="sg-vis-tag is-right">After · P3 Grade</span>
            <input type="range" min="10" max="90" value="${wnSplitPos}" class="sg-vis-range" id="sg-wn-split-range" aria-label="Before and after split" />
          </div>
          <div class="sg-vis-caption">
            <span>Compare flat RAW capture against GPU grading &amp; film curves right here.</span>
            <span class="sg-vis-mono" id="sg-wn-split-val">${wnSplitPos}%</span>
          </div>
        </div>
      `;
    } else if (wnStep === 1) {
      visualBody = `
        <div class="sg-vis-stage">
          <div class="sg-vis-compare">
            <img src="/assets/samples/portrait_studio.jpg" alt="Subject mask preview" class="sg-vis-img ${wnMaskOn ? 'is-graded' : ''}" draggable="false" />
            ${wnMaskOn ? '<div class="sg-vis-mask-overlay"></div>' : ''}
            <span class="sg-vis-tag is-left">${wnMaskOn ? 'Subject Mask Active' : 'Original Photo'}</span>
            <button type="button" class="sg-vis-toggle-btn" id="sg-wn-mask-btn">${wnMaskOn ? 'Hide Mask' : 'Show Mask'}</button>
          </div>
          <div class="sg-vis-triplets">
            <div><strong>Built-in Offline</strong><span>Runs immediately out of the box without downloads.</span></div>
            <div><strong>1–4 Style Variations</strong><span>Preview editor aesthetics and pick the winner.</span></div>
            <div><strong>Gemini · ChatGPT · Local</strong><span>Switch engines per feature anytime.</span></div>
          </div>
        </div>
      `;
    } else {
      visualBody = `
        <div class="sg-vis-banner" style="height:210px">
          <img src="/assets/samples/architecture_wide.jpg" alt="Architectural editing sample" draggable="false" />
          <div class="sg-vis-banner-grad"></div>
          <div class="sg-vis-banner-text">
            <span>Guest Mode &amp; Unified Desktop</span>
            <strong>Open core tools without signing up — and pick 64-bit or 32-bit from one Windows download.</strong>
          </div>
        </div>
        <div class="sg-vis-triplets" style="margin-top:10px">
          <div><strong>Try Without Sign-Up</strong><span>Core Library, Develop sliders, masks &amp; exports work as Guest.</span></div>
          <div><strong>Clean Auth Flow</strong><span>Sign In stays separate from Membership Plans.</span></div>
          <div><strong>One Windows Bundle</strong><span>Includes both 64-bit and 32-bit builds in one click.</span></div>
        </div>
      `;
    }

    const activeSlide = slides[wnStep] || slides[0];

    wnOverlay.innerHTML = `
      <div class="sg-rel-card sg-rel-card--wn" role="document">
        <div class="sg-rel-head">
          <div>
            <div class="sg-rel-eyebrow">
              <span>What&apos;s New</span>
              <span class="sg-rel-pill-ver">v${esc(verLabel)}</span>
              ${!wnShowLog ? `<span>${wnStep + 1} / 3</span>` : ''}
            </div>
            <h2 class="sg-rel-title" id="sg-wn-title">${wnShowLog ? `Release Notes · v${esc(verLabel)}` : esc(activeSlide.title)}</h2>
            <p class="sg-rel-sub">${wnShowLog ? esc(activeRel.title || 'Full changelog across releases.') : esc(activeSlide.desc)}</p>
          </div>
          <button type="button" class="sg-rel-close" data-wn-dismiss>Skip</button>
        </div>
        ${!wnShowLog ? `
          <div class="sg-rel-steps" role="tablist" aria-label="What's new highlights">
            ${slides
              .map(
                (s, i) => `
                  <button type="button" class="sg-rel-step-ind ${i === wnStep ? 'is-active' : i < wnStep ? 'is-done' : ''}" data-wn-goto="${i}">
                    <span class="num">${i < wnStep ? '✓' : i + 1}</span>
                    <span class="lbl">${esc(s.pill)}</span>
                  </button>
                `
              )
              .join('')}
          </div>
        ` : ''}
        <div class="sg-rel-body">${visualBody}</div>
        <div class="sg-rel-foot">
          <div class="sg-rel-foot-left">
            <label class="sg-rel-dontshow">
              <input type="checkbox" id="sg-wn-dontshow" ${wnDontShow ? 'checked' : ''} />
              <span>Don&apos;t show again</span>
            </label>
            <button type="button" class="sg-rel-btn sg-rel-btn--ghost" id="sg-wn-toggle-log">${wnShowLog ? 'Visual Highlights' : 'Release Log'}</button>
          </div>
          <div class="sg-rel-foot-right">
            ${!wnShowLog ? `<button type="button" class="sg-rel-btn" id="sg-wn-back" ${wnStep === 0 ? 'disabled' : ''}>Back</button>` : ''}
            ${
              !wnShowLog && wnStep < 2
                ? '<button type="button" class="sg-rel-btn sg-rel-btn--pri" id="sg-wn-next">Next →</button>'
                : '<button type="button" class="sg-rel-btn sg-rel-btn--pri" data-wn-dismiss>Done →</button>'
            }
          </div>
        </div>
      </div>
    `;

    const wnRange = wnOverlay.querySelector('#sg-wn-split-range');
    if (wnRange) {
      wnRange.addEventListener('input', (ev) => {
        wnSplitPos = Number(ev.target.value) || 56;
        const clip = wnOverlay.querySelector('.sg-vis-before-clip');
        const div = wnOverlay.querySelector('.sg-vis-divider');
        const val = wnOverlay.querySelector('#sg-wn-split-val');
        if (clip) clip.style.clipPath = `inset(0 ${100 - wnSplitPos}% 0 0)`;
        if (div) div.style.left = `${wnSplitPos}%`;
        if (val) val.textContent = `${wnSplitPos}%`;
      });
    }
    wnOverlay.querySelector('#sg-wn-mask-btn')?.addEventListener('click', () => {
      wnMaskOn = !wnMaskOn;
      renderWhatsNew();
    });
    wnOverlay.querySelector('#sg-wn-dontshow')?.addEventListener('change', (ev) => {
      wnDontShow = Boolean(ev.target.checked);
      setDontShowWhatsNewLocal(wnDontShow);
    });
    wnOverlay.querySelector('#sg-wn-toggle-log')?.addEventListener('click', () => {
      wnShowLog = !wnShowLog;
      renderWhatsNew();
    });
    wnOverlay.querySelectorAll('[data-wn-goto]').forEach((btn) => {
      btn.onclick = () => {
        wnStep = Math.max(0, Math.min(2, Number(btn.dataset.wnGoto) || 0));
        renderWhatsNew();
      };
    });
    wnOverlay.querySelector('#sg-wn-back')?.addEventListener('click', () => {
      if (wnStep > 0) {
        wnStep--;
        renderWhatsNew();
      }
    });
    wnOverlay.querySelector('#sg-wn-next')?.addEventListener('click', () => {
      if (wnStep < 2) {
        wnStep++;
        renderWhatsNew();
      }
    });
    wnOverlay.querySelectorAll('[data-wn-ver]').forEach((btn) => {
      btn.onclick = () => renderWhatsNew(btn.dataset.wnVer);
    });
    wnOverlay.querySelectorAll('[data-wn-dismiss]').forEach((btn) => {
      btn.onclick = () => dismissWhatsNew();
    });
  }

  function markVersionSeenNow() {
    const ver = manifest.currentVersion || '1.86.2';
    setLastSeenLocal(ver);
    setDontShowWhatsNewLocal(wnDontShow);
    persistSeenToServer(ver, isOnboardingCompletedLocal(), selectedMode);
  }

  function dismissWhatsNew() {
    markVersionSeenNow();
    setWnVisible(false);
    if (window.sgTrack) {
      window.sgTrack('whats_new_dismissed', { version: manifest.currentVersion, dontShowAgain: wnDontShow });
    }
  }

  function openWhatsNew(versionOverride) {
    setTourVisible(false);
    window.dispatchEvent(new Event('sg:close-onboarding'));
    wnStep = 0;
    wnShowLog = false;
    wnDontShow = isDontShowWhatsNewLocal();
    renderWhatsNew(versionOverride || manifest.currentVersion);
    setWnVisible(true);
  }

  document.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key !== 'Escape') return;
      if (!wnOverlay.hidden) {
        dismissWhatsNew();
        ev.stopPropagation();
      } else if (!tourOverlay.hidden) {
        finishTour({ action: 'guest', skipped: true });
        ev.stopPropagation();
      }
    },
    true
  );

  tourOverlay.addEventListener('click', (ev) => {
    if (ev.target === tourOverlay && !tourOverlay.hidden) {
      finishTour({ action: 'guest', skipped: true });
    }
  });
  wnOverlay.addEventListener('click', (ev) => {
    if (ev.target === wnOverlay && !wnOverlay.hidden) {
      dismissWhatsNew();
    }
  });

  function evaluateAutoPopups() {
    const curVer = manifest.currentVersion || '1.86.2';
    const localDone = isOnboardingCompletedLocal();
    const serverDone = Boolean(serverSeenInfo && serverSeenInfo.authenticated && serverSeenInfo.onboardingCompleted);

    if (urlIntent.guest || urlIntent.auth || isGuestModeLocal() || sessionTourDismissed || hasBlockingModalOrToolOpen() || (isAutomationEnv && !urlForceTour)) {
      window.__SG_ONBOARDING_ACTIVE__ = false;
      setTourVisible(false);
      if (!urlForceTour) {
        if (urlIntent.guest) {
          window.sgProceedToAuthFromOnboarding?.({ mode: 'guest' });
        }
        return;
      }
    }

    const isDesktopApp = Boolean(window.__PHOTORIUM_DESKTOP__?.isNativeElectron);
    if (urlForceTour || (!isDesktopApp && !isAutomationEnv && !localDone && !serverDone && !isDontShowOnboardingLocal())) {
      window.__SG_ONBOARDING_ACTIVE__ = true;
      openTour(0, urlForceTour);
      return;
    }

    if (serverDone && !localDone) {
      if (serverSeenInfo.preferredMode) selectedMode = serverSeenInfo.preferredMode;
      savePreferredModeLocal(selectedMode);
      window.__SG_ONBOARDING_ACTIVE__ = false;
      if (typeof window.sgProceedToAuthFromOnboarding === 'function') {
        window.sgProceedToAuthFromOnboarding({ keepCurrent: true });
      }
    }

    if (window.__SG_ONBOARDING_ACTIVE__ || !tourOverlay.hidden || (isAutomationEnv && !urlForceTour)) return;
    if (isDontShowWhatsNewLocal() || hasBlockingModalOrToolOpen()) return;

    const localSeen = getLastSeenLocal();
    const srvSeen = serverSeenInfo && serverSeenInfo.authenticated ? String(serverSeenInfo.lastSeenVersion || '') : '';
    let effectiveSeen = localSeen;
    if (srvSeen && (!effectiveSeen || compareSemver(srvSeen, effectiveSeen) > 0)) {
      effectiveSeen = srvSeen;
    }
    if (!effectiveSeen && (localDone || serverDone)) {
      effectiveSeen = '1.0.0';
    }

    if (!autoWhatsNewShown && effectiveSeen && compareSemver(curVer, effectiveSeen) > 0) {
      autoWhatsNewShown = true;
      openWhatsNew(curVer);
    }
  }

  async function boot() {
    await Promise.all([loadReleasesManifest(), fetchServerSeen()]);
    evaluateAutoPopups();
  }

  window.addEventListener('sg:firebase-synced', async () => {
    await fetchServerSeen();
    evaluateAutoPopups();
  });

  window.addEventListener('sg:studio-unlocked', async () => {
    await fetchServerSeen();
    evaluateAutoPopups();
  });

  window.sgReleaseOnboarding = {
    getVersion: () => manifest.currentVersion || '1.86.2',
    getManifest: () => ({ ...manifest }),
    openWhatsNew,
    openTour: (step = 0) => openTour(step, true),
    openComparison: () => openTour(1, true),
    dismissOverlays: () => {
      sessionTourDismissed = true;
      setTourVisible(false);
      setWnVisible(false);
    },
    checkAndPresent: evaluateAutoPopups,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
