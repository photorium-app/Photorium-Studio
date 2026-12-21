/* Modular First-Run Onboarding, Dual-Mode Beginner/Pro UI, Roaming LumiBot AI Companion + Voice Narration,
   Duolingo-Style 14-Level / 4-Unit Real-Photo Learning Academy & Verified Certificate */
(() => {
  if (window.__SG_ACADEMY_INIT__) return;
  window.__SG_ACADEMY_INIT__ = true;

  const PROFILE_STORAGE_PREFIX = 'sg.onboardingProfile.v1';
  const PROGRESS_STORAGE_PREFIX = 'sg.academyProgress.v1';
  const TTS_MUTE_KEY = 'sg.lumiTtsMuted.v1';
  const TTS_RATE_KEY = 'sg.lumiTtsRate.v1';
  const TTS_VOICE_KEY = 'sg.lumiTtsVoice.v1';

  const SAMPLE_URLS = {
    portrait: '/assets/samples/portrait_studio.jpg',
    landscape: '/assets/samples/golden_landscape.jpg',
    night: '/assets/samples/night_street.jpg',
    arch: '/assets/samples/architecture_wide.jpg',
    pano: '/assets/samples/coastal_panorama.jpg',
  };

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getActiveUid() {
    try {
      const st = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
      if (st && st.user && st.user.uid) return String(st.user.uid);
    } catch (_) {}
    return 'local';
  }

  function getUserDisplayName() {
    try {
      const st = window.sgFirebase && typeof window.sgFirebase.getState === 'function' ? window.sgFirebase.getState() : null;
      const u = st && (st.backendUser || st.user);
      if (u && (u.name || u.displayName)) return String(u.name || u.displayName);
      if (u && u.email) return String(u.email).split('@')[0];
    } catch (_) {}
    return 'Photorium Photographer';
  }

  function profileKey(uid = getActiveUid()) {
    return `${PROFILE_STORAGE_PREFIX}:${uid}`;
  }

  function progressKey(uid = getActiveUid()) {
    return `${PROGRESS_STORAGE_PREFIX}:${uid}`;
  }

  function loadOnboardingProfile() {
    try {
      const raw = localStorage.getItem(profileKey()) || localStorage.getItem(PROFILE_STORAGE_PREFIX);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.mode === 'beginner' || parsed.mode === 'pro')) {
          return parsed;
        }
      }
    } catch (_) {}
    return null;
  }

  function saveOnboardingProfile(mode) {
    const clean = mode === 'beginner' ? 'beginner' : 'pro';
    const data = { mode: clean, isFirstRun: false, updatedAt: new Date().toISOString() };
    try {
      const json = JSON.stringify(data);
      localStorage.setItem(profileKey(), json);
      localStorage.setItem(PROFILE_STORAGE_PREFIX, json);
    } catch (_) {}
    return data;
  }

  function todayIsoDate() {
    return new Date().toISOString().slice(0, 10);
  }

  function loadAcademyProgress() {
    try {
      const raw = localStorage.getItem(progressKey()) || localStorage.getItem(PROGRESS_STORAGE_PREFIX);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.passedLevels)) {
          return {
            passedLevels: Array.from(new Set(parsed.passedLevels.map((x) => String(x)))),
            recipientName: parsed.recipientName ? String(parsed.recipientName) : '',
            completedAt: parsed.completedAt || null,
            streakDays: Number(parsed.streakDays || (parsed.passedLevels.length ? 1 : 0)),
            lastActiveDay: parsed.lastActiveDay || null,
          };
        }
      }
    } catch (_) {}
    return { passedLevels: [], recipientName: '', completedAt: null, streakDays: 0, lastActiveDay: null };
  }

  function saveAcademyProgress(prog) {
    try {
      const json = JSON.stringify(prog);
      localStorage.setItem(progressKey(), json);
      localStorage.setItem(PROGRESS_STORAGE_PREFIX, json);
    } catch (_) {}
  }

  function bumpDailyStreak(prog) {
    const today = todayIsoDate();
    if (!prog.lastActiveDay) {
      prog.streakDays = Math.max(1, Number(prog.streakDays || 0));
      prog.lastActiveDay = today;
      return;
    }
    if (prog.lastActiveDay === today) return;
    const prev = new Date(prog.lastActiveDay + 'T00:00:00Z');
    const now = new Date(today + 'T00:00:00Z');
    const diffDays = Math.round((now - prev) / 86400000);
    prog.streakDays = diffDays === 1 ? Number(prog.streakDays || 0) + 1 : 1;
    prog.lastActiveDay = today;
  }

  function robotSvgMarkup(lg = false, idSuffix = 'bot') {
    const cls = lg ? 'sg-robo-svg-lg' : 'sg-robo-svg';
    return `
      <svg class="${cls}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="sgBotBody_${esc(idSuffix)}" x1="10" y1="12" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#1e3a8a"/>
            <stop offset="1" stop-color="#0f172a"/>
          </linearGradient>
          <linearGradient id="sgBotGlow_${esc(idSuffix)}" x1="16" y1="22" x2="48" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#00e5ff"/>
            <stop offset="1" stop-color="#34d399"/>
          </linearGradient>
        </defs>
        <line x1="32" y1="6" x2="32" y2="14" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/>
        <circle class="sg-robo-antenna-glow" cx="32" cy="5.5" r="3.5" fill="#00e5ff"/>
        <rect x="7" y="25" width="5" height="14" rx="2.5" fill="#38bdf8" opacity="0.8"/>
        <rect x="52" y="25" width="5" height="14" rx="2.5" fill="#38bdf8" opacity="0.8"/>
        <rect x="12" y="14" width="40" height="36" rx="12" fill="url(#sgBotBody_${esc(idSuffix)})" stroke="#38bdf8" stroke-width="2.2"/>
        <rect x="17" y="21" width="30" height="19" rx="7" fill="#040815" stroke="#00e5ff" stroke-opacity="0.45" stroke-width="1.4"/>
        <g class="sg-robo-eyes-normal">
          <ellipse class="sg-robo-eye" cx="25" cy="30" rx="3.2" ry="4" fill="#00e5ff"/>
          <ellipse class="sg-robo-eye" cx="39" cy="30" rx="3.2" ry="4" fill="#00e5ff"/>
          <circle cx="26" cy="28.5" r="1.1" fill="#ffffff"/>
          <circle cx="40" cy="28.5" r="1.1" fill="#ffffff"/>
        </g>
        <g class="sg-robo-eyes-happy">
          <path d="M21.5 31.5 Q25 26 28.5 31.5" stroke="#34d399" stroke-width="2.6" stroke-linecap="round" fill="none"/>
          <path d="M35.5 31.5 Q39 26 42.5 31.5" stroke="#34d399" stroke-width="2.6" stroke-linecap="round" fill="none"/>
        </g>
        <path d="M26 43.5 Q32 47.5 38 43.5" stroke="url(#sgBotGlow_${esc(idSuffix)})" stroke-width="2.2" stroke-linecap="round" fill="none"/>
        <rect x="24" y="51" width="16" height="6" rx="3" fill="#1e293b" stroke="#38bdf8" stroke-width="1.4"/>
      </svg>
    `;
  }

  // ===== 4-Unit / 14-Level Duolingo-Style Real-Photo Curriculum =====
  const ACADEMY_UNITS = [
    { id: 'unit1', num: 1, title: 'Unit 1 · Foundations of Light', color: '#38bdf8', levelIds: ['level1', 'level2', 'level3', 'level4'] },
    { id: 'unit2', num: 2, title: 'Unit 2 · Color Harmony & White Balance', color: '#fbbf24', levelIds: ['level5', 'level6', 'level7', 'level8'] },
    { id: 'unit3', num: 3, title: 'Unit 3 · Detail, Clarity & Optics', color: '#a78bfa', levelIds: ['level9', 'level10', 'level11'] },
    { id: 'unit4', num: 4, title: 'Unit 4 · Creative Darkroom & Finishing', color: '#34d399', levelIds: ['level12', 'level13', 'level14'] },
  ];

  const ZERO_PARAMS = { ex: 0, co: 0, hi: 0, sh: 0, te: 0, ti: 0, vi: 0, cy: 0, dh: 0, vg: 0 };

  const ACADEMY_LEVELS = [
    // Unit 1: Foundations of Light (L1-4)
    {
      id: 'level1', num: 1, unitId: 'unit1', sample: 'landscape',
      title: 'Exposure Rescue',
      toolLabel: 'Exposure (EV)',
      summary: 'Exposure controls global frame brightness in camera f-stops without losing natural midtone ratios.',
      demoText: 'Watch LumiBot lift this underexposed golden mountain ridge from -1.20 EV to +0.55 EV while watching the live histogram shift right.',
      quizPrompt: 'Challenge: Drag Exposure into the emerald target zone (+0.35 EV to +0.85 EV) to reveal natural golden sunlight.',
      startParams: { ...ZERO_PARAMS, ex: -1.2 },
      demoKeyframes: [{ key: 'ex', from: -1.2, to: 0.55 }],
      sliders: [{ key: 'ex', label: 'Exposure (EV)', min: -2.2, max: 2.2, step: 0.05, unit: ' EV', target: [0.35, 0.85] }],
      tipSuccess: 'Clean exposure rescue! Midtones feel airy and rich without blowing out sunlit peaks.',
      tipRetry: 'Adjust Exposure until it sits inside +0.35 to +0.85 EV.',
    },
    {
      id: 'level2', num: 2, unitId: 'unit1', sample: 'landscape',
      title: 'Highlight Cloud Recovery',
      toolLabel: 'Highlights + EV',
      summary: 'High Highlights wash out clouds and sunset gradients. Pulling Highlights left brings back luminous texture.',
      demoText: 'Watch Highlights pull from +0.45 down to -0.55 while balancing Exposure near +0.20 so the glowing clouds keep full detail.',
      quizPrompt: 'Challenge: Recover sky texture! Set Highlights (-0.75 to -0.35) and balance Exposure (+0.05 to +0.40).',
      startParams: { ...ZERO_PARAMS, ex: 0.75, hi: 0.45 },
      demoKeyframes: [{ key: 'hi', from: 0.45, to: -0.55 }, { key: 'ex', from: 0.75, to: 0.2 }],
      sliders: [
        { key: 'hi', label: 'Highlights Recovery', min: -0.9, max: 0.7, step: 0.02, unit: '', pct: true, target: [-0.75, -0.35] },
        { key: 'ex', label: 'Exposure Trim', min: -1.0, max: 1.4, step: 0.05, unit: ' EV', target: [0.05, 0.4] },
      ],
      tipSuccess: 'Highlight clouds recovered! Every bright fold in the sky stays crisp and luminous.',
      tipRetry: 'Pull Highlights further left (-75 to -35) and trim Exposure inside +0.05 to +0.40 EV.',
    },
    {
      id: 'level3', num: 3, unitId: 'unit1', sample: 'arch',
      title: 'Shadow Detail Lift',
      toolLabel: 'Shadows + Exposure',
      summary: 'Raising Shadows brightens shaded stonework and facades selectively without over-brightening the sky.',
      demoText: 'Watch LumiBot lift Shadows from -0.25 to +0.48 so architectural textures emerge cleanly from shade.',
      quizPrompt: 'Challenge: Lift Shadows (+0.30 to +0.68) while keeping Exposure balanced (-0.05 to +0.35).',
      startParams: { ...ZERO_PARAMS, ex: -0.35, sh: -0.25 },
      demoKeyframes: [{ key: 'sh', from: -0.25, to: 0.48 }, { key: 'ex', from: -0.35, to: 0.15 }],
      sliders: [
        { key: 'sh', label: 'Shadows Lift', min: -0.7, max: 0.85, step: 0.02, unit: '', pct: true, target: [0.3, 0.68] },
        { key: 'ex', label: 'Exposure', min: -1.0, max: 1.2, step: 0.05, unit: ' EV', target: [-0.05, 0.35] },
      ],
      tipSuccess: 'Great dynamic range control! Shaded architecture is crisp while the sky remains balanced.',
      tipRetry: 'Raise Shadows between +30 and +68 and keep Exposure between -0.05 and +0.35 EV.',
    },
    {
      id: 'level4', num: 4, unitId: 'unit1', sample: 'portrait',
      title: 'Tone Contrast & Punch',
      toolLabel: 'Contrast + Shadows',
      summary: 'A measured boost in Contrast gives flat portraits dimensional depth while lifted Shadows preserve hair and wardrobe folds.',
      demoText: 'Watch flat studio light transform as Contrast rises to +0.26 with +0.22 Shadow fill.',
      quizPrompt: 'Challenge: Add Contrast (+0.15 to +0.42) and gentle Shadows (+0.12 to +0.40) for flattering portrait dimension.',
      startParams: { ...ZERO_PARAMS, co: -0.35, sh: -0.1 },
      demoKeyframes: [{ key: 'co', from: -0.35, to: 0.26 }, { key: 'sh', from: -0.1, to: 0.24 }],
      sliders: [
        { key: 'co', label: 'Contrast', min: -0.7, max: 0.7, step: 0.02, unit: '', pct: true, target: [0.15, 0.42] },
        { key: 'sh', label: 'Shadow Fill', min: -0.5, max: 0.7, step: 0.02, unit: '', pct: true, target: [0.12, 0.4] },
      ],
      tipSuccess: 'Unit 1 Complete! Your Light & Tonal foundation is locked in.',
      tipRetry: 'Put Contrast inside +15 to +42 and Shadow Fill inside +12 to +40.',
    },

    // Unit 2: Color Harmony & White Balance (L5-8)
    {
      id: 'level5', num: 5, unitId: 'unit2', sample: 'landscape',
      title: 'Cool-to-Golden Temperature',
      toolLabel: 'Temperature',
      summary: 'White Balance Temperature corrects blue-cast twilight frames into rich golden-hour warmth.',
      demoText: 'Watch Temperature sweep from icy blue -0.48 up to natural warm sunset +0.28.',
      quizPrompt: 'Challenge: Neutralize the icy cast by warming Temperature into +0.18 to +0.46.',
      startParams: { ...ZERO_PARAMS, ex: 0.15, te: -0.48 },
      demoKeyframes: [{ key: 'te', from: -0.48, to: 0.28 }],
      sliders: [{ key: 'te', label: 'Temperature (Warmth)', min: -0.65, max: 0.65, step: 0.02, unit: '', pct: true, target: [0.18, 0.46] }],
      tipSuccess: 'Natural golden glow achieved! Sunset highlights radiate without turning muddy.',
      tipRetry: 'Warm Temperature further right into the +18 to +46 emerald band.',
    },
    {
      id: 'level6', num: 6, unitId: 'unit2', sample: 'portrait',
      title: 'Tint & Skin Neutrality',
      toolLabel: 'Tint + Temp',
      summary: 'Fluorescent & mixed LED lights often create green or magenta skin casts. Tint + Temp restore healthy complexion.',
      demoText: 'Watch LumiBot pull Tint back from green -0.35 to neutral +0.04 and warm Temp lightly to +0.16.',
      quizPrompt: 'Challenge: Remove the green cast! Set Tint (-0.08 to +0.14) and Temperature (+0.08 to +0.30).',
      startParams: { ...ZERO_PARAMS, te: -0.22, ti: -0.36 },
      demoKeyframes: [{ key: 'ti', from: -0.36, to: 0.04 }, { key: 'te', from: -0.22, to: 0.16 }],
      sliders: [
        { key: 'ti', label: 'Tint (Green ↔ Magenta)', min: -0.5, max: 0.5, step: 0.02, unit: '', pct: true, target: [-0.08, 0.14] },
        { key: 'te', label: 'Temperature', min: -0.5, max: 0.5, step: 0.02, unit: '', pct: true, target: [0.08, 0.3] },
      ],
      tipSuccess: 'Skin tones look lifelike and radiant! Clean Tint neutralizes sickly color shifts.',
      tipRetry: 'Center Tint closer to neutral (-8 to +14) and warm Temp into +8 to +30.',
    },
    {
      id: 'level7', num: 7, unitId: 'unit2', sample: 'portrait',
      title: 'Skin-Safe Vibrance',
      toolLabel: 'Vibrance + Temp',
      summary: 'Vibrance intensifies muted background & wardrobe colors while sparing already-saturated skin tones from neon clipping.',
      demoText: 'Watch Vibrance boost subdued studio colors from -0.25 to +0.34 while skin remains natural and smooth.',
      quizPrompt: 'Challenge: Set Vibrance (+0.20 to +0.48) with balanced Temperature (-0.06 to +0.20).',
      startParams: { ...ZERO_PARAMS, vi: -0.28, te: -0.14 },
      demoKeyframes: [{ key: 'vi', from: -0.28, to: 0.34 }, { key: 'te', from: -0.14, to: 0.08 }],
      sliders: [
        { key: 'vi', label: 'Smart Vibrance', min: -0.6, max: 0.8, step: 0.02, unit: '', pct: true, target: [0.2, 0.48] },
        { key: 'te', label: 'Temp Balance', min: -0.5, max: 0.5, step: 0.02, unit: '', pct: true, target: [-0.06, 0.2] },
      ],
      tipSuccess: 'Balanced richness! Color pops naturally without oversaturating facial tones.',
      tipRetry: 'Check Vibrance (+20 to +48) and Temperature (-6 to +20).',
    },
    {
      id: 'level8', num: 8, unitId: 'unit2', sample: 'night',
      title: 'Night Street Atmosphere',
      toolLabel: 'Temp + Vibrance + Shadows',
      summary: 'Night street scenes come alive when cool tungsten shadows stay rich and neon signage glows cleanly.',
      demoText: 'Watch LumiBot cool Temp gently to -0.14 while boosting Vibrance +0.35 and Shadows +0.22 for crisp street reflections.',
      quizPrompt: 'Challenge: Craft night mood! Set Temperature (-0.28 to -0.02), Vibrance (+0.22 to +0.52), and Shadows (+0.12 to +0.42).',
      startParams: { ...ZERO_PARAMS, te: 0.25, vi: -0.22, sh: -0.25 },
      demoKeyframes: [{ key: 'te', from: 0.25, to: -0.14 }, { key: 'vi', from: -0.22, to: 0.35 }, { key: 'sh', from: -0.25, to: 0.22 }],
      sliders: [
        { key: 'te', label: 'Cool Night Temp', min: -0.6, max: 0.6, step: 0.02, unit: '', pct: true, target: [-0.28, -0.02] },
        { key: 'vi', label: 'Neon Vibrance', min: -0.6, max: 0.8, step: 0.02, unit: '', pct: true, target: [0.22, 0.52] },
        { key: 'sh', label: 'Street Shadows', min: -0.6, max: 0.7, step: 0.02, unit: '', pct: true, target: [0.12, 0.42] },
      ],
      tipSuccess: 'Unit 2 Complete! You balanced color temperature, skin safety, and nocturnal mood.',
      tipRetry: 'Keep Temp slightly cool (-28 to -2), Vibrance vivid (+22 to +52), and Shadows +12 to +42.',
    },

    // Unit 3: Detail, Clarity & Optics (L9-11)
    {
      id: 'level9', num: 9, unitId: 'unit3', sample: 'arch',
      title: 'Architectural Clarity',
      toolLabel: 'Clarity + Contrast',
      summary: 'Clarity boosts local midtone edge contrast—ideal for architectural stone, steel facades, and dramatic clouds.',
      demoText: 'Watch soft lines snap into tactile sharpness as Clarity climbs to +0.38 alongside +0.20 Contrast.',
      quizPrompt: 'Challenge: Sculpt stonework & geometry! Set Clarity (+0.25 to +0.58) and Contrast (+0.10 to +0.36).',
      startParams: { ...ZERO_PARAMS, cy: -0.25, co: -0.15 },
      demoKeyframes: [{ key: 'cy', from: -0.25, to: 0.38 }, { key: 'co', from: -0.15, to: 0.2 }],
      sliders: [
        { key: 'cy', label: 'Clarity', min: -0.5, max: 0.8, step: 0.02, unit: '', pct: true, target: [0.25, 0.58] },
        { key: 'co', label: 'Contrast', min: -0.6, max: 0.7, step: 0.02, unit: '', pct: true, target: [0.1, 0.36] },
      ],
      tipSuccess: 'Razor-sharp micro-contrast! Architectural textures pop with crisp geometric strength.',
      tipRetry: 'Raise Clarity (+25 to +58) and Contrast (+10 to +36).',
    },
    {
      id: 'level10', num: 10, unitId: 'unit3', sample: 'pano',
      title: 'Atmospheric Horizon Dehaze',
      toolLabel: 'Dehaze + Contrast',
      summary: 'Dehaze cuts through coastal mist, backlit lens flare, and washed-out skies while deepening ocean blues.',
      demoText: 'Watch misty coastal cliffs clear up dramatically as Dehaze moves from -0.35 haze to +0.42 clarity.',
      quizPrompt: 'Challenge: Cut coastal haze! Set Dehaze (+0.25 to +0.60) and Contrast (+0.05 to +0.30).',
      startParams: { ...ZERO_PARAMS, dh: -0.35, co: -0.18 },
      demoKeyframes: [{ key: 'dh', from: -0.35, to: 0.42 }, { key: 'co', from: -0.18, to: 0.16 }],
      sliders: [
        { key: 'dh', label: 'Dehaze', min: -0.5, max: 0.8, step: 0.02, unit: '', pct: true, target: [0.25, 0.6] },
        { key: 'co', label: 'Contrast', min: -0.5, max: 0.6, step: 0.02, unit: '', pct: true, target: [0.05, 0.3] },
      ],
      tipSuccess: 'Distant coastal headlands cut cleanly through the mist with rich natural depth!',
      tipRetry: 'Slide Dehaze right (+25 to +60) and set Contrast between +5 and +30.',
    },
    {
      id: 'level11', num: 11, unitId: 'unit3', sample: 'portrait',
      title: 'Portrait Edge Balance',
      toolLabel: 'Soft Clarity + Highlights',
      summary: 'Strong positive Clarity exaggerates pores in portraits; gentle Clarity near +0.05 keeps eyes crisp and skin smooth.',
      demoText: 'Watch harsh gritty portrait contrast (-0.05 to +0.10 Clarity) relax into soft editorial beauty.',
      quizPrompt: 'Challenge: Tame harsh grit! Keep Clarity gentle (-0.12 to +0.14) and pull Highlights slightly down (-0.38 to -0.10).',
      startParams: { ...ZERO_PARAMS, cy: 0.62, hi: 0.35 },
      demoKeyframes: [{ key: 'cy', from: 0.62, to: 0.04 }, { key: 'hi', from: 0.35, to: -0.22 }],
      sliders: [
        { key: 'cy', label: 'Portrait Clarity', min: -0.4, max: 0.75, step: 0.02, unit: '', pct: true, target: [-0.12, 0.14] },
        { key: 'hi', label: 'Skin Highlight Smooth', min: -0.6, max: 0.6, step: 0.02, unit: '', pct: true, target: [-0.38, -0.1] },
      ],
      tipSuccess: 'Unit 3 Complete! You know when to crank Clarity on buildings and ease off on portraits.',
      tipRetry: 'Dial Clarity back (-12 to +14) and soothe Highlights (-38 to -10).',
    },

    // Unit 4: Creative Darkroom & Finishing (L12-14)
    {
      id: 'level12', num: 12, unitId: 'unit4', sample: 'portrait',
      title: 'Moody Subject Vignette',
      toolLabel: 'Vignette + Contrast',
      summary: 'A subtle dark Vignette gently shades outer corners so the viewer\'s eye locks straight onto your subject.',
      demoText: 'Watch corner light gently fall away at -0.34 Vignette while +0.20 Contrast anchors studio richness.',
      quizPrompt: 'Challenge: Frame the portrait! Set Vignette (-0.52 to -0.20) and Contrast (+0.10 to +0.35).',
      startParams: { ...ZERO_PARAMS, vg: 0.18, co: -0.15 },
      demoKeyframes: [{ key: 'vg', from: 0.18, to: -0.34 }, { key: 'co', from: -0.15, to: 0.2 }],
      sliders: [
        { key: 'vg', label: 'Post-Crop Vignette', min: -0.8, max: 0.5, step: 0.02, unit: '', pct: true, target: [-0.52, -0.2] },
        { key: 'co', label: 'Contrast', min: -0.6, max: 0.6, step: 0.02, unit: '', pct: true, target: [0.1, 0.35] },
      ],
      tipSuccess: 'Editorial spotlight! Natural corner falloff frames your subject effortlessly.',
      tipRetry: 'Pull Vignette left into -52 to -20 and keep Contrast inside +10 to +35.',
    },
    {
      id: 'level13', num: 13, unitId: 'unit4', sample: 'landscape',
      title: 'Editorial Cinema Sunset Mix',
      toolLabel: 'Temp + Highlights + Vignette',
      summary: 'Blend golden-hour Temperature, sky Highlight protection, and dark corner framing into a cohesive cinema finish.',
      demoText: 'Watch all three sliders harmonize into a rich warm landscape grade with deep cinematic corners.',
      quizPrompt: 'Challenge: Dial Temp (+0.20 to +0.46), Highlights (-0.58 to -0.22), and Vignette (-0.45 to -0.15).',
      startParams: { ...ZERO_PARAMS, te: -0.25, hi: 0.28, vg: 0.0 },
      demoKeyframes: [{ key: 'te', from: -0.25, to: 0.32 }, { key: 'hi', from: 0.28, to: -0.38 }, { key: 'vg', from: 0.0, to: -0.28 }],
      sliders: [
        { key: 'te', label: 'Golden Temp', min: -0.5, max: 0.6, step: 0.02, unit: '', pct: true, target: [0.2, 0.46] },
        { key: 'hi', label: 'Highlights', min: -0.75, max: 0.5, step: 0.02, unit: '', pct: true, target: [-0.58, -0.22] },
        { key: 'vg', label: 'Vignette', min: -0.7, max: 0.3, step: 0.02, unit: '', pct: true, target: [-0.45, -0.15] },
      ],
      tipSuccess: 'Cinema sunset locked! Every tone and edge works together harmoniously.',
      tipRetry: 'Verify all three green target zones: Temp (+20..+46), Highlights (-58..-22), Vignette (-45..-15).',
    },
    {
      id: 'level14', num: 14, unitId: 'unit4', sample: 'pano',
      title: 'Master Capstone: Full Develop',
      toolLabel: '6-Slider Portfolio Pass',
      summary: 'Put every darkroom discipline together on an ungraded coastal panorama—from EV brightness through finishing vignette.',
      demoText: 'Watch LumiBot sculpt a complete 6-parameter pro develop stack from raw flat capture to gallery master.',
      quizPrompt: 'Final Capstone: Land all 6 controls inside their emerald zones to unlock your Verified 14-Level Certificate!',
      startParams: { ...ZERO_PARAMS, ex: -0.75, co: -0.2, sh: -0.2, te: -0.28, vi: -0.2, dh: -0.15, vg: 0.1 },
      demoKeyframes: [
        { key: 'ex', from: -0.75, to: 0.35 },
        { key: 'co', from: -0.2, to: 0.22 },
        { key: 'sh', from: -0.2, to: 0.3 },
        { key: 'te', from: -0.28, to: 0.18 },
        { key: 'vi', from: -0.2, to: 0.3 },
        { key: 'dh', from: -0.15, to: 0.28 },
        { key: 'vg', from: 0.1, to: -0.25 },
      ],
      sliders: [
        { key: 'ex', label: 'Exposure', min: -1.5, max: 1.5, step: 0.05, unit: ' EV', target: [0.15, 0.55] },
        { key: 'co', label: 'Contrast', min: -0.5, max: 0.6, step: 0.02, unit: '', pct: true, target: [0.1, 0.38] },
        { key: 'sh', label: 'Shadows', min: -0.5, max: 0.6, step: 0.02, unit: '', pct: true, target: [0.15, 0.48] },
        { key: 'te', label: 'Temperature', min: -0.5, max: 0.5, step: 0.02, unit: '', pct: true, target: [0.05, 0.34] },
        { key: 'vi', label: 'Vibrance', min: -0.5, max: 0.7, step: 0.02, unit: '', pct: true, target: [0.16, 0.48] },
        { key: 'dh', label: 'Dehaze', min: -0.4, max: 0.7, step: 0.02, unit: '', pct: true, target: [0.14, 0.44] },
      ],
      tipSuccess: 'Master Capstone Complete! You passed all 14 Photorium AI Academy levels and earned your Verified Certificate!',
      tipRetry: 'Check any highlighted card without "In Target Zone ✓" and nudge its slider into the emerald zone.',
    },
  ];

  // ===== Header Mode Button & Nav Learning Academy Tab =====
  const top = document.getElementById('top');
  const nav = top ? top.querySelector('nav') : null;
  const hb = document.getElementById('hb');

  const academyTab = document.createElement('button');
  academyTab.id = 'sg-tab-academy';
  academyTab.type = 'button';
  academyTab.className = 'tab';
  academyTab.style.display = 'none';
  // Deliberately omitted from top nav per user instruction ("without the learning academy")

  const modeBtn = document.createElement('button');
  modeBtn.id = 'sg-ui-mode-btn';
  modeBtn.type = 'button';
  modeBtn.title = 'Switch between Beginner Guided Mode and Full Professional LrC Studio';
  modeBtn.innerHTML = `<span class="sg-mode-dot"></span><span id="sg-ui-mode-label">Mode: Pro</span>`;
  if (top) {
    const pubBtn = document.getElementById('sg-pub-btn');
    if (pubBtn && pubBtn.parentNode === top) top.insertBefore(modeBtn, pubBtn);
    else if (hb && hb.parentNode === top) top.insertBefore(modeBtn, hb);
    else top.appendChild(modeBtn);
  }

  // ===== First-Run Welcome Modal =====
  const welcomeModal = document.createElement('div');
  welcomeModal.id = 'sg-welcome-modal';
  welcomeModal.setAttribute('role', 'dialog');
  welcomeModal.setAttribute('aria-modal', 'true');
  welcomeModal.setAttribute('aria-labelledby', 'sg-wel-title');
  welcomeModal.hidden = true;
  welcomeModal.innerHTML = `
    <div class="sg-wel-card">
      <div class="sg-wel-head">
        <div>
          <div class="sg-wel-eyebrow">Welcome to Photorium</div>
          <h2 class="sg-wel-title" id="sg-wel-title">How Would You Like to Experience Photorium?</h2>
          <p class="sg-wel-sub">Choose your starting workspace below. You can switch between Beginner and Professional modes anytime from the top toolbar.</p>
        </div>
        <div style="flex:none">${robotSvgMarkup(true, 'wel')}</div>
      </div>

      <div class="sg-wel-grid">
        <button type="button" class="sg-wel-choice sg-wel-beginner" id="sg-choose-beginner">
          <div>
            <span class="sg-wel-tag">Path A · Guided Learning &amp; Simplified UI</span>
            <h3>Beginner / Want to Learn</h3>
            <p>Clean zero-clutter Quick Edit workspace paired with essential light/color controls and real-photo hover guides.</p>
            <ul class="sg-wel-list">
              <li>Simple 6-slider Quick Edit controls + One-Tap AI Enhance</li>
              <li>Essential Focus mode for rapid, distraction-free editing</li>
              <li>Photoshop-style real-photo hover guides with live loupe</li>
              <li>Seamless 1-click toggle into Full Pro Studio anytime</li>
            </ul>
          </div>
          <div class="sg-wel-cta"><span>Start Quick Guided Mode</span><span>&rarr;</span></div>
        </button>

        <button type="button" class="sg-wel-choice sg-wel-pro" id="sg-choose-pro">
          <div>
            <span class="sg-wel-tag">Path B · Lightroom Classic Studio</span>
            <h3>Professional / Experienced</h3>
            <p>Jump directly into the full multi-module darkroom engineered for high-volume editing, calibrated RAW color workflows, and granular precision.</p>
            <ul class="sg-wel-list">
              <li>Clean Lightroom Classic Library ▾ &amp; Develop ▾ dropdown architecture</li>
              <li>Tone Curves, 4-Way Grading, Local Masks, Cinema Scopes &amp; HDR</li>
              <li>AI File Sorter, Panorama Stitching, Multiple Exposure &amp; Map/Print</li>
              <li>AI Chat Bar, Gemini Studio, LrC 2026 Bridge, Lens Overlay &amp; Stego Watermarks</li>
            </ul>
          </div>
          <div class="sg-wel-cta"><span>Enter Full Pro Studio</span><span>&rarr;</span></div>
        </button>
      </div>

      <div class="sg-wel-foot">
        <span>Photorium Pro: $10/mo or $100/yr · 7-Day Free Trial · Grandfathered Half-Increase price protected</span>
        <button type="button" id="sg-wel-skip">Decide Later (Stay in Current Mode)</button>
      </div>
    </div>
  `;
  document.body.appendChild(welcomeModal);

  // ===== Roaming Cute Animated AI Companion Robot (LumiBot) + Voice Narrator + Bottom-Left Dock Chip =====
  const roboEl = document.createElement('div');
  roboEl.id = 'sg-robo-companion';
  roboEl.hidden = true;
  roboEl.innerHTML = `
    <div class="sg-robo-bubble" id="sg-robo-bubble">
      <div class="sg-robo-bhead">
        <b>LumiBot Coach <span class="sg-robo-eq" aria-hidden="true"><i></i><i></i><i></i></span></b>
        <span class="sg-robo-step" id="sg-robo-step">Step 1/6</span>
      </div>
      <span class="sg-robo-target-tag" id="sg-robo-target-tag">Pointing at Workspace</span>
      <p class="sg-robo-text" id="sg-robo-text"></p>
      <div class="sg-robo-voice-bar">
        <button type="button" id="sg-robo-mute" title="Mute or unmute LumiBot voice narration">Voice: On</button>
        <select id="sg-robo-voice" aria-label="Narrator voice"></select>
        <button type="button" id="sg-robo-rate" title="Cycle speech speed">1.0x</button>
      </div>
      <div class="sg-robo-btns">
        <button type="button" class="sg-robo-cta" id="sg-robo-academy" style="display:none">Academy</button>
        <button type="button" id="sg-robo-replay">Replay</button>
        <button type="button" id="sg-robo-pause">Pause</button>
        <button type="button" id="sg-robo-next">Next Step</button>
        <button type="button" id="sg-robo-dismiss">Dismiss</button>
      </div>
    </div>
    <button type="button" class="sg-robo-avatar-btn" id="sg-robo-avatar" title="LumiBot AI Companion — click to collapse/expand">
      ${robotSvgMarkup(false, 'float')}
      <span style="font-size:12px;font-weight:700">LumiBot Coach</span>
    </button>
  `;
  document.body.appendChild(roboEl);

  const dockChip = document.createElement('button');
  dockChip.id = 'sg-robo-dock-chip';
  dockChip.type = 'button';
  dockChip.hidden = false;
  dockChip.title = 'Summon LumiBot interactive voice guide & pointer';
  dockChip.innerHTML = `${robotSvgMarkup(false, 'chip')}<span>Summon LumiBot</span>`;
  document.body.appendChild(dockChip);

  // ===== Dedicated Duolingo-Style Learning Academy View (#sg-academy-view) =====
  const academyView = document.createElement('section');
  academyView.id = 'sg-academy-view';
  academyView.setAttribute('aria-label', 'Photorium AI Learning Academy');
  academyView.hidden = true;
  academyView.innerHTML = `
    <div class="sg-ac-shell">
      <div class="sg-ac-banner">
        <div class="sg-ac-mentor-strip">
          <div id="sg-ac-robot-host">${robotSvgMarkup(true, 'ac')}</div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;padding:2px 8px;background:rgba(56,189,248,0.2);color:#38bdf8;border-radius:4px">Coming Soon</span><span class="muted" style="font-size:12px">Early Preview Access</span></div>
            <h2>Photorium AI Learning Academy · 4 Units / 14 Levels</h2>
            <p id="sg-ac-lumi-speech">Follow the progressive path on real photographs, practice inside each slider quiz, and earn your Verified Studio Certificate. Official launch coming soon!</p>
          </div>
        </div>
        <div class="sg-ac-prog-box">
          <span class="sg-ac-stat-badge" id="sg-ac-xp-badge">0 XP</span>
          <span class="sg-ac-stat-badge is-streak" id="sg-ac-streak-badge">0 Day Streak</span>
          <div class="sg-ac-prog-meter">
            <div class="sg-ac-prog-label">
              <span>Course Mastery</span>
              <span id="sg-ac-prog-txt">0 / 14 Levels</span>
            </div>
            <div class="sg-ac-prog-track"><div class="sg-ac-prog-fill" id="sg-ac-prog-fill"></div></div>
          </div>
          <button type="button" id="sg-ac-cert-btn" disabled title="Complete all 14 levels to unlock your Verified Certificate">Certificate Locked</button>
          <button type="button" id="sg-ac-back-editor">Back to Editor</button>
        </div>
      </div>

      <div class="sg-ac-tts-strip">
        <span style="font-weight:700;color:#7dd3fc">LumiBot Voice Narrator <span class="sg-robo-eq" id="sg-ac-eq" aria-hidden="true"><i></i><i></i><i></i></span></span>
        <button type="button" id="sg-ac-tts-mute">Voice: On</button>
        <select id="sg-ac-tts-voice" aria-label="Academy voice"></select>
        <button type="button" id="sg-ac-tts-rate">1.0x</button>
        <button type="button" id="sg-ac-tts-speak">Narrate Lesson</button>
      </div>

      <div id="sg-ac-complete-banner" class="sg-ac-complete-banner" hidden>
        <div>
          <b style="font-size:15px;color:#6ee7b7">Congratulations! You Completed All 14 Editing Mastery Levels Across All 4 Units!</b>
          <p style="margin:3px 0 0;font-size:12.5px;color:#e2e8f0">Your practical slider quizzes are 100% verified. Claim and download your official Photorium Certificate of Completion now.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" id="sg-ac-claim-cert" class="sg-ac-check-btn">Download Verified Certificate</button>
        </div>
      </div>

      <div class="sg-ac-levels" id="sg-ac-levels"></div>

      <div class="sg-ac-workbench">
        <div class="sg-ac-stage-card">
          <div class="sg-ac-canvas-wrap">
            <canvas id="sg-ac-canvas" width="720" height="450"></canvas>
            <div class="sg-ac-stage-badge" id="sg-ac-stage-badge">Animated Real-Photo Guide</div>
            <div class="sg-ac-demo-cursor" id="sg-ac-demo-cursor" hidden>LumiBot Demo</div>
          </div>
          <div class="sg-ac-hist-strip" title="Real-time luminance histogram">
            <canvas id="sg-ac-hist" width="480" height="32"></canvas>
          </div>
          <div class="sg-ac-stage-bar">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" id="sg-ac-demo-play" class="sg-pw-primary">Replay Animated Guide</button>
              <button type="button" id="sg-ac-open-darkroom" title="Import this sample photo directly into Develop and continue editing">Practice This Sample in Darkroom</button>
              <button type="button" id="sg-ac-sync-photo" hidden>Apply Edit to My Open Photo</button>
            </div>
            <span class="muted" id="sg-ac-stage-readout" style="font-family:var(--mono);font-size:11.5px"></span>
          </div>
        </div>

        <div class="sg-ac-deck-card">
          <div class="sg-ac-step-tabs" role="tablist">
            <button type="button" id="sg-ac-step-learn" class="on" role="tab">1. Animated Tool Guide</button>
            <button type="button" id="sg-ac-step-quiz" role="tab">2. Practical Slider Quiz</button>
          </div>

          <div class="sg-ac-lesson-box">
            <h3 id="sg-ac-lesson-title"></h3>
            <p id="sg-ac-lesson-desc"></p>
          </div>

          <div id="sg-ac-learn-pane">
            <p class="muted" id="sg-ac-demo-caption" style="font-size:12.5px;line-height:1.5;margin:0 0 12px"></p>
            <button type="button" id="sg-ac-start-quiz" class="sg-pw-primary" style="width:100%;padding:10px 14px">I Understand — Start Practical Quiz &rarr;</button>
          </div>

          <div id="sg-ac-quiz-pane" class="sg-ac-quiz-box" hidden>
            <p style="margin:0;font-size:12.5px;font-weight:600;color:#e2e8f0" id="sg-ac-quiz-prompt"></p>
            <div id="sg-ac-quiz-sliders"></div>
            <div class="sg-ac-quiz-actions">
              <button type="button" id="sg-ac-check-btn" class="sg-ac-check-btn">Check My Edit</button>
              <button type="button" id="sg-ac-reset-btn">Reset Sliders</button>
              <button type="button" id="sg-ac-next-btn" hidden>Next Level &rarr;</button>
            </div>
            <div id="sg-ac-feedback" class="sg-ac-feedback" hidden></div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(academyView);

  // ===== Verified Certificate Modal =====
  const certModal = document.createElement('div');
  certModal.id = 'sg-cert-modal';
  certModal.setAttribute('role', 'dialog');
  certModal.setAttribute('aria-modal', 'true');
  certModal.setAttribute('aria-labelledby', 'sg-cert-title');
  certModal.hidden = true;
  certModal.innerHTML = `
    <div class="sg-cert-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <div>
          <span class="sg-beg-badge">Official Academy Credential</span>
          <h3 id="sg-cert-title" style="margin:6px 0 0;font-size:19px">Verified Certificate of Completion</h3>
        </div>
        <button type="button" id="sg-cert-close">Close</button>
      </div>
      <div class="sg-cert-preview-wrap">
        <canvas id="sg-cert-canvas" width="1400" height="990"></canvas>
      </div>
      <div class="sg-cert-controls">
        <label>
          Recipient Name on Certificate
          <input type="text" class="in" id="sg-cert-name-in" maxlength="64" placeholder="Your Full Name">
        </label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" id="sg-cert-dl" class="sg-ac-check-btn">Download PNG Certificate</button>
          <button type="button" id="sg-cert-copy">Copy Verification ID</button>
          <button type="button" id="sg-cert-print">Print Certificate</button>
        </div>
      </div>
      <p id="sg-cert-msg" class="muted" style="font-size:12px;margin:8px 0 0"></p>
    </div>
  `;
  document.body.appendChild(certModal);

  // ===== 7-Day Trial Certificate Subscription Gate Modal =====
  const certPaywallModal = document.createElement('div');
  certPaywallModal.id = 'sg-cert-paywall-modal';
  certPaywallModal.setAttribute('role', 'dialog');
  certPaywallModal.setAttribute('aria-modal', 'true');
  certPaywallModal.setAttribute('aria-labelledby', 'sg-cert-pw-title');
  certPaywallModal.hidden = true;
  certPaywallModal.innerHTML = `
    <div class="sg-cert-pw-card">
      <div class="sg-cert-pw-head">
        <div>
          <span class="sg-cert-pw-eyebrow">7-Day Free Trial Complete · Paid Subscription Required</span>
          <h3 id="sg-cert-pw-title">Activate a Subscription to Claim Your Verified Certificate</h3>
          <p id="sg-cert-pw-sub">Congratulations on passing all 14 editing levels! Your progress is safely saved, and activating any paid plan immediately unlocks your official downloadable &amp; printable Photorium Certificate.</p>
        </div>
        <button type="button" id="sg-cert-pw-close">Close</button>
      </div>
      <div class="sg-pub-grid" id="sg-cert-pw-plans"></div>
      <div id="sg-cert-pw-pending" class="sg-cert-pw-pending" hidden>
        <b>Complete Payment to Unlock Certificate</b>
        <p class="muted" id="sg-cert-pw-pending-msg" style="font-size:12px;margin:4px 0 8px"></p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button type="button" id="sg-cert-pw-confirm" class="sg-ac-check-btn">Confirm Sandbox Payment &amp; Unlock Certificate</button>
          <a id="sg-cert-pw-live-link" href="https://whop.com/photorium-2/photorium-subscription/" target="_blank" rel="noopener noreferrer" hidden>Open Whop Checkout</a>
          <button type="button" id="sg-cert-pw-verify" hidden>Verify Payment Status</button>
        </div>
      </div>
      <div id="sg-cert-pw-msg" class="sg-auth-msg" role="status" aria-live="polite"></div>
      <div class="sg-cert-pw-actions">
        <span class="muted" style="font-size:11.5px">All Photorium Pro plans include a 7-day free trial and full darkroom studio access.</span>
        <button type="button" id="sg-cert-pw-open-acct">Manage Account &amp; Billing</button>
      </div>
    </div>
  `;
  document.body.appendChild(certPaywallModal);

  // ===== Web Speech API Narrator Engine =====
  const TTS_RATES = [0.9, 1.0, 1.15, 1.25];
  let ttsMuted = false;
  let ttsRate = 1.0;
  let ttsVoiceUri = '';
  let ttsVoices = [];

  try {
    ttsMuted = localStorage.getItem(TTS_MUTE_KEY) === '1';
    const r = parseFloat(localStorage.getItem(TTS_RATE_KEY) || '1');
    if (TTS_RATES.includes(r)) ttsRate = r;
    ttsVoiceUri = localStorage.getItem(TTS_VOICE_KEY) || '';
  } catch (_) {}

  function setSpeakingUi(on) {
    roboEl.classList.toggle('is-speaking', Boolean(on));
    const acStrip = document.querySelector('.sg-ac-tts-strip');
    if (acStrip) acStrip.classList.toggle('is-speaking', Boolean(on));
  }

  function stopSpeech() {
    setSpeakingUi(false);
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  function syncTtsControls() {
    const muteTxt = ttsMuted ? 'Voice: Muted' : 'Voice: On';
    const rateTxt = `${ttsRate}x`;
    ['sg-robo-mute', 'sg-ac-tts-mute'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.textContent = muteTxt;
    });
    ['sg-robo-rate', 'sg-ac-tts-rate'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.textContent = rateTxt;
    });
    ['sg-robo-voice', 'sg-ac-tts-voice'].forEach((id) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      if (!ttsVoices.length) {
        sel.innerHTML = '<option value="">Default Voice</option>';
        return;
      }
      const cur = ttsVoiceUri;
      sel.innerHTML = '<option value="">Default Voice</option>' + ttsVoices.map((v) =>
        `<option value="${esc(v.voiceURI)}" ${v.voiceURI === cur ? 'selected' : ''}>${esc(v.name.slice(0, 22))}</option>`
      ).join('');
    });
  }

  function loadVoices() {
    try {
      if (!('speechSynthesis' in window)) return;
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length) {
        ttsVoices = list.filter((v) => /^en/i.test(v.lang)).concat(list.filter((v) => !/^en/i.test(v.lang))).slice(0, 24);
        syncTtsControls();
      }
    } catch (_) {}
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    loadVoices();
    try {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    } catch (_) {}
  }

  function speakText(text) {
    stopSpeech();
    if (ttsMuted || !text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const utt = new SpeechSynthesisUtterance(String(text));
      utt.rate = ttsRate;
      if (ttsVoiceUri) {
        const match = ttsVoices.find((v) => v.voiceURI === ttsVoiceUri);
        if (match) utt.voice = match;
      }
      utt.onstart = () => setSpeakingUi(true);
      utt.onend = () => setSpeakingUi(false);
      utt.onerror = () => setSpeakingUi(false);
      setTimeout(() => {
        try { window.speechSynthesis.speak(utt); } catch (_) { setSpeakingUi(false); }
      }, 0);
    } catch (_) {
      setSpeakingUi(false);
    }
  }

  ['sg-robo-mute', 'sg-ac-tts-mute'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      ttsMuted = !ttsMuted;
      try { localStorage.setItem(TTS_MUTE_KEY, ttsMuted ? '1' : '0'); } catch (_) {}
      if (ttsMuted) stopSpeech();
      syncTtsControls();
    });
  });
  ['sg-robo-rate', 'sg-ac-tts-rate'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      const i = TTS_RATES.indexOf(ttsRate);
      ttsRate = TTS_RATES[(i + 1) % TTS_RATES.length];
      try { localStorage.setItem(TTS_RATE_KEY, String(ttsRate)); } catch (_) {}
      syncTtsControls();
    });
  });
  ['sg-robo-voice', 'sg-ac-tts-voice'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', (ev) => {
      ttsVoiceUri = ev.target.value || '';
      try { localStorage.setItem(TTS_VOICE_KEY, ttsVoiceUri); } catch (_) {}
      syncTtsControls();
    });
  });
  document.getElementById('sg-ac-tts-speak')?.addEventListener('click', () => {
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    if (lv) speakText(currentStep === 'quiz' ? lv.quizPrompt : `${lv.title}. ${lv.summary}`);
  });
  syncTtsControls();

  // ===== Inject Beginner Simplified Quick Edit Panel into #p .devonly & Starter Card into #p .libonly =====
  const devOnlyEl = document.querySelector('#p .devonly');
  const begDevPanel = document.createElement('div');
  begDevPanel.id = 'sg-beg-panel';
  const BEG_SLIDERS = [
    { key: 'ex', label: 'Brightness', min: -2.5, max: 2.5, step: 0.05, tip: 'Overall image lightness & dark exposure recovery', fmt: (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + ' EV' },
    { key: 'co', label: 'Contrast & Punch', min: -0.8, max: 0.8, step: 0.02, tip: 'Makes brights brighter & darks deeper', fmt: (v) => Math.round(v * 100) },
    { key: 'te', label: 'Warmth', min: -0.6, max: 0.6, step: 0.02, tip: 'Slide right for golden warmth, left for cool tones', fmt: (v) => Math.round(v * 100) },
    { key: 'hi', label: 'Highlights', min: -0.8, max: 0.8, step: 0.02, tip: 'Recover bright sky or window details', fmt: (v) => Math.round(v * 100) },
    { key: 'sh', label: 'Shadows', min: -0.8, max: 0.8, step: 0.02, tip: 'Lift hidden detail out of dark areas', fmt: (v) => Math.round(v * 100) },
    { key: 'vi', label: 'Pop Color', min: -0.6, max: 0.8, step: 0.02, tip: 'Enrich muted colors while keeping skin natural', fmt: (v) => Math.round(v * 100) },
  ];
  begDevPanel.innerHTML = `
    <div class="sg-beg-head">
      <b>Quick Easy Edit</b>
      <span class="sg-beg-badge">Beginner UI</span>
    </div>
    <p class="sg-beg-tip">Simplified tools curated by LumiBot. Switch to Pro anytime for Tone Curves, Local Masks &amp; Scopes.</p>
    <div id="sg-beg-sliders">
      ${BEG_SLIDERS.map((s) => `
        <div class="sg-beg-slider">
          <div class="sg-beg-slider-top">
            <span>${esc(s.label)}</span>
            <output id="sg-beg-out-${s.key}">0</output>
          </div>
          <input type="range" id="sg-beg-in-${s.key}" aria-label="${esc(s.label)}" min="${s.min}" max="${s.max}" step="${s.step}" value="0">
          <small>${esc(s.tip)}</small>
        </div>
      `).join('')}
    </div>
    <div class="sg-beg-actions">
      <button type="button" id="sg-beg-ai-enhance" class="sg-beg-primary">One-Tap AI Auto Enhance</button>
      <button type="button" id="sg-beg-reset">Reset Edit</button>
      <button type="button" id="sg-beg-academy">Learn This in Academy</button>
      <button type="button" id="sg-beg-switch-pro" style="grid-column:1/-1">Switch to Full Pro Studio</button>
    </div>
  `;
  if (devOnlyEl) {
    devOnlyEl.insertBefore(begDevPanel, devOnlyEl.firstChild);
  }

  const libOnlyEl = document.querySelector('#p .libonly');
  const begLibCard = document.createElement('div');
  begLibCard.id = 'sg-beg-lib-card';
  begLibCard.innerHTML = `
    <div class="sg-beg-head">
      <b>Beginner Studio Guide</b>
      <span class="sg-beg-badge">Guided</span>
    </div>
    <p class="sg-beg-tip">Import a photo using the top-left <b>File ▾</b> menu, double-click any thumbnail to open Quick Easy Edit, or practice step-by-step inside the Learning Academy.</p>
    <div class="sg-beg-actions">
      <button type="button" id="sg-beg-open-acad" class="sg-beg-primary">Launch AI Learning Academy</button>
      <button type="button" id="sg-beg-open-file">Import Photo</button>
      <button type="button" id="sg-beg-lib-pro">Pro Mode</button>
    </div>
  `;
  if (libOnlyEl) {
    libOnlyEl.insertBefore(begLibCard, libOnlyEl.firstChild);
  }

  // ===== Dual-Mode State + Beginner Panel Sync =====
  let activeUiMode = 'pro';
  let lumiDismissed = false;
  let lumiPaused = false;
  let highlightedEl = null;

  function clearTargetRing() {
    if (highlightedEl) {
      highlightedEl.classList.remove('lumi-target-ring');
      highlightedEl = null;
    }
  }

  function syncBeginnerPanelValues() {
    if (typeof V !== 'object' || !V) return;
    BEG_SLIDERS.forEach((s) => {
      const inp = document.getElementById(`sg-beg-in-${s.key}`);
      const out = document.getElementById(`sg-beg-out-${s.key}`);
      const val = Number(V[s.key] || 0);
      if (inp && document.activeElement !== inp) inp.value = String(val);
      if (out) out.textContent = s.fmt(val);
    });
  }

  BEG_SLIDERS.forEach((s) => {
    const inp = document.getElementById(`sg-beg-in-${s.key}`);
    const out = document.getElementById(`sg-beg-out-${s.key}`);
    if (!inp) return;
    inp.addEventListener('input', () => {
      const val = parseFloat(inp.value) || 0;
      if (out) out.textContent = s.fmt(val);
      if (typeof V === 'object' && V) {
        V[s.key] = val;
        if (typeof EL === 'object' && EL && EL[s.key]) EL[s.key].value = String(val);
        if (typeof sync === 'function') sync();
        if (typeof drawLive === 'function') drawLive();
      }
    });
    inp.addEventListener('change', () => {
      if (typeof push === 'function' && typeof loaded !== 'undefined' && loaded) push();
    });
  });

  const begAiBtn = document.getElementById('sg-beg-ai-enhance');
  if (begAiBtn && !begAiBtn.hasAttribute('aria-pressed')) begAiBtn.setAttribute('aria-pressed', 'false');
  begAiBtn?.addEventListener('click', async () => {
    if ((typeof loaded === 'undefined' || !loaded) && typeof PH !== 'undefined' && Array.isArray(PH) && PH.length && typeof window.openPhoto === 'function') {
      const targetId = (typeof selId !== 'undefined' && selId) || PH[0].id;
      if (targetId) await window.openPhoto(targetId);
    }
    if (typeof loaded === 'undefined' || !loaded) {
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = 'Import or open a photo first to run One-Tap AI Auto Enhance.';
      return;
    }
    if (typeof document !== 'undefined' && document.body.dataset.m !== 'dev' && typeof window.setMod === 'function') {
      window.setMod('dev');
    }
    if (typeof window.runEnhanceAiDirect === 'function') {
      await window.runEnhanceAiDirect();
    } else {
      const aen = document.getElementById('aen');
      if (aen && typeof aen.onclick === 'function') {
        await aen.onclick();
      } else if (typeof window.enhanceAI === 'function' && typeof V === 'object') {
        const r = window.enhanceAI(1);
        if (r && r.o) {
          Object.assign(V, r.o);
          if (typeof sync === 'function') sync();
          if (typeof draw === 'function') draw();
          if (typeof push === 'function') push();
          const stEl = document.getElementById('st');
          if (stEl) stEl.textContent = 'One-Tap AI Auto Enhance applied.';
        }
      }
    }
    if (begAiBtn) {
      begAiBtn.setAttribute('aria-pressed', 'true');
      begAiBtn.dataset.enhancedCount = String((Number(begAiBtn.dataset.enhancedCount || 0)) + 1);
    }
    syncBeginnerPanelValues();
    pulseLumiBot('Looking crisp! Notice how AI Enhance balanced light and vibrance automatically.', true, true);
  });
  document.getElementById('sg-beg-reset')?.addEventListener('click', () => {
    const r = document.getElementById('r');
    if (r) r.click();
    setTimeout(syncBeginnerPanelValues, 60);
  });
  document.getElementById('sg-beg-academy')?.addEventListener('click', () => {
    if (typeof window.setMod === 'function') window.setMod('academy');
  });
  document.getElementById('sg-beg-switch-pro')?.addEventListener('click', () => {
    setUiMode('pro', true);
    if (window.sgUiSimplification && typeof window.sgUiSimplification.setMode === 'function') {
      window.sgUiSimplification.setMode('pro', true);
    }
  });
  document.getElementById('sg-beg-lib-pro')?.addEventListener('click', () => {
    setUiMode('pro', true);
    if (window.sgUiSimplification && typeof window.sgUiSimplification.setMode === 'function') {
      window.sgUiSimplification.setMode('pro', true);
    }
  });
  document.getElementById('sg-beg-open-acad')?.addEventListener('click', () => {
    if (typeof window.setMod === 'function') window.setMod('academy');
  });
  document.getElementById('sg-beg-open-file')?.addEventListener('click', () => {
    const f = document.getElementById('f');
    if (f) f.click();
  });

  // ===== Roaming Tour Steps (GPU translate3d next to live DOM targets) =====
  const LUMI_TOUR = [
    {
      sel: '#sg-file-btn',
      label: 'File & Import Menu',
      text: 'Start here! Click File to import JPEG, PNG, or RAW photos, or export 16-bit masters and .XMP presets.',
    },
    {
      sel: '#tL',
      label: 'Library & AI Culling',
      text: 'In Library, organize bursts with stars and flags, run AI File Sorter, or stitch wide panoramas cleanly.',
    },
    {
      sel: '#tD',
      label: 'Develop Darkroom',
      text: 'Double-click any photo to enter Develop. Hover any tool for 2 seconds to watch a live real-photo preview!',
    },
    {
      sel: '#sg-beg-ai-enhance',
      altSel: '#cmtog',
      label: 'Auto Enhance & AI Chat',
      text: 'Try Auto Enhance for balanced lighting, or use the AI Chat bar to describe any edit or look in plain words.',
    },
    {
      sel: '#sg-beg-sliders',
      altSel: '#p',
      label: 'Non-Destructive Sliders',
      text: 'Adjust Exposure first for clean overall brightness, then refine Highlights, Shadows, Temperature, and Vibrance.',
    },
  ];
  let lumiTourIdx = 0;

  function findVisibleTarget(step) {
    const candidates = [step.sel, step.altSel].filter(Boolean);
    for (const s of candidates) {
      const el = document.querySelector(s);
      if (el && el.offsetParent !== null) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return el;
      }
    }
    return null;
  }

  function positionRoboBesideTarget(targetEl) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rw = roboEl.offsetWidth || 304;
    const rh = roboEl.offsetHeight || 220;
    const topClear = Math.max(64, Math.ceil(document.getElementById('top')?.getBoundingClientRect()?.bottom || 54) + 12);
    const pEl = document.getElementById('p');
    const pRect = vw > 1024 && pEl && pEl.offsetParent !== null ? pEl.getBoundingClientRect() : null;
    const maxXRightClear = pRect && pRect.width > 0 ? Math.max(12, Math.floor(pRect.left - rw - 14)) : vw - rw - 16;
    let x = 16;
    let y = Math.max(topClear, vh - rh - 76);

    if (targetEl) {
      const r = targetEl.getBoundingClientRect();
      // Place cleanly below full wrapped #top bar or beside side controls without covering #p
      if (r.top < topClear) {
        x = Math.min(maxXRightClear, Math.max(12, r.left));
        y = Math.min(vh - rh - 16, Math.max(topClear, r.bottom + 14));
      } else if (r.left > vw * 0.45) {
        x = Math.min(maxXRightClear, Math.max(12, r.left - rw - 16));
        y = Math.max(topClear, Math.min(vh - rh - 16, r.top));
      } else {
        x = Math.min(maxXRightClear, r.right + 16);
        y = Math.max(topClear, Math.min(vh - rh - 16, r.top));
      }
    } else {
      x = Math.min(maxXRightClear, x);
    }
    roboEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  function applyLumiTourStep(shouldSpeak = true) {
    if (roboEl.hidden || lumiPaused) return;
    clearTargetRing();
    const step = LUMI_TOUR[lumiTourIdx % LUMI_TOUR.length];
    const stepEl = document.getElementById('sg-robo-step');
    const tagEl = document.getElementById('sg-robo-target-tag');
    const txtEl = document.getElementById('sg-robo-text');
    if (stepEl) stepEl.textContent = `Step ${(lumiTourIdx % LUMI_TOUR.length) + 1}/${LUMI_TOUR.length}`;
    if (tagEl) tagEl.textContent = `Pointing at: ${step.label}`;
    if (txtEl) txtEl.textContent = step.text;

    const target = findVisibleTarget(step);
    if (target) {
      highlightedEl = target;
      target.classList.add('lumi-target-ring');
    }
    requestAnimationFrame(() => positionRoboBesideTarget(target));
    if (shouldSpeak) speakText(step.text);
  }

  function pulseLumiBot(customText, celebrate = false, shouldSpeak = false) {
    if (customText) {
      const txtEl = document.getElementById('sg-robo-text');
      if (txtEl) txtEl.textContent = customText;
      if (shouldSpeak && !roboEl.hidden && !lumiPaused) speakText(customText);
    }
    const av = document.getElementById('sg-robo-avatar');
    if (av && celebrate) {
      av.classList.remove('is-excited');
      void av.offsetWidth;
      av.classList.add('is-excited');
    }
    const lgSvg = document.querySelector('#sg-ac-robot-host .sg-robo-svg-lg');
    if (lgSvg) {
      lgSvg.classList.toggle('is-happy', Boolean(celebrate));
    }
  }

  function refreshRoboVisibility() {
    const inAcademy = document.body.dataset.m === 'academy';
    const shouldShowFloating = !inAcademy && !lumiDismissed && (activeUiMode === 'beginner' || roboEl.dataset.proSummoned === '1');
    roboEl.hidden = !shouldShowFloating;
    dockChip.hidden = inAcademy;
    if (!shouldShowFloating) {
      clearTargetRing();
      if (!inAcademy) stopSpeech();
    } else {
      applyLumiTourStep(false);
    }
  }

  document.getElementById('sg-robo-next')?.addEventListener('click', () => {
    lumiPaused = false;
    const pb = document.getElementById('sg-robo-pause');
    if (pb) pb.textContent = 'Pause';
    lumiTourIdx = (lumiTourIdx + 1) % LUMI_TOUR.length;
    applyLumiTourStep(true);
  });
  document.getElementById('sg-robo-replay')?.addEventListener('click', () => {
    lumiPaused = false;
    const pb = document.getElementById('sg-robo-pause');
    if (pb) pb.textContent = 'Pause';
    applyLumiTourStep(true);
  });
  document.getElementById('sg-robo-pause')?.addEventListener('click', () => {
    lumiPaused = !lumiPaused;
    const pb = document.getElementById('sg-robo-pause');
    if (pb) pb.textContent = lumiPaused ? 'Resume' : 'Pause';
    if (lumiPaused) {
      stopSpeech();
      clearTargetRing();
    } else {
      applyLumiTourStep(true);
    }
  });
  document.getElementById('sg-robo-dismiss')?.addEventListener('click', () => {
    lumiDismissed = true;
    roboEl.dataset.proSummoned = '0';
    stopSpeech();
    clearTargetRing();
    refreshRoboVisibility();
  });
  dockChip.addEventListener('click', (e) => {
    if (e && e.preventDefault) e.preventDefault();
    lumiDismissed = false;
    lumiPaused = false;
    const pb = document.getElementById('sg-robo-pause');
    if (pb) pb.textContent = 'Pause';
    roboEl.classList.remove('is-minimized');
    roboEl.dataset.proSummoned = '1';
    refreshRoboVisibility();
    pulseLumiBot('LumiBot Coach active! Ready to guide your edits.', true, false);
    setTimeout(() => {
      if (!roboEl.hidden && !lumiPaused) {
        const step = LUMI_TOUR[lumiTourIdx % LUMI_TOUR.length];
        if (step && step.text) speakText(step.text);
      }
    }, 40);
  });
  document.getElementById('sg-robo-academy')?.addEventListener('click', () => {
    stopSpeech();
    if (typeof window.setMod === 'function') window.setMod('academy');
  });
  document.getElementById('sg-robo-avatar')?.addEventListener('click', () => {
    roboEl.classList.toggle('is-minimized');
    requestAnimationFrame(() => positionRoboBesideTarget(findVisibleTarget(LUMI_TOUR[lumiTourIdx % LUMI_TOUR.length])));
  });

  window.addEventListener('resize', () => {
    if (!roboEl.hidden) {
      positionRoboBesideTarget(findVisibleTarget(LUMI_TOUR[lumiTourIdx % LUMI_TOUR.length]));
    }
  });

  function setUiMode(mode, persist = true) {
    activeUiMode = mode === 'beginner' ? 'beginner' : 'pro';
    document.body.dataset.uiMode = activeUiMode;
    const lbl = document.getElementById('sg-ui-mode-label');
    if (lbl) lbl.textContent = activeUiMode === 'beginner' ? 'Mode: Beginner' : 'Mode: Pro';
    if (activeUiMode === 'pro') roboEl.dataset.proSummoned = '0';
    else lumiDismissed = false;
    if (window.sgUiSimplification && typeof window.sgUiSimplification.setMode === 'function') {
      window.sgUiSimplification.setMode(activeUiMode === 'beginner' ? 'ess' : 'pro', true);
    }
    const stEl = document.getElementById('st');
    if (stEl) {
      stEl.textContent = activeUiMode === 'pro'
        ? 'Switched to Full Pro Studio (all curves, masks, color grading & scopes unlocked).'
        : 'Switched to Beginner Easy Edit mode.';
    }
    if (persist) {
      saveOnboardingProfile(activeUiMode);
      if (typeof window.sgTrack === 'function') {
        window.sgTrack('ui_mode_change', { mode: activeUiMode });
      }
    }
    requestAnimationFrame(() => {
      refreshRoboVisibility();
      syncBeginnerPanelValues();
    });
  }

  modeBtn.onclick = () => {
    const next = activeUiMode === 'beginner' ? 'pro' : 'beginner';
    setUiMode(next, true);
    if (next === 'beginner') {
      roboEl.classList.remove('is-minimized');
      applyLumiTourStep(false);
    }
  };

  document.getElementById('sg-choose-beginner').onclick = () => {
    welcomeModal.hidden = true;
    setUiMode('beginner', true);
    roboEl.classList.remove('is-minimized');
    if (typeof window.setMod === 'function') window.setMod('academy');
  };
  document.getElementById('sg-choose-pro').onclick = () => {
    welcomeModal.hidden = true;
    setUiMode('pro', true);
  };
  document.getElementById('sg-wel-skip').onclick = () => {
    welcomeModal.hidden = true;
    saveOnboardingProfile(activeUiMode);
  };
  welcomeModal.addEventListener('click', (e) => {
    if (e.target === welcomeModal) {
      welcomeModal.hidden = true;
      saveOnboardingProfile(activeUiMode);
    }
  });
  certModal.addEventListener('click', (e) => {
    if (e.target === certModal) certModal.hidden = true;
  });
  certPaywallModal.addEventListener('click', (e) => {
    if (e.target === certPaywallModal) certPaywallModal.hidden = true;
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!certPaywallModal.hidden) {
      certPaywallModal.hidden = true;
      return;
    }
    if (!certModal.hidden) {
      certModal.hidden = true;
      return;
    }
    if (!welcomeModal.hidden) {
      welcomeModal.hidden = true;
      saveOnboardingProfile(activeUiMode);
      return;
    }
    if (!roboEl.hidden) {
      lumiDismissed = true;
      roboEl.dataset.proSummoned = '0';
      stopSpeech();
      clearTargetRing();
      refreshRoboVisibility();
    }
  }, true);

  // ===== Real Sample Image Pixel Cache + Procedural Fallback Engine =====
  const CANVAS_W = 480;
  const CANVAS_H = 300;
  const SAMPLE_PIXEL_CACHE = {};
  let fallbackPixels = null;
  let offscreenCanvas = null;
  let offscreenCtx = null;
  let offscreenImg = null;

  function ensureOffscreenContext() {
    if (!offscreenCanvas) {
      offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = CANVAS_W;
      offscreenCanvas.height = CANVAS_H;
      offscreenCtx = offscreenCanvas.getContext('2d');
      offscreenImg = offscreenCtx.createImageData(CANVAS_W, CANVAS_H);
    }
  }

  function buildFallbackBaseImage() {
    ensureOffscreenContext();
    if (fallbackPixels) return fallbackPixels;
    const ctx = offscreenCtx;
    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H * 0.62);
    sky.addColorStop(0, '#163560');
    sky.addColorStop(0.55, '#3b6796');
    sky.addColorStop(0.86, '#9e6b4f');
    sky.addColorStop(1, '#d89b63');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H * 0.62);

    ctx.fillStyle = '#3b4a66';
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_H * 0.56);
    ctx.lineTo(CANVAS_W * 0.25, CANVAS_H * 0.38);
    ctx.lineTo(CANVAS_W * 0.56, CANVAS_H * 0.34);
    ctx.lineTo(CANVAS_W, CANVAS_H * 0.42);
    ctx.lineTo(CANVAS_W, CANVAS_H);
    ctx.lineTo(0, CANVAS_H);
    ctx.closePath();
    ctx.fill();

    fallbackPixels = new Uint8ClampedArray(ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data);
    return fallbackPixels;
  }

  function preloadSamplePixels(key) {
    if (SAMPLE_PIXEL_CACHE[key]) return;
    SAMPLE_PIXEL_CACHE[key] = 'loading';
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ensureOffscreenContext();
      const cv = document.createElement('canvas');
      cv.width = CANVAS_W;
      cv.height = CANVAS_H;
      const cx = cv.getContext('2d');
      const scale = Math.max(CANVAS_W / img.naturalWidth, CANVAS_H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      cx.drawImage(img, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
      SAMPLE_PIXEL_CACHE[key] = new Uint8ClampedArray(cx.getImageData(0, 0, CANVAS_W, CANVAS_H).data);
      const curLv = ACADEMY_LEVELS[currentLevelIdx];
      if (!academyView.hidden && curLv && curLv.sample === key) {
        renderAcademyCanvas();
      }
    };
    img.onerror = () => {
      SAMPLE_PIXEL_CACHE[key] = null;
    };
    img.src = SAMPLE_URLS[key] || SAMPLE_URLS.landscape;
  }

  function getActiveLevelPixels(sampleKey) {
    const hit = SAMPLE_PIXEL_CACHE[sampleKey];
    if (hit && hit instanceof Uint8ClampedArray) return hit;
    preloadSamplePixels(sampleKey);
    return buildFallbackBaseImage();
  }

  function clamp255(n) {
    return n < 0 ? 0 : n > 255 ? 255 : n;
  }

  // ===== Academy Interactive State =====
  let progressState = loadAcademyProgress();
  let currentLevelIdx = 0;
  let currentStep = 'learn';
  let simParams = { ...ACADEMY_LEVELS[0].startParams };
  let demoRaf = null;
  let demoPlaying = false;
  let cachedAcademyEntitlement = null;
  let issuedCertificateId = '';
  let certPendingOrder = null;

  function hasPaidCertificateAccess() {
    if (!cachedAcademyEntitlement) return false;
    if (cachedAcademyEntitlement.certificateUnlocked === true) return true;
    if (cachedAcademyEntitlement.is_vip) {
      return cachedAcademyEntitlement.access_level === 'full_academy';
    }
    return cachedAcademyEntitlement.status === 'pro';
  }

  function isLevelUnlocked(idx) {
    if (idx === 0) return true;
    const prev = ACADEMY_LEVELS[idx - 1];
    return progressState.passedLevels.includes(prev.id);
  }

  function allLevelsPassed() {
    return ACADEMY_LEVELS.every((lv) => progressState.passedLevels.includes(lv.id));
  }

  function renderAcademyCanvas() {
    const displayCv = document.getElementById('sg-ac-canvas');
    const histCv = document.getElementById('sg-ac-hist');
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    const basePixels = getActiveLevelPixels(lv.sample);
    ensureOffscreenContext();
    if (!displayCv || !offscreenCtx || !offscreenImg || !basePixels) return;

    const dst = offscreenImg.data;
    const len = basePixels.length;
    const evMult = Math.pow(2, Number(simParams.ex || 0) * 0.72);
    const dhAmt = Number(simParams.dh || 0);
    const con = 1 + Number(simParams.co || 0) * 0.82 + dhAmt * 0.45;
    const shAmt = Number(simParams.sh || 0);
    const hiAmt = Number(simParams.hi || 0);
    const teAmt = Number(simParams.te || 0);
    const tiAmt = Number(simParams.ti || 0);
    const viAmt = Number(simParams.vi || 0);
    const cyAmt = Number(simParams.cy || 0);
    const vgAmt = Number(simParams.vg || 0);

    const bins = new Uint32Array(64);
    const halfW = CANVAS_W * 0.5;
    const halfH = CANVAS_H * 0.5;
    const invRadSq = 1 / (halfW * halfW + halfH * halfH);

    for (let p = 0, i = 0; i < len; p++, i += 4) {
      let r = (basePixels[i] / 255) * evMult;
      let g = (basePixels[i + 1] / 255) * evMult;
      let b = (basePixels[i + 2] / 255) * evMult;

      // Atmospheric Dehaze: negative washes haze veil, positive lowers black floor & deepens color
      if (dhAmt < 0) {
        const hazeMix = Math.min(0.65, -dhAmt * 0.75);
        r = r * (1 - hazeMix) + 0.82 * hazeMix;
        g = g * (1 - hazeMix) + 0.86 * hazeMix;
        b = b * (1 - hazeMix) + 0.92 * hazeMix;
      } else if (dhAmt > 0) {
        const cut = dhAmt * 0.14;
        r = Math.max(0, (r - cut) / Math.max(0.4, 1 - cut));
        g = Math.max(0, (g - cut) / Math.max(0.4, 1 - cut));
        b = Math.max(0, (b - cut * 0.7) / Math.max(0.4, 1 - cut));
      }

      // White balance Temp & Tint
      r *= 1 + teAmt * 0.34 - tiAmt * 0.08;
      g *= 1 - Math.abs(teAmt) * 0.04 + tiAmt * 0.24;
      b *= 1 - teAmt * 0.34 + tiAmt * 0.06;

      // Luminance for shadows/highlights/clarity curve
      const lum = Math.max(0, Math.min(1, 0.2126 * r + 0.7152 * g + 0.0722 * b));
      const shadowMask = (1 - lum) * (1 - lum);
      const hiMask = lum * lum;
      const toneLift = shAmt * shadowMask * 0.48 + hiAmt * hiMask * 0.38;
      r += toneLift;
      g += toneLift;
      b += toneLift;

      // Contrast & Clarity midtone micro-punch
      const midWeight = 1 - Math.abs(lum - 0.5) * 1.6;
      const effCon = con + (midWeight > 0 ? cyAmt * midWeight * 0.42 : 0);
      r = (r - 0.5) * effCon + 0.5;
      g = (g - 0.5) * effCon + 0.5;
      b = (b - 0.5) * effCon + 0.5;

      // Smart Vibrance (boost muted tones strongly, protect already-vivid reds/skin)
      const effVi = viAmt + (dhAmt > 0 ? dhAmt * 0.22 : 0);
      if (Math.abs(effVi) > 0.001) {
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const sat = mx - mn;
        const avg = (r + g + b) / 3;
        const boost = 1 + effVi * (1.2 - Math.min(1, sat)) * 0.9;
        r = avg + (r - avg) * boost;
        g = avg + (g - avg) * boost;
        b = avg + (b - avg) * boost;
      }

      // Radial Vignette falloff
      if (Math.abs(vgAmt) > 0.005) {
        const px = p % CANVAS_W;
        const py = (p / CANVAS_W) | 0;
        const dx = px - halfW;
        const dy = py - halfH;
        const dist = (dx * dx + dy * dy) * invRadSq;
        const vFactor = Math.max(0.08, 1 + vgAmt * Math.pow(dist * 1.35, 1.35));
        r *= vFactor;
        g *= vFactor;
        b *= vFactor;
      }

      const R = clamp255(Math.round(r * 255));
      const G = clamp255(Math.round(g * 255));
      const B = clamp255(Math.round(b * 255));
      dst[i] = R;
      dst[i + 1] = G;
      dst[i + 2] = B;
      dst[i + 3] = 255;

      const bin = Math.min(63, Math.floor((0.2126 * R + 0.7152 * G + 0.0722 * B) / 4));
      bins[bin]++;
    }

    offscreenCtx.putImageData(offscreenImg, 0, 0);
    const dCtx = displayCv.getContext('2d');
    dCtx.clearRect(0, 0, displayCv.width, displayCv.height);
    dCtx.drawImage(offscreenCanvas, 0, 0, displayCv.width, displayCv.height);

    if (histCv) {
      const hCtx = histCv.getContext('2d');
      hCtx.clearRect(0, 0, histCv.width, histCv.height);
      let maxB = 1;
      for (let i = 0; i < 64; i++) if (bins[i] > maxB) maxB = bins[i];
      const bw = histCv.width / 64;
      hCtx.fillStyle = 'rgba(0, 229, 255, 0.72)';
      for (let i = 0; i < 64; i++) {
        const h = (bins[i] / maxB) * (histCv.height - 4);
        hCtx.fillRect(i * bw, histCv.height - h, Math.max(1, bw - 1), h);
      }
    }

    const ro = document.getElementById('sg-ac-stage-readout');
    if (ro) {
      ro.textContent = lv.sliders
        .map((s) => `${s.key.toUpperCase()}: ${formatSliderVal(s, simParams[s.key])}`)
        .join(' · ');
    }
  }

  function formatSliderVal(s, val) {
    const n = Number(val || 0);
    if (s.pct) {
      const p = Math.round(n * 100);
      return (p > 0 ? '+' : '') + p;
    }
    return (n > 0 ? '+' : '') + n.toFixed(2) + (s.unit || '');
  }

  function stopDemoAnimation() {
    demoPlaying = false;
    if (demoRaf) {
      cancelAnimationFrame(demoRaf);
      demoRaf = null;
    }
    const cur = document.getElementById('sg-ac-demo-cursor');
    if (cur) cur.hidden = true;
  }

  function startDemoAnimation() {
    stopDemoAnimation();
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    simParams = { ...lv.startParams };
    renderAcademyCanvas();
    demoPlaying = true;
    const curEl = document.getElementById('sg-ac-demo-cursor');
    if (curEl) curEl.hidden = false;
    const startTs = performance.now();
    const duration = 2800;

    const tick = (now) => {
      if (!demoPlaying || currentStep !== 'learn') return;
      const elapsed = (now - startTs) % (duration + 1100);
      const t = Math.min(1, elapsed / duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      lv.demoKeyframes.forEach((kf) => {
        simParams[kf.key] = kf.from + (kf.to - kf.from) * ease;
      });
      if (curEl) {
        const parts = lv.demoKeyframes.map((kf) => {
          const val = simParams[kf.key];
          return kf.key === 'ex'
            ? `EV ${val >= 0 ? '+' : ''}${val.toFixed(2)}`
            : `${kf.key.toUpperCase()} ${val >= 0 ? '+' : ''}${Math.round(val * 100)}`;
        });
        curEl.textContent = `LumiBot Adjusting: ${parts.slice(0, 3).join(' | ')}`;
      }
      renderAcademyCanvas();
      demoRaf = requestAnimationFrame(tick);
    };
    demoRaf = requestAnimationFrame(tick);
  }

  function renderLevelsHeader() {
    const lvContainer = document.getElementById('sg-ac-levels');
    const progTxt = document.getElementById('sg-ac-prog-txt');
    const progFill = document.getElementById('sg-ac-prog-fill');
    const xpBadge = document.getElementById('sg-ac-xp-badge');
    const streakBadge = document.getElementById('sg-ac-streak-badge');
    const certBtn = document.getElementById('sg-ac-cert-btn');
    const compBanner = document.getElementById('sg-ac-complete-banner');

    const passedCount = ACADEMY_LEVELS.filter((l) => progressState.passedLevels.includes(l.id)).length;
    if (progTxt) progTxt.textContent = `${passedCount} / ${ACADEMY_LEVELS.length} Levels`;
    if (progFill) progFill.style.width = `${Math.round((passedCount / ACADEMY_LEVELS.length) * 100)}%`;
    if (xpBadge) xpBadge.textContent = `${passedCount * 100} XP`;
    if (streakBadge) {
      const sDays = Number(progressState.streakDays || 0);
      streakBadge.textContent = `${sDays} Day Streak`;
    }

    const allDone = allLevelsPassed();
    const paidCertReady = hasPaidCertificateAccess();
    const isVipProOnly = Boolean(cachedAcademyEntitlement && cachedAcademyEntitlement.is_vip && cachedAcademyEntitlement.access_level === 'pro');
    if (certBtn) {
      certBtn.disabled = !allDone;
      certBtn.classList.toggle('is-paywall-locked', allDone && !paidCertReady);
      certBtn.textContent = !allDone
        ? `Certificate (${passedCount}/${ACADEMY_LEVELS.length})`
        : paidCertReady
          ? 'View Verified Certificate'
          : isVipProOnly
            ? 'Unlock Certificate (Full Academy)'
            : 'Unlock Certificate (Pro Plan)';
    }
    if (compBanner) {
      compBanner.hidden = !allDone;
      const bannerTitle = compBanner.querySelector('b');
      const bannerDesc = compBanner.querySelector('p');
      const claimBtn = document.getElementById('sg-ac-claim-cert');
      if (allDone && !paidCertReady) {
        if (isVipProOnly) {
          if (bannerTitle) bannerTitle.textContent = 'Photorium Pro Lifetime VIP Active';
          if (bannerDesc) bannerDesc.textContent = 'Your Lifetime VIP Pro Studio access is verified and active.';
          if (claimBtn) claimBtn.textContent = 'Upgrade / Unlock Certificate';
        } else {
          if (bannerTitle) bannerTitle.textContent = 'All 14 Editing Levels Complete — Activate a Paid Plan to Claim Your Certificate!';
          if (bannerDesc) bannerDesc.textContent = 'You completed the Academy during your 7-day trial. Subscribe to Pro Monthly ($10/mo) or Pro Annual ($100/yr) to unlock and download your Verified Certificate.';
          if (claimBtn) claimBtn.textContent = 'Pay Subscription to Get Certificate';
        }
      } else {
        if (bannerTitle) bannerTitle.textContent = 'Congratulations! You Completed All 14 Editing Mastery Levels Across All 4 Units!';
        if (bannerDesc) bannerDesc.textContent = 'Your practical slider quizzes are 100% verified. Claim and download your official Photorium Certificate of Completion now.';
        if (claimBtn) claimBtn.textContent = 'Download Verified Certificate';
      }
    }

    if (!lvContainer) return;
    lvContainer.innerHTML = ACADEMY_UNITS.map((unit) => {
      const unitLevels = unit.levelIds.map((id) => ACADEMY_LEVELS.findIndex((l) => l.id === id)).filter((idx) => idx >= 0);
      const unitPassed = unitLevels.filter((idx) => progressState.passedLevels.includes(ACADEMY_LEVELS[idx].id)).length;
      const nodesHtml = unitLevels.map((idx) => {
        const lv = ACADEMY_LEVELS[idx];
        const passed = progressState.passedLevels.includes(lv.id);
        const unlocked = isLevelUnlocked(idx);
        const cls = passed ? 'is-passed' : unlocked ? 'is-ready' : '';
        const icon = passed ? '✓' : unlocked ? String(lv.num) : '🔒';
        return `
          <button type="button" class="sg-ac-node-btn ${cls} ${idx === currentLevelIdx ? 'on' : ''}" data-ac-lvl="${idx}" ${unlocked ? '' : 'disabled'} title="Level ${lv.num}: ${esc(lv.title)} (${esc(lv.toolLabel)})">
            <span class="sg-ac-node-circle">${icon}</span>
            <span class="sg-ac-node-lbl">${esc(lv.title)}</span>
          </button>
        `;
      }).join('');

      return `
        <div class="sg-ac-unit" style="--unit-col:${esc(unit.color)}">
          <div class="sg-ac-unit-hd">
            <div>
              <span class="sg-ac-unit-tag">Unit ${unit.num}</span>
              <strong>${esc(unit.title.replace(/^Unit \d+\s*·\s*/, ''))}</strong>
            </div>
            <span class="sg-ac-unit-prog">${unitPassed}/${unitLevels.length}</span>
          </div>
          <div class="sg-ac-path">${nodesHtml}</div>
        </div>
      `;
    }).join('');

    lvContainer.querySelectorAll('[data-ac-lvl]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.acLvl || 0);
        if (!isLevelUnlocked(idx)) return;
        selectAcademyLevel(idx, 'learn');
      };
    });
  }

  function renderQuizSliders() {
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    const box = document.getElementById('sg-ac-quiz-sliders');
    if (!box) return;
    box.innerHTML = lv.sliders.map((s) => {
      const span = s.max - s.min;
      const zLeft = ((s.target[0] - s.min) / span) * 100;
      const zWidth = ((s.target[1] - s.target[0]) / span) * 100;
      const val = Number(simParams[s.key] || 0);
      const inZone = val >= s.target[0] && val <= s.target[1];
      const tLow = formatSliderVal(s, s.target[0]);
      const tHigh = formatSliderVal(s, s.target[1]);
      return `
        <div class="sg-ac-slider-card ${inZone ? 'is-in-zone' : ''}" id="sg-ac-scard-${s.key}">
          <div class="sg-ac-slider-hd">
            <span>${esc(s.label)}</span>
            <span class="sg-ac-slider-val" id="sg-ac-sval-${s.key}">${esc(formatSliderVal(s, val))}</span>
          </div>
          <input type="range" id="sg-ac-srange-${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${val}" aria-label="${esc(s.label)}">
          <div class="sg-ac-target-bar">
            <div class="sg-ac-target-zone" style="left:${zLeft.toFixed(1)}%;width:${zWidth.toFixed(1)}%"></div>
          </div>
          <div class="sg-ac-target-hint">
            <span>Target Zone: ${esc(tLow)} to ${esc(tHigh)}</span>
            <span id="sg-ac-sstat-${s.key}">${inZone ? 'In Target Zone ✓' : 'Adjusting...'}</span>
          </div>
        </div>
      `;
    }).join('');

    lv.sliders.forEach((s) => {
      const rng = document.getElementById(`sg-ac-srange-${s.key}`);
      const valEl = document.getElementById(`sg-ac-sval-${s.key}`);
      const cardEl = document.getElementById(`sg-ac-scard-${s.key}`);
      const statEl = document.getElementById(`sg-ac-sstat-${s.key}`);
      if (!rng) return;
      rng.addEventListener('input', () => {
        const v = parseFloat(rng.value) || 0;
        simParams[s.key] = v;
        if (valEl) valEl.textContent = formatSliderVal(s, v);
        const inZone = v >= s.target[0] && v <= s.target[1];
        if (cardEl) cardEl.classList.toggle('is-in-zone', inZone);
        if (statEl) statEl.textContent = inZone ? 'In Target Zone ✓' : 'Adjusting...';
        renderAcademyCanvas();
      });
    });
  }

  function setAcademyStep(step) {
    currentStep = step === 'quiz' ? 'quiz' : 'learn';
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    const learnBtn = document.getElementById('sg-ac-step-learn');
    const quizBtn = document.getElementById('sg-ac-step-quiz');
    const learnPane = document.getElementById('sg-ac-learn-pane');
    const quizPane = document.getElementById('sg-ac-quiz-pane');
    const stageBadge = document.getElementById('sg-ac-stage-badge');
    const playBtn = document.getElementById('sg-ac-demo-play');
    const fb = document.getElementById('sg-ac-feedback');
    const nextBtn = document.getElementById('sg-ac-next-btn');

    if (learnBtn) learnBtn.classList.toggle('on', currentStep === 'learn');
    if (quizBtn) quizBtn.classList.toggle('on', currentStep === 'quiz');
    if (learnPane) learnPane.hidden = currentStep !== 'learn';
    if (quizPane) quizPane.hidden = currentStep !== 'quiz';
    if (playBtn) playBtn.hidden = currentStep !== 'learn';
    if (fb) fb.hidden = true;
    if (nextBtn) nextBtn.hidden = !(currentLevelIdx < ACADEMY_LEVELS.length - 1 && progressState.passedLevels.includes(lv.id));

    if (currentStep === 'learn') {
      if (stageBadge) {
        stageBadge.textContent = `Level ${lv.num} · Real-Photo Animated Guide`;
        stageBadge.classList.remove('is-quiz');
      }
      pulseLumiBot(lv.summary, false, false);
      startDemoAnimation();
    } else {
      stopDemoAnimation();
      if (stageBadge) {
        stageBadge.textContent = `Level ${lv.num} · Practical Quiz`;
        stageBadge.classList.add('is-quiz');
      }
      simParams = { ...lv.startParams };
      renderQuizSliders();
      renderAcademyCanvas();
      pulseLumiBot(lv.quizPrompt, false, false);
    }
  }

  function selectAcademyLevel(idx, step = 'learn') {
    currentLevelIdx = Math.max(0, Math.min(ACADEMY_LEVELS.length - 1, idx));
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    preloadSamplePixels(lv.sample);
    document.getElementById('sg-ac-lesson-title').textContent = `Level ${lv.num} of ${ACADEMY_LEVELS.length}: ${lv.title}`;
    document.getElementById('sg-ac-lesson-desc').textContent = lv.summary;
    document.getElementById('sg-ac-demo-caption').textContent = lv.demoText;
    document.getElementById('sg-ac-quiz-prompt').textContent = lv.quizPrompt;
    renderLevelsHeader();
    setAcademyStep(step);
  }

  function checkCurrentQuiz() {
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    const fb = document.getElementById('sg-ac-feedback');
    const nextBtn = document.getElementById('sg-ac-next-btn');
    const passed = lv.sliders.every((s) => {
      const v = Number(simParams[s.key] || 0);
      return v >= s.target[0] && v <= s.target[1];
    });
    fb.hidden = false;
    fb.classList.remove('is-pass', 'is-retry');
    if (passed) {
      fb.classList.add('is-pass');
      fb.textContent = lv.tipSuccess;
      if (!progressState.passedLevels.includes(lv.id)) {
        progressState.passedLevels.push(lv.id);
        bumpDailyStreak(progressState);
        if (allLevelsPassed() && !progressState.completedAt) {
          progressState.completedAt = new Date().toISOString();
          if (typeof window.sgTrack === 'function') {
            window.sgTrack('academy_certificate_earned', { levels: ACADEMY_LEVELS.length });
          }
        } else if (typeof window.sgTrack === 'function') {
          window.sgTrack('academy_level_passed', { levelId: lv.id, levelNum: lv.num });
        }
        saveAcademyProgress(progressState);
      }
      renderLevelsHeader();
      pulseLumiBot(lv.tipSuccess, true, false);
      speakText(lv.tipSuccess);
      if (nextBtn) {
        nextBtn.hidden = currentLevelIdx >= ACADEMY_LEVELS.length - 1;
      }
    } else {
      fb.classList.add('is-retry');
      fb.textContent = lv.tipRetry;
      pulseLumiBot(lv.tipRetry, false, false);
    }
  }

  // ===== Verified Certificate Canvas Renderer =====
  function computeCertificateId(name, completedIso) {
    const seed = `${name}|${completedIso || '2026'}|key-reference-vl37k`;
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'SG-CERT-2026-' + (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
  }

  function renderCertificateCanvas(recipientName) {
    const cv = document.getElementById('sg-cert-canvas');
    if (!cv) return '';
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const cleanName = (recipientName || getUserDisplayName() || 'Photorium Graduate').trim();
    const issueIso = progressState.completedAt || new Date().toISOString();
    const issueDate = new Date(issueIso).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
    const certId = issuedCertificateId || computeCertificateId(cleanName, issueIso);

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#050b18');
    bg.addColorStop(0.5, '#0b1630');
    bg.addColorStop(1, '#060d1f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.5, H * 0.35, 30, W * 0.5, H * 0.35, 580);
    glow.addColorStop(0, 'rgba(0, 229, 255, 0.12)');
    glow.addColorStop(1, 'rgba(0, 229, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, W - 84, H - 84);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(58, 58, W - 116, H - 116);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#00e5ff';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('PHOTORIUM · ACADEMY CERTIFICATE', W / 2, 145);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('AI LEARNING ACADEMY CREDENTIAL', W / 2, 182);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 58px system-ui, -apple-system, sans-serif';
    ctx.fillText('Verified Certificate of Completion', W / 2, 278);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('This certifies that', W / 2, 355);

    ctx.fillStyle = '#34d399';
    ctx.font = '800 62px Georgia, serif';
    ctx.fillText(cleanName, W / 2, 448);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W * 0.24, 476);
    ctx.lineTo(W * 0.76, 476);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 25px system-ui, -apple-system, sans-serif';
    ctx.fillText(`has successfully completed all ${ACADEMY_LEVELS.length} progressive editing levels (4 Units) and quizzes in`, W / 2, 540);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText('Non-Destructive Photo Editing, Exposure, Color Harmony, Clarity & Darkroom Finishing', W / 2, 588);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 17px system-ui, -apple-system, sans-serif';
    ctx.fillText('ISSUED DATE', 120, 760);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(issueDate, 120, 796);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 17px system-ui, -apple-system, sans-serif';
    ctx.fillText('VERIFICATION ID', 120, 860);
    ctx.fillStyle = '#00e5ff';
    ctx.font = '700 22px ui-monospace, Menlo, monospace';
    ctx.fillText(certId, 120, 894);

    ctx.save();
    ctx.translate(W / 2, 810);
    ctx.beginPath();
    ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#34d399';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#00e5ff';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#34d399';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('VERIFIED', 0, -4);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`${ACADEMY_LEVELS.length} / ${ACADEMY_LEVELS.length} PASSED`, 0, 22);
    ctx.restore();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 17px system-ui, -apple-system, sans-serif';
    ctx.fillText('CERTIFIED INSTRUCTOR', W - 120, 760);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('LumiBot AI Academy', W - 120, 796);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('Photorium Photography Studio', W - 120, 830);

    return certId;
  }

  function setCertPaywallFeedback(text, kind = 'info') {
    const msgEl = document.getElementById('sg-cert-pw-msg');
    if (!msgEl) return;
    msgEl.classList.remove('is-error', 'is-success', 'is-info');
    if (!text) {
      msgEl.textContent = '';
      return;
    }
    msgEl.classList.add(kind === 'error' ? 'is-error' : kind === 'success' ? 'is-success' : 'is-info');
    msgEl.textContent = text;
  }

  async function openCertificatePaywallModal() {
    certPendingOrder = null;
    const pendBox = document.getElementById('sg-cert-pw-pending');
    const plansEl = document.getElementById('sg-cert-pw-plans');
    if (pendBox) pendBox.hidden = true;
    setCertPaywallFeedback('Loading paid subscription plans...', 'info');
    certPaywallModal.hidden = false;

    try {
      const pr = await fetch('/api/billing/plans').then((r) => r.json()).catch(() => ({ plans: [] }));
      const plans = Array.isArray(pr.plans) ? pr.plans : [];
      if (plansEl) {
        plansEl.innerHTML = plans
          .map((pl) => {
            const dollars = (Number(pl.amountCents || 0) / 100).toFixed(0);
            const unit = pl.interval === 'month' ? '/month' : '/year';
            const isFeatured = pl.id === 'pro_annual';
            const feats = (pl.features || []).map((f) => `<li>${esc(f)}</li>`).join('');
            return `
              <div class="sg-plan-card ${isFeatured ? 'sg-plan-featured' : ''}">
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
                <div>
                  <button type="button" data-cert-buy="${esc(pl.id)}" class="${isFeatured ? 'sg-pw-primary' : ''}" style="width:100%">
                    Subscribe &amp; Unlock — $${dollars}${pl.interval === 'month' ? '/mo' : '/yr'}
                  </button>
                </div>
              </div>
            `;
          })
          .join('');
        plansEl.querySelectorAll('[data-cert-buy]').forEach((btn) => {
          btn.onclick = () => startCertificateCheckout(btn.dataset.certBuy);
        });
      }
      setCertPaywallFeedback('');
    } catch (_) {
      setCertPaywallFeedback('Could not load plans right now. Use "Manage Account & Billing" below.', 'error');
    }
  }

  async function startCertificateCheckout(planId) {
    setCertPaywallFeedback('Opening Whop secure checkout in a new tab...', 'success');
    if (window.sgWhopService && typeof window.sgWhopService.openWhopCheckout === 'function') {
      window.sgWhopService.openWhopCheckout(planId);
    } else {
      window.open('https://whop.com/photorium-2/photorium-subscription/', '_blank', 'noopener,noreferrer');
    }
  }

  async function finalizeCertificateUnlock() {
    if (typeof window.sgRefreshEntitlement === 'function') {
      await window.sgRefreshEntitlement();
    }
    if (typeof window.sgRefreshBilling === 'function') {
      await window.sgRefreshBilling();
    }
    certPaywallModal.hidden = true;
    renderLevelsHeader();
    await openCertificateModal();
  }

  document.getElementById('sg-cert-pw-confirm')?.addEventListener('click', async () => {
    if (!certPendingOrder) return;
    setCertPaywallFeedback('Confirming payment & unlocking your Verified Certificate...', 'info');
    try {
      const r = await fetch('/api/billing/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: certPendingOrder.orderId }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setCertPaywallFeedback(j.error || 'Payment confirmation failed.', 'error');
        return;
      }
      try {
        if (j.verificationMac && window.sgFirebase?.recordOrderPaidAndUnlock) {
          await window.sgFirebase.recordOrderPaidAndUnlock({
            orderId: j.orderId,
            planId: j.planId || certPendingOrder.plan,
            mode: j.mode || 'sandbox',
            verificationMac: j.verificationMac,
          });
        }
      } catch (_) {}
      cachedAcademyEntitlement = { ...(cachedAcademyEntitlement || {}), status: 'pro', entitled: true, certificateUnlocked: true };
      await finalizeCertificateUnlock();
    } catch (_) {
      setCertPaywallFeedback('Could not confirm payment. Try again.', 'error');
    }
  });

  document.getElementById('sg-cert-pw-verify')?.addEventListener('click', async () => {
    if (!certPendingOrder) return;
    setCertPaywallFeedback('Verifying Whop membership status...', 'info');
    try {
      const r = await fetch('/api/billing/verify-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: certPendingOrder.orderId }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.paid) {
        try {
          if (j.verificationMac && window.sgFirebase?.recordOrderPaidAndUnlock) {
            await window.sgFirebase.recordOrderPaidAndUnlock({
              orderId: j.orderId,
              planId: j.planId,
              mode: j.mode,
              externalId: j.externalId,
              verificationMac: j.verificationMac,
            });
          }
        } catch (_) {}
        cachedAcademyEntitlement = { ...(cachedAcademyEntitlement || {}), status: 'pro', entitled: true, certificateUnlocked: true };
        await finalizeCertificateUnlock();
      } else {
        setCertPaywallFeedback('Membership not activated yet. Complete checkout on Whop and activate your Membership ID.', 'info');
      }
    } catch (_) {
      setCertPaywallFeedback('Could not verify membership status.', 'error');
    }
  });

  document.getElementById('sg-cert-pw-close')?.addEventListener('click', () => {
    certPaywallModal.hidden = true;
  });
  document.getElementById('sg-cert-pw-open-acct')?.addEventListener('click', () => {
    certPaywallModal.hidden = true;
    if (typeof window.sgOpenBillingDialog === 'function') {
      window.sgOpenBillingDialog('sg-pane-bill');
    }
  });

  async function openCertificateModal() {
    if (!allLevelsPassed()) return;
    const initial = progressState.recipientName || getUserDisplayName();
    try {
      const eligRes = await fetch('/api/academy/certificate-eligibility');
      const eligJson = await eligRes.json().catch(() => ({}));
      if (eligJson && eligJson.entitlement) {
        cachedAcademyEntitlement = {
          ...eligJson.entitlement,
          certificateUnlocked: Boolean(eligJson.certificateUnlocked),
        };
        renderLevelsHeader();
      }
      if (!eligRes.ok || !eligJson.certificateUnlocked) {
        await openCertificatePaywallModal();
        return;
      }
      const issueRes = await fetch('/api/academy/certificate-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientName: initial,
          passedLevels: progressState.passedLevels,
          completedAt: progressState.completedAt || new Date().toISOString(),
        }),
      });
      const issueJson = await issueRes.json().catch(() => ({}));
      if (issueRes.status === 402 || !issueRes.ok) {
        await openCertificatePaywallModal();
        return;
      }
      issuedCertificateId = issueJson.certificateId || '';
    } catch (_) {
      if (!hasPaidCertificateAccess()) {
        await openCertificatePaywallModal();
        return;
      }
    }

    const nameIn = document.getElementById('sg-cert-name-in');
    if (nameIn) nameIn.value = initial;
    const certId = renderCertificateCanvas(initial);
    const msg = document.getElementById('sg-cert-msg');
    if (msg) msg.textContent = `Verification ID ${certId} is ready for download or printing.`;
    certModal.hidden = false;
  }

  // ===== Practice This Sample in Darkroom =====
  async function openSampleInDarkroom() {
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    const url = SAMPLE_URLS[lv.sample] || SAMPLE_URLS.landscape;
    const btn = document.getElementById('sg-ac-open-darkroom');
    if (btn) { btn.disabled = true; btn.textContent = 'Opening Sample...'; }
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('Sample fetch failed');
      const blob = await resp.blob();
      const fd = new FormData();
      fd.append('file', new File([blob], `${lv.id}_${lv.sample}.jpg`, { type: 'image/jpeg' }));
      const imp = await fetch('/import', {
        method: 'POST',
        body: fd,
        headers: { 'X-Requested-With': 'Photorium' },
      });
      const json = await imp.json();
      const firstId = json && json.ids && json.ids[0];
      if (typeof window.refresh === 'function') await window.refresh();
      if (firstId && typeof window.openPhoto === 'function') {
        await window.openPhoto(firstId);
      }
      if (typeof window.setMod === 'function') {
        window.setMod('dev');
      }
      if (typeof V === 'object' && V) {
        Object.keys(simParams).forEach((k) => {
          if (Object.prototype.hasOwnProperty.call(V, k)) {
            V[k] = simParams[k];
            if (typeof EL === 'object' && EL && EL[k]) EL[k].value = String(simParams[k]);
          }
        });
        if (typeof sync === 'function') sync();
        if (typeof draw === 'function') draw();
        if (typeof push === 'function') push();
      }
      syncBeginnerPanelValues();
    } catch (_) {
      if (typeof window.setMod === 'function') window.setMod('dev');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Practice This Sample in Darkroom'; }
    }
  }

  // ===== Academy Event Bindings =====
  academyTab.onclick = () => {
    stopSpeech();
    alert('Learning Academy is coming soon in the next update! Stay tuned for interactive units and verified certificates.');
  };
  document.getElementById('sg-ac-back-editor').onclick = () => {
    stopSpeech();
    if (typeof window.setMod === 'function') window.setMod(typeof loaded !== 'undefined' && loaded ? 'dev' : 'lib');
  };
  document.getElementById('sg-ac-step-learn').onclick = () => setAcademyStep('learn');
  document.getElementById('sg-ac-step-quiz').onclick = () => setAcademyStep('quiz');
  document.getElementById('sg-ac-start-quiz').onclick = () => setAcademyStep('quiz');
  document.getElementById('sg-ac-demo-play').onclick = () => startDemoAnimation();
  document.getElementById('sg-ac-check-btn').onclick = () => checkCurrentQuiz();
  document.getElementById('sg-ac-open-darkroom').onclick = openSampleInDarkroom;
  document.getElementById('sg-ac-reset-btn').onclick = () => {
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    simParams = { ...lv.startParams };
    renderQuizSliders();
    renderAcademyCanvas();
    const fb = document.getElementById('sg-ac-feedback');
    if (fb) fb.hidden = true;
  };
  document.getElementById('sg-ac-next-btn').onclick = () => {
    if (currentLevelIdx < ACADEMY_LEVELS.length - 1) {
      selectAcademyLevel(currentLevelIdx + 1, 'learn');
    }
  };
  document.getElementById('sg-ac-sync-photo').onclick = () => {
    if (typeof V !== 'object' || !V || typeof loaded === 'undefined' || !loaded) return;
    const lv = ACADEMY_LEVELS[currentLevelIdx];
    lv.sliders.forEach((s) => {
      V[s.key] = simParams[s.key];
      if (typeof EL === 'object' && EL && EL[s.key]) EL[s.key].value = String(simParams[s.key]);
    });
    if (typeof sync === 'function') sync();
    if (typeof draw === 'function') draw();
    if (typeof push === 'function') push();
    syncBeginnerPanelValues();
    pulseLumiBot('Applied your Academy slider values to your open photo!', true, false);
  };

  document.getElementById('sg-ac-cert-btn').onclick = openCertificateModal;
  document.getElementById('sg-ac-claim-cert').onclick = openCertificateModal;
  document.getElementById('sg-cert-close').onclick = () => { certModal.hidden = true; };
  document.getElementById('sg-cert-name-in').addEventListener('input', (ev) => {
    progressState.recipientName = ev.target.value;
    saveAcademyProgress(progressState);
    const certId = renderCertificateCanvas(ev.target.value);
    const msg = document.getElementById('sg-cert-msg');
    if (msg) msg.textContent = `Updated certificate for "${ev.target.value.trim() || 'Graduate'}" (${certId}).`;
  });
  document.getElementById('sg-cert-dl').onclick = () => {
    const cv = document.getElementById('sg-cert-canvas');
    if (!cv) return;
    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = 'Photorium-Verified-Certificate.png';
    a.click();
  };
  document.getElementById('sg-cert-copy').onclick = async () => {
    const name = (document.getElementById('sg-cert-name-in')?.value || getUserDisplayName()).trim();
    const certId = issuedCertificateId || computeCertificateId(name, progressState.completedAt);
    const txt = `Photorium AI Learning Academy Certificate — Recipient: ${name} — ID: ${certId}`;
    try {
      await navigator.clipboard.writeText(txt);
      document.getElementById('sg-cert-msg').textContent = `Copied verification text: ${certId}`;
    } catch (_) {
      document.getElementById('sg-cert-msg').textContent = txt;
    }
  };
  document.getElementById('sg-cert-print').onclick = () => {
    const cv = document.getElementById('sg-cert-canvas');
    if (!cv) return;
    const imgUrl = cv.toDataURL('image/png');
    const ifr = document.createElement('iframe');
    ifr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(ifr);
    const doc = ifr.contentDocument || ifr.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(`<html><body style="margin:0;background:#fff;display:flex;justify-content:center;align-items:center"><img src="${imgUrl}" style="max-width:100%;height:auto"></body></html>`);
      doc.close();
      setTimeout(() => {
        try { ifr.contentWindow?.print(); } catch (_) {}
        setTimeout(() => ifr.remove(), 2000);
      }, 250);
    }
  };

  function enterAcademyView() {
    Object.keys(SAMPLE_URLS).forEach(preloadSamplePixels);
    progressState = loadAcademyProgress();
    const syncBtn = document.getElementById('sg-ac-sync-photo');
    if (syncBtn) syncBtn.hidden = !(typeof loaded !== 'undefined' && loaded);
    selectAcademyLevel(currentLevelIdx, currentStep);
    fetch('/api/academy/certificate-eligibility')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && j.entitlement) {
          cachedAcademyEntitlement = {
            ...j.entitlement,
            certificateUnlocked: Boolean(j.certificateUnlocked),
          };
          if (!academyView.hidden) renderLevelsHeader();
        }
      })
      .catch(() => {});
  }

  // ===== Wrap window.setMod Cleanly to Support 'academy' Mode =====
  if (typeof window.setMod === 'function') {
    const _prevSetMod = window.setMod;
    window.setMod = function (m) {
      if (m === 'academy') {
        try {
          if (typeof mod !== 'undefined' && ['map', 'book', 'slide', 'print', 'web'].includes(mod)) {
            _prevSetMod.call(this, 'lib');
          }
        } catch (_) {}
        try { mod = 'academy'; } catch (_) {}
        document.body.dataset.m = 'academy';
        document.getElementById('tL')?.classList.remove('on');
        document.getElementById('tD')?.classList.remove('on');
        document.querySelectorAll('[id^="lrc-tab-"]').forEach((b) => b.classList.remove('on'));
        academyTab.classList.add('on');
        const lrcWs = document.getElementById('lrc-workspace');
        if (lrcWs) lrcWs.hidden = true;
        academyView.hidden = false;
        refreshRoboVisibility();
        enterAcademyView();
        return;
      }
      stopDemoAnimation();
      stopSpeech();
      academyView.hidden = true;
      academyTab.classList.remove('on');
      const res = _prevSetMod.apply(this, arguments);
      refreshRoboVisibility();
      if (m === 'dev') setTimeout(syncBeginnerPanelValues, 20);
      return res;
    };
  }

  // Wrap window.sync cleanly so Beginner Quick Edit stays synchronized whenever V updates
  if (typeof window.sync === 'function') {
    const _prevSync = window.sync;
    window.sync = function () {
      const r = _prevSync.apply(this, arguments);
      syncBeginnerPanelValues();
      return r;
    };
  }

  // ===== Initialization & First-Run Onboarding Trigger =====
  function handleStudioUnlocked(detail) {
    if (detail && detail.entitlement) {
      cachedAcademyEntitlement = detail.entitlement;
    }
    progressState = loadAcademyProgress();
    const prof = loadOnboardingProfile();
    if (!prof) {
      setUiMode('pro', false);
      welcomeModal.hidden = false;
    } else {
      setUiMode(prof.mode, false);
      welcomeModal.hidden = true;
    }
    if (!academyView.hidden) renderLevelsHeader();
  }

  window.addEventListener('sg:studio-unlocked', (ev) => handleStudioUnlocked(ev && ev.detail));
  window.addEventListener('sg:entitlement-updated', (ev) => {
    if (ev && ev.detail && ev.detail.entitlement) {
      cachedAcademyEntitlement = ev.detail.entitlement;
    }
    const pw = document.getElementById('sg-paywall');
    if (pw && pw.hidden) {
      progressState = loadAcademyProgress();
      const prof = loadOnboardingProfile();
      if (!prof && welcomeModal.hidden) {
        handleStudioUnlocked(ev && ev.detail);
      } else if (prof) {
        setUiMode(prof.mode, false);
      }
      if (!academyView.hidden) renderLevelsHeader();
    }
  });

  window.sgOnboardingAcademy = {
    isFirstRun: () => !loadOnboardingProfile(),
    reopenWelcome: () => { welcomeModal.hidden = false; },
    setUiMode: (m) => setUiMode(m, true),
    getUiMode: () => activeUiMode,
    syncBeginnerPanelValues,
    openAcademy: () => { if (typeof window.setMod === 'function') window.setMod('academy'); },
    getProgress: () => ({ ...progressState }),
    getLevelsCount: () => ACADEMY_LEVELS.length,
    openCertificate: openCertificateModal,
  };
})();
