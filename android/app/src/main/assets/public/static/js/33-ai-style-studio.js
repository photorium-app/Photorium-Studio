/* ===== Photorium AI Style Studio: Famous Editors, "Add Your..." Creator Learner, Scene-Aware My Style & Style DNA ===== */
(() => {
  'use strict';

  const CUSTOM_CREATORS_KEY = 'sg.customCreators.v1';
  const SCENE_STYLES_KEY = 'sg.sceneStyles.v1';
  const COMMUNITY_IMPORTED_KEY = 'sg.communityStyles.v1';

  const SLIDER_BOUNDS = {
    ex: [-2.5, 2.5],
    co: [-0.85, 0.85],
    hi: [-0.85, 0.85],
    sh: [-0.85, 0.85],
    wh: [-0.8, 0.8],
    bl: [-0.8, 0.8],
    te: [-0.85, 0.85],
    ti: [-0.75, 0.75],
    vi: [-0.85, 0.85],
    sa: [-1.0, 0.85],
    cy: [-0.75, 0.75],
    tx: [-0.65, 0.65],
    dh: [-0.65, 0.65],
    vg: [-0.85, 0.4],
    sp: [0, 0.85],
    dl: [0, 0.85],
    dc: [0, 0.85],
    h0: [-1, 1], h1: [-1, 1], h2: [-1, 1], h3: [-1, 1], h4: [-1, 1], h5: [-1, 1], h6: [-1, 1], h7: [-1, 1],
    s0: [-1, 1], s1: [-1, 1], s2: [-1, 1], s3: [-1, 1], s4: [-1, 1], s5: [-1, 1], s6: [-1, 1], s7: [-1, 1],
    l0: [-1, 1], l1: [-1, 1], l2: [-1, 1], l3: [-1, 1], l4: [-1, 1], l5: [-1, 1], l6: [-1, 1], l7: [-1, 1],
  };

  const HSL_KEYS = [
    'h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7',
    's0', 's1', 's2', 's3', 's4', 's5', 's6', 's7',
    'l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7',
  ];

  const STYLE_LRC_DEFAULTS = {
    profile: 'standard',
    cg_sh_h: 0, cg_sh_s: 0, cg_sh_l: 0,
    cg_md_h: 0, cg_md_s: 0, cg_md_l: 0,
    cg_hi_h: 0, cg_hi_s: 0, cg_hi_l: 0,
    cg_gl_h: 0, cg_gl_s: 0, cg_gl_l: 0,
    cg_bal: 0, cg_blnd: 50,
    cal_st: 0, cal_rh: 0, cal_rs: 0, cal_gh: 0, cal_gs: 0, cal_bh: 0, cal_bs: 0,
    pro_bloom: 0, pro_warmth: 0,
    p_sh: 0, p_dk: 0, p_lt: 0, p_hi: 0,
    grain_amt: 0, halation: 0, pro_mist: 0,
    bw_on: 0, bw_r: 0, bw_o: 0, bw_y: 0, bw_g: 0, bw_a: 0, bw_b: 0, bw_p: 0, bw_m: 0,
  };

  const SCENE_META = {
    portrait: { label: 'Portrait', hint: 'Skin-aware warmth, gentle midtone roll-off & flattering texture' },
    landscape: { label: 'Landscape', hint: 'Balanced sky highlight protection, micro-contrast & natural vibrancy' },
    night: { label: 'Night / Low-Light', hint: 'Shadow preservation, clean chroma noise control & moody glow' },
    architecture: { label: 'Architecture & Street', hint: 'Crisp structural clarity, straight contrast & clean highlights' },
    general: { label: 'General', hint: 'Balanced all-purpose personal tonal and color preferences' },
  };

  const FAMOUS_EDITORS = [
    {
      id: 'famous-roger-deakins',
      name: 'Roger Deakins',
      category: 'Cinema',
      genreTag: 'Cinema',
      sourceLabel: 'Famous Cinematographer',
      rationale: 'Controlled shadow density with clean tungsten highlights and subtle cyan-slate shadow depth.',
      palette: ['#0f1722', '#264152', '#5b6d72', '#c88e54', '#f6e1c1'],
      sliders: { co: 0.18, hi: -0.22, sh: -0.06, wh: 0.08, bl: -0.1, te: 0.14, ti: -0.02, vi: 0.14, sa: -0.06, cy: 0.1, tx: 0.06, dh: 0.08, vg: -0.2, s3: -0.15 },
      pts: [[0, 0.015], [0.25, 0.21], [0.5, 0.5], [0.75, 0.78], [1, 0.985]],
      lrc: { grain_amt: 14, halation: 12, pro_mist: 10, cg_sh_h: 204, cg_sh_s: 22, cg_hi_h: 38, cg_hi_s: 22 },
    },
    {
      id: 'famous-peter-lindbergh',
      name: 'Peter Lindbergh',
      category: 'Monochrome',
      genreTag: 'Portrait',
      sourceLabel: 'Famous Editorial Photographer',
      rationale: 'Unfiltered silver-gelatin monochrome with rich 8-channel skin luminance and crisp silver highlights.',
      palette: ['#0b0b0c', '#2e2f33', '#6b6d73', '#b3b6bd', '#f4f4f6'],
      sliders: { co: 0.28, hi: -0.12, sh: 0.16, wh: 0.14, bl: -0.12, te: 0, ti: 0, vi: 0, sa: 0, cy: 0.2, tx: 0.16, dh: 0.08, vg: -0.22 },
      pts: [[0, 0.01], [0.25, 0.21], [0.5, 0.52], [0.75, 0.79], [1, 0.99]],
      lrc: { bw_on: 1, bw_r: 20, bw_o: 26, bw_y: 12, bw_g: -6, bw_a: -10, bw_b: -20, grain_amt: 28, pro_mist: 6 },
    },
    {
      id: 'famous-sean-tucker',
      name: 'Sean Tucker',
      category: 'Portrait',
      genreTag: 'Portrait',
      sourceLabel: 'Famous Portrait Photographer',
      rationale: 'Chiaroscuro shadow fall-off around the subject with warm natural skin luminance and soft matte blacks.',
      palette: ['#121012', '#352925', '#7c5c4a', '#cfa487', '#f5e6d7'],
      sliders: { co: 0.14, hi: -0.18, sh: 0.08, wh: 0.06, bl: 0.06, te: 0.1, ti: 0.04, vi: 0.08, sa: -0.08, cy: 0.06, tx: 0.08, dh: 0.06, vg: -0.28, h1: -0.04, s1: 0.06, l1: 0.08 },
      pts: [[0, 0.03], [0.25, 0.23], [0.5, 0.51], [0.75, 0.76], [1, 0.97]],
      lrc: { profile: 'portrait', grain_amt: 12, halation: 8, pro_mist: 12, cg_sh_h: 212, cg_sh_s: 12, cg_hi_h: 36, cg_hi_s: 14 },
    },
    {
      id: 'famous-wes-anderson',
      name: 'Wes Anderson',
      category: 'Cinema',
      genreTag: 'Cinema',
      sourceLabel: 'Famous Film Director',
      rationale: 'Symmetrical pastel warmth, lifted shadows, turquoise-tinted greens, and luminous Kodachrome midtones.',
      palette: ['#3d5a6c', '#e6a87c', '#f2d388', '#8eb8a8', '#faf0dc'],
      sliders: { co: -0.1, hi: -0.2, sh: 0.28, wh: 0.08, bl: 0.12, te: 0.18, ti: 0.08, vi: 0.22, sa: 0.06, cy: -0.04, tx: 0.04, dh: -0.06, vg: -0.06, h3: 0.28, s3: -0.14, h4: -0.12 },
      pts: [[0, 0.035], [0.25, 0.27], [0.5, 0.53], [0.75, 0.76], [1, 0.96]],
      lrc: { grain_amt: 16, halation: 14, pro_mist: 14, cg_sh_h: 176, cg_sh_s: 14, cg_hi_h: 44, cg_hi_s: 20 },
    },
    {
      id: 'famous-brandon-woelfel',
      name: 'Brandon Woelfel',
      category: 'Street & Night',
      genreTag: 'Street & Night',
      sourceLabel: 'Famous Night Portraitist',
      rationale: 'Cool cyan-violet shadows paired with glowing pastel highlights and dreamy halation bloom.',
      palette: ['#131936', '#2c547d', '#58b4d1', '#f3a6c8', '#fde4cf'],
      sliders: { co: -0.06, hi: -0.24, sh: 0.22, wh: 0.1, bl: 0.14, te: -0.18, ti: 0.12, vi: 0.24, sa: 0.08, cy: -0.08, tx: 0.02, dh: -0.08, vg: -0.16, h5: -0.18, s6: 0.14 },
      pts: [[0, 0.04], [0.25, 0.27], [0.5, 0.52], [0.75, 0.77], [1, 0.965]],
      lrc: { grain_amt: 10, halation: 24, pro_mist: 24, pro_bloom: 14, cg_sh_h: 202, cg_sh_s: 28, cg_hi_h: 328, cg_hi_s: 20 },
    },
    {
      id: 'famous-fan-ho',
      name: 'Fan Ho',
      category: 'Monochrome',
      genreTag: 'Street & Night',
      sourceLabel: 'Famous Street Master',
      rationale: 'Sculpted geometric shafts of light, deep velvety blacks, and atmospheric backlit mist glow.',
      palette: ['#070708', '#222226', '#5c5c63', '#a6a6ad', '#ededf0'],
      sliders: { co: 0.34, hi: -0.08, sh: -0.14, wh: 0.16, bl: -0.22, te: 0.04, ti: 0, vi: 0, sa: 0, cy: 0.16, tx: 0.08, dh: -0.1, vg: -0.3 },
      pts: [[0, 0], [0.25, 0.18], [0.5, 0.5], [0.75, 0.8], [1, 1]],
      lrc: { bw_on: 1, bw_r: 18, bw_o: 20, bw_y: 10, bw_a: -16, bw_b: -34, grain_amt: 22, halation: 8, pro_mist: 22, pro_bloom: 14 },
    },
    {
      id: 'famous-ernst-haas',
      name: 'Ernst Haas',
      category: 'Street & Night',
      genreTag: 'Street & Night',
      sourceLabel: 'Famous Color Pioneer',
      rationale: 'Bold Kodachrome pigment richness, punchy darkroom contrast, and authentic 35mm dye grain.',
      palette: ['#1a1314', '#8f2d26', '#d67a29', '#2b5f75', '#f2d399'],
      sliders: { co: 0.22, hi: -0.16, sh: 0.04, wh: 0.12, bl: -0.12, te: 0.08, ti: 0.02, vi: 0.28, sa: 0.12, cy: 0.14, tx: 0.12, dh: 0.12, vg: -0.18, s0: 0.14, s1: 0.1, s5: 0.12, l5: -0.12 },
      pts: [[0, 0.005], [0.25, 0.21], [0.5, 0.51], [0.75, 0.78], [1, 0.99]],
      lrc: { grain_amt: 24, halation: 14, pro_mist: 4, cg_sh_h: 220, cg_sh_s: 14, cg_hi_h: 34, cg_hi_s: 16 },
    },
    {
      id: 'famous-portra-400',
      name: 'Kodak Portra 400 Emulation',
      category: 'Portrait',
      genreTag: 'Portrait',
      sourceLabel: 'Renowned Analog Profile',
      rationale: 'True-to-life luminous skin rendition, soft highlight protection, muted greens, and gentle olive-gold warmth.',
      palette: ['#24201c', '#635344', '#a88f75', '#d9bea2', '#f7ede2'],
      sliders: { co: -0.04, hi: -0.24, sh: 0.2, wh: 0.06, bl: 0.08, te: 0.12, ti: 0.04, vi: 0.12, sa: -0.04, cy: -0.06, tx: 0.04, dh: -0.02, vg: -0.08, h1: -0.05, l1: 0.1, h3: -0.12, s3: -0.14 },
      pts: [[0, 0.02], [0.25, 0.26], [0.5, 0.52], [0.75, 0.76], [1, 0.97]],
      lrc: { profile: 'portrait', grain_amt: 16, halation: 12, pro_mist: 10, pro_warmth: 12, cg_sh_h: 170, cg_sh_s: 8, cg_hi_h: 42, cg_hi_s: 14 },
    },
    {
      id: 'famous-ansel-adams',
      name: 'Ansel Adams Zone System',
      category: 'Landscape',
      genreTag: 'Landscape',
      sourceLabel: 'Famous Landscape Master',
      rationale: 'Red #25 darkroom filtration for dramatic obsidian skies, radiant clouds/granite, and crisp 10-zone micro-detail.',
      palette: ['#08090a', '#2c3035', '#68707a', '#b6bdc4', '#f9fafb'],
      sliders: { co: 0.28, hi: -0.24, sh: 0.24, wh: 0.18, bl: -0.16, te: 0, ti: 0, vi: 0, sa: 0, cy: 0.28, tx: 0.2, dh: 0.22, vg: -0.14 },
      pts: [[0, 0], [0.25, 0.22], [0.5, 0.5], [0.75, 0.8], [1, 1]],
      lrc: { bw_on: 1, bw_r: 40, bw_o: 28, bw_y: 18, bw_g: 6, bw_a: -44, bw_b: -76, bw_p: -28, grain_amt: 12 },
    },
    {
      id: 'famous-sebastiao-salgado',
      name: 'Sebastião Salgado',
      category: 'Monochrome',
      genreTag: 'Landscape',
      sourceLabel: 'Famous Documentary Master',
      rationale: 'Tri-X silver epic contrast with deep carved midtones, darkened skies, and luminous metallic highlights.',
      palette: ['#050506', '#212326', '#565960', '#9da1a8', '#f1f3f5'],
      sliders: { co: 0.34, hi: -0.16, sh: 0.14, wh: 0.16, bl: -0.2, te: 0, ti: 0, vi: 0, sa: 0, cy: 0.32, tx: 0.24, dh: 0.18, vg: -0.22 },
      pts: [[0, 0], [0.25, 0.19], [0.5, 0.51], [0.75, 0.81], [1, 1]],
      lrc: { bw_on: 1, bw_r: 26, bw_o: 18, bw_y: 10, bw_a: -26, bw_b: -48, grain_amt: 30 },
    },
    {
      id: 'famous-cartier-bresson',
      name: 'Henri Cartier-Bresson',
      category: 'Monochrome',
      genreTag: 'Street & Night',
      sourceLabel: 'Famous Leica Pioneer',
      rationale: 'Balanced 35mm Tri-X photojournalism with honest midtone gradation, uncrushed shadow detail, and classic grain.',
      palette: ['#0d0d0e', '#313235', '#6e7075', '#b5b7bc', '#f2f2f2'],
      sliders: { co: 0.22, hi: -0.08, sh: 0.12, wh: 0.1, bl: -0.08, te: 0, ti: 0, vi: 0, sa: 0, cy: 0.12, tx: 0.1, dh: 0.04, vg: -0.14 },
      pts: [[0, 0.015], [0.25, 0.23], [0.5, 0.5], [0.75, 0.77], [1, 0.985]],
      lrc: { bw_on: 1, bw_r: 14, bw_o: 12, bw_y: 8, bw_g: -4, bw_b: -18, grain_amt: 26 },
    },
    {
      id: 'famous-steve-mccurry',
      name: 'Steve McCurry',
      category: 'Portrait',
      genreTag: 'Portrait',
      sourceLabel: 'Famous Editorial Documentary',
      rationale: 'Vibrant National Geographic Kodachrome depth with rich reds/golds, deep azure skies, and natural shadow clarity.',
      palette: ['#181c26', '#7a251d', '#c77a33', '#2d638a', '#f2d9b3'],
      sliders: { co: 0.18, hi: -0.18, sh: 0.16, wh: 0.08, bl: -0.08, te: 0.08, ti: 0.02, vi: 0.22, sa: 0.08, cy: 0.16, tx: 0.1, dh: 0.1, vg: -0.14, s0: 0.15, s2: 0.12, l5: -0.14 },
      pts: [[0, 0.01], [0.25, 0.23], [0.5, 0.51], [0.75, 0.78], [1, 0.99]],
      lrc: { grain_amt: 14, halation: 6, cg_sh_h: 215, cg_sh_s: 12, cg_hi_h: 38, cg_hi_s: 14 },
    },
    {
      id: 'famous-saul-leiter',
      name: 'Saul Leiter',
      category: 'Street & Night',
      genreTag: 'Street & Night',
      sourceLabel: 'Famous Color Street Painter',
      rationale: 'Muted rainy-window palette where reds and ochres glow softly against deep ink shadows and atmospheric mist.',
      palette: ['#0f1214', '#402624', '#8f3026', '#c9a66b', '#dfd8cc'],
      sliders: { co: 0.14, hi: -0.22, sh: 0.06, wh: 0.02, bl: -0.14, te: 0.08, ti: -0.02, vi: 0.14, sa: -0.14, cy: 0.04, dh: -0.08, vg: -0.26, s0: 0.22, s2: 0.14, s3: -0.18 },
      pts: [[0, 0.015], [0.25, 0.22], [0.5, 0.5], [0.75, 0.76], [1, 0.96]],
      lrc: { grain_amt: 22, halation: 16, pro_mist: 20, cg_sh_h: 206, cg_sh_s: 18, cg_hi_h: 44, cg_hi_s: 20 },
    },
    {
      id: 'famous-greig-fraser',
      name: 'Denis Villeneuve & Greig Fraser',
      category: 'Cinema',
      genreTag: 'Cinema',
      sourceLabel: 'Famous Sci-Fi Cinematography',
      rationale: 'Atmospheric desert ochre & slate-teal cinema grade with rolled highlights, subdued saturation, and soft pro-mist depth.',
      palette: ['#11161c', '#3c4a52', '#9c7852', '#d4a66a', '#f2dec2'],
      sliders: { co: 0.22, hi: -0.26, sh: 0.08, wh: 0.04, bl: -0.06, te: 0.2, ti: 0.02, vi: 0.1, sa: -0.18, cy: 0.16, tx: 0.08, dh: -0.06, vg: -0.24, s3: -0.22, s4: -0.15 },
      pts: [[0, 0.02], [0.25, 0.22], [0.5, 0.5], [0.75, 0.76], [1, 0.965]],
      lrc: { grain_amt: 16, halation: 10, pro_mist: 14, pro_warmth: 16, cal_bh: -0.14, cal_rh: 0.1, cg_sh_h: 208, cg_sh_s: 16, cg_md_h: 36, cg_md_s: 14, cg_hi_h: 38, cg_hi_s: 28 },
    },
    {
      id: 'famous-peter-mckinnon',
      name: 'Peter McKinnon',
      category: 'Landscape',
      genreTag: 'Landscape',
      sourceLabel: 'Famous Creator Colorist',
      rationale: 'Crisp moody lifestyle look with slightly faded deep blacks, desaturated teal-pine greens, and warm amber highlights.',
      palette: ['#141b1f', '#24474e', '#4d6658', '#c9884c', '#f2d9b8'],
      sliders: { co: 0.22, hi: -0.2, sh: -0.08, wh: 0.08, bl: 0.04, te: 0.12, ti: 0.02, vi: 0.12, sa: -0.1, cy: 0.18, tx: 0.12, dh: 0.1, vg: -0.22, h3: -0.2, s3: -0.28, h5: -0.15, s5: -0.12 },
      pts: [[0, 0.035], [0.25, 0.22], [0.5, 0.5], [0.75, 0.78], [1, 0.96]],
      lrc: { grain_amt: 10, halation: 6, cg_sh_h: 198, cg_sh_s: 24, cg_hi_h: 36, cg_hi_s: 20 },
    },
    {
      id: 'famous-annie-leibovitz',
      name: 'Annie Leibovitz',
      category: 'Portrait',
      genreTag: 'Portrait',
      sourceLabel: 'Famous Magazine Portraitist',
      rationale: 'Painterly editorial portraiture with desaturated environmental greens, sculpted chiaroscuro contrast, and luminous skin.',
      palette: ['#13171d', '#343b45', '#6b5c4d', '#ba9a7d', '#efe4d6'],
      sliders: { co: 0.16, hi: -0.22, sh: 0.16, wh: 0.08, bl: -0.06, te: 0.06, ti: 0.02, vi: 0.14, sa: -0.22, cy: 0.14, tx: 0.08, dh: 0.04, vg: -0.3, l1: 0.08, s3: -0.24 },
      pts: [[0, 0.015], [0.25, 0.22], [0.5, 0.51], [0.75, 0.77], [1, 0.975]],
      lrc: { profile: 'portrait', grain_amt: 10, halation: 6, pro_mist: 10, cg_sh_h: 218, cg_sh_s: 16, cg_md_h: 34, cg_md_s: 10, cg_hi_h: 40, cg_hi_s: 12 },
    },
  ];

  const COMMUNITY_DNA_PACKS = [
    {
      id: 'comm-nordic-pine',
      name: 'Nordic Pine Film',
      category: 'Landscape',
      genreTag: 'Landscape',
      sourceLabel: 'Community Style DNA',
      rationale: 'Deep evergreen foliage separation, cool overcast mist shadows, and clean natural highlights.',
      palette: ['#0f1c1a', '#264037', '#547366', '#9bb0a5', '#e4ebe8'],
      sliders: { co: 0.12, hi: -0.2, sh: 0.14, wh: 0.05, bl: 0.08, te: -0.1, ti: -0.04, vi: 0.08, sa: -0.14, cy: 0.14, tx: 0.1, dh: 0.1, vg: -0.16, h3: 0.12, s3: -0.16 },
      pts: [[0, 0.025], [0.25, 0.24], [0.5, 0.5], [0.75, 0.76], [1, 0.965]],
      lrc: { grain_amt: 15, halation: 4, pro_mist: 8, cg_sh_h: 192, cg_sh_s: 16, cg_hi_h: 155, cg_hi_s: 8 },
    },
    {
      id: 'comm-tokyo-rain',
      name: 'Tokyo Rain Neon',
      category: 'Street & Night',
      genreTag: 'Street & Night',
      sourceLabel: 'Community Style DNA',
      rationale: 'Saturated wet-asphalt reflections with cool teal shadows and magenta-amber specular highlights.',
      palette: ['#0b1320', '#16425b', '#2f9599', '#e86a92', '#f7b267'],
      sliders: { co: 0.2, hi: -0.28, sh: 0.18, wh: 0.1, bl: -0.08, te: -0.14, ti: 0.08, vi: 0.26, sa: 0.06, cy: 0.18, tx: 0.1, dh: 0.16, vg: -0.22, h5: -0.14, s4: 0.16 },
      pts: [[0, 0.01], [0.25, 0.22], [0.5, 0.51], [0.75, 0.78], [1, 0.98]],
      lrc: { grain_amt: 18, halation: 22, pro_mist: 16, cg_sh_h: 198, cg_sh_s: 26, cg_hi_h: 342, cg_hi_s: 14 },
    },
    {
      id: 'comm-mediterranean-sun',
      name: 'Mediterranean Sunlit',
      category: 'Portrait',
      genreTag: 'Portrait',
      sourceLabel: 'Community Style DNA',
      rationale: 'Crisp azure sky depth paired with sun-baked terracotta warmth and radiant highlight clarity.',
      palette: ['#1c374d', '#4982a6', '#c98a5b', '#e8c18b', '#fcf4e3'],
      sliders: { co: 0.08, hi: -0.18, sh: 0.2, wh: 0.1, bl: 0.04, te: 0.16, ti: 0.02, vi: 0.18, sa: 0.04, cy: 0.06, tx: 0.08, dh: 0.06, vg: -0.06, s5: 0.12, l5: -0.1 },
      pts: [[0, 0.015], [0.25, 0.25], [0.5, 0.52], [0.75, 0.77], [1, 0.98]],
      lrc: { grain_amt: 10, halation: 10, pro_mist: 6, cg_sh_h: 208, cg_sh_s: 10, cg_hi_h: 40, cg_hi_s: 18 },
    },
  ];

  // ===== Helpers & Security Sanitizers =====
  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clamp(v, lo, hi) {
    const n = Number(v);
    if (!Number.isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }

  function sanitizeText(s, maxLen = 80) {
    return String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, maxLen);
  }

  function validateSafePublicHttpUrl(raw) {
    const str = String(raw || '').trim();
    if (!str) return { ok: false, error: 'Paste a public creator page, channel, or video URL.' };
    let u;
    try {
      u = new URL(str);
    } catch {
      return { ok: false, error: 'Enter a complete URL starting with https:// or http://' };
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      return { ok: false, error: 'Only https:// and http:// URLs are allowed.' };
    }
    if (u.username || u.password) {
      return { ok: false, error: 'URLs with embedded usernames or passwords are not permitted.' };
    }
    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !h ||
      h === 'localhost' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      /^127\./.test(h) ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
      h === '::1'
    ) {
      return { ok: false, error: 'Private or local network URLs are blocked for security.' };
    }
    return { ok: true, url: u.toString() };
  }

  function validateAndNormalizeStyleDna(raw) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'Style DNA must be a JSON object.' };
    const name = sanitizeText(raw.name, 70);
    if (name.length < 2) return { ok: false, error: 'Style DNA requires a valid style name (2+ characters).' };

    const slidersIn = raw.sliders && typeof raw.sliders === 'object' ? raw.sliders : {};
    const sliders = {};
    let validSliderCount = 0;
    for (const [k, bounds] of Object.entries(SLIDER_BOUNDS)) {
      if (typeof slidersIn[k] === 'number' && Number.isFinite(slidersIn[k])) {
        sliders[k] = Math.round(clamp(slidersIn[k], bounds[0], bounds[1]) * 1000) / 1000;
        validSliderCount++;
      }
    }
    if (!validSliderCount) return { ok: false, error: 'Style DNA contains no recognized grading slider parameters.' };

    let pts = [[0, 0], [0.25, 0.25], [0.5, 0.5], [0.75, 0.75], [1, 1]];
    if (Array.isArray(raw.pts) && raw.pts.length >= 2 && raw.pts.length <= 16) {
      const cleaned = [];
      let prevX = -0.001, prevY = 0;
      for (const p of raw.pts) {
        if (!Array.isArray(p) || p.length < 2) continue;
        const x = clamp(p[0], 0, 1);
        const y = clamp(p[1], 0, 1);
        if (x > prevX) {
          const monoY = Math.max(prevY, y);
          cleaned.push([Math.round(x * 1000) / 1000, Math.round(monoY * 1000) / 1000]);
          prevX = x;
          prevY = monoY;
        }
      }
      if (cleaned.length >= 2) {
        cleaned[0][0] = 0;
        cleaned[cleaned.length - 1][0] = 1;
        pts = cleaned;
      }
    }

    const paletteRaw = Array.isArray(raw.palette) ? raw.palette : [];
    const palette = paletteRaw
      .map((c) => String(c || '').trim())
      .filter((c) => /^#[0-9a-fA-F]{6}$/.test(c))
      .slice(0, 5);

    const lrcIn = raw.lrc && typeof raw.lrc === 'object' ? raw.lrc : {};
    const validProfiles = new Set(['standard', 'portrait', 'vivid', 'landscape', 'flat', 'mono']);
    const lrc = {
      profile: validProfiles.has(lrcIn.profile) ? lrcIn.profile : 'standard',
      grain_amt: Math.round(clamp(lrcIn.grain_amt ?? 0, 0, 65)),
      halation: Math.round(clamp(lrcIn.halation ?? 0, 0, 55)),
      pro_mist: Math.round(clamp(lrcIn.pro_mist ?? 0, 0, 55)),
      pro_bloom: Math.round(clamp(lrcIn.pro_bloom ?? 0, 0, 55)),
      pro_warmth: Math.round(clamp(lrcIn.pro_warmth ?? 0, 0, 55)),
      cg_sh_h: Math.round(clamp(lrcIn.cg_sh_h ?? 210, 0, 360)),
      cg_sh_s: Math.round(clamp(lrcIn.cg_sh_s ?? 0, 0, 55)),
      cg_sh_l: Math.round(clamp(lrcIn.cg_sh_l ?? 0, -50, 50)),
      cg_md_h: Math.round(clamp(lrcIn.cg_md_h ?? 0, 0, 360)),
      cg_md_s: Math.round(clamp(lrcIn.cg_md_s ?? 0, 0, 55)),
      cg_md_l: Math.round(clamp(lrcIn.cg_md_l ?? 0, -50, 50)),
      cg_hi_h: Math.round(clamp(lrcIn.cg_hi_h ?? 40, 0, 360)),
      cg_hi_s: Math.round(clamp(lrcIn.cg_hi_s ?? 0, 0, 55)),
      cg_hi_l: Math.round(clamp(lrcIn.cg_hi_l ?? 0, -50, 50)),
      cg_gl_h: Math.round(clamp(lrcIn.cg_gl_h ?? 0, 0, 360)),
      cg_gl_s: Math.round(clamp(lrcIn.cg_gl_s ?? 0, 0, 55)),
      cg_gl_l: Math.round(clamp(lrcIn.cg_gl_l ?? 0, -50, 50)),
      cg_bal: Math.round(clamp(lrcIn.cg_bal ?? 0, -100, 100)),
      cg_blnd: Math.round(clamp(lrcIn.cg_blnd ?? 50, 0, 100)),
      cal_st: Math.round(clamp(lrcIn.cal_st ?? 0, -0.5, 0.5) * 1000) / 1000,
      cal_rh: Math.round(clamp(lrcIn.cal_rh ?? 0, -0.5, 0.5) * 1000) / 1000,
      cal_rs: Math.round(clamp(lrcIn.cal_rs ?? 0, -0.5, 0.5) * 1000) / 1000,
      cal_gh: Math.round(clamp(lrcIn.cal_gh ?? 0, -0.5, 0.5) * 1000) / 1000,
      cal_gs: Math.round(clamp(lrcIn.cal_gs ?? 0, -0.5, 0.5) * 1000) / 1000,
      cal_bh: Math.round(clamp(lrcIn.cal_bh ?? 0, -0.5, 0.5) * 1000) / 1000,
      cal_bs: Math.round(clamp(lrcIn.cal_bs ?? 0, -0.5, 0.5) * 1000) / 1000,
      bw_on: lrcIn.bw_on ? 1 : 0,
      bw_r: Math.round(clamp(lrcIn.bw_r ?? 0, -100, 100)),
      bw_o: Math.round(clamp(lrcIn.bw_o ?? 0, -100, 100)),
      bw_y: Math.round(clamp(lrcIn.bw_y ?? 0, -100, 100)),
      bw_g: Math.round(clamp(lrcIn.bw_g ?? 0, -100, 100)),
      bw_a: Math.round(clamp(lrcIn.bw_a ?? 0, -100, 100)),
      bw_b: Math.round(clamp(lrcIn.bw_b ?? 0, -100, 100)),
      bw_p: Math.round(clamp(lrcIn.bw_p ?? 0, -100, 100)),
      bw_m: Math.round(clamp(lrcIn.bw_m ?? 0, -100, 100)),
    };

    const cat = sanitizeText(raw.category || 'Shared Style', 40) || 'Shared Style';
    const rationale = sanitizeText(raw.rationale || 'Validated parameter-only Style DNA profile.', 220);

    return {
      ok: true,
      style: {
        id: 'dna-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name,
        category: cat,
        genreTag: raw.genreTag && SCENE_META[raw.genreTag] ? raw.genreTag : 'My Creators',
        sourceLabel: sanitizeText(raw.sourceLabel || 'Community Style DNA', 42),
        rationale,
        palette: palette.length >= 3 ? palette : ['#18181b', '#52525b', '#a1a1aa', '#d4d4d8', '#f4f4f5'],
        sliders,
        pts,
        lrc,
      },
    };
  }

  // ===== Persistence: Custom Creators & Scene-Aware My Style =====
  function loadCustomCreators() {
    try {
      const arr = JSON.parse(localStorage.getItem(CUSTOM_CREATORS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function saveCustomCreators(list) {
    try {
      localStorage.setItem(CUSTOM_CREATORS_KEY, JSON.stringify(list.slice(0, 60)));
    } catch {}
    window.dispatchEvent(new CustomEvent('sg:styles-updated'));
  }

  function loadCommunityImported() {
    try {
      const arr = JSON.parse(localStorage.getItem(COMMUNITY_IMPORTED_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function saveCommunityImported(list) {
    try {
      localStorage.setItem(COMMUNITY_IMPORTED_KEY, JSON.stringify(list.slice(0, 40)));
    } catch {}
    window.dispatchEvent(new CustomEvent('sg:styles-updated'));
  }

  function emptySceneStore() {
    return {
      portrait: { n: 0, s: {} },
      landscape: { n: 0, s: {} },
      night: { n: 0, s: {} },
      architecture: { n: 0, s: {} },
      general: { n: 0, s: {} },
    };
  }

  function loadSceneStyles() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SCENE_STYLES_KEY) || 'null');
      const base = emptySceneStore();
      if (parsed && typeof parsed === 'object') {
        for (const k of Object.keys(base)) {
          if (parsed[k] && typeof parsed[k].n === 'number' && parsed[k].s && typeof parsed[k].s === 'object') {
            base[k] = { n: parsed[k].n, s: Object.assign({}, parsed[k].s) };
          }
        }
      }
      return base;
    } catch {
      return emptySceneStore();
    }
  }

  function saveSceneStyles(store) {
    try {
      localStorage.setItem(SCENE_STYLES_KEY, JSON.stringify(store));
    } catch {}
  }

  // ===== Scene Detection (Uses analyze() from 03-autoedit-pure.js safely without editing it) =====
  function detectSceneCategory() {
    if (typeof SRC === 'undefined' || !SRC || typeof analyze !== 'function') return 'general';
    try {
      const A = analyze();
      if (!A || !A.q) return 'general';
      if (A.g && A.g.skin) return 'portrait';
      if ((A.q.p50 < 0.08 && A.q.p998 > 0.4) || (A.gm && A.gm < 0.075)) return 'night';
      if (A.lap >= 0.0055 && A.sat < 0.28) return 'architecture';
      if (A.sat >= 0.24 || A.div >= 0.25) return 'landscape';
      return 'general';
    } catch {
      return 'general';
    }
  }

  const LEARN_KEYS = ['co', 'hi', 'sh', 'wh', 'bl', 'te', 'ti', 'vi', 'sa', 'sp', 'tx', 'cy', 'dh', 'vg'];

  function learnCurrentPhotoIntoScene(explicit = false) {
    if (typeof loaded === 'undefined' || !loaded || typeof V === 'undefined') return null;
    if (!explicit && (typeof hx === 'undefined' || hx < 1)) return null;
    let hasMove = false;
    for (const k of LEARN_KEYS) {
      if (Math.abs(Number(V[k] || 0)) > 0.02) {
        hasMove = true;
        break;
      }
    }
    if (!hasMove) return null;
    const scene = detectSceneCategory();
    const store = loadSceneStyles();
    const bucket = store[scene] || { n: 0, s: {} };
    for (const k of LEARN_KEYS) {
      const val = clamp(Number(V[k] || 0), -0.65, 0.65);
      bucket.s[k] = Math.round(((bucket.s[k] || 0) + val) * 10000) / 10000;
    }
    bucket.n += 1;
    store[scene] = bucket;
    saveSceneStyles(store);
    refreshCmsBadge();
    window.dispatchEvent(new CustomEvent('sg:styles-updated'));
    return { scene, bucket };
  }

  function refreshCmsBadge() {
    const cmsBtn = document.getElementById('cms');
    if (!cmsBtn) return;
    const store = loadSceneStyles();
    const total = Object.values(store).reduce((acc, b) => acc + (b.n || 0), 0);
    if (total >= 1) {
      cmsBtn.hidden = false;
      cmsBtn.textContent = 'My style (Scene)';
      cmsBtn.title = `Apply your scene-aware learned personal style (${total} saved edits across scenes)`;
    }
  }

  // Hook openPhoto seamlessly to learn manual moves per scene and reset studio baseline
  function hookSceneLearningLifecycle() {
    if (typeof window.openPhoto === 'function' && !window.__sgSceneLearnHooked) {
      window.__sgSceneLearnHooked = true;
      const origOpen = window.openPhoto;
      window.openPhoto = async function () {
        try {
          learnCurrentPhotoIntoScene(false);
        } catch {}
        activeStyleBaseline = null;
        selectedStyleId = null;
        return origOpen.apply(this, arguments);
      };
    }
    const cmsBtn = document.getElementById('cms');
    if (cmsBtn && !cmsBtn.__sgSceneClickHooked) {
      cmsBtn.__sgSceneClickHooked = true;
      const origClick = cmsBtn.onclick;
      cmsBtn.onclick = () => {
        const applied = applyScenePersonalStyle(85, false);
        if (!applied && typeof origClick === 'function') {
          origClick();
        }
      };
    }
    refreshCmsBadge();
  }

  // ===== Pixel Visual Sampler for Local Video Clips & Frame Images =====
  function computeStatsFromRgbaFrames(framesData) {
    const bins = new Map();
    const lumSamples = [];
    let sumR = 0, sumG = 0, sumB = 0, satSum = 0, lapSum = 0, lapCount = 0, totalPix = 0;

    for (const frame of framesData) {
      const { data, w, h } = frame;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const p = i * 4;
          const r = data[p] / 255;
          const g = data[p + 1] / 255;
          const b = data[p + 2] / 255;
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (i % 2 === 0) lumSamples.push(lum);
          sumR += r; sumG += g; sumB += b;
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          const sat = mx > 0 ? (mx - mn) / mx : 0;
          satSum += sat;
          totalPix++;

          const key = (Math.min(5, Math.floor(r * 6)) << 6) | (Math.min(5, Math.floor(g * 6)) << 3) | Math.min(5, Math.floor(b * 6));
          const cur = bins.get(key) || { count: 0, r: 0, g: 0, b: 0, sat: 0 };
          cur.count++;
          cur.r += data[p];
          cur.g += data[p + 1];
          cur.b += data[p + 2];
          cur.sat += sat;
          bins.set(key, cur);

          if (x > 1 && x < w - 1 && y > 1 && y < h - 1 && (i % 3 === 0)) {
            const pL = (i - 1) * 4, pR = (i + 1) * 4, pU = (i - w) * 4, pD = (i + w) * 4;
            const edge = Math.abs(4 * data[p + 1] - data[pL + 1] - data[pR + 1] - data[pU + 1] - data[pD + 1]) / 255;
            lapSum += edge;
            lapCount++;
          }
        }
      }
    }

    lumSamples.sort((a, b) => a - b);
    const nL = Math.max(1, lumSamples.length);
    const pct = (f) => lumSamples[Math.min(nL - 1, Math.max(0, Math.floor(nL * f)))];
    const p02 = pct(0.02), p10 = pct(0.1), p50 = pct(0.5), p90 = pct(0.9), p98 = pct(0.98);
    const spread = p90 - p10;
    const meanR = sumR / Math.max(1, totalPix);
    const meanG = sumG / Math.max(1, totalPix);
    const meanB = sumB / Math.max(1, totalPix);
    const meanSat = satSum / Math.max(1, totalPix);
    const textureEnergy = lapCount ? lapSum / lapCount : 0.04;

    const palette = [...bins.values()]
      .sort((a, b) => b.count * (0.7 + b.sat / Math.max(1, b.count)) - a.count * (0.7 + a.sat / Math.max(1, a.count)))
      .slice(0, 5)
      .map((bk) => {
        const rr = Math.round(bk.r / bk.count).toString(16).padStart(2, '0');
        const gg = Math.round(bk.g / bk.count).toString(16).padStart(2, '0');
        const bb = Math.round(bk.b / bk.count).toString(16).padStart(2, '0');
        return `#${rr}${gg}${bb}`;
      });

    const warmth = clamp((meanR - meanB) * 0.9, -0.35, 0.35);
    const tintShift = clamp((0.5 * (meanR + meanB) - meanG) * 0.8, -0.22, 0.22);
    const blackLift = clamp((p02 - 0.03) * 1.4, -0.25, 0.3);
    const contrast = clamp((spread - 0.56) * 0.75, -0.28, 0.35);
    const highlightRoll = clamp((0.95 - p98) * 1.1, -0.25, 0.2);
    const satAdj = meanSat < 0.14 ? -0.85 : clamp((meanSat - 0.32) * 0.9, -0.35, 0.3);
    const vibrance = meanSat < 0.14 ? 0 : clamp((0.38 - meanSat) * 0.45, -0.15, 0.28);
    const grainAmt = Math.round(clamp((textureEnergy - 0.03) * 280, 4, 38));

    const r2 = (v) => Math.round(v * 100) / 100;
    const pts = [
      [0, Math.round(clamp(p02 * 0.65, 0, 0.09) * 1000) / 1000],
      [0.25, Math.round(clamp(0.25 - contrast * 0.06 + blackLift * 0.08, 0.14, 0.34) * 1000) / 1000],
      [0.5, Math.round(clamp(0.5 + (p50 - 0.45) * 0.12, 0.42, 0.58) * 1000) / 1000],
      [0.75, Math.round(clamp(0.75 + contrast * 0.05 + highlightRoll * 0.05, 0.66, 0.85) * 1000) / 1000],
      [1, Math.round(clamp(1 - Math.max(0, 0.97 - p98) * 0.5, 0.9, 1) * 1000) / 1000],
    ];

    return {
      palette: palette.length >= 3 ? palette : ['#181c24', '#475569', '#94a3b8', '#cbd5e1', '#f8fafc'],
      sliders: {
        co: r2(contrast),
        hi: r2(-highlightRoll * 0.8),
        sh: r2(blackLift > 0 ? blackLift * 0.6 : -0.12),
        wh: r2(p98 > 0.96 ? 0.14 : -0.06),
        bl: r2(blackLift),
        te: r2(warmth),
        ti: r2(tintShift),
        vi: r2(vibrance),
        sa: r2(satAdj),
        cy: r2(clamp((textureEnergy - 0.045) * 2.2, -0.15, 0.25)),
        tx: r2(clamp((textureEnergy - 0.04) * 1.8, -0.1, 0.22)),
        dh: r2(p02 < 0.03 ? 0.1 : -0.04),
        vg: p50 < 0.44 ? -0.18 : -0.08,
      },
      pts,
      lrc: {
        grain_amt: grainAmt,
        halation: warmth > 0.08 ? 14 : 6,
        pro_mist: blackLift > 0.08 ? 16 : 8,
        cg_sh_h: warmth >= 0 ? 205 : 225,
        cg_sh_s: Math.round(clamp(Math.abs(warmth) * 65 + 10, 6, 26)),
        cg_hi_h: warmth >= 0 ? 38 : 195,
        cg_hi_s: Math.round(clamp(Math.abs(warmth) * 75 + 10, 8, 28)),
      },
      metrics: {
        warmth: Math.round(warmth * 100),
        contrast: Math.round(contrast * 100),
        shadowFloor: Math.round(p02 * 100),
        highlightPeak: Math.round(p98 * 100),
        saturation: Math.round(meanSat * 100),
        grain: grainAmt,
      },
    };
  }

  async function sampleMediaFileFrames(file, onProgress) {
    const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(file.name);
    if (isVideo && window.sgRuntime && window.sgRuntime.getStatus().mode === 'web_lightweight') {
      await new Promise((resolve, reject) => {
        const ok = window.sgRuntime.gateFeature('style_video_sample', resolve);
        if (!ok) {
          const checkTimer = setInterval(() => {
            if (!document.getElementById('sg-download-gate-dlg')?.open) {
              clearInterval(checkTimer);
              if (window.sgRuntime.getStatus().mode === 'full_downloadable') resolve();
              else reject(new Error('Multi-frame video sampling requires the Photorium Desktop or Mobile app.'));
            }
          }, 250);
        }
      });
    }
    const objUrl = URL.createObjectURL(file);
    window.sgResourceGuard?.trackBlobUrl(objUrl);
    try {
      if (isVideo) {
        onProgress(15, 'Loading video frames...');
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.src = objUrl;

        await new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(new Error('Video load timed out')), 8000);
          video.onloadeddata = () => { clearTimeout(t); resolve(); };
          video.onerror = () => { clearTimeout(t); reject(new Error('Unsupported video codec in this browser')); };
        });

        const dur = Number.isFinite(video.duration) && video.duration > 0.4 ? video.duration : 1;
        const marks = [0.14, 0.32, 0.5, 0.7, 0.86];
        const cw = 128;
        const ch = Math.max(48, Math.round((video.videoHeight / Math.max(1, video.videoWidth)) * cw)) || 72;
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const frames = [];

        for (let idx = 0; idx < marks.length; idx++) {
          onProgress(22 + idx * 12, `Sampling clip frame ${idx + 1} of ${marks.length}...`);
          const targetT = Math.min(Math.max(0.05, dur * marks[idx]), Math.max(0.05, dur - 0.05));
          await new Promise((resolve) => {
            let done = false;
            const timer = setTimeout(() => { if (!done) { done = true; resolve(); } }, 1400);
            video.onseeked = () => { if (!done) { done = true; clearTimeout(timer); resolve(); } };
            try { video.currentTime = targetT; } catch { clearTimeout(timer); resolve(); }
          });
          ctx.drawImage(video, 0, 0, cw, ch);
          frames.push({ data: ctx.getImageData(0, 0, cw, ch).data, w: cw, h: ch });
          await new Promise((r) => requestAnimationFrame(r));
        }

        video.removeAttribute('src');
        video.load();
        canvas.width = 1;
        canvas.height = 1;

        onProgress(88, 'Extracting palette, roll-off & grain texture...');
        const stats = computeStatsFromRgbaFrames(frames);
        const cleanTitle = sanitizeText(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), 55) || 'Video Creator Style';
        return {
          name: cleanTitle,
          category: 'Sampled Video Clip',
          genreTag: 'My Creators',
          sourceLabel: `${frames.length}-Frame Video Sample`,
          rationale: `Sampled ${frames.length} video frames (${file.name.slice(0, 28)}): shadow floor ${stats.metrics.shadowFloor}%, warmth ${stats.metrics.warmth}, grain ${stats.metrics.grain}%.`,
          ...stats,
        };
      } else {
        onProgress(35, 'Decoding reference image...');
        const bm = await createImageBitmap(file);
        const scale = Math.min(1, 160 / Math.max(bm.width, bm.height));
        const cw = Math.max(12, Math.round(bm.width * scale));
        const ch = Math.max(12, Math.round(bm.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(bm, 0, 0, cw, ch);
        bm.close();
        const rgba = ctx.getImageData(0, 0, cw, ch).data;
        canvas.width = 1;
        canvas.height = 1;
        onProgress(78, 'Extracting tone curve, color split & grain...');
        const stats = computeStatsFromRgbaFrames([{ data: rgba, w: cw, h: ch }]);
        const cleanTitle = sanitizeText(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), 55) || 'Reference Image Style';
        return {
          name: cleanTitle,
          category: 'Sampled Frame',
          genreTag: 'My Creators',
          sourceLabel: 'Image Visual Sample',
          rationale: `Extracted color & tonal curve from ${file.name.slice(0, 28)}: contrast ${stats.metrics.contrast}, shadow floor ${stats.metrics.shadowFloor}%, grain ${stats.metrics.grain}%.`,
          ...stats,
        };
      }
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  // ===== Built-In AI Subject/Scene Analyzer & Genre Layer Matrices (Zero Model Download Required) =====
  const GENRE_STYLE_MODIFIERS = {
    portrait: {
      label: 'Portrait',
      sliders: { hi: -0.1, sh: 0.14, te: 0.05, cy: -0.06, tx: -0.04, vg: -0.1, l1: 0.08, s0: -0.04 },
      lrc: { profile: 'portrait', pro_mist: 6 },
      subjectMask: { nm: 'Subject & Face (AI)', ex: 0.18, co: 0.08, sa: 0.04, te: 0.06, sh: 0.12, sp: 0.34, nr: 0.18 },
      bgMask: { nm: 'Background (AI)', ex: -0.22, co: -0.04, sa: -0.12, te: -0.06, sh: -0.08, sp: 0, nr: 0.25 },
    },
    wildlife: {
      label: 'Wildlife',
      sliders: { co: 0.1, hi: -0.14, sh: 0.12, vi: 0.14, cy: 0.18, tx: 0.18, sp: 0.24, dh: 0.08 },
      lrc: { grain_amt: -4 },
      subjectMask: { nm: 'Wildlife / Eye Detail (AI)', ex: 0.2, co: 0.18, sa: 0.12, te: 0.04, sh: 0.15, sp: 0.52, nr: 0.05 },
      bgMask: { nm: 'Habitat Background (AI)', ex: -0.24, co: -0.06, sa: -0.1, te: -0.08, sh: -0.1, sp: 0, nr: 0.32 },
    },
    landscape: {
      label: 'Landscape',
      sliders: { hi: -0.18, sh: 0.18, wh: 0.08, bl: -0.06, vi: 0.16, cy: 0.16, tx: 0.1, dh: 0.14, s3: 0.1, s5: 0.08, l5: -0.1 },
      subjectMask: { nm: 'Foreground Detail (AI)', ex: 0.12, co: 0.14, sa: 0.1, te: 0.04, sh: 0.14, sp: 0.3, nr: 0 },
      bgMask: { nm: 'Atmosphere & Depth (AI)', ex: -0.1, co: 0.08, sa: 0.08, te: -0.06, sh: 0, sp: 0.12, nr: 0 },
      skyMask: { nm: 'Sky Grade (AI)', ex: -0.26, co: 0.16, sa: 0.14, te: -0.1, sh: -0.1, sp: 0.08, nr: 0.1 },
    },
    street: {
      label: 'Street & Night',
      sliders: { co: 0.18, hi: -0.2, bl: -0.1, cy: 0.2, tx: 0.12, vg: -0.18, s4: 0.12, s5: 0.1 },
      subjectMask: { nm: 'Main Subject (AI)', ex: 0.22, co: 0.18, sa: 0.08, te: 0.06, sh: 0.16, sp: 0.38, nr: 0.08 },
      bgMask: { nm: 'Urban Backdrop (AI)', ex: -0.26, co: 0.06, sa: -0.14, te: -0.12, sh: -0.12, sp: 0, nr: 0.22 },
    },
    wedding: {
      label: 'Wedding',
      sliders: { ex: 0.1, co: -0.06, hi: -0.16, sh: 0.2, wh: 0.12, bl: 0.04, te: 0.06, s3: -0.16, l3: 0.1 },
      lrc: { pro_mist: 8, pro_warmth: 8 },
      subjectMask: { nm: 'Couple / Subject (AI)', ex: 0.16, co: 0.06, sa: 0.04, te: 0.05, sh: 0.18, sp: 0.26, nr: 0.15 },
      bgMask: { nm: 'Soft Environment (AI)', ex: 0.06, co: -0.08, sa: -0.1, te: 0.04, sh: 0.1, sp: 0, nr: 0.24 },
    },
    moody: {
      label: 'Moody Editorial',
      sliders: { ex: -0.1, co: 0.16, hi: -0.22, sh: -0.08, bl: 0.06, sa: -0.16, dh: 0.1, vg: -0.22, s3: -0.26, l3: -0.14 },
      subjectMask: { nm: 'Subject Spotlight (AI)', ex: 0.28, co: 0.16, sa: 0.12, te: 0.08, sh: 0.12, sp: 0.34, nr: 0.08 },
      bgMask: { nm: 'Moody Backdrop (AI)', ex: -0.34, co: -0.04, sa: -0.22, te: -0.14, sh: -0.18, sp: 0, nr: 0.25 },
    },
    commercial: {
      label: 'Commercial / Studio',
      sliders: { co: 0.12, hi: -0.12, sh: 0.12, wh: 0.14, bl: -0.08, vi: 0.1, cy: 0.12, tx: 0.12, sp: 0.22 },
      subjectMask: { nm: 'Hero Subject (AI)', ex: 0.16, co: 0.16, sa: 0.08, te: 0.02, sh: 0.14, sp: 0.42, nr: 0.06 },
      bgMask: { nm: 'Clean Sweep BG (AI)', ex: -0.14, co: -0.06, sa: -0.16, te: -0.04, sh: 0.04, sp: 0, nr: 0.3 },
    },
    cinematic: {
      label: 'Cinematic',
      sliders: { co: 0.16, hi: -0.24, sh: 0.1, bl: 0.04, sa: -0.1, cy: 0.1, vg: -0.2 },
      lrc: { halation: 8, pro_mist: 10 },
      subjectMask: { nm: 'Focal Subject (AI)', ex: 0.2, co: 0.12, sa: 0.08, te: 0.08, sh: 0.14, sp: 0.3, nr: 0.08 },
      bgMask: { nm: 'Cinema Env Grade (AI)', ex: -0.22, co: 0.04, sa: -0.12, te: -0.14, sh: -0.1, sp: 0, nr: 0.2 },
    },
  };

  function encodeGridMaskPng(grid, gw, gh, blurPasses = 2) {
    if (typeof document === 'undefined' || !grid || !gw || !gh) return null;
    try {
      const work = new Float32Array(grid);
      const tmp = new Float32Array(gw * gh);
      for (let pass = 0; pass < blurPasses; pass++) {
        for (let y = 0; y < gh; y++) {
          for (let x = 0; x < gw; x++) {
            let acc = 0, wsum = 0;
            for (let ky = -1; ky <= 1; ky++) {
              const yy = Math.min(gh - 1, Math.max(0, y + ky));
              for (let kx = -1; kx <= 1; kx++) {
                const xx = Math.min(gw - 1, Math.max(0, x + kx));
                const wt = (kx === 0 && ky === 0) ? 4 : (kx === 0 || ky === 0) ? 2 : 1;
                acc += work[yy * gw + xx] * wt;
                wsum += wt;
              }
            }
            tmp[y * gw + x] = acc / wsum;
          }
        }
        work.set(tmp);
      }
      const cv = document.createElement('canvas');
      cv.width = gw;
      cv.height = gh;
      const ctx = cv.getContext('2d');
      const im = ctx.createImageData(gw, gh);
      for (let i = 0; i < gw * gh; i++) {
        const alpha = Math.max(0, Math.min(255, Math.round(work[i] * 255)));
        const p = i * 4;
        im.data[p] = 255;
        im.data[p + 1] = 255;
        im.data[p + 2] = 255;
        im.data[p + 3] = alpha;
      }
      ctx.putImageData(im, 0, 0);
      return cv.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  function analyzePhotoForStyle(requestedGenre = 'auto') {
    if (typeof SRC === 'undefined' || !SRC || typeof W === 'undefined' || typeof H === 'undefined' || W < 4 || H < 4) {
      const fallbackGenre = requestedGenre && requestedGenre !== 'auto' ? requestedGenre : 'commercial';
      return {
        ok: false,
        detectedGenre: fallbackGenre,
        resolvedGenre: fallbackGenre,
        subjectCenter: [0.5, 0.46],
        subjectRadius: 0.34,
        subjectRatio: 0.25,
        skyRatio: 0,
        skinRatio: 0,
        meanLum: 0.45,
        meanSat: 0.25,
        subjMaskUrl: null,
        bgMaskUrl: null,
        skyMaskUrl: null,
        suggestedCrop: { cl: 0, cr: 0, ct: 0, cb: 0 },
      };
    }

    const gw = 84;
    const gh = Math.max(24, Math.min(112, Math.round((gw * H) / Math.max(1, W))));
    const lum = new Float32Array(gw * gh);
    const sat = new Float32Array(gw * gh);
    const skin = new Float32Array(gw * gh);
    const skyRaw = new Float32Array(gw * gh);
    const warmOrg = new Float32Array(gw * gh);
    const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055);

    let lumSum = 0, satSum = 0, skinSum = 0, skySum = 0;
    for (let y = 0; y < gh; y++) {
      const sy = Math.min(H - 1, Math.floor(((y + 0.5) * H) / gh));
      for (let x = 0; x < gw; x++) {
        const sx = Math.min(W - 1, Math.floor(((x + 0.5) * W) / gw));
        const k = (sy * W + sx) * 4;
        const r = toSrgb(SRC[k]);
        const g = toSrgb(SRC[k + 1]);
        const b = toSrgb(SRC[k + 2]);
        const yv = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const sv = mx > 0.005 ? (mx - mn) / mx : 0;
        const i = y * gw + x;
        lum[i] = yv;
        sat[i] = sv;
        lumSum += yv;
        satSum += sv;

        // YCbCr skin heuristic
        const cb = 0.5 - 0.1687 * r - 0.3313 * g + 0.5 * b;
        const cr = 0.5 + 0.5 * r - 0.4187 * g - 0.0813 * b;
        const isSkin = yv > 0.18 && yv < 0.94 && cb >= 0.30 && cb <= 0.48 && cr >= 0.53 && cr <= 0.68 && r > g && g > b * 0.85;
        if (isSkin) {
          skin[i] = 1;
          skinSum++;
        }

        // Upper sky / bright gradient candidate
        const yf = y / gh;
        if (yf < 0.62 && ((b > r + 0.05 && b >= g - 0.02 && yv > 0.28) || (sv < 0.18 && yv > 0.66))) {
          skyRaw[i] = clamp(1 - yf * 0.9, 0, 1);
          if (yf < 0.45) skySum++;
        }

        // Warm organic fur/feather/subject hues
        if (r >= g * 0.95 && r > b + 0.06 && sv > 0.16 && yv > 0.12 && yv < 0.88) {
          warmOrg[i] = 1;
        }
      }
    }

    const total = gw * gh;
    const meanLum = lumSum / total;
    const meanSat = satSum / total;
    const skinRatio = skinSum / total;
    const skyRatio = skySum / total;

    // Luminance distribution & WB bias for deep aesthetic fit analysis
    const lumSorted = Float32Array.from(lum).sort();
    const lumP10 = lumSorted[Math.min(total - 1, Math.floor(total * 0.1))];
    const lumP50 = lumSorted[Math.min(total - 1, Math.floor(total * 0.5))];
    const lumP90 = lumSorted[Math.min(total - 1, Math.floor(total * 0.9))];
    const contrastSpread = Math.max(0, lumP90 - lumP10);

    // Edge / detail sharpness + saliency map
    const sal = new Float32Array(total);
    let maxSal = 0.001;
    let sumSharp = 0;
    let rBal = 0, bBal = 0;
    for (let y = 1; y < gh - 1; y++) {
      const ny = y / gh;
      for (let x = 1; x < gw - 1; x++) {
        const nx = x / gw;
        const i = y * gw + x;
        const gx = lum[i + 1] - lum[i - 1];
        const gy = lum[i + gw] - lum[i - gw];
        const edge = Math.min(1, Math.hypot(gx, gy) * 3.4);
        sumSharp += edge;

        const dcx = (nx - 0.5) / 0.38;
        const dcy = (ny - 0.46) / 0.4;
        const centerPrior = Math.exp(-0.5 * (dcx * dcx + dcy * dcy));
        const localLumDiff = Math.abs(lum[i] - meanLum) * 0.55;
        const skyPenalty = skyRaw[i] * 0.65;
        const rawScore =
          (edge * 0.52 + sat[i] * 0.22 + skin[i] * 0.65 + warmOrg[i] * 0.2 + localLumDiff) *
          (0.35 + 0.65 * centerPrior) -
          skyPenalty;
        const v = Math.max(0, rawScore);
        sal[i] = v;
        if (v > maxSal) maxSal = v;
      }
    }

    // Fast separable 5-tap smoothing x3 (identical smoothing, ~4x faster on 300-photo batches)
    const salSmoothed = new Float32Array(total);
    const tmp = new Float32Array(total);
    for (let i = 0; i < total; i++) salSmoothed[i] = sal[i] / maxSal;
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < gh; y++) {
        const row = y * gw;
        for (let x = 0; x < gw; x++) {
          let acc = 0;
          for (let kx = -2; kx <= 2; kx++) {
            const xx = x + kx < 0 ? 0 : x + kx >= gw ? gw - 1 : x + kx;
            acc += salSmoothed[row + xx];
          }
          tmp[row + x] = acc * 0.2;
        }
      }
      for (let y = 0; y < gh; y++) {
        const row = y * gw;
        for (let x = 0; x < gw; x++) {
          let acc = 0;
          for (let ky = -2; ky <= 2; ky++) {
            const yy = y + ky < 0 ? 0 : y + ky >= gh ? gh - 1 : y + ky;
            acc += tmp[yy * gw + x];
          }
          salSmoothed[row + x] = acc * 0.2;
        }
      }
    }

    let sPeak = 0.001, sMin = 1;
    for (let i = 0; i < total; i++) {
      if (salSmoothed[i] > sPeak) sPeak = salSmoothed[i];
      if (salSmoothed[i] < sMin) sMin = salSmoothed[i];
    }

    const subjMaskGrid = new Float32Array(total);
    const bgMaskGrid = new Float32Array(total);
    const skyMaskGrid = new Float32Array(total);
    let cxSum = 0, cySum = 0, cW = 0, subjPixels = 0;
    let minX = 1, minY = 1, maxX = 0, maxY = 0;
    const normSpan = Math.max(0.05, sPeak - sMin);
    for (let y = 0; y < gh; y++) {
      const ny = (y + 0.5) / gh;
      for (let x = 0; x < gw; x++) {
        const nx = (x + 0.5) / gw;
        const i = y * gw + x;
        const norm = (salSmoothed[i] - sMin) / normSpan;
        const m = clamp((norm - 0.34) / 0.42, 0, 1);
        const smoothM = m * m * (3 - 2 * m);
        subjMaskGrid[i] = smoothM;
        bgMaskGrid[i] = clamp(1 - smoothM * 1.05, 0, 1);
        skyMaskGrid[i] = clamp(skyRaw[i] * (1 - smoothM * 0.7), 0, 1);
        if (smoothM > 0.38) {
          cxSum += nx * smoothM;
          cySum += ny * smoothM;
          cW += smoothM;
          subjPixels++;
          if (nx < minX) minX = nx;
          if (nx > maxX) maxX = nx;
          if (ny < minY) minY = ny;
          if (ny > maxY) maxY = ny;
        }
      }
    }

    const cx = cW > 0 ? clamp(cxSum / cW, 0.15, 0.85) : 0.5;
    const cy = cW > 0 ? clamp(cySum / cW, 0.15, 0.85) : 0.46;
    const subjectRatio = subjPixels / total;
    const avgSharp = sumSharp / total;

    // Auto genre + primary subject classification
    let detectedGenre = 'commercial';
    const A = typeof analyze === 'function' ? (() => { try { return analyze(); } catch { return null; } })() : null;
    if (A && typeof A.gR === 'number' && typeof A.gB === 'number') {
      rBal = A.gB - A.gR; // >0 means scene currently leans warm (needs cooling), <0 means cool
    }
    if (skinRatio > 0.038 || (A && A.g && A.g.skin)) {
      detectedGenre = meanLum > 0.6 && meanSat < 0.26 ? 'wedding' : 'portrait';
    } else if (skyRatio > 0.11 && subjectRatio < 0.32) {
      detectedGenre = 'landscape';
    } else if (meanLum < 0.22) {
      detectedGenre = meanSat > 0.26 ? 'street' : 'moody';
    } else if (avgSharp > 0.14 && subjectRatio >= 0.14 && subjectRatio <= 0.48 && skyRatio < 0.15) {
      detectedGenre = 'wildlife';
    } else if (meanSat < 0.22) {
      detectedGenre = 'cinematic';
    } else if (skyRatio > 0.07) {
      detectedGenre = 'landscape';
    }

    const resolvedGenre = requestedGenre && requestedGenre !== 'auto' && GENRE_STYLE_MODIFIERS[requestedGenre]
      ? requestedGenre
      : detectedGenre;

    const isPersonSubject =
      resolvedGenre === 'portrait' ||
      resolvedGenre === 'wedding' ||
      ((skinRatio > 0.036 || Boolean(A && A.g && A.g.skin)) && resolvedGenre !== 'landscape' && resolvedGenre !== 'wildlife');

    const subjectClass = isPersonSubject
      ? 'Person / Portrait'
      : resolvedGenre === 'wildlife'
        ? 'Wildlife / Animal'
        : resolvedGenre === 'landscape'
          ? 'Landscape & Vista'
          : resolvedGenre === 'street' || resolvedGenre === 'moody'
            ? 'Street & Atmospheric'
            : 'Editorial Subject';

    const lightingKey = meanLum < 0.27
      ? 'Low-Key / Dramatic'
      : meanLum > 0.64
        ? 'High-Key / Airy'
        : contrastSpread > 0.62 && lumP10 < 0.14
          ? 'High-Contrast Backlit'
          : 'Balanced Natural Light';

    const colorHarmony = meanSat < 0.17
      ? 'Muted / Neutral Mono'
      : rBal > 0.08
        ? 'Warm Golden / Earth'
        : rBal < -0.08
          ? 'Cool Azure / Slate'
          : 'Balanced Multi-Tone';

    // Balanced rule-of-thirds / subject-centered framing crop
    let cropCl = 0, cropCr = 0, cropCt = 0, cropCb = 0;
    if (maxX > minX + 0.08 && maxY > minY + 0.08) {
      const targetLeft = Math.max(0, minX - 0.14);
      const targetRight = Math.min(1, maxX + 0.14);
      const targetTop = Math.max(0, minY - 0.12);
      const targetBottom = Math.min(1, maxY + 0.16);
      const spanW = targetRight - targetLeft;
      const spanH = targetBottom - targetTop;
      if (spanW >= 0.48 && spanW < 0.94 && spanH >= 0.48 && spanH < 0.94) {
        cropCl = Math.round(clamp(targetLeft, 0, 0.26) * 1000) / 1000;
        cropCr = Math.round(clamp(1 - targetRight, 0, 0.26) * 1000) / 1000;
        cropCt = Math.round(clamp(targetTop, 0, 0.26) * 1000) / 1000;
        cropCb = Math.round(clamp(1 - targetBottom, 0, 0.26) * 1000) / 1000;
      } else {
        cropCl = cx > 0.54 ? 0.06 : 0.03;
        cropCr = cx < 0.46 ? 0.06 : 0.03;
        cropCt = cy > 0.52 ? 0.05 : 0.025;
        cropCb = cy < 0.42 ? 0.05 : 0.025;
      }
    }

    const subjMaskUrl = encodeGridMaskPng(subjMaskGrid, gw, gh, 2);
    const bgMaskUrl = encodeGridMaskPng(bgMaskGrid, gw, gh, 2);
    const skyMaskUrl = skyRatio > 0.08 ? encodeGridMaskPng(skyMaskGrid, gw, gh, 2) : null;

    return {
      ok: true,
      detectedGenre,
      resolvedGenre,
      subjectClass,
      isPersonSubject,
      lightingKey,
      colorHarmony,
      contrastSpread: Math.round(contrastSpread * 1000) / 1000,
      shadowFloor: Math.round(lumP10 * 1000) / 1000,
      highlightPeak: Math.round(lumP90 * 1000) / 1000,
      avgSharpness: Math.round(avgSharp * 1000) / 1000,
      wbBias: Math.round(rBal * 1000) / 1000,
      subjectCenter: [Math.round(cx * 1000) / 1000, Math.round(cy * 1000) / 1000],
      subjectRadius: clamp(Math.max(maxX - minX, maxY - minY) * 0.6, 0.18, 0.48),
      subjectRatio: Math.round(subjectRatio * 1000) / 1000,
      skyRatio: Math.round(skyRatio * 1000) / 1000,
      skinRatio: Math.round(skinRatio * 1000) / 1000,
      meanLum: Math.round(meanLum * 1000) / 1000,
      meanSat: Math.round(meanSat * 1000) / 1000,
      subjMaskUrl,
      bgMaskUrl,
      skyMaskUrl,
      suggestedCrop: { cl: cropCl, cr: cropCr, ct: cropCt, cb: cropCb },
    };
  }

  // ===== Deep Aesthetic Fit Engine & User-Controlled Style Variations =====
  const STYLE_VARIATION_PROFILES = [
    {
      id: 0,
      label: 'Signature Fidelity',
      focus: 'True editor grade · balanced curve, lighting & layered masking',
      tScale: 1.0,
      sliderBias: {},
      maskBoost: 1.0,
      apBias: 0,
      grainMul: 1.0,
      mistMul: 1.0,
    },
    {
      id: 1,
      label: 'Sculpted Subject & Depth',
      focus: 'Heightened subject pop, midtone contrast & deeper background separation',
      tScale: 1.04,
      sliderBias: { co: 0.06, cy: 0.08, vg: -0.09, hi: -0.05 },
      maskBoost: 1.28,
      apBias: -0.5, // slightly creamier portrait aperture (lower f-stop)
      grainMul: 0.9,
      mistMul: 0.85,
    },
    {
      id: 2,
      label: 'Atmospheric Harmony',
      focus: 'Rolled highlights, lifted shadow floor, halation bloom & rich split-tone',
      tScale: 0.96,
      sliderBias: { hi: -0.1, bl: 0.06, sh: 0.08, te: 0.04, dh: -0.04 },
      maskBoost: 0.95,
      apBias: 0.2,
      grainMul: 1.15,
      mistMul: 1.35,
    },
    {
      id: 3,
      label: 'Clean Editorial Micro-Detail',
      focus: 'Crisp clarity & texture, neutral whites, restrained grain & natural depth',
      tScale: 0.88,
      sliderBias: { co: 0.04, tx: 0.1, cy: 0.07, sp: 0.1, bl: -0.04, sa: 0.04 },
      maskBoost: 0.85,
      apBias: 0.6,
      grainMul: 0.65,
      mistMul: 0.6,
    },
  ];

  function analyzeEditorAestheticFit(style, analysis, resolvedGenre) {
    const a = analysis || {};
    const sl = (style && style.sliders) || {};
    const lrc = (style && style.lrc) || {};
    const mono = isMonochromeStyle(style);
    const genreLabel = (GENRE_STYLE_MODIFIERS[resolvedGenre] && GENRE_STYLE_MODIFIERS[resolvedGenre].label) || 'Balanced';

    const styleContrast = Number(sl.co || 0);
    const styleWarm = Number(sl.te || 0);
    const photoSpread = Number(a.contrastSpread ?? 0.48);
    const photoLum = Number(a.meanLum ?? 0.45);
    const photoSat = Number(a.meanSat ?? 0.26);

    // Compute 0-100 aesthetic alignment score between the photo's content/light and the editor's technique
    let score = 84;
    if (style && style.category) {
      const cat = String(style.category).toLowerCase();
      if ((cat.includes('portrait') && a.isPersonSubject) ||
          (cat.includes('landscape') && resolvedGenre === 'landscape') ||
          (cat.includes('street') && (resolvedGenre === 'street' || resolvedGenre === 'moody')) ||
          (cat.includes('cinema') && (resolvedGenre === 'cinematic' || resolvedGenre === 'street'))) {
        score += 9;
      }
    }
    if (photoSpread < 0.36 && styleContrast > 0.1) score += 4;
    if (photoLum < 0.26 && styleContrast < 0) score += 3;
    if (mono && photoSpread > 0.42) score += 4;
    if (!mono && photoSat < 0.12 && Number(sl.vi || 0) > 0.15) score -= 5;
    score = Math.round(clamp(score, 68, 98));

    const lightingPlan = styleContrast > 0.14
      ? `Sculpts ${a.lightingKey || 'scene'} contrast (${styleContrast > 0 ? '+' : ''}${Math.round(styleContrast * 100)}) & compresses highlights (${Math.round(Number(sl.hi || 0) * 100)})`
      : `Preserves soft dynamic roll-off & lifts shadows (${Math.round(Number(sl.sh || 0) * 100)}) to match ${a.lightingKey || 'ambient light'}`;

    const colorPlan = mono
      ? `8-channel silver-gelatin luminance mix (${lrc.bw_r ? `Red ${lrc.bw_r > 0 ? '+' : ''}${lrc.bw_r}` : 'calibrated monochrome'})`
      : `Shifts ${a.colorHarmony || 'color'} toward ${styleWarm >= 0.05 ? 'warm tungsten/amber' : styleWarm <= -0.05 ? 'cool slate/cyan' : 'clean neutral'} (${lrc.cg_sh_s || lrc.cg_hi_s ? 'split-tone shadows/highlights' : 'HSL + vibrance'})`;

    const tonalPlan = `Blacks ${Math.round(Number(sl.bl || 0) * 100)} · Clarity ${Math.round(Number(sl.cy || 0) * 100)}${lrc.grain_amt ? ` · Film grain ${Math.round(lrc.grain_amt)}%` : ''}${lrc.pro_mist ? ` · Pro-Mist ${Math.round(lrc.pro_mist)}%` : ''}`;

    const subjectPlan = a.isPersonSubject
      ? `Detected ${a.subjectClass || 'Person'} (${Math.round((a.subjectRatio || 0.25) * 100)}% frame) → AI subject skin/eye clarity + subtle background depth separation`
      : `Detected ${a.subjectClass || genreLabel} (${Math.round((a.subjectRatio || 0.25) * 100)}% focal) → Layered Subject + Background${a.skyMaskUrl && resolvedGenre === 'landscape' ? ' + Sky' : ''} grading`;

    return {
      fitScore: score,
      lightingPlan,
      colorPlan,
      tonalPlan,
      subjectPlan,
      summaryLine: `${score}% fit · ${a.subjectClass || genreLabel} · ${a.lightingKey || 'Balanced Light'}`,
    };
  }

  // ===== Engine: Applying Style Profiles Non-Destructively with Intensity, Calibration & Batch Reuse =====
  let activeStyleBaseline = null; // Stores pre-style state while dialog is open for live non-compounding intensity previews
  let onCreatorSavedCallback = null;

  function captureBaselineState() {
    if (typeof V === 'undefined' || typeof loaded === 'undefined' || !loaded) return null;
    try {
      return {
        V: JSON.parse(JSON.stringify(V)),
        pts: JSON.parse(JSON.stringify(typeof pts !== 'undefined' ? pts : [[0, 0], [1, 1]])),
        masks: JSON.parse(JSON.stringify(typeof masks !== 'undefined' && Array.isArray(masks) ? masks : [])),
      };
    } catch {
      return null;
    }
  }

  function blendCurvePoints(targetPts, amount, basePts) {
    const startPts = Array.isArray(basePts) && basePts.length >= 2 ? basePts : [[0, 0], [1, 1]];
    if (!Array.isArray(targetPts) || targetPts.length < 2) return JSON.parse(JSON.stringify(startPts));
    if (amount <= 0.001) return JSON.parse(JSON.stringify(startPts));
    const evalCurve = (arr, x) => {
      if (x <= arr[0][0]) return arr[0][1];
      for (let i = 1; i < arr.length; i++) {
        if (x <= arr[i][0]) {
          const span = Math.max(1e-5, arr[i][0] - arr[i - 1][0]);
          const t = (x - arr[i - 1][0]) / span;
          return arr[i - 1][1] + t * (arr[i][1] - arr[i - 1][1]);
        }
      }
      return arr[arr.length - 1][1];
    };
    const xs = [0, 0.25, 0.5, 0.75, 1];
    const out = [];
    let prevY = 0;
    for (const x of xs) {
      const by = evalCurve(startPts, x);
      const ty = evalCurve(targetPts, x);
      const y = clamp(Math.max(prevY, by + (ty - by) * amount), 0, 1);
      prevY = y;
      out.push([x, Math.round(y * 1000) / 1000]);
    }
    return out;
  }

  function isMonochromeStyle(style) {
    if (!style) return false;
    return Boolean(style.lrc?.bw_on) || Number(style.sliders?.sa ?? 0) <= -0.85;
  }

  function buildLayeredAiStyleMasks({ style, resolvedGenre, t, sceneAnalysis, options, startId = 1 }) {
    const opts = Object.assign({ subjectMask: true, bgMask: true }, options || {});
    const genreDef = GENRE_STYLE_MODIFIERS[resolvedGenre] || GENRE_STYLE_MODIFIERS.commercial;
    const mono = isMonochromeStyle(style);
    const outMasks = [];
    let nextId = startId;

    const mkScaledAdj = (tpl, strength) => ({
      ex: Math.round(clamp((tpl.ex || 0) * strength, -2, 2) * 1000) / 1000,
      co: Math.round(clamp((tpl.co || 0) * strength, -0.8, 0.8) * 1000) / 1000,
      sa: mono ? 0 : Math.round(clamp((tpl.sa || 0) * strength, -0.8, 0.8) * 1000) / 1000,
      te: mono ? 0 : Math.round(clamp((tpl.te || 0) * strength, -0.5, 0.5) * 1000) / 1000,
      sh: Math.round(clamp((tpl.sh || 0) * strength, -0.8, 0.8) * 1000) / 1000,
      sp: Math.round(clamp((tpl.sp || 0) * strength, 0, 1) * 1000) / 1000,
      nr: Math.round(clamp((tpl.nr || 0) * strength, 0, 1) * 1000) / 1000,
    });

    const center = sceneAnalysis?.subjectCenter || [0.5, 0.46];
    const radius = sceneAnalysis?.subjectRadius || 0.34;
    const styleTeBias = Number(style?.sliders?.te || 0) * 0.25;
    const styleCoBias = Number(style?.sliders?.co || 0) * 0.2;

    if (opts.subjectMask && t > 0.02) {
      const sTpl = Object.assign({}, genreDef.subjectMask);
      sTpl.co = (sTpl.co || 0) + styleCoBias;
      sTpl.te = (sTpl.te || 0) + styleTeBias * 0.5;
      const useBitmap = Boolean(sceneAnalysis?.subjMaskUrl);
      outMasks.push({
        id: nextId++,
        src: 'aistyle',
        t: useBitmap ? 'br' : 'rad',
        nm: `${sTpl.nm || 'Subject (AI)'}`,
        p: [0.2, 0.5, 0.8, 0.5],
        c: center,
        r: radius,
        f: 0.65,
        inv: 0,
        a: mkScaledAdj(sTpl, t),
        ai: useBitmap ? sceneAnalysis.subjMaskUrl : undefined,
        strokes: [],
        size: 6,
        fe: 0.08,
        ct: 0.1,
        lo: 0.2,
        hi: 0.9,
        col: [0.5, 0.5, 0.5],
        tol: 0.2,
      });
    }

    if (opts.bgMask && t > 0.02) {
      const bTpl = Object.assign({}, genreDef.bgMask);
      bTpl.te = (bTpl.te || 0) - styleTeBias * 0.4;
      const useBitmap = Boolean(sceneAnalysis?.bgMaskUrl);
      outMasks.push({
        id: nextId++,
        src: 'aistyle',
        t: useBitmap ? 'br' : 'rad',
        nm: `${bTpl.nm || 'Background (AI)'}`,
        p: [0.2, 0.5, 0.8, 0.5],
        c: center,
        r: radius,
        f: 0.72,
        inv: useBitmap ? 0 : 1,
        a: mkScaledAdj(bTpl, t),
        ai: useBitmap ? sceneAnalysis.bgMaskUrl : undefined,
        strokes: [],
        size: 6,
        fe: 0.1,
        ct: 0.08,
        lo: 0,
        hi: 0.6,
        col: [0.5, 0.5, 0.5],
        tol: 0.2,
      });
    }

    if (opts.bgMask && t > 0.02 && resolvedGenre === 'landscape' && sceneAnalysis?.skyMaskUrl && genreDef.skyMask) {
      outMasks.push({
        id: nextId++,
        src: 'aistyle',
        t: 'br',
        nm: genreDef.skyMask.nm || 'Sky Grade (AI)',
        p: [0.5, 0, 0.5, 0.52],
        c: [0.5, 0.22],
        r: 0.45,
        f: 0.5,
        inv: 0,
        a: mkScaledAdj(genreDef.skyMask, t),
        ai: sceneAnalysis.skyMaskUrl,
        strokes: [],
        size: 6,
        fe: 0.08,
        ct: 0.12,
        lo: 0.45,
        hi: 1,
        col: [0.5, 0.5, 0.5],
        tol: 0.2,
      });
    }

    return outMasks;
  }

  // Pure calculation engine shared by both Develop UI, Style Studio, and AI Batch Edit
  function computeStyledEditState({
    baseEdit,
    style,
    intensityPct = 80,
    useAutoBase = true,
    autoAiResult = null,
    mode = 'style', // 'style' | 'mystyle'
    sceneOverride = null,
    sceneStore = null,
    genreStyle = 'auto',
    sceneAnalysis = null,
    options = null,
    variationIndex = 0,
  }) {
    const varProf = STYLE_VARIATION_PROFILES[clamp(Number(variationIndex || 0) | 0, 0, STYLE_VARIATION_PROFILES.length - 1)];
    const t = clamp((intensityPct / 100) * (mode === 'style' ? varProf.tScale : 1), 0, 1);
    const execOpts = Object.assign(
      { subjectMask: true, bgMask: true, toneGrade: true, cropSuggest: false, portraitBokeh: true },
      options || {}
    );
    const defaultD = typeof D !== 'undefined' ? D : {};
    const baseV = Object.assign({}, defaultD, (baseEdit && baseEdit.V) || {});
    const basePts = Array.isArray(baseEdit && baseEdit.pts) && baseEdit.pts.length >= 2
      ? JSON.parse(JSON.stringify(baseEdit.pts))
      : [[0, 0], [1, 1]];

    const calibrated = Object.assign({}, baseV);

    if (execOpts.toneGrade && useAutoBase && autoAiResult && autoAiResult.o) {
      const aiObj = autoAiResult.o;
      const aiBlend = mode === 'mystyle' ? t : Math.min(1, t * 0.9);
      for (const k of ['ex', 'co', 'hi', 'sh', 'wh', 'bl', 'te', 'ti', 'vi', 'sp', 'dl', 'dc']) {
        if (typeof aiObj[k] === 'number') {
          const cur = Number(calibrated[k] || 0);
          calibrated[k] = Math.round((cur + (aiObj[k] - cur) * aiBlend) * 1000) / 1000;
        }
      }
    }

    if (mode === 'mystyle') {
      const store = sceneStore || loadSceneStyles();
      const detectedScene = sceneOverride || detectSceneCategory();
      let bucket = store[detectedScene];
      let matchedLabel = SCENE_META[detectedScene]?.label || 'General';
      if (!bucket || bucket.n < 1) {
        const sorted = Object.entries(store).filter(([, b]) => b.n > 0).sort((a, b) => b[1].n - a[1].n);
        if (!sorted.length) {
          return { ok: false, error: 'No personal style edits learned yet. Edit a photo or click "Learn From Current Photo" first.' };
        }
        bucket = sorted[0][1];
        matchedLabel = `${SCENE_META[sorted[0][0]]?.label || 'General'} fallback`;
      }
      const scale = t * Math.min(1, 0.55 + bucket.n / 6);
      const summaryParts = [];
      for (const k of LEARN_KEYS) {
        const avg = (bucket.s[k] || 0) / Math.max(1, bucket.n);
        if (Math.abs(avg) < 0.015) continue;
        const [lo, hi] = SLIDER_BOUNDS[k] || [-1, 1];
        calibrated[k] = Math.round(clamp(Number(calibrated[k] || 0) + avg * scale, lo, hi) * 1000) / 1000;
        summaryParts.push(`${k.toUpperCase()} ${avg > 0 ? '+' : ''}${Math.round(avg * scale * 100)}`);
      }
      return {
        ok: true,
        V: calibrated,
        pts: basePts,
        masks: [],
        detectedScene,
        matchedLabel,
        editCount: bucket.n,
        summaryParts,
      };
    }

    if (!style) return { ok: false, error: 'Choose a creator or editor style first.' };

    const analysis = sceneAnalysis || analyzePhotoForStyle(genreStyle);
    const resolvedGenre = (genreStyle && genreStyle !== 'auto' && GENRE_STYLE_MODIFIERS[genreStyle])
      ? genreStyle
      : (analysis?.resolvedGenre || 'commercial');
    const genreDef = GENRE_STYLE_MODIFIERS[resolvedGenre] || GENRE_STYLE_MODIFIERS.commercial;
    const monoStyle = isMonochromeStyle(style);

    const deltas = Object.assign({}, style.sliders || {});
    for (const [gk, gv] of Object.entries(genreDef.sliders || {})) {
      if (gk === 'sa') continue;
      deltas[gk] = (Number(deltas[gk] || 0)) + Number(gv) * 0.55;
    }
    // Apply controlled variation shaping without overriding monochrome aesthetics
    for (const [vk, vv] of Object.entries(varProf.sliderBias || {})) {
      if (monoStyle && (vk === 'te' || vk === 'ti' || vk === 'sa' || vk === 'vi')) continue;
      deltas[vk] = (Number(deltas[vk] || 0)) + Number(vv);
    }

    const hasBwFilter = Boolean(style.lrc && style.lrc.bw_on);
    let nextPts = basePts;

    if (execOpts.toneGrade) {
      for (const [k, rawVal] of Object.entries(deltas)) {
        if (!(k in SLIDER_BOUNDS)) continue;
        if (k === 'sa' || HSL_KEYS.includes(k)) continue;
        const [lo, hi] = SLIDER_BOUNDS[k];
        const nextVal = Number(calibrated[k] || 0) + Number(rawVal) * t;
        calibrated[k] = Math.round(clamp(nextVal, lo, hi) * 1000) / 1000;
      }

      if (monoStyle) {
        if (hasBwFilter) {
          const curSa = Number(baseV.sa || 0);
          calibrated.sa = Math.round(clamp(curSa + (0 - curSa) * t, -1, 0.85) * 1000) / 1000;
        } else {
          const curSa = Number(baseV.sa || 0);
          calibrated.sa = Math.round(clamp(curSa + (-1 - curSa) * t, -1, 0.85) * 1000) / 1000;
        }
      } else {
        const startSa = Number(baseV.sa || 0) <= -0.75 && t > 0.05 ? 0 : Number(baseV.sa || 0);
        const targetSa = Number(deltas.sa || 0);
        calibrated.sa = Math.round(clamp(startSa + targetSa * t, -1, 0.85) * 1000) / 1000;
      }

      for (const hk of HSL_KEYS) {
        const bVal = Number(baseV[hk] || 0);
        const sVal = Number(deltas[hk] || 0);
        calibrated[hk] = Math.round(clamp(bVal + (sVal - bVal) * t, -1, 1) * 1000) / 1000;
      }

      const rawBaseLrc = baseV.lrc && typeof baseV.lrc === 'object' ? baseV.lrc : {};
      const baseLrc = Object.assign({}, STYLE_LRC_DEFAULTS, rawBaseLrc);
      const targetLrc = Object.assign({}, STYLE_LRC_DEFAULTS, style.lrc || {});
      if (genreDef.lrc) {
        for (const [lk, lv] of Object.entries(genreDef.lrc)) {
          if (lk === 'profile' && !style.lrc?.profile) targetLrc.profile = lv;
          else if (typeof lv === 'number') targetLrc[lk] = clamp((Number(targetLrc[lk] || 0)) + lv, 0, 75);
        }
      }
      targetLrc.grain_amt = clamp(Math.round((targetLrc.grain_amt || 0) * varProf.grainMul), 0, 75);
      targetLrc.pro_mist = clamp(Math.round((targetLrc.pro_mist || 0) * varProf.mistMul), 0, 65);
      targetLrc.halation = clamp(Math.round((targetLrc.halation || 0) * varProf.mistMul), 0, 65);

      const mergedLrc = Object.assign({}, rawBaseLrc, STYLE_LRC_DEFAULTS);
      mergedLrc.profile = t > 0.15 ? (targetLrc.profile || 'standard') : (baseLrc.profile || 'standard');
      mergedLrc.bw_on = t > 0.02 ? (targetLrc.bw_on ? 1 : 0) : (baseLrc.bw_on ? 1 : 0);

      const bwChannels = ['bw_r', 'bw_o', 'bw_y', 'bw_g', 'bw_a', 'bw_b', 'bw_p', 'bw_m'];
      for (const bk of bwChannels) {
        mergedLrc[bk] = Math.round(clamp(Number(baseLrc[bk] || 0) + (Number(targetLrc[bk] || 0) - Number(baseLrc[bk] || 0)) * t, -100, 100));
      }

      const intLrcKeys = [
        'grain_amt', 'halation', 'pro_mist', 'pro_bloom', 'pro_warmth',
        'cg_sh_s', 'cg_sh_l', 'cg_md_s', 'cg_md_l', 'cg_hi_s', 'cg_hi_l', 'cg_gl_s', 'cg_gl_l',
        'cg_bal', 'cg_blnd', 'p_sh', 'p_dk', 'p_lt', 'p_hi',
      ];
      for (const lk of intLrcKeys) {
        const bv = Number(baseLrc[lk] ?? STYLE_LRC_DEFAULTS[lk]);
        const tv = Number(targetLrc[lk] ?? STYLE_LRC_DEFAULTS[lk]);
        mergedLrc[lk] = Math.round(bv + (tv - bv) * t);
      }
      mergedLrc.grain_amt = clamp(mergedLrc.grain_amt, 0, 75);
      mergedLrc.halation = clamp(mergedLrc.halation, 0, 65);
      mergedLrc.pro_mist = clamp(mergedLrc.pro_mist, 0, 65);
      mergedLrc.pro_bloom = clamp(mergedLrc.pro_bloom, 0, 65);
      mergedLrc.pro_warmth = clamp(mergedLrc.pro_warmth, 0, 65);

      for (const hueK of ['cg_sh_h', 'cg_md_h', 'cg_hi_h', 'cg_gl_h']) {
        const satK = hueK.replace('_h', '_s');
        if (Number(targetLrc[satK] || 0) > 0 && t > 0.02) {
          mergedLrc[hueK] = Math.round(Number(targetLrc[hueK] || 0));
        } else {
          mergedLrc[hueK] = Math.round(Number(baseLrc[hueK] || 0));
        }
      }

      for (const ck of ['cal_st', 'cal_rh', 'cal_rs', 'cal_gh', 'cal_gs', 'cal_bh', 'cal_bs']) {
        const bv = Number(baseLrc[ck] || 0);
        const tv = Number(targetLrc[ck] || 0);
        mergedLrc[ck] = Math.round(clamp(bv + (tv - bv) * t, -0.5, 0.5) * 1000) / 1000;
      }

      calibrated.lrc = mergedLrc;
      nextPts = Array.isArray(style.pts) && style.pts.length >= 2
        ? blendCurvePoints(style.pts, t, basePts)
        : basePts;
    }

    if (execOpts.cropSuggest && analysis?.suggestedCrop && t > 0.05) {
      calibrated.cl = Math.round(analysis.suggestedCrop.cl * t * 1000) / 1000;
      calibrated.cr = Math.round(analysis.suggestedCrop.cr * t * 1000) / 1000;
      calibrated.ct = Math.round(analysis.suggestedCrop.ct * t * 1000) / 1000;
      calibrated.cb = Math.round(analysis.suggestedCrop.cb * t * 1000) / 1000;
    }

    const nextStartId = ((baseEdit?.masks || []).reduce((acc, m) => Math.max(acc, m?.id || 0), 0)) + 1;
    const aiMasks = buildLayeredAiStyleMasks({
      style,
      resolvedGenre,
      t: clamp(t * varProf.maskBoost, 0, 1.25),
      sceneAnalysis: analysis,
      options: execOpts,
      startId: nextStartId,
    });

    // Intelligent Portrait Depth Separation: if primary subject is a Person and Subject AI mask is masks[0],
    // enable subtle optical background blur (V.fm = 2) while leaving landscapes/architecture razor sharp.
    let appliedBokehF = 0;
    if (execOpts.portraitBokeh && execOpts.subjectMask && analysis?.isPersonSubject && aiMasks.length && t >= 0.2) {
      const targetAp = Math.round(clamp(4.4 - 1.45 * t + varProf.apBias, 2.2, 5.6) * 10) / 10;
      if (!baseV.ap || baseV.ap > targetAp) {
        calibrated.fm = 2;
        calibrated.ap = targetAp;
        appliedBokehF = targetAp;
      }
    }

    const fit = analyzeEditorAestheticFit(style, analysis, resolvedGenre);

    return {
      ok: true,
      V: calibrated,
      pts: nextPts,
      masks: aiMasks,
      resolvedGenre,
      genreLabel: genreDef.label || resolvedGenre,
      analysis,
      fit,
      appliedBokehF,
      variationIndex: varProf.id,
      variationLabel: varProf.label,
      variationFocus: varProf.focus,
      styleName: style.name,
      monoStyle,
    };
  }

  function renderVariationThumbDataUrl(styledRes) {
    if (typeof SRC === 'undefined' || !SRC || typeof W === 'undefined' || typeof H === 'undefined' || W < 4 || H < 4) {
      return '';
    }
    try {
      const tw = 144;
      const th = Math.max(48, Math.min(112, Math.round((tw * H) / Math.max(1, W))));
      const cv = document.createElement('canvas');
      cv.width = tw;
      cv.height = th;
      const ctx = cv.getContext('2d');
      const im = ctx.createImageData(tw, th);
      const v = styledRes.V || {};
      const kEx = Math.pow(2, v.ex || 0);
      const gr = 1 + 0.3 * (v.te || 0);
      const gg = 1 - 0.3 * (v.ti || 0);
      const gb = 1 - 0.3 * (v.te || 0);
      const lo = -(v.bl || 0) * 0.15;
      const up = 1 - (v.wh || 0) * 0.2;
      const span = Math.max(0.1, up - lo);
      const cf = 1 + (v.co || 0) * 0.5;
      const sa = 1 + (v.sa || 0);
      const vi = v.vi || 0;
      const shd = v.sh || 0;
      const hi = v.hi || 0;
      const mono = Boolean(v.lrc && v.lrc.bw_on);
      const cx = styledRes.analysis?.subjectCenter?.[0] ?? 0.5;
      const cy = styledRes.analysis?.subjectCenter?.[1] ?? 0.46;
      const vg = Number(v.vg || 0);
      const enc = (x) => {
        const c = x > 0 ? x : 0;
        return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      };
      for (let y = 0; y < th; y++) {
        const ny = (y + 0.5) / th;
        const sy = Math.min(H - 1, Math.floor(((y + 0.5) * H) / th));
        for (let x = 0; x < tw; x++) {
          const nx = (x + 0.5) / tw;
          const sx = Math.min(W - 1, Math.floor(((x + 0.5) * W) / tw));
          const si = (sy * W + sx) * 4;
          let r = enc(SRC[si] * kEx * gr);
          let g = enc(SRC[si + 1] * kEx * gg);
          let b = enc(SRC[si + 2] * kEx * gb);
          const l = clamp(0.2126 * r + 0.7152 * g + 0.0722 * b, 0, 1);
          const adj = shd * 0.35 * Math.pow(1 - l, 3) + hi * 0.35 * l * l * l;
          r = ((r + adj) - lo) / span;
          g = ((g + adj) - lo) / span;
          b = ((b + adj) - lo) / span;
          r = 0.5 + (r - 0.5) * cf;
          g = 0.5 + (g - 0.5) * cf;
          b = 0.5 + (b - 0.5) * cf;
          const gl = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (mono) {
            r = g = b = gl;
          } else {
            const m0 = Math.max(r, g, b) - Math.min(r, g, b);
            const f = sa * (1 + vi * (1 - m0));
            r = gl + (r - gl) * f;
            g = gl + (g - gl) * f;
            b = gl + (b - gl) * f;
          }
          if (vg < -0.01) {
            const dist = Math.hypot((nx - cx) * 1.15, (ny - cy) * 1.15);
            const vf = clamp(1 + vg * clamp((dist - 0.35) * 1.35, 0, 1), 0.35, 1.1);
            r *= vf; g *= vf; b *= vf;
          }
          const pi = (y * tw + x) * 4;
          im.data[pi] = Math.round(clamp(r, 0, 1) * 255);
          im.data[pi + 1] = Math.round(clamp(g, 0, 1) * 255);
          im.data[pi + 2] = Math.round(clamp(b, 0, 1) * 255);
          im.data[pi + 3] = 255;
        }
      }
      ctx.putImageData(im, 0, 0);
      return cv.toDataURL('image/jpeg', 0.8);
    } catch {
      return '';
    }
  }

  function getActiveStyleOptions() {
    const genreSel = dlgEl?.querySelector('#sg-ss-genre') || document.getElementById('baistylestyle');
    const subjEl = dlgEl?.querySelector('#sg-ss-opt-subj') || document.getElementById('baistylesubject');
    const bgEl = dlgEl?.querySelector('#sg-ss-opt-bg') || document.getElementById('baistylebg');
    const toneEl = dlgEl?.querySelector('#sg-ss-opt-tone') || document.getElementById('baistyletone');
    const cropEl = dlgEl?.querySelector('#sg-ss-opt-crop') || document.getElementById('baistylecrop');
    const bokehEl = dlgEl?.querySelector('#sg-ss-opt-bokeh') || document.getElementById('baistylebokeh');
    return {
      genreStyle: (genreSel && genreSel.value) || 'auto',
      options: {
        subjectMask: subjEl ? !!subjEl.checked : true,
        bgMask: bgEl ? !!bgEl.checked : true,
        toneGrade: toneEl ? !!toneEl.checked : true,
        cropSuggest: cropEl ? !!cropEl.checked : false,
        portraitBokeh: bokehEl ? !!bokehEl.checked : true,
      },
    };
  }

  function buildStudioVariations(style, count = activeVariationCount) {
    if (!style || typeof loaded === 'undefined' || !loaded) return [];
    if (!activeStyleBaseline) {
      activeStyleBaseline = captureBaselineState();
    }
    const baseState = activeStyleBaseline || { V: JSON.parse(JSON.stringify(V)), pts: [[0, 0], [1, 1]], masks: [] };
    const { genreStyle, options } = getActiveStyleOptions();
    const sceneAnalysis = analyzePhotoForStyle(genreStyle);
    let aiRes = null;
    if (useAutoBase && options.toneGrade && typeof autoAI === 'function') {
      try { aiRes = autoAI(); } catch {}
    }
    const nVars = clamp(Number(count || 1) | 0, 1, 4);
    const vars = [];
    for (let vi = 0; vi < nVars; vi++) {
      const res = computeStyledEditState({
        baseEdit: baseState,
        style,
        intensityPct: activeIntensity,
        useAutoBase,
        autoAiResult: aiRes,
        mode: 'style',
        genreStyle,
        sceneAnalysis,
        options,
        variationIndex: vi,
      });
      if (res.ok) {
        res.thumbUrl = renderVariationThumbDataUrl(res);
        vars.push(res);
      }
    }
    generatedVariations = vars;
    return vars;
  }

  function applyComputedStateToCanvas(res, style, commitUndo = true) {
    if (!res || !res.ok || typeof V === 'undefined') return false;
    const baseState = activeStyleBaseline || { V: JSON.parse(JSON.stringify(V)), pts: [[0, 0], [1, 1]], masks: [] };
    const { options } = getActiveStyleOptions();

    Object.assign(V, res.V);
    if (typeof pts !== 'undefined' && Array.isArray(pts)) {
      pts.splice(0, pts.length, ...res.pts);
    }
    if (typeof masks !== 'undefined' && Array.isArray(masks)) {
      const keptManual = (baseState.masks || []).filter((m) => m && m.src !== 'aistyle' && !/\(AI\)$/.test(m.nm || ''));
      const merged = keptManual.map((m) => JSON.parse(JSON.stringify(m)));
      let maxId = merged.reduce((acc, m) => Math.max(acc, m.id || 0), typeof mid !== 'undefined' ? mid : 0);
      for (const nm of res.masks || []) {
        if (merged.length >= 4) break;
        merged.push(Object.assign({}, JSON.parse(JSON.stringify(nm)), { id: ++maxId }));
      }
      if (typeof mid !== 'undefined') mid = maxId;
      masks.splice(0, masks.length, ...merged);
      if (typeof sel !== 'undefined') sel = masks.length ? masks.length - 1 : -1;
      for (const m of masks) {
        if (m.t === 'br' && typeof renderBrush === 'function') renderBrush(m);
      }
      if (typeof brushDirty !== 'undefined') brushDirty = true;
    }

    if (typeof dnDirty !== 'undefined') dnDirty = true;
    if (typeof nDirty !== 'undefined') nDirty = true;
    if (typeof window.sync === 'function') window.sync();
    if (typeof window.ui === 'function') window.ui();
    if (typeof window.drawCurve === 'function') window.drawCurve();
    if (typeof window.draw === 'function') window.draw();
    if (commitUndo && typeof window.push === 'function') window.push();
    window.dispatchEvent(new CustomEvent('stpro:render-updated'));

    const layerSummary = [
      options.subjectMask ? 'Subject Mask' : null,
      res.appliedBokehF ? `Bokeh f/${res.appliedBokehF}` : null,
      options.bgMask ? 'Background Grade' : null,
      options.toneGrade ? 'Color & Tone' : null,
      options.cropSuggest ? 'Smart Crop' : null,
    ].filter(Boolean).join(' + ');

    const readoutEl = dlgEl?.querySelector('#sg-ss-scene-readout');
    if (readoutEl) {
      readoutEl.textContent = `${res.genreLabel} (${Math.round((res.analysis?.subjectRatio || 0.25) * 100)}% subject) · ${res.variationLabel || 'Applied'}: ${layerSummary || 'None'}`;
    }

    if (typeof st !== 'undefined' && st) {
      st.textContent = `Applied ${style.name} · ${res.variationLabel || res.genreLabel} (${Math.round(activeIntensity)}%: ${layerSummary}). Ctrl+Z undoes.`;
    }
    notifyUser(`Applied ${style.name} (${res.variationLabel || res.genreLabel})`);
    return true;
  }

  function applyStyleProfile(style, intensityPct = 80, useAutoBase = true, commitUndo = true, variationIndex = activeVariationIdx) {
    if (typeof loaded === 'undefined' || !loaded || typeof V === 'undefined') {
      notifyUser('Open a photo in Develop first to apply a creator style.');
      return false;
    }
    activeIntensity = intensityPct;
    if (!activeStyleBaseline) {
      activeStyleBaseline = captureBaselineState();
    }
    const baseState = activeStyleBaseline || { V: JSON.parse(JSON.stringify(V)), pts: [[0, 0], [1, 1]], masks: [] };
    const { genreStyle, options } = getActiveStyleOptions();
    const sceneAnalysis = analyzePhotoForStyle(genreStyle);

    let aiRes = null;
    if (useAutoBase && options.toneGrade && typeof autoAI === 'function') {
      try { aiRes = autoAI(); } catch {}
    }

    const res = computeStyledEditState({
      baseEdit: baseState,
      style,
      intensityPct,
      useAutoBase,
      autoAiResult: aiRes,
      mode: 'style',
      genreStyle,
      sceneAnalysis,
      options,
      variationIndex,
    });
    if (!res.ok) return false;
    return applyComputedStateToCanvas(res, style, commitUndo);
  }

  function applyScenePersonalStyle(intensityPct = 85, interactiveToast = true) {
    if (typeof loaded === 'undefined' || !loaded || typeof V === 'undefined') {
      if (interactiveToast) notifyUser('Open a photo in Develop first.');
      return false;
    }
    const res = computeStyledEditState({
      baseEdit: { V, pts: typeof pts !== 'undefined' ? pts : [[0, 0], [1, 1]] },
      intensityPct,
      useAutoBase: false,
      mode: 'mystyle',
    });
    if (!res.ok) {
      if (interactiveToast) notifyUser(res.error);
      return false;
    }

    Object.assign(V, res.V);
    if (typeof window.sync === 'function') window.sync();
    if (typeof window.draw === 'function') window.draw();
    if (typeof window.push === 'function') window.push();
    window.dispatchEvent(new CustomEvent('stpro:render-updated'));

    const summary = `My Style (${res.matchedLabel}, ${res.editCount} edits): ${res.summaryParts.slice(0, 4).join(' · ') || 'subtle calibration'}`;
    if (typeof cmm !== 'undefined' && cmm) cmm.textContent = summary + '. Ctrl+Z undoes.';
    if (typeof st !== 'undefined' && st) st.textContent = summary + '. Ctrl+Z undoes.';
    if (interactiveToast) notifyUser(summary);
    return true;
  }

  function notifyUser(msg) {
    if (window.SG_STUDIO_PRO && typeof window.SG_STUDIO_PRO.showToast === 'function') {
      window.SG_STUDIO_PRO.showToast(msg, 2600);
    } else if (typeof st !== 'undefined' && st) {
      st.textContent = msg;
    }
  }

  // ===== Dialog & Interactive UI =====
  let dlgEl = null;
  let activeTab = 'roster'; // 'roster' | 'add' | 'mystyle' | 'community'
  let activeCategory = 'All';
  let activeIntensity = 80;
  let useAutoBase = true;
  let selectedStyleId = null;
  let activeVariationCount = 3; // User-controlled 1..4 variations
  let activeVariationIdx = 0;
  let generatedVariations = [];
  let addSubMode = 'name'; // 'name' | 'link'
  let draftCreator = null;
  let editingCreatorId = null;

  function getAllRosterStyles() {
    const customs = loadCustomCreators().map((c) => Object.assign({}, c, { isCustom: true, genreTag: 'My Creators' }));
    const comm = loadCommunityImported().map((c) => Object.assign({}, c, { isCustom: true, genreTag: 'Community' }));
    const combined = [...customs, ...FAMOUS_EDITORS, ...COMMUNITY_DNA_PACKS, ...comm];
    const seen = new Set();
    return combined.filter((s) => {
      if (!s || !s.id || seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }

  function getStyleById(id) {
    if (!id) return null;
    return getAllRosterStyles().find((s) => s.id === id) || null;
  }

  function summarizeSceneStyles() {
    const store = loadSceneStyles();
    const total = Object.values(store).reduce((a, b) => a + (b.n || 0), 0);
    const byScene = Object.entries(store)
      .filter(([, b]) => b.n > 0)
      .map(([k, b]) => `${SCENE_META[k]?.label || k} (${b.n})`);
    return { total, byScene, store };
  }

  function populateStyleSelect(selectEl, preserveValue) {
    if (!selectEl) return;
    const prev = preserveValue ?? selectEl.value;
    const customs = loadCustomCreators();
    const commImported = loadCommunityImported();
    const optHtml = (s) => `<option value="${escHtml(s.id)}">${escHtml(s.name)} — ${escHtml(s.category)}</option>`;
    let html = '';
    if (customs.length) {
      html += `<optgroup label="My Custom Creators">${customs.map(optHtml).join('')}</optgroup>`;
    }
    html += `<optgroup label="Famous Photographers & Colorists">${FAMOUS_EDITORS.map(optHtml).join('')}</optgroup>`;
    html += `<optgroup label="Community Style DNA">${[...COMMUNITY_DNA_PACKS, ...commImported].map(optHtml).join('')}</optgroup>`;
    selectEl.innerHTML = html;
    if (prev && [...selectEl.options].some((o) => o.value === prev)) {
      selectEl.value = prev;
    } else if (selectEl.options.length) {
      selectEl.selectedIndex = 0;
    }
  }

  function ensureDialog() {
    if (dlgEl) return dlgEl;
    dlgEl = document.createElement('dialog');
    dlgEl.id = 'sg-style-studio-dlg';
    dlgEl.setAttribute('aria-labelledby', 'sg-ss-heading');
    dlgEl.innerHTML = `
      <div class="sg-ss-shell">
        <div class="sg-ss-head">
          <div class="sg-ss-head-left">
            <div class="sg-ss-head-title-row">
              <h3 class="sg-ss-title" id="sg-ss-heading">AI Auto Edit · Style Studio</h3>
              <span class="sg-eng-badge" id="sg-ss-eng-badge" data-eng="builtin" title="Runs directly out-of-the-box offline with no model download">Built-in Engine (Offline · Ready)</span>
            </div>
            <div class="sg-ss-sub" id="sg-ss-sub">Editor technique &amp; lighting analysis · Aesthetic fit matching · Multi-variation picker · Layered AI masks</div>
            <div id="sg-ss-eng-bar"></div>
          </div>
          <button type="button" class="sg-ss-close" id="sg-ss-close" aria-label="Close AI Style Studio">&times;</button>
        </div>
        <div class="sg-ss-tabs" role="tablist">
          <button type="button" class="sg-ss-tab on" data-ss-tab="roster">Famous Editors</button>
          <button type="button" class="sg-ss-tab" data-ss-tab="add">+ Add Your...</button>
          <button type="button" class="sg-ss-tab" data-ss-tab="mystyle">My Style (Scene)</button>
          <button type="button" class="sg-ss-tab" data-ss-tab="community">Community Style DNA</button>
        </div>
        <div class="sg-ss-body" id="sg-ss-body"></div>
        <div class="sg-ss-foot" style="flex-direction:column;align-items:stretch;gap:8px">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px">
            <label style="display:inline-flex;align-items:center;gap:6px;margin:0;font-size:12px">
              <span>Style / Genre</span>
              <select id="sg-ss-genre" style="margin:0"><option value="auto">Auto-Detect Scene</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="wildlife">Wildlife</option><option value="street">Street &amp; Night</option><option value="wedding">Wedding</option><option value="moody">Moody Editorial</option><option value="commercial">Commercial / Studio</option><option value="cinematic">Cinematic</option></select>
            </label>
            <label style="display:inline-flex;align-items:center;gap:5px;margin:0;font-size:12px"><input type="checkbox" id="sg-ss-opt-subj" checked> Subject / Detail Mask</label>
            <label style="display:inline-flex;align-items:center;gap:5px;margin:0;font-size:12px"><input type="checkbox" id="sg-ss-opt-bokeh" checked> Portrait Depth Blur</label>
            <label style="display:inline-flex;align-items:center;gap:5px;margin:0;font-size:12px"><input type="checkbox" id="sg-ss-opt-bg" checked> Background Grade</label>
            <label style="display:inline-flex;align-items:center;gap:5px;margin:0;font-size:12px"><input type="checkbox" id="sg-ss-opt-tone" checked> Color &amp; Tone</label>
            <label style="display:inline-flex;align-items:center;gap:5px;margin:0;font-size:12px"><input type="checkbox" id="sg-ss-opt-crop"> Crop Suggestion</label>
            <span id="sg-ss-scene-readout" class="muted" style="font-size:11.5px;margin-left:auto">Built-in subject, lighting &amp; aesthetic engine ready</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px">
            <div class="sg-ss-var-controls">
              <span>Variations</span>
              <div class="sg-ss-var-seg" id="sg-ss-var-seg" role="group" aria-label="Number of variations">
                <button type="button" data-vars="1">1</button>
                <button type="button" data-vars="2">2</button>
                <button type="button" class="on" data-vars="3">3</button>
                <button type="button" data-vars="4">4</button>
              </div>
            </div>
            <label class="sg-ss-intensity">
              <span>Intensity</span>
              <input type="range" id="sg-ss-intensity" min="0" max="100" step="1" value="80" aria-label="Style intensity">
              <output id="sg-ss-intensity-out">80%</output>
            </label>
            <label class="sg-ss-auto-check">
              <input type="checkbox" id="sg-ss-autobase" checked>
              <span>Auto AI tone calibration base</span>
            </label>
            <span style="flex:1"></span>
            <button type="button" class="sg-ss-btn-ghost" id="sg-ss-before-btn">Hold / Toggle Before</button>
            <button type="button" class="sg-ss-btn-ghost" id="sg-ss-reset-preview">Reset Preview</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(dlgEl);
    if (window.sgAiEngine && typeof window.sgAiEngine.mount === 'function') {
      window.sgAiEngine.mount(dlgEl.querySelector('#sg-ss-eng-bar'), 'style_studio', {
        compact: true,
        externalBadgeEl: 'sg-ss-eng-badge',
      });
    }

    dlgEl.querySelector('#sg-ss-close').addEventListener('click', () => {
      activeStyleBaseline = null;
      dlgEl.close();
    });
    dlgEl.addEventListener('close', () => {
      activeStyleBaseline = null;
    });

    dlgEl.querySelectorAll('.sg-ss-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.ssTab;
        renderStudioBody();
      });
    });

    dlgEl.querySelectorAll('[data-vars]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeVariationCount = Number(btn.dataset.vars) || 1;
        dlgEl.querySelectorAll('[data-vars]').forEach((b) => b.classList.toggle('on', Number(b.dataset.vars) === activeVariationCount));
        if (selectedStyleId && typeof loaded !== 'undefined' && loaded) {
          const found = [...getAllRosterStyles(), ...COMMUNITY_DNA_PACKS].find((s) => s.id === selectedStyleId);
          if (found) {
            activeVariationIdx = Math.min(activeVariationIdx, activeVariationCount - 1);
            buildStudioVariations(found, activeVariationCount);
          }
        }
        renderStudioBody();
      });
    });

    const syncOptPairs = [
      ['#sg-ss-genre', '#baistylestyle', 'value'],
      ['#sg-ss-opt-subj', '#baistylesubject', 'checked'],
      ['#sg-ss-opt-bokeh', '#baistylebokeh', 'checked'],
      ['#sg-ss-opt-bg', '#baistylebg', 'checked'],
      ['#sg-ss-opt-tone', '#baistyletone', 'checked'],
      ['#sg-ss-opt-crop', '#baistylecrop', 'checked'],
    ];
    for (const [ssSel, baiSel, prop] of syncOptPairs) {
      const a = dlgEl.querySelector(ssSel);
      const b = document.querySelector(baiSel);
      if (a && b) a[prop] = b[prop];
      if (a) {
        a.addEventListener('change', () => {
          if (b) b[prop] = a[prop];
          if (selectedStyleId && typeof loaded !== 'undefined' && loaded) {
            const found = [...getAllRosterStyles(), ...COMMUNITY_DNA_PACKS].find((s) => s.id === selectedStyleId);
            if (found) {
              buildStudioVariations(found, activeVariationCount);
              applyStyleProfile(found, activeIntensity, useAutoBase, true, activeVariationIdx);
            }
          }
          renderStudioBody();
        });
      }
    }

    const intRange = dlgEl.querySelector('#sg-ss-intensity');
    const intOut = dlgEl.querySelector('#sg-ss-intensity-out');
    intRange.addEventListener('input', () => {
      activeIntensity = Number(intRange.value);
      intOut.textContent = activeIntensity + '%';
      if (selectedStyleId && typeof loaded !== 'undefined' && loaded) {
        const found = [...getAllRosterStyles(), ...COMMUNITY_DNA_PACKS].find((s) => s.id === selectedStyleId);
        if (found) applyStyleProfile(found, activeIntensity, useAutoBase, false, activeVariationIdx);
      }
    });
    intRange.addEventListener('change', () => {
      if (selectedStyleId && typeof loaded !== 'undefined' && loaded) {
        const found = [...getAllRosterStyles(), ...COMMUNITY_DNA_PACKS].find((s) => s.id === selectedStyleId);
        if (found) buildStudioVariations(found, activeVariationCount);
        if (typeof window.push === 'function') window.push();
        renderStudioBody();
      }
    });

    const autoChk = dlgEl.querySelector('#sg-ss-autobase');
    autoChk.addEventListener('change', () => {
      useAutoBase = autoChk.checked;
      if (selectedStyleId && typeof loaded !== 'undefined' && loaded) {
        const found = [...getAllRosterStyles(), ...COMMUNITY_DNA_PACKS].find((s) => s.id === selectedStyleId);
        if (found) {
          buildStudioVariations(found, activeVariationCount);
          applyStyleProfile(found, activeIntensity, useAutoBase, true, activeVariationIdx);
        }
      }
      renderStudioBody();
    });

    const beforeBtn = dlgEl.querySelector('#sg-ss-before-btn');
    beforeBtn.addEventListener('click', () => {
      const bfEl = document.getElementById('bf');
      if (!bfEl) return;
      bfEl.checked = !bfEl.checked;
      beforeBtn.textContent = bfEl.checked ? 'Showing Before (Click for After)' : 'Hold / Toggle Before';
      beforeBtn.classList.toggle('sg-ss-btn-primary', bfEl.checked);
      if (typeof window.draw === 'function') window.draw();
    });

    dlgEl.querySelector('#sg-ss-reset-preview').addEventListener('click', () => {
      if (activeStyleBaseline && typeof V !== 'undefined') {
        Object.assign(V, JSON.parse(JSON.stringify(activeStyleBaseline.V)));
        if (typeof pts !== 'undefined' && Array.isArray(pts) && Array.isArray(activeStyleBaseline.pts)) {
          pts.splice(0, pts.length, ...JSON.parse(JSON.stringify(activeStyleBaseline.pts)));
        }
        if (typeof masks !== 'undefined' && Array.isArray(masks) && Array.isArray(activeStyleBaseline.masks)) {
          masks.splice(0, masks.length, ...JSON.parse(JSON.stringify(activeStyleBaseline.masks)));
          if (typeof sel !== 'undefined') sel = masks.length ? masks.length - 1 : -1;
          for (const m of masks) {
            if (m.t === 'br' && typeof renderBrush === 'function') renderBrush(m);
          }
          if (typeof brushDirty !== 'undefined') brushDirty = true;
        }
        selectedStyleId = null;
        generatedVariations = [];
        activeVariationIdx = 0;
        if (typeof window.sync === 'function') window.sync();
        if (typeof window.ui === 'function') window.ui();
        if (typeof window.drawCurve === 'function') window.drawCurve();
        if (typeof window.draw === 'function') window.draw();
        if (typeof window.push === 'function') window.push();
        renderStudioBody();
        notifyUser('Restored photo to pre-studio state.');
      }
    });

    return dlgEl;
  }

  function drawMiniCurve(canvas, ptsArr) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo((w * i) / 4, 0); ctx.lineTo((w * i) / 4, h);
      ctx.moveTo(0, (h * i) / 4); ctx.lineTo(w, (h * i) / 4);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.setLineDash([3, 3]);
    ctx.moveTo(0, h); ctx.lineTo(w, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    const ptsList = Array.isArray(ptsArr) && ptsArr.length >= 2 ? ptsArr : [[0, 0], [1, 1]];
    ctx.beginPath();
    ctx.strokeStyle = '#3dd6ff';
    ctx.lineWidth = 2;
    ptsList.forEach(([px, py], i) => {
      const cx = clamp(px, 0, 1) * w;
      const cy = (1 - clamp(py, 0, 1)) * h;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
  }

  function renderStyleCardHtml(style, allowManage = false) {
    const isSel = selectedStyleId === style.id;
    const swHtml = (style.palette || ['#1f2937', '#475569', '#94a3b8', '#cbd5e1', '#f8fafc'])
      .slice(0, 5)
      .map((hex) => `<span style="background:${escHtml(hex)}" title="${escHtml(hex)}"></span>`)
      .join('');
    const grain = style.lrc?.grain_amt ?? 0;
    const summaryMeta = `${escHtml(style.category)} · ${escHtml(style.sourceLabel || 'Signature Grade')} · Grain ${Math.round(grain)}%`;
    const btnTxt = activeVariationCount > 1 ? `Generate ${activeVariationCount} Options` : `Apply (${activeIntensity}%)`;
    return `
      <div class="sg-ss-card ${isSel ? 'on' : ''}" data-style-id="${escHtml(style.id)}">
        <div class="sg-ss-card-top">
          <div>
            <div class="sg-ss-card-title">${escHtml(style.name)}</div>
            <div class="sg-ss-card-meta">${summaryMeta}</div>
          </div>
        </div>
        <div class="sg-ss-swatch-strip">${swHtml}</div>
        <p class="sg-ss-card-desc">${escHtml(style.rationale || '')}</p>
        <div class="sg-ss-card-actions">
          <button type="button" class="sg-ss-btn-primary" data-apply-style="${escHtml(style.id)}">${btnTxt}</button>
          <button type="button" class="sg-ss-btn-ghost" data-export-style="${escHtml(style.id)}">Share DNA</button>
          ${allowManage ? `<button type="button" class="sg-ss-btn-ghost" data-edit-creator="${escHtml(style.id)}">Refine</button><button type="button" class="sg-ss-btn-danger" data-del-creator="${escHtml(style.id)}">Delete</button>` : ''}
        </div>
      </div>
    `;
  }

  function renderAnalysisAndVariationsHtml(activeStyle) {
    const hasPhoto = typeof loaded !== 'undefined' && loaded;
    if (!hasPhoto) {
      return `
        <div class="sg-ss-analysis-card">
          <div class="sg-ss-analysis-top">
            <b>Deep Photo &amp; Editor Aesthetic Analyzer</b>
            <span class="muted">Open a photo in Develop to inspect subject, lighting, contrast, color harmony &amp; generate ${activeVariationCount} variations.</span>
          </div>
        </div>
      `;
    }
    const { genreStyle } = getActiveStyleOptions();
    const sceneAnalysis = analyzePhotoForStyle(genreStyle);
    const targetStyle = activeStyle || getAllRosterStyles()[0];
    const fit = analyzeEditorAestheticFit(targetStyle, sceneAnalysis, sceneAnalysis.resolvedGenre);
    const varsHtml = activeStyle && generatedVariations.length ? `
      <div class="sg-ss-var-strip" id="sg-ss-var-strip">
        <div class="sg-ss-var-head">
          <div><b>${escHtml(activeStyle.name)}</b> · ${generatedVariations.length} Tailored Variation${generatedVariations.length > 1 ? 's' : ''} (Click to preview &amp; pick the best result)</div>
          <span class="muted" style="font-size:11px">Non-destructive · Instant switch</span>
        </div>
        <div class="sg-ss-var-grid">
          ${generatedVariations.map((vr, idx) => `
            <button type="button" class="sg-ss-var-card ${idx === activeVariationIdx ? 'on' : ''}" data-pick-var="${idx}">
              ${vr.thumbUrl ? `<img class="sg-ss-var-thumb" src="${vr.thumbUrl}" alt="${escHtml(vr.variationLabel)}">` : ''}
              <div class="sg-ss-var-title">
                <span>Option ${idx + 1}: ${escHtml(vr.variationLabel)}</span>
                ${vr.appliedBokehF ? `<span style="color:#7dd3fc;font-size:10.5px">f/${vr.appliedBokehF}</span>` : ''}
              </div>
              <div class="sg-ss-var-desc">${escHtml(vr.variationFocus)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    ` : '';

    return `
      <div class="sg-ss-analysis-card" id="sg-ss-analysis-banner">
        <div class="sg-ss-analysis-top">
          <div><b>Photo Readout:</b> ${escHtml(sceneAnalysis.subjectClass)} · ${escHtml(sceneAnalysis.lightingKey)} · ${escHtml(sceneAnalysis.colorHarmony)}</div>
          <span class="sg-ss-fit-score">${activeStyle ? `${escHtml(activeStyle.name)} Fit: ${fit.fitScore}%` : `Candidate Fit (${escHtml(targetStyle.name)}): ${fit.fitScore}%`}</span>
        </div>
        <div class="sg-ss-analysis-grid">
          <div class="sg-ss-analysis-item"><b>Lighting &amp; Contrast</b>${escHtml(fit.lightingPlan)}</div>
          <div class="sg-ss-analysis-item"><b>Color Harmony</b>${escHtml(fit.colorPlan)}</div>
          <div class="sg-ss-analysis-item"><b>Tonal Roll-off &amp; Finish</b>${escHtml(fit.tonalPlan)}</div>
          <div class="sg-ss-analysis-item"><b>Subject &amp; Depth Plan</b>${escHtml(fit.subjectPlan)}</div>
        </div>
      </div>
      ${varsHtml}
    `;
  }

  function renderStudioBody() {
    if (!dlgEl) return;
    dlgEl.querySelectorAll('.sg-ss-tab').forEach((b) => {
      b.classList.toggle('on', b.dataset.ssTab === activeTab);
    });
    const body = dlgEl.querySelector('#sg-ss-body');

    if (activeTab === 'roster') {
      const customs = loadCustomCreators().map((c) => Object.assign({}, c, { isCustom: true, genreTag: 'My Creators' }));
      const comm = loadCommunityImported().map((c) => Object.assign({}, c, { isCustom: true, genreTag: 'Community' }));
      const all = [...customs, ...FAMOUS_EDITORS, ...comm];
      const cats = ['All', 'My Creators', 'Portrait', 'Cinema', 'Landscape', 'Street & Night', 'Monochrome'];
      const filtered = activeCategory === 'All'
        ? all
        : all.filter((s) => s.category === activeCategory || s.genreTag === activeCategory || (activeCategory === 'My Creators' && s.isCustom));
      const activeStyleObj = selectedStyleId ? all.find((x) => x.id === selectedStyleId) || getStyleById(selectedStyleId) : null;

      body.innerHTML = `
        <div class="sg-ss-toolbar">
          <div class="sg-ss-filter-row">
            ${cats.map((c) => `<button type="button" class="sg-ss-fbtn ${activeCategory === c ? 'on' : ''}" data-cat="${escHtml(c)}">${escHtml(c)}</button>`).join('')}
          </div>
          <button type="button" class="sg-ss-btn-primary" id="sg-ss-go-add">+ Add Your Creator / Editor</button>
        </div>
        ${renderAnalysisAndVariationsHtml(activeStyleObj)}
        <div class="sg-ss-grid">
          ${filtered.length
            ? filtered.map((s) => renderStyleCardHtml(s, Boolean(s.isCustom))).join('')
            : `<div class="sg-ay-panel"><p class="sg-ss-card-desc">No custom creators saved in this filter yet. Click <b>+ Add Your Creator / Editor</b> to learn one by name, link, or video clip.</p></div>`}
        </div>
      `;

      body.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCategory = btn.dataset.cat;
          renderStudioBody();
        });
      });
      body.querySelector('#sg-ss-go-add')?.addEventListener('click', () => {
        activeTab = 'add';
        renderStudioBody();
      });
      body.querySelectorAll('[data-pick-var]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const vi = Number(btn.dataset.pickVar) || 0;
          activeVariationIdx = vi;
          const vr = generatedVariations[vi];
          if (vr && activeStyleObj) {
            applyComputedStateToCanvas(vr, activeStyleObj, true);
            renderStudioBody();
          }
        });
      });
      wireCardButtons(body, all);
      return;
    }

    if (activeTab === 'add') {
      renderAddCreatorTab(body);
      return;
    }

    if (activeTab === 'mystyle') {
      renderMyStyleTab(body);
      return;
    }

    if (activeTab === 'community') {
      renderCommunityTab(body);
    }
  }

  function wireCardButtons(container, pool) {
    container.querySelectorAll('[data-apply-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.applyStyle;
        const stObj = pool.find((x) => x.id === sid);
        if (!stObj) return;
        const applyNow = () => {
          selectedStyleId = sid;
          activeVariationIdx = 0;
          const vars = buildStudioVariations(stObj, activeVariationCount);
          if (vars.length) {
            applyComputedStateToCanvas(vars[0], stObj, true);
          } else {
            applyStyleProfile(stObj, activeIntensity, useAutoBase, true, 0);
          }
          renderStudioBody();
          const engApi = window.sgAiEngine;
          const ev = engApi ? engApi.evaluate('style_studio') : null;
          if (ev && ev.resolved !== 'builtin' && ev.canRun && typeof curId !== 'undefined' && curId && typeof loaded !== 'undefined' && loaded) {
            const readoutEl = dlgEl?.querySelector('#sg-ss-scene-readout');
            const cEl = document.getElementById('c');
            let previewDataUrl = '';
            if (cEl && cEl.width > 10) {
              const tc = document.createElement('canvas');
              const sc = Math.min(1, 360 / Math.max(cEl.width, cEl.height));
              tc.width = Math.max(64, Math.round(cEl.width * sc));
              tc.height = Math.max(64, Math.round(cEl.height * sc));
              tc.getContext('2d').drawImage(cEl, 0, 0, tc.width, tc.height);
              previewDataUrl = tc.toDataURL('image/jpeg', 0.78);
            }
            if (readoutEl) readoutEl.textContent = `Requesting ${engApi.ENGINE_LABELS[ev.resolved] || ev.resolved} aesthetic notes...`;
            fetch('/api/ai/art-director', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.assign({ photoId: curId, previewDataUrl, styleName: stObj.name }, engApi.getRequestPayload('style_studio'))),
            })
              .then((r) => r.json().catch(() => ({})))
              .then((j) => {
                if (readoutEl && j && j.critique) {
                  readoutEl.textContent = `${engApi.ENGINE_LABELS[ev.resolved] || ev.resolved}: ${String(j.critique).slice(0, 110)}`;
                }
              })
              .catch(() => {});
          }
        };
        if (window.sgAiEngine) {
          const chk = window.sgAiEngine.ensureReady('style_studio', {
            toolName: 'AI Style Studio',
            allowBuiltinFallback: true,
            onUseBuiltin: applyNow,
            onRetry: applyNow,
          });
          if (!chk.ok) return;
        }
        applyNow();
      });
    });
    container.querySelectorAll('[data-export-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.exportStyle;
        const stObj = pool.find((x) => x.id === sid);
        if (!stObj) return;
        const payload = {
          photoriumStyleDNA: 1,
          name: stObj.name,
          category: stObj.category,
          rationale: stObj.rationale,
          palette: stObj.palette,
          sliders: stObj.sliders,
          pts: stObj.pts,
          lrc: stObj.lrc,
        };
        activeTab = 'community';
        renderStudioBody();
        const area = dlgEl.querySelector('#sg-dna-export-box');
        if (area) area.value = JSON.stringify(payload, null, 2);
        notifyUser(`Prepared "${stObj.name}" Style DNA for sharing.`);
      });
    });
    container.querySelectorAll('[data-del-creator]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.delCreator;
        const customs = loadCustomCreators().filter((c) => c.id !== sid);
        saveCustomCreators(customs);
        const comm = loadCommunityImported().filter((c) => c.id !== sid);
        saveCommunityImported(comm);
        if (selectedStyleId === sid) selectedStyleId = null;
        renderStudioBody();
        notifyUser('Removed saved creator style.');
      });
    });
    container.querySelectorAll('[data-edit-creator]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.editCreator;
        const c = loadCustomCreators().find((x) => x.id === sid);
        if (!c) return;
        draftCreator = JSON.parse(JSON.stringify(c));
        editingCreatorId = c.id;
        activeTab = 'add';
        renderStudioBody();
      });
    });
  }

  function renderAddCreatorTab(body) {
    const suggestions = [
      'Jamie Windsor', 'Greg Williams', 'Petra Collins', 'Sam Kolder',
      'Peter Lindbergh', 'Roger Deakins', 'Wes Anderson', 'Sebastião Salgado',
      'Annie Leibovitz', 'Steve McCurry',
    ];
    body.innerHTML = `
      <div class="sg-ay-split">
        <div class="sg-ay-panel">
          <div class="sg-ay-mode-switch">
            <button type="button" class="${addSubMode === 'name' ? 'on' : ''}" data-ay-mode="name">Option A · Search by Name</button>
            <button type="button" class="${addSubMode === 'link' ? 'on' : ''}" data-ay-mode="link">Option B · Paste Link / Drop Clip</button>
          </div>

          <div id="sg-ay-pane-name" ${addSubMode !== 'name' ? 'hidden' : ''}>
            <div class="sg-ay-field">
              <label for="sg-ay-name-in">Creator, Photographer, Filmmaker or Editor Name</label>
              <div class="sg-ay-input-row">
                <input type="text" id="sg-ay-name-in" maxlength="80" placeholder="e.g. Denis Villeneuve, Annie Leibovitz, Sam Kolder...">
                <button type="button" class="sg-ss-btn-primary" id="sg-ay-learn-name">Analyze Style</button>
              </div>
            </div>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:4px">Popular creator lookups:</div>
            <div class="sg-ay-suggestions">
              ${suggestions.map((n) => `<button type="button" class="sg-ay-sug" data-sug-name="${escHtml(n)}">${escHtml(n)}</button>`).join('')}
            </div>
          </div>

          <div id="sg-ay-pane-link" ${addSubMode !== 'link' ? 'hidden' : ''}>
            <div class="sg-ay-field">
              <label for="sg-ay-url-in">Public Page, Channel, or Video Link (HTTP/HTTPS)</label>
              <div class="sg-ay-input-row">
                <input type="url" id="sg-ay-url-in" placeholder="https://youtube.com/... or portfolio image URL">
                <button type="button" class="sg-ss-btn-primary" id="sg-ay-learn-url">Sample Link</button>
              </div>
            </div>
            <div class="sg-ay-field">
              <label for="sg-ay-alias-in">Creator Name Label (optional)</label>
              <input type="text" id="sg-ay-alias-in" maxlength="60" placeholder="Custom creator profile name" style="background:#0e1118;border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#f8fafc;padding:7px 10px;font-size:12px;">
            </div>
            <div class="sg-ay-dropzone" id="sg-ay-dropzone" tabindex="0">
              <div style="font-size:12.5px;font-weight:600;color:#e2e8f0">Drop a Video Clip (.mp4, .mov, .webm) or Sample Frame Image</div>
              <div style="font-size:11px;color:#94a3b8;margin-top:4px">Samples multi-frame palette, tone curve, shadow roll-off & grain locally in your browser if a link restricts scraping.</div>
              <input type="file" id="sg-ay-file" accept="video/*,image/*,.mp4,.mov,.webm" hidden>
            </div>
          </div>

          <div class="sg-ay-progress-wrap" id="sg-ay-prog" hidden>
            <div style="display:flex;justify-content:space-between;font-size:11.5px;">
              <span id="sg-ay-prog-txt">Analyzing grading profile...</span>
              <span id="sg-ay-prog-pct" style="font-variant-numeric:tabular-nums">0%</span>
            </div>
            <div class="sg-ay-progress-track"><div class="sg-ay-progress-fill" id="sg-ay-prog-fill"></div></div>
          </div>
          <p id="sg-ay-err" style="color:#fda4af;font-size:11.5px;margin:8px 0 0;" hidden></p>
        </div>

        <div class="sg-ay-panel" id="sg-ay-preview-panel">
          ${renderCreatorPreviewHtml(draftCreator)}
        </div>
      </div>
    `;

    body.querySelectorAll('[data-ay-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        addSubMode = btn.dataset.ayMode;
        renderAddCreatorTab(body);
      });
    });

    const progBox = body.querySelector('#sg-ay-prog');
    const progTxt = body.querySelector('#sg-ay-prog-txt');
    const progPct = body.querySelector('#sg-ay-prog-pct');
    const progFill = body.querySelector('#sg-ay-prog-fill');
    const errBox = body.querySelector('#sg-ay-err');

    const setProg = (pct, msg) => {
      progBox.hidden = false;
      errBox.hidden = true;
      progPct.textContent = Math.round(pct) + '%';
      progFill.style.width = Math.round(pct) + '%';
      progTxt.textContent = msg;
    };
    const showErr = (msg) => {
      progBox.hidden = true;
      errBox.hidden = false;
      errBox.textContent = msg;
    };

    const runNameLookup = async (nameVal) => {
      const clean = sanitizeText(nameVal, 80);
      if (clean.length < 2) return showErr('Enter at least 2 characters for the creator or editor name.');
      if (window.sgAiEngine) {
        const chk = window.sgAiEngine.ensureReady('style_studio', {
          toolName: 'Creator Style Lookup',
          allowBuiltinFallback: true,
          onUseBuiltin: () => runNameLookup(clean),
          onRetry: () => runNameLookup(clean),
        });
        if (!chk.ok) return;
      }
      setProg(28, `Looking up grading DNA for "${clean}"...`);
      try {
        const engPayload = window.sgAiEngine ? window.sgAiEngine.getRequestPayload('style_studio') : {};
        const r = await fetch('/api/ai/creator-style', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ mode: 'name', name: clean }, engPayload)),
        });
        setProg(76, 'Calibrating palette, shadow roll-off & film grain...');
        const j = await r.json();
        if (!r.ok || !j.ok || !j.creator) throw new Error(j.error || 'Could not analyze creator style.');
        setProg(100, 'Ready to preview & save.');
        draftCreator = Object.assign({ id: 'custom-' + Date.now(), genreTag: 'My Creators', sourceLabel: j.source || 'Learned Creator Profile' }, j.creator);
        editingCreatorId = null;
        renderPreviewPanel(body);
      } catch (e) {
        showErr(e.message || 'Lookup failed.');
      }
    };

    const nameIn = body.querySelector('#sg-ay-name-in');
    body.querySelector('#sg-ay-learn-name')?.addEventListener('click', () => runNameLookup(nameIn.value));
    nameIn?.addEventListener('keydown', (e) => { if (e.key === 'Enter') runNameLookup(nameIn.value); });
    body.querySelectorAll('[data-sug-name]').forEach((b) => {
      b.addEventListener('click', () => {
        if (nameIn) nameIn.value = b.dataset.sugName;
        runNameLookup(b.dataset.sugName);
      });
    });

    const urlIn = body.querySelector('#sg-ay-url-in');
    const aliasIn = body.querySelector('#sg-ay-alias-in');
    body.querySelector('#sg-ay-learn-url')?.addEventListener('click', async () => {
      const check = validateSafePublicHttpUrl(urlIn.value);
      if (!check.ok) return showErr(check.error);
      setProg(24, 'Fetching safe public metadata & visual thumbnail...');
      try {
        const engPayload = window.sgAiEngine ? window.sgAiEngine.getRequestPayload('style_studio') : {};
        const r = await fetch('/api/ai/creator-style', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ mode: 'url', url: check.url, customName: sanitizeText(aliasIn.value, 60) }, engPayload)),
        });
        setProg(70, 'Measuring visual contrast, warmth & tonal spread...');
        const j = await r.json();
        if (!r.ok || !j.ok) throw new Error(j.error || 'Could not inspect URL.');
        if (j.corsRestrictedFallback) {
          progBox.hidden = true;
          showErr(j.message + ' Tip: Drop a video clip or screenshot right below.');
          if (aliasIn && !aliasIn.value && j.suggestedName) aliasIn.value = j.suggestedName;
          return;
        }
        setProg(100, 'Visual style extracted.');
        draftCreator = Object.assign({ id: 'custom-' + Date.now(), genreTag: 'My Creators', sourceLabel: 'Link Visual Sample' }, j.creator);
        editingCreatorId = null;
        renderPreviewPanel(body);
      } catch (e) {
        showErr(e.message || 'Link analysis failed.');
      }
    });

    const dz = body.querySelector('#sg-ay-dropzone');
    const fileIn = body.querySelector('#sg-ay-file');
    const handleClipFile = async (file) => {
      if (!file) return;
      try {
        const sampled = await sampleMediaFileFrames(file, setProg);
        const customNm = sanitizeText(aliasIn?.value, 60);
        if (customNm) sampled.name = customNm;
        setProg(100, 'Visual clip analysis complete.');
        draftCreator = Object.assign({ id: 'custom-' + Date.now(), genreTag: 'My Creators' }, sampled);
        editingCreatorId = null;
        renderPreviewPanel(body);
      } catch (e) {
        showErr(e.message || 'Could not decode clip/frame.');
      }
    };
    dz?.addEventListener('click', () => fileIn?.click());
    dz?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') fileIn?.click(); });
    dz?.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
    dz?.addEventListener('dragleave', () => dz.classList.remove('drag'));
    dz?.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('drag');
      if (e.dataTransfer?.files?.[0]) handleClipFile(e.dataTransfer.files[0]);
    });
    fileIn?.addEventListener('change', () => {
      if (fileIn.files?.[0]) handleClipFile(fileIn.files[0]);
    });

    wirePreviewPanel(body);
  }

  function renderCreatorPreviewHtml(c) {
    if (!c) {
      return `
        <div class="sg-ay-preview-head"><b style="font-size:13px">Detected Grading Signature</b></div>
        <p class="sg-ss-card-desc">Search any creator by name, paste a public link, or drop a video clip/frame on the left to extract its palette, contrast curve, shadow/highlight roll-off, warmth, and grain.</p>
      `;
    }
    const sl = c.sliders || {};
    const sw = (c.palette || []).slice(0, 5).map((h) => `<span style="background:${escHtml(h)}" title="${escHtml(h)}"></span>`).join('');
    return `
      <div class="sg-ay-preview-head">
        <div>
          <input type="text" id="sg-ay-save-name" value="${escHtml(c.name)}" maxlength="70" style="background:#0e1118;border:1px solid rgba(255,255,255,0.2);border-radius:6px;color:#fff;padding:4px 8px;font-size:13px;font-weight:700;width:210px">
          <div class="sg-ss-card-meta">${escHtml(c.category || 'Custom Creator')} · ${escHtml(c.sourceLabel || 'Learned')}</div>
        </div>
      </div>
      <div class="sg-ss-swatch-strip">${sw}</div>
      <div class="sg-ay-curve-wrap">
        <canvas class="sg-ay-curve-canvas" id="sg-ay-curve-cv" width="96" height="96"></canvas>
        <div class="sg-ay-metrics">
          <div class="sg-ay-metric"><b>Warmth</b>${Math.round((sl.te || 0) * 100)}</div>
          <div class="sg-ay-metric"><b>Contrast</b>${Math.round((sl.co || 0) * 100)}</div>
          <div class="sg-ay-metric"><b>Blacks / Matte</b>${Math.round((sl.bl || 0) * 100)}</div>
          <div class="sg-ay-metric"><b>Film Grain</b>${Math.round(c.lrc?.grain_amt || 0)}%</div>
        </div>
      </div>
      <p class="sg-ss-card-desc">${escHtml(c.rationale || '')}</p>
      <div class="sg-ay-refine-grid">
        <label class="sg-ay-refine-row">Warmth (${Math.round((sl.te || 0) * 100)}) <input type="range" id="sg-ay-refine-te" aria-label="Creator Warmth" data-refine="te" min="-0.45" max="0.45" step="0.01" value="${Number(sl.te || 0)}"></label>
        <label class="sg-ay-refine-row">Contrast (${Math.round((sl.co || 0) * 100)}) <input type="range" id="sg-ay-refine-co" aria-label="Creator Contrast" data-refine="co" min="-0.45" max="0.45" step="0.01" value="${Number(sl.co || 0)}"></label>
        <label class="sg-ay-refine-row">Blacks (${Math.round((sl.bl || 0) * 100)}) <input type="range" id="sg-ay-refine-bl" aria-label="Creator Blacks" data-refine="bl" min="-0.45" max="0.45" step="0.01" value="${Number(sl.bl || 0)}"></label>
        <label class="sg-ay-refine-row">Grain (${Math.round(c.lrc?.grain_amt || 0)}%) <input type="range" id="sg-ay-refine-grain" aria-label="Creator Film Grain" data-refine-grain min="0" max="55" step="1" value="${Number(c.lrc?.grain_amt || 0)}"></label>
      </div>
      <div class="sg-ss-card-actions" style="margin-top:12px">
        <button type="button" class="sg-ss-btn-primary" id="sg-ay-save-apply">Save & Apply (${activeIntensity}%)</button>
        <button type="button" class="sg-ss-btn-ghost" id="sg-ay-save-only">Save to Roster</button>
      </div>
    `;
  }

  function renderPreviewPanel(body) {
    const panel = body.querySelector('#sg-ay-preview-panel');
    if (!panel) return;
    panel.innerHTML = renderCreatorPreviewHtml(draftCreator);
    wirePreviewPanel(body);
  }

  function wirePreviewPanel(body) {
    if (!draftCreator) return;
    drawMiniCurve(body.querySelector('#sg-ay-curve-cv'), draftCreator.pts);
    const nameInput = body.querySelector('#sg-ay-save-name');
    nameInput?.addEventListener('input', () => {
      draftCreator.name = sanitizeText(nameInput.value, 70) || 'Custom Creator';
    });
    body.querySelectorAll('[data-refine]').forEach((r) => {
      r.addEventListener('input', () => {
        draftCreator.sliders[r.dataset.refine] = Number(r.value);
        if (selectedStyleId === draftCreator.id) applyStyleProfile(draftCreator, activeIntensity, useAutoBase, false);
      });
    });
    body.querySelector('[data-refine-grain]')?.addEventListener('input', (rEl) => {
      if (!draftCreator.lrc) draftCreator.lrc = {};
      draftCreator.lrc.grain_amt = Number(rEl.target.value);
      if (selectedStyleId === draftCreator.id) applyStyleProfile(draftCreator, activeIntensity, useAutoBase, false);
    });

    const persistDraft = () => {
      const cleanName = sanitizeText(nameInput?.value || draftCreator.name, 70);
      if (cleanName.length < 2) {
        notifyUser('Please enter a name of at least 2 characters.');
        return null;
      }
      draftCreator.name = cleanName;
      const list = loadCustomCreators();
      const idx = editingCreatorId ? list.findIndex((x) => x.id === editingCreatorId) : -1;
      if (idx >= 0) list[idx] = JSON.parse(JSON.stringify(draftCreator));
      else list.unshift(JSON.parse(JSON.stringify(draftCreator)));
      saveCustomCreators(list);
      editingCreatorId = null;
      return draftCreator;
    };

    body.querySelector('#sg-ay-save-apply')?.addEventListener('click', () => {
      const saved = persistDraft();
      if (!saved) return;
      selectedStyleId = saved.id;
      if (typeof onCreatorSavedCallback === 'function') {
        try { onCreatorSavedCallback(saved); } catch {}
      }
      if (typeof loaded !== 'undefined' && loaded) {
        applyStyleProfile(saved, activeIntensity, useAutoBase, true);
      }
      activeTab = 'roster';
      activeCategory = 'My Creators';
      renderStudioBody();
    });

    body.querySelector('#sg-ay-save-only')?.addEventListener('click', () => {
      const saved = persistDraft();
      if (!saved) return;
      if (typeof onCreatorSavedCallback === 'function') {
        try { onCreatorSavedCallback(saved); } catch {}
      }
      activeTab = 'roster';
      activeCategory = 'My Creators';
      renderStudioBody();
      notifyUser(`Saved "${saved.name}" to your Famous & Custom Editors roster.`);
    });
  }

  function renderMyStyleTab(body) {
    const store = loadSceneStyles();
    const activeScene = detectSceneCategory();
    const hasPhoto = typeof loaded !== 'undefined' && loaded;
    const totalEdits = Object.values(store).reduce((a, b) => a + (b.n || 0), 0);

    const summarizeBucket = (b) => {
      if (!b || !b.n) return 'No learned edits yet for this scene.';
      const entries = LEARN_KEYS
        .map((k) => [k, (b.s[k] || 0) / b.n])
        .filter(([, val]) => Math.abs(val) >= 0.02)
        .sort((a, b2) => Math.abs(b2[1]) - Math.abs(a[1]))
        .slice(0, 4)
        .map(([k, val]) => `${k.toUpperCase()} ${val > 0 ? '+' : ''}${Math.round(val * 100)}`);
      return entries.length ? entries.join(' · ') : 'Subtle neutral calibration learned.';
    };

    body.innerHTML = `
      <div class="sg-scene-banner">
        <div>
          <b>Scene-Aware Personal Learning</b> · ${totalEdits} total learned edit(s) across scenes
          <div style="font-size:11px;color:#94a3b8;margin-top:2px">
            ${hasPhoto ? `Active photo detected as <b>${escHtml(SCENE_META[activeScene].label)}</b>` : 'Open any photo in Develop to detect its scene and learn your grading style automatically.'}
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="sg-ss-btn-primary" id="sg-ms-teach">Learn From Current Photo</button>
          <button type="button" class="sg-ss-btn-ghost" id="sg-ms-apply-match">Apply Matched Scene Style</button>
        </div>
      </div>
      <div class="sg-ss-grid">
        ${Object.entries(SCENE_META).map(([key, info]) => {
          const b = store[key] || { n: 0, s: {} };
          const isCur = hasPhoto && key === activeScene;
          return `
            <div class="sg-ss-card ${isCur ? 'on' : ''}">
              <div class="sg-ss-card-top">
                <div>
                  <div class="sg-ss-card-title">${escHtml(info.label)} ${isCur ? '· Active' : ''}</div>
                  <div class="sg-ss-card-meta">${b.n} learned edit(s)</div>
                </div>
              </div>
              <p class="sg-ss-card-desc">${escHtml(b.n ? summarizeBucket(b) : info.hint)}</p>
              <div class="sg-ss-card-actions">
                <button type="button" class="sg-ss-btn-primary" data-apply-scene="${key}" ${!b.n ? 'disabled' : ''}>Apply (${activeIntensity}%)</button>
                <button type="button" class="sg-ss-btn-ghost" data-reset-scene="${key}" ${!b.n ? 'disabled' : ''}>Reset</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    body.querySelector('#sg-ms-teach')?.addEventListener('click', () => {
      const res = learnCurrentPhotoIntoScene(true);
      if (!res) {
        notifyUser('Adjust sliders on an open photo first so Photorium can learn your look.');
        return;
      }
      renderStudioBody();
      notifyUser(`Learned your current edits into "${SCENE_META[res.scene].label}" (${res.bucket.n} total).`);
    });

    body.querySelector('#sg-ms-apply-match')?.addEventListener('click', () => {
      applyScenePersonalStyle(activeIntensity, true);
    });

    body.querySelectorAll('[data-apply-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.applyScene;
        const b = loadSceneStyles()[key];
        if (!b || !b.n || typeof loaded === 'undefined' || !loaded) return;
        const avgSliders = {};
        for (const k of LEARN_KEYS) avgSliders[k] = (b.s[k] || 0) / b.n;
        applyStyleProfile({ name: `My ${SCENE_META[key].label} Style`, sliders: avgSliders }, activeIntensity, false, true);
      });
    });

    body.querySelectorAll('[data-reset-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.resetScene;
        const st2 = loadSceneStyles();
        st2[key] = { n: 0, s: {} };
        saveSceneStyles(st2);
        refreshCmsBadge();
        renderStudioBody();
        notifyUser(`Cleared learned edits for ${SCENE_META[key].label}.`);
      });
    });
  }

  function renderCommunityTab(body) {
    const activeSliders = {};
    let activeLrc = {};
    if (typeof V !== 'undefined' && typeof loaded !== 'undefined' && loaded) {
      for (const k of LEARN_KEYS) activeSliders[k] = Math.round(Number(V[k] || 0) * 1000) / 1000;
      for (const hk of HSL_KEYS) {
        const hv = Number(V[hk] || 0);
        if (Math.abs(hv) > 0.002) activeSliders[hk] = Math.round(hv * 1000) / 1000;
      }
      if (V.lrc && typeof V.lrc === 'object') {
        activeLrc = {
          profile: V.lrc.profile || 'standard',
          grain_amt: Number(V.lrc.grain_amt || 0),
          halation: Number(V.lrc.halation || 0),
          pro_mist: Number(V.lrc.pro_mist || 0),
          pro_bloom: Number(V.lrc.pro_bloom || 0),
          pro_warmth: Number(V.lrc.pro_warmth || 0),
          cg_sh_h: Number(V.lrc.cg_sh_h ?? 210),
          cg_sh_s: Number(V.lrc.cg_sh_s || 0),
          cg_sh_l: Number(V.lrc.cg_sh_l || 0),
          cg_md_h: Number(V.lrc.cg_md_h || 0),
          cg_md_s: Number(V.lrc.cg_md_s || 0),
          cg_md_l: Number(V.lrc.cg_md_l || 0),
          cg_hi_h: Number(V.lrc.cg_hi_h ?? 40),
          cg_hi_s: Number(V.lrc.cg_hi_s || 0),
          cg_hi_l: Number(V.lrc.cg_hi_l || 0),
          cg_bal: Number(V.lrc.cg_bal || 0),
          bw_on: V.lrc.bw_on ? 1 : 0,
        };
        if (V.lrc.bw_on) {
          for (const ch of ['bw_r', 'bw_o', 'bw_y', 'bw_g', 'bw_a', 'bw_b', 'bw_p', 'bw_m']) {
            if (V.lrc[ch]) activeLrc[ch] = Number(V.lrc[ch]);
          }
        }
        for (const ck of ['cal_st', 'cal_rh', 'cal_rs', 'cal_gh', 'cal_gs', 'cal_bh', 'cal_bs']) {
          if (Math.abs(Number(V.lrc[ck] || 0)) > 0.002) {
            activeLrc[ck] = Math.round(Number(V.lrc[ck]) * 1000) / 1000;
          }
        }
      }
    }
    const activeDna = typeof V !== 'undefined' && typeof loaded !== 'undefined' && loaded
      ? JSON.stringify({
          photoriumStyleDNA: 1,
          name: 'My Photorium Grade',
          category: SCENE_META[detectSceneCategory()].label,
          rationale: 'Parameter-only grading DNA exported from Photorium.',
          palette: ['#181c24', '#475569', '#94a3b8', '#cbd5e1', '#f8fafc'],
          sliders: activeSliders,
          pts: typeof pts !== 'undefined' && Array.isArray(pts) ? pts : [[0, 0], [1, 1]],
          lrc: activeLrc,
        }, null, 2)
      : '';

    body.innerHTML = `
      <div class="sg-ss-toolbar">
        <span style="font-size:12px;color:#cbd5e1">Featured Community Style DNA Packs &amp; Parameter-Only Sharing (no private photos or user data)</span>
      </div>
      <div class="sg-ss-grid" style="margin-bottom:14px">
        ${COMMUNITY_DNA_PACKS.map((p) => renderStyleCardHtml(p, false)).join('')}
      </div>
      <div class="sg-ay-split">
        <div class="sg-ay-panel">
          <b style="font-size:12.5px">Import Community Style DNA</b>
          <p class="sg-ss-card-desc" style="margin:4px 0 8px">Paste a shared Style DNA JSON snippet or load a <code>.json</code> file. Strictly validated and clamped before adding to your roster.</p>
          <textarea class="sg-ay-textarea" id="sg-dna-import-box" placeholder='{"photoriumStyleDNA":1,"name":"Warm Sunset","sliders":{"te":0.16,"co":0.14}}'></textarea>
          <div class="sg-ss-card-actions" style="margin-top:8px">
            <button type="button" class="sg-ss-btn-primary" id="sg-dna-import-btn">Validate &amp; Add to Roster</button>
            <label class="sg-ss-btn-ghost" style="display:inline-flex;align-items:center;padding:4px 10px;border-radius:6px;cursor:pointer;font-size:11.5px">Load .json<input type="file" id="sg-dna-file" accept=".json,application/json" hidden></label>
          </div>
          <p id="sg-dna-err" style="color:#fda4af;font-size:11.5px;margin:6px 0 0" hidden></p>
        </div>
        <div class="sg-ay-panel">
          <b style="font-size:12.5px">Export Shareable Style DNA</b>
          <p class="sg-ss-card-desc" style="margin:4px 0 8px">Exports only numeric sliders, curve points &amp; swatches—zero photos, EXIF, GPS, or personal data.</p>
          <textarea class="sg-ay-textarea" id="sg-dna-export-box" readonly placeholder="Open a photo in Develop or click 'Share DNA' on any style card.">${escHtml(activeDna)}</textarea>
          <div class="sg-ss-card-actions" style="margin-top:8px">
            <button type="button" class="sg-ss-btn-primary" id="sg-dna-copy-btn">Copy Style DNA</button>
            <button type="button" class="sg-ss-btn-ghost" id="sg-dna-dl-btn">Download .json</button>
          </div>
        </div>
      </div>
    `;

    wireCardButtons(body, COMMUNITY_DNA_PACKS);

    const impBox = body.querySelector('#sg-dna-import-box');
    const impErr = body.querySelector('#sg-dna-err');
    const importText = (rawStr) => {
      impErr.hidden = true;
      let parsed;
      try {
        parsed = JSON.parse(rawStr);
      } catch {
        impErr.hidden = false;
        impErr.textContent = 'Invalid JSON format.';
        return;
      }
      const res = validateAndNormalizeStyleDna(parsed);
      if (!res.ok) {
        impErr.hidden = false;
        impErr.textContent = res.error;
        return;
      }
      const list = loadCustomCreators();
      list.unshift(res.style);
      saveCustomCreators(list);
      activeTab = 'roster';
      activeCategory = 'My Creators';
      renderStudioBody();
      notifyUser(`Imported "${res.style.name}" Style DNA into your roster.`);
    };

    body.querySelector('#sg-dna-import-btn')?.addEventListener('click', () => importText(impBox.value));
    body.querySelector('#sg-dna-file')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        impBox.value = String(rd.result || '');
        importText(impBox.value);
      };
      rd.readAsText(f);
    });

    const expBox = body.querySelector('#sg-dna-export-box');
    body.querySelector('#sg-dna-copy-btn')?.addEventListener('click', async () => {
      if (!expBox.value.trim()) return notifyUser('Open a photo or choose Share DNA on any style first.');
      try {
        await navigator.clipboard.writeText(expBox.value);
        notifyUser('Copied parameter-only Style DNA to clipboard.');
      } catch {
        expBox.select();
      }
    });
    body.querySelector('#sg-dna-dl-btn')?.addEventListener('click', () => {
      if (!expBox.value.trim()) return notifyUser('Open a photo or choose Share DNA on any style first.');
      const blob = new Blob([expBox.value], { type: 'application/json' });
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = 'photorium-style-dna.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
    });
  }

  function openStudioDialog(tab = 'roster', opts = {}) {
    const dlg = ensureDialog();
    activeTab = tab;
    onCreatorSavedCallback = typeof opts?.onSaved === 'function' ? opts.onSaved : null;
    if (typeof loaded !== 'undefined' && loaded) {
      activeStyleBaseline = captureBaselineState();
    }
    renderStudioBody();
    if (!dlg.open) dlg.showModal();
  }

  // ===== Mount Clean Buttons & Keyboard / DOM Lifecycle =====
  function injectStyleStudioTriggers() {
    const aaBtn = document.getElementById('aa');
    if (aaBtn && aaBtn.parentElement && !document.getElementById('sg-style-launch-row')) {
      const row = document.createElement('div');
      row.id = 'sg-style-launch-row';
      row.className = 'sg-style-launch-row';
      row.innerHTML = `
        <button type="button" id="sg-style-studio-btn" class="sg-style-launch-btn" title="Famous Editors, Scene-Aware My Style & Intensity control">AI Style Studio</button>
        <button type="button" id="sg-add-creator-btn" class="sg-style-launch-btn" title="Learn any custom creator or editor by name, link, or video clip">+ Add Your...</button>
      `;
      aaBtn.parentElement.after(row);
      row.querySelector('#sg-style-studio-btn').addEventListener('click', () => openStudioDialog('roster'));
      row.querySelector('#sg-add-creator-btn').addEventListener('click', () => openStudioDialog('add'));
    }

    // Subtle link in Library AI Batch section too
    const baid = document.getElementById('baid');
    const baiGoRow = document.getElementById('baigo')?.parentElement;
    if (baid && baiGoRow && !document.getElementById('sg-bai-style-btn')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'sg-bai-style-btn';
      b.textContent = 'AI Styles & Add Your...';
      b.title = 'Open AI Style Studio to browse famous editors or learn a custom creator style';
      b.style.marginTop = '6px';
      b.addEventListener('click', () => openStudioDialog('roster'));
      baiGoRow.appendChild(b);
    }
  }

  window.sgAiStyleStudio = {
    open: openStudioDialog,
    detectScene: detectSceneCategory,
    analyzePhotoForStyle,
    analyzeEditorAestheticFit,
    computeStyledEditState,
    applyStyleProfile,
    applyScenePersonalStyle,
    learnCurrentPhotoIntoScene,
    getAllRosterStyles,
    getStyleById,
    loadSceneStyles,
    summarizeSceneStyles,
    populateStyleSelect,
    validateAndNormalizeStyleDna,
  };

  const boot = () => {
    injectStyleStudioTriggers();
    hookSceneLearningLifecycle();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 120));
  } else {
    setTimeout(boot, 120);
  }
})();
