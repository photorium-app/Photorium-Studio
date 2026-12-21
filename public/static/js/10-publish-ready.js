/* Modular Publishing Readiness UI: Release Versioning, Auth, Detailed Pro & Billing ($10/mo, $100/yr), Analytics, Store & Legal */
(() => {
  if (window.__SG_PUBLISH_INIT__) return;
  window.__SG_PUBLISH_INIT__ = true;

  let VERSION = String(window.__PHOTORIUM_VERSION__ || '1.2.0');
  const SESSION_KEY = 'sg.analyticsSid';
  const OPTOUT_KEY = 'sg.analyticsOptOut';

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getSid() {
    try {
      let sid = sessionStorage.getItem(SESSION_KEY);
      if (!sid) {
        sid = 'sg_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        sessionStorage.setItem(SESSION_KEY, sid);
      }
      return sid;
    } catch (_) {
      return 'sg_anon';
    }
  }

  function isAnalyticsOptOut() {
    try {
      return localStorage.getItem(OPTOUT_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function track(eventName, props = {}) {
    if (isAnalyticsOptOut()) return;
    const payload = JSON.stringify({
      eventName,
      sessionId: getSid(),
      path: location.pathname || '/',
      props: { version: VERSION, ...(props || {}) },
    });
    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' });
        if (navigator.sendBeacon('/api/analytics/event', blob)) return;
      }
      fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
    try {
      if (window.sgFirebase && typeof window.sgFirebase.trackEvent === 'function') {
        window.sgFirebase.trackEvent({
          eventName,
          sessionId: getSid(),
          path: location.pathname || '/',
        }).catch(() => {});
      }
    } catch (_) {}
  }

  window.sgTrack = track;

  // Mount File button to the left of Library (<nav>) with unified Import & Export sections
  const top = document.getElementById('top');
  const nav = top ? top.querySelector('nav') : null;
  const hb = document.getElementById('hb');

  const fileBtn = document.createElement('button');
  fileBtn.id = 'sg-file-btn';
  fileBtn.type = 'button';
  fileBtn.setAttribute('aria-haspopup', 'true');
  fileBtn.setAttribute('aria-expanded', 'false');
  fileBtn.title = 'File: Import Photos / RAW & Export Settings';
  fileBtn.textContent = 'File ▾';
  if (top) {
    if (nav && nav.parentNode === top) top.insertBefore(fileBtn, nav);
    else top.appendChild(fileBtn);
  }

  const fileMenu = document.createElement('div');
  fileMenu.id = 'sg-file-menu';
  fileMenu.className = 'xpanel';
  fileMenu.setAttribute('role', 'dialog');
  fileMenu.setAttribute('aria-label', 'File Import and Export');
  fileMenu.hidden = true;
  fileMenu.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
      <b style="font-size:13.5px;letter-spacing:.03em">File — Import &amp; Export</b>
      <span class="grow"></span>
      <button type="button" id="sg-file-close">Close</button>
    </div>
    <div class="sg-file-sec" id="sg-file-import-sec">
      <h4>Import Photos &amp; RAW</h4>
    </div>
    <div class="sg-file-sec" id="sg-file-export-sec">
      <h4>Export &amp; Delivery</h4>
      <div class="sg-file-export-btns" id="sg-file-export-quick"></div>
    </div>
  `;
  document.body.appendChild(fileMenu);

  // Move existing Import controls (#f, #ip, #ik, #sz) cleanly into File -> Import (preserving all IDs & listeners)
  const impSec = document.getElementById('sg-file-import-sec');
  if (impSec) {
    const fEl = document.getElementById('f');
    const libRoot = fEl ? fEl.closest('.libonly') : null;
    if (libRoot) {
      const impHd = Array.from(libRoot.querySelectorAll('b.hd')).find((b) => /^\s*Import\b/i.test(b.textContent || ''));
      if (impHd) impHd.remove();
    }
    ['f', 'ip', 'ik', 'sz'].forEach((id) => {
      const el = document.getElementById(id);
      const lbl = el && el.closest ? el.closest('label') : null;
      if (lbl) impSec.appendChild(lbl);
    });
  }

  // Move existing Export controls (#e, #ef, #xd) cleanly into File -> Export (preserving all IDs & listeners)
  const expQuick = document.getElementById('sg-file-export-quick');
  const expSec = document.getElementById('sg-file-export-sec');
  if (expQuick) {
    ['e', 'ef'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) expQuick.appendChild(btn);
    });
  }
  const xdEl = document.getElementById('xd');
  if (expSec && xdEl) {
    xdEl.open = true;
    const sum = xdEl.querySelector('summary');
    if (sum) sum.textContent = 'Export options, formats & watermarks';
    expSec.appendChild(xdEl);
    const pn = xdEl.querySelector('.xpanel');
    if (pn) {
      pn.classList.remove('xhid', 'xfloat');
      pn.style.cssText = '';
    }
  }

  function placeFileMenu() {
    if (fileMenu.hidden) return;
    const r = fileBtn.getBoundingClientRect();
    const w = Math.min(430, window.innerWidth - 16);
    fileMenu.style.width = w + 'px';
    fileMenu.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + 'px';
    fileMenu.style.top = Math.round(r.bottom + 8) + 'px';
    fileMenu.style.maxHeight = Math.max(240, window.innerHeight - r.bottom - 16) + 'px';
  }

  function toggleFileMenu(force) {
    const open = typeof force === 'boolean' ? force : fileMenu.hidden;
    if (open && window.__sgPopovers && typeof window.__sgPopovers.closeAll === 'function') {
      window.__sgPopovers.closeAll('file-menu');
    }
    fileMenu.hidden = !open;
    fileBtn.classList.toggle('on', open);
    fileBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      placeFileMenu();
      if (typeof window.xprev === 'function') window.xprev();
      track('dialog_open', { dialog: 'file_menu' });
    }
  }

  if (window.__sgPopovers && typeof window.__sgPopovers.register === 'function') {
    window.__sgPopovers.register('file-menu', () => toggleFileMenu(false));
  }

  fileBtn.onclick = () => toggleFileMenu();
  document.getElementById('sg-file-close').onclick = () => toggleFileMenu(false);
  window.addEventListener('resize', placeFileMenu);
  document.addEventListener('pointerdown', (ev) => {
    if (fileMenu.hidden) return;
    const infoPop = document.getElementById('sg-info-pop');
    if (fileMenu.contains(ev.target) || fileBtn.contains(ev.target) || (infoPop && infoPop.contains(ev.target))) return;
    toggleFileMenu(false);
  }, true);
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !fileMenu.hidden) toggleFileMenu(false);
  }, true);

  // Mount clean Profile button in #top (consolidating Account, Trial, Subscription & Lifetime Access)
  const pubBtn = document.createElement('button');
  pubBtn.id = 'sg-pub-btn';
  pubBtn.type = 'button';
  pubBtn.title = 'Profile: Account, 7-Day Trial, Pro Subscription ($10/mo · $100/yr) & Billing (v' + VERSION + ')';
  pubBtn.innerHTML = 'Profile <span class="sg-ver-pill sg-pill-lock">Sign In</span>';
  if (top) {
    if (hb && hb.parentNode === top) top.insertBefore(pubBtn, hb);
    else top.appendChild(pubBtn);
  }

  const askVipBtn = document.createElement('button');
  askVipBtn.id = 'sg-ask-vip-btn';
  askVipBtn.type = 'button';
  askVipBtn.title = 'Request complimentary Lifetime VIP Access without a paid plan';
  askVipBtn.textContent = 'Ask for Lifetime Access';

  // Append discreet legal links, clickable version/What's New pill & copyright notice to bottom status line (#st)
  const stEl = document.getElementById('st');
  if (stEl) {
    const leg = document.createElement('div');
    leg.className = 'sg-legal-links';
    leg.innerHTML =
      '<button type="button" class="sg-ver-badge-btn" id="sg-foot-wn-btn" title="View What\'s New & Release History"><span data-sg-ver-label>v' +
      esc(VERSION) +
      '</span> · What\'s New</button> · <button type="button" class="sg-ver-badge-btn" id="sg-foot-tour-btn" title="Replay Welcome Tour">Tour</button> · <a href="/" target="_blank" rel="noopener noreferrer">Overview</a> · <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a> · <a href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a>' +
      '<div class="sg-copyright-line">&copy; 2026 Photorium (photorium.app.help@gmail.com). All rights reserved.</div>';
    stEl.insertAdjacentElement('afterend', leg);
    document.getElementById('sg-foot-wn-btn')?.addEventListener('click', () => {
      window.sgReleaseOnboarding?.openWhatsNew?.();
    });
    document.getElementById('sg-foot-tour-btn')?.addEventListener('click', () => {
      window.sgReleaseOnboarding?.openTour?.(0);
    });
  }

  // Build modular Release / Account / Billing / Analytics / Legal dialog
  const dlg = document.createElement('dialog');
  dlg.id = 'sg-pub-dlg';
  dlg.setAttribute('aria-labelledby', 'sg-pub-title');
  dlg.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <h3 id="sg-pub-title" style="margin:0">Photorium Profile &amp; Account <span class="muted" style="font-size:12px" data-sg-ver-label>v${esc(VERSION)}</span></h3>
      <span id="sg-pub-vip-slot"></span>
      <button type="button" class="sg-ver-badge-btn" id="sg-pub-wn-btn">What's New</button>
      <button type="button" class="sg-ver-badge-btn" id="sg-pub-tour-btn">Welcome Tour</button>
      <span class="grow"></span>
      <button type="button" id="sg-pub-close">Close</button>
    </div>
    <div class="sg-pub-tabs" role="tablist">
      <button type="button" class="on" data-sg-pane="sg-pane-acct">Profile</button>
      <button type="button" data-sg-pane="sg-pane-bill">Pro &amp; Billing</button>
      <button type="button" data-sg-pane="sg-pane-support">Contact Us &amp; AI Support</button>
      <button type="button" data-sg-pane="sg-pane-rel">Release &amp; Analytics</button>
      <button type="button" data-sg-pane="sg-pane-legal">Legal &amp; Store</button>
      <button type="button" id="sg-tab-vip-admin" data-sg-pane="sg-pane-vip-admin" hidden>VIP Approvals</button>
    </div>

    <div id="sg-pane-acct" class="sg-pub-pane">
      <div id="sg-acct-logged-out" class="sg-pub-card">
        <div style="margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.1)">
          <button type="button" id="sg-google-signin" class="sg-pw-primary sg-google-btn">Continue with Google</button>
          <div class="sg-oauth-row">
            <button type="button" id="sg-fb-signin" class="sg-oauth-btn sg-fb-btn">Continue with Facebook</button>
            <button type="button" id="sg-apple-signin" class="sg-oauth-btn sg-apple-btn">Continue with Apple</button>
          </div>
          <div class="muted" style="font-size:11.5px;margin-top:6px">Instant Google, Facebook, or Apple Sign-In synced automatically with Firebase Authentication &amp; Cloud Firestore.</div>
        </div>
        <div class="sg-pw-divider">Or Sign In / Create Account with Email &amp; Password (Firebase)</div>
        <div style="display:flex;gap:8px;margin-bottom:8px;align-items:center;flex-wrap:wrap">
          <button type="button" id="sg-auth-mode-in" class="on">Sign In</button>
          <button type="button" id="sg-auth-mode-up">Create Account</button>
          <button type="button" id="sg-acct-ask-vip-out" class="sg-ask-vip-inline" data-sg-ask-vip>Ask for Lifetime Access</button>
        </div>
        <form id="sg-auth-form" novalidate>
          <label id="sg-auth-name-wrap" hidden>Name<input type="text" class="in" id="sg-auth-name" placeholder="Studio Photographer"></label>
          <label>Email<input type="email" class="in" id="sg-auth-email" placeholder="you@example.com" autocomplete="email" required></label>
          <label>Password (min 8 chars)<input type="password" class="in" id="sg-auth-pass" placeholder="••••••••" autocomplete="current-password" minlength="8" required></label>
          <div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button type="submit" id="sg-auth-submit" class="sg-pw-primary">Sign In with Email &amp; Password</button>
          </div>
          <div id="sg-auth-msg" class="sg-auth-msg" role="status" aria-live="polite"></div>
        </form>
      </div>
      <div id="sg-acct-verify-box" class="sg-pub-card sg-pw-verify" hidden>
        <b>Verify Your Email Address to Continue</b>
        <p class="muted" style="font-size:12px;margin:6px 0 8px">A Firebase verification email was sent to <b id="sg-acct-verify-email"></b>. Open the link in your inbox, then click Continue.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button type="button" id="sg-acct-verify-check" class="sg-pw-primary">I Verified My Email — Continue</button>
          <button type="button" id="sg-acct-verify-resend">Resend Verification Email</button>
          <button type="button" id="sg-acct-verify-logout">Switch Account</button>
        </div>
        <div id="sg-acct-verify-msg" class="muted" style="font-size:12px;margin-top:6px"></div>
      </div>
      <div id="sg-acct-logged-in" class="sg-pub-card" hidden>
        <div class="sg-pub-grid sg-profile-meta-grid" id="sg-profile-meta-grid">
          <div class="sg-pub-kv"><b>Account</b><span id="sg-acct-email"></span><small class="muted" id="sg-acct-uid" style="display:block;font-size:10.5px;margin-top:3px"></small></div>
          <div class="sg-pub-kv"><b>Plan &amp; Tier</b><span id="sg-acct-plan"></span><small class="muted" id="sg-prof-sub-val" style="display:block;font-size:10.5px;margin-top:3px"></small></div>
          <div class="sg-pub-kv"><b>7-Day Trial Status</b><span id="sg-prof-trial-val">—</span><small class="muted" id="sg-prof-trial-dates" style="display:block;font-size:10.5px;margin-top:3px"></small></div>
          <div class="sg-pub-kv"><b>Membership &amp; Renewal</b><span id="sg-prof-mem-val">None</span><small class="muted" id="sg-prof-renews-val" style="display:block;font-size:10.5px;margin-top:3px"></small></div>
          <div class="sg-pub-kv"><b>Sign-In &amp; Device Lock</b><span id="sg-acct-provider">Firebase</span><small class="muted" id="sg-prof-device-val" style="display:block;font-size:10.5px;margin-top:3px"></small></div>
          <div class="sg-pub-kv"><b>Rate Protection &amp; Support</b><span class="sg-pub-ok" style="font-size:12px">50% Grandfathered Discount</span><small class="muted" style="display:block;font-size:10.5px;margin-top:3px"><a href="mailto:photorium.app.help@gmail.com" style="color:var(--accent)">photorium.app.help@gmail.com</a></small></div>
        </div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button type="button" id="sg-prof-go-bill-btn" class="sg-pw-primary">Manage Subscription &amp; Whop ID</button>
          <a href="https://whop.com/photorium-2/photorium-subscription/" target="_blank" rel="noopener noreferrer" class="ns-cta-link" style="padding:5px 10px;font-size:12px;text-decoration:none;border-radius:7px;border:1px solid var(--border)">Open Whop Portal &rarr;</a>
          <button type="button" id="sg-acct-ask-vip-in" class="sg-ask-vip-inline" data-sg-ask-vip>Ask for Lifetime Access</button>
          <button type="button" id="sg-acct-download-btn">Download / Install App</button>
          <button type="button" id="sg-auth-logout">Sign Out</button>
        </div>
      </div>
    </div>

    <div id="sg-pane-bill" class="sg-pub-pane" hidden>
      <div class="sg-pub-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <div style="font-size:13px"><b>Subscription &amp; Entitlement:</b> <span id="sg-bill-ent">Checking...</span></div>
            <div class="muted" id="sg-bill-mode" style="font-size:12px;margin-top:2px"></div>
          </div>
          <button type="button" id="sg-bill-cancel" hidden>Cancel Subscription</button>
        </div>
        <div class="sg-pub-grid" style="margin-top:10px" id="sg-bill-metrics">
          <div class="sg-pub-kv"><b>Current Tier</b><span id="sg-bill-tier-val">Free Offline Library</span></div>
          <div class="sg-pub-kv"><b>Monthly Plan</b><span>$10 / month</span></div>
          <div class="sg-pub-kv"><b>Annual Plan</b><span class="sg-pub-ok">$100 / year (Save $20/yr)</span></div>
        </div>
        <div class="sg-pub-card" style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;font-size:12px;flex-wrap:wrap;gap:8px">
          <span>Official Payment Processor: <b>Whop</b> · <a href="https://whop.com/photorium-2/photorium-subscription/" target="_blank" rel="noopener noreferrer" style="color:#00e5ff">Checkout Portal &rarr;</a></span>
          <div style="display:flex;gap:12px">
            <a href="/pricing" target="_blank" style="color:#00e5ff">Pricing Details &rarr;</a>
            <a href="/refund" target="_blank" style="color:#00e5ff">14-Day Refund Policy &rarr;</a>
          </div>
        </div>
        <div class="sg-pub-card" style="margin-top:10px;background:rgba(14,165,233,0.12);border:1px solid rgba(14,165,233,0.3)">
          <b style="color:#38bdf8">🛡️ Grandfather Rate Protection</b>
          <p class="muted" style="font-size:11.5px;margin:3px 0 0;color:#e2e8f0">Existing active subscribers receive a permanent 50% discount on any future price increases.</p>
        </div>
      </div>

      <div class="sg-pub-grid" id="sg-bill-plans"></div>

      <div id="sg-bill-whop-box" class="sg-pub-card" style="margin-top:10px">
        <b>Activate Whop Membership</b>
        <p class="muted" style="font-size:12px;margin:4px 0 8px">Already subscribed on Whop? Enter your Membership ID (starts with <code>mem_</code>) to verify and unlock Pro/VIP studio access across sessions.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input type="text" class="in" id="sg-bill-whop-id" placeholder="mem_xxxxxxxx" autocomplete="off" style="flex:1;min-width:190px">
          <button type="button" id="sg-bill-whop-activate" class="sg-pw-primary">Activate</button>
        </div>
        <div id="sg-bill-whop-msg" class="sg-auth-msg" role="status" aria-live="polite"></div>
      </div>

      <div id="sg-bill-pending" class="sg-pub-card" style="margin-top:10px" hidden>
        <b id="sg-bill-pending-title">Whop Checkout Opened</b>
        <p class="muted" id="sg-bill-pending-msg" style="font-size:12px;margin:4px 0 8px"></p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button type="button" id="sg-bill-confirm-btn">Confirm Sandbox Payment</button>
          <a id="sg-bill-live-link" href="https://whop.com/photorium-2/photorium-subscription/" target="_blank" rel="noopener noreferrer">Open Whop Checkout</a>
          <button type="button" id="sg-bill-refresh-btn" hidden>Refresh Membership Status</button>
        </div>
      </div>

      <p id="sg-bill-msg" class="sg-auth-msg" role="status" aria-live="polite" style="margin:6px 0"></p>

      <div class="sg-pub-card" style="margin-top:10px">
        <b>Billing &amp; Invoice History</b>
        <p class="muted" style="font-size:11.5px;margin:2px 0 6px">Plans: Monthly Plan ($10/month) and Annual Plan ($100/year — Save $20/yr) via Whop. Existing active subscribers receive a permanent 50% discount on any future price increases. Offline basic library functions remain available locally.</p>
        <div id="sg-bill-history" class="muted" style="font-size:12px">Sign in to view billing history.</div>
      </div>
    </div>

    <div id="sg-pane-rel" class="sg-pub-pane" hidden>
      <div class="sg-pub-grid" id="sg-rel-grid"></div>
      <div class="sg-pub-card" id="sg-rel-upd-card" style="margin-top:10px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <b>Software Updates &amp; Differential Sync</b>
          <span id="sg-rel-dist-badge" class="sg-pub-ok" style="font-size:11px">Checking format...</span>
        </div>
        <div id="sg-rel-upd-status" class="muted" style="font-size:12px;margin:4px 0 8px">Checking installed version and differential update manifest...</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" id="sg-rel-check-upd" class="sg-pw-primary">Refresh Status</button>
          <button type="button" id="sg-rel-apply-upd" class="sg-pw-primary" hidden>Update Now</button>
          <button type="button" id="sg-rel-wn-open" class="b">What's New</button>
        </div>
      </div>
      <div class="sg-pub-card" style="margin-top:10px">
        <b>Local &amp; Cross-Platform App Release (Protected by Defender)</b>
        <p class="muted" style="font-size:12px;margin:4px 0 8px">Run Photorium locally on Windows, macOS, Linux, or install natively on Android, iPhone, and iPad with synced Firebase licensing &amp; Defender protection.</p>
        <button type="button" id="sg-rel-download-btn" class="sg-pw-primary">Download / Install App</button>
      </div>
      <div class="sg-pub-card" style="margin-top:10px">
        <b>First-Party Analytics Tracking</b>
        <p class="muted" style="font-size:12px;margin:4px 0 8px">Tracks usage milestones in Cloud Firestore &amp; local SQLite without uploading photos or PII.</p>
        <label class="inline"><input type="checkbox" id="sg-ana-optout"> Disable analytics event collection on this browser</label>
        <div id="sg-ana-summary" class="muted" style="font-size:12px;margin-top:8px">Loading analytics summary...</div>
      </div>
    </div>

    <div id="sg-pane-support" class="sg-pub-pane" hidden>
      <div class="sg-pub-card">
        <b>Photorium AI Support Center &amp; Contact Us</b>
        <p class="muted" style="font-size:12px;margin:4px 0 10px;line-height:1.4">Select a category below and chat instantly with our AI support assistant or escalate directly to <b>photorium.app.help@gmail.com</b>.</p>
        
        <div style="margin-bottom:12px">
          <label style="font-size:11.5px;font-weight:600;color:#cbd5e1;display:block;margin-bottom:4px">Select Support Topic / Category:</label>
          <select id="sg-pub-support-category" style="width:100%;padding:9px;border-radius:8px;background:rgba(15,23,42,0.9);border:1px solid rgba(255,255,255,0.15);color:#fff;font-size:12px">
            <option value="complaint">Something I Don't Like / Complaint</option>
            <option value="feature_request">Feature Request / Edit or Addition</option>
            <option value="bug">Bug / Tool or Filter Not Working</option>
            <option value="subscription">Subscription, Billing, or 7-Day Trial Issue</option>
            <option value="download">Download or Install Issue (Windows / Android / iOS)</option>
            <option value="tool_guide">How to Use a Tool or Filter</option>
            <option value="other" selected>Other</option>
          </select>
        </div>

        <div id="sg-pub-support-chat" style="height:240px;overflow-y:auto;background:rgba(3,7,18,0.75);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:12px;margin-bottom:10px;display:flex;flex-direction:column;gap:8px">
          <div style="background:rgba(14,165,233,0.15);border:1px solid rgba(14,165,233,0.3);padding:9px 12px;border-radius:8px;font-size:12px;color:#e2e8f0">Hello! I am your Photorium Pro AI Support Assistant. Select a category above and ask me anything about CPL anti-reflection filters, object eraser, trial activation, or downloads.</div>
        </div>
        <div style="display:flex;gap:8px">
          <input type="text" id="sg-pub-support-msg" placeholder="Type your message or question..." autocomplete="off" style="flex:1;padding:9px 12px;background:rgba(15,23,42,0.9);border:1px solid rgba(255,255,255,0.15);border-radius:8px;color:#fff;font-size:12px">
          <button type="button" id="sg-pub-support-send" style="padding:9px 16px;background:#0ea5e9;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer">Send AI</button>
        </div>
        <div style="margin-top:14px;display:flex;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,0.08);padding-top:10px">
          <span class="muted" style="font-size:11.5px">Direct Email: <b>photorium.app.help@gmail.com</b></span>
          <a href="mailto:photorium.app.help@gmail.com?subject=Photorium%20Support%20Request&body=Hello%20Photorium%20Support%20Team,%0A%0AI%20need%20help%20with:%20" style="padding:6px 14px;background:rgba(103,199,255,0.18);color:#67c7ff;border:1px solid rgba(103,199,255,0.35);border-radius:8px;font-size:11.5px;text-decoration:none;font-weight:600">Email Support (Gmail)</a>
        </div>
      </div>
    </div>

    <div id="sg-pane-legal" class="sg-pub-pane" hidden>
      <div class="sg-pub-card">
        <b>Finalized Legal Documentation &amp; Copyright</b>
        <p class="muted" style="font-size:12px;margin:4px 0 6px">&copy; 2026 Photorium (photorium.app.help@gmail.com). All rights reserved.</p>
        <p class="muted" style="font-size:12px;margin:0 0 8px">Made by a real photographer and a real developer. · Effective November 16, 2026 · Contact: photorium.app.help@gmail.com</p>
        <div class="sg-legal-links">
          <a href="/privacy" target="_blank" rel="noopener noreferrer">Open Privacy Policy (/privacy)</a>
          <a href="/terms" target="_blank" rel="noopener noreferrer">Open Terms of Service (/terms)</a>
          <a href="/manifest.webmanifest" target="_blank" rel="noopener noreferrer">PWA Manifest</a>
          <a href="/api/store/listing" target="_blank" rel="noopener noreferrer">Store Listing JSON</a>
        </div>
      </div>
      <div class="sg-pub-card">
        <b>Store &amp; Release Asset Metadata</b>
        <div id="sg-store-info" class="muted" style="font-size:12px;margin-top:4px">Checking store metadata...</div>
      </div>
    </div>

    <div id="sg-pane-vip-admin" class="sg-pub-pane" hidden>
      <div class="sg-pub-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div>
            <b>Firebase Lifetime VIP Approvals &amp; Controls</b>
            <div class="muted" style="font-size:12px;margin-top:2px">Live Cloud Firestore queue (<code>vip_requests</code>). Approve, decline, reset to pending, or delete requests directly inside Photorium.</div>
          </div>
          <a class="sg-pw-primary sg-vip-console-link" id="sg-vip-console-link" href="https://console.firebase.google.com/project/key-reference-vl37k/firestore/databases/ai-studio-photoriumstudio-6064f8ee-0bbc-4252-a5e3-3842c2ffa3d1/data/~2Fvip_requests" target="_blank" rel="noopener noreferrer">Open in Firebase Console</a>
        </div>
        <div id="sg-vip-admin-summary" class="sg-vip-summary-bar">Loading request summary...</div>
      </div>
      <div class="sg-pub-card">
        <b>Grant VIP Directly in Firebase</b>
        <form id="sg-vip-admin-grant-form" class="sg-vip-admin-grant-grid" novalidate>
          <input type="email" class="in" id="sg-vip-grant-email" placeholder="user@example.com" required>
          <input type="text" class="in" id="sg-vip-grant-uid" placeholder="Firebase UID (optional)">
          <select id="sg-vip-grant-tier">
            <option value="full_academy">Full Academy &amp; Pro</option>
            <option value="pro">Standard Pro</option>
          </select>
          <input type="text" class="in" id="sg-vip-grant-note" placeholder="Owner note (optional)" maxlength="240">
          <button type="submit" id="sg-vip-grant-submit" class="sg-pw-primary">Grant VIP</button>
        </form>
        <div id="sg-vip-admin-msg" class="sg-auth-msg" role="status" aria-live="polite"></div>
      </div>
      <div class="sg-pub-card">
        <b>Lifetime Access Requests</b>
        <div class="sg-vip-admin-toolbar">
          <div class="sg-vip-filter-group" id="sg-vip-admin-filters">
            <button type="button" class="sg-vip-filter-btn on" data-vip-filter="all">All</button>
            <button type="button" class="sg-vip-filter-btn" data-vip-filter="pending">Pending</button>
            <button type="button" class="sg-vip-filter-btn" data-vip-filter="approved">Approved</button>
            <button type="button" class="sg-vip-filter-btn" data-vip-filter="rejected">Declined</button>
          </div>
          <input type="search" class="in sg-vip-search-in" id="sg-vip-admin-search" placeholder="Search email, UID, or note...">
        </div>
        <div id="sg-vip-admin-list" class="muted" style="font-size:12px;margin-top:8px">Loading Firestore VIP queue...</div>
      </div>
    </div>
  `;
  document.body.appendChild(dlg);
  const vipSlot = dlg.querySelector('#sg-pub-vip-slot');
  if (vipSlot) vipSlot.appendChild(askVipBtn);
  dlg.querySelector('#sg-prof-go-bill-btn')?.addEventListener('click', () => showPane('sg-pane-bill'));

  // Forced Non-Dismissible Gate (Mandatory Firebase Sign-In, Email Verification, Defender Security & Subscription Lock)
  const paywall = document.createElement('div');
  paywall.id = 'sg-paywall';
  paywall.setAttribute('role', 'dialog');
  paywall.setAttribute('aria-modal', 'true');
  paywall.setAttribute('aria-labelledby', 'sg-pw-title');
  paywall.hidden = true;
  paywall.innerHTML = `
    <div class="sg-pw-card">
      <div class="sg-pw-eyebrow" id="sg-pw-eyebrow">Enter Photorium Studio</div>
      <h2 class="sg-pw-title" id="sg-pw-title">Open Studio as Guest or Sign In</h2>
      <p class="sg-pw-sub" id="sg-pw-sub">Start editing photos right away in Guest Mode — no email or credit card needed. Sign in anytime to sync across devices or activate a Pro membership.</p>

      <div id="sg-pw-defender-box" class="sg-pw-defender" hidden>
        <b>Photorium Defender — Security Alert</b>
        <p id="sg-pw-defender-msg" style="font-size:12.5px;margin:6px 0 0;line-height:1.45"></p>
      </div>

      <div class="sg-pw-view-tabs" id="sg-pw-view-tabs" role="tablist">
        <button type="button" id="sg-pw-tab-enter" class="on" data-pw-view="enter">Enter Studio (Guest / Sign In)</button>
        <button type="button" id="sg-pw-tab-plans" data-pw-view="plans">Plans &amp; Whop Activation</button>
      </div>

      <div id="sg-pw-enter-pane" class="sg-pw-pane">
        <div class="sg-pw-guest-card" id="sg-pw-guest-card">
          <div class="sg-pw-guest-copy">
            <b>Try Core Studio Without Signing Up</b>
            <span>Open Library, RAW Develop sliders, Tone Curve, Presets, Local Masks &amp; Full Exports immediately on this device.</span>
          </div>
          <button type="button" id="sg-pw-guest-btn" class="sg-pw-primary">Continue as Guest &rarr;</button>
        </div>

        <div class="sg-pw-box" id="sg-pw-auth-box">
          <div id="sg-pw-logged-out">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <b>Sign In or Create Account (Optional Cloud Sync)</b>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                <button type="button" id="sg-pw-mode-in" class="on">Sign In</button>
                <button type="button" id="sg-pw-mode-up">Create Account</button>
                <button type="button" id="sg-pw-ask-vip-out" class="sg-ask-vip-inline" data-sg-ask-vip>Ask for Lifetime Access</button>
              </div>
            </div>
            <div style="margin-top:10px">
              <button type="button" id="sg-pw-google-signin" class="sg-pw-primary sg-google-btn">Continue with Google</button>
              <div class="sg-oauth-row">
                <button type="button" id="sg-pw-fb-signin" class="sg-oauth-btn sg-fb-btn">Continue with Facebook</button>
                <button type="button" id="sg-pw-apple-signin" class="sg-oauth-btn sg-apple-btn">Continue with Apple</button>
              </div>
            </div>
            <div class="sg-pw-divider">Or Continue with Email &amp; Password (Firebase)</div>
            <form id="sg-pw-auth-form" novalidate>
              <div class="sg-pw-auth-grid">
                <label id="sg-pw-name-wrap" hidden>Name<input type="text" class="in" id="sg-pw-name" placeholder="Studio Photographer"></label>
                <label>Email<input type="email" class="in" id="sg-pw-email" placeholder="you@example.com" autocomplete="email" required></label>
                <label>Password (min 8 chars)<input type="password" class="in" id="sg-pw-pass" placeholder="••••••••" autocomplete="current-password" minlength="8" required></label>
              </div>
              <div class="sg-pw-actions">
                <button type="submit" id="sg-pw-auth-submit" class="sg-pw-primary">Sign In with Email &amp; Password</button>
              </div>
              <div id="sg-pw-auth-msg" class="sg-auth-msg" role="status" aria-live="polite"></div>
            </form>
          </div>
          <div id="sg-pw-verify-box" class="sg-pw-verify" hidden>
            <b>Email Verification Required</b>
            <p class="muted" style="font-size:12px;margin:6px 0 8px">We sent a verification link to <b id="sg-pw-verify-email"></b>. Verify your inbox, then click Continue to record your Firebase login and unlock your 7-day trial.</p>
            <div class="sg-pw-actions" style="margin-top:4px">
              <button type="button" id="sg-pw-verify-check" class="sg-pw-primary">I Verified My Email — Continue</button>
              <button type="button" id="sg-pw-verify-resend">Resend Verification Email</button>
              <button type="button" id="sg-pw-verify-logout">Switch Account</button>
              <span id="sg-pw-verify-msg" class="muted" style="font-size:12px"></span>
            </div>
          </div>
          <div id="sg-pw-logged-in" hidden>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <span style="font-size:12.5px">Signed in as <b id="sg-pw-user-email"></b> <span id="sg-pw-sync-pill" class="sg-pub-ok" style="font-size:11px">· Firebase Synced</span></span>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                <button type="button" id="sg-pw-ask-vip-in" class="sg-ask-vip-inline" data-sg-ask-vip>Ask for Lifetime Access</button>
                <button type="button" id="sg-pw-logout">Switch Account / Sign Out</button>
              </div>
            </div>
          </div>
        </div>

        <div class="sg-pw-plans-teaser">
          <span>Looking for Pro plans ($10/mo · $100/yr) or Whop Membership activation?</span>
          <button type="button" id="sg-pw-goto-plans-link" class="sg-pw-inline-link">View Plans &amp; Whop Activation &rarr;</button>
        </div>
      </div>

      <div id="sg-pw-plans-pane" class="sg-pw-pane" hidden>
        <div class="sg-pub-grid" id="sg-pw-plans"></div>

        <div class="sg-pw-box" style="margin-top:10px;background:rgba(14,165,233,0.12);border-color:rgba(14,165,233,0.3)">
          <b style="color:#38bdf8;font-size:12px">🛡️ Grandfather Rate Protection</b>
          <p class="muted" style="font-size:11.5px;margin:3px 0 0;color:#e2e8f0">Existing active subscribers receive a permanent 50% discount on any future price increases.</p>
        </div>

        <div id="sg-pw-whop-box" class="sg-pw-box" style="margin-top:10px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <b>Activate Whop Membership</b>
            <span class="muted" style="font-size:11.5px">Enter your <code>mem_...</code> ID after checkout</span>
          </div>
          <div class="sg-pw-actions" style="margin-top:8px">
            <input type="text" class="in" id="sg-pw-whop-id" placeholder="mem_xxxxxxxx" autocomplete="off" style="flex:1;min-width:190px">
            <button type="button" id="sg-pw-whop-activate" class="sg-pw-primary">Activate</button>
            <button type="button" id="sg-pw-offline-btn" title="Browse &amp; organize photos using offline local storage only">Continue with Offline Basic Library</button>
          </div>
          <div id="sg-pw-whop-msg" class="sg-auth-msg" role="status" aria-live="polite"></div>
        </div>

        <div id="sg-pw-pending" class="sg-pw-box" style="margin-top:12px" hidden>
          <b>Step 2 — Complete Whop Checkout &amp; Activate</b>
          <p class="muted" id="sg-pw-pending-msg" style="font-size:12px;margin:4px 0 8px"></p>
          <div class="sg-pw-actions">
            <button type="button" id="sg-pw-confirm-btn" class="sg-pw-primary">Confirm Sandbox Payment &amp; Unlock</button>
            <a id="sg-pw-live-link" href="https://whop.com/photorium-2/photorium-subscription/" target="_blank" rel="noopener noreferrer">Open Whop Checkout</a>
            <button type="button" id="sg-pw-refresh-btn" hidden>Refresh Membership Status</button>
          </div>
        </div>
      </div>

      <div id="sg-pw-msg" class="sg-auth-msg" role="status" aria-live="polite" style="margin:8px 0 0"></div>

      <div class="sg-pw-foot">
        <span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span>Photorium <span data-sg-ver-label>v${esc(VERSION)}</span> · Firebase Sync · Whop Checkout ($10/mo · $100/yr)</span>
          <button type="button" class="sg-ver-badge-btn" id="sg-pw-wn-btn">What's New</button>
          <button type="button" class="sg-ver-badge-btn" id="sg-pw-tour-btn">Welcome Tour</button>
          <a href="/" target="_blank" rel="noopener noreferrer" style="color:var(--accent);font-size:11.5px;text-decoration:none">Studio Overview</a>
        </span>
        <div class="sg-legal-links" style="margin-top:0">
          <a href="/pricing" target="_blank" rel="noopener noreferrer">Pricing</a>
          <a href="/refund" target="_blank" rel="noopener noreferrer">Refund Policy</a>
          <a href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a>
          <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
          <a href="mailto:photorium.app.help@gmail.com">Contact Support</a>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(paywall);

  const vipReqModal = document.createElement('dialog');
  vipReqModal.id = 'sg-vip-req-modal';
  vipReqModal.setAttribute('aria-labelledby', 'sg-vip-req-title');
  vipReqModal.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
      <h3 id="sg-vip-req-title" style="margin:0">Ask for Lifetime Access</h3>
      <span class="grow"></span>
      <button type="button" id="sg-vip-req-close">Close</button>
    </div>
    <div id="sg-vip-req-admin-box" class="sg-vip-owner-banner" hidden>
      <div>
        <b style="font-size:12.5px;color:#fde68a">Owner Controls Enabled</b>
        <div id="sg-vip-req-admin-sub" class="muted" style="font-size:11.5px;margin-top:2px">Manage all incoming Lifetime Access requests directly inside Photorium.</div>
      </div>
      <button type="button" id="sg-vip-req-admin-btn" class="sg-pw-primary">Open Lifetime Access Controls</button>
    </div>
    <p class="muted" style="font-size:12.5px;margin:0 0 12px;line-height:1.45">
      Submit a complimentary Lifetime VIP Access request directly to Firebase Firestore for owner review. Passwords are never requested or stored.
    </p>
    <div id="sg-vip-req-banner" class="sg-vip-status-banner" hidden></div>
    <form id="sg-vip-req-form" novalidate>
      <label class="sg-vip-req-field" id="sg-vip-req-email-wrap">
        Firebase Account Email
        <input type="email" class="in" id="sg-vip-req-email" placeholder="Sign in with Firebase to attach your email" autocomplete="email" readonly>
        <span id="sg-vip-req-acct-hint" class="muted" style="display:block;font-size:11px;font-weight:400;margin-top:3px"></span>
      </label>
      <label class="sg-vip-req-field">
        Requested Access Tier
        <select id="sg-vip-req-tier">
          <option value="pro">Photorium Pro Studio (Full Access)</option>
          <option value="full_academy">Photorium Pro Studio — Priority Patron</option>
        </select>
      </label>
      <label class="sg-vip-req-field">
        Optional Note
        <textarea id="sg-vip-req-note" maxlength="500" placeholder="Share a quick note about your photography or how you plan to use Photorium (optional)"></textarea>
      </label>
      <div id="sg-vip-req-signin-box" class="sg-vip-signin-box" hidden>
        <div class="muted" style="font-size:12px;margin-bottom:8px">Sign in with your Firebase account to submit a verified, passwordless request:</div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <button type="button" id="sg-vip-req-google-btn" class="sg-pw-primary">Google &amp; Submit</button>
          <button type="button" id="sg-vip-req-fb-btn" class="sg-fb-btn">Facebook &amp; Submit</button>
          <button type="button" id="sg-vip-req-apple-btn" class="sg-apple-btn">Apple &amp; Submit</button>
          <button type="button" id="sg-vip-req-email-signin-btn">Email Instead</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px">
        <button type="submit" id="sg-vip-req-submit" class="sg-pw-primary">Submit Lifetime Access Request</button>
      </div>
      <div id="sg-vip-req-msg" class="sg-auth-msg" role="status" aria-live="polite"></div>
    </form>
  `;
  document.body.appendChild(vipReqModal);

  let authMode = 'login';
  let pwAuthMode = 'login';
  let currentUser = null;
  let currentEntitlement = null;
  let currentVipReqStatus = 'none';
  let currentVipReqTier = 'full_academy';
  let vipMyUnsub = null;
  let vipMySubUid = '';
  let vipAdminUnsub = null;
  let vipAdminRows = [];
  let vipAdminFilter = 'all';
  let vipAdminSearch = '';
  let cachedPlans = [];
  let cachedMode = 'sandbox';
  let pendingOrder = null;
  let trialExpiryTimer = null;
  let trialCountdownTimer = null;
  let serverClockOffsetMs = 0;
  let defenderAlert = null;
  let defenderStatus = null;
  let licenseRenewalAttempted = false;
  let studioUnlocked = false;
  let refreshAccountPromise = null;
  let whopVerifiedRecord = window.sgWhopService?.getStoredWhopMembership?.() || null;

  function hasVerifiedWhopPro() {
    if (!whopVerifiedRecord || !whopVerifiedRecord.membershipId) return false;
    const st = String(whopVerifiedRecord.status || '').toLowerCase();
    return st === 'active' || st === 'trialing' || st === 'completed';
  }

  function syncWhopInputs() {
    const idVal = whopVerifiedRecord?.membershipId || '';
    const billInp = document.getElementById('sg-bill-whop-id');
    const pwInp = document.getElementById('sg-pw-whop-id');
    if (billInp && !billInp.value && idVal) billInp.value = idVal;
    if (pwInp && !pwInp.value && idVal) pwInp.value = idVal;
  }

  function setAuthFeedback(target, text, kind = 'info', errCode = '') {
    if (!target) return;
    target.classList.remove('is-error', 'is-success', 'is-info');
    if (!text) {
      target.textContent = '';
      return;
    }
    target.classList.add(kind === 'error' ? 'is-error' : kind === 'success' ? 'is-success' : 'is-info');
    if (
      errCode === 'EMAIL_AUTH_DISABLED_IN_CONSOLE' ||
      errCode === 'FACEBOOK_AUTH_DISABLED_IN_CONSOLE' ||
      errCode === 'APPLE_AUTH_DISABLED_IN_CONSOLE'
    ) {
      const pid = (window.sgFirebase && window.sgFirebase.projectId) || 'key-reference-vl37k';
      const url = `https://console.firebase.google.com/project/${encodeURIComponent(pid)}/authentication/providers`;
      target.innerHTML =
        esc(text) +
        ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open Firebase Auth Providers</a>`;
    } else {
      target.textContent = text;
    }
  }

  function showPane(paneId) {
    if (paneId === 'sg-pane-vip-admin' && !window.sgFirebase?.isOwnerAdmin?.()) {
      paneId = 'sg-pane-acct';
    }
    dlg.querySelectorAll('[data-sg-pane]').forEach((b) => b.classList.toggle('on', b.dataset.sgPane === paneId));
    dlg.querySelectorAll('.sg-pub-pane').forEach((p) => { p.hidden = p.id !== paneId; });
    track('pane_switch', { pane: paneId });
    if (paneId === 'sg-pane-rel') refreshReleaseAndAnalytics();
    if (paneId === 'sg-pane-bill') refreshBilling();
    if (paneId === 'sg-pane-legal') refreshStoreLegal();
    if (paneId === 'sg-pane-vip-admin') startVipAdminQueue();
    else stopVipAdminQueue();
  }

  dlg.querySelectorAll('[data-sg-pane]').forEach((b) => {
    b.onclick = () => showPane(b.dataset.sgPane);
  });

  const pubSupportChatBox = document.getElementById('sg-pub-support-chat');
  const pubSupportInput = document.getElementById('sg-pub-support-msg');
  const pubSupportSendBtn = document.getElementById('sg-pub-support-send');
  const pubSupportCat = document.getElementById('sg-pub-support-category');

  async function handlePubSupportSend() {
    if (!pubSupportInput || !pubSupportChatBox) return;
    const txt = pubSupportInput.value.trim();
    if (!txt) return;

    const categoryId = pubSupportCat ? pubSupportCat.value : 'other';
    const categoryLabel = pubSupportCat ? pubSupportCat.options[pubSupportCat.selectedIndex].text : 'Other';

    pubSupportChatBox.innerHTML += `<div style="background:rgba(59,130,246,0.25);border:1px solid rgba(59,130,246,0.4);padding:8px 12px;border-radius:8px;font-size:12px;color:#eff6ff;align-self:flex-end;max-width:85%">${esc(txt)}</div>`;
    pubSupportInput.value = '';
    pubSupportChatBox.scrollTop = pubSupportChatBox.scrollHeight;

    try {
      const res = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryId, categoryLabel, message: txt })
      });
      const data = await res.json();
      const aiReply = data.reply || "Thank you for your message. Our team will review it and follow up at photorium.app.help@gmail.com.";
      pubSupportChatBox.innerHTML += `<div style="background:rgba(14,165,233,0.15);border:1px solid rgba(14,165,233,0.3);padding:8px 12px;border-radius:8px;font-size:12px;color:#e2e8f0;max-width:85%">${esc(aiReply)}</div>`;
    } catch {
      pubSupportChatBox.innerHTML += `<div style="background:rgba(14,165,233,0.15);border:1px solid rgba(14,165,233,0.3);padding:8px 12px;border-radius:8px;font-size:12px;color:#e2e8f0;max-width:85%">Network error contacting AI support. You can email us directly at photorium.app.help@gmail.com.</div>`;
    }
    pubSupportChatBox.scrollTop = pubSupportChatBox.scrollHeight;
  }

  if (pubSupportSendBtn) pubSupportSendBtn.onclick = handlePubSupportSend;
  if (pubSupportInput) {
    pubSupportInput.onkeydown = (e) => {
      if (e.key === 'Enter') handlePubSupportSend();
    };
  }

  const modeInBtn = document.getElementById('sg-auth-mode-in');
  const modeUpBtn = document.getElementById('sg-auth-mode-up');
  const nameWrap = document.getElementById('sg-auth-name-wrap');
  const submitBtn = document.getElementById('sg-auth-submit');
  const authMsg = document.getElementById('sg-auth-msg');
  const authPassInput = document.getElementById('sg-auth-pass');

  function setAuthMode(m) {
    authMode = m;
    modeInBtn.classList.toggle('on', m === 'login');
    modeUpBtn.classList.toggle('on', m === 'register');
    nameWrap.hidden = m !== 'register';
    submitBtn.textContent = m === 'register' ? 'Create Account with Firebase' : 'Sign In with Email & Password';
    if (authPassInput) authPassInput.setAttribute('autocomplete', m === 'register' ? 'new-password' : 'current-password');
    setAuthFeedback(authMsg, '');
  }
  modeInBtn.onclick = () => setAuthMode('login');
  modeUpBtn.onclick = () => setAuthMode('register');

  const pwModeInBtn = document.getElementById('sg-pw-mode-in');
  const pwModeUpBtn = document.getElementById('sg-pw-mode-up');
  const pwNameWrap = document.getElementById('sg-pw-name-wrap');
  const pwSubmitBtn = document.getElementById('sg-pw-auth-submit');
  const pwAuthMsg = document.getElementById('sg-pw-auth-msg');
  const pwPassInput = document.getElementById('sg-pw-pass');

  function setPwAuthMode(m) {
    pwAuthMode = m;
    pwModeInBtn.classList.toggle('on', m === 'login');
    pwModeUpBtn.classList.toggle('on', m === 'register');
    pwNameWrap.hidden = m !== 'register';
    pwSubmitBtn.textContent = m === 'register' ? 'Create Account with Firebase' : 'Sign In with Email & Password';
    if (pwPassInput) pwPassInput.setAttribute('autocomplete', m === 'register' ? 'new-password' : 'current-password');
    setAuthFeedback(pwAuthMsg, '');
  }
  pwModeInBtn.onclick = () => setPwAuthMode('login');
  pwModeUpBtn.onclick = () => setPwAuthMode('register');

  function formatTrialDate(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (_) {
      return String(iso).slice(0, 10);
    }
  }

  function updateServerClockOffset(serverNowMs) {
    const n = Number(serverNowMs);
    if (Number.isFinite(n) && n > 0) {
      serverClockOffsetMs = n - Date.now();
    }
  }

  function getEffectiveNowMs() {
    return Date.now() + serverClockOffsetMs;
  }

  function getTrialRemainingMs(ent) {
    if (!ent || ent.status !== 'trial') return 0;
    if (ent.trialEndsAt) {
      const ends = Date.parse(ent.trialEndsAt);
      if (Number.isFinite(ends)) {
        return Math.max(0, ends - getEffectiveNowMs());
      }
    }
    return Math.max(0, Number(ent.remainingMs || 0));
  }

  function isTrialExpiredState(ent) {
    if (!ent || ent.is_vip || hasVerifiedWhopPro() || ent.status === 'pro') return false;
    if (
      ent.deviceTrialBlocked ||
      ent.status === 'trial_expired' ||
      ent.status === 'subscription_canceled' ||
      ent.reason === 'trial_expired' ||
      ent.reason === 'device_trial_used' ||
      ent.plan === 'expired' ||
      ent.plan === 'canceled'
    ) {
      return true;
    }
    if (ent.requiresSubscription) return true;
    if (ent.status === 'trial') return getTrialRemainingMs(ent) <= 0;
    return false;
  }

  function formatTrialCountdown(ms, compact = false) {
    const rem = Math.max(0, Number(ms) || 0);
    if (rem <= 0) return '0s';
    const totalSec = Math.floor(rem / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad2 = (n) => String(n).padStart(2, '0');
    if (compact) {
      if (days > 0) return `${days}d ${hours}h`;
      if (hours > 0) return `${hours}h ${pad2(mins)}m`;
      return `${mins}m ${pad2(secs)}s`;
    }
    if (days > 0) return `${days}d ${hours}h ${pad2(mins)}m`;
    return `${hours}h ${pad2(mins)}m ${pad2(secs)}s`;
  }

  function updateHeaderBadge(ent) {
    if (defenderAlert) {
      pubBtn.innerHTML = `Profile <span class="sg-ver-pill sg-pill-lock">Security</span>`;
      return;
    }
    if (hasVerifiedWhopPro()) {
      pubBtn.innerHTML = `Profile <span class="sg-ver-pill sg-pill-pro">Pro · Whop</span>`;
      return;
    }
    if (window.sgWhopService?.isOfflineLibraryMode?.() && !isTrialExpiredState(ent)) {
      pubBtn.innerHTML = `Profile <span class="sg-ver-pill sg-pill-lock">Library</span>`;
      return;
    }
    if (!currentUser && window.sgWhopService?.isGuestMode?.() && !isTrialExpiredState(ent)) {
      pubBtn.innerHTML = `Profile <span class="sg-ver-pill sg-pill-guest">Guest</span>`;
      return;
    }
    if (!currentUser) {
      pubBtn.innerHTML = `Profile <span class="sg-ver-pill sg-pill-lock">Sign In</span>`;
      return;
    }
    if (ent && ent.is_vip) {
      pubBtn.innerHTML = `Profile <span class="sg-ver-pill sg-pill-vip">VIP</span>`;
      return;
    }
    if (ent && ent.status === 'pro') {
      pubBtn.innerHTML = `Profile <span class="sg-ver-pill sg-pill-pro">Pro</span>`;
      return;
    }
    if (ent && ent.entitled && ent.status === 'trial' && !ent.deviceTrialBlocked) {
      const remMs = getTrialRemainingMs(ent);
      if (remMs > 0) {
        pubBtn.innerHTML = `Profile <span class="sg-ver-pill">Trial ${esc(formatTrialCountdown(remMs, true))}</span>`;
        return;
      }
    }
    pubBtn.innerHTML = `Profile <span class="sg-ver-pill sg-pill-lock">Locked</span>`;
  }

  function updateVipRequestControls() {
    const isOwner = Boolean(window.sgFirebase?.isOwnerAdmin?.());
    const pendingCount = vipAdminRows.filter((r) => r.status === 'pending').length;
    const isApproved = Boolean(currentEntitlement?.is_vip || currentVipReqStatus === 'approved');
    const isPending = !isApproved && currentVipReqStatus === 'pending';

    askVipBtn.classList.toggle('is-active', isOwner || isApproved);
    askVipBtn.classList.toggle('is-pending', !isOwner && isPending);
    if (isOwner) {
      askVipBtn.innerHTML = pendingCount > 0
        ? `Lifetime Access Controls <span class="sg-vip-req-pill">${pendingCount} pending</span>`
        : `Lifetime Access Controls <span class="sg-vip-req-pill is-active">Owner</span>`;
      askVipBtn.title = 'Open Owner Lifetime Access Approvals & Controls';
    } else if (isApproved) {
      askVipBtn.innerHTML = `Lifetime VIP <span class="sg-vip-req-pill is-active">active</span>`;
      askVipBtn.title = 'Lifetime VIP active on your account';
    } else if (isPending) {
      askVipBtn.innerHTML = `Ask for Lifetime Access <span class="sg-vip-req-pill">Request pending approval</span>`;
      askVipBtn.title = 'Request pending approval — click to view status';
    } else {
      askVipBtn.textContent = 'Ask for Lifetime Access';
      askVipBtn.title = 'Ask for complimentary Lifetime VIP Access';
    }

    document.querySelectorAll('[data-sg-ask-vip]').forEach((btn) => {
      btn.classList.toggle('is-active', isOwner || isApproved);
      btn.classList.toggle('is-pending', !isOwner && isPending);
      if (isOwner) {
        btn.textContent = pendingCount > 0 ? `Lifetime Access Controls (${pendingCount} pending)` : 'Lifetime Access Controls';
      } else if (isApproved) {
        btn.textContent = 'Lifetime VIP active';
      } else if (isPending) {
        btn.textContent = 'Request pending approval';
      } else {
        btn.textContent = 'Ask for Lifetime Access';
      }
    });

    const tabBtn = document.getElementById('sg-tab-vip-admin');
    if (tabBtn && isOwner) {
      tabBtn.textContent = pendingCount > 0 ? `VIP Approvals (${pendingCount})` : 'VIP Approvals';
    }
    const adminBanner = document.getElementById('sg-vip-req-admin-box');
    const adminBannerSub = document.getElementById('sg-vip-req-admin-sub');
    if (adminBanner) {
      adminBanner.hidden = !isOwner;
      if (adminBannerSub) {
        adminBannerSub.textContent = pendingCount > 0
          ? `${pendingCount} pending Lifetime Access request${pendingCount === 1 ? '' : 's'} waiting for your decision in Firestore.`
          : `${vipAdminRows.length} total Lifetime Access request${vipAdminRows.length === 1 ? '' : 's'} tracked in Firestore.`;
      }
    }
  }

  function syncVipRequestBanner() {
    const banner = document.getElementById('sg-vip-req-banner');
    const submitEl = document.getElementById('sg-vip-req-submit');
    const signinBox = document.getElementById('sg-vip-req-signin-box');
    const formEl = document.getElementById('sg-vip-req-form');
    if (!banner || !formEl) return;

    const fbState = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
    const isFbSignedIn = Boolean(fbState && fbState.user && fbState.user.uid);
    const isApproved = Boolean(currentEntitlement?.is_vip || currentVipReqStatus === 'approved');
    banner.classList.remove('is-pending', 'is-approved', 'is-rejected');

    if (signinBox) {
      signinBox.hidden = isFbSignedIn || isApproved;
    }

    if (isApproved) {
      banner.hidden = false;
      banner.classList.add('is-approved');
      banner.innerHTML = `<span class="sg-vip-badge">Lifetime VIP active</span><div style="margin-top:6px">Your account has complimentary Lifetime VIP access in Firebase with automatic trial and paywall bypass.</div>`;
      if (submitEl) submitEl.hidden = true;
    } else if (!isFbSignedIn) {
      banner.hidden = true;
      if (submitEl) submitEl.hidden = true;
    } else if (currentVipReqStatus === 'pending') {
      banner.hidden = false;
      banner.classList.add('is-pending');
      banner.textContent = 'Request pending approval — your lifetime access request is saved in Firebase Firestore and waiting for owner review.';
      if (submitEl) {
        submitEl.hidden = false;
        submitEl.textContent = 'Update Pending Request';
      }
    } else if (currentVipReqStatus === 'rejected') {
      banner.hidden = false;
      banner.classList.add('is-rejected');
      banner.textContent = 'Your previous lifetime access request was declined in Firebase. Contact photorium.app.help@gmail.com to review or reopen it.';
      if (submitEl) submitEl.hidden = true;
    } else {
      banner.hidden = true;
      if (submitEl) {
        submitEl.hidden = false;
        submitEl.textContent = 'Submit Lifetime Access Request';
      }
    }
  }

  async function openVipAdminConsole() {
    if (vipReqModal.open) vipReqModal.close();
    if (!window.sgFirebase?.isOwnerAdmin?.()) {
      return openVipRequestModal();
    }
    await ensurePlansLoaded().catch(() => {});
    updateOwnerAdminTabVisibility();
    showPane('sg-pane-vip-admin');
    paywall.hidden = true;
    if (!dlg.open) dlg.showModal();
    track('dialog_open', { dialog: 'vip_admin_controls' });
  }

  async function openVipRequestModal() {
    if (dlg.open) dlg.close();
    const emailInput = document.getElementById('sg-vip-req-email');
    const emailWrap = document.getElementById('sg-vip-req-email-wrap');
    const tierSelect = document.getElementById('sg-vip-req-tier');
    const noteInput = document.getElementById('sg-vip-req-note');
    const hintEl = document.getElementById('sg-vip-req-acct-hint');
    const msgEl = document.getElementById('sg-vip-req-msg');
    setAuthFeedback(msgEl, '');

    const fbState = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
    const fbUser = fbState && fbState.user ? fbState.user : null;
    const signedInEmail = (fbUser && fbUser.email) || (currentUser && currentUser.email) || '';

    if (fbUser && typeof window.sgFirebase?.getMyVipRequest === 'function') {
      try {
        const sj = await window.sgFirebase.getMyVipRequest();
        if (sj && sj.authenticated) {
          currentVipReqStatus = sj.status || (currentEntitlement?.is_vip ? 'approved' : 'none');
          if (sj.requested_tier) currentVipReqTier = sj.requested_tier;
          if (noteInput && !noteInput.value && sj.note) noteInput.value = sj.note;
        }
      } catch (_) {}
    }

    if (emailWrap) emailWrap.hidden = !fbUser;
    if (emailInput) {
      emailInput.readOnly = true;
      if (fbUser && signedInEmail) {
        emailInput.value = signedInEmail;
        if (hintEl) hintEl.textContent = `Submitting directly to Firebase Firestore as ${signedInEmail}. No password required.`;
      } else {
        emailInput.value = '';
        if (hintEl) hintEl.textContent = 'Sign in with Google, Facebook, Apple, or Email to link your request in Firebase Firestore.';
      }
    }
    if (tierSelect && currentVipReqTier) {
      tierSelect.value = currentVipReqTier === 'pro' ? 'pro' : 'full_academy';
    }
    updateVipRequestControls();
    syncVipRequestBanner();
    paywall.hidden = true;
    if (!vipReqModal.open) vipReqModal.showModal();
    track('dialog_open', { dialog: 'ask_lifetime_access' });
  }

  function setWorkspaceInert(locked) {
    const keepDlg = Boolean(dlg.open);
    Array.from(document.body.children).forEach((el) => {
      if (
        !el ||
        el.id === 'root' ||
        el.id === 'sg-paywall' ||
        el.id === 'sg-vip-req-modal' ||
        (keepDlg && el.id === 'sg-pub-dlg') ||
        el.id === 'sg-first-run-tour' ||
        el.id === 'sg-whats-new-modal' ||
        el.tagName === 'SCRIPT' ||
        el.tagName === 'STYLE' ||
        el.tagName === 'LINK'
      ) return;
      el.inert = Boolean(locked);
    });
  }

  function getEffectivePlans(plans) {
    const raw = Array.isArray(plans) && plans.length
      ? plans
      : (window.sgWhopService?.WHOP_PLANS || [
          {
            id: 'pro_monthly',
            name: 'Monthly Plan',
            amountCents: 1000,
            interval: 'month',
            badge: '',
            savingsText: '',
            tagline: 'Flexible monthly Pro studio membership via Whop',
            features: ['Full RAW & WebGPU Develop Studio', 'AI Batch, Denoise, Smart Select & Eraser', 'Offline localStorage library support'],
          },
          {
            id: 'pro_annual',
            name: 'Annual Plan',
            amountCents: 10000,
            interval: 'year',
            badge: 'Save $20/yr',
            savingsText: 'Save $20/yr vs monthly',
            tagline: 'Full-year Pro studio membership via Whop',
            features: ['Everything in Monthly Plan (Save $20/yr)', '50% Grandfather rate-increase protection', 'Priority support via photorium.app.help@gmail.com'],
          },
        ]);
    return raw.map((pl) => ({
      ...pl,
      amountCents: Number(pl.amountCents ?? pl.priceCents ?? (pl.interval === 'year' ? 10000 : 1000)),
      badge: pl.badge || (pl.id === 'pro_annual' ? 'Save $20/yr' : ''),
    }));
  }

  function renderPlanCards(container, plans, ent, activePlanId, onBuyClick) {
    const fbState = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
    const isSignedIn = Boolean(currentUser || (fbState && fbState.user));
    const whopActive = hasVerifiedWhopPro();
    const activePlans = getEffectivePlans(plans);
    container.innerHTML = activePlans
      .map((pl) => {
        const dollars = (pl.amountCents / 100).toFixed(0);
        const unit = pl.interval === 'month' ? '/month' : '/year';
        const isCurrent = Boolean((isSignedIn || whopActive) && ((ent && ent.status === 'pro') || whopActive) && activePlanId === pl.id);
        const isFeatured = pl.id === 'pro_annual';
        const feats = (pl.features || []).map((f) => `<li>${esc(f)}</li>`).join('');
        const actionHtml = isCurrent
          ? `<button type="button" disabled style="width:100%;opacity:.75">Current Active Plan</button>`
          : `<button type="button" data-sg-buy="${esc(pl.id)}" class="${isFeatured ? 'sg-pw-primary' : ''}" style="width:100%">Subscribe via Whop — $${dollars}${pl.interval === 'month' ? '/month' : '/year'}</button>`;
        return `
          <div class="sg-plan-card ${isFeatured ? 'sg-plan-featured' : ''} ${isCurrent ? 'sg-plan-active' : ''}">
            <div>
              <div class="sg-plan-head">
                <b>${esc(pl.name)}</b>
                ${pl.badge ? `<span class="sg-plan-badge">${esc(pl.badge)}</span>` : ''}
              </div>
              <div class="sg-plan-price">$${dollars}<small>${unit}</small></div>
              ${pl.savingsText ? `<div class="sg-plan-savings">${esc(pl.savingsText)}</div>` : ''}
              ${pl.tagline ? `<div class="muted" style="font-size:11.5px">${esc(pl.tagline)}</div>` : ''}
              <ul class="sg-plan-features">${feats}</ul>
            </div>
            <div>${actionHtml}</div>
          </div>
        `;
      })
      .join('');
    container.querySelectorAll('[data-sg-buy]').forEach((btn) => {
      btn.onclick = () => {
        const planId = btn.dataset.sgBuy || 'pro_monthly';
        if (window.sgWhopService && typeof window.sgWhopService.openWhopCheckout === 'function') {
          window.sgWhopService.openWhopCheckout(planId);
        } else {
          window.open('https://whop.com/photorium-2/photorium-subscription/', '_blank', 'noopener,noreferrer');
        }
        onBuyClick(planId);
      };
    });
  }

  async function ensurePlansLoaded() {
    if (cachedPlans.length) return;
    const pr = await fetch('/api/billing/plans').then((r) => r.json()).catch(() => ({ mode: 'live', provider: 'whop', plans: [] }));
    cachedPlans = getEffectivePlans(pr.plans || []);
    cachedMode = pr.mode || 'live';
  }

  function showPendingCheckoutBox(cj) {
    pendingOrder = cj;
    const amt = ((cj.amountCents || 0) / 100).toFixed(2);
    const label =
      cj.plan === 'pro_annual'
        ? 'Annual Plan ($100.00/year — Save $20/yr)'
        : 'Monthly Plan ($10.00/month)';

    const checkoutUrl = cj.checkoutUrl || window.sgWhopService?.WHOP_CHECKOUT_URL || 'https://whop.com/photorium-2/photorium-subscription/';
    const msg = `Whop Checkout opened for ${label} ($${amt} USD). Complete checkout on Whop, then paste your Membership ID (mem_...) in "Activate Whop Membership" to unlock Pro access.`;

    const dlgBox = document.getElementById('sg-bill-pending');
    const dlgBtn = document.getElementById('sg-bill-confirm-btn');
    const dlgLink = document.getElementById('sg-bill-live-link');
    const dlgRef = document.getElementById('sg-bill-refresh-btn');
    if (dlgBox) {
      dlgBox.hidden = false;
      document.getElementById('sg-bill-pending-msg').textContent = msg;
      if (dlgBtn) dlgBtn.hidden = cj.mode !== 'sandbox' || (defenderStatus && defenderStatus.allowLocalSandboxConfirm === false);
      if (dlgLink) {
        dlgLink.hidden = false;
        dlgLink.textContent = 'Open Whop Checkout';
        dlgLink.href = checkoutUrl;
      }
      if (dlgRef) dlgRef.hidden = false;
    }

    const pwBox = document.getElementById('sg-pw-pending');
    const pwBtn = document.getElementById('sg-pw-confirm-btn');
    const pwLink = document.getElementById('sg-pw-live-link');
    const pwRef = document.getElementById('sg-pw-refresh-btn');
    if (pwBox) {
      pwBox.hidden = false;
      document.getElementById('sg-pw-pending-msg').textContent = msg;
      if (pwBtn) pwBtn.hidden = cj.mode !== 'sandbox' || (defenderStatus && defenderStatus.allowLocalSandboxConfirm === false);
      if (pwLink) {
        pwLink.hidden = false;
        pwLink.textContent = 'Open Whop Checkout';
        pwLink.href = checkoutUrl;
      }
      if (pwRef) pwRef.hidden = false;
    }
  }

  async function ensureBackendSessionForCheckout(msgEl) {
    if (currentUser) return true;
    const fbState = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
    if (fbState && fbState.user && typeof window.sgFirebase.syncNow === 'function') {
      setAuthFeedback(msgEl, 'Syncing your Google / Firebase session for checkout...', 'info');
      try {
        const synced = await window.sgFirebase.syncNow();
        if (synced && synced.backend && synced.backend.user) {
          currentUser = synced.backend.user;
          currentEntitlement = synced.backend.entitlement || currentEntitlement;
        }
        await refreshAccount();
        if (currentUser) return true;
      } catch (err) {
        setAuthFeedback(msgEl, err && err.message ? err.message : 'Could not sync your Firebase session with server.', 'error');
        return false;
      }
    }
    return Boolean(currentUser);
  }

  async function startCheckoutFromPaywall(planId) {
    const pwMsg = document.getElementById('sg-pw-msg');
    const checkoutUrl = window.sgWhopService?.WHOP_CHECKOUT_URL || 'https://whop.com/photorium-2/photorium-subscription/';
    track('checkout_event', { action: 'opened_whop', plan: planId, source: 'paywall' });
    setAuthFeedback(
      pwMsg,
      'Whop checkout opened in a new browser tab. After completing checkout, enter your Membership ID (mem_...) below and click Activate.',
      'success',
    );
    showPendingCheckoutBox({
      orderId: '',
      plan: planId,
      amountCents: planId === 'pro_annual' ? 10000 : 1000,
      currency: 'USD',
      provider: 'whop',
      mode: 'live',
      checkoutUrl,
    });
    document.getElementById('sg-pw-whop-id')?.focus();
    const hasSession = await ensureBackendSessionForCheckout(pwMsg);
    if (!hasSession) return;
    try {
      const cr = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planId, origin: location.origin }),
      });
      const cj = await cr.json().catch(() => ({}));
      if (cr.ok) {
        if (window.sgFirebase && typeof window.sgFirebase.recordOrderPending === 'function') {
          await window.sgFirebase.recordOrderPending({
            orderId: cj.orderId,
            planId: cj.plan,
            provider: 'whop',
            amountCents: cj.amountCents,
            mode: cj.mode,
            externalId: cj.externalId || '',
          }).catch(() => {});
        }
        showPendingCheckoutBox(cj);
      }
    } catch (_) {}
  }

  let pwViewMode = 'enter';

  function setPaywallView(view) {
    pwViewMode = view === 'plans' ? 'plans' : 'enter';
    const enterPane = document.getElementById('sg-pw-enter-pane');
    const plansPane = document.getElementById('sg-pw-plans-pane');
    const tabEnter = document.getElementById('sg-pw-tab-enter');
    const tabPlans = document.getElementById('sg-pw-tab-plans');
    if (enterPane) enterPane.hidden = pwViewMode !== 'enter';
    if (plansPane) plansPane.hidden = pwViewMode !== 'plans';
    if (tabEnter) tabEnter.classList.toggle('on', pwViewMode === 'enter');
    if (tabPlans) tabPlans.classList.toggle('on', pwViewMode === 'plans');
  }

  document.getElementById('sg-pw-tab-enter')?.addEventListener('click', () => setPaywallView('enter'));
  document.getElementById('sg-pw-tab-plans')?.addEventListener('click', () => setPaywallView('plans'));
  document.getElementById('sg-pw-goto-plans-link')?.addEventListener('click', () => setPaywallView('plans'));
  document.getElementById('sg-pw-guest-btn')?.addEventListener('click', async () => {
    if (isTrialExpiredState(currentEntitlement)) {
      window.sgWhopService?.setGuestMode?.(false);
      setPaywallView('plans');
      return;
    }
    window.sgWhopService?.setGuestMode?.(true);
    window.sgWhopService?.setOfflineLibraryMode?.(false);
    try { localStorage.setItem('sg.onboardingCompleted', '1'); } catch (_) {}
    updateHeaderBadge(currentEntitlement);
    await syncPaywallLock(currentEntitlement);
    track('guest_mode_enter', { source: 'paywall_cta' });
  });

  async function syncPaywallLock(ent) {
    const fbState = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
    const activeAuthUser = currentUser || (fbState && fbState.user
      ? {
          email: fbState.user.email || '',
          name: fbState.user.displayName || fbState.user.email || 'Firebase User',
        }
      : null);
    const whopActive = hasVerifiedWhopPro();
    const trialExpired = Boolean(!whopActive && !ent?.is_vip && isTrialExpiredState(ent));
    if (trialExpired) {
      window.sgWhopService?.setOfflineLibraryMode?.(false);
      window.sgWhopService?.setGuestMode?.(false);
    }
    const guestActive = Boolean(
      !defenderAlert &&
      !whopActive &&
      !trialExpired &&
      !(currentUser && ent && ent.entitled) &&
      window.sgWhopService?.isGuestMode?.(),
    );
    const offlineLib = Boolean(
      !defenderAlert &&
      !whopActive &&
      !trialExpired &&
      !guestActive &&
      !(currentUser && ent && ent.entitled) &&
      window.sgWhopService?.isOfflineLibraryMode?.(),
    );
    const locked = Boolean(defenderAlert || (!whopActive && !offlineLib && !guestActive && (!currentUser || !ent || !ent.entitled || trialExpired)));
    document.body.classList.toggle('sg-offline-library-only', offlineLib);
    setWorkspaceInert(locked || Boolean(window.__SG_ONBOARDING_ACTIVE__));
    if (window.__SG_ONBOARDING_ACTIVE__ && !defenderAlert && locked) {
      paywall.hidden = true;
      return;
    }
    if (!locked) {
      paywall.hidden = true;
      syncWhopInputs();
      if (offlineLib && document.body?.dataset?.m !== 'lib') {
        document.getElementById('tL')?.click?.();
      }
      if (!studioUnlocked && (whopActive || guestActive || (currentUser && ent && ent.entitled))) {
        studioUnlocked = true;
        if (guestActive) {
          try {
            window.refresh?.();
            window.loadColls?.();
            window.loadPresets?.();
          } catch (_) {}
        }
        window.dispatchEvent(new CustomEvent('sg:studio-unlocked', { detail: { user: currentUser, entitlement: ent, whop: whopVerifiedRecord, guest: guestActive } }));
      }
      return;
    }
    studioUnlocked = false;
    toggleFileMenu(false);
    if (dlg.open && !window.sgFirebase?.isOwnerAdmin?.()) dlg.close();
    await ensurePlansLoaded();
    syncWhopInputs();

    const defBox = document.getElementById('sg-pw-defender-box');
    const defMsg = document.getElementById('sg-pw-defender-msg');
    const viewTabs = document.getElementById('sg-pw-view-tabs');
    const authBox = document.getElementById('sg-pw-auth-box');
    const guestCard = document.getElementById('sg-pw-guest-card');
    const pwOut = document.getElementById('sg-pw-logged-out');
    const pwVerify = document.getElementById('sg-pw-verify-box');
    const pwIn = document.getElementById('sg-pw-logged-in');
    const plansEl = document.getElementById('sg-pw-plans');
    const pendEl = document.getElementById('sg-pw-pending');
    const offlineBtn = document.getElementById('sg-pw-offline-btn');
    const deviceBlocked = Boolean(ent && ent.deviceTrialBlocked);
    if (offlineBtn) offlineBtn.hidden = Boolean(trialExpired || defenderAlert || deviceBlocked);
    if (guestCard) guestCard.hidden = Boolean(trialExpired || defenderAlert || deviceBlocked);

    if (defenderAlert) {
      const enterPane = document.getElementById('sg-pw-enter-pane');
      const plansPane = document.getElementById('sg-pw-plans-pane');
      document.getElementById('sg-pw-eyebrow').textContent = 'Photorium Defender · Anti-Crack Lock';
      document.getElementById('sg-pw-title').textContent = 'Application Blocked by Photorium Defender';
      document.getElementById('sg-pw-sub').textContent = 'Unauthorized modifications, cracks, clock rollback, or offline license bypasses are strictly blocked.';
      if (defBox) defBox.hidden = false;
      if (viewTabs) viewTabs.hidden = true;
      if (enterPane) enterPane.hidden = true;
      if (plansPane) plansPane.hidden = true;
      if (authBox) authBox.hidden = true;
      if (plansEl) plansEl.hidden = true;
      if (pendEl) pendEl.hidden = true;
      if (defMsg) defMsg.textContent = defenderAlert.error || defenderAlert.reason || ('Security violation (' + (defenderAlert.code || 'TAMPER_DETECTED') + '). Re-download the official app from Photorium.');
      paywall.hidden = false;
      return;
    }

    if (defBox) defBox.hidden = true;
    if (viewTabs) viewTabs.hidden = false;
    if (authBox) authBox.hidden = false;
    if (pwVerify) pwVerify.hidden = true;

    if (!activeAuthUser) {
      document.getElementById('sg-pw-eyebrow').textContent = deviceBlocked
        ? 'Device Trial Limit Reached · Whop Pro Subscription Required'
        : trialExpired
          ? '7-Day Trial Ended · Whop Pro Subscription Required'
          : 'Enter Photorium Studio';
      document.getElementById('sg-pw-title').textContent = deviceBlocked
        ? 'Free Trial Already Used on This Device'
        : trialExpired
          ? 'Your 7-Day Free Trial Has Ended'
          : 'Open Studio as Guest or Sign In';
      document.getElementById('sg-pw-sub').textContent = deviceBlocked
        ? (ent?.trialBlockedReason || 'This device has already used its 7-day free trial. Please subscribe to unlock Photorium.')
        : trialExpired
          ? 'Your one-time 7-day free trial is finished. Subscribe on Whop ($10/month Monthly Plan or $100/year Annual Plan — Save $20/yr) and activate your Membership ID (mem_...) to continue.'
          : 'Start editing right away with core tools in Guest Mode, or sign in with Firebase to sync your library and trials across devices.';
      if (deviceBlocked) {
        setAuthFeedback(
          document.getElementById('sg-pw-msg'),
          ent?.trialBlockedReason || 'This device has already used its 7-day free trial. Please subscribe to unlock Photorium.',
          'error',
        );
      }
      pwOut.hidden = false;
      pwIn.hidden = true;
      if (plansEl) {
        plansEl.hidden = false;
        renderPlanCards(plansEl, cachedPlans, ent || {}, '', startCheckoutFromPaywall);
      }
      setPaywallView(deviceBlocked || trialExpired ? 'plans' : 'enter');
      paywall.hidden = false;
      return;
    }

    const hasLicenseErr = Boolean(ent && ent.licenseError);
    const isCanceled = ent && ent.status === 'subscription_canceled';
    const isSyncPending = !currentUser && Boolean(fbState && fbState.user);
    document.getElementById('sg-pw-eyebrow').textContent = hasLicenseErr
      ? 'Online License Verification Required · Defender'
      : deviceBlocked
        ? 'Device Trial Used · Whop Subscription Required'
        : isSyncPending
          ? 'Firebase Signed In · Subscribe via Whop'
          : isCanceled
            ? 'Subscription Canceled · Active Whop Membership Required'
            : trialExpired
              ? '7-Day Trial Ended · Subscription Required'
              : 'Whop Subscription Required · Pro Studio';
    document.getElementById('sg-pw-title').textContent = hasLicenseErr
      ? 'Reconnect to Verify Your Photorium License'
      : deviceBlocked
        ? 'Free Trial Already Used on This Device'
        : isSyncPending
          ? 'Choose Your Photorium Plan on Whop'
          : isCanceled
            ? 'Your Photorium Subscription Was Canceled'
            : trialExpired
              ? 'Your 7-Day Free Trial Has Ended'
              : 'Activate Whop Pro to Unlock Studio';
    document.getElementById('sg-pw-sub').textContent = hasLicenseErr
      ? String(ent.licenseError)
      : deviceBlocked
        ? (ent?.trialBlockedReason || 'This device has already used its 7-day free trial. Please subscribe to unlock Photorium.')
        : trialExpired
          ? 'Your one-time 7-day trial has finished (persists across app updates). Subscribe to Monthly Plan ($10/month) or Annual Plan ($100/year — Save $20/yr) on Whop and activate your Membership ID (mem_...) below to continue.'
          : 'Subscribe to Monthly Plan ($10/month) or Annual Plan ($100/year — Save $20/yr) on Whop, then activate your Membership ID (mem_...) below.';
    if (hasLicenseErr) {
      setAuthFeedback(document.getElementById('sg-pw-msg'), String(ent.licenseError), 'error');
    } else if (deviceBlocked) {
      setAuthFeedback(
        document.getElementById('sg-pw-msg'),
        ent?.trialBlockedReason || 'This device has already used its 7-day free trial. Please subscribe to unlock Photorium.',
        'error',
      );
    } else if (trialExpired) {
      setAuthFeedback(document.getElementById('sg-pw-msg'), '7-day trial finished. Subscribe via Whop and activate your Membership ID (mem_...) to continue.', 'error');
    }

    pwOut.hidden = true;
    pwIn.hidden = false;
    document.getElementById('sg-pw-user-email').textContent = `${activeAuthUser.name || ''} (${activeAuthUser.email})`.trim();
    const syncPill = document.getElementById('sg-pw-sync-pill');
    if (syncPill) {
      syncPill.textContent = hasLicenseErr
        ? '· Offline / License Unverified'
        : currentUser
          ? '· Firebase & Server Synced'
          : '· Ready to Checkout';
    }

    if (plansEl) {
      plansEl.hidden = false;
      renderPlanCards(plansEl, cachedPlans, ent || {}, ent?.activePlanId || '', startCheckoutFromPaywall);
    }
    setPaywallView('plans');
    paywall.hidden = false;
  }

  // Block Escape from closing anything while paywall lock is active, except closing the standalone request modal
  document.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape' && vipReqModal && vipReqModal.open) {
        vipReqModal.close();
        ev.stopPropagation();
        return;
      }
      if (ev.key === 'Escape' && !paywall.hidden) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    },
    true,
  );

  askVipBtn.onclick = () => {
    if (window.sgFirebase?.isOwnerAdmin?.()) openVipAdminConsole();
    else openVipRequestModal();
  };
  document.querySelectorAll('[data-sg-ask-vip]').forEach((btn) => {
    btn.onclick = () => {
      if (window.sgFirebase?.isOwnerAdmin?.()) openVipAdminConsole();
      else openVipRequestModal();
    };
  });
  document.getElementById('sg-vip-req-admin-btn')?.addEventListener('click', openVipAdminConsole);
  document.getElementById('sg-vip-req-close').onclick = () => vipReqModal.close();

  async function submitVipRequestInFirestore(requestedTier, noteVal, msgEl) {
    if (!window.sgFirebase || typeof window.sgFirebase.submitVipRequest !== 'function') {
      setAuthFeedback(msgEl, 'Firebase client bridge is still loading. Try again in a moment.', 'error');
      return;
    }
    const j = await window.sgFirebase.submitVipRequest({
      requested_tier: requestedTier,
      note: noteVal,
    });
    currentVipReqTier = j.requested_tier || requestedTier;
    currentVipReqStatus = j.status === 'approved' ? 'approved' : j.status === 'rejected' ? 'rejected' : 'pending';
    const fbUser = window.sgFirebase.getState?.()?.user;
    const emailWrap = document.getElementById('sg-vip-req-email-wrap');
    const emailInput = document.getElementById('sg-vip-req-email');
    if (emailWrap && fbUser) emailWrap.hidden = false;
    if (emailInput && fbUser?.email) emailInput.value = fbUser.email;
    updateVipRequestControls();
    syncVipRequestBanner();
    setAuthFeedback(
      msgEl,
      currentVipReqStatus === 'approved'
        ? 'Lifetime VIP active on your account!'
        : 'Request saved in Firebase Firestore (pending approval). You will unlock automatically once approved.',
      'success'
    );
    if (currentVipReqStatus === 'approved') {
      await refreshAccount();
    }
  }

  async function handleVipOAuthRequest(providerLabel, methodName, btn) {
    const tierSelect = document.getElementById('sg-vip-req-tier');
    const noteInput = document.getElementById('sg-vip-req-note');
    const msgEl = document.getElementById('sg-vip-req-msg');
    const requestedTier = tierSelect?.value === 'pro' ? 'pro' : 'full_academy';
    const noteVal = (noteInput?.value || '').trim().slice(0, 500);

    if (!window.sgFirebase || typeof window.sgFirebase[methodName] !== 'function') {
      setAuthFeedback(msgEl, 'Firebase client bridge is still loading.', 'error');
      return;
    }
    const prev = btn.textContent;
    btn.disabled = true;
    btn.textContent = `Connecting ${providerLabel}...`;
    setAuthFeedback(msgEl, `Signing in with ${providerLabel} and submitting request to Firebase...`, 'info');
    try {
      await window.sgFirebase[methodName]();
      await submitVipRequestInFirestore(requestedTier, noteVal, msgEl);
      await refreshAccount();
    } catch (err) {
      setAuthFeedback(msgEl, err?.message || `Could not sign in with ${providerLabel} or submit request.`, 'error', err?.code || '');
    } finally {
      btn.disabled = false;
      btn.textContent = prev;
    }
  }

  document.getElementById('sg-vip-req-google-btn').addEventListener('click', function () {
    handleVipOAuthRequest('Google', 'signInWithGoogle', this);
  });
  document.getElementById('sg-vip-req-fb-btn')?.addEventListener('click', function () {
    handleVipOAuthRequest('Facebook', 'signInWithFacebook', this);
  });
  document.getElementById('sg-vip-req-apple-btn')?.addEventListener('click', function () {
    handleVipOAuthRequest('Apple', 'signInWithApple', this);
  });

  document.getElementById('sg-vip-req-email-signin-btn').addEventListener('click', () => {
    if (vipReqModal.open) vipReqModal.close();
    if (!paywall.hidden) {
      document.getElementById('sg-pw-email')?.focus();
    } else {
      if (!dlg.open) dlg.showModal();
      showPane('sg-pane-acct');
      document.getElementById('sg-auth-email')?.focus();
    }
  });

  document.getElementById('sg-vip-req-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const tierSelect = document.getElementById('sg-vip-req-tier');
    const noteInput = document.getElementById('sg-vip-req-note');
    const submitEl = document.getElementById('sg-vip-req-submit');
    const msgEl = document.getElementById('sg-vip-req-msg');

    const requestedTier = tierSelect?.value === 'pro' ? 'pro' : 'full_academy';
    const noteVal = (noteInput?.value || '').trim().slice(0, 500);

    const fbState = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
    if (!fbState || !fbState.user) {
      setAuthFeedback(msgEl, 'Please click "Continue with Google & Submit Request" or sign in with Email first.', 'error');
      return;
    }

    const prevText = submitEl ? submitEl.textContent : '';
    if (submitEl) {
      submitEl.disabled = true;
      submitEl.textContent = 'Saving to Firebase...';
    }
    setAuthFeedback(msgEl, 'Saving lifetime access request to Firebase Firestore...', 'info');
    try {
      await submitVipRequestInFirestore(requestedTier, noteVal, msgEl);
    } catch (err) {
      setAuthFeedback(msgEl, err?.message || 'Could not submit lifetime access request.', 'error');
    } finally {
      if (submitEl) {
        submitEl.disabled = false;
        submitEl.textContent = currentVipReqStatus === 'pending' ? 'Update Pending Request' : prevText || 'Submit Lifetime Access Request';
      }
    }
  });

  // Intercept HTTP calls to attach Bearer token + X-Firebase-Token (for verified Firestore VIP checks) and handle 401/402/403
  if (typeof window.fetch === 'function' && !window.__SG_PAYWALL_FETCH_WRAPPED__) {
    window.__SG_PAYWALL_FETCH_WRAPPED__ = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      let reqUrl = '';
      try {
        reqUrl = typeof input === 'string' ? input : input?.url || '';
      } catch (_) {}
      const isSameOrigin = !/^https?:\/\//i.test(reqUrl) || reqUrl.startsWith(location.origin);
      let nextInit = init;
      if (isSameOrigin) {
        const tok =
          (window.sgFirebase && typeof window.sgFirebase.getBackendToken === 'function' && window.sgFirebase.getBackendToken()) ||
          (() => {
            try { return sessionStorage.getItem('sg.sessionToken'); } catch (_) { return null; }
          })();
        const existingHeaders = new Headers(
          (init && init.headers) || (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined) || {},
        );
        if (tok && !existingHeaders.has('Authorization')) {
          existingHeaders.set('Authorization', 'Bearer ' + tok);
        } else if (!tok && window.sgWhopService?.isGuestMode?.()) {
          if (!existingHeaders.has('X-Photorium-Guest')) existingHeaders.set('X-Photorium-Guest', '1');
          try {
            if (!document.cookie.includes('sg_guest=1')) {
              document.cookie = 'sg_guest=1; path=/; SameSite=Lax';
            }
          } catch (_) {}
        }
        let reqPath = reqUrl;
        if (reqPath.startsWith(location.origin)) reqPath = reqPath.slice(location.origin.length);
        const needsFbToken =
          reqPath.startsWith('/api/') ||
          reqPath.startsWith('/auth/') ||
          reqPath.startsWith('/photos') ||
          reqPath.startsWith('/collections') ||
          reqPath.startsWith('/presets') ||
          reqPath.startsWith('/restore/') ||
          reqPath.startsWith('/colorize/') ||
          reqPath.startsWith('/upscale/') ||
          reqPath.startsWith('/segment/') ||
          reqPath.startsWith('/refine/') ||
          reqPath.startsWith('/export/') ||
          reqPath === '/chat';
        if (needsFbToken && !existingHeaders.has('X-Firebase-Token') && window.sgFirebase && typeof window.sgFirebase.getIdToken === 'function') {
          try {
            const fbTok = await window.sgFirebase.getIdToken();
            if (fbTok) existingHeaders.set('X-Firebase-Token', fbTok);
          } catch (_) {}
        }
        try {
          const devId = (window.sgFirebase && typeof window.sgFirebase.getDeviceId === 'function' && window.sgFirebase.getDeviceId()) || localStorage.getItem('sg.deviceId.v1') || '';
          if (devId && !existingHeaders.has('X-Device-Id')) {
            existingHeaders.set('X-Device-Id', devId);
          }
        } catch (_) {}
        nextInit = { ...(init || {}), credentials: (init && init.credentials) || 'same-origin', headers: existingHeaders };
      }

      const res = await origFetch(input, nextInit);
      if (res && res.status === 402) {
        try {
          const data = await res.clone().json();
          if (data && data.code === 'SUBSCRIPTION_REQUIRED' && data.entitlement) {
            if (hasVerifiedWhopPro()) {
              updateHeaderBadge(currentEntitlement);
              syncPaywallLock(currentEntitlement);
              return res;
            }
            const wasVipOrPro = Boolean(currentEntitlement && (currentEntitlement.is_vip || currentEntitlement.status === 'pro'));
            if (wasVipOrPro && !reqUrl.includes('/api/entitlement') && !window.__SG_REVERIFYING_402__) {
              window.__SG_REVERIFYING_402__ = true;
              refreshEntitlement().finally(() => { window.__SG_REVERIFYING_402__ = false; });
              return res;
            }
            currentEntitlement = data.entitlement;
            updateHeaderBadge(currentEntitlement);
            syncPaywallLock(currentEntitlement);
          }
        } catch (_) {}
      } else if (res && res.status === 401 && !reqUrl.includes('/api/auth/') && !reqUrl.includes('/api/entitlement')) {
        try {
          const data = await res.clone().json();
          if (data && data.code === 'AUTH_REQUIRED') {
            if (hasVerifiedWhopPro() || window.sgWhopService?.isOfflineLibraryMode?.()) {
              updateHeaderBadge(currentEntitlement);
              syncPaywallLock(currentEntitlement);
              return res;
            }
            const fbUserActive = Boolean(window.sgFirebase?.getState?.()?.user);
            if (fbUserActive && !window.__SG_REVERIFYING_401__) {
              window.__SG_REVERIFYING_401__ = true;
              refreshEntitlement().finally(() => { window.__SG_REVERIFYING_401__ = false; });
              return res;
            }
            try { sessionStorage.removeItem('sg.sessionToken'); } catch (_) {}
            currentUser = null;
            const guestStaysUnlocked = Boolean(
              window.sgWhopService?.isGuestMode?.() &&
              (reqUrl.includes('/api/cloud/') ||
                reqUrl.includes('/api/vip/') ||
                reqUrl.includes('/api/billing/') ||
                reqUrl.includes('/api/analytics/') ||
                reqUrl.includes('/api/academy/') ||
                reqUrl.includes('/api/lrc/') ||
                reqUrl.includes('/api/sort/') ||
                reqUrl.includes('/api/gemini/') ||
                reqUrl.includes('/api/ai/') ||
                reqUrl.includes('/api/gen/') ||
                reqUrl.includes('/api/raw/') ||
                reqUrl.includes('/api/diag/') ||
                reqUrl.includes('/api/catalog/') ||
                reqUrl.includes('/api/brand-kits') ||
                reqUrl.includes('/photos') ||
                reqUrl.includes('/collections') ||
                reqUrl.includes('/presets') ||
                reqUrl.includes('/facets') ||
                reqUrl.includes('/backups') ||
                reqUrl.includes('/thumb/') ||
                reqUrl.includes('/decode/') ||
                reqUrl.includes('/export/') ||
                reqUrl.includes('/segment/') ||
                reqUrl.includes('/refine/') ||
                reqUrl.includes('/restore/') ||
                reqUrl.includes('/colorize/') ||
                reqUrl.includes('/upscale/') ||
                reqUrl.includes('/chat') ||
                reqUrl.includes('/collab/'))
            );
            if (!guestStaysUnlocked) {
              currentEntitlement = {
                entitled: false,
                status: 'auth_required',
                tier: 'locked',
                reason: 'auth_required',
                requiresSubscription: false,
              };
            }
            updateHeaderBadge(currentEntitlement);
            syncPaywallLock(currentEntitlement);
          }
        } catch (_) {}
      } else if (res && res.status === 403) {
        try {
          const data = await res.clone().json();
          if (data && data.tamperDetected) {
            defenderAlert = data;
            updateHeaderBadge(currentEntitlement);
            syncPaywallLock(currentEntitlement);
          }
        } catch (_) {}
      }
      return res;
    };
  }

  function stopTrialCountdownTicker() {
    if (trialCountdownTimer) {
      clearInterval(trialCountdownTimer);
      trialCountdownTimer = null;
    }
  }

  function renderLiveTrialText() {
    const ent = currentEntitlement;
    if (!ent || ent.is_vip || hasVerifiedWhopPro() || ent.status === 'pro') {
      stopTrialCountdownTicker();
      return;
    }
    if (ent.status !== 'trial') {
      stopTrialCountdownTicker();
      return;
    }
    const remMs = getTrialRemainingMs(ent);
    if (remMs <= 0) {
      stopTrialCountdownTicker();
      window.sgWhopService?.setOfflineLibraryMode?.(false);
      currentEntitlement = {
        ...ent,
        entitled: false,
        plan: 'expired',
        status: 'trial_expired',
        tier: 'locked',
        reason: 'trial_expired',
        requiresSubscription: true,
        activePlanId: 'locked',
        trialDaysRemaining: 0,
        remainingMs: 0,
      };
      updateHeaderBadge(currentEntitlement);
      const acctPlan = document.getElementById('sg-acct-plan');
      if (acctPlan) acctPlan.textContent = 'TRIAL EXPIRED — SUBSCRIPTION REQUIRED';
      const billEnt = document.getElementById('sg-bill-ent');
      if (billEnt) {
        billEnt.textContent = 'LOCKED — Whop Pro Subscription Required';
        billEnt.className = 'sg-pub-err';
      }
      const billTier = document.getElementById('sg-bill-tier-val');
      if (billTier) billTier.textContent = 'Whop Subscription Required';
      syncPaywallLock(currentEntitlement);
      refreshEntitlement();
      return;
    }

    updateHeaderBadge(ent);
    const fullStr = formatTrialCountdown(remMs, false);
    const compactStr = formatTrialCountdown(remMs, true);
    const ends = formatTrialDate(ent.trialEndsAt);
    const starts = formatTrialDate(ent.trialStartedAt);
    const acctPlan = document.getElementById('sg-acct-plan');
    if (acctPlan && currentUser && !ent.is_vip && !hasVerifiedWhopPro()) {
      acctPlan.textContent = `7-DAY TRIAL · ${fullStr} left`;
    }
    const profTrialEl = document.getElementById('sg-prof-trial-val');
    if (profTrialEl && !ent.is_vip && !hasVerifiedWhopPro()) {
      profTrialEl.textContent = `Active · ${fullStr} left`;
      profTrialEl.className = 'sg-pub-warn';
    }
    const profTrialDates = document.getElementById('sg-prof-trial-dates');
    if (profTrialDates && !ent.is_vip && !hasVerifiedWhopPro()) {
      profTrialDates.textContent = `${starts ? 'Started ' + starts : ''}${starts && ends ? ' · ' : ''}${ends ? 'Ends ' + ends : ''}`;
    }
    const billEnt = document.getElementById('sg-bill-ent');
    if (billEnt && !ent.is_vip && !hasVerifiedWhopPro()) {
      billEnt.textContent = `7-Day Trial Active · ${fullStr} left${ends ? ` (ends ${ends})` : ''}`;
      billEnt.className = 'sg-pub-warn';
    }
    const billTier = document.getElementById('sg-bill-tier-val');
    if (billTier && !ent.is_vip && !hasVerifiedWhopPro()) {
      billTier.textContent = `7-Day Free Trial (${compactStr} left)`;
    }
  }

  function startTrialCountdownTicker(ent) {
    stopTrialCountdownTicker();
    if (!ent || ent.is_vip || hasVerifiedWhopPro() || ent.status !== 'trial') return;
    if (getTrialRemainingMs(ent) <= 0) {
      renderLiveTrialText();
      return;
    }
    trialCountdownTimer = setInterval(renderLiveTrialText, 1000);
  }

  function scheduleTrialExpiryCheck(ent) {
    if (trialExpiryTimer) {
      clearTimeout(trialExpiryTimer);
      trialExpiryTimer = null;
    }
    startTrialCountdownTicker(ent);
    const remMs = getTrialRemainingMs(ent);
    if (ent && ent.status === 'trial' && Number.isFinite(remMs) && remMs > 0) {
      const delay = Math.min(remMs + 300, 2147483000);
      trialExpiryTimer = setTimeout(() => {
        refreshEntitlement();
      }, delay);
    }
  }

  async function refreshEntitlement() {
    try {
      const defRes = await fetch('/api/defender/status').catch(() => null);
      if (defRes && !defRes.ok) {
        const dj = await defRes.json().catch(() => null);
        if (dj) defenderStatus = dj;
        if (dj && dj.tamperDetected) {
          defenderAlert = dj;
        }
      } else if (defRes && defRes.ok) {
        const dj = await defRes.json().catch(() => null);
        if (dj) defenderStatus = dj;
        if (dj && dj.tamperDetected) defenderAlert = dj;
        else if (dj && dj.ok) defenderAlert = null;
      }
      let r = await fetch('/api/entitlement', { cache: 'no-store' });
      if (r.ok) {
        let j = await r.json();
        if (j.licenseError && navigator.onLine !== false && !licenseRenewalAttempted && window.sgFirebase?.syncNow) {
          licenseRenewalAttempted = true;
          try {
            await window.sgFirebase.syncNow();
            const r2 = await fetch('/api/entitlement', { cache: 'no-store' });
            if (r2.ok) j = await r2.json();
          } catch (_) {}
        }
        if (!j.licenseError) licenseRenewalAttempted = false;
        if (j.serverNowMs) updateServerClockOffset(j.serverNowMs);
        currentUser = j.user || null;
        currentEntitlement = {
          entitled: Boolean(j.entitled),
          is_vip: Boolean(j.is_vip),
          plan: j.plan || null,
          access_level: j.access_level || null,
          status: j.status,
          tier: j.tier,
          reason: j.reason,
          licenseError: j.licenseError || '',
          requiresSubscription: Boolean(j.requiresSubscription),
          deviceId: j.deviceId || '',
          deviceTrialBlocked: Boolean(j.deviceTrialBlocked),
          trialBlockedReason: j.trialBlockedReason || '',
          whopStatus: j.whopStatus || '',
          whopPlanId: j.whopPlanId || '',
          whopRenewsAt: j.whopRenewsAt || null,
          activePlanId: j.activePlanId || (j.is_vip ? (j.access_level === 'pro' ? 'vip_pro' : 'vip_full_academy') : j.status === 'trial' ? 'trial_7d' : j.status === 'pro' ? 'pro_monthly' : 'locked'),
          trialDaysTotal: Number(j.trialDaysTotal || 7),
          trialDaysRemaining: Number(j.trialDaysRemaining || 0),
          remainingMs: Number(j.remainingMs || 0),
          trialStartedAt: j.trialStartedAt || null,
          trialEndsAt: j.trialEndsAt || null,
          serverNowMs: Number(j.serverNowMs || Date.now()),
        };
        if (j.is_vip) {
          currentVipReqStatus = 'approved';
          currentVipReqTier = j.access_level || 'full_academy';
        } else if (j.user) {
          currentVipReqStatus = j.vip_request_status || 'none';
          if (j.vip_request_tier) currentVipReqTier = j.vip_request_tier;
        } else {
          currentVipReqStatus = 'none';
        }
        updateHeaderBadge(currentEntitlement);
        updateVipRequestControls();
        scheduleTrialExpiryCheck(currentEntitlement);
        await syncPaywallLock(currentEntitlement);
        window.dispatchEvent(new CustomEvent('sg:entitlement-updated', { detail: { user: currentUser, entitlement: currentEntitlement } }));
        return currentEntitlement;
      }
    } catch (_) {}
    updateHeaderBadge(currentEntitlement);
    updateVipRequestControls();
    await syncPaywallLock(currentEntitlement);
    return currentEntitlement;
  }

  function updateOwnerAdminTabVisibility() {
    const tabBtn = document.getElementById('sg-tab-vip-admin');
    if (!tabBtn) return;
    const isOwner = Boolean(window.sgFirebase && typeof window.sgFirebase.isOwnerAdmin === 'function' && window.sgFirebase.isOwnerAdmin());
    tabBtn.hidden = !isOwner;
    if (isOwner) {
      ensureVipAdminQueueSubscribed();
    } else {
      vipAdminRows = [];
      stopVipAdminQueue();
      const adminPane = document.getElementById('sg-pane-vip-admin');
      if (adminPane && !adminPane.hidden) showPane('sg-pane-acct');
    }
    updateVipRequestControls();
  }

  function stopVipAdminQueue() {
    if (vipAdminUnsub) {
      try { vipAdminUnsub(); } catch (_) {}
      vipAdminUnsub = null;
    }
  }

  function renderVipAdminSummary() {
    const sumEl = document.getElementById('sg-vip-admin-summary');
    if (!sumEl) return;
    const total = vipAdminRows.length;
    const pending = vipAdminRows.filter((r) => r.status === 'pending').length;
    const approved = vipAdminRows.filter((r) => r.status === 'approved').length;
    const rejected = vipAdminRows.filter((r) => r.status === 'rejected').length;
    sumEl.innerHTML = `
      <span>Total: <b>${total}</b></span>
      <span>Pending: <b style="color:#fcd34d">${pending}</b></span>
      <span>Approved: <b style="color:#34d399">${approved}</b></span>
      <span>Declined: <b style="color:#fb7185">${rejected}</b></span>
    `;
  }

  function renderVipAdminRows() {
    const listEl = document.getElementById('sg-vip-admin-list');
    if (!listEl) return;
    renderVipAdminSummary();
    if (!vipAdminRows || !vipAdminRows.length) {
      listEl.textContent = 'No Lifetime VIP requests recorded in Firebase Firestore yet.';
      return;
    }
    const q = vipAdminSearch.trim().toLowerCase();
    const filtered = vipAdminRows.filter((r) => {
      if (vipAdminFilter !== 'all' && r.status !== vipAdminFilter) return false;
      if (!q) return true;
      return (
        String(r.email || '').toLowerCase().includes(q) ||
        String(r.uid || '').toLowerCase().includes(q) ||
        String(r.note || '').toLowerCase().includes(q)
      );
    });
    if (!filtered.length) {
      listEl.textContent = 'No Lifetime VIP requests match the active filter or search.';
      return;
    }
    listEl.innerHTML = `
      <table class="sg-bill-tbl sg-vip-admin-tbl">
        <thead><tr><th>Email</th><th>UID</th><th>Tier</th><th>Status</th><th>Note</th><th>Actions</th></tr></thead>
        <tbody>
          ${filtered.map((r) => {
            const stCls = r.status === 'approved' ? 'sg-status-paid' : r.status === 'rejected' ? 'sg-status-canceled' : 'sg-status-pending';
            const shortUid = r.uid ? `${r.uid.slice(0, 8)}...` : '—';
            const statusLabel = r.status === 'rejected' ? 'declined' : r.status;
            return `<tr>
              <td>${esc(r.email)}</td>
              <td title="${esc(r.uid || '')}"><code>${esc(shortUid)}</code></td>
              <td>${r.requested_tier === 'pro' ? 'Pro' : 'Full Academy'}</td>
              <td><span class="sg-status-pill ${stCls}">${esc(statusLabel)}</span></td>
              <td style="max-width:170px;word-break:break-word">${esc(r.note || '—')}</td>
              <td>
                <div class="sg-vip-admin-actions">
                  <button type="button" data-vip-act="approve_full" data-vip-doc="${esc(r.docId)}">Approve Full</button>
                  <button type="button" data-vip-act="approve_pro" data-vip-doc="${esc(r.docId)}">Approve Pro</button>
                  <button type="button" data-vip-act="reject" data-vip-doc="${esc(r.docId)}">Decline</button>
                  <button type="button" data-vip-act="reset_pending" data-vip-doc="${esc(r.docId)}">Reset Pending</button>
                  <button type="button" class="sg-vip-danger-btn" data-vip-act="delete" data-vip-doc="${esc(r.docId)}">Delete</button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    `;
    listEl.querySelectorAll('[data-vip-act]').forEach((btn) => {
      btn.onclick = async () => {
        const docId = btn.dataset.vipDoc;
        const act = btn.dataset.vipAct;
        const msgEl = document.getElementById('sg-vip-admin-msg');
        if (!docId) return;
        if (act === 'delete') {
          if (btn.dataset.armed !== '1') {
            btn.dataset.armed = '1';
            btn.textContent = 'Confirm?';
            setTimeout(() => {
              if (btn.isConnected && btn.dataset.armed === '1') {
                btn.dataset.armed = '';
                btn.textContent = 'Delete';
              }
            }, 3500);
            return;
          }
          if (!window.sgFirebase?.deleteVipRequest) return;
          btn.disabled = true;
          try {
            await window.sgFirebase.deleteVipRequest(docId);
            setAuthFeedback(msgEl, 'Deleted request from Firebase Firestore.', 'info');
          } catch (err) {
            setAuthFeedback(msgEl, err?.message || 'Failed to delete VIP request in Firebase.', 'error');
          } finally {
            btn.disabled = false;
          }
          return;
        }
        if (!window.sgFirebase?.reviewVipRequest) return;
        btn.disabled = true;
        try {
          if (act === 'approve_full') {
            await window.sgFirebase.reviewVipRequest(docId, { status: 'approved', requested_tier: 'full_academy' });
            setAuthFeedback(msgEl, 'Approved Full Academy Lifetime VIP in Firebase.', 'success');
          } else if (act === 'approve_pro') {
            await window.sgFirebase.reviewVipRequest(docId, { status: 'approved', requested_tier: 'pro' });
            setAuthFeedback(msgEl, 'Approved Pro Lifetime VIP in Firebase.', 'success');
          } else if (act === 'reset_pending') {
            await window.sgFirebase.reviewVipRequest(docId, { status: 'pending' });
            setAuthFeedback(msgEl, 'Reset request back to pending review in Firebase.', 'info');
          } else {
            await window.sgFirebase.reviewVipRequest(docId, { status: 'rejected' });
            setAuthFeedback(msgEl, 'Marked request as declined in Firebase.', 'info');
          }
        } catch (err) {
          setAuthFeedback(msgEl, err?.message || 'Failed to update VIP request in Firebase.', 'error');
        } finally {
          btn.disabled = false;
        }
      };
    });
  }

  function ensureVipAdminQueueSubscribed() {
    if (!window.sgFirebase || !window.sgFirebase.isOwnerAdmin?.() || typeof window.sgFirebase.subscribeAllVipRequests !== 'function') {
      return;
    }
    if (vipAdminUnsub) return;
    vipAdminUnsub = window.sgFirebase.subscribeAllVipRequests((rows) => {
      vipAdminRows = Array.isArray(rows) ? rows : [];
      updateVipRequestControls();
      renderVipAdminRows();
    });
  }

  function startVipAdminQueue() {
    const listEl = document.getElementById('sg-vip-admin-list');
    if (!listEl) return;
    if (!window.sgFirebase || !window.sgFirebase.isOwnerAdmin?.() || typeof window.sgFirebase.subscribeAllVipRequests !== 'function') {
      listEl.textContent = 'Owner Firebase authentication required to view all VIP requests.';
      return;
    }
    ensureVipAdminQueueSubscribed();
    renderVipAdminRows();
  }

  document.getElementById('sg-vip-admin-filters')?.addEventListener('click', (ev) => {
    const btn = ev.target?.closest?.('[data-vip-filter]');
    if (!btn) return;
    vipAdminFilter = btn.dataset.vipFilter || 'all';
    document.querySelectorAll('#sg-vip-admin-filters [data-vip-filter]').forEach((b) => {
      b.classList.toggle('on', b.dataset.vipFilter === vipAdminFilter);
    });
    renderVipAdminRows();
  });
  document.getElementById('sg-vip-admin-search')?.addEventListener('input', (ev) => {
    vipAdminSearch = String(ev.target?.value || '');
    renderVipAdminRows();
  });

  document.getElementById('sg-vip-admin-grant-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const emailEl = document.getElementById('sg-vip-grant-email');
    const uidEl = document.getElementById('sg-vip-grant-uid');
    const tierEl = document.getElementById('sg-vip-grant-tier');
    const noteEl = document.getElementById('sg-vip-grant-note');
    const btnEl = document.getElementById('sg-vip-grant-submit');
    const msgEl = document.getElementById('sg-vip-admin-msg');
    if (!window.sgFirebase?.grantManualVipInFirebase) return;
    const prev = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.textContent = 'Saving...';
    try {
      await window.sgFirebase.grantManualVipInFirebase({
        email: emailEl.value.trim(),
        uid: uidEl.value.trim() || undefined,
        requested_tier: tierEl.value === 'pro' ? 'pro' : 'full_academy',
        note: noteEl.value.trim() || undefined,
      });
      emailEl.value = '';
      uidEl.value = '';
      noteEl.value = '';
      setAuthFeedback(msgEl, 'Lifetime VIP granted directly in Firebase Firestore!', 'success');
    } catch (err) {
      setAuthFeedback(msgEl, err?.message || 'Could not grant VIP in Firebase.', 'error');
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = prev;
    }
  });

  async function refreshAccount() {
    if (refreshAccountPromise) return refreshAccountPromise;
    refreshAccountPromise = (async () => {
      const outBox = document.getElementById('sg-acct-logged-out');
      const verifyBox = document.getElementById('sg-acct-verify-box');
      const inBox = document.getElementById('sg-acct-logged-in');
      const ent = await refreshEntitlement();
      updateOwnerAdminTabVisibility();
      const fbState = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
      const activeUser = currentUser || (fbState && fbState.user ? { email: fbState.user.email || '', name: fbState.user.displayName || '' } : null);

      if (activeUser) {
        outBox.hidden = true;
        if (verifyBox) verifyBox.hidden = true;
        inBox.hidden = false;
        document.getElementById('sg-acct-email').textContent = `${activeUser.name || ''} (${activeUser.email})`.trim();
        const uidEl = document.getElementById('sg-acct-uid');
        const fbUid = fbState?.user?.uid || activeUser.id || '';
        if (uidEl) uidEl.textContent = fbUid ? `UID: ${fbUid}` : '';
        const provEl = document.getElementById('sg-acct-provider');
        const provId = fbState?.user?.providerData?.[0]?.providerId || 'Firebase Auth';
        if (provEl) provEl.textContent = provId === 'google.com' ? 'Google (Firebase)' : provId === 'facebook.com' ? 'Facebook (Firebase)' : provId === 'apple.com' ? 'Apple (Firebase)' : 'Firebase Auth';

        const devId = ent?.deviceId || window.sgFirebase?.getDeviceId?.() || '';
        const devEl = document.getElementById('sg-prof-device-val');
        if (devEl) {
          devEl.textContent = ent?.deviceTrialBlocked
            ? `Device locked (trial already used): ${devId ? devId.slice(0, 14) + '…' : 'registered'}`
            : devId
              ? `Device bound: ${devId.slice(0, 14)}…`
              : 'Device fingerprint active';
        }

        const planEl = document.getElementById('sg-acct-plan');
        const subValEl = document.getElementById('sg-prof-sub-val');
        const trialValEl = document.getElementById('sg-prof-trial-val');
        const trialDatesEl = document.getElementById('sg-prof-trial-dates');
        const memValEl = document.getElementById('sg-prof-mem-val');
        const renewsValEl = document.getElementById('sg-prof-renews-val');

        const memId = whopVerifiedRecord?.membershipId || currentUser?.whopMembershipId || '';
        const cycleLabel = (ent?.activePlanId === 'pro_annual' || ent?.whopPlanId === 'pro_annual')
          ? '$100/year (Annual Plan)'
          : (ent?.activePlanId === 'pro_monthly' || ent?.whopPlanId === 'pro_monthly')
            ? '$10/month (Monthly Plan)'
            : 'Whop Subscription';

        if (hasVerifiedWhopPro()) {
          planEl.textContent = `PRO ACTIVE`;
          planEl.className = 'sg-pub-ok';
          if (subValEl) subValEl.textContent = `${cycleLabel} · ${whopVerifiedRecord?.status || 'active'}`;
          if (memValEl) memValEl.textContent = memId || 'Active via Whop';
          if (renewsValEl) renewsValEl.textContent = whopVerifiedRecord?.renewsAt ? `Renews ${formatTrialDate(whopVerifiedRecord.renewsAt)}` : 'Active recurring access';
        } else if (ent && ent.is_vip) {
          const scopeLabel = ent.access_level === 'pro' ? 'Pro Studio' : 'Full Academy & Pro';
          planEl.innerHTML = `<span class="sg-vip-badge">Lifetime VIP Access</span>`;
          if (subValEl) subValEl.textContent = scopeLabel;
          if (memValEl) memValEl.textContent = 'Complimentary VIP';
          if (renewsValEl) renewsValEl.textContent = 'Never expires';
        } else if (ent && ent.status === 'pro') {
          planEl.textContent = 'PRO ACTIVE (WHOP)';
          planEl.className = 'sg-pub-ok';
          if (subValEl) subValEl.textContent = `${cycleLabel} · ${ent.whopStatus || 'active'}`;
          if (memValEl) memValEl.textContent = memId || 'Verified';
          if (renewsValEl) renewsValEl.textContent = ent.whopRenewsAt ? `Renews ${formatTrialDate(ent.whopRenewsAt)}` : 'Active subscription';
        } else {
          let planTxt = 'TRIAL';
          if (ent?.deviceTrialBlocked) planTxt = 'DEVICE TRIAL USED — LOCKED';
          else if (ent && ent.status === 'trial') {
            const remMs = getTrialRemainingMs(ent);
            planTxt = remMs > 0 ? `7-DAY TRIAL · ${formatTrialCountdown(remMs, false)} left` : 'TRIAL EXPIRED — LOCKED';
          } else if (ent && ent.status === 'subscription_canceled') planTxt = 'CANCELED — LOCKED';
          else if (ent && !ent.entitled) planTxt = currentUser ? 'TRIAL EXPIRED — LOCKED' : 'FIREBASE SIGNED IN — SELECT A PLAN';
          planEl.textContent = planTxt;
          planEl.className = ent && ent.entitled ? 'sg-pub-warn' : 'sg-pub-err';
          if (subValEl) subValEl.textContent = ent?.status === 'trial' ? 'Monthly ($10/mo) or Annual ($100/yr) after trial' : 'No active paid plan';
          if (memValEl) memValEl.textContent = memId || 'None';
          if (renewsValEl) renewsValEl.textContent = 'Enter mem_... in Pro & Billing';
        }

        const tStart = formatTrialDate(ent?.trialStartedAt);
        const tEnd = formatTrialDate(ent?.trialEndsAt);
        if (trialValEl && trialDatesEl) {
          if (ent?.is_vip || hasVerifiedWhopPro() || ent?.status === 'pro') {
            trialValEl.textContent = 'Bypassed (Full Access)';
            trialValEl.className = 'sg-pub-ok';
            trialDatesEl.textContent = tStart ? `Initial trial started ${tStart}` : 'Active paid / VIP license';
          } else if (ent?.deviceTrialBlocked) {
            trialValEl.textContent = 'Blocked (Device Used)';
            trialValEl.className = 'sg-pub-err';
            trialDatesEl.textContent = ent.trialBlockedReason || 'One 7-day trial per device & account';
          } else if (ent && ent.status === 'trial' && getTrialRemainingMs(ent) > 0) {
            trialValEl.textContent = `Active · ${formatTrialCountdown(getTrialRemainingMs(ent), false)} left`;
            trialValEl.className = 'sg-pub-warn';
            trialDatesEl.textContent = `${tStart ? 'Started ' + tStart : ''}${tStart && tEnd ? ' · ' : ''}${tEnd ? 'Ends ' + tEnd : ''}`;
          } else {
            trialValEl.textContent = 'Expired (0d left)';
            trialValEl.className = 'sg-pub-err';
            trialDatesEl.textContent = `${tStart ? 'Started ' + tStart : ''}${tStart && tEnd ? ' · Ended ' + tEnd : 'Subscribe to unlock'}`;
          }
        }
      } else {
        outBox.hidden = false;
        if (verifyBox) verifyBox.hidden = true;
        inBox.hidden = true;
      }
    })();
    try {
      await refreshAccountPromise;
    } finally {
      refreshAccountPromise = null;
    }
  }

  async function handleAuthSubmit(email, password, name, mode, msgTarget, btnEl) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthFeedback(msgTarget, 'Please enter a valid email address.', 'error');
      return;
    }
    if (!password || password.length < 8) {
      setAuthFeedback(msgTarget, 'Password must be at least 8 characters long.', 'error');
      return;
    }
    if (!window.sgFirebase || typeof window.sgFirebase.signInWithEmail !== 'function') {
      setAuthFeedback(msgTarget, 'Firebase client bridge is still loading. Try again in a moment.', 'error');
      return;
    }
    const prevLabel = btnEl ? btnEl.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = mode === 'register' ? 'Creating Account...' : 'Signing In...';
    }
    setAuthFeedback(msgTarget, mode === 'register' ? 'Creating account in Firebase...' : 'Signing in with Firebase...', 'info');
    try {
      const res =
        mode === 'register'
          ? await window.sgFirebase.signUpWithEmail({ email, password, name })
          : await window.sgFirebase.signInWithEmail({ email, password });
      if (res && res.backend && res.backend.user) {
        currentUser = res.backend.user;
        currentEntitlement = res.backend.entitlement || currentEntitlement;
        window.sgWhopService?.setGuestMode?.(false);
      }
      setAuthFeedback(msgTarget, 'Signed in & saved to Firebase! Entering studio...', 'success');
      track('auth_event', { action: mode + '_firebase' });
      await refreshAccount();
      await refreshBilling();
    } catch (err) {
      setAuthFeedback(
        msgTarget,
        (err && err.message) || 'Firebase authentication failed.',
        'error',
        (err && err.code) || '',
      );
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = prevLabel;
      }
    }
  }

  document.getElementById('sg-auth-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    handleAuthSubmit(
      (document.getElementById('sg-auth-email').value || '').trim(),
      document.getElementById('sg-auth-pass').value || '',
      (document.getElementById('sg-auth-name').value || '').trim(),
      authMode,
      authMsg,
      submitBtn,
    );
  });

  document.getElementById('sg-pw-auth-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    handleAuthSubmit(
      (document.getElementById('sg-pw-email').value || '').trim(),
      document.getElementById('sg-pw-pass').value || '',
      (document.getElementById('sg-pw-name').value || '').trim(),
      pwAuthMode,
      pwAuthMsg,
      pwSubmitBtn,
    );
  });

  async function handleCheckVerification(msgTarget) {
    if (!window.sgFirebase || typeof window.sgFirebase.refreshEmailVerification !== 'function') return;
    msgTarget.textContent = 'Checking Firebase verification status...';
    try {
      const res = await window.sgFirebase.refreshEmailVerification();
      if (res && res.emailVerified) {
        msgTarget.textContent = 'Email verified! Syncing your trial...';
        await refreshAccount();
        await refreshBilling();
      } else {
        msgTarget.textContent = 'Not verified yet. Open the link in your email inbox, then click Continue again.';
      }
    } catch (err) {
      msgTarget.textContent = err && err.message ? err.message : 'Could not check verification status.';
    }
  }

  async function handleResendVerification(msgTarget) {
    if (!window.sgFirebase || typeof window.sgFirebase.resendVerificationEmail !== 'function') return;
    msgTarget.textContent = 'Sending verification email...';
    try {
      const res = await window.sgFirebase.resendVerificationEmail();
      msgTarget.textContent = `Verification link re-sent to ${res?.email || 'your email'}.`;
    } catch (err) {
      msgTarget.textContent = err && err.message ? err.message : 'Could not resend email right now.';
    }
  }

  document.getElementById('sg-pw-verify-check').onclick = () => handleCheckVerification(document.getElementById('sg-pw-verify-msg'));
  document.getElementById('sg-pw-verify-resend').onclick = () => handleResendVerification(document.getElementById('sg-pw-verify-msg'));
  document.getElementById('sg-acct-verify-check').onclick = () => handleCheckVerification(document.getElementById('sg-acct-verify-msg'));
  document.getElementById('sg-acct-verify-resend').onclick = () => handleResendVerification(document.getElementById('sg-acct-verify-msg'));

  async function handleOAuthFirebaseSignIn(providerKey, providerLabel, methodName, msgTarget, btnEl) {
    if (!window.sgFirebase || typeof window.sgFirebase[methodName] !== 'function') {
      setAuthFeedback(msgTarget, 'Firebase client bridge is still loading. Try again in a moment.', 'error');
      return;
    }
    const prevText = btnEl ? btnEl.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = `Connecting ${providerLabel}...`;
    }
    setAuthFeedback(msgTarget, `Opening ${providerLabel} sign-in popup...`, 'info');
    try {
      const synced = await window.sgFirebase[methodName]();
      if (synced && synced.backend && synced.backend.user) {
        currentUser = synced.backend.user;
        currentEntitlement = synced.backend.entitlement || currentEntitlement;
        window.sgWhopService?.setGuestMode?.(false);
      }
      setAuthFeedback(msgTarget, `Signed in with ${providerLabel} & synced with Firebase!`, 'success');
      track('auth_event', { action: `${providerKey}_firebase` });
      await refreshAccount();
      await refreshBilling();
    } catch (err) {
      setAuthFeedback(msgTarget, err && err.message ? err.message : `${providerLabel} sign-in failed or was closed.`, 'error', err?.code || '');
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = prevText || `Continue with ${providerLabel}`;
      }
    }
  }

  document.getElementById('sg-google-signin').onclick = function () { handleOAuthFirebaseSignIn('google', 'Google', 'signInWithGoogle', authMsg, this); };
  document.getElementById('sg-pw-google-signin').onclick = function () { handleOAuthFirebaseSignIn('google', 'Google', 'signInWithGoogle', pwAuthMsg, this); };
  document.getElementById('sg-fb-signin')?.addEventListener('click', function () { handleOAuthFirebaseSignIn('facebook', 'Facebook', 'signInWithFacebook', authMsg, this); });
  document.getElementById('sg-pw-fb-signin')?.addEventListener('click', function () { handleOAuthFirebaseSignIn('facebook', 'Facebook', 'signInWithFacebook', pwAuthMsg, this); });
  document.getElementById('sg-apple-signin')?.addEventListener('click', function () { handleOAuthFirebaseSignIn('apple', 'Apple', 'signInWithApple', authMsg, this); });
  document.getElementById('sg-pw-apple-signin')?.addEventListener('click', function () { handleOAuthFirebaseSignIn('apple', 'Apple', 'signInWithApple', pwAuthMsg, this); });

  async function performLogout() {
    try {
      if (window.sgFirebase && typeof window.sgFirebase.signOut === 'function') {
        await window.sgFirebase.signOut();
      }
    } catch (_) {}
    await fetch('/api/auth/logout', { method: 'POST' });
    window.sgWhopService?.setGuestMode?.(false);
    pendingOrder = null;
    currentVipReqStatus = 'none';
    syncMyVipSubscription(null);
    stopVipAdminQueue();
    updateOwnerAdminTabVisibility();
    updateVipRequestControls();
    const pwPend = document.getElementById('sg-pw-pending');
    const pwMsg = document.getElementById('sg-pw-msg');
    const dlgPend = document.getElementById('sg-bill-pending');
    if (pwPend) pwPend.hidden = true;
    if (pwMsg) pwMsg.textContent = '';
    if (dlgPend) dlgPend.hidden = true;
    track('auth_event', { action: 'logout' });
    await refreshAccount();
    await refreshBilling();
  }

  document.getElementById('sg-auth-logout').onclick = performLogout;
  document.getElementById('sg-pw-logout').onclick = performLogout;
  document.getElementById('sg-pw-verify-logout').onclick = performLogout;
  document.getElementById('sg-acct-verify-logout').onclick = performLogout;
  document.getElementById('sg-acct-download-btn').onclick = () => {
    if (dlg.open) dlg.close();
    if (typeof window.openDesktopDownloadDialog === 'function') window.openDesktopDownloadDialog();
  };
  document.getElementById('sg-rel-download-btn').onclick = () => {
    if (dlg.open) dlg.close();
    if (typeof window.openDesktopDownloadDialog === 'function') window.openDesktopDownloadDialog();
  };

  async function refreshBilling() {
    const plansEl = document.getElementById('sg-bill-plans');
    const entEl = document.getElementById('sg-bill-ent');
    const modeEl = document.getElementById('sg-bill-mode');
    const tierEl = document.getElementById('sg-bill-tier-val');
    const cancelBtn = document.getElementById('sg-bill-cancel');
    const msgEl = document.getElementById('sg-bill-msg');
    const histEl = document.getElementById('sg-bill-history');

    const pr = await fetch('/api/billing/plans').then((r) => r.json()).catch(() => ({ mode: 'live', provider: 'whop', plans: [] }));
    cachedPlans = getEffectivePlans(pr.plans || []);
    cachedMode = pr.mode || 'live';
    modeEl.textContent =
      cachedMode === 'live'
        ? 'Processor: Live Whop Checkout ($10/month Monthly Plan · $100/year Annual Plan · Save $20/yr)'
        : 'Processor: Whop Checkout ($10/month · $100/year · Save $20/yr) · Live Cloudflare Worker Verification';

    let ent = currentEntitlement;
    let isPro = hasVerifiedWhopPro();
    let isVip = Boolean(ent && ent.is_vip);
    let activePlanId = isPro ? (whopVerifiedRecord?.planId || 'pro_monthly') : 'trial_7d';
    let activePlanName = isPro ? 'Whop Pro Membership' : '7-Day Free Trial';
    let orders = [];

    if (currentUser) {
      const sr = await fetch('/api/billing/status', { cache: 'no-store' });
      if (sr.ok) {
        const sj = await sr.json();
        ent = sj.entitlement || ent;
        if (ent && ent.serverNowMs) updateServerClockOffset(ent.serverNowMs);
        currentEntitlement = ent;
        isVip = Boolean(sj.is_vip || (ent && ent.is_vip));
        isPro = isPro || sj.plan === 'pro';
        activePlanId = sj.activePlanId || activePlanId;
        activePlanName = sj.activePlanName || activePlanName;
        orders = sj.orders || [];
      }
    } else if (ent && !isPro) {
      const remMs = getTrialRemainingMs(ent);
      activePlanName =
        ent.status === 'trial' && remMs > 0
          ? `7-Day Free Trial (${formatTrialCountdown(remMs, true)} left)`
          : 'Whop Subscription Required';
    }

    syncWhopInputs();
    if (isPro && whopVerifiedRecord?.membershipId) {
      entEl.textContent = `PRO ACTIVE (Whop · ${whopVerifiedRecord.membershipId})`;
      entEl.className = 'sg-pub-ok';
    } else if (ent && isVip) {
      const scopeLabel = ent.access_level === 'pro' ? 'Pro Studio' : 'Full Academy & Pro';
      entEl.innerHTML = `<span class="sg-vip-badge">Lifetime VIP Access</span> <span class="muted" style="font-size:11.5px;margin-left:6px">${esc(scopeLabel)}</span>`;
      entEl.className = 'sg-pub-ok';
    } else if (ent && ent.status === 'pro') {
      entEl.textContent = `PRO ACTIVE (${activePlanName})`;
      entEl.className = 'sg-pub-ok';
    } else if (ent && ent.status === 'trial' && getTrialRemainingMs(ent) > 0) {
      const remMs = getTrialRemainingMs(ent);
      const ends = formatTrialDate(ent.trialEndsAt);
      entEl.textContent = `7-Day Trial Active · ${formatTrialCountdown(remMs, false)} left${ends ? ` (ends ${ends})` : ''}`;
      entEl.className = 'sg-pub-warn';
      activePlanName = `7-Day Free Trial (${formatTrialCountdown(remMs, true)} left)`;
    } else {
      entEl.textContent = 'LOCKED — Whop Pro Subscription Required';
      entEl.className = 'sg-pub-err';
      activePlanName = 'Whop Subscription Required';
    }

    if (tierEl) tierEl.textContent = activePlanName;
    cancelBtn.hidden = isVip || !(currentUser && isPro);

    const pendBox = document.getElementById('sg-bill-pending');
    if (isVip) {
      if (pendBox) pendBox.hidden = true;
      plansEl.innerHTML = `
        <div class="sg-vip-card">
          <div class="sg-vip-card-head">
            <div>
              <b style="font-size:15px">Photorium Lifetime VIP Membership</b>
              <div class="muted" style="font-size:12px;margin-top:2px">Server-verified complimentary entitlement — no subscription or card required.</div>
            </div>
            <span class="sg-vip-badge">Lifetime VIP Access</span>
          </div>
          <ul class="sg-plan-features" style="margin:8px 0 2px">
            <li>Unrestricted Photorium Pro Studio (WebGPU/WebGL2 Develop, 4-Way Color Grading, Scopes, 3D LUTs &amp; 16-Bit Exports)</li>
            <li>Automatic 7-day trial &amp; paywall bypass across every signed-in browser &amp; device</li>
          </ul>
        </div>
      `;
    } else {
      renderPlanCards(plansEl, cachedPlans, ent, activePlanId, async (planId) => {
        track('checkout_event', { action: 'opened_whop', plan: planId, source: 'billing_modal' });
        setAuthFeedback(msgEl, 'Whop checkout opened in a new tab. After checkout, enter your Membership ID (mem_...) below and click Activate.', 'success');
        showPendingCheckoutBox({
          orderId: '',
          plan: planId,
          amountCents: planId === 'pro_annual' ? 10000 : 1000,
          currency: 'USD',
          provider: 'whop',
          mode: 'live',
          checkoutUrl: window.sgWhopService?.WHOP_CHECKOUT_URL || 'https://whop.com/photorium-2/photorium-subscription/',
        });
        document.getElementById('sg-bill-whop-id')?.focus();
        const hasSession = await ensureBackendSessionForCheckout(msgEl);
        if (!hasSession) return;
        const cr = await fetch('/api/billing/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: planId, origin: location.origin }),
        });
        const cj = await cr.json().catch(() => ({}));
        if (cr.ok) {
          try {
            if (window.sgFirebase && typeof window.sgFirebase.recordOrderPending === 'function') {
              await window.sgFirebase.recordOrderPending({
                orderId: cj.orderId,
                planId: cj.plan,
                provider: 'whop',
                amountCents: cj.amountCents,
                mode: cj.mode,
                externalId: cj.externalId || '',
              });
            }
          } catch (_) {}
          showPendingCheckoutBox(cj);
        }
      });
    }

    if (!currentUser) {
      histEl.textContent = 'Sign in on the Account tab to view invoices and manage your subscription.';
    } else if (!orders.length) {
      histEl.textContent = isVip
        ? 'Lifetime VIP Access is active on your account. No subscription billing or renewal fees apply.'
        : 'No orders yet. Choose Pro Monthly ($10/mo) or Pro Annual ($100/yr) before your 7-day trial expires.';
    } else {
      histEl.innerHTML = `
        <table class="sg-bill-tbl">
          <thead><tr><th>Order</th><th>Plan</th><th>Amount</th><th>Status</th><th>Mode</th><th>Date</th></tr></thead>
          <tbody>
            ${orders
              .map((o) => {
                const amt = '$' + ((Number(o.amount_cents || 0)) / 100).toFixed(2);
                const stCls = o.status === 'paid' ? 'sg-status-paid' : o.status === 'canceled' ? 'sg-status-canceled' : 'sg-status-pending';
                const dt = esc((o.paid_at || o.created_at || '').slice(0, 16).replace('T', ' '));
                return `<tr>
                  <td><code>${esc(o.id)}</code></td>
                  <td>${esc(o.planName || o.plan)}</td>
                  <td>${amt} ${esc(o.currency || 'USD')}</td>
                  <td><span class="sg-status-pill ${stCls}">${esc(o.status)}</span></td>
                  <td>${esc(o.mode)}</td>
                  <td>${dt}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      `;
    }
  }

  async function confirmPendingOrder(msgEl) {
    if (!pendingOrder) return;
    const r = await fetch('/api/billing/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: pendingOrder.orderId }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      msgEl.textContent = j.error || 'Confirmation failed.';
      return;
    }
    track('checkout_event', { action: 'confirmed_sandbox', orderId: pendingOrder.orderId });
    try {
      if (j.verificationMac && window.sgFirebase && typeof window.sgFirebase.recordOrderPaidAndUnlock === 'function') {
        await window.sgFirebase.recordOrderPaidAndUnlock({
          orderId: j.orderId,
          planId: j.planId || pendingOrder.plan,
          provider: 'whop',
          mode: j.mode || 'sandbox',
          verificationMac: j.verificationMac,
        });
      }
    } catch (_) {}
    document.getElementById('sg-bill-pending').hidden = true;
    document.getElementById('sg-pw-pending').hidden = true;
    msgEl.textContent = 'Pro plan activated!';
    await refreshAccount();
    await refreshBilling();
  }

  async function refreshLiveOrderStatus(msgEl) {
    if (msgEl) msgEl.textContent = 'Checking Whop membership status...';
    try {
      if (pendingOrder && pendingOrder.orderId) {
        const vr = await fetch('/api/billing/verify-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: pendingOrder.orderId }),
        });
        const vj = await vr.json().catch(() => ({}));
        if (vr.ok && vj.paid && vj.verificationMac && window.sgFirebase?.recordOrderPaidAndUnlock) {
          await window.sgFirebase.recordOrderPaidAndUnlock({
            orderId: vj.orderId,
            planId: vj.planId,
            provider: 'whop',
            mode: vj.mode,
            externalId: vj.externalId,
            verificationMac: vj.verificationMac,
          }).catch(() => {});
        }
      }
      if (whopVerifiedRecord?.membershipId && window.sgWhopService?.verifyWhopMembership) {
        await window.sgWhopService.verifyWhopMembership(whopVerifiedRecord.membershipId);
        whopVerifiedRecord = window.sgWhopService.getStoredWhopMembership();
      }
    } catch (_) {}
    await refreshAccount();
    await refreshBilling();
    if (hasVerifiedWhopPro() || (currentEntitlement && currentEntitlement.status === 'pro')) {
      pendingOrder = null;
      document.getElementById('sg-bill-pending').hidden = true;
      document.getElementById('sg-pw-pending').hidden = true;
      if (msgEl) msgEl.textContent = 'Whop Pro subscription confirmed!';
    } else if (msgEl) {
      msgEl.textContent = 'Enter your Whop Membership ID (mem_...) in "Activate Whop Membership" to unlock Pro.';
    }
  }

  document.getElementById('sg-bill-confirm-btn').onclick = () => confirmPendingOrder(document.getElementById('sg-bill-msg'));
  document.getElementById('sg-pw-confirm-btn').onclick = () => confirmPendingOrder(document.getElementById('sg-pw-msg'));
  document.getElementById('sg-bill-refresh-btn').onclick = () => refreshLiveOrderStatus(document.getElementById('sg-bill-msg'));
  document.getElementById('sg-pw-refresh-btn').onclick = () => refreshLiveOrderStatus(document.getElementById('sg-pw-msg'));

  window.addEventListener('focus', () => {
    if (pendingOrder && pendingOrder.mode === 'live') refreshLiveOrderStatus();
    else if (currentEntitlement?.status === 'trial') renderLiveTrialText();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (pendingOrder && pendingOrder.mode === 'live') refreshLiveOrderStatus();
      else if (currentEntitlement?.status === 'trial') renderLiveTrialText();
    }
  });

  document.getElementById('sg-bill-cancel').onclick = async () => {
    const r = await fetch('/api/billing/cancel', { method: 'POST' });
    if (r.ok) {
      try {
        if (window.sgFirebase && typeof window.sgFirebase.recordSubscriptionCanceled === 'function') {
          await window.sgFirebase.recordSubscriptionCanceled();
        }
      } catch (_) {}
      track('checkout_event', { action: 'canceled' });
      document.getElementById('sg-bill-msg').textContent = 'Subscription canceled. Pro subscription required to continue.';
      await refreshAccount();
      await refreshBilling();
    }
  };

  async function refreshReleaseAndAnalytics() {
    const grid = document.getElementById('sg-rel-grid');
    const anaBox = document.getElementById('sg-ana-summary');
    const optCb = document.getElementById('sg-ana-optout');
    optCb.checked = isAnalyticsOptOut();
    optCb.onchange = () => {
      try {
        localStorage.setItem(OPTOUT_KEY, optCb.checked ? '1' : '0');
      } catch (_) {}
      refreshReleaseAndAnalytics();
    };
    const [hr, ar, dr] = await Promise.all([
      fetch('/api/release/health').then((r) => r.json()).catch(() => null),
      fetch('/api/analytics/summary').then((r) => r.json()).catch(() => null),
      fetch('/api/defender/status').then((r) => r.json()).catch(() => null),
    ]);
    if (hr) {
      const dbLabel = hr.firebase?.configured ? 'FIRESTORE + SQLITE' : (hr.db || 'ok').toUpperCase();
      const defOk = dr ? Boolean(dr.ok && !dr.tamperDetected) : true;
      const defLabel = !defOk
        ? 'Tamper Blocked'
        : dr?.connectedLicenseRequired
          ? dr.integrityVerified
            ? 'Connected License + ECDSA Integrity'
            : 'Connected License Active'
          : 'Active · Anti-Crack Verified';
      const billProv = 'Whop';
      const billLabel = hr.billing?.mode === 'live' ? `Live ${billProv}` : `${billProv} (Cloudflare Worker Verify)`;
      grid.innerHTML = `
        <div class="sg-pub-kv"><b>Release Version</b><span class="sg-pub-ok">v${esc(hr.version)}</span></div>
        <div class="sg-pub-kv"><b>Database &amp; Auth</b><span class="sg-pub-ok">${esc(dbLabel)} · Mandatory</span></div>
        <div class="sg-pub-kv"><b>Photorium Defender</b><span class="${defOk ? 'sg-pub-ok' : 'sg-pub-err'}">${esc(defLabel)}</span></div>
        <div class="sg-pub-kv"><b>Trial &amp; Access Model</b><span>7-Day Trial &rarr; Paid Pro Only</span></div>
        <div class="sg-pub-kv"><b>Billing Mode</b><span class="${hr.billing?.mode === 'live' ? 'sg-pub-ok' : 'sg-pub-warn'}">${esc(billLabel)}</span></div>
        <div class="sg-pub-kv"><b>Legal Docs</b><span class="${hr.legal?.privacyFinalized && hr.legal?.termsFinalized ? 'sg-pub-ok' : 'sg-pub-warn'}">${hr.legal?.privacyFinalized && hr.legal?.termsFinalized ? 'Finalized' : 'Missing'}</span></div>
      `;
    }
    const relDistBadge = document.getElementById('sg-rel-dist-badge');
    const relUpdStatus = document.getElementById('sg-rel-upd-status');
    const relCheckBtn = document.getElementById('sg-rel-check-upd');
    const relApplyBtn = document.getElementById('sg-rel-apply-upd');
    const relWnBtn = document.getElementById('sg-rel-wn-open');

    function syncRelUpdateUI(check) {
      const distInfo = window.__PHOTORIUM_DESKTOP__?.getDistributionInfo ? window.__PHOTORIUM_DESKTOP__.getDistributionInfo() : null;
      Promise.resolve(distInfo).then((d) => {
        if (!relDistBadge) return;
        if (d && d.distributionType) {
          relDistBadge.textContent = `${d.distributionType}${d.overlayActive ? ' (delta overlay)' : ''}`;
        } else if (/Android/i.test(navigator.userAgent) || window.Capacitor) {
          relDistBadge.textContent = 'android-apk';
        } else {
          relDistBadge.textContent = 'web-pwa';
        }
      }).catch(() => {});

      const c = check || window.__SG_LAST_UPDATE_CHECK__;
      if (relUpdStatus) {
        const curV = (c && c.currentVersion) || hr?.version || window.__PHOTORIUM_VERSION__ || '1.86.6';
        const isOfflineErr = Boolean(c && c.offlineOrUnavailable);
        if (c && c.hasUpdate && !isOfflineErr) {
          const hasDelta = Boolean(c.deltaSupported && Array.isArray(c.changedFiles) && c.changedFiles.length);
          const kb = Math.max(1, Math.round(Number(c.deltaBytes || 0) / 1024));
          relUpdStatus.textContent = hasDelta
            ? `Update v${c.latestVersion} available (currently v${curV}) · ${c.changedFiles.length} changed files (${kb} KB · ${c.savingsPct || 0}% saved).`
            : `Update v${c.latestVersion} available (currently v${curV}).`;
          if (relApplyBtn) {
            relApplyBtn.hidden = false;
            relApplyBtn.disabled = false;
            relApplyBtn.textContent = hasDelta ? 'Update Now (Delta)' : 'Update Now';
          }
        } else if (isOfflineErr) {
          relUpdStatus.textContent = (typeof window.sgFormatUpdateError === 'function')
            ? window.sgFormatUpdateError(c, curV)
            : (c.errorDetail || `Photorium v${curV} · Could not reach the release server right now.`);
          if (relApplyBtn) {
            relApplyBtn.hidden = true;
            relApplyBtn.disabled = true;
          }
        } else {
          relUpdStatus.textContent = `Photorium v${curV} is up to date. Differential SHA-256 sync ready.`;
          if (relApplyBtn) {
            relApplyBtn.hidden = true;
            relApplyBtn.disabled = true;
          }
        }
      }
    }
    if (!window.__sgRelUpdSub) {
      window.__sgRelUpdSub = true;
      window.addEventListener('sg:update-status-changed', (ev) => syncRelUpdateUI(ev?.detail?.check));
    }

    if (relCheckBtn && !relCheckBtn.dataset.bound) {
      relCheckBtn.dataset.bound = '1';
      relCheckBtn.addEventListener('click', async () => {
        relCheckBtn.disabled = true;
        const orig = relCheckBtn.textContent;
        relCheckBtn.textContent = 'Refreshing...';
        try {
          const res = typeof window.checkForAppUpdates === 'function' ? await window.checkForAppUpdates('', true) : null;
          syncRelUpdateUI(res);
        } finally {
          relCheckBtn.disabled = false;
          relCheckBtn.textContent = orig;
        }
      });
    }
    if (relApplyBtn && !relApplyBtn.dataset.bound) {
      relApplyBtn.dataset.bound = '1';
      relApplyBtn.addEventListener('click', async () => {
        if (typeof window.applyAppDeltaUpdate === 'function') {
          await window.applyAppDeltaUpdate();
        }
      });
    }
    if (relWnBtn && !relWnBtn.dataset.bound) {
      relWnBtn.dataset.bound = '1';
      relWnBtn.addEventListener('click', () => {
        if (dlg.open) dlg.close();
        if (typeof window.openWhatsNew === 'function') window.openWhatsNew();
        else document.getElementById('sg-whats-new-btn')?.click?.();
      });
    }
    syncRelUpdateUI();

    if (ar) {
      const sub = ar.subscriptionMetrics || {};
      const revDollars = ((Number(sub.trackedRevenueCents || 0)) / 100).toFixed(2);
      const topEv = Object.entries(ar.byEvent || {})
        .slice(0, 8)
        .map(([k, v]) => `${esc(k)}: ${Number(v)}`)
        .join(' · ') || 'No events recorded yet';
      anaBox.innerHTML = `
        <div class="sg-pub-grid" style="margin-bottom:8px">
          <div class="sg-pub-kv"><b>Tracking Status</b><span class="${isAnalyticsOptOut() ? 'sg-pub-warn' : 'sg-pub-ok'}">${isAnalyticsOptOut() ? 'Paused (opted out)' : 'Active'} · ${Number(ar.totalEvents || 0)} events</span></div>
          <div class="sg-pub-kv"><b>Subscription Funnel</b><span>${Number(sub.checkoutsStarted || 0)} started · ${Number(sub.activations || 0)} active · ${Number(sub.cancellations || 0)} canceled</span></div>
          <div class="sg-pub-kv"><b>Tracked Paid Orders</b><span>${Number(sub.paidOrders || 0)} orders · $${revDollars} USD</span></div>
        </div>
        <div class="muted" style="font-size:11.5px"><b>Top Tracked Events:</b> ${topEv}</div>
      `;
    }
  }

  async function refreshStoreLegal() {
    const box = document.getElementById('sg-store-info');
    const [lr, dr] = await Promise.all([
      fetch('/api/store/listing').then((r) => r.json()).catch(() => null),
      fetch('/api/desktop/info').then((r) => r.json()).catch(() => null),
    ]);
    const parts = [];
    if (lr) parts.push(`Store ID: ${lr.appId} · Category: ${lr.category} · ${lr.icons?.length || 0} icons configured.`);
    if (dr) parts.push(dr.available ? `Desktop archive ready: ${dr.filename} (${Math.round((dr.sizeBytes || 0) / 1024)} KB).` : 'Desktop archive pending build.');
    box.textContent = parts.join(' ') || 'Metadata loaded.';
  }

  let pubOpenGen = 0;
  window.__sgCancelPubOpen = () => {
    ++pubOpenGen;
    if (dlg && dlg.open) {
      try { dlg.close(); } catch (_) {}
    }
  };
  pubBtn.onclick = async () => {
    const gen = ++pubOpenGen;
    const isOwner = Boolean(window.sgFirebase?.isOwnerAdmin?.());
    paywall.hidden = true;
    if (!dlg.open) dlg.showModal();
    track('dialog_open', { dialog: 'release_account' });
    await Promise.all([refreshAccount(), refreshBilling()]);
    if (gen !== pubOpenGen || !dlg.open) return;
    if (isOwner && currentEntitlement && !currentEntitlement.entitled) {
      showPane('sg-pane-vip-admin');
    }
  };
  document.getElementById('sg-pub-wn-btn')?.addEventListener('click', () => {
    if (dlg.open) dlg.close();
    window.sgReleaseOnboarding?.openWhatsNew?.();
  });
  document.getElementById('sg-pub-tour-btn')?.addEventListener('click', () => {
    if (dlg.open) dlg.close();
    window.sgReleaseOnboarding?.openTour?.(0);
  });
  document.getElementById('sg-pw-wn-btn')?.addEventListener('click', () => {
    window.sgReleaseOnboarding?.openWhatsNew?.();
  });
  document.getElementById('sg-pw-tour-btn')?.addEventListener('click', () => {
    window.sgReleaseOnboarding?.openTour?.(0);
  });
  document.getElementById('sg-pub-close').onclick = () => {
    if (document.getElementById('sg-pane-vip-admin')?.hidden === false) showPane('sg-pane-acct');
    dlg.close();
  };
  dlg.addEventListener('click', (ev) => {
    const rect = dlg.getBoundingClientRect();
    if (
      ev.clientX < rect.left ||
      ev.clientX > rect.right ||
      ev.clientY < rect.top ||
      ev.clientY > rect.bottom
    ) {
      if (document.getElementById('sg-pane-vip-admin')?.hidden === false) showPane('sg-pane-acct');
      dlg.close();
    }
  });
  dlg.addEventListener('close', () => {
    if (!window.sgFirebase?.isOwnerAdmin?.()) stopVipAdminQueue();
    syncPaywallLock(currentEntitlement);
  });

  vipReqModal.addEventListener('click', (ev) => {
    const rect = vipReqModal.getBoundingClientRect();
    if (
      ev.clientX < rect.left ||
      ev.clientX > rect.right ||
      ev.clientY < rect.top ||
      ev.clientY > rect.bottom
    ) {
      vipReqModal.close();
    }
  });
  vipReqModal.addEventListener('close', () => {
    syncPaywallLock(currentEntitlement);
  });

  // First-party usage event hooks across all key user interactions (non-invasive capture/delegation)
  document.getElementById('top')?.addEventListener('click', (ev) => {
    const btn = ev.target?.closest?.('button');
    if (!btn || !btn.id) return;
    if (btn.id === 'tL') track('view_switch', { view: 'lib' });
    else if (btn.id === 'tD') track('view_switch', { view: 'dev' });
    else if (btn.id.startsWith('lrc-tab-')) track('view_switch', { view: btn.id.slice(8) });
    else if (btn.id === 'hb') track('dialog_open', { dialog: 'shortcuts' });
  });

  document.getElementById('sg-file-menu')?.addEventListener('click', (ev) => {
    const btn = ev.target?.closest?.('button');
    if (!btn || !btn.id) return;
    if (btn.id === 'e') track('export_complete', { mode: 'quick_jpeg' });
    else if (btn.id === 'ef') track('export_complete', { mode: 'full_size' });
    else if (btn.id === 'bx') track('export_complete', { mode: 'batch_selected' });
    else if (btn.id === 'bxa') track('export_complete', { mode: 'batch_all' });
    else if (btn.id === 'pro-steg-png') track('export_complete', { mode: 'lossless_stego_png' });
  });

  document.getElementById('f')?.addEventListener('change', (ev) => {
    const cnt = ev.target?.files?.length || 0;
    track('photo_import', { source: 'picker', count: cnt });
  });
  document.getElementById('baigo')?.addEventListener('click', () => {
    const mode = document.getElementById('baimode')?.value || 'auto';
    track('ai_batch_run', { action: 'run_batch', mode });
  });
  document.getElementById('baidn')?.addEventListener('click', () => track('ai_batch_run', { action: 'auto_denoise' }));
  document.getElementById('duprun')?.addEventListener('click', () => track('ai_batch_run', { action: 'duplicate_finder' }));
  document.getElementById('cmg')?.addEventListener('click', () => {
    const action = document.getElementById('cmGenAction')?.value || 'auto';
    track('ai_chat_prompt', { action });
  });
  document.getElementById('cmcfg')?.addEventListener('click', () => track('dialog_open', { dialog: 'ai_settings' }));
  document.getElementById('baicfg')?.addEventListener('click', () => track('dialog_open', { dialog: 'ai_settings' }));
  document.getElementById('aen')?.addEventListener('click', () => track('develop_ai_tool', { tool: 'ai_enhance' }));
  document.getElementById('aa')?.addEventListener('click', () => track('develop_ai_tool', { tool: 'auto_ai_edit' }));
  document.getElementById('an2')?.addEventListener('click', () => track('develop_ai_tool', { tool: 'auto_denoise' }));
  document.getElementById('upb')?.addEventListener('click', () => track('develop_ai_tool', { tool: 'ai_upscale' }));
  document.getElementById('rzb')?.addEventListener('click', () => track('develop_ai_tool', { tool: 'restore' }));
  document.getElementById('rzcb')?.addEventListener('click', () => track('develop_ai_tool', { tool: 'colorize' }));

  let billOpenGen = 0;
  window.sgOpenBillingDialog = async (defaultPane = 'sg-pane-bill') => {
    const gen = ++billOpenGen;
    const isOwner = Boolean(window.sgFirebase?.isOwnerAdmin?.());
    showPane(defaultPane);
    if (!dlg.open) dlg.showModal();
    await Promise.all([refreshAccount(), refreshBilling()]);
    if (gen !== billOpenGen || !dlg.open) return;
    if (!isOwner && !hasVerifiedWhopPro() && currentEntitlement && !currentEntitlement.entitled) {
      if (dlg.open) dlg.close();
      return;
    }
  };
  window.sgOpenVipAdminControls = openVipAdminConsole;
  window.sgRefreshEntitlement = refreshAccount;
  window.sgRefreshBilling = refreshBilling;
  window.sgUpdateReleaseVersionLabels = (ver) => {
    if (!ver) return;
    VERSION = String(ver).replace(/^v/i, '');
    pubBtn.title = 'Account, 7-Day Trial, Pro Subscription ($10/mo · $100/yr), Analytics & Legal (v' + VERSION + ')';
    document.querySelectorAll('[data-sg-ver-label]').forEach((el) => {
      el.textContent = el.id === 'sg-pw-ver-span' ? `Photorium v${VERSION}` : `v${VERSION}`;
    });
  };
  window.sgProceedToAuthFromOnboarding = async (opts = {}) => {
    window.__SG_ONBOARDING_ACTIVE__ = false;
    if (opts.mode === 'guest') {
      window.sgWhopService?.setGuestMode?.(true);
      window.sgWhopService?.setOfflineLibraryMode?.(false);
    } else if (opts.mode === 'signin' || opts.mode === 'signup') {
      window.sgWhopService?.setGuestMode?.(false);
    }
    updateHeaderBadge(currentEntitlement);
    await syncPaywallLock(currentEntitlement);
    if (!paywall.hidden) {
      setPaywallView('enter');
      setPwAuthMode(opts.mode === 'signup' ? 'register' : 'login');
    }
    if (opts.openVip) {
      openVipRequestModal();
    }
  };

  function syncMyVipSubscription(fbUser) {
    const nextUid = fbUser && fbUser.uid ? String(fbUser.uid) : '';
    if (nextUid === vipMySubUid && (nextUid === '' || vipMyUnsub)) return;
    if (vipMyUnsub) {
      try { vipMyUnsub(); } catch (_) {}
      vipMyUnsub = null;
    }
    vipMySubUid = nextUid;
    if (!nextUid || !window.sgFirebase || typeof window.sgFirebase.subscribeMyVipRequest !== 'function') return;
    vipMyUnsub = window.sgFirebase.subscribeMyVipRequest((summary) => {
      if (!summary) return;
      currentVipReqStatus = summary.status || 'none';
      if (summary.requested_tier) currentVipReqTier = summary.requested_tier;
      updateVipRequestControls();
      if (vipReqModal.open) syncVipRequestBanner();
      const nowApproved = summary.status === 'approved';
      const wasApproved = Boolean(currentEntitlement?.is_vip);
      const tierChanged = nowApproved && currentEntitlement?.access_level && currentEntitlement.access_level !== summary.requested_tier;
      if (nowApproved !== wasApproved || tierChanged) {
        refreshAccount().then(() => {
          if (!document.getElementById('sg-pane-bill')?.hidden) refreshBilling();
        }).catch(() => {});
      }
    });
  }

  window.addEventListener('sg:firebase-synced', async (ev) => {
    const detail = ev && ev.detail ? ev.detail : {};
    const backend = detail.backend;
    if (backend && backend.user) {
      currentUser = backend.user;
      if (backend.entitlement) {
        currentEntitlement = backend.entitlement;
        if (backend.entitlement.serverNowMs) updateServerClockOffset(backend.entitlement.serverNowMs);
      }
    }
    whopVerifiedRecord = window.sgWhopService?.getStoredWhopMembership?.() || whopVerifiedRecord;
    syncWhopInputs();
    if (whopVerifiedRecord && whopVerifiedRecord.verifiedAt === 0 && window.sgWhopService?.silentReverifyWhopMembership) {
      await window.sgWhopService.silentReverifyWhopMembership().catch(() => null);
      whopVerifiedRecord = window.sgWhopService.getStoredWhopMembership();
      syncWhopInputs();
    }
    syncMyVipSubscription(detail.user || window.sgFirebase?.getState?.()?.user || null);
    updateOwnerAdminTabVisibility();
    refreshAccount().then(() => {
      if (!document.getElementById('sg-pane-bill')?.hidden) refreshBilling();
    });
  });
  if (window.sgFirebase && typeof window.sgFirebase.subscribe === 'function') {
    window.sgFirebase.subscribe((state) => {
      syncMyVipSubscription(state?.user || null);
      updateOwnerAdminTabVisibility();
      refreshAccount().catch(() => {});
    });
  }

  async function handleWhopActivation(inputEl, msgEl, btnEl) {
    const membershipId = (inputEl?.value || '').trim();
    if (!window.sgWhopService || typeof window.sgWhopService.verifyWhopMembership !== 'function') {
      setAuthFeedback(msgEl, 'Whop verification service is still loading. Please try again.', 'error');
      return;
    }
    const prev = btnEl ? btnEl.textContent : 'Activate';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Activating...';
    }
    setAuthFeedback(msgEl, 'Verifying Whop membership...', 'info');
    try {
      const res = await window.sgWhopService.verifyWhopMembership(membershipId);
      if (res && res.valid) {
        whopVerifiedRecord = window.sgWhopService.getStoredWhopMembership();
        syncWhopInputs();
        setAuthFeedback(
          msgEl,
          `Whop Pro activated (${res.status})! Full Photorium Studio unlocked.`,
          'success',
        );
        track('checkout_event', { action: 'whop_activated', status: res.status, planId: res.planId || 'whop' });
        await refreshAccount();
        await refreshBilling();
      } else {
        setAuthFeedback(
          msgEl,
          res?.error || `Membership status "${res?.status || 'invalid'}" is not active.`,
          'error',
        );
      }
    } catch (err) {
      setAuthFeedback(msgEl, err?.message || 'Unable to verify Whop membership right now.', 'error');
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = prev || 'Activate';
      }
    }
  }

  document.getElementById('sg-bill-whop-activate')?.addEventListener('click', function () {
    handleWhopActivation(
      document.getElementById('sg-bill-whop-id'),
      document.getElementById('sg-bill-whop-msg'),
      this,
    );
  });
  document.getElementById('sg-pw-whop-activate')?.addEventListener('click', function () {
    handleWhopActivation(
      document.getElementById('sg-pw-whop-id'),
      document.getElementById('sg-pw-whop-msg'),
      this,
    );
  });
  document.getElementById('sg-pw-offline-btn')?.addEventListener('click', async () => {
    if (isTrialExpiredState(currentEntitlement)) {
      window.sgWhopService?.setOfflineLibraryMode?.(false);
      setAuthFeedback(
        document.getElementById('sg-pw-msg'),
        'Your one-time 7-day free trial has ended. Subscribe via Whop and activate your Membership ID (mem_...) to continue.',
        'error',
      );
      await syncPaywallLock(currentEntitlement);
      return;
    }
    window.sgWhopService?.setOfflineLibraryMode?.(true);
    await syncPaywallLock(currentEntitlement);
    updateHeaderBadge(currentEntitlement);
    document.getElementById('tL')?.click?.();
    track('offline_library_enter', {});
  });
  document.getElementById('tD')?.addEventListener(
    'click',
    (ev) => {
      if (
        (document.body.classList.contains('sg-offline-library-only') && !hasVerifiedWhopPro() && !currentEntitlement?.entitled) ||
        isTrialExpiredState(currentEntitlement)
      ) {
        ev.preventDefault();
        ev.stopPropagation();
        window.sgWhopService?.setOfflineLibraryMode?.(false);
        syncPaywallLock(currentEntitlement);
      }
    },
    true,
  );

  window.addEventListener('sg:whop-url-activated', async () => {
    whopVerifiedRecord = window.sgWhopService?.getStoredWhopMembership?.() || whopVerifiedRecord;
    syncWhopInputs();
    setAuthFeedback(
      document.getElementById('sg-bill-whop-msg'),
      'Whop Membership Activated! Full Photorium Pro Studio unlocked.',
      'success',
    );
    setAuthFeedback(
      document.getElementById('sg-pw-whop-msg'),
      'Whop Membership Activated! Full Photorium Pro Studio unlocked.',
      'success',
    );
    await refreshAccount();
    if (!document.getElementById('sg-pane-bill')?.hidden) {
      await refreshBilling();
    }
  });

  (async () => {
    try {
      if (window.sgFirebase && typeof window.sgFirebase.waitUntilReady === 'function') {
        await window.sgFirebase.waitUntilReady();
      }
      syncMyVipSubscription(window.sgFirebase?.getState?.()?.user || null);
      syncWhopInputs();
      let urlActivated = false;
      if (window.sgWhopService && typeof window.sgWhopService.activateWhopFromUrlOnStartup === 'function') {
        const urlRes = await window.sgWhopService.activateWhopFromUrlOnStartup().catch(() => null);
        if (urlRes?.valid) {
          urlActivated = true;
          whopVerifiedRecord = window.sgWhopService.getStoredWhopMembership();
          syncWhopInputs();
        }
      }
      if (!urlActivated && window.sgWhopService && typeof window.sgWhopService.silentReverifyWhopMembership === 'function') {
        const reverifyRes = await window.sgWhopService.silentReverifyWhopMembership().catch(() => null);
        whopVerifiedRecord = window.sgWhopService.getStoredWhopMembership();
        syncWhopInputs();
        if (reverifyRes && !reverifyRes.valid && reverifyRes.status !== 'network_error') {
          const revErr = reverifyRes.error || `Membership status "${reverifyRes.status || 'invalid'}" is not active.`;
          setAuthFeedback(document.getElementById('sg-pw-whop-msg'), revErr, 'error');
          setAuthFeedback(document.getElementById('sg-bill-whop-msg'), revErr, 'error');
        }
      }
      const qs = new URLSearchParams(location.search || '');
      const guestParam = qs.get('guest');
      const authParam = qs.get('auth');
      if (guestParam === '1') {
        window.sgWhopService?.setGuestMode?.(true);
      } else if (authParam === 'signin' || authParam === 'signup') {
        window.sgWhopService?.setGuestMode?.(false);
        setPwAuthMode(authParam === 'signup' ? 'register' : 'login');
      }
      const checkoutStatus = qs.get('checkout_status');
      const orderParam = qs.get('order') || '';
      const sessionParam = qs.get('session_id') || '';
      if (checkoutStatus === 'success') {
        if (window.history?.replaceState) {
          qs.delete('checkout_status');
          qs.delete('order');
          qs.delete('session_id');
          const cleanSearch = qs.toString();
          history.replaceState(null, '', location.pathname + (cleanSearch ? '?' + cleanSearch : '') + location.hash);
        }
        try {
          const vr = await fetch('/api/billing/verify-checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: orderParam, sessionId: sessionParam }),
          });
          const vj = await vr.json().catch(() => ({}));
          if (vr.ok && vj.paid && vj.verificationMac && window.sgFirebase?.recordOrderPaidAndUnlock) {
            await window.sgFirebase.recordOrderPaidAndUnlock({
              orderId: vj.orderId,
              planId: vj.planId,
              provider: 'whop',
              mode: vj.mode,
              externalId: vj.externalId,
              verificationMac: vj.verificationMac,
            }).catch(() => {});
          }
        } catch (_) {}
      }
      await Promise.all([ensurePlansLoaded(), refreshAccount()]);
      if (checkoutStatus === 'success' && currentEntitlement && currentEntitlement.status !== 'pro') {
        let attempts = 0;
        const pollPro = async () => {
          if (hasVerifiedWhopPro() || (currentEntitlement && currentEntitlement.status === 'pro')) return;
          if (attempts >= 5) return;
          attempts++;
          await refreshAccount();
          if (!hasVerifiedWhopPro() && currentEntitlement && currentEntitlement.status !== 'pro') {
            setTimeout(pollPro, 1500);
          }
        };
        setTimeout(pollPro, 1500);
      }
    } catch (_) {
      await refreshAccount();
    }
  })();
  track('app_boot', { mode: document.body?.dataset?.m || 'lib' });
})();
