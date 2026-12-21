/* Photorium Pro Darkroom Pack (4-Way Color Grading, Cinema Scopes, Calibration, Point Color Mask, Soft Proofing, .cube/.xmp, Precision Crop/Upright/TAT, Loupe HUD, Quick-Cull Grid, Compare/Survey, Color Labels/Stacks, Smart Collections, IPTC/GPS, HDR Merge, Tether/Sync/Relink, Map/Book/Slideshow/Print/Web, TIFF/PNG16) */
(() => {
  'use strict';

  const LRC_DEF = () => ({
    profile: 'standard',
    cg_sh_h: 0, cg_sh_s: 0, cg_sh_l: 0,
    cg_md_h: 0, cg_md_s: 0, cg_md_l: 0,
    cg_hi_h: 0, cg_hi_s: 0, cg_hi_l: 0,
    cg_gl_h: 0, cg_gl_s: 0, cg_gl_l: 0,
    cg_bal: 0, cg_blnd: 50,
    cal_st: 0, cal_rh: 0, cal_rs: 0, cal_gh: 0, cal_gs: 0, cal_bh: 0, cal_bs: 0,
    pc_on: 0, pc_r: 0.85, pc_g: 0.35, pc_b: 0.3, pc_dh: 0, pc_ds: 0, pc_dl: 0, pc_rng: 0.25,
    pro_bloom: 0, pro_warmth: 0,
    p_sh: 0, p_dk: 0, p_lt: 0, p_hi: 0,
    vg_pro: 0, vg_mid: 50, vg_rnd: 0, vg_fth: 50,
    grain_amt: 0, grain_sz: 25, grain_rg: 50,
    halation: 0,
    hdr_on: 0, hdr_trim: 0,
    tr_asp: 0, tr_scl: 0, tr_x: 0, tr_y: 0,
    lens_shape: 0, lens_depth_vis: 0,
    rl_on: 0, rl_az: 35, rl_el: 38, rl_int: 45, rl_temp: 18, rl_fill: 30, rl_rim: 25,
    skin_smooth: 0, skin_even: 0, eye_pop: 0,
    atmo_time: 0, atmo_mist: 0,
    ana_flare: 0, ana_hue: 195, pro_mist: 0, lens_prism: 0,
    harm_mode: 0, harm_amt: 0,
    zone_xray: 0,
    bw_on: 0, bw_r: 0, bw_o: 0, bw_y: 0, bw_g: 0, bw_a: 0, bw_b: 0, bw_p: 0, bw_m: 0,
    sh_mask: 0, sh_mask_vis: 0, def_p: 0, def_g: 0,
    gel_on: 0, gel_lhue: 205, gel_rhue: 28, gel_int: 45,
    cpl_amt: 0, cpl_ang: 35,
    gnd_stops: 0, gnd_pos: 46, gnd_ang: 0, gnd_soft: 0,
    nd_stops: 0, nd_comp: 1, nd_silk: 0,
    star_amt: 0, star_pts: 6, star_ang: 15,
    opt_glass: 0, opt_str: 75,
    lut: null,
  });

  function lrcState(vObj) {
    const target = vObj || (typeof V !== 'undefined' ? V : {});
    if (!target.lrc || typeof target.lrc !== 'object') target.lrc = LRC_DEF();
    const df = LRC_DEF();
    for (const k of Object.keys(df)) {
      if (target.lrc[k] === undefined) target.lrc[k] = df[k];
    }
    return target.lrc;
  }

  let PROOF_ON = false;
  let PROOF_PROF = 'srgb';
  let PROOF_GAMUT = false;
  let PC_MASK_VIS = false;

  // ========== 1. WebGL2 LRC Post-Pass Shader (4-Way Color Grading, Calibration, Profile, 3D LUT, Point Color + Range Mask, Finishing, Soft Proof) ==========
  let LRC_PROG = null;
  let LRC_TEX = null;
  let LRC_LUT_TEX = null;
  let LRC_W = 0, LRC_H = 0;
  let LRC_LUT_KEY = '';

  const LRC_FS = `#version 300 es
  precision highp float;
  uniform sampler2D uSrc;
  uniform sampler2D uLut;
  uniform vec2 uRes;
  uniform int uProf, uLutSize, uProofOn, uProofProf, uProofGamut, uPcOn, uPcMask, uHdrOn, uDepthVis;
  uniform vec3 uCgSh, uCgMd, uCgHi, uCgGl; // x=hue(0..1), y=sat(0..1), z=lum(-1..1)
  uniform float uCgBal, uCgBlnd;
  uniform float uCalSt, uCalRh, uCalRs, uCalGh, uCalGs, uCalBh, uCalBs;
  uniform vec3 uPcTarget, uPcShift;
  uniform float uPcRng;
  uniform vec2 uProFin; // x=bloom/orton, y=highlight warmth rolloff
  uniform vec4 uParam; // x=shadows, y=darks, z=lights, w=highlights (-1..1)
  uniform vec4 uVgExt; // x=vg_pro(-1..1), y=midpoint(0..1), z=roundness(-1..1), w=feather(0..1)
  uniform vec4 uGrain; // x=grain_amt(0..1), y=size(0..1), z=roughness(0..1), w=halation(0..1)
  uniform vec4 uTr; // x=aspect(-1..1), y=scale(-0.5..1), z=offsetX(-0.5..0.5), w=offsetY(-0.5..0.5)
  uniform float uHdrTrim; // -1..1
  uniform vec2 uFocusPt; // fx, fy
  uniform int uRelightOn;
  uniform vec4 uRelightPow; // x=azRad, y=elRad, z=intensity, w=fill
  uniform vec3 uRelightMeta; // x=temp(-1..1), y=rim(0..1), z=unused
  uniform vec3 uPort; // x=skin_smooth, y=skin_even, z=eye_pop
  uniform vec2 uAtmo; // x=timeOfDay(-1..1), y=mist(0..1)
  uniform vec4 uCineOpt; // x=ana_flare, y=ana_hue(0..1), z=pro_mist, w=lens_prism
  uniform vec2 uHarm; // x=harm_mode(0..5), y=harm_amt(0..1)
  uniform int uZoneXray, uBwOn;
  uniform vec4 uBw1, uBw2; // r,o,y,g and a,b,p,m (-1..1)
  uniform vec4 uOptFx; // x=sh_mask(0..1), y=sh_mask_vis(0/1), z=def_p(0..1), w=def_g(0..1)
  uniform vec4 uGel; // x=gel_on(0/1), y=gel_lhue(0..1), z=gel_rhue(0..1), w=gel_int(0..1)
  uniform vec4 uCpl; // x=cpl_amt(0..1), y=cpl_ang_rad, z=opt_glass(0..7), w=opt_str(0..1)
  uniform vec4 uGnd; // x=gnd_stops(0..4), y=gnd_pos(0..1), z=gnd_ang_rad, w=gnd_soft(0..3)
  uniform vec4 uNd; // x=nd_stops(0..10), y=nd_comp(0/1), z=nd_silk(0..1), w=unused
  uniform vec3 uStar; // x=star_amt(0..1), y=star_pts(4/6/8), z=star_ang_rad
  out vec4 o;

  vec3 hsl2rgb(float h, float s) {
    vec3 rgb = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return mix(vec3(1.0), rgb, clamp(s, 0.0, 1.0));
  }

  vec3 rgb2hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    float e = 1.0e-10;
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
  }

  vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
  }

  vec3 sampleLut(vec3 rgb, int N) {
    float fn = float(N);
    vec3 sc = clamp(rgb, 0.0, 1.0) * (fn - 1.0);
    float b0 = floor(sc.b);
    float b1 = min(fn - 1.0, b0 + 1.0);
    float bf = sc.b - b0;
    vec2 uv0 = vec2((b0 * fn + sc.r + 0.5) / (fn * fn), (sc.g + 0.5) / fn);
    vec2 uv1 = vec2((b1 * fn + sc.r + 0.5) / (fn * fn), (sc.g + 0.5) / fn);
    return mix(texture(uLut, uv0).rgb, texture(uLut, uv1).rgb, bf);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float smoothNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float applyParametric(float v) {
    float wSh = pow(clamp(1.0 - v * 2.5, 0.0, 1.0), 1.6);
    float wDk = exp(-pow((v - 0.30) / 0.20, 2.0));
    float wLt = exp(-pow((v - 0.68) / 0.20, 2.0));
    float wHi = pow(clamp((v - 0.55) / 0.45, 0.0, 1.0), 1.5);
    float delta = uParam.x * 0.18 * wSh + uParam.y * 0.16 * wDk + uParam.z * 0.16 * wLt + uParam.w * 0.18 * wHi;
    return clamp(v + delta, 0.0, 1.0);
  }

  void main() {
    vec2 rawUv = gl_FragCoord.xy / uRes;
    vec2 uv = rawUv;
    if (abs(uTr.x) + abs(uTr.y) + abs(uTr.z) + abs(uTr.w) > 0.0005) {
      vec2 centered = rawUv - 0.5;
      centered.x *= 1.0 + uTr.x * 0.35;
      centered /= max(0.35, 1.0 + uTr.y);
      uv = centered + 0.5 - vec2(uTr.z, -uTr.w);
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        o = vec4(0.04, 0.04, 0.05, 1.0);
        return;
      }
    }
    vec3 c = texture(uSrc, uv).rgb;

    // 0) Depth Map Visualizer Overlay (Viewport-only)
    if (uDepthVis == 1) {
      vec2 px = 2.0 / uRes;
      float gL = dot(texture(uSrc, uv - vec2(px.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
      float gR = dot(texture(uSrc, uv + vec2(px.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
      float gU = dot(texture(uSrc, uv + vec2(0.0, px.y)).rgb, vec3(0.299, 0.587, 0.114));
      float gD = dot(texture(uSrc, uv - vec2(0.0, px.y)).rgb, vec3(0.299, 0.587, 0.114));
      float sharpness = clamp((abs(gR - gL) + abs(gU - gD)) * 6.0, 0.0, 1.0);
      float rad = length((uv - vec2(uFocusPt.x, 1.0 - uFocusPt.y)) * vec2(uRes.x / max(1.0, uRes.y), 1.0));
      float nearW = clamp((1.0 - smoothstep(0.08, 0.72, rad)) * 0.7 + sharpness * 0.3, 0.0, 1.0);
      vec3 depthCol = mix(vec3(0.11, 0.14, 0.45), vec3(0.98, 0.44, 0.24), nearW);
      o = vec4(mix(c * 0.35, depthCol, 0.78), 1.0);
      return;
    }

    // 1) Camera Profile Look
    float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
    if (uProf == 1) { // Portrait: silky rolloff + clean skin
      c = mix(c, smoothstep(0.0, 1.0, c) * vec3(1.02, 1.0, 0.98), 0.25);
    } else if (uProf == 2) { // Vivid
      c = mix(vec3(y), c, 1.24);
      c = clamp((c - 0.5) * 1.12 + 0.5, 0.0, 1.0);
    } else if (uProf == 3) { // Landscape
      c.g *= 1.03; c.b *= 1.04;
      c = mix(vec3(y), c, 1.18);
    } else if (uProf == 4) { // Flat Neutral
      c = mix(c, vec3(0.5), 0.14);
    } else if (uProf == 5) { // Camera Monochrome
      c = vec3(dot(c, vec3(0.25, 0.62, 0.13)));
    }

    // 1b) Parametric Tone Curve Zones (Shadows / Darks / Lights / Highlights)
    if (abs(uParam.x) + abs(uParam.y) + abs(uParam.z) + abs(uParam.w) > 0.002) {
      c = vec3(applyParametric(c.r), applyParametric(c.g), applyParametric(c.b));
    }

    // 1c) HDR Edit Mode & SDR Highlight Trim Headroom
    if (uHdrOn == 1) {
      float hlLum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float hdrBoost = smoothstep(0.55, 1.0, hlLum);
      c = clamp(c * (1.0 + hdrBoost * (0.28 + uHdrTrim * 0.22)), 0.0, 1.0);
    } else if (abs(uHdrTrim) > 0.002) {
      float hlLum = smoothstep(0.6, 1.0, dot(c, vec3(0.2126, 0.7152, 0.0722)));
      c = clamp(c + vec3(uHdrTrim * 0.16 * hlLum), 0.0, 1.0);
    }

    // 2) Camera Calibration (Shadow Tint + Primary Hue/Sat)
    if (abs(uCalSt) > 0.001) {
      float sw = pow(1.0 - clamp(y, 0.0, 1.0), 2.2);
      c += vec3(-uCalSt * 0.07, uCalSt * 0.09, -uCalSt * 0.07) * sw;
    }
    if (abs(uCalRh) + abs(uCalRs) + abs(uCalGh) + abs(uCalGs) + abs(uCalBh) + abs(uCalBs) > 0.002) {
      vec3 rCol = vec3(1.0 + uCalRs * 0.35, max(0.0, uCalRh * 0.45), max(0.0, -uCalRh * 0.45));
      vec3 gCol = vec3(max(0.0, -uCalGh * 0.45), 1.0 + uCalGs * 0.35, max(0.0, uCalGh * 0.45));
      vec3 bCol = vec3(max(0.0, uCalBh * 0.45), max(0.0, -uCalBh * 0.45), 1.0 + uCalBs * 0.35);
      c = clamp(c.r * rCol + c.g * gCol + c.b * bCol, 0.0, 1.0);
    }

    // 3) 4-Way Color Grading Wheels (Shadows / Midtones / Highlights / Global)
    if (uCgSh.y + uCgMd.y + uCgHi.y + uCgGl.y + abs(uCgSh.z) + abs(uCgMd.z) + abs(uCgHi.z) + abs(uCgGl.z) > 0.002) {
      float lum = dot(clamp(c, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722));
      float bal = clamp(0.5 + uCgBal * 0.35, 0.15, 0.85);
      float blnd = mix(0.35, 0.12, clamp(uCgBlnd, 0.0, 1.0));
      float wSh = 1.0 - smoothstep(bal - blnd, bal + blnd * 0.6, lum);
      float wHi = smoothstep(bal - blnd * 0.6, bal + blnd, lum);
      float wMd = max(0.0, 1.0 - wSh - wHi);

      vec3 tSh = mix(vec3(1.0), hsl2rgb(uCgSh.x, 1.0), uCgSh.y * 0.55);
      vec3 tMd = mix(vec3(1.0), hsl2rgb(uCgMd.x, 1.0), uCgMd.y * 0.55);
      vec3 tHi = mix(vec3(1.0), hsl2rgb(uCgHi.x, 1.0), uCgHi.y * 0.55);
      vec3 tGl = mix(vec3(1.0), hsl2rgb(uCgGl.x, 1.0), uCgGl.y * 0.42);

      vec3 graded = c * mix(vec3(1.0), tSh, wSh) * mix(vec3(1.0), tMd, wMd) * mix(vec3(1.0), tHi, wHi) * tGl;
      graded += (uCgSh.z * 0.22 * wSh + uCgMd.z * 0.22 * wMd + uCgHi.z * 0.22 * wHi + uCgGl.z * 0.18);
      c = clamp(graded, 0.0, 1.0);
    }

    // 4) Point Color Selective Shift (+ viewport range mask visualizer)
    if (uPcOn == 1) {
      vec3 hsvC = rgb2hsv(clamp(c, 0.0, 1.0));
      vec3 hsvT = rgb2hsv(clamp(uPcTarget, 0.0, 1.0));
      float dh = abs(hsvC.x - hsvT.x);
      dh = min(dh, 1.0 - dh);
      float dCol = length(vec2(dh * 2.2, (hsvC.y - hsvT.y) * 0.7));
      float pw = 1.0 - smoothstep(uPcRng * 0.35, max(0.05, uPcRng), dCol);
      if (pw > 0.001) {
        hsvC.x = fract(hsvC.x + uPcShift.x * pw);
        hsvC.y = clamp(hsvC.y * (1.0 + uPcShift.y * pw), 0.0, 1.0);
        hsvC.z = clamp(hsvC.z + uPcShift.z * 0.45 * pw, 0.0, 1.0);
        c = hsv2rgb(hsvC);
      }
      if (uPcMask == 1) {
        float gy = dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.42;
        c = mix(vec3(gy), c, pw);
      }
    }

    // 5) 3D .cube LUT
    if (uLutSize >= 2) {
      c = clamp(sampleLut(c, uLutSize), 0.0, 1.0);
    }

    // 6) Optical Orton Bloom, Film Halation & Highlight Warmth Roll-off
    if (uProFin.x > 0.002) {
      vec2 px = 2.0 / uRes;
      vec3 blur = (
        texture(uSrc, uv + vec2(px.x, 0.0)).rgb +
        texture(uSrc, uv - vec2(px.x, 0.0)).rgb +
        texture(uSrc, uv + vec2(0.0, px.y)).rgb +
        texture(uSrc, uv - vec2(0.0, px.y)).rgb
      ) * 0.25;
      float hiW = smoothstep(0.42, 0.95, dot(blur, vec3(0.299, 0.587, 0.114)));
      vec3 soft = 1.0 - (1.0 - c) * (1.0 - blur * 0.65);
      c = mix(c, soft, uProFin.x * 0.48 * hiW);
    }
    if (uGrain.w > 0.002) {
      vec2 hp = 3.5 / uRes;
      vec3 hal = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        float a = float(i) * 1.5708 + 0.4;
        vec2 off = vec2(cos(a), sin(a)) * hp;
        vec3 s = texture(uSrc, clamp(uv + off, 0.0, 1.0)).rgb;
        float b = smoothstep(0.76, 0.98, max(s.r, max(s.g, s.b)));
        hal += vec3(1.0, 0.24, 0.05) * b;
      }
      c = clamp(c + (hal * 0.25) * uGrain.w * 0.55, 0.0, 1.0);
    }
    if (uProFin.y > 0.002) {
      float hl = smoothstep(0.5, 1.0, dot(c, vec3(0.2126, 0.7152, 0.0722)));
      c = clamp(c + vec3(0.09, 0.035, -0.045) * (uProFin.y * hl), 0.0, 1.0);
    }

    // 6b) Post-Crop Pro Vignette (Amount / Midpoint / Roundness / Feather)
    if (abs(uVgExt.x) > 0.002) {
      vec2 p = rawUv - 0.5;
      float asp = uRes.x / max(1.0, uRes.y);
      vec2 pa = vec2(p.x * mix(1.0, asp, clamp(0.5 - uVgExt.z * 0.5, 0.0, 1.0)), p.y);
      float roundExp = mix(2.0, 4.0, clamp(-uVgExt.z, 0.0, 1.0));
      float d = pow(pow(abs(pa.x * 2.0), roundExp) + pow(abs(pa.y * 2.0), roundExp), 1.0 / roundExp);
      float mid = mix(0.25, 0.95, clamp(uVgExt.y, 0.0, 1.0));
      float fth = mix(0.04, 0.65, clamp(uVgExt.w, 0.0, 1.0));
      float vig = smoothstep(mid - fth * 0.5, mid + fth * 0.75, d);
      if (uVgExt.x < 0.0) {
        c *= 1.0 - (-uVgExt.x) * 0.85 * vig;
      } else {
        c = mix(c, vec3(1.0), uVgExt.x * 0.55 * vig);
      }
    }

    // 6c) Multi-Scale Film Grain (Amount / Size / Roughness)
    if (uGrain.x > 0.002) {
      float scale = mix(1.0, 0.28, clamp(uGrain.y, 0.0, 1.0));
      vec2 gp = gl_FragCoord.xy * scale;
      float fine = hash12(gp) - 0.5;
      float clump = smoothNoise(gp * 0.35) - 0.5;
      float gVal = mix(fine, clump * 1.45, clamp(uGrain.z, 0.0, 1.0));
      float lumMask = 1.0 - 0.45 * abs(dot(c, vec3(0.299, 0.587, 0.114)) - 0.5);
      c = clamp(c + gVal * uGrain.x * 0.24 * lumMask, 0.0, 1.0);
    }

    // 6d) 3D Studio Relighting Engine (Sobel Surface Normals + Depth Curvature + Kelvin Key & Rim Light)
    if (uRelightOn == 1 && (uRelightPow.z > 0.002 || uRelightPow.w > 0.002 || uRelightMeta.y > 0.002)) {
      vec2 rp = 2.2 / uRes;
      float lL = dot(texture(uSrc, clamp(uv - vec2(rp.x, 0.0), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lR = dot(texture(uSrc, clamp(uv + vec2(rp.x, 0.0), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lU = dot(texture(uSrc, clamp(uv + vec2(0.0, rp.y), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lD = dot(texture(uSrc, clamp(uv - vec2(0.0, rp.y), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      vec2 subjVec = (uv - vec2(uFocusPt.x, 1.0 - uFocusPt.y)) * 1.4;
      vec3 N = normalize(vec3((lL - lR) * 3.4 - subjVec.x * 0.45, (lD - lU) * 3.4 - subjVec.y * 0.45, 0.88));
      float az = uRelightPow.x;
      float el = uRelightPow.y;
      vec3 L = normalize(vec3(cos(el) * cos(az), cos(el) * sin(az), sin(el)));
      float wrapNdotL = clamp((dot(N, L) + 0.38) / 1.38, 0.0, 1.0);
      float beamDist = length((uv - vec2(0.5 + cos(az) * 0.28, 0.5 + sin(az) * 0.28)) * vec2(uRes.x / max(1.0, uRes.y), 1.0));
      float spotFalloff = 1.0 - smoothstep(0.15, 1.15, beamDist) * 0.55;
      vec3 keyTint = uRelightMeta.x >= 0.0
        ? mix(vec3(1.0), vec3(1.16, 0.98, 0.78), uRelightMeta.x)
        : mix(vec3(1.0), vec3(0.78, 0.94, 1.18), -uRelightMeta.x);
      float lumNow = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float keyGain = wrapNdotL * spotFalloff * uRelightPow.z * 0.55;
      float fillGain = (1.0 - wrapNdotL) * (1.0 - smoothstep(0.0, 0.55, lumNow)) * uRelightPow.w * 0.48;
      float edgeMag = clamp((abs(lR - lL) + abs(lU - lD)) * 4.5, 0.0, 1.0);
      float rimGain = edgeMag * pow(1.0 - clamp(N.z, 0.0, 1.0), 1.4) * uRelightMeta.y * 0.85;
      vec3 lit = c * (1.0 + keyGain * keyTint + fillGain) + keyTint * (rimGain + keyGain * 0.08 * (1.0 - lumNow));
      c = clamp(mix(c, lit, 0.92), 0.0, 1.0);
    }

    // 6e) Portrait Frequency-Separation Skin & Iris Sparkle Engine
    if (uPort.x + uPort.y + uPort.z > 0.002) {
      vec3 hsvP = rgb2hsv(clamp(c, 0.0, 1.0));
      float skinHue = (hsvP.x < 0.13 || hsvP.x > 0.93) ? 1.0 : 0.0;
      float skinMask = skinHue * smoothstep(0.09, 0.24, hsvP.y) * (1.0 - smoothstep(0.68, 0.88, hsvP.y)) * smoothstep(0.14, 0.30, hsvP.z);
      if ((uPort.x > 0.002 || uPort.y > 0.002) && skinMask > 0.01) {
        vec2 bp = 2.6 / uRes;
        vec3 bSum = c;
        float wSum = 1.0;
        for (int i = 0; i < 4; i++) {
          float ang = float(i) * 1.5708 + 0.7854;
          vec3 s1 = texture(uSrc, clamp(uv + vec2(cos(ang), sin(ang)) * bp, 0.0, 1.0)).rgb;
          vec3 s2 = texture(uSrc, clamp(uv + vec2(cos(ang), sin(ang)) * bp * 2.0, 0.0, 1.0)).rgb;
          vec3 d1 = s1 - c;
          vec3 d2 = s2 - c;
          float w1 = exp(-dot(d1, d1) * 34.0);
          float w2 = exp(-dot(d2, d2) * 34.0) * 0.65;
          bSum += s1 * w1 + s2 * w2;
          wSum += w1 + w2;
        }
        vec3 biSmooth = bSum / wSum;
        if (uPort.x > 0.002) {
          c = mix(c, biSmooth, skinMask * uPort.x * 0.78);
        }
        if (uPort.y > 0.002) {
          // Even localized red/magenta blotchiness toward golden-warm natural skin
          float redExcess = max(0.0, c.r - (c.g * 0.78 + c.b * 0.25) - 0.12);
          c.r -= redExcess * skinMask * uPort.y * 0.42;
          c.g += redExcess * skinMask * uPort.y * 0.18;
        }
      }
      if (uPort.z > 0.002) {
        vec2 ep = 1.5 / uRes;
        vec3 locAvg = (
          texture(uSrc, clamp(uv + vec2(ep.x, 0.0), 0.0, 1.0)).rgb +
          texture(uSrc, clamp(uv - vec2(ep.x, 0.0), 0.0, 1.0)).rgb +
          texture(uSrc, clamp(uv + vec2(0.0, ep.y), 0.0, 1.0)).rgb +
          texture(uSrc, clamp(uv - vec2(0.0, ep.y), 0.0, 1.0)).rgb
        ) * 0.25;
        float eyeBand = smoothstep(0.12, 0.35, dot(c, vec3(0.299, 0.587, 0.114))) * (1.0 - smoothstep(0.75, 0.96, dot(c, vec3(0.299, 0.587, 0.114))));
        float catchSpark = smoothstep(0.65, 0.95, max(c.r, max(c.g, c.b))) * uPort.z * 0.18;
        c = clamp(c + (c - locAvg) * (uPort.z * 0.52 * eyeBand) + vec3(catchSpark), 0.0, 1.0);
      }
    }

    // 6f) Solar Time-of-Day & Volumetric Mist Engine
    if (abs(uAtmo.x) > 0.002 || uAtmo.y > 0.002) {
      float lumAt = dot(c, vec3(0.2126, 0.7152, 0.0722));
      if (uAtmo.x > 0.002) {
        // Golden Hour directional amber bloom & warm highlight glow
        float sunGlow = 1.0 - smoothstep(0.0, 1.1, length(uv - vec2(0.78, 0.76)));
        vec3 gold = c * vec3(1.0 + 0.22 * uAtmo.x, 1.0 + 0.06 * uAtmo.x, 1.0 - 0.18 * uAtmo.x);
        gold += vec3(0.24, 0.12, 0.02) * (uAtmo.x * sunGlow * smoothstep(0.25, 0.95, lumAt));
        c = clamp(mix(c, gold, 0.85), 0.0, 1.0);
      } else if (uAtmo.x < -0.002) {
        // Blue Hour atmospheric twilight scatter
        float bh = -uAtmo.x;
        vec3 blueH = c * vec3(1.0 - 0.24 * bh, 1.0 - 0.05 * bh, 1.0 + 0.22 * bh);
        blueH += vec3(0.02, 0.06, 0.15) * bh * (1.0 - lumAt * 0.6);
        c = clamp(mix(c, blueH, 0.86), 0.0, 1.0);
      }
      if (uAtmo.y > 0.002) {
        float hMask = smoothstep(0.15, 0.92, uv.y) * 0.65 + 0.35;
        float fogW = uAtmo.y * 0.44 * hMask * (0.4 + 0.6 * smoothstep(0.1, 0.85, lumAt));
        vec3 mistCol = uAtmo.x >= 0.0
          ? mix(vec3(0.84, 0.87, 0.90), vec3(0.96, 0.86, 0.72), max(0.0, uAtmo.x))
          : mix(vec3(0.84, 0.87, 0.90), vec3(0.56, 0.68, 0.84), max(0.0, -uAtmo.x));
        c = mix(c, mistCol, clamp(fogW, 0.0, 0.75));
      }
    }

    // 6g) Skin-Protected Color Harmonics Sculptor
    if (uHarm.x >= 0.5 && uHarm.y > 0.002) {
      vec3 hsvH = rgb2hsv(clamp(c, 0.0, 1.0));
      float isSkin = ((hsvH.x < 0.12 || hsvH.x > 0.93) ? 1.0 : 0.0) * smoothstep(0.10, 0.25, hsvH.y) * (1.0 - smoothstep(0.68, 0.88, hsvH.y)) * smoothstep(0.16, 0.32, hsvH.z);
      float hm = floor(uHarm.x + 0.5);
      float lumH = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 hTarget = c;
      if (hm < 1.5) {
        // 1: Teal Shadows & Amber Highlights
        vec3 teal = vec3(0.06, 0.62, 0.74);
        vec3 gold = vec3(1.00, 0.68, 0.28);
        hTarget = mix(c * mix(vec3(1.0), teal * 1.45, 1.0 - smoothstep(0.08, 0.58, lumH)),
                      c * mix(vec3(1.0), gold * 1.25, smoothstep(0.42, 0.92, lumH)), 0.55);
      } else if (hm < 2.5) {
        // 2: Split Crimson / Cobalt Cinema
        vec3 cob = vec3(0.22, 0.44, 0.95);
        vec3 crim = vec3(0.95, 0.34, 0.36);
        hTarget = mix(c * cob * 1.35, c * crim * 1.35, smoothstep(0.35, 0.78, lumH));
      } else if (hm < 3.5) {
        // 3: Analogous Emerald & Sunlit Ochre
        vec3 em = vec3(0.16, 0.74, 0.56);
        vec3 oc = vec3(0.96, 0.76, 0.32);
        hTarget = mix(c * em * 1.35, c * oc * 1.25, smoothstep(0.32, 0.82, lumH));
      } else if (hm < 4.5) {
        // 4: Silver Bleach Bypass
        vec3 bwH = vec3(lumH);
        vec3 highCon = clamp((bwH - 0.5) * 1.45 + 0.5, 0.0, 1.0);
        hTarget = mix(c, highCon, 0.72);
      } else {
        // 5: Portra Silk Warm Pastel
        hTarget = clamp(c * vec3(1.05, 1.01, 0.94) + vec3(0.03, 0.02, 0.01) * (1.0 - lumH), 0.0, 1.0);
      }
      float protect = 1.0 - isSkin * 0.86;
      c = clamp(mix(c, hTarget, uHarm.y * 0.72 * protect), 0.0, 1.0);
    }

    // 6h) Optical Lens Physics: Edge Prism Dispersion, Black Pro-Mist & Anamorphic Horizontal Streak Flares
    if (uCineOpt.w > 0.002) {
      vec2 radV = uv - 0.5;
      float r2 = dot(radV, radV);
      vec2 disp = radV * (uCineOpt.w * 0.014 * r2);
      float rCh = texture(uSrc, clamp(uv + disp, 0.0, 1.0)).r;
      float bCh = texture(uSrc, clamp(uv - disp, 0.0, 1.0)).b;
      c.r = mix(c.r, rCh, 0.75);
      c.b = mix(c.b, bCh, 0.75);
    }
    if (uCineOpt.z > 0.002) {
      vec2 mp = 4.5 / uRes;
      vec3 glowSum = vec3(0.0);
      for (int i = 0; i < 6; i++) {
        float ang = float(i) * 1.047197;
        vec2 off = vec2(cos(ang), sin(ang)) * mp;
        vec3 s1 = texture(uSrc, clamp(uv + off, 0.0, 1.0)).rgb;
        vec3 s2 = texture(uSrc, clamp(uv + off * 2.2, 0.0, 1.0)).rgb;
        glowSum += s1 * 0.6 + s2 * 0.4;
      }
      glowSum /= 6.0;
      float hlM = smoothstep(0.32, 0.95, dot(glowSum, vec3(0.299, 0.587, 0.114)));
      float shadowGuard = smoothstep(0.06, 0.35, dot(c, vec3(0.299, 0.587, 0.114)));
      vec3 mistBlend = 1.0 - (1.0 - c) * (1.0 - glowSum * 0.58);
      c = clamp(mix(c, mistBlend, uCineOpt.z * 0.62 * hlM * shadowGuard), 0.0, 1.0);
    }
    if (uCineOpt.x > 0.002) {
      vec3 streakTint = hsl2rgb(uCineOpt.y, 0.88);
      float streakAcc = 0.0;
      float stepX = 10.0 / max(240.0, uRes.x);
      for (int k = -7; k <= 7; k++) {
        if (k == 0) continue;
        float fk = float(k);
        vec3 hs = texture(uSrc, clamp(uv + vec2(fk * stepX, 0.0), 0.0, 1.0)).rgb;
        float spk = smoothstep(0.76, 0.98, max(hs.r, max(hs.g, hs.b)));
        float fall = exp(-abs(fk) * 0.24);
        streakAcc += spk * fall;
      }
      c = clamp(c + streakTint * (streakAcc * 0.095 * uCineOpt.x), 0.0, 1.0);
    }

    // 6i) Optical Purple & Green Chromatic Defringe
    if (uOptFx.z > 0.002 || uOptFx.w > 0.002) {
      vec2 dp = 1.5 / uRes;
      float lC = dot(c, vec3(0.299, 0.587, 0.114));
      float lL = dot(texture(uSrc, clamp(uv - vec2(dp.x, 0.0), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lR = dot(texture(uSrc, clamp(uv + vec2(dp.x, 0.0), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lU = dot(texture(uSrc, clamp(uv - vec2(0.0, dp.y), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lD = dot(texture(uSrc, clamp(uv + vec2(0.0, dp.y), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float edgeC = smoothstep(0.05, 0.35, max(abs(lL - lR), abs(lU - lD)));
      if (uOptFx.z > 0.002) {
        float purp = clamp((c.r + c.b) * 0.5 - c.g, 0.0, 1.0);
        float pMask = smoothstep(0.06, 0.38, purp) * edgeC * uOptFx.z;
        c = mix(c, vec3(lC), clamp(pMask * 0.92, 0.0, 0.92));
      }
      if (uOptFx.w > 0.002) {
        float grn = clamp(c.g - (c.r + c.b) * 0.5, 0.0, 1.0);
        float gMask = smoothstep(0.05, 0.34, grn) * edgeC * uOptFx.w;
        c = mix(c, vec3(lC), clamp(gMask * 0.92, 0.0, 0.92));
      }
    }

    // 6j) Sharpening Edge Masking & Edge Mask Visualizer
    if (uOptFx.x > 0.002 || uOptFx.y > 0.5) {
      vec2 sp = 1.25 / uRes;
      vec3 cL = texture(uSrc, clamp(uv - vec2(sp.x, 0.0), 0.0, 1.0)).rgb;
      vec3 cR = texture(uSrc, clamp(uv + vec2(sp.x, 0.0), 0.0, 1.0)).rgb;
      vec3 cU = texture(uSrc, clamp(uv - vec2(0.0, sp.y), 0.0, 1.0)).rgb;
      vec3 cD = texture(uSrc, clamp(uv + vec2(0.0, sp.y), 0.0, 1.0)).rgb;
      float gX = abs(dot(cR - cL, vec3(0.299, 0.587, 0.114)));
      float gY = abs(dot(cD - cU, vec3(0.299, 0.587, 0.114)));
      float edgeMag = clamp(sqrt(gX * gX + gY * gY) * 3.2, 0.0, 1.0);
      float edgeMask = smoothstep(uOptFx.x * 0.28, uOptFx.x * 0.28 + 0.16, edgeMag);
      if (uOptFx.y > 0.5) {
        c = vec3(edgeMask);
      } else {
        vec3 locAvgS = (cL + cR + cU + cD) * 0.25;
        vec3 hiFreq = c - locAvgS;
        c = clamp(c + hiFreq * (0.42 * edgeMask), 0.0, 1.0);
      }
    }

    // 6k) 8-Channel B&W Monochrome Luminance Mix
    if (uBwOn == 1 && uOptFx.y < 0.5) {
      float lumBw = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 hsvB = rgb2hsv(clamp(c, 0.0, 1.0));
      float deg = hsvB.x * 360.0;
      float wR = max(0.0, 1.0 - min(abs(deg - 0.0), 360.0 - deg) / 35.0);
      float wO = max(0.0, 1.0 - abs(deg - 30.0) / 30.0);
      float wY = max(0.0, 1.0 - abs(deg - 60.0) / 35.0);
      float wG = max(0.0, 1.0 - abs(deg - 120.0) / 55.0);
      float wA = max(0.0, 1.0 - abs(deg - 180.0) / 45.0);
      float wB = max(0.0, 1.0 - abs(deg - 235.0) / 45.0);
      float wP = max(0.0, 1.0 - abs(deg - 275.0) / 40.0);
      float wM = max(0.0, 1.0 - abs(deg - 320.0) / 40.0);
      float wSum = wR + wO + wY + wG + wA + wB + wP + wM + 1e-4;
      float mixShift = (
        wR * uBw1.x + wO * uBw1.y + wY * uBw1.z + wG * uBw1.w +
        wA * uBw2.x + wB * uBw2.y + wP * uBw2.z + wM * uBw2.w
      ) / wSum;
      float bwVal = clamp(lumBw + mixShift * hsvB.y * 0.45, 0.0, 1.0);
      c = vec3(bwVal);
    }

    // 6l) Quantum III: Dual-Gel Chromatic Studio Rim Mixer
    if (uGel.x > 0.5 && uGel.w > 0.002 && uOptFx.y < 0.5) {
      vec2 gp = 2.0 / uRes;
      float lL = dot(texture(uSrc, clamp(uv - vec2(gp.x, 0.0), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lR = dot(texture(uSrc, clamp(uv + vec2(gp.x, 0.0), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lU = dot(texture(uSrc, clamp(uv - vec2(0.0, gp.y), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lD = dot(texture(uSrc, clamp(uv + vec2(0.0, gp.y), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
      float rimMag = clamp(sqrt((lR - lL) * (lR - lL) + (lD - lU) * (lD - lU)) * 3.8, 0.0, 1.0);
      float lat = clamp((uv.x - 0.5) * 2.0, -1.0, 1.0);
      float leftW = clamp((1.0 - smoothstep(-0.15, 0.65, uv.x)) * (0.28 + 0.72 * rimMag) + max(0.0, lR - lL) * 1.4, 0.0, 1.0);
      float rightW = clamp(smoothstep(0.35, 1.15, uv.x) * (0.28 + 0.72 * rimMag) + max(0.0, lL - lR) * 1.4, 0.0, 1.0);
      vec3 leftGel = hsl2rgb(uGel.y, 0.92);
      vec3 rightGel = hsl2rgb(uGel.z, 0.92);
      float lumG = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float midMask = smoothstep(0.06, 0.45, lumG) * (1.0 - smoothstep(0.88, 1.0, lumG) * 0.4);
      vec3 gelAdd = (leftGel * leftW + rightGel * rightW) * (uGel.w * 0.42 * midMask * (0.55 + 0.45 * abs(lat)));
      c = clamp(1.0 - (1.0 - c) * (1.0 - gelAdd), 0.0, 1.0);
    }

    // 6m) Physical Optical Lens Filter Rack (UV/81A/80A/Didymium/FL-D/IR720/Aerochrome, CPL, ND + Silk, GND, Starburst)
    if (uNd.z > 0.002 && uOptFx.y < 0.5) {
      // Long-exposure water/cloud silk motion blur gated to smooth bright surfaces (preserves sharp rock/architecture edges)
      vec2 sp = 4.2 / uRes;
      float lC = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float lE = dot(texture(uSrc, clamp(uv + vec2(sp.x, 0.0), 0.0, 1.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
      float lW = dot(texture(uSrc, clamp(uv - vec2(sp.x, 0.0), 0.0, 1.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
      float lN = dot(texture(uSrc, clamp(uv + vec2(0.0, sp.y), 0.0, 1.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
      float lS = dot(texture(uSrc, clamp(uv - vec2(0.0, sp.y), 0.0, 1.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
      float edgeG = abs(lE - lW) + abs(lN - lS);
      float flowGate = smoothstep(0.22, 0.55, lC) * (1.0 - smoothstep(0.06, 0.24, edgeG));
      if (flowGate > 0.01) {
        vec3 accNd = c;
        float wNd = 1.0;
        for (int k = 1; k <= 5; k++) {
          float fk = float(k) * 0.42;
          vec2 off1 = vec2(sp.x * fk * 2.2, sp.y * fk * 0.45);
          vec3 p1 = texture(uSrc, clamp(uv + off1, 0.0, 1.0)).rgb;
          vec3 p2 = texture(uSrc, clamp(uv - off1, 0.0, 1.0)).rgb;
          float d1 = exp(-dot(p1 - c, p1 - c) * 18.0);
          float d2 = exp(-dot(p2 - c, p2 - c) * 18.0);
          accNd += p1 * d1 + p2 * d2;
          wNd += d1 + d2;
        }
        c = mix(c, accNd / wNd, uNd.z * flowGate * 0.88);
      }
    }

    if (uNd.x > 0.05 && uNd.y < 0.5 && uOptFx.y < 0.5) {
      // Solid ND Optical Density attenuation (when Shutter Compensation is OFF, attenuates exposure in stops)
      float cut = pow(2.0, -uNd.x * 0.55);
      c = clamp(c * cut, 0.0, 1.0);
    }

    if (uCpl.x > 0.002 && uOptFx.y < 0.5) {
      // Circular Polarizer (CPL): Malus's law ring efficiency cos^2(theta - theta_max)
      float malus = 0.22 + 0.78 * pow(cos(uCpl.y - 0.610865), 2.0);
      float pEff = uCpl.x * malus;
      vec3 hsvC = rgb2hsv(clamp(c, 0.0, 1.0));
      float deg = hsvC.x * 360.0;
      float isSkin = ((deg < 42.0 || deg > 335.0) ? 1.0 : 0.0) * smoothstep(0.10, 0.25, hsvC.y) * (1.0 - smoothstep(0.68, 0.88, hsvC.y));
      // 1) Specular Fresnel reflection veil suppression on low-sat dielectric surfaces (water, glass, foliage sheen)
      float mnC = min(c.r, min(c.g, c.b));
      float mxC = max(c.r, max(c.g, c.b));
      float lumC = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float specVeil = mnC * (1.0 - hsvC.y * 1.15) * smoothstep(0.18, 0.78, lumC);
      float veilAmt = clamp(specVeil * 0.42 * pEff * (1.0 - isSkin * 0.85), 0.0, 0.45);
      vec3 deglared = clamp((c - vec3(veilAmt)) / max(0.55, 1.0 - veilAmt * 0.92), 0.0, 1.0);
      c = mix(c, deglared, 0.85);
      // 2) Rayleigh sky blue & water polarization + lush foliage cuticle punch
      float blueBand = (1.0 - clamp(abs(deg - 212.0) / 58.0, 0.0, 1.0)) * smoothstep(0.12, 0.65, hsvC.y);
      float skyGrad = smoothstep(0.15, 0.92, rawUv.y) * 0.65 + 0.35;
      float greenBand = (1.0 - clamp(abs(deg - 118.0) / 52.0, 0.0, 1.0)) * smoothstep(0.10, 0.65, hsvC.y);
      c *= mix(1.0, 1.0 - 0.36 * pEff * skyGrad, blueBand);
      float lumP = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = clamp(mix(vec3(lumP), c, 1.0 + (blueBand * 0.34 + greenBand * 0.26) * pEff), 0.0, 1.0);
    }

    if (uGnd.x > 0.02 && uOptFx.y < 0.5) {
      // Graduated Neutral Density (Soft / Medium / Hard / Reverse Horizon Edge)
      vec2 gp = rawUv - vec2(0.5, uGnd.y);
      float ca = cos(uGnd.z), sa = sin(uGnd.z);
      float proj = -gp.x * sa + gp.y * ca; // positive above tilted horizon line
      float gm = floor(uGnd.w + 0.5);
      float wGrad = 0.0;
      if (gm < 0.5) {
        wGrad = smoothstep(-0.22, 0.22, proj); // Soft edge
      } else if (gm < 1.5) {
        wGrad = smoothstep(-0.10, 0.10, proj); // Medium edge
      } else if (gm < 2.5) {
        wGrad = smoothstep(-0.025, 0.025, proj); // Hard edge
      } else {
        // Reverse GND: strongest right above sunset horizon, tapering softly toward zenith
        wGrad = smoothstep(-0.04, 0.03, proj) * (1.0 - 0.58 * smoothstep(0.06, 0.55, proj));
      }
      float gCut = pow(2.0, -uGnd.x * 0.68 * wGrad);
      c = clamp(c * gCut, 0.0, 1.0);
    }

    if (uCpl.z >= 0.5 && uCpl.w > 0.002 && uOptFx.y < 0.5) {
      // Optical Screw-In Glass Transmittance Filters (1..14)
      float gMode = floor(uCpl.z + 0.5);
      float gStr = uCpl.w;
      vec3 fCol = c;
      if (gMode < 1.5) {
        // 1: UV / Haze Cut
        float hazeV = min(c.b, dot(c, vec3(0.2, 0.35, 0.45))) * 0.22 * gStr;
        fCol = clamp((c - vec3(hazeV * 0.55, hazeV * 0.72, hazeV * 1.15)) / max(0.65, 1.0 - hazeV), 0.0, 1.0);
      } else if (gMode < 2.5) {
        // 2: 81A Subtle Warming Amber
        fCol = clamp(c * mix(vec3(1.0), vec3(1.07, 1.00, 0.88), gStr), 0.0, 1.0);
      } else if (gMode < 3.5) {
        // 3: 81B Deep Sunset Warming
        fCol = clamp(c * mix(vec3(1.0), vec3(1.12, 1.01, 0.82), gStr), 0.0, 1.0);
      } else if (gMode < 4.5) {
        // 4: 80A Cooling Tungsten-to-Daylight
        fCol = clamp(c * mix(vec3(1.0), vec3(0.86, 0.98, 1.15), gStr), 0.0, 1.0);
      } else if (gMode < 5.5) {
        // 5: 85B Warm Amber Cinema
        fCol = clamp(c * mix(vec3(1.0), vec3(1.15, 1.02, 0.80), gStr), 0.0, 1.0);
      } else if (gMode < 6.5) {
        // 6: Didymium Redhancer
        vec3 hsvD = rgb2hsv(clamp(c, 0.0, 1.0));
        float redOrange = clamp(1.0 - min(abs(hsvD.x * 360.0 - 14.0), 360.0 - hsvD.x * 360.0) / 42.0, 0.0, 1.0);
        float yelNotch = clamp(1.0 - abs(hsvD.x * 360.0 - 58.0) / 22.0, 0.0, 1.0);
        float lumD = dot(c, vec3(0.2126, 0.7152, 0.0722));
        fCol = mix(c, clamp(c * mix(vec3(1.0), vec3(1.18, 0.94, 0.95), redOrange * 0.75) * (1.0 - yelNotch * 0.14), 0.0, 1.0), gStr);
        fCol = clamp(mix(vec3(lumD), fCol, 1.0 + redOrange * 0.28 * gStr), 0.0, 1.0);
      } else if (gMode < 7.5) {
        // 7: FL-D Fluorescent Magenta Neutralizer
        fCol = clamp(c * mix(vec3(1.0), vec3(1.07, 0.90, 1.06), gStr), 0.0, 1.0);
      } else if (gMode < 8.5) {
        // 8: Infrared R72 (720nm Wood Effect B&W)
        vec3 hsvI = rgb2hsv(clamp(c, 0.0, 1.0));
        float dI = hsvI.x * 360.0;
        float leafGlow = clamp(1.0 - abs(dI - 108.0) / 62.0, 0.0, 1.0) * smoothstep(0.08, 0.45, hsvI.y);
        float skyDrop = clamp(1.0 - abs(dI - 216.0) / 56.0, 0.0, 1.0) * smoothstep(0.08, 0.45, hsvI.y);
        float irL = clamp(dot(c, vec3(0.45, 0.50, 0.05)) + leafGlow * 0.56 - skyDrop * 0.48, 0.0, 1.0);
        irL = clamp((irL - 0.5) * 1.24 + 0.5, 0.0, 1.0);
        fCol = mix(c, vec3(irL), gStr);
      } else if (gMode < 9.5) {
        // 9: Kodak Aerochrome 1443 Infrared Color
        vec3 hsvA = rgb2hsv(clamp(c, 0.0, 1.0));
        float dA = hsvA.x * 360.0;
        float veg = clamp(1.0 - abs(dA - 108.0) / 58.0, 0.0, 1.0) * smoothstep(0.10, 0.45, hsvA.y);
        float skyA = clamp(1.0 - abs(dA - 215.0) / 50.0, 0.0, 1.0) * smoothstep(0.10, 0.5, hsvA.y);
        vec3 aero = mix(c, vec3(clamp(c.g * 1.38 + c.r * 0.25, 0.0, 1.0), c.r * 0.38, c.g * 0.52 + c.b * 0.22), veg * 0.92);
        aero = mix(aero, aero * vec3(0.65, 0.85, 1.22), skyA * 0.72);
        fCol = clamp(mix(c, aero, gStr), 0.0, 1.0);
      } else if (gMode < 10.5) {
        // 10: 80B Deep Daylight Cooling
        fCol = clamp(c * mix(vec3(1.0), vec3(0.78, 0.95, 1.22), gStr), 0.0, 1.0);
      } else if (gMode < 11.5) {
        // 11: Amber Gold Polarized Warmth
        fCol = clamp(c * mix(vec3(1.0), vec3(1.14, 1.04, 0.82), gStr * 1.1), 0.0, 1.0);
      } else if (gMode < 12.5) {
        // 12: Green Foliage Contrast (X0)
        float gLum = dot(c, vec3(0.15, 0.78, 0.07));
        fCol = mix(c, clamp(c * vec3(0.92, 1.16, 0.90), 0.0, 1.0), gStr);
      } else if (gMode < 13.5) {
        // 13: Red 25A Monochrome Contrast
        float rMono = dot(c, vec3(0.78, 0.18, 0.04));
        fCol = mix(c, vec3(rMono), gStr);
      } else {
        // 14: Polarized Neutral Haze+
        float pN = dot(c, vec3(0.2126, 0.7152, 0.0722));
        fCol = mix(c, clamp(c * 1.08 - vec3(0.04 * gStr), 0.0, 1.0), gStr);
      }
      c = fCol;
    }

    if (uStar.x > 0.002 && uOptFx.y < 0.5) {
      // Cross-Screen Starburst Diffraction Grating (4-pt / 6-pt / 8-pt on specular peaks)
      int rays = uStar.y > 7.0 ? 4 : (uStar.y > 5.0 ? 3 : 2);
      float stepLen = 0.0048;
      float asp = uRes.x / max(1.0, uRes.y);
      vec3 starAcc = vec3(0.0);
      for (int rIdx = 0; rIdx < 4; rIdx++) {
        if (rIdx >= rays) break;
        float theta = uStar.z + float(rIdx) * (3.14159265 / float(rays));
        vec2 dir = vec2(cos(theta) / asp, sin(theta));
        for (int s = 1; s <= 9; s++) {
          float fs = float(s);
          float fall = exp(-fs * 0.30);
          vec2 dUv = dir * (fs * stepLen);
          vec3 sp1 = texture(uSrc, clamp(uv + dUv, 0.0, 1.0)).rgb;
          vec3 sp2 = texture(uSrc, clamp(uv - dUv, 0.0, 1.0)).rgb;
          float pk1 = smoothstep(0.84, 0.99, max(sp1.r, max(sp1.g, sp1.b)));
          float pk2 = smoothstep(0.84, 0.99, max(sp2.r, max(sp2.g, sp2.b)));
          // Subtle spectral grating fringe
          vec3 tint1 = mix(vec3(1.0), vec3(1.08, 0.98, 0.88), fract(fs * 0.33));
          starAcc += (sp1 * pk1 + sp2 * pk2) * fall * tint1;
        }
      }
      c = clamp(c + starAcc * (0.14 * uStar.x), 0.0, 1.0);
    }

    // 7) Soft Proofing & Gamut Warning (viewport-only)
    if (uProofOn == 1) {
      vec3 pre = c;
      if (uProofProf == 1) {
        c = clamp(mix(pre, pow(pre, vec3(0.96)), 0.15), 0.0, 1.0);
      } else if (uProofProf == 2) {
        c = clamp(pre * vec3(0.97, 1.01, 1.02), 0.0, 1.0);
      } else if (uProofProf == 3) {
        float gy = dot(pre, vec3(0.2126, 0.7152, 0.0722));
        vec3 desat = mix(vec3(gy), pre, 0.84);
        c = mix(vec3(0.045, 0.043, 0.042), vec3(0.96, 0.95, 0.92), desat);
      }
      if (uProofGamut == 1) {
        float sat = max(max(pre.r, pre.g), pre.b) - min(min(pre.r, pre.g), pre.b);
        float maxC = max(max(pre.r, pre.g), pre.b);
        float minC = min(min(pre.r, pre.g), pre.b);
        bool oog = (uProofProf == 3 && (sat > 0.62 || maxC > 0.94 || minC < 0.02)) ||
                   (uProofProf != 3 && (maxC > 0.985 || (sat > 0.88 && maxC > 0.75)));
        if (oog) {
          c = mix(c, uProofProf == 3 ? vec3(1.0, 0.12, 0.78) : vec3(0.0, 0.92, 1.0), 0.72);
        }
      }
    }

    // 7b) Ansel Adams 11-Zone False-Color X-Ray Map (viewport-only analytical guide)
    if (uZoneXray == 1) {
      float zY = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
      vec3 zCol;
      if (zY < 0.04) zCol = vec3(0.14, 0.04, 0.24);       // Zone 0: Pure Black
      else if (zY < 0.12) zCol = vec3(0.18, 0.12, 0.56);  // Zone I-II: Deep Shadow
      else if (zY < 0.24) zCol = vec3(0.10, 0.42, 0.88);  // Zone III: Textured Shadow
      else if (zY < 0.40) zCol = vec3(0.12, 0.72, 0.78);  // Zone IV: Dark Foliage / Shadow Skin
      else if (zY < 0.54) zCol = vec3(0.16, 0.80, 0.42);  // Zone V: 18% Middle Gray
      else if (zY < 0.68) zCol = vec3(0.95, 0.76, 0.24);  // Zone VI: Ideal Skin Value
      else if (zY < 0.80) zCol = vec3(0.98, 0.56, 0.22);  // Zone VII: Light Skin / Bright Detail
      else if (zY < 0.92) zCol = vec3(0.98, 0.90, 0.46);  // Zone VIII: Textured Highlight
      else zCol = vec3(0.98, 0.18, 0.30);                 // Zone IX-X: Specular / Clipping Risk
      c = mix(vec3(zY) * 0.25, zCol, 0.86);
    }

    o = vec4(clamp(c, 0.0, 1.0), 1.0);
  }`;

  try {
    const vsSrc = `#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}`;
    const mk = (t, s) => {
      const sh = gl.createShader(t);
      gl.shaderSource(sh, s);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
      return sh;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, mk(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, LRC_FS));
    gl.linkProgram(pr);
    if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      LRC_PROG = pr;
      LRC_TEX = gl.createTexture();
      gl.activeTexture(gl.TEXTURE13);
      gl.bindTexture(gl.TEXTURE_2D, LRC_TEX);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      LRC_LUT_TEX = gl.createTexture();
      gl.activeTexture(gl.TEXTURE14);
      gl.bindTexture(gl.TEXTURE_2D, LRC_LUT_TEX);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
    }
  } catch (err) {
    console.warn('LRC GL shader skipped:', err);
  }

  function lrcIsActive(ls, includeProof) {
    if (!ls) return includeProof && PROOF_ON;
    if (includeProof && (PROOF_ON || (ls.pc_on && PC_MASK_VIS) || ls.lens_depth_vis || ls.zone_xray || ls.sh_mask_vis)) return true;
    if (ls.profile && ls.profile !== 'standard') return true;
    if (ls.lut && ls.lut.size >= 2) return true;
    if (ls.pc_on || ls.hdr_on || ls.rl_on || ls.bw_on || ls.gel_on) return true;
    const keys = [
      'cg_sh_s', 'cg_sh_l', 'cg_md_s', 'cg_md_l', 'cg_hi_s', 'cg_hi_l', 'cg_gl_s', 'cg_gl_l',
      'cal_st', 'cal_rh', 'cal_rs', 'cal_gh', 'cal_gs', 'cal_bh', 'cal_bs', 'pro_bloom', 'pro_warmth',
      'p_sh', 'p_dk', 'p_lt', 'p_hi', 'vg_pro', 'grain_amt', 'halation', 'hdr_trim', 'tr_asp', 'tr_scl', 'tr_x', 'tr_y',
      'skin_smooth', 'skin_even', 'eye_pop', 'atmo_time', 'atmo_mist',
      'ana_flare', 'pro_mist', 'lens_prism', 'harm_amt',
      'sh_mask', 'def_p', 'def_g',
      'cpl_amt', 'gnd_stops', 'nd_stops', 'nd_silk', 'star_amt', 'opt_glass',
    ];
    return keys.some((k) => Math.abs(Number(ls[k] || 0)) > 0.001);
  }

  function uploadLutTexture(lutObj) {
    if (!lutObj || !lutObj.size || !Array.isArray(lutObj.table)) return 0;
    const N = lutObj.size | 0;
    const key = `${lutObj.title}:${N}:${lutObj.table.length}`;
    gl.activeTexture(gl.TEXTURE14);
    gl.bindTexture(gl.TEXTURE_2D, LRC_LUT_TEX);
    if (key !== LRC_LUT_KEY) {
      const w = N * N, h = N;
      const rgba = new Uint8Array(w * h * 4);
      for (let b = 0; b < N; b++) {
        for (let g = 0; g < N; g++) {
          for (let r = 0; r < N; r++) {
            const srcIdx = ((b * N + g) * N + r) * 3;
            const px = (g * w) + (b * N + r);
            rgba[px * 4] = Math.max(0, Math.min(255, Math.round((lutObj.table[srcIdx] ?? 0) * 255)));
            rgba[px * 4 + 1] = Math.max(0, Math.min(255, Math.round((lutObj.table[srcIdx + 1] ?? 0) * 255)));
            rgba[px * 4 + 2] = Math.max(0, Math.min(255, Math.round((lutObj.table[srcIdx + 2] ?? 0) * 255)));
            rgba[px * 4 + 3] = 255;
          }
        }
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      LRC_LUT_KEY = key;
    }
    return N;
  }

  function applyLrcUniforms(ls, w, h, allowProof) {
    const profMap = { standard: 0, portrait: 1, vivid: 2, landscape: 3, flat: 4, mono: 5 };
    const proofMap = { srgb: 0, p3: 1, adobergb: 2, cmyk: 3 };
    const lutN = ls.lut ? uploadLutTexture(ls.lut) : 0;

    gl.useProgram(LRC_PROG);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uSrc'), 13);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uLut'), 14);
    gl.uniform2f(gl.getUniformLocation(LRC_PROG, 'uRes'), w, h);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uProf'), profMap[ls.profile] ?? 0);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uLutSize'), lutN);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uProofOn'), allowProof && PROOF_ON ? 1 : 0);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uProofProf'), proofMap[PROOF_PROF] ?? 0);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uProofGamut'), allowProof && PROOF_ON && PROOF_GAMUT ? 1 : 0);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uPcOn'), ls.pc_on ? 1 : 0);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uPcMask'), allowProof && PC_MASK_VIS ? 1 : 0);

    gl.uniform3f(gl.getUniformLocation(LRC_PROG, 'uCgSh'), (ls.cg_sh_h || 0) / 360, (ls.cg_sh_s || 0) / 100, (ls.cg_sh_l || 0) / 100);
    gl.uniform3f(gl.getUniformLocation(LRC_PROG, 'uCgMd'), (ls.cg_md_h || 0) / 360, (ls.cg_md_s || 0) / 100, (ls.cg_md_l || 0) / 100);
    gl.uniform3f(gl.getUniformLocation(LRC_PROG, 'uCgHi'), (ls.cg_hi_h || 0) / 360, (ls.cg_hi_s || 0) / 100, (ls.cg_hi_l || 0) / 100);
    gl.uniform3f(gl.getUniformLocation(LRC_PROG, 'uCgGl'), (ls.cg_gl_h || 0) / 360, (ls.cg_gl_s || 0) / 100, (ls.cg_gl_l || 0) / 100);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCgBal'), (ls.cg_bal || 0) / 100);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCgBlnd'), (ls.cg_blnd ?? 50) / 100);

    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCalSt'), +ls.cal_st || 0);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCalRh'), +ls.cal_rh || 0);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCalRs'), +ls.cal_rs || 0);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCalGh'), +ls.cal_gh || 0);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCalGs'), +ls.cal_gs || 0);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCalBh'), +ls.cal_bh || 0);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uCalBs'), +ls.cal_bs || 0);

    gl.uniform3f(gl.getUniformLocation(LRC_PROG, 'uPcTarget'), +ls.pc_r || 0.85, +ls.pc_g || 0.35, +ls.pc_b || 0.3);
    gl.uniform3f(gl.getUniformLocation(LRC_PROG, 'uPcShift'), +ls.pc_dh || 0, +ls.pc_ds || 0, +ls.pc_dl || 0);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uPcRng'), Math.max(0.05, +ls.pc_rng || 0.25));
    gl.uniform2f(gl.getUniformLocation(LRC_PROG, 'uProFin'), (ls.pro_bloom || 0) / 100, (ls.pro_warmth || 0) / 100);
    gl.uniform4f(gl.getUniformLocation(LRC_PROG, 'uParam'), (ls.p_sh || 0) / 100, (ls.p_dk || 0) / 100, (ls.p_lt || 0) / 100, (ls.p_hi || 0) / 100);
    gl.uniform4f(gl.getUniformLocation(LRC_PROG, 'uVgExt'), (ls.vg_pro || 0) / 100, (ls.vg_mid ?? 50) / 100, (ls.vg_rnd || 0) / 100, (ls.vg_fth ?? 50) / 100);
    gl.uniform4f(gl.getUniformLocation(LRC_PROG, 'uGrain'), (ls.grain_amt || 0) / 100, (ls.grain_sz ?? 25) / 100, (ls.grain_rg ?? 50) / 100, (ls.halation || 0) / 100);
    gl.uniform4f(gl.getUniformLocation(LRC_PROG, 'uTr'), (ls.tr_asp || 0) / 100, (ls.tr_scl || 0) / 100, (ls.tr_x || 0) / 100, (ls.tr_y || 0) / 100);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uHdrOn'), ls.hdr_on ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(LRC_PROG, 'uHdrTrim'), (ls.hdr_trim || 0) / 100);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uDepthVis'), allowProof && ls.lens_depth_vis ? 1 : 0);
    const fxPt = typeof V !== 'undefined' && V ? [V.fx ?? 0.5, V.fy ?? 0.5] : [0.5, 0.5];
    gl.uniform2f(gl.getUniformLocation(LRC_PROG, 'uFocusPt'), fxPt[0], fxPt[1]);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uRelightOn'), ls.rl_on ? 1 : 0);
    gl.uniform4f(
      gl.getUniformLocation(LRC_PROG, 'uRelightPow'),
      ((ls.rl_az ?? 35) * Math.PI) / 180,
      ((ls.rl_el ?? 38) * Math.PI) / 180,
      (ls.rl_int ?? 45) / 100,
      (ls.rl_fill ?? 30) / 100
    );
    gl.uniform3f(gl.getUniformLocation(LRC_PROG, 'uRelightMeta'), (ls.rl_temp || 0) / 100, (ls.rl_rim || 0) / 100, 0);
    gl.uniform3f(gl.getUniformLocation(LRC_PROG, 'uPort'), (ls.skin_smooth || 0) / 100, (ls.skin_even || 0) / 100, (ls.eye_pop || 0) / 100);
    gl.uniform2f(gl.getUniformLocation(LRC_PROG, 'uAtmo'), (ls.atmo_time || 0) / 100, (ls.atmo_mist || 0) / 100);
    gl.uniform4f(
      gl.getUniformLocation(LRC_PROG, 'uCineOpt'),
      (ls.ana_flare || 0) / 100,
      ((ls.ana_hue ?? 195) % 360) / 360,
      (ls.pro_mist || 0) / 100,
      (ls.lens_prism || 0) / 100
    );
    gl.uniform2f(gl.getUniformLocation(LRC_PROG, 'uHarm'), ls.harm_mode || 0, (ls.harm_amt || 0) / 100);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uZoneXray'), allowProof && ls.zone_xray ? 1 : 0);
    gl.uniform1i(gl.getUniformLocation(LRC_PROG, 'uBwOn'), ls.bw_on ? 1 : 0);
    gl.uniform4f(gl.getUniformLocation(LRC_PROG, 'uBw1'), (ls.bw_r || 0) / 100, (ls.bw_o || 0) / 100, (ls.bw_y || 0) / 100, (ls.bw_g || 0) / 100);
    gl.uniform4f(gl.getUniformLocation(LRC_PROG, 'uBw2'), (ls.bw_a || 0) / 100, (ls.bw_b || 0) / 100, (ls.bw_p || 0) / 100, (ls.bw_m || 0) / 100);
    gl.uniform4f(
      gl.getUniformLocation(LRC_PROG, 'uOptFx'),
      (ls.sh_mask || 0) / 100,
      allowProof && ls.sh_mask_vis ? 1 : 0,
      (ls.def_p || 0) / 100,
      (ls.def_g || 0) / 100
    );
    gl.uniform4f(
      gl.getUniformLocation(LRC_PROG, 'uGel'),
      ls.gel_on ? 1 : 0,
      (((ls.gel_lhue ?? 205) % 360) + 360) % 360 / 360,
      (((ls.gel_rhue ?? 28) % 360) + 360) % 360 / 360,
      (ls.gel_int ?? 45) / 100
    );
    gl.uniform4f(
      gl.getUniformLocation(LRC_PROG, 'uCpl'),
      (ls.cpl_amt || 0) / 100,
      ((ls.cpl_ang ?? 35) * Math.PI) / 180,
      Number(ls.opt_glass || 0),
      (ls.opt_str ?? 75) / 100
    );
    gl.uniform4f(
      gl.getUniformLocation(LRC_PROG, 'uGnd'),
      Number(ls.gnd_stops || 0),
      (ls.gnd_pos ?? 46) / 100,
      ((ls.gnd_ang || 0) * Math.PI) / 180,
      Number(ls.gnd_soft || 0)
    );
    gl.uniform4f(
      gl.getUniformLocation(LRC_PROG, 'uNd'),
      Number(ls.nd_stops || 0),
      ls.nd_comp === 0 ? 0 : 1,
      (ls.nd_silk || 0) / 100,
      0
    );
    gl.uniform3f(
      gl.getUniformLocation(LRC_PROG, 'uStar'),
      (ls.star_amt || 0) / 100,
      Number(ls.star_pts || 6),
      ((ls.star_ang ?? 15) * Math.PI) / 180
    );
  }

  function runLrcPass() {
    if (!LRC_PROG || !loaded || bf.checked) return;
    const ls = lrcState();
    if (!lrcIsActive(ls, true)) return;
    const w = c.width, h = c.height;
    gl.activeTexture(gl.TEXTURE13);
    gl.bindTexture(gl.TEXTURE_2D, LRC_TEX);
    if (LRC_W !== w || LRC_H !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      LRC_W = w; LRC_H = h;
    }
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    applyLrcUniforms(ls, w, h, true);
    gl.viewport(0, 0, w, h);
    if (SPL) {
      const x0 = Math.round(w * SPX);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, 0, w - x0, h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.SCISSOR_TEST);
    } else {
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(P);
    gl.activeTexture(gl.TEXTURE0);
  }

  // Export parity hook: applies exact LRC WebGL grade to exported canvas (without viewport overlays)
  window.LRC_APPLY_EXPORT = async function (finCanvas, vObj) {
    const ls = vObj && vObj.lrc ? vObj.lrc : null;
    if (!LRC_PROG || !lrcIsActive(ls, false)) return finCanvas;
    const w = finCanvas.width, h = finCanvas.height;
    const tx = gl.createTexture();
    const outTex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    try {
      gl.activeTexture(gl.TEXTURE13);
      gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, finCanvas);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, outTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, outTex, 0);

      applyLrcUniforms(ls, w, h, false);
      gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const out = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
      const ctx = out.getContext('2d');
      const im = ctx.createImageData(w, h);
      const rowB = w * 4;
      for (let r = 0; r < h; r++) im.data.set(px.subarray((h - 1 - r) * rowB, (h - r) * rowB), r * rowB);
      ctx.putImageData(im, 0, 0);
      return out;
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tx);
      gl.deleteTexture(outTex);
      gl.useProgram(P);
      gl.activeTexture(gl.TEXTURE0);
    }
  };

  // Export Format Selector & Color Space (JPEG / TIFF 8-bit / TIFF 16-bit / PNG 16-bit) inside #xd .xpanel
  let EXPORT_FMT = 'jpg';
  let EXPORT_CS = 'srgb';
  const xdPanel = document.querySelector('#xd .xpanel');
  if (xdPanel) {
    const fmtLabel = document.createElement('label');
    fmtLabel.innerHTML = 'File format <select id="lrc-exp-fmt"><option value="jpg">JPEG (8-bit lossy)</option><option value="tiff8">TIFF (8-bit uncompressed lossless)</option><option value="tiff16">TIFF (16-bit uncompressed archival)</option><option value="png16">PNG (16-bit lossless)</option></select>';
    const csLabel = document.createElement('label');
    csLabel.innerHTML = 'Color space <select id="lrc-exp-cs"><option value="srgb">sRGB IEC61966-2.1 (Standard Web)</option><option value="p3">Display P3 (Wide Gamut HDR)</option><option value="adobergb">Adobe RGB (1998 Print)</option><option value="prophoto">ProPhoto RGB (ROMM Archival)</option></select>';
    const firstSelect = xdPanel.querySelector('label');
    if (firstSelect) {
      xdPanel.insertBefore(fmtLabel, firstSelect);
      xdPanel.insertBefore(csLabel, firstSelect);
    } else {
      xdPanel.appendChild(fmtLabel);
      xdPanel.appendChild(csLabel);
    }
    const fmtSel = document.getElementById('lrc-exp-fmt');
    fmtSel.onchange = () => { EXPORT_FMT = fmtSel.value; };
    const csSel = document.getElementById('lrc-exp-cs');
    csSel.onchange = () => { EXPORT_CS = csSel.value; };
  }

  window.LRC_HANDLE_FORMAT_EXPORT = async function (finCanvas, p) {
    if ((!EXPORT_FMT || EXPORT_FMT === 'jpg') && EXPORT_CS === 'srgb') return null;
    const w = finCanvas.width, h = finCanvas.height;
    const ctx = finCanvas.getContext('2d');
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const base = (p && p.filename ? p.filename.replace(/\.[^.]+$/, '') : 'photo') + '-edited';
    const csQ = `&colorspace=${encodeURIComponent(EXPORT_CS)}`;
    let url = '', dlName = base;
    if (EXPORT_FMT === 'jpg') {
      const qVal = document.getElementById('xq') ? Number(document.getElementById('xq').value || 95) : 95;
      url = `/api/lrc/export/icc?w=${w}&h=${h}&q=${qVal}${csQ}&name=${encodeURIComponent(base + '-' + EXPORT_CS + '.jpg')}`;
      dlName = `${base}-${EXPORT_CS}.jpg`;
    } else if (EXPORT_FMT === 'tiff8') {
      url = `/api/lrc/export/tiff?w=${w}&h=${h}&bits=8&channels=4${csQ}&name=${encodeURIComponent(base + '.tif')}`;
      dlName = base + '.tif';
    } else if (EXPORT_FMT === 'tiff16') {
      url = `/api/lrc/export/tiff?w=${w}&h=${h}&bits=16&channels=4${csQ}&name=${encodeURIComponent(base + '-16bit.tif')}`;
      dlName = base + '-16bit.tif';
    } else if (EXPORT_FMT === 'png16') {
      url = `/api/lrc/export/png16?w=${w}&h=${h}&channels=4${csQ}&name=${encodeURIComponent(base + '-16bit.png')}`;
      dlName = base + '-16bit.png';
    }
    const resp = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: rgba });
    if (!resp.ok) throw new Error('Server format encode failed (HTTP ' + resp.status + ')');
    const blob = await resp.blob();
    const a = document.createElement('a');
    const du = URL.createObjectURL(blob);
    a.href = du; a.download = dlName; a.click();
    setTimeout(() => URL.revokeObjectURL(du), 60000);
    return `Saved ${w} x ${h} ${EXPORT_FMT.toUpperCase()} (${EXPORT_CS.toUpperCase()}, ${(blob.size / 1048576).toFixed(1)} MB).`;
  };

  // ========== 2. Develop Panels: Cinema Scopes, 4-Way Color Grading, Point Color, Soft Proofing, Calibration/LUTs, Loupe HUD ==========
  const devContainer = document.getElementById('s') ? document.getElementById('s').parentNode : null;
  const resetRow = document.getElementById('aen') ? document.getElementById('aen').parentNode : null;

  const _wheelBgCache = new Map();
  function getWheelBg(w, h) {
    const key = w + 'x' + h;
    let cached = _wheelBgCache.get(key);
    if (cached) return cached;
    cached = document.createElement('canvas');
    cached.width = w;
    cached.height = h;
    const bctx = cached.getContext('2d');
    const r = w / 2;
    for (let a = 0; a < 360; a += 2) {
      const grad = bctx.createRadialGradient(r, r, 0, r, r, r - 4);
      grad.addColorStop(0, '#202636');
      grad.addColorStop(0.55, `hsla(${a}, 62%, 48%, 0.72)`);
      grad.addColorStop(1, `hsl(${a}, 92%, 56%)`);
      bctx.fillStyle = grad;
      bctx.beginPath();
      bctx.moveTo(r, r);
      bctx.arc(r, r, r - 4, ((a - 1.5) * Math.PI) / 180, ((a + 1.5) * Math.PI) / 180);
      bctx.closePath();
      bctx.fill();
    }
    bctx.strokeStyle = 'rgba(255,255,255,0.14)';
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(r, 6); bctx.lineTo(r, h - 6);
    bctx.moveTo(6, r); bctx.lineTo(w - 6, r);
    bctx.stroke();
    bctx.fillStyle = 'rgba(255,255,255,0.35)';
    bctx.beginPath();
    bctx.arc(r, r, 2, 0, Math.PI * 2);
    bctx.fill();
    _wheelBgCache.set(key, cached);
    return cached;
  }

  function drawColorWheel(canvas, hueDeg, satPct) {
    const wKey = `${hueDeg}:${satPct}`;
    if (canvas.dataset.lrcWheelKey === wKey) return;
    canvas.dataset.lrcWheelKey = wKey;
    const ctx = canvas.getContext('2d');
    const r = canvas.width / 2;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(getWheelBg(canvas.width, canvas.height), 0, 0);

    ctx.strokeStyle = satPct > 0 ? `hsla(${hueDeg}, 90%, 64%, 0.75)` : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = satPct > 0 ? 1.8 : 1;
    ctx.beginPath();
    ctx.arc(r, r, r - 4, 0, Math.PI * 2);
    ctx.stroke();

    const ang = (hueDeg * Math.PI) / 180;
    const rad = ((satPct / 100) * (r - 8));
    const px = r + Math.cos(ang) * rad;
    const py = r + Math.sin(ang) * rad;
    ctx.beginPath();
    ctx.moveTo(r, r);
    ctx.lineTo(px, py);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = satPct > 0 ? `hsl(${hueDeg}, 90%, 60%)` : '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#050811';
    ctx.stroke();
  }

  let SCOPE_MODE = 'parade'; // 'parade' | 'wave' | 'vector'
  let scopeTimer = null;
  let lastScopeAt = 0;
  const scopeSampleCanvas = document.createElement('canvas');
  scopeSampleCanvas.width = 72;
  scopeSampleCanvas.height = 44;
  const scopeSampleCtx = scopeSampleCanvas.getContext('2d', { willReadFrequently: true });

  function renderCinemaScopes() {
    const sec = document.getElementById('lrc-sec-scopes');
    const scCanvas = document.getElementById('lrc-scope-canvas');
    if (!sec || !sec.open || sec.offsetParent === null || !scCanvas || !loaded || (typeof mod !== 'undefined' && mod !== 'dev')) return;
    const w = c.width, h = c.height;
    if (w < 4 || h < 4 || !scopeSampleCtx) return;
    const sw = scCanvas.width, sh = scCanvas.height;
    const sctx = scCanvas.getContext('2d');
    sctx.fillStyle = '#05080f';
    sctx.fillRect(0, 0, sw, sh);

    const cols = 72, rows = 44;
    scopeSampleCtx.drawImage(c, 0, 0, cols, rows);
    const data = scopeSampleCtx.getImageData(0, 0, cols, rows).data;

    if (SCOPE_MODE === 'parade' || SCOPE_MODE === 'wave') {
      sctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      sctx.lineWidth = 1;
      for (const f of [0.25, 0.5, 0.75]) {
        const gy = Math.round(sh * f) + 0.5;
        sctx.beginPath(); sctx.moveTo(0, gy); sctx.lineTo(sw, gy); sctx.stroke();
      }
    }

    if (SCOPE_MODE === 'vector') {
      const cx = sw / 2, cy = sh / 2, rad = Math.min(cx, cy) - 8;
      sctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      sctx.beginPath(); sctx.arc(cx, cy, rad, 0, Math.PI * 2); sctx.stroke();
      sctx.beginPath(); sctx.arc(cx, cy, rad * 0.5, 0, Math.PI * 2); sctx.stroke();
      sctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
      sctx.beginPath(); sctx.moveTo(cx, cy);
      sctx.lineTo(cx - Math.cos(0.58) * rad, cy - Math.sin(0.58) * rad);
      sctx.stroke();

      for (let rIdx = 0; rIdx < rows; rIdx += 2) {
        for (let cIdx = 0; cIdx < cols; cIdx += 1) {
          const off = (rIdx * cols + cIdx) * 4;
          const R = data[off] / 255, G = data[off + 1] / 255, B = data[off + 2] / 255;
          const Cb = -0.169 * R - 0.331 * G + 0.5 * B;
          const Cr = 0.5 * R - 0.419 * G - 0.081 * B;
          const vx = cx + Cb * rad * 1.9;
          const vy = cy - Cr * rad * 1.9;
          sctx.fillStyle = `rgba(${data[off]},${data[off + 1]},${data[off + 2]},0.55)`;
          sctx.fillRect(vx, vy, 2, 2);
        }
      }
      return;
    }

    if (SCOPE_MODE === 'parade') {
      const segW = sw / 3;
      const fillCol = (chOffset, offsetX, colStr) => {
        sctx.fillStyle = colStr;
        for (let rIdx = 0; rIdx < rows; rIdx++) {
          for (let cIdx = 0; cIdx < cols; cIdx++) {
            const val = data[(rIdx * cols + cIdx) * 4 + chOffset];
            const px = offsetX + (cIdx / cols) * (segW - 4) + 2;
            const py = sh - 3 - (val / 255) * (sh - 6);
            sctx.fillRect(px, py, 2, 1.5);
          }
        }
      };
      fillCol(0, 0, 'rgba(248, 113, 113, 0.35)');
      fillCol(1, segW, 'rgba(74, 222, 128, 0.35)');
      fillCol(2, segW * 2, 'rgba(96, 165, 250, 0.35)');
    } else {
      sctx.fillStyle = 'rgba(103, 199, 255, 0.35)';
      for (let rIdx = 0; rIdx < rows; rIdx++) {
        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const off = (rIdx * cols + cIdx) * 4;
          const luma = 0.2126 * data[off] + 0.7152 * data[off + 1] + 0.0722 * data[off + 2];
          const px = (cIdx / cols) * sw;
          const py = sh - 3 - (luma / 255) * (sh - 6);
          sctx.fillRect(px, py, 2.5, 1.5);
        }
      }
    }
  }

  function scheduleScopes() {
    const sec = document.getElementById('lrc-sec-scopes');
    if (!sec || !sec.open || sec.offsetParent === null || !loaded || (typeof mod !== 'undefined' && mod !== 'dev')) return;
    if (scopeTimer) return;
    const wait = Math.max(0, 90 - (performance.now() - lastScopeAt));
    scopeTimer = setTimeout(() => {
      scopeTimer = null;
      lastScopeAt = performance.now();
      renderCinemaScopes();
    }, wait);
  }

  let lrcSyncFns = [];
  const _lrcRngIds = new Set();

  function mkLrcRange(parent, label, min, max, step, getVal, setVal, fmtFn) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<span class="nm"></span><output></output><input type="range" min="${min}" max="${max}" step="${step}">`;
    row.querySelector('.nm').textContent = label;
    const out = row.querySelector('output');
    const inp = row.querySelector('input');
    const baseId = 'lrc-rng-' + String(label || 'slider').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    let sid = baseId;
    let n = 2;
    while (_lrcRngIds.has(sid) || document.getElementById(sid)) sid = `${baseId}-${n++}`;
    _lrcRngIds.add(sid);
    inp.id = sid;
    inp.setAttribute('aria-label', label);
    const paintRange = () => {
      const v = +inp.value;
      inp.style.setProperty('--p', ((v - min) / (max - min)) * 100 + '%');
      out.value = fmtFn ? fmtFn(v) : String(v);
    };
    const syncMe = () => {
      inp.value = getVal();
      paintRange();
    };
    inp.oninput = () => {
      paintRange();
      setVal(+inp.value);
      drawLive();
      scheduleScopes();
    };
    inp.onchange = () => { if (typeof push === 'function') push(); };
    inp.ondblclick = () => {
      inp.value = 0;
      setVal(0);
      paintRange();
      drawLive();
      scheduleScopes();
      if (typeof push === 'function') push();
    };
    lrcSyncFns.push(syncMe);
    parent.appendChild(row);
    syncMe();
  }

  // Loupe Info HUD in Develop viewport
  const loupeHud = document.createElement('div');
  loupeHud.id = 'lrc-loupe-hud';
  loupeHud.hidden = true;
  document.body.appendChild(loupeHud);
  let LOUPE_ON = false;

  function updateLoupeHud() {
    if (!LOUPE_ON || !curId) { loupeHud.hidden = true; return; }
    const p = PH.find((x) => x.id == curId);
    if (!p) { loupeHud.hidden = true; return; }
    const ls = lrcState();
    const parts = [
      p.camera || '',
      p.lens || '',
      p.focal ? `${Math.round(p.focal)}mm` : '',
      p.fnum ? `f/${p.fnum}` : '',
      p.shutter ? `${p.shutter}s` : '',
      p.iso ? `ISO ${p.iso}` : '',
      p.w && p.h ? `${p.w}×${p.h}` : '',
    ].filter(Boolean);
    loupeHud.innerHTML = `<b>${p.filename}</b> · Profile: ${(ls.profile || 'standard').toUpperCase()}<br>${parts.join(' · ') || 'No camera EXIF recorded'}`;
    loupeHud.hidden = false;
  }

  if (devContainer) {
    const lrcMount = document.createElement('div');
    lrcMount.id = 'lrc-dev-panels';
    lrcMount.innerHTML = `
      <details id="lrc-sec-scopes">
        <summary>Pro Scopes (Parade · Waveform · Vector)</summary>
        <div class="lrc-scope-tabs">
          <button type="button" class="on" data-scope="parade">RGB Parade</button>
          <button type="button" data-scope="wave">Waveform</button>
          <button type="button" data-scope="vector">Vectorscope</button>
        </div>
        <canvas id="lrc-scope-canvas" width="280" height="112"></canvas>
      </details>

      <details id="lrc-sec-cg">
        <summary>Color Grading (4-Way Wheels)</summary>
        <div class="lrc-cg-grid">
          <div class="lrc-wheel-box"><div class="lrc-wheel-head"><span>Shadows</span><span class="lrc-wheel-val" id="lrc-wv-sh">0° 0%</span></div><canvas class="lrc-wheel" id="lrc-whl-sh" width="120" height="120" title="Drag to set shadow tint. Double-click to reset."></canvas></div>
          <div class="lrc-wheel-box"><div class="lrc-wheel-head"><span>Midtones</span><span class="lrc-wheel-val" id="lrc-wv-md">0° 0%</span></div><canvas class="lrc-wheel" id="lrc-whl-md" width="120" height="120" title="Drag to set midtone tint. Double-click to reset."></canvas></div>
          <div class="lrc-wheel-box"><div class="lrc-wheel-head"><span>Highlights</span><span class="lrc-wheel-val" id="lrc-wv-hi">0° 0%</span></div><canvas class="lrc-wheel" id="lrc-whl-hi" width="120" height="120" title="Drag to set highlight tint. Double-click to reset."></canvas></div>
          <div class="lrc-wheel-box"><div class="lrc-wheel-head"><span>Global</span><span class="lrc-wheel-val" id="lrc-wv-gl">0° 0%</span></div><canvas class="lrc-wheel" id="lrc-whl-gl" width="120" height="120" title="Drag to set global grade tint. Double-click to reset."></canvas></div>
        </div>
        <div id="lrc-cg-sliders"></div>
      </details>

      <details id="lrc-sec-pc">
        <summary>Point Color &amp; Soft Proofing</summary>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <label class="inline"><input type="checkbox" id="lrc-pc-on"> Enable Point Color</label>
          <label class="inline" title="Highlight matching target color pixels in viewport"><input type="checkbox" id="lrc-pc-mask"> Visualize Range</label>
        </div>
        <div class="lrc-pc-bar">
          <span class="lrc-swatch" id="lrc-pc-swatch" title="Selected target color"></span>
          <button type="button" id="lrc-pc-pick">Pick from Photo</button>
          <span class="muted" id="lrc-pc-note" style="font-size:11px">Targeted shift</span>
        </div>
        <div id="lrc-pc-sliders"></div>
        <hr style="border:0;border-top:1px solid var(--border);margin:8px 0">
        <label class="inline"><input type="checkbox" id="lrc-proof-on"> Soft Proofing preview</label>
        <label>Target color space / paper
          <select id="lrc-proof-prof">
            <option value="srgb">sRGB IEC61966-2.1 (Web)</option>
            <option value="p3">Display P3</option>
            <option value="adobergb">Adobe RGB (1998)</option>
            <option value="cmyk">Matte Inkjet / CMYK Paper</option>
          </select>
        </label>
        <label class="inline"><input type="checkbox" id="lrc-proof-gamut"> Show Out-of-Gamut warning overlay</label>
      </details>

      <details id="lrc-sec-cal">
        <summary>Camera Profiles, LUTs &amp; Calibration</summary>
        <label>Camera Profile
          <select id="lrc-prof-sel">
            <option value="standard">Camera Standard</option>
            <option value="portrait">Camera Portrait</option>
            <option value="vivid">Camera Vivid</option>
            <option value="landscape">Camera Landscape</option>
            <option value="flat">Neutral Flat</option>
            <option value="mono">Camera Monochrome</option>
          </select>
        </label>
        <div class="lrc-btn-row" style="margin-top:6px">
          <label style="margin:0;flex:1"><input type="file" id="lrc-lut-file" accept=".cube,.xmp" hidden><button type="button" id="lrc-lut-btn" style="width:100%">Import .cube LUT / .xmp Preset</button></label>
          <button type="button" id="lrc-lut-clear" hidden>Clear LUT</button>
        </div>
        <p class="muted" id="lrc-lut-status" style="font-size:11px;margin:4px 0">Supports 3D .cube LUTs and Lightroom .xmp presets.</p>
        <div id="lrc-cal-sliders"></div>
      </details>
    `;
    if (resetRow && resetRow.parentNode === devContainer) devContainer.insertBefore(lrcMount, resetRow);
    else devContainer.appendChild(lrcMount);

    // Wire Scopes Deck
    document.getElementById('lrc-sec-scopes').addEventListener('toggle', () => scheduleScopes());
    lrcMount.querySelectorAll('.lrc-scope-tabs button[data-scope]').forEach((b) => {
      b.onclick = () => {
        SCOPE_MODE = b.dataset.scope;
        lrcMount.querySelectorAll('.lrc-scope-tabs button').forEach((x) => x.classList.toggle('on', x === b));
        scheduleScopes();
      };
    });

    // Wire 4-way wheels
    const wheelSpecs = [
      ['lrc-whl-sh', 'lrc-wv-sh', 'cg_sh_h', 'cg_sh_s'],
      ['lrc-whl-md', 'lrc-wv-md', 'cg_md_h', 'cg_md_s'],
      ['lrc-whl-hi', 'lrc-wv-hi', 'cg_hi_h', 'cg_hi_s'],
      ['lrc-whl-gl', 'lrc-wv-gl', 'cg_gl_h', 'cg_gl_s'],
    ];
    for (const [cid, vid, hk, sk] of wheelSpecs) {
      const cvsEl = document.getElementById(cid);
      const valEl = document.getElementById(vid);
      const syncWheel = () => {
        const ls = lrcState();
        const h = Math.round(ls[hk] || 0), s = Math.round(ls[sk] || 0);
        drawColorWheel(cvsEl, h, s);
        if (valEl) valEl.textContent = `${h}° ${s}%`;
      };
      const updateFromPt = (ev) => {
        const rect = cvsEl.getBoundingClientRect();
        const dx = (ev.clientX - rect.left - rect.width / 2) / (rect.width / 2 - 4);
        const dy = (ev.clientY - rect.top - rect.height / 2) / (rect.height / 2 - 4);
        const sat = Math.min(100, Math.round(Math.hypot(dx, dy) * 100));
        let hue = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
        if (hue < 0) hue += 360;
        const ls = lrcState();
        ls[hk] = hue;
        ls[sk] = sat;
        syncWheel();
        drawLive();
        scheduleScopes();
      };
      cvsEl.onpointerdown = (ev) => { cvsEl.setPointerCapture(ev.pointerId); updateFromPt(ev); };
      cvsEl.onpointermove = (ev) => { if (cvsEl.hasPointerCapture(ev.pointerId)) updateFromPt(ev); };
      cvsEl.onpointerup = () => { if (typeof push === 'function') push(); };
      cvsEl.ondblclick = () => {
        const ls = lrcState();
        ls[hk] = 0; ls[sk] = 0;
        syncWheel(); drawLive(); scheduleScopes(); if (typeof push === 'function') push();
      };
      lrcSyncFns.push(syncWheel);
      syncWheel();
    }

    const cgBox = document.getElementById('lrc-cg-sliders');
    mkLrcRange(cgBox, 'Shadow Lum', -100, 100, 1, () => lrcState().cg_sh_l, (v) => { lrcState().cg_sh_l = v; });
    mkLrcRange(cgBox, 'Midtone Lum', -100, 100, 1, () => lrcState().cg_md_l, (v) => { lrcState().cg_md_l = v; });
    mkLrcRange(cgBox, 'Highlight Lum', -100, 100, 1, () => lrcState().cg_hi_l, (v) => { lrcState().cg_hi_l = v; });
    mkLrcRange(cgBox, 'Global Lum', -100, 100, 1, () => lrcState().cg_gl_l, (v) => { lrcState().cg_gl_l = v; });
    mkLrcRange(cgBox, 'Balance', -100, 100, 1, () => lrcState().cg_bal, (v) => { lrcState().cg_bal = v; });
    mkLrcRange(cgBox, 'Blending', 0, 100, 1, () => lrcState().cg_blnd, (v) => { lrcState().cg_blnd = v; });
    mkLrcRange(cgBox, 'Orton Optical Bloom', 0, 100, 1, () => lrcState().pro_bloom || 0, (v) => { lrcState().pro_bloom = v; });
    mkLrcRange(cgBox, 'Highlight Warmth', -50, 100, 1, () => lrcState().pro_warmth || 0, (v) => { lrcState().pro_warmth = v; });

    const pcBox = document.getElementById('lrc-pc-sliders');
    const pcOn = document.getElementById('lrc-pc-on');
    const pcMask = document.getElementById('lrc-pc-mask');
    const pcSwatch = document.getElementById('lrc-pc-swatch');
    const proofOn = document.getElementById('lrc-proof-on');
    const proofProf = document.getElementById('lrc-proof-prof');
    const proofGamut = document.getElementById('lrc-proof-gamut');

    window.sgSetSoftProof = async (on) => {
      const targetOn = !!on;
      if (targetOn && (typeof loaded === 'undefined' || !loaded) && typeof PH !== 'undefined' && Array.isArray(PH) && PH.length && typeof window.openPhoto === 'function') {
        const targetId = (typeof selId !== 'undefined' && selId) || PH[0].id;
        if (targetId) await window.openPhoto(targetId);
      }
      if (targetOn && (typeof loaded === 'undefined' || !loaded)) {
        PROOF_ON = false;
        window.__SG_SOFT_PROOF_ACTIVE__ = false;
        if (proofOn) proofOn.checked = false;
        const stEl = document.getElementById('st');
        if (stEl) stEl.textContent = 'Open or import a photo first to preview Soft Proof.';
        return;
      }
      PROOF_ON = targetOn;
      window.__SG_SOFT_PROOF_ACTIVE__ = PROOF_ON;
      if (proofOn) proofOn.checked = PROOF_ON;
      const topBtn = document.getElementById('sg-soft-proof-btn');
      if (topBtn) {
        topBtn.classList.toggle('on', PROOF_ON);
        topBtn.setAttribute('aria-pressed', PROOF_ON ? 'true' : 'false');
        topBtn.style.color = PROOF_ON ? '#38bdf8' : '#94a3b8';
      }
      document.body.classList.toggle('sg-soft-proof-on', PROOF_ON);
      const stEl = document.getElementById('st');
      if (stEl) {
        stEl.textContent = PROOF_ON
          ? `Soft Proofing Active (${PROOF_PROF || 'sRGB'}): previewing print/gamut paper simulation.`
          : 'Soft Proofing Disabled.';
      }
      if (typeof updateLoupeHud === 'function') updateLoupeHud();
      if (typeof draw === 'function') draw();
    };
    pcOn.onchange = () => { lrcState().pc_on = pcOn.checked ? 1 : 0; draw(); if (typeof push === 'function') push(); };
    pcMask.onchange = () => { PC_MASK_VIS = pcMask.checked; draw(); };
    proofOn.onchange = () => { window.sgSetSoftProof(proofOn.checked); };
    proofProf.onchange = () => { PROOF_PROF = proofProf.value; if (PROOF_ON) draw(); };
    proofGamut.onchange = () => { PROOF_GAMUT = proofGamut.checked; if (PROOF_ON) draw(); };

    mkLrcRange(pcBox, 'Hue Shift', -50, 50, 1, () => Math.round((lrcState().pc_dh || 0) * 100), (v) => { lrcState().pc_dh = v / 100; });
    mkLrcRange(pcBox, 'Sat Shift', -100, 100, 1, () => Math.round((lrcState().pc_ds || 0) * 100), (v) => { lrcState().pc_ds = v / 100; });
    mkLrcRange(pcBox, 'Lum Shift', -50, 50, 1, () => Math.round((lrcState().pc_dl || 0) * 100), (v) => { lrcState().pc_dl = v / 100; });
    mkLrcRange(pcBox, 'Range', 5, 80, 1, () => Math.round((lrcState().pc_rng || 0.25) * 100), (v) => { lrcState().pc_rng = v / 100; });

    const calBox = document.getElementById('lrc-cal-sliders');
    const profSel = document.getElementById('lrc-prof-sel');
    profSel.onchange = () => { lrcState().profile = profSel.value; draw(); updateLoupeHud(); if (typeof push === 'function') push(); };
    mkLrcRange(calBox, 'Shadow Tint', -100, 100, 1, () => Math.round((lrcState().cal_st || 0) * 100), (v) => { lrcState().cal_st = v / 100; });
    mkLrcRange(calBox, 'Red Primary Hue', -100, 100, 1, () => Math.round((lrcState().cal_rh || 0) * 100), (v) => { lrcState().cal_rh = v / 100; });
    mkLrcRange(calBox, 'Red Primary Sat', -100, 100, 1, () => Math.round((lrcState().cal_rs || 0) * 100), (v) => { lrcState().cal_rs = v / 100; });
    mkLrcRange(calBox, 'Green Primary Hue', -100, 100, 1, () => Math.round((lrcState().cal_gh || 0) * 100), (v) => { lrcState().cal_gh = v / 100; });
    mkLrcRange(calBox, 'Green Primary Sat', -100, 100, 1, () => Math.round((lrcState().cal_gs || 0) * 100), (v) => { lrcState().cal_gs = v / 100; });
    mkLrcRange(calBox, 'Blue Primary Hue', -100, 100, 1, () => Math.round((lrcState().cal_bh || 0) * 100), (v) => { lrcState().cal_bh = v / 100; });
    mkLrcRange(calBox, 'Blue Primary Sat', -100, 100, 1, () => Math.round((lrcState().cal_bs || 0) * 100), (v) => { lrcState().cal_bs = v / 100; });

    lrcSyncFns.push(() => {
      const ls = lrcState();
      pcOn.checked = !!ls.pc_on;
      pcSwatch.style.background = `rgb(${Math.round((ls.pc_r || 0.85) * 255)}, ${Math.round((ls.pc_g || 0.35) * 255)}, ${Math.round((ls.pc_b || 0.3) * 255)})`;
      profSel.value = ls.profile || 'standard';
      const lutClear = document.getElementById('lrc-lut-clear');
      const lutStatus = document.getElementById('lrc-lut-status');
      if (ls.lut && ls.lut.size) {
        lutClear.hidden = false;
        lutStatus.textContent = `Active 3D LUT: ${ls.lut.title} (${ls.lut.size}³)`;
      } else {
        lutClear.hidden = true;
        lutStatus.textContent = 'Supports 3D .cube LUTs and Lightroom .xmp presets.';
      }
      updateLoupeHud();
    });

    // .cube / .xmp importer
    const lutBtn = document.getElementById('lrc-lut-btn');
    const lutFile = document.getElementById('lrc-lut-file');
    const lutClear = document.getElementById('lrc-lut-clear');
    lutBtn.onclick = () => lutFile.click();
    lutClear.onclick = () => { lrcState().lut = null; LRC_LUT_KEY = ''; lrcSyncAll(); draw(); if (typeof push === 'function') push(); };
    lutFile.onchange = async () => {
      const f = lutFile.files[0]; if (!f) return;
      try {
        const text = await f.text();
        const r = await fetch('/api/lrc/lut/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: f.name, content: text }),
        });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Parse failed');
        if (j.kind === 'cube') {
          lrcState().lut = { title: j.title, size: j.size, table: j.table };
          st.textContent = `Applied 3D LUT "${j.title}" (${j.size}³).`;
        } else if (j.kind === 'xmp') {
          for (const [k, val] of Object.entries(j.V || {})) V[k] = val;
          if (j.lrc) Object.assign(lrcState(), j.lrc);
          if (typeof sync === 'function') sync();
          st.textContent = `Imported Lightroom .xmp preset "${j.name}".`;
        }
        lrcSyncAll(); draw(); if (typeof push === 'function') push();
      } catch (err) {
        st.textContent = 'Import error: ' + err.message;
      } finally {
        lutFile.value = '';
      }
    };
  }

  function lrcSyncAll() {
    for (const fn of lrcSyncFns) try { fn(); } catch (_) {}
    if (typeof window.LRC_SYNC_EXT === 'function') {
      try { window.LRC_SYNC_EXT(); } catch (_) {}
    }
  }
  window.LRC_PRO_STATE = lrcState;
  window.LRC_PRO_SYNC = lrcSyncAll;

  if (typeof window.sync === 'function') {
    const _sync0 = window.sync;
    window.sync = function () {
      const res = _sync0.apply(this, arguments);
      lrcSyncAll();
      return res;
    };
  }

  // ========== 3. Precision Interactive Crop Overlay, Guided Upright, Auto Lens Profile, TAT & Loupe Toggle ==========
  const vwEl = document.getElementById('v');
  const cropOv = document.createElement('canvas');
  cropOv.id = 'lrc-crop-ov';
  cropOv.hidden = true;
  if (vwEl) vwEl.appendChild(cropOv);

  let ACTIVE_TOOL = null; // null | 'crop' | 'upright' | 'tat_curve' | 'tat_hsl' | 'point_color'
  let CROP_GRID = 'thirds'; // 'thirds' | 'phi' | 'diag' | 'center' | 'none'
  let uprightLines = [];
  let toolDrag = null;

  function setCanvasTool(name) {
    const prev = ACTIVE_TOOL;
    ACTIVE_TOOL = ACTIVE_TOOL === name ? null : name;
    window.__SG_CROP_ACTIVE = ACTIVE_TOOL === 'crop';
    for (const id of ['lrc-tool-crop', 'lrc-tool-upright', 'lrc-tool-tatc', 'lrc-tool-tath', 'lrc-pc-pick']) {
      const b = document.getElementById(id);
      if (b) b.classList.toggle('on', b.dataset.tool === ACTIVE_TOOL);
    }
    if (ACTIVE_TOOL === 'upright') uprightLines = [];
    if (prev === 'crop' || ACTIVE_TOOL === 'crop') {
      if (typeof draw === 'function' && loaded) draw();
    }
    drawCropOverlay();
    if (ACTIVE_TOOL) {
      const hints = {
        crop: 'Interactive Crop: drag any of the 8 corner/edge handles freely, drag inside to reposition, drag outside to straighten, or press Enter to commit.',
        upright: 'Guided Upright: draw 2 vertical or horizontal guide lines along walls or horizon.',
        tat_curve: 'Targeted Curve: click and drag vertically on any brightness region to shape Tone Curve.',
        tat_hsl: 'Targeted HSL: click and drag vertically on any color to tune its HSL Saturation.',
        point_color: 'Click any pixel in the photo to sample the Point Color target.',
      };
      st.textContent = hints[ACTIVE_TOOL] || '';
    } else if (prev === 'crop' && loaded) {
      st.textContent = 'Crop applied.';
    }
  }

  function cropHitEdge(nx, ny, W2, H2) {
    const l = V.cl || 0, r = 1 - (V.cr || 0), t = V.ct || 0, bt = 1 - (V.cb || 0);
    const px = nx * W2, py = ny * H2;
    const x0 = l * W2, x1 = r * W2, y0 = t * H2, y1 = bt * H2;
    const HIT = 18;
    const dTL = Math.hypot(px - x0, py - y0);
    const dTR = Math.hypot(px - x1, py - y0);
    const dBL = Math.hypot(px - x0, py - y1);
    const dBR = Math.hypot(px - x1, py - y1);
    const corners = [['tl', dTL], ['tr', dTR], ['bl', dBL], ['br', dBR]].sort((a, b) => a[1] - b[1]);
    if (corners[0][1] <= HIT) return corners[0][0];

    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const midL = Math.hypot(px - x0, py - my);
    const midR = Math.hypot(px - x1, py - my);
    const midT = Math.hypot(px - mx, py - y0);
    const midB = Math.hypot(px - mx, py - y1);
    const mids = [['l', midL], ['r', midR], ['t', midT], ['b', midB]].sort((a, b) => a[1] - b[1]);
    if (mids[0][1] <= HIT) return mids[0][0];

    if (py >= y0 - 8 && py <= y1 + 8 && Math.abs(px - x0) <= 10) return 'l';
    if (py >= y0 - 8 && py <= y1 + 8 && Math.abs(px - x1) <= 10) return 'r';
    if (px >= x0 - 8 && px <= x1 + 8 && Math.abs(py - y0) <= 10) return 't';
    if (px >= x0 - 8 && px <= x1 + 8 && Math.abs(py - y1) <= 10) return 'b';

    if (px > x0 && px < x1 && py > y0 && py < y1) {
      return ((V.cl || 0) > 0.002 || (V.cr || 0) > 0.002 || (V.ct || 0) > 0.002 || (V.cb || 0) > 0.002) ? 'pan' : 'none';
    }
    return 'rot';
  }

  function drawCropOverlay() {
    if (!loaded || !ACTIVE_TOOL || (typeof mod !== 'undefined' && mod !== 'dev')) {
      cropOv.hidden = true;
      return;
    }
    cropOv.hidden = false;
    const b = c.getBoundingClientRect(), a = vwEl.getBoundingClientRect();
    cropOv.style.left = (b.left - a.left + vwEl.scrollLeft) + 'px';
    cropOv.style.top = (b.top - a.top + vwEl.scrollTop) + 'px';
    cropOv.style.width = b.width + 'px';
    cropOv.style.height = b.height + 'px';
    const dpr = devicePixelRatio || 1;
    const pw = Math.max(1, Math.round(b.width * dpr)), ph = Math.max(1, Math.round(b.height * dpr));
    if (cropOv.width !== pw || cropOv.height !== ph) { cropOv.width = pw; cropOv.height = ph; }
    const ctx = cropOv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, b.width, b.height);
    const W2 = b.width, H2 = b.height;

    if (ACTIVE_TOOL === 'crop') {
      const rx = Math.max(0, Math.min(W2 - 8, (V.cl || 0) * W2));
      const ry = Math.max(0, Math.min(H2 - 8, (V.ct || 0) * H2));
      const x1 = Math.max(rx + 8, Math.min(W2, (1 - (V.cr || 0)) * W2));
      const y1 = Math.max(ry + 8, Math.min(H2, (1 - (V.cb || 0)) * H2));
      const wBox = x1 - rx, hBox = y1 - ry;

      // Exterior dark vignette matte
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.beginPath();
      ctx.rect(0, 0, W2, H2);
      ctx.rect(rx, ry, wBox, hBox);
      ctx.fill('evenodd');

      // Composition guides
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1;
      if (CROP_GRID === 'thirds' || CROP_GRID === 'phi') {
        const fr = CROP_GRID === 'phi' ? [0.382, 0.618] : [1 / 3, 2 / 3];
        for (const f of fr) {
          ctx.beginPath();
          ctx.moveTo(rx + wBox * f, ry); ctx.lineTo(rx + wBox * f, y1);
          ctx.moveTo(rx, ry + hBox * f); ctx.lineTo(x1, ry + hBox * f);
          ctx.stroke();
        }
      } else if (CROP_GRID === 'diag') {
        ctx.beginPath();
        ctx.moveTo(rx, ry); ctx.lineTo(x1, y1);
        ctx.moveTo(x1, ry); ctx.lineTo(rx, y1);
        ctx.stroke();
      } else if (CROP_GRID === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(rx, y1); ctx.lineTo(x1, ry);
        const denom = wBox * wBox + hBox * hBox || 1;
        const proj1 = (wBox * hBox) / denom;
        ctx.moveTo(rx, ry); ctx.lineTo(rx + wBox * proj1, ry + hBox * (1 - proj1));
        ctx.moveTo(x1, y1); ctx.lineTo(x1 - wBox * proj1, y1 - hBox * (1 - proj1));
        ctx.stroke();
      } else if (CROP_GRID === 'spiral') {
        let sx0 = rx, sy0 = ry, sw0 = wBox, sh0 = hBox;
        const phi = 0.6180339887;
        ctx.beginPath();
        for (let step = 0; step < 6; step++) {
          const d = step % 4;
          if (d === 0) {
            const cut = sw0 * phi;
            ctx.arc(sx0 + cut, sy0 + sh0, Math.min(cut, sh0), Math.PI, Math.PI * 1.5, false);
            sx0 += cut; sw0 -= cut;
          } else if (d === 1) {
            const cut = sh0 * phi;
            ctx.arc(sx0, sy0 + cut, Math.min(sw0, cut), Math.PI * 1.5, Math.PI * 2, false);
            sy0 += cut; sh0 -= cut;
          } else if (d === 2) {
            const cut = sw0 * phi;
            ctx.arc(sx0 + sw0 - cut, sy0, Math.min(cut, sh0), 0, Math.PI * 0.5, false);
            sw0 -= cut;
          } else {
            const cut = sh0 * phi;
            ctx.arc(sx0 + sw0, sy0 + sh0 - cut, Math.min(sw0, cut), Math.PI * 0.5, Math.PI, false);
            sh0 -= cut;
          }
        }
        ctx.stroke();
      } else if (CROP_GRID === 'center') {
        ctx.beginPath();
        ctx.moveTo(rx + wBox * 0.5, ry); ctx.lineTo(rx + wBox * 0.5, y1);
        ctx.moveTo(rx, ry + hBox * 0.5); ctx.lineTo(x1, ry + hBox * 0.5);
        ctx.stroke();
      }

      // Main crop frame
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(rx + 0.5, ry + 0.5, Math.max(1, wBox - 1), Math.max(1, hBox - 1));

      // 4 L-shaped Corner Handles + 4 Edge Midpoint Handles (kept crisp inside frame bounds)
      const inX0 = Math.min(W2 - 4, rx + 1.5), inX1 = Math.max(4, x1 - 1.5);
      const inY0 = Math.min(H2 - 4, ry + 1.5), inY1 = Math.max(4, y1 - 1.5);
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'square';
      const arm = Math.min(20, wBox * 0.22, hBox * 0.22);
      const drawBracket = (cx, cy, sx, sy) => {
        ctx.beginPath();
        ctx.moveTo(cx + sx * arm, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * arm);
        ctx.stroke();
      };
      drawBracket(inX0, inY0, 1, 1);
      drawBracket(inX1, inY0, -1, 1);
      drawBracket(inX0, inY1, 1, -1);
      drawBracket(inX1, inY1, -1, -1);

      // 4 Edge midpoint grab bars (dark backing + bright cyan core)
      const barW = Math.min(26, wBox * 0.28), barH = Math.min(26, hBox * 0.28);
      const drawMidBar = (bx, by, bw2, bh2) => {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(bx - 1, by - 1, bw2 + 2, bh2 + 2);
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(bx, by, bw2, bh2);
      };
      drawMidBar(rx + wBox / 2 - barW / 2, inY0 - 1.5, barW, 3.5);
      drawMidBar(rx + wBox / 2 - barW / 2, inY1 - 2, barW, 3.5);
      drawMidBar(inX0 - 1.5, ry + hBox / 2 - barH / 2, 3.5, barH);
      drawMidBar(inX1 - 2, ry + hBox / 2 - barH / 2, 3.5, barH);

      // Straighten angle badge if non-zero or actively rotating
      if (Math.abs(V.an || 0) > 0.05 || (toolDrag && toolDrag.edge === 'rot')) {
        const degTxt = `${(V.an || 0) >= 0 ? '+' : ''}${(V.an || 0).toFixed(1)}°`;
        ctx.fillStyle = 'rgba(5, 10, 22, 0.88)';
        ctx.fillRect(W2 / 2 - 34, Math.max(8, ry + 8), 68, 22);
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(W2 / 2 - 34, Math.max(8, ry + 8), 68, 22);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '600 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(degTxt, W2 / 2, Math.max(8, ry + 8) + 15);
      }
    } else if (ACTIVE_TOOL === 'upright') {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      for (const l of uprightLines) {
        ctx.beginPath();
        ctx.moveTo(l.x0 * W2, l.y0 * H2);
        ctx.lineTo(l.x1 * W2, l.y1 * H2);
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(l.x0 * W2, l.y0 * H2, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(l.x1 * W2, l.y1 * H2, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function applyGuidedUpright() {
    if (uprightLines.length < 2) return;
    let vtSum = 0, vtN = 0, hzAngles = [];
    for (const l of uprightLines) {
      const dx = l.x1 - l.x0, dy = l.y1 - l.y0;
      if (Math.hypot(dx, dy) < 0.04) continue;
      if (Math.abs(dy) > Math.abs(dx)) {
        const cx = (l.x0 + l.x1) / 2 - 0.5;
        const slope = dx / (dy || 1e-4);
        if (Math.abs(cx) > 0.05) {
          vtSum += -slope / cx;
          vtN++;
        }
      } else {
        let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (ang > 90) ang -= 180;
        if (ang < -90) ang += 180;
        hzAngles.push(ang);
      }
    }
    if (vtN) V.vt = Math.max(-1, Math.min(1, +(vtSum / vtN * 0.8).toFixed(2)));
    if (hzAngles.length) {
      const avgAng = hzAngles.reduce((a, b) => a + b, 0) / hzAngles.length;
      V.an = Math.max(-45, Math.min(45, +(V.an - avgAng).toFixed(1)));
    }
    if (typeof sync === 'function') sync();
    draw();
    if (typeof push === 'function') push();
    st.textContent = `Guided Upright applied (Rotate ${V.an.toFixed(1)}°, Vertical ${Math.round(V.vt * 100)}).`;
  }

  function runAutoGeometry() {
    if (!loaded || !SRC || !W || !H) { st.textContent = 'Open a photo in Develop first.'; return; }
    const targetW = Math.min(180, W);
    const step = Math.max(1, Math.floor(W / targetW));
    const gw = Math.floor(W / step), gh = Math.floor(H / step);
    const lum = new Float32Array(gw * gh);
    const oddRot = (((V.rot | 0) % 2) + 2) % 2 === 1;
    const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const sy = Math.min(H - 1, y * step), sx = Math.min(W - 1, x * step);
        const k = (sy * W + sx) * 4;
        lum[y * gw + x] = 0.2126 * srgb(SRC[k]) + 0.7152 * srgb(SRC[k + 1]) + 0.0722 * srgb(SRC[k + 2]);
      }
    }
    const r = ((V.rot | 0) % 4 + 4) % 4;
    const dw = oddRot ? gh : gw, dh = oddRot ? gw : gh;
    const dLum = (x, y) => {
      let sx = x, sy = y;
      if (r === 1) { sx = y; sy = gh - 1 - x; }
      else if (r === 2) { sx = gw - 1 - x; sy = gh - 1 - y; }
      else if (r === 3) { sx = gw - 1 - y; sy = x; }
      if (V.fl > 0.5) sx = (r === 1 || r === 3 ? gh : gw) - 1 - sx;
      sx = Math.max(0, Math.min(gw - 1, sx));
      sy = Math.max(0, Math.min(gh - 1, sy));
      return lum[sy * gw + sx];
    };
    const hBins = new Float32Array(121); // -15°..+15° at 0.25° resolution
    let vLeftSum = 0, vLeftW = 0, vRightSum = 0, vRightW = 0;
    let hLeftSum = 0, hLeftW = 0, hRightSum = 0, hRightW = 0;
    for (let y = 1; y < dh - 1; y++) {
      for (let x = 1; x < dw - 1; x++) {
        const tl = dLum(x - 1, y - 1), tc = dLum(x, y - 1), tr = dLum(x + 1, y - 1);
        const ml = dLum(x - 1, y), mr = dLum(x + 1, y);
        const bl = dLum(x - 1, y + 1), bc = dLum(x, y + 1), br = dLum(x + 1, y + 1);
        const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
        const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
        const mag = Math.hypot(gx, gy);
        if (mag < 0.09) continue;
        // Edge tangent direction
        if (Math.abs(gy) > Math.abs(gx) * 2.2) {
          // Near-horizontal edge (tangent angle in deg)
          let ang = Math.atan2(-gx, gy) * 180 / Math.PI;
          if (ang > 90) ang -= 180;
          if (ang < -90) ang += 180;
          if (Math.abs(ang) <= 15) {
            const bi = Math.round((ang + 15) * 4);
            if (bi >= 0 && bi < hBins.length) hBins[bi] += mag;
          }
        } else if (Math.abs(gx) > Math.abs(gy) * 2.2) {
          // Near-vertical edge
          let tilt = Math.atan2(gy, gx) * 180 / Math.PI;
          if (Math.abs(tilt) <= 18) {
            const nx = x / dw - 0.5;
            if (nx < -0.1) { vLeftSum += tilt * mag; vLeftW += mag; }
            else if (nx > 0.1) { vRightSum += tilt * mag; vRightW += mag; }
            if (y / dh < 0.45) { hLeftSum += tilt * mag; hLeftW += mag; }
            else if (y / dh > 0.55) { hRightSum += tilt * mag; hRightW += mag; }
          }
        }
      }
    }
    let bestBin = 60, bestVal = -1;
    for (let i = 2; i < hBins.length - 2; i++) {
      const s = hBins[i - 2] * 0.25 + hBins[i - 1] * 0.7 + hBins[i] + hBins[i + 1] * 0.7 + hBins[i + 2] * 0.25;
      if (s > bestVal) { bestVal = s; bestBin = i; }
    }
    const domHoriz = bestVal > 0.5 ? (bestBin / 4 - 15) : 0;
    const nextAn = Math.abs(domHoriz) > 0.25 && Math.abs(domHoriz) <= 12 ? +Math.max(-12, Math.min(12, -domHoriz * 0.85)).toFixed(1) : 0;

    let nextVt = 0;
    if (vLeftW > 0.5 && vRightW > 0.5) {
      const avgL = vLeftSum / vLeftW, avgR = vRightSum / vRightW;
      const conv = (avgR - avgL) * 0.032; // converging upward -> negative tilt difference
      if (Math.abs(conv) > 0.03) nextVt = +Math.max(-0.45, Math.min(0.45, conv)).toFixed(2);
    }
    let nextHz = 0;
    if (hLeftW > 0.5 && hRightW > 0.5 && Math.abs(nextVt) < 0.06) {
      const diffY = (hRightSum / hRightW - hLeftSum / hLeftW) * 0.018;
      if (Math.abs(diffY) > 0.03) nextHz = +Math.max(-0.35, Math.min(0.35, diffY)).toFixed(2);
    }
    V.an = nextAn;
    V.vt = nextVt;
    V.hz = nextHz;
    if (typeof sync === 'function') sync();
    draw();
    if (typeof push === 'function') push();
    st.textContent = `Auto Geometry applied: Straighten ${nextAn >= 0 ? '+' : ''}${nextAn.toFixed(1)}°, Vertical ${Math.round(nextVt * 100)}, Horizontal ${Math.round(nextHz * 100)}.`;
  }

  function sampleCanvasRgb(clientX, clientY) {
    const b = c.getBoundingClientRect();
    const x = Math.max(0, Math.min(c.width - 1, Math.round(((clientX - b.left) / b.width) * c.width)));
    const y = Math.max(0, Math.min(c.height - 1, Math.round(((clientY - b.top) / b.height) * c.height)));
    const px = new Uint8Array(4);
    gl.readPixels(x, c.height - 1 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [px[0] / 255, px[1] / 255, px[2] / 255];
  }

  function rgbToHslHueIdx(r, g, b) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max - min < 0.04) return 0;
    let h = 0;
    const d = max - min;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
    const deg = h * 360;
    if (deg < 20 || deg >= 340) return 0;
    if (deg < 48) return 1;
    if (deg < 80) return 2;
    if (deg < 155) return 3;
    if (deg < 200) return 4;
    if (deg < 255) return 5;
    if (deg < 295) return 6;
    return 7;
  }

  cropOv.onpointerdown = (e) => {
    if (!ACTIVE_TOOL || !loaded) return;
    e.preventDefault();
    e.stopPropagation();
    const b = cropOv.getBoundingClientRect();
    const rect = { left: b.left, top: b.top, width: Math.max(1, b.width), height: Math.max(1, b.height) };
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    try { cropOv.setPointerCapture(e.pointerId); } catch (_) {}

    if (ACTIVE_TOOL === 'point_color') {
      const [r, g, bl] = sampleCanvasRgb(e.clientX, e.clientY);
      const ls = lrcState();
      ls.pc_on = 1; ls.pc_r = +r.toFixed(3); ls.pc_g = +g.toFixed(3); ls.pc_b = +bl.toFixed(3);
      lrcSyncAll(); draw(); if (typeof push === 'function') push();
      setCanvasTool(null);
      st.textContent = 'Point Color target sampled from photo.';
      return;
    }

    if (ACTIVE_TOOL === 'crop') {
      const edge = cropHitEdge(nx, ny, rect.width, rect.height);
      const casEl = document.getElementById('cas');
      const arMap = { '1:1': 1, '4:5': 4 / 5, '5:4': 5 / 4, '3:2': 3 / 2, '2:3': 2 / 3, '16:9': 16 / 9, '9:16': 9 / 16, '4:3': 4 / 3, '3:4': 3 / 4 };
      const lockAr = casEl && arMap[casEl.value] ? arMap[casEl.value] : 0;
      toolDrag = {
        kind: 'crop', edge, rect,
        x0: e.clientX, y0: e.clientY,
        cl: V.cl || 0, cr: V.cr || 0, ct: V.ct || 0, cb: V.cb || 0, an: V.an || 0,
        lockAr, imgAr: rect.width / rect.height, moved: false
      };
    } else if (ACTIVE_TOOL === 'upright') {
      toolDrag = { kind: 'upright', rect, line: { x0: nx, y0: ny, x1: nx, y1: ny } };
      uprightLines.push(toolDrag.line);
      drawCropOverlay();
    } else if (ACTIVE_TOOL === 'tat_curve') {
      const [r, g, bl] = sampleCanvasRgb(e.clientX, e.clientY);
      const lum = Math.max(0.08, Math.min(0.92, 0.2126 * r + 0.7152 * g + 0.0722 * bl));
      let idx = pts.findIndex((p) => Math.abs(p[0] - lum) < 0.07);
      if (idx < 0) { pts.push([lum, lum]); pts.sort((a, b) => a[0] - b[0]); idx = pts.findIndex((p) => p[0] === lum); }
      toolDrag = { kind: 'tat_curve', idx, startY: e.clientY, startVal: pts[idx][1] };
    } else if (ACTIVE_TOOL === 'tat_hsl') {
      const [r, g, bl] = sampleCanvasRgb(e.clientX, e.clientY);
      const hIdx = rgbToHslHueIdx(r, g, bl);
      toolDrag = { kind: 'tat_hsl', hIdx, startY: e.clientY, startVal: V['s' + hIdx] || 0 };
      const names = ['Red', 'Orange', 'Yellow', 'Green', 'Aqua', 'Blue', 'Purple', 'Magenta'];
      st.textContent = `Adjusting ${names[hIdx]} saturation...`;
    }
  };

  cropOv.onpointermove = (e) => {
    if (!toolDrag && ACTIVE_TOOL === 'crop' && loaded) {
      const b = cropOv.getBoundingClientRect();
      const ed = cropHitEdge((e.clientX - b.left) / Math.max(1, b.width), (e.clientY - b.top) / Math.max(1, b.height), b.width, b.height);
      const curMap = { tl: 'nwse-resize', br: 'nwse-resize', tr: 'nesw-resize', bl: 'nesw-resize', l: 'ew-resize', r: 'ew-resize', t: 'ns-resize', b: 'ns-resize', pan: 'move', rot: 'grab', none: 'default' };
      cropOv.style.cursor = curMap[ed] || 'crosshair';
      return;
    }
    if (!toolDrag) return;
    if (toolDrag.kind === 'crop') {
      const ed = toolDrag.edge;
      if (ed === 'none') return;
      if (Math.hypot(e.clientX - toolDrag.x0, e.clientY - toolDrag.y0) > 2) toolDrag.moved = true;
      if (!toolDrag.moved) return;
      const r = toolDrag.rect;
      const dx = (e.clientX - toolDrag.x0) / r.width;
      const dy = (e.clientY - toolDrag.y0) / r.height;
      const MIN = 0.08;
      if (ed === 'pan') {
        const ddx = Math.max(-toolDrag.cl, Math.min(toolDrag.cr, dx));
        const ddy = Math.max(-toolDrag.ct, Math.min(toolDrag.cb, dy));
        V.cl = +(toolDrag.cl + ddx).toFixed(4);
        V.cr = +(toolDrag.cr - ddx).toFixed(4);
        V.ct = +(toolDrag.ct + ddy).toFixed(4);
        V.cb = +(toolDrag.cb - ddy).toFixed(4);
      } else if (ed === 'rot') {
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const a0 = Math.atan2(toolDrag.y0 - cy, toolDrag.x0 - cx);
        const a1 = Math.atan2(e.clientY - cy, e.clientX - cx);
        let dAng = ((a1 - a0) * 180) / Math.PI;
        if (dAng > 180) dAng -= 360;
        if (dAng < -180) dAng += 360;
        V.an = Math.max(-45, Math.min(45, +(toolDrag.an + dAng).toFixed(1)));
      } else {
        let ncl = toolDrag.cl, ncr = toolDrag.cr, nct = toolDrag.ct, ncb = toolDrag.cb;
        if (ed.includes('l')) ncl = Math.max(0, Math.min(1 - MIN - ncr, toolDrag.cl + dx));
        if (ed.includes('r')) ncr = Math.max(0, Math.min(1 - MIN - ncl, toolDrag.cr - dx));
        if (ed.includes('t')) nct = Math.max(0, Math.min(1 - MIN - ncb, toolDrag.ct + dy));
        if (ed.includes('b')) ncb = Math.max(0, Math.min(1 - MIN - nct, toolDrag.cb - dy));
        if (toolDrag.lockAr > 0) {
          const k = toolDrag.lockAr / Math.max(0.05, toolDrag.imgAr);
          const cw = 1 - ncl - ncr, ch = 1 - nct - ncb;
          if (ed === 't' || ed === 'b') {
            const wantW = Math.min(1, ch * k), midX = (ncl + (1 - ncr)) / 2;
            const halfW = wantW / 2;
            ncl = Math.max(0, Math.min(1 - wantW, midX - halfW));
            ncr = Math.max(0, 1 - ncl - wantW);
          } else if (ed === 'l' || ed === 'r') {
            const wantH = Math.min(1, cw / k), midY = (nct + (1 - ncb)) / 2;
            const halfH = wantH / 2;
            nct = Math.max(0, Math.min(1 - wantH, midY - halfH));
            ncb = Math.max(0, 1 - nct - wantH);
          } else {
            const wantH = cw / k;
            if (ed.includes('t')) {
              const clampedH = Math.min(1 - ncb, Math.max(MIN, wantH));
              nct = 1 - ncb - clampedH;
            } else {
              const clampedH = Math.min(1 - nct, Math.max(MIN, wantH));
              ncb = 1 - nct - clampedH;
            }
          }
        }
        V.cl = +Math.max(0, Math.min(0.92, ncl)).toFixed(4);
        V.cr = +Math.max(0, Math.min(0.92, ncr)).toFixed(4);
        V.ct = +Math.max(0, Math.min(0.92, nct)).toFixed(4);
        V.cb = +Math.max(0, Math.min(0.92, ncb)).toFixed(4);
      }
      if (typeof sync === 'function') sync();
      drawLive();
      drawCropOverlay();
    } else if (toolDrag.kind === 'upright') {
      const r = toolDrag.rect;
      toolDrag.line.x1 = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      toolDrag.line.y1 = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      drawCropOverlay();
    } else if (toolDrag.kind === 'tat_curve') {
      const delta = (toolDrag.startY - e.clientY) / 200;
      pts[toolDrag.idx][1] = Math.max(0, Math.min(1, toolDrag.startVal + delta));
      drawLive();
    } else if (toolDrag.kind === 'tat_hsl') {
      const delta = (toolDrag.startY - e.clientY) / 140;
      V['s' + toolDrag.hIdx] = Math.max(-1, Math.min(1, toolDrag.startVal + delta));
      if (typeof cmSync === 'function') cmSync();
      drawLive();
    }
  };

  cropOv.onpointerup = (e) => {
    if (!toolDrag) return;
    const k = toolDrag.kind;
    const moved = toolDrag.moved !== false;
    toolDrag = null;
    try { if (cropOv.hasPointerCapture && cropOv.hasPointerCapture(e.pointerId)) cropOv.releasePointerCapture(e.pointerId); } catch (_) {}
    drawCropOverlay();
    if (k === 'upright' && uprightLines.length >= 2) {
      applyGuidedUpright();
    } else if (k === 'crop') {
      if (moved && typeof push === 'function') push();
    } else if (k !== 'upright') {
      if (typeof push === 'function') push();
    }
  };
  cropOv.onpointercancel = () => { toolDrag = null; drawCropOverlay(); };

  window.addEventListener('keydown', (ev) => {
    if (ACTIVE_TOOL === 'crop' && (ev.key === 'Enter' || ev.key === 'Escape') && !/INPUT|SELECT|TEXTAREA/.test((ev.target && ev.target.tagName) || '')) {
      ev.preventDefault();
      setCanvasTool(null);
    }
  });

  const rotLBtn = document.getElementById('irotl');
  const rotRBtn = document.getElementById('irotr');
  if (rotLBtn) rotLBtn.onclick = () => {
    if (!loaded) return;
    V.rot = (((V.rot | 0) - 1) % 4 + 4) % 4;
    if (typeof sync === 'function') sync();
    draw(); drawCropOverlay();
    if (typeof push === 'function') push();
    st.textContent = `Rotated ${(V.rot | 0) * 90}°`;
  };
  if (rotRBtn) rotRBtn.onclick = () => {
    if (!loaded) return;
    V.rot = (((V.rot | 0) + 1) % 4 + 4) % 4;
    if (typeof sync === 'function') sync();
    draw(); drawCropOverlay();
    if (typeof push === 'function') push();
    st.textContent = `Rotated ${(V.rot | 0) * 90}°`;
  };
  const crAutoBtn = document.getElementById('crauto');
  if (crAutoBtn) crAutoBtn.onclick = runAutoGeometry;

  // Inject Crop Grid Selector, Loupe HUD Button, Lens & TAT buttons cleanly
  const casSel = document.getElementById('cas');
  if (casSel) {
    const cropSec = casSel.closest('details');
    if (cropSec) {
      const gridRow = document.createElement('label');
      gridRow.innerHTML = 'Overlay guide <select id="lrc-crop-grid"><option value="thirds">Rule of Thirds</option><option value="phi">Golden Ratio (Phi)</option><option value="spiral">Golden Spiral (Fibonacci)</option><option value="triangle">Golden Triangle</option><option value="diag">Diagonals</option><option value="center">Center Crosshair</option><option value="none">Clean Frame</option></select>';
      cropSec.appendChild(gridRow);
      document.getElementById('lrc-crop-grid').onchange = (e) => { CROP_GRID = e.target.value; drawCropOverlay(); };
      window.LRC_SET_CROP_GRID = (mode) => {
        CROP_GRID = mode;
        const g = document.getElementById('lrc-crop-grid');
        if (g) g.value = mode;
        if (ACTIVE_TOOL !== 'crop') setCanvasTool('crop');
        else drawCropOverlay();
      };

      const bar = document.createElement('div');
      bar.className = 'lrc-btn-row';
      bar.innerHTML = `
        <button type="button" id="lrc-tool-crop" data-tool="crop">Crop Overlay</button>
        <button type="button" id="lrc-tool-upright" data-tool="upright">Guided Upright</button>
        <button type="button" id="lrc-auto-lens">Auto Lens Profile</button>
        <button type="button" id="lrc-loupe-btn" title="Toggle EXIF Loupe HUD (Key: I)">Loupe HUD (I)</button>
      `;
      cropSec.appendChild(bar);
      document.getElementById('lrc-tool-crop').onclick = () => setCanvasTool('crop');
      document.getElementById('lrc-tool-upright').onclick = () => setCanvasTool('upright');
      document.getElementById('lrc-loupe-btn').onclick = (ev) => {
        LOUPE_ON = !LOUPE_ON;
        ev.target.classList.toggle('on', LOUPE_ON);
        updateLoupeHud();
      };
      document.getElementById('lrc-auto-lens').onclick = async () => {
        const p = curId ? PH.find((x) => x.id == curId) : null;
        const q = p ? `?camera=${encodeURIComponent(p.camera || '')}&lens=${encodeURIComponent(p.lens || '')}&focal=${p.focal || 0}` : '';
        const res = await (await fetch('/api/lrc/lens-profiles' + q)).json();
        const prof = res.suggestion && res.suggestion.profile;
        if (prof) {
          V.dsx = prof.dsx; V.ca = prof.ca; V.vg = prof.vg;
          if (typeof sync === 'function') sync();
          draw(); if (typeof push === 'function') push();
          st.textContent = `Applied Lens Profile: ${prof.label} (Distortion ${Math.round(prof.dsx * 100)}, CA ${Math.round(prof.ca * 100)}).`;
        }
      };
    }
  }

  const cvEl = document.getElementById('cv');
  if (cvEl && cvEl.parentNode) {
    const tatBar = document.createElement('div');
    tatBar.className = 'lrc-btn-row';
    tatBar.innerHTML = `
      <button type="button" id="lrc-tool-tatc" data-tool="tat_curve" title="Drag vertically on photo to adjust Tone Curve">TAT: Curve</button>
      <button type="button" id="lrc-tool-tath" data-tool="tat_hsl" title="Drag vertically on a color in photo to adjust HSL Saturation">TAT: HSL</button>
    `;
    cvEl.parentNode.appendChild(tatBar);
    document.getElementById('lrc-tool-tatc').onclick = () => setCanvasTool('tat_curve');
    document.getElementById('lrc-tool-tath').onclick = () => setCanvasTool('tat_hsl');
  }

  const pcPickBtn = document.getElementById('lrc-pc-pick');
  if (pcPickBtn) {
    pcPickBtn.dataset.tool = 'point_color';
    pcPickBtn.onclick = () => setCanvasTool('point_color');
  }

  // Mask Smart Range helpers in Local Masks
  const msBox = document.getElementById('ms');
  if (msBox && msBox.parentNode) {
    const mHelp = document.createElement('div');
    mHelp.className = 'lrc-submask-row';
    mHelp.innerHTML = `
      <button type="button" id="lrc-mask-skin" title="Target skin tones using Color Range mask">+ Skin / People</button>
      <button type="button" id="lrc-mask-redeye" title="Add radial Red-Eye darkening &amp; desaturation mask">+ Red-Eye</button>
    `;
    msBox.parentNode.insertBefore(mHelp, msBox);
    document.getElementById('lrc-mask-skin').onclick = () => {
      if (masks.length >= 4) { st.textContent = 'Maximum 4 shader masks reached'; return; }
      masks.push({ id: ++mid, t: 'col', nm: 'People / Skin', p: [.2, .5, .8, .5], c: [.5, .5], r: .25, f: .2, inv: 0, a: { ex: 0.15, co: 0.05, sa: -0.05, te: 0, sh: 0.15, sp: 0, nr: 0.25 }, strokes: [], size: 4, lo: .2, hi: .8, col: [0.76, 0.56, 0.44], tol: 0.26 });
      sel = masks.length - 1; ui(); draw(); push();
      st.textContent = 'Added Skin / People color range mask.';
    };
    document.getElementById('lrc-mask-redeye').onclick = () => {
      if (masks.length >= 4) { st.textContent = 'Maximum 4 shader masks reached'; return; }
      masks.push({ id: ++mid, t: 'rad', nm: 'Red-Eye Fix', p: [.2, .5, .8, .5], c: [.5, .45], r: .03, f: .35, inv: 0, a: { ex: -1.4, co: 0.25, sa: -0.95, te: 0, sh: 0, sp: 0, nr: 0 }, strokes: [], size: 4, lo: 0, hi: 1, col: [.5, .5, .5], tol: .2 });
      sel = masks.length - 1; ui(); draw(); push();
      st.textContent = 'Red-Eye Fix radial mask added. Drag center dot onto eye pupil.';
    };
  }

  // Wrap draw() cleanly to execute LRC shader pass, crop overlay, Loupe HUD & live Cinema Scopes
  if (typeof window.draw === 'function') {
    const _drawPrev = window.draw;
    window.draw = function () {
      const r = _drawPrev.apply(this, arguments);
      runLrcPass();
      drawCropOverlay();
      updateLoupeHud();
      scheduleScopes();
      return r;
    };
    const bfEl = document.getElementById('bf');
    if (bfEl) bfEl.onchange = window.draw;
  }

  // ========== 4. Library DAM: Quick-Cull Cards, Color Labels, Stacks, Smart Collections, IPTC/GPS, HDR Merge, Compare/Survey, Tether & Folder Sync ==========
  let LRC_META = {};
  let SMART_COLLS = [];
  let FILTER_COLOR = '';
  let FILTER_SMART_IDS = null;
  let COLLAPSE_STACKS = false;

  async function loadLrcMeta() {
    try {
      const res = await fetch('/api/lrc/meta');
      if (!res.ok) return;
      const r = await res.json();
      LRC_META = r.items || {};
      decorateThumbs();
      syncMetaInspector();
    } catch (_) {}
  }

  async function loadSmartColls() {
    try {
      const res = await fetch('/api/lrc/smart-collections');
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data)) return;
      SMART_COLLS = data;
      const selEl = document.getElementById('lrc-smart-sel');
      if (selEl) {
        const prev = selEl.value;
        selEl.innerHTML = '<option value="">All (No Smart Filter)</option>' +
          SMART_COLLS.map((s) => `<option value="${s.id}">${s.name.replace(/</g, '&lt;')} (${s.count})</option>`).join('');
        selEl.value = prev;
      }
    } catch (_) {}
  }

  const COLOR_HEX = { red: '#ef4444', yellow: '#eab308', green: '#22c55e', blue: '#3b82f6', purple: '#a855f7' };

  let _thDelegated = false;
  function ensureThDelegation() {
    if (_thDelegated) return;
    const thEl = document.getElementById('th');
    if (!thEl) return;
    _thDelegated = true;
    thEl.addEventListener('dblclick', (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('.lrc-quick-cull')) ev.stopPropagation();
    });
    thEl.addEventListener('click', async (ev) => {
      const qc = ev.target && ev.target.closest ? ev.target.closest('.lrc-quick-cull') : null;
      if (!qc) return;
      ev.stopPropagation();
      const cell = qc.parentElement;
      const img = cell ? cell.querySelector('img[data-id]') : null;
      if (!img) return;
      const id = Number(img.dataset.id);
      const pObj = Array.isArray(PH) ? PH.find((x) => Number(x.id) === id) : null;
      const targetIds = (typeof selSet !== 'undefined' && selSet && selSet.size > 1 && selSet.has(id))
        ? [...selSet].map(Number).filter(Number.isFinite)
        : [id];
      const rBtn = ev.target.closest('[data-qcr]');
      if (rBtn) {
        const nv = Number(rBtn.dataset.qcr);
        const curRate = pObj ? Number(pObj.rating || 0) : 0;
        const nextRate = curRate === nv ? 0 : nv;
        cell.dataset.lrcRating = String(nextRate);
        qc.querySelectorAll('[data-qcr]').forEach((b) => {
          const on = Number(b.dataset.qcr) <= nextRate;
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        for (const tid of targetIds) {
          const tp = Array.isArray(PH) ? PH.find((x) => Number(x.id) === tid) : null;
          if (tp) tp.rating = nextRate;
          await patch(tid, { rating: nextRate });
        }
        const stEl = document.getElementById('st');
        if (stEl) {
          stEl.textContent = targetIds.length > 1
            ? `Rated ${targetIds.length} photos ${nextRate ? nextRate + '★' : '0★'}.`
            : (nextRate ? `Rated ${pObj ? pObj.filename : 'photo'} ${nextRate}★.` : `Cleared rating on ${pObj ? pObj.filename : 'photo'}.`);
        }
        decorateThumbs();
        return;
      }
      const fBtn = ev.target.closest('[data-qcf]');
      if (fBtn) {
        const nf = fBtn.dataset.qcf;
        const curFlag = pObj ? (pObj.flag || 'none') : 'none';
        const nextFlag = curFlag === nf ? 'none' : nf;
        cell.dataset.lrcFlag = nextFlag;
        qc.querySelectorAll('[data-qcf]').forEach((b) => {
          const on = b.dataset.qcf === nextFlag;
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        for (const tid of targetIds) {
          const tp = Array.isArray(PH) ? PH.find((x) => Number(x.id) === tid) : null;
          if (tp) tp.flag = nextFlag;
          await patch(tid, { flag: nextFlag });
        }
        const stEl = document.getElementById('st');
        if (stEl) {
          stEl.textContent = targetIds.length > 1
            ? `Updated flag (${nextFlag}) on ${targetIds.length} photos.`
            : (nextFlag === 'picked' ? `Picked ${pObj ? pObj.filename : 'photo'}.` : nextFlag === 'rejected' ? `Rejected ${pObj ? pObj.filename : 'photo'}.` : `Cleared flag on ${pObj ? pObj.filename : 'photo'}.`);
        }
        decorateThumbs();
      }
    });
  }

  function decorateThumbs() {
    window.LRC_DECORATE_THUMBS = decorateThumbs;
    ensureThDelegation();
    const thEl = document.getElementById('th');
    if (!thEl) return;
    const imgs = thEl.querySelectorAll('.cell img[data-id]');
    if (!imgs.length) return;
    const seenStacks = new Set();
    const stackCounts = {};
    const stackPos = {};
    for (const m of Object.values(LRC_META)) {
      if (m.stack_id) stackCounts[m.stack_id] = (stackCounts[m.stack_id] || 0) + 1;
    }
    const phMap = new Map((typeof PH !== 'undefined' && Array.isArray(PH) ? PH : []).map((x) => [Number(x.id), x]));

    for (const img of imgs) {
      const cell = img.parentElement;
      const id = Number(img.dataset.id);
      const pObj = phMap.get(id);
      const m = LRC_META[id] || {};
      const col = m.color_label || '';
      if (col) {
        if (cell.dataset.lrcColor !== col) cell.dataset.lrcColor = col;
      } else if (cell.dataset.lrcColor) {
        delete cell.dataset.lrcColor;
      }

      let hide = false;
      if (FILTER_COLOR && col !== FILTER_COLOR) hide = true;
      if (FILTER_SMART_IDS && !FILTER_SMART_IDS.has(id)) hide = true;
      if (COLLAPSE_STACKS && m.stack_id) {
        if (seenStacks.has(m.stack_id)) hide = true;
        seenStacks.add(m.stack_id);
      }
      const nextDisp = hide ? 'none' : '';
      if (cell.style.display !== nextDisp) cell.style.display = nextDisp;

      const stkCount = m.stack_id ? (stackCounts[m.stack_id] || 0) : 0;
      const stkCurPos = stkCount > 1 ? (stackPos[m.stack_id] = (stackPos[m.stack_id] || 0) + 1) : 0;
      const hasGps = (m.gps_lat != null && m.gps_lon != null) ? 1 : 0;
      const curRate = pObj ? Number(pObj.rating || 0) : 0;
      const curFlag = pObj ? (pObj.flag || 'none') : 'none';
      cell.dataset.lrcRating = String(curRate);
      cell.dataset.lrcFlag = curFlag;
      const tKey = `${col}|${stkCount}|${stkCurPos}|${COLLAPSE_STACKS ? 1 : 0}|${hasGps}|${curRate}|${curFlag}`;
      const existingQc = cell.querySelector('.lrc-quick-cull');
      if (cell.dataset.lrcThumbKey === tKey && existingQc) continue;
      cell.dataset.lrcThumbKey = tKey;

      cell.querySelectorAll('.lrc-color-dot,.lrc-stack-badge,.lrc-gps-badge').forEach((n) => n.remove());
      if (col && COLOR_HEX[col]) {
        const dot = document.createElement('span');
        dot.className = 'lrc-color-dot';
        dot.style.background = COLOR_HEX[col];
        dot.title = 'Color label: ' + col;
        cell.appendChild(dot);
      }
      if (stkCount > 1) {
        const sb = document.createElement('span');
        sb.className = 'lrc-stack-badge';
        sb.textContent = COLLAPSE_STACKS ? `Stack ×${stkCount}` : `#${stkCurPos}/${stkCount}`;
        cell.appendChild(sb);
      }
      if (hasGps) {
        const gb = document.createElement('span');
        gb.className = 'lrc-gps-badge';
        gb.textContent = 'GPS';
        cell.appendChild(gb);
      }

      if (pObj) {
        if (existingQc) {
          existingQc.querySelectorAll('[data-qcr]').forEach((b) => {
            const on = curRate >= Number(b.dataset.qcr);
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          existingQc.querySelectorAll('[data-qcf]').forEach((b) => {
            const on = curFlag === b.dataset.qcf;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
        } else {
          const qc = document.createElement('div');
          qc.className = 'lrc-quick-cull';
          let htm = '<span>';
          for (let r = 1; r <= 5; r++) {
            const on = curRate >= r;
            htm += `<button type="button" class="lrc-qc-btn ${on ? 'on' : ''}" data-qcr="${r}" aria-pressed="${on ? 'true' : 'false'}" title="Rate ${r}★">★</button>`;
          }
          htm += '</span><span>';
          const pkOn = curFlag === 'picked';
          const rjOn = curFlag === 'rejected';
          htm += `<button type="button" class="lrc-qc-btn pk ${pkOn ? 'on' : ''}" data-qcf="picked" aria-pressed="${pkOn ? 'true' : 'false'}" title="Pick (P)">✓</button>`;
          htm += `<button type="button" class="lrc-qc-btn rj ${rjOn ? 'on' : ''}" data-qcf="rejected" aria-pressed="${rjOn ? 'true' : 'false'}" title="Reject (X)">✕</button>`;
          htm += '</span>';
          qc.innerHTML = htm;
          cell.appendChild(qc);
        }
      } else if (existingQc) {
        existingQc.remove();
      }
    }
  }

  if (typeof window.renderTh === 'function') {
    const _rth = window.renderTh;
    window.renderTh = function () {
      const r = _rth.apply(this, arguments);
      decorateThumbs();
      return r;
    };
  }
  if (typeof window.mark === 'function') {
    const _mk = window.mark;
    window.mark = function () {
      const r = _mk.apply(this, arguments);
      syncMetaInspector();
      return r;
    };
  }

  async function setColorLabelOnTargets(color) {
    const ids = (typeof batchIds === 'function' ? batchIds() : []).length
      ? batchIds()
      : (selId ? [selId] : curId ? [curId] : []);
    if (!ids.length) { st.textContent = 'Select a photo first'; return; }
    for (const id of ids) {
      await fetch('/api/lrc/meta/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ color_label: color }),
      });
      LRC_META[id] = { ...(LRC_META[id] || {}), color_label: color };
    }
    decorateThumbs();
    st.textContent = color ? `Labeled ${ids.length} photo(s) ${color}.` : `Cleared color label on ${ids.length} photo(s).`;
  }
  window.LRC_SET_PHOTO_COLOR = async (id, color) => {
    await fetch('/api/lrc/meta/' + id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ color_label: color }),
    });
    LRC_META[id] = { ...(LRC_META[id] || {}), color_label: color };
    decorateThumbs();
  };

  async function groupOrUnstack(action) {
    const ids = typeof batchIds === 'function' ? batchIds() : [];
    if (!ids.length) { st.textContent = 'Select photos first'; return; }
    const r = await fetch('/api/lrc/stack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, action }),
    });
    const j = await r.json();
    if (!r.ok) { st.textContent = j.error || 'Stack error'; return; }
    await loadLrcMeta();
    st.textContent = action === 'unstack' ? 'Unstacked selected photos.' : `Grouped ${ids.length} photos into stack.`;
  }

  // Inject Clean Organized Library DAM Controls into #p .libonly
  const libPanel = document.querySelector('#p .libonly');
  if (libPanel) {
    const damBox = document.createElement('div');
    damBox.id = 'lrc-lib-dam';
    damBox.innerHTML = `
      <details open>
        <summary>Color Labels &amp; Stacks (Keys 6–9, G)</summary>
        <div class="lrc-chip-row">
          <button type="button" class="lrc-lbl-btn" data-col="red" style="background:#ef4444" title="Red Label (6)" aria-label="Red label"></button>
          <button type="button" class="lrc-lbl-btn" data-col="yellow" style="background:#eab308" title="Yellow Label (7)" aria-label="Yellow label"></button>
          <button type="button" class="lrc-lbl-btn" data-col="green" style="background:#22c55e" title="Green Label (8)" aria-label="Green label"></button>
          <button type="button" class="lrc-lbl-btn" data-col="blue" style="background:#3b82f6" title="Blue Label (9)" aria-label="Blue label"></button>
          <button type="button" class="lrc-lbl-btn" data-col="purple" style="background:#a855f7" title="Purple Label" aria-label="Purple label"></button>
          <button type="button" id="lrc-lbl-clear" style="font-size:11px">None</button>
        </div>
        <label>Filter Color <select id="lrc-filter-col"><option value="">All colors</option><option value="red">Red</option><option value="yellow">Yellow</option><option value="green">Green</option><option value="blue">Blue</option><option value="purple">Purple</option></select></label>
        <div class="lrc-btn-row">
          <button type="button" id="lrc-stack-btn" title="Group selected photos into a stack (G)">Stack (G)</button>
          <button type="button" id="lrc-unstack-btn">Unstack</button>
          <button type="button" id="lrc-collapse-stk">Collapse</button>
        </div>
      </details>

      <details open>
        <summary>Compare, Merge &amp; Enhance</summary>
        <div class="lrc-btn-row">
          <button type="button" id="lrc-cmp-open" title="2-Up Compare (C)">2-Up Compare (C)</button>
          <button type="button" id="lrc-srv-open" title="Multi-Photo Survey (N)">Survey (N)</button>
        </div>
        <div class="lrc-btn-row">
          <button type="button" id="lrc-hdr-open">Merge HDR...</button>
          <button type="button" id="lrc-pano-srv" title="Align &amp; stitch 2-6 overlapping frames on server">Merge Panorama</button>
        </div>
        <div class="lrc-btn-row">
          <button type="button" id="lrc-sr-btn" title="Enhance active photo with 2x Super Resolution">2x Super Res</button>
          <button type="button" id="lrc-sync-open">Selective Sync...</button>
        </div>
        <div class="lrc-btn-row">
          <button type="button" id="lrc-tether-open">Tether, Watch Folders &amp; Repair...</button>
        </div>
      </details>

      <details open>
        <summary>Smart Collections</summary>
        <div class="lrc-btn-row">
          <select id="lrc-smart-sel" style="flex:1"><option value="">All (No Smart Filter)</option></select>
          <button type="button" id="lrc-smart-new">New...</button>
          <button type="button" id="lrc-smart-del">Del</button>
        </div>
      </details>

      <details id="lrc-iptc-box">
        <summary>IPTC Metadata &amp; GPS Location</summary>
        <label>Title<input type="text" class="in" id="lrc-m-title" placeholder="Headline / Title"></label>
        <label>Caption<input type="text" class="in" id="lrc-m-cap" placeholder="Description..."></label>
        <label>Creator<input type="text" class="in" id="lrc-m-creator" placeholder="Photographer"></label>
        <label>Copyright<input type="text" class="in" id="lrc-m-copy" placeholder="(c) Year"></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <label>GPS Lat<input type="number" step="0.0001" class="in" id="lrc-m-lat" placeholder="37.7749"></label>
          <label>GPS Lon<input type="number" step="0.0001" class="in" id="lrc-m-lon" placeholder="-122.4194"></label>
        </div>
        <label>Place<input type="text" class="in" id="lrc-m-place" placeholder="City, Country"></label>
        <button type="button" id="lrc-m-save" style="margin-top:8px;width:100%">Save IPTC &amp; GPS</button>
      </details>
    `;
    const bkpBtn = document.getElementById('bkp');
    const targetInsert = bkpBtn ? bkpBtn.closest('div').previousElementSibling : null;
    if (targetInsert) libPanel.insertBefore(damBox, targetInsert);
    else libPanel.appendChild(damBox);

    damBox.querySelectorAll('.lrc-lbl-btn[data-col]').forEach((b) => {
      b.onclick = () => setColorLabelOnTargets(b.dataset.col);
    });
    document.getElementById('lrc-lbl-clear').onclick = () => setColorLabelOnTargets('');
    document.getElementById('lrc-filter-col').onchange = (e) => { FILTER_COLOR = e.target.value; decorateThumbs(); };
    document.getElementById('lrc-stack-btn').onclick = () => groupOrUnstack('group');
    document.getElementById('lrc-unstack-btn').onclick = () => groupOrUnstack('unstack');
    document.getElementById('lrc-collapse-stk').onclick = (e) => {
      COLLAPSE_STACKS = !COLLAPSE_STACKS;
      e.target.classList.toggle('on', COLLAPSE_STACKS);
      decorateThumbs();
    };

    const panoSrvBtn = document.getElementById('lrc-pano-srv');
    if (panoSrvBtn) {
      panoSrvBtn.onclick = async () => {
        const ids = (typeof batchIds === 'function' ? batchIds() : []).slice(0, 6);
        if (ids.length < 2) {
          if (typeof st !== 'undefined') st.textContent = 'Select 2 to 6 overlapping photos in the Library to merge a Panorama.';
          return;
        }
        panoSrvBtn.disabled = true;
        if (typeof st !== 'undefined') st.textContent = `Aligning & stitching ${ids.length} frames into Panorama...`;
        try {
          const r = await fetch('/api/lrc/panorama-merge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids, balanceExposure: true }),
          });
          const j = await r.json().catch(() => ({}));
          if (r.status === 402 && j.code === 'SUBSCRIPTION_REQUIRED' && typeof window.sgOpenPaywall === 'function') {
            window.sgOpenPaywall(j.error);
            return;
          }
          if (!r.ok) throw new Error(j.error || 'Panorama merge failed');
          if (typeof refresh === 'function') await refresh();
          await loadLrcMeta();
          if (j.id) { selId = j.id; selSet = new Set([j.id]); mark(); }
          if (typeof st !== 'undefined') st.textContent = j.message || `Created panorama ${j.filename}`;
        } catch (err) {
          if (typeof st !== 'undefined') st.textContent = err.message || 'Panorama merge failed';
        } finally {
          panoSrvBtn.disabled = false;
        }
      };
    }

    const srBtn = document.getElementById('lrc-sr-btn');
    if (srBtn) {
      srBtn.onclick = async () => {
        const targetId = (typeof mod !== 'undefined' && mod === 'dev' ? curId : selId) || curId;
        if (!targetId) {
          if (typeof st !== 'undefined') st.textContent = 'Select a photo first for 2x Super Resolution.';
          return;
        }
        srBtn.disabled = true;
        if (typeof st !== 'undefined') st.textContent = 'Enhancing 2x Super Resolution (detail reconstruction)...';
        try {
          const r = await fetch('/api/lrc/super-res/' + targetId, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scale: 2, sharpen: 0.38 }),
          });
          const j = await r.json().catch(() => ({}));
          if (r.status === 402 && j.code === 'SUBSCRIPTION_REQUIRED' && typeof window.sgOpenPaywall === 'function') {
            window.sgOpenPaywall(j.error);
            return;
          }
          if (!r.ok) throw new Error(j.error || '2x Super Resolution failed');
          if (typeof refresh === 'function') await refresh();
          await loadLrcMeta();
          if (j.id) { selId = j.id; selSet = new Set([j.id]); mark(); }
          if (typeof st !== 'undefined') st.textContent = j.message || `Created 2x Super Resolution ${j.filename}`;
        } catch (err) {
          if (typeof st !== 'undefined') st.textContent = err.message || '2x Super Resolution failed';
        } finally {
          srBtn.disabled = false;
        }
      };
    }

    document.getElementById('lrc-smart-sel').onchange = async (e) => {
      const sid = e.target.value;
      if (!sid) { FILTER_SMART_IDS = null; decorateThumbs(); return; }
      const j = await (await fetch('/api/lrc/smart-collections/' + sid + '/eval', { method: 'POST' })).json();
      FILTER_SMART_IDS = new Set((j.photoIds || []).map(Number));
      decorateThumbs();
    };
    document.getElementById('lrc-smart-del').onclick = async () => {
      const sid = document.getElementById('lrc-smart-sel').value;
      if (!sid) return;
      await fetch('/api/lrc/smart-collections/' + sid, { method: 'DELETE' });
      FILTER_SMART_IDS = null;
      await loadSmartColls();
      decorateThumbs();
    };
    document.getElementById('lrc-m-save').onclick = async () => {
      const id = mod === 'lib' ? selId : curId;
      if (!id) { st.textContent = 'Select a photo first'; return; }
      const body = {
        iptc_title: document.getElementById('lrc-m-title').value,
        iptc_caption: document.getElementById('lrc-m-cap').value,
        iptc_creator: document.getElementById('lrc-m-creator').value,
        iptc_copyright: document.getElementById('lrc-m-copy').value,
        gps_lat: document.getElementById('lrc-m-lat').value === '' ? null : Number(document.getElementById('lrc-m-lat').value),
        gps_lon: document.getElementById('lrc-m-lon').value === '' ? null : Number(document.getElementById('lrc-m-lon').value),
        gps_place: document.getElementById('lrc-m-place').value,
      };
      const r = await fetch('/api/lrc/meta/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (j.meta) LRC_META[id] = j.meta;
      decorateThumbs();
      st.textContent = 'Saved IPTC metadata & GPS coordinates.';
    };
  }

  function syncMetaInspector() {
    const id = typeof mod !== 'undefined' && mod === 'lib' ? selId : curId;
    const m = LRC_META[id] || {};
    const setVal = (eid, val) => { const el = document.getElementById(eid); if (el && document.activeElement !== el) el.value = val ?? ''; };
    setVal('lrc-m-title', m.iptc_title || '');
    setVal('lrc-m-cap', m.iptc_caption || '');
    setVal('lrc-m-creator', m.iptc_creator || '');
    setVal('lrc-m-copy', m.iptc_copyright || '');
    setVal('lrc-m-lat', m.gps_lat != null ? m.gps_lat : '');
    setVal('lrc-m-lon', m.gps_lon != null ? m.gps_lon : '');
    setVal('lrc-m-place', m.gps_place || '');
  }

  // ========== 5. Modals: Smart Collection, HDR Merge, Selective Sync, Tether/Watch/Integrity, Compare/Survey ==========
  const dlgHost = document.createElement('div');
  dlgHost.innerHTML = `
    <dialog id="lrc-smart-dlg" class="lrc-dlg" aria-labelledby="lrc-smart-t">
      <div style="display:flex;align-items:center;gap:8px"><h3 id="lrc-smart-t" style="margin:0">New Smart Collection</h3><span class="grow"></span><button type="button" id="lrc-smart-x">Close</button></div>
      <label>Name<input type="text" class="in" id="lrc-sc-name" placeholder="5-Star Picks with GPS"></label>
      <label>Minimum Star Rating<select id="lrc-sc-rate"><option value="">Any rating</option><option value="1">1+ stars</option><option value="3">3+ stars</option><option value="4">4+ stars</option><option value="5">5 stars only</option></select></label>
      <label>Flag<select id="lrc-sc-flag"><option value="">Any flag</option><option value="picked">Picked</option><option value="rejected">Rejected</option></select></label>
      <label>Color Label<select id="lrc-sc-col"><option value="">Any color</option><option value="red">Red</option><option value="yellow">Yellow</option><option value="green">Green</option><option value="blue">Blue</option><option value="purple">Purple</option></select></label>
      <label>File Type<select id="lrc-sc-raw"><option value="">RAW &amp; JPEG</option><option value="1">RAW files only</option><option value="0">Non-RAW files only</option></select></label>
      <label>Keyword contains<input type="text" class="in" id="lrc-sc-kw" placeholder="optional keyword"></label>
      <div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end"><button type="button" id="lrc-sc-save">Create Smart Collection</button></div>
    </dialog>

    <dialog id="lrc-hdr-dlg" class="lrc-dlg" aria-labelledby="lrc-hdr-t">
      <div style="display:flex;align-items:center;gap:8px">
        <h3 id="lrc-hdr-t" style="margin:0">Merge to HDR</h3>
        <span class="sg-eng-badge" data-eng="builtin" style="margin-left:auto">WebGL2 GPU Fusing</span>
        <button type="button" id="lrc-hdr-x">Close</button>
      </div>
      <p class="muted" id="lrc-hdr-summary" style="margin:8px 0"></p>
      <label><input type="checkbox" id="lrc-hdr-align" checked> Auto Align hand-held frames</label>
      <label><input type="checkbox" id="lrc-hdr-deghost" checked> Deghost moving objects</label>
      <label>Merge Quality / Resolution:
        <select id="lrc-hdr-res">
          <option value="2400">Full Resolution (2400px - Recommended for Desktop)</option>
          <option value="1600" selected>Balanced HD (1600px - Smooth Memory)</option>
          <option value="1200">Mobile Fast (1200px - Low Memory Safe)</option>
        </select>
      </label>
      <div id="lrc-hdr-dev-note" class="muted" style="font-size:11.5px;color:#38bdf8;margin-top:4px"></div>
      <div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end"><button type="button" id="lrc-hdr-go">Merge HDR Photo</button></div>
      <p class="muted" id="lrc-hdr-msg"></p>
    </dialog>

    <dialog id="lrc-sync-dlg" class="lrc-dlg" aria-labelledby="lrc-sync-t">
      <div style="display:flex;align-items:center;gap:8px"><h3 id="lrc-sync-t" style="margin:0">Selective Synchronize Settings</h3><span class="grow"></span><button type="button" id="lrc-sync-x">Close</button></div>
      <p class="muted" id="lrc-sync-info" style="margin:6px 0"></p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px">
        <label><input type="checkbox" class="lrc-sy-ck" value="light" checked> Exposure &amp; Tone</label>
        <label><input type="checkbox" class="lrc-sy-ck" value="color" checked> White Balance &amp; Saturation</label>
        <label><input type="checkbox" class="lrc-sy-ck" value="curve" checked> Tone Curve</label>
        <label><input type="checkbox" class="lrc-sy-ck" value="hsl" checked> Color Mix (HSL)</label>
        <label><input type="checkbox" class="lrc-sy-ck" value="cg" checked> Color Grading &amp; Calibration</label>
        <label><input type="checkbox" class="lrc-sy-ck" value="detail" checked> Detail &amp; Effects</label>
        <label><input type="checkbox" class="lrc-sy-ck" value="lens"> Lens &amp; Upright Geometry</label>
        <label><input type="checkbox" class="lrc-sy-ck" value="crop"> Crop &amp; Rotate</label>
        <label><input type="checkbox" class="lrc-sy-ck" value="masks"> Local Masks</label>
      </div>
      <div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end"><button type="button" id="lrc-sync-go">Synchronize to Selected</button></div>
    </dialog>

    <dialog id="lrc-tether-dlg" class="lrc-dlg" aria-labelledby="lrc-tet-t">
      <div style="display:flex;align-items:center;gap:8px"><h3 id="lrc-tet-t" style="margin:0">Tethered Capture, Folder Sync &amp; Library Repair</h3><span class="grow"></span><button type="button" id="lrc-tet-x">Close</button></div>
      <div class="lrc-card-box">
        <b>Tethered Camera &amp; Watched Inbox</b>
        <p class="muted" id="lrc-tet-stat" style="margin:4px 0">Checking USB tether &amp; watch directory...</p>
        <div class="lrc-btn-row">
          <button type="button" id="lrc-tet-poll">Poll Watched Folder Now</button>
          <label style="margin:0"><input type="file" id="lrc-tet-drop" accept="image/*" hidden><button type="button" id="lrc-tet-drop-btn">Drop / Ingest Tether Shot...</button></label>
        </div>
      </div>
      <div class="lrc-card-box">
        <b>Disk Watch Folders &amp; Sync</b>
        <div style="display:flex;gap:6px;margin-top:6px"><input type="text" class="in" id="lrc-wf-path" placeholder="/path/to/camera/shoot"><button type="button" id="lrc-wf-add">Add Folder</button><button type="button" id="lrc-wf-sync">Sync All</button></div>
        <div id="lrc-wf-list" class="muted" style="margin-top:6px;font-size:12px"></div>
      </div>
      <div class="lrc-card-box">
        <b>Missing Originals Relinker</b>
        <p class="muted" id="lrc-miss-stat" style="margin:4px 0">Scanning catalog...</p>
        <div id="lrc-miss-list"></div>
      </div>
      <div class="lrc-card-box">
        <b>External Editors &amp; Publish Portfolio</b>
        <p class="muted" id="lrc-ext-stat" style="margin:4px 0">Checking installed external applications...</p>
        <div class="lrc-btn-row"><input type="text" class="in" id="lrc-pub-name" value="portfolio"><button type="button" id="lrc-pub-go">Publish Selected to Hard Drive</button></div>
        <p class="muted" id="lrc-pub-msg" style="font-size:11.5px;margin:4px 0"></p>
      </div>
    </dialog>

    <div id="lrc-compare-ov" hidden>
      <div class="lrc-cmp-head">
        <b id="lrc-cmp-title">Compare View</b>
        <span class="muted" id="lrc-cmp-sub" style="font-size:12px"></span>
        <span class="grow"></span>
        <button type="button" id="lrc-cmp-swap">Swap Reference</button>
        <button type="button" id="lrc-cmp-close">Done (Esc)</button>
      </div>
      <div class="lrc-cmp-grid two" id="lrc-cmp-grid"></div>
    </div>
  `;
  document.body.appendChild(dlgHost);

  const smartDlg = document.getElementById('lrc-smart-dlg');
  if (document.getElementById('lrc-smart-new')) document.getElementById('lrc-smart-new').onclick = () => smartDlg.showModal();
  document.getElementById('lrc-smart-x').onclick = () => smartDlg.close();
  document.getElementById('lrc-sc-save').onclick = async () => {
    const name = document.getElementById('lrc-sc-name').value.trim();
    if (!name) return;
    const rules = [];
    const r = document.getElementById('lrc-sc-rate').value; if (r) rules.push({ field: 'rating_gte', value: Number(r) });
    const f = document.getElementById('lrc-sc-flag').value; if (f) rules.push({ field: 'flag_eq', value: f });
    const c_ = document.getElementById('lrc-sc-col').value; if (c_) rules.push({ field: 'color_label', value: c_ });
    const rw = document.getElementById('lrc-sc-raw').value; if (rw !== '') rules.push({ field: 'is_raw', value: rw === '1' });
    const kw_ = document.getElementById('lrc-sc-kw').value.trim(); if (kw_) rules.push({ field: 'keyword_contains', value: kw_ });
    const resp = await fetch('/api/lrc/smart-collections', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, rules }),
    });
    const j = await resp.json();
    smartDlg.close();
    await loadSmartColls();
    document.getElementById('lrc-smart-sel').value = String(j.id);
    FILTER_SMART_IDS = new Set((j.photoIds || []).map(Number));
    decorateThumbs();
  };

  const hdrDlg = document.getElementById('lrc-hdr-dlg');
  if (document.getElementById('lrc-hdr-open')) {
    document.getElementById('lrc-hdr-open').onclick = () => {
      const ids = typeof batchIds === 'function' ? batchIds() : [];
      document.getElementById('lrc-hdr-summary').textContent = ids.length >= 2
        ? `Ready to align and merge ${ids.length} selected bracketed exposures into a composite HDR photograph.`
        : 'Select 2 to 6 exposure-bracketed photos in the Library grid (Ctrl/Shift+Click) before merging HDR.';
      document.getElementById('lrc-hdr-go').disabled = ids.length < 2;
      document.getElementById('lrc-hdr-msg').textContent = '';
      const caps = window.__PHOTORIUM_CAPS__;
      const resSel = document.getElementById('lrc-hdr-res');
      const devNote = document.getElementById('lrc-hdr-dev-note');
      if (caps && caps.isMobile && resSel) {
        resSel.value = '1200';
        if (devNote) devNote.textContent = 'Detected ' + caps.platform + ' (' + caps.tier + '). Auto-selected Mobile Fast mode to ensure smooth memory safety.';
      } else if (devNote) {
        devNote.textContent = caps ? 'Detected ' + caps.platform + ' (' + caps.tier + ').' : '';
      }
      hdrDlg.showModal();
    };
  }
  document.getElementById('lrc-hdr-x').onclick = () => hdrDlg.close();
  document.getElementById('lrc-hdr-go').onclick = async () => {
    const ids = (typeof batchIds === 'function' ? batchIds() : []).slice(0, 6);
    const msg = document.getElementById('lrc-hdr-msg');
    const resSel = document.getElementById('lrc-hdr-res');
    const maxEdge = resSel ? Number(resSel.value) || 1600 : 1600;
    msg.textContent = 'Aligning & fusing exposures (' + maxEdge + 'px)...';
    const r = await fetch('/api/lrc/hdr-merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ids,
        align: document.getElementById('lrc-hdr-align').checked,
        deghost: document.getElementById('lrc-hdr-deghost').checked,
        maxEdge,
      }),
    });
    const j = await r.json();
    if (!r.ok) { msg.textContent = j.error || 'HDR failed'; return; }
    msg.textContent = j.message;
    await refresh();
    await loadLrcMeta();
    if (j.id) { selId = j.id; selSet = new Set([j.id]); mark(); }
  };

  const syncDlg = document.getElementById('lrc-sync-dlg');
  if (document.getElementById('lrc-sync-open')) {
    document.getElementById('lrc-sync-open').onclick = () => {
      const ids = typeof batchIds === 'function' ? batchIds() : [];
      const srcId = curId || selId || ids[0];
      const srcPhoto = PH.find((x) => x.id == srcId);
      document.getElementById('lrc-sync-info').textContent = srcPhoto
        ? `Copy selected settings from "${srcPhoto.filename}" to ${ids.length} selected photo(s).`
        : 'Select photos first.';
      syncDlg.showModal();
    };
  }
  document.getElementById('lrc-sync-x').onclick = () => syncDlg.close();
  document.getElementById('lrc-sync-go').onclick = async () => {
    const ids = typeof batchIds === 'function' ? batchIds() : [];
    const srcId = curId || selId || ids[0];
    const srcPhoto = PH.find((x) => x.id == srcId);
    if (!srcPhoto || !ids.length) return;
    let srcEdit = {};
    try { srcEdit = srcId === curId && loaded ? { V, pts, masks, layers } : JSON.parse(srcPhoto.edit || '{}'); } catch (_) {}
    const checked = new Set([...document.querySelectorAll('.lrc-sy-ck:checked')].map((x) => x.value));
    const sv = srcEdit.V || {};
    const groupKeys = {
      light: ['ex', 'co', 'hi', 'sh', 'wh', 'bl'],
      color: ['te', 'ti', 'vi', 'sa'],
      detail: ['dl', 'dc', 'sp', 'tx', 'cy', 'dh', 'vg', 'gr'],
      lens: ['dsx', 'vt', 'hz', 'zm', 'ca'],
      crop: ['cl', 'cr', 'ct', 'cb', 'an', 'fl'],
      hsl: Array.from({ length: 8 }, (_, i) => [`h${i}`, `s${i}`, `l${i}`]).flat(),
    };
    let count = 0;
    for (const id of ids) {
      if (id === srcId) continue;
      const tgt = PH.find((x) => x.id == id);
      let ed = {};
      try { ed = JSON.parse((tgt && tgt.edit) || '{}'); } catch (_) {}
      ed.V = ed.V || { ...D };
      for (const [grp, keys] of Object.entries(groupKeys)) {
        if (checked.has(grp)) for (const k of keys) if (sv[k] !== undefined) ed.V[k] = sv[k];
      }
      if (checked.has('cg') && sv.lrc) ed.V.lrc = JSON.parse(JSON.stringify(sv.lrc));
      if (checked.has('curve') && srcEdit.pts) ed.pts = JSON.parse(JSON.stringify(srcEdit.pts));
      if (checked.has('masks') && srcEdit.masks) ed.masks = JSON.parse(JSON.stringify(srcEdit.masks));
      await patch(id, { edit: JSON.stringify(ed) });
      count++;
    }
    syncDlg.close();
    st.textContent = `Synchronized selected modules across ${count} photo(s).`;
  };

  const tetDlg = document.getElementById('lrc-tether-dlg');
  async function refreshTetherModal() {
    const [ts, ms, ex] = await Promise.all([
      fetch('/api/lrc/tether/status').then((r) => r.json()).catch(() => ({})),
      fetch('/api/lrc/integrity/missing').then((r) => r.json()).catch(() => ({ missing: [] })),
      fetch('/api/lrc/external-editors').then((r) => r.json()).catch(() => ({ editors: [] })),
    ]);
    document.getElementById('lrc-tet-stat').textContent = `${ts.note || ''} Watch folder: ${ts.watchDir || ''} (${ts.pendingCount || 0} file(s) present)`;
    const wfl = document.getElementById('lrc-wf-list');
    wfl.innerHTML = (ts.watchFolders || []).length
      ? ts.watchFolders.map((f) => `<div><code>${f.folder}</code> <button type="button" data-delwf="${f.id}">Remove</button></div>`).join('')
      : 'No extra watch folders added.';
    wfl.querySelectorAll('[data-delwf]').forEach((b) => {
      b.onclick = async () => { await fetch('/api/lrc/watch-folders/' + b.dataset.delwf, { method: 'DELETE' }); refreshTetherModal(); };
    });

    const missing = ms.missing || [];
    document.getElementById('lrc-miss-stat').textContent = missing.length
      ? `${missing.length} photo(s) missing original file:`
      : `All ${ms.total || 0} original files verified intact.`;
    const ml = document.getElementById('lrc-miss-list');
    ml.innerHTML = missing.map((m) => `<div style="display:flex;gap:8px;align-items:center;margin-top:4px"><span>#${m.id} ${m.filename}</span><input type="file" data-relink="${m.id}" accept="image/*"></div>`).join('');
    ml.querySelectorAll('[data-relink]').forEach((inp) => {
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        const ext = (f.name.split('.').pop() || 'jpg').toLowerCase();
        await fetch(`/api/lrc/integrity/relink/${inp.dataset.relink}?ext=${encodeURIComponent(ext)}`, { method: 'POST', body: f });
        refreshTetherModal();
        refresh();
      };
    });

    const eds = (ex.editors || []).map((e) => `${e.name}: ${e.installed ? 'Ready' : 'Not installed'}`).join(' · ');
    document.getElementById('lrc-ext-stat').textContent = eds || 'No external editors detected.';
  }

  if (document.getElementById('lrc-tether-open')) {
    document.getElementById('lrc-tether-open').onclick = () => { refreshTetherModal(); tetDlg.showModal(); };
  }
  document.getElementById('lrc-tet-x').onclick = () => tetDlg.close();
  document.getElementById('lrc-tet-poll').onclick = async () => {
    const j = await (await fetch('/api/lrc/tether/poll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
    await refresh(); await loadLrcMeta(); await refreshTetherModal();
    st.textContent = `Tether poll scanned ${j.scanned || 0} file(s), imported ${(j.imported || []).length}.`;
  };
  document.getElementById('lrc-tet-drop-btn').onclick = () => document.getElementById('lrc-tet-drop').click();
  document.getElementById('lrc-tet-drop').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = await fetch(`/api/lrc/tether/upload?filename=${encodeURIComponent(f.name)}`, { method: 'POST', body: f });
    const j = await r.json();
    e.target.value = '';
    if (r.ok && j.id) {
      await refresh(); await loadLrcMeta(); await openPhoto(j.id); setMod('dev'); tetDlg.close();
      st.textContent = `Tether captured "${j.filename}" directly into Develop.`;
    }
  };
  document.getElementById('lrc-wf-add').onclick = async () => {
    const folder = document.getElementById('lrc-wf-path').value.trim(); if (!folder) return;
    const r = await fetch('/api/lrc/watch-folders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder }) });
    const j = await r.json();
    if (!r.ok) { st.textContent = j.error || 'Could not add folder'; return; }
    document.getElementById('lrc-wf-path').value = '';
    refreshTetherModal();
  };
  document.getElementById('lrc-wf-sync').onclick = async () => {
    const j = await (await fetch('/api/lrc/folders/sync', { method: 'POST' })).json();
    await refresh(); await loadLrcMeta(); await refreshTetherModal();
    st.textContent = `Folder sync scanned ${j.foldersScanned} directory(s), imported ${(j.imported || []).length} new photo(s).`;
  };
  document.getElementById('lrc-pub-go').onclick = async () => {
    const ids = typeof batchIds === 'function' ? batchIds() : [];
    const target = document.getElementById('lrc-pub-name').value.trim() || 'portfolio';
    const r = await fetch('/api/lrc/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, target }) });
    const j = await r.json();
    document.getElementById('lrc-pub-msg').textContent = r.ok ? `Published ${j.count} photo(s) to ${j.target}` : (j.error || 'Publish failed');
  };

  const cmpOv = document.getElementById('lrc-compare-ov');
  const cmpGrid = document.getElementById('lrc-cmp-grid');
  let CMP_MODE = null;
  let CMP_IDS = [];

  function openCompareSurvey(mode) {
    let ids = typeof batchIds === 'function' ? batchIds() : [];
    if (mode === 'two' && ids.length < 2 && PH.length >= 2) {
      const i0 = Math.max(0, PH.findIndex((p) => p.id === (selId || curId)));
      ids = [PH[i0].id, PH[(i0 + 1) % PH.length].id];
    } else if (mode === 'survey' && ids.length < 2) {
      ids = PH.slice(0, 9).map((p) => p.id);
    }
    if (!ids.length) { st.textContent = 'Import or select photos first to compare.'; return; }
    CMP_MODE = mode;
    CMP_IDS = mode === 'two' ? ids.slice(0, 2) : ids.slice(0, 12);
    cmpOv.hidden = false;
    document.getElementById('lrc-cmp-title').textContent = mode === 'two' ? '2-Up Compare (Select vs Candidate)' : `Survey View (${CMP_IDS.length} Photos)`;
    document.getElementById('lrc-cmp-swap').hidden = mode !== 'two';
    cmpGrid.className = 'lrc-cmp-grid ' + (mode === 'two' ? 'two' : 'survey');
    renderCompareCards();
  }

  function renderCompareCards() {
    cmpGrid.innerHTML = CMP_IDS.map((id, idx) => {
      const p = PH.find((x) => x.id === id) || { id, filename: '#' + id, rating: 0, flag: 'none' };
      const tag = CMP_MODE === 'two' ? (idx === 0 ? 'SELECT' : 'CANDIDATE') : `#${idx + 1}`;
      const ex = [p.focal ? `${Math.round(p.focal)}mm` : '', p.fnum ? `f/${p.fnum}` : '', p.iso ? `ISO ${p.iso}` : ''].filter(Boolean).join(' · ');
      return `
        <div class="lrc-cmp-card ${idx === 0 ? 'on' : ''}">
          <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted)"><b>${tag}: ${p.filename}</b><span>${ex ? ex + ' · ' : ''}${'★'.repeat(p.rating || 0)}</span></div>
          <img src="/thumb/${p.id}?v=cmp" alt="${p.filename}" onclick="openPhoto(${p.id});document.getElementById('lrc-cmp-close').click();setMod('dev')">
          <div class="lrc-cmp-foot">
            <button type="button" data-cmpr="${p.id}:5">5★</button>
            <button type="button" data-cmpf="${p.id}:picked">Pick</button>
            <button type="button" data-cmpf="${p.id}:rejected">Reject</button>
          </div>
        </div>
      `;
    }).join('');
    cmpGrid.querySelectorAll('[data-cmpr]').forEach((b) => {
      b.onclick = async () => { const [id, r] = b.dataset.cmpr.split(':'); await patch(Number(id), { rating: Number(r) }); renderCompareCards(); };
    });
    cmpGrid.querySelectorAll('[data-cmpf]').forEach((b) => {
      b.onclick = async () => { const [id, f] = b.dataset.cmpf.split(':'); await patch(Number(id), { flag: f }); renderCompareCards(); };
    });
  }

  if (document.getElementById('lrc-cmp-open')) document.getElementById('lrc-cmp-open').onclick = () => openCompareSurvey('two');
  if (document.getElementById('lrc-srv-open')) document.getElementById('lrc-srv-open').onclick = () => openCompareSurvey('survey');
  document.getElementById('lrc-cmp-swap').onclick = () => { if (CMP_IDS.length >= 2) { CMP_IDS = [CMP_IDS[1], CMP_IDS[0]]; renderCompareCards(); } };
  document.getElementById('lrc-cmp-close').onclick = () => { cmpOv.hidden = true; CMP_MODE = null; };

  // ========== 6. Topbar Dedicated Workspaces: Map (Detailed Cartography), Book, Slideshow (Ken Burns), Print, Web ==========
  const topNav = document.querySelector('#top nav');
  const wsEl = document.createElement('section');
  wsEl.id = 'lrc-workspace';
  wsEl.innerHTML = `<div class="lrc-ws-stage" id="lrc-ws-stage"></div><aside class="lrc-ws-panel" id="lrc-ws-panel"></aside>`;
  document.body.appendChild(wsEl);

  const DED_MODS = [
    ['map', 'Map'],
    ['book', 'Book'],
    ['slide', 'Slideshow'],
    ['print', 'Print'],
    ['web', 'Web'],
  ];
  if (topNav) {
    for (const [mKey, label] of DED_MODS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab';
      btn.id = 'lrc-tab-' + mKey;
      btn.textContent = label;
      btn.onclick = () => setMod(mKey);
      topNav.appendChild(btn);
    }
  }

  let SLIDE_TIMER = null;
  let SLIDE_IDX = 0;

  function stopSlideshowTimer() {
    if (SLIDE_TIMER) { clearInterval(SLIDE_TIMER); SLIDE_TIMER = null; }
  }

  function renderDedicatedWorkspace(m) {
    stopSlideshowTimer();
    const stage = document.getElementById('lrc-ws-stage');
    const panel = document.getElementById('lrc-ws-panel');
    if (!stage || !panel) return;
    const photos = PH.length ? PH : [];

    if (m === 'map') renderMapModule(stage, panel, photos);
    else if (m === 'book') renderBookModule(stage, panel, photos);
    else if (m === 'slide') renderSlideshowModule(stage, panel, photos);
    else if (m === 'print') renderPrintModule(stage, panel, photos);
    else if (m === 'web') renderWebModule(stage, panel, photos);
  }

  // --- Case A: Google Maps Demo Key Quota & Auth Failure Defense ---
  let GMP_QUOTA_HIT = false;
  let GMP_AUTH_ERR = '';
  let MAP_ENGINE = 'auto'; // 'auto' | 'vector'
  let MAP_TYPE_ID = 'roadmap';
  let MAP_ROUTE_ON = true;
  let MAP_DARK = true;
  let MAP_ACTIVE_INFO = null;

  function triggerGmpQuotaBanner(reason, isQuota = true) {
    if (isQuota) {
      GMP_QUOTA_HIT = true;
      const b = document.getElementById('gmp-quota-banner');
      if (b) b.hidden = false;
    } else {
      GMP_AUTH_ERR = reason || 'Google Maps API key rejected for this domain/project';
      window.__gmpFailedKey = window.__gmpLoadKey || '';
    }
    MAP_ENGINE = 'vector';
    const note = isQuota
      ? `Switched to Offline Vector Map (${reason || 'Google Maps demo key quota reached'}).`
      : `Offline Vector Map active (${GMP_AUTH_ERR}). Paste a browser-enabled Maps JS API key below to retry.`;
    if (typeof mod !== 'undefined' && mod === 'map') {
      const stage = document.getElementById('lrc-ws-stage');
      const panel = document.getElementById('lrc-ws-panel');
      if (stage && panel) renderMapModule(stage, panel, PH.length ? PH : [], { notice: note });
    } else {
      const msgEl = document.getElementById('lrc-map-msg');
      if (msgEl) msgEl.textContent = note;
    }
  }

  window.gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'Google Maps API key auth rejected (gm_authFailure)', isQuota: false } }));
  };
  if (!window.__gmpConsoleTapped) {
    window.__gmpConsoleTapped = true;
    const origErr = console.error.bind(console);
    console.error = (...args) => {
      try {
        const msg = args.map((a) => String(a && a.message ? a.message : a)).join(' ');
        if (/OverQuotaMapError|QuotaExceededError|RESOURCE_EXHAUSTED/i.test(msg)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'Quota limit reached', isQuota: true } }));
        } else if (/InvalidKeyMapError|RefererNotAllowedMapError|ApiNotActivatedMapError|BillingNotEnabledMapError|ApiProjectMapError/i.test(msg)) {
          const code = (msg.match(/(InvalidKeyMapError|RefererNotAllowedMapError|ApiNotActivatedMapError|BillingNotEnabledMapError|ApiProjectMapError)/i) || [])[1] || 'API key error';
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: code, isQuota: false } }));
        }
      } catch (_) {}
      return origErr(...args);
    };
  }
  window.addEventListener('gmp-quota-exceeded', (ev) => {
    const det = (ev && ev.detail) || {};
    triggerGmpQuotaBanner(det.reason, det.isQuota !== false);
  });
  const qClose = document.getElementById('gmp-quota-close');
  if (qClose) qClose.onclick = () => { const b = document.getElementById('gmp-quota-banner'); if (b) b.hidden = true; };

  function loadGoogleMapsSdk(apiKey) {
    if (!apiKey) return Promise.reject(new Error('Missing API key'));
    if (window.google && window.google.maps && typeof window.google.maps.importLibrary === 'function' && window.__gmpLoadKey === apiKey) {
      return Promise.resolve(window.google.maps);
    }
    if (window.__gmpLoadPromise && window.__gmpLoadKey === apiKey) return window.__gmpLoadPromise;
    window.__gmpLoadKey = apiKey;
    window.__gmpLoadPromise = new Promise((resolve, reject) => {
      const prev = document.getElementById('gmp-js-sdk');
      if (prev) prev.remove();
      // Dynamic Library Import loader
      ((g) => {
        let h, a;
        const p = 'The Google Maps JavaScript API';
        const c = 'google';
        const l = 'importLibrary';
        const q = '__ib__';
        const m = document;
        const b = window;
        b[c] = b[c] || {};
        const d = b[c].maps || (b[c].maps = {});
        const r = new Set();
        const e = new URLSearchParams();
        const u = () =>
          h ||
          (h = new Promise(async (f, n) => {
            a = m.createElement('script');
            a.id = 'gmp-js-sdk';
            e.set('libraries', [...r] + '');
            for (const k in g) e.set(k.replace(/[A-Z]/g, (t) => '_' + t[0].toLowerCase()), g[k]);
            e.set('callback', c + '.maps.' + q);
            a.src = `https://maps.googleapis.com/maps/api/js?` + e;
            d[q] = f;
            a.onerror = () => {
              h = n(Error(p + ' could not load.'));
            };
            a.nonce = m.querySelector('script[nonce]')?.nonce || '';
            m.head.append(a);
          }));
        d[l]
          ? resolve(d)
          : (d[l] = (f, ...n) => r.add(f) && u().then(() => d[l](f, ...n)));
      })({ key: apiKey, v: 'weekly' });
      const timer = setTimeout(() => reject(new Error('Timed out loading Google Maps SDK')), 12000);
      Promise.all([
        window.google.maps.importLibrary('core').catch(() => ({})),
        window.google.maps.importLibrary('maps'),
        window.google.maps.importLibrary('marker').catch(() => ({})),
        window.google.maps.importLibrary('places').catch(() => ({})),
      ])
        .then(() => { clearTimeout(timer); resolve(window.google.maps); })
        .catch((err) => {
          clearTimeout(timer);
          window.__gmpLoadPromise = null;
          window.__gmpLoadKey = '';
          reject(err);
        });
    });
    return window.__gmpLoadPromise;
  }

  // --- MAP MODULE (Google Maps Platform w/ AdvancedMarkerElement + PlaceAutocompleteElement + Route Polyline, + Offline Vector Fallback) ---
  let MAP_ZOOM = 1, MAP_PX = 0, MAP_PY = 0;
  async function renderMapModule(stage, panel, photos, opts = {}) {
    const tagged = photos.filter((p) => LRC_META[p.id] && LRC_META[p.id].gps_lat != null && LRC_META[p.id].gps_lon != null);
    const orderedTagged = [...tagged].sort((a, b) => String(a.taken || a.id).localeCompare(String(b.taken || b.id)));
    const CITIES = [
      ['San Francisco', 37.7749, -122.4194],
      ['New York', 40.7128, -74.006],
      ['London', 51.5074, -0.1278],
      ['Paris', 48.8566, 2.3522],
      ['Reykjavik', 64.1466, -21.9426],
      ['Tokyo', 35.6762, 139.6503],
      ['Sydney', -33.8688, 151.2093],
    ];

    let savedKey = '';
    try { savedKey = localStorage.getItem('sg.gmpKey') || ''; } catch (_) {}
    let gmpCfg = { hasKey: false, apiKey: '', mapId: 'DEMO_MAP_ID', attributionId: 'gmp_mcp_codeassist_v1_aistudio' };
    try {
      const cfgResp = await fetch('/api/lrc/maps/config', {
        headers: savedKey ? { 'X-Maps-Api-Key': savedKey } : {},
      });
      if (cfgResp.ok) gmpCfg = await cfgResp.json();
    } catch (_) {}

    const canUseGoogle = Boolean(gmpCfg.hasKey && gmpCfg.apiKey && !GMP_QUOTA_HIT && !GMP_AUTH_ERR);
    const useGoogle = canUseGoogle && MAP_ENGINE !== 'vector';

    stage.innerHTML = useGoogle
      ? `<div class="lrc-map-wrap"><div id="gmp-map-host" aria-label="Google Maps Interactive Photo Map"></div><div class="lrc-map-hud" id="lrc-map-hud">Google Maps · Click anywhere to geotag active photo · Click a pin for photo details</div></div>`
      : `<div class="lrc-map-wrap"><canvas id="lrc-map-canvas" width="1120" height="600" aria-label="Offline Vector GPS Map"></canvas><div class="lrc-map-hud" id="lrc-map-hud">Offline Vector Map · Click map to geotag active photo · Drag to pan · Scroll to zoom</div></div>`;

    panel.innerHTML = `
      <b class="hd">GPS Cartography (${tagged.length} geotagged)</b>
      <div class="lrc-btn-row" role="group" aria-label="Map Engine Switcher">
        <button type="button" id="lrc-map-use-g" class="${useGoogle ? 'on' : ''}" ${!canUseGoogle ? 'title="Click to retry Google Maps or enter API key below"' : ''}>Google Maps</button>
        <button type="button" id="lrc-map-use-v" class="${!useGoogle ? 'on' : ''}">Offline Vector</button>
        <button type="button" id="lrc-map-fit" title="Zoom to fit all geotagged photo pins">Fit Pins</button>
      </div>
      ${useGoogle ? `
      <div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center">
        <label style="margin:0">Map style <select id="lrc-map-type"><option value="roadmap">Roadmap</option><option value="satellite">Satellite</option><option value="hybrid">Hybrid</option><option value="terrain">Terrain</option></select></label>
        <label class="inline" style="margin-top:14px"><input type="checkbox" id="lrc-map-dark" ${MAP_DARK ? 'checked' : ''}> Dark</label>
      </div>
      <div id="gmp-place-host" class="gmp-place-host"></div>
      ` : `
      <div class="lrc-btn-row"><button type="button" id="lrc-map-zi">+ Zoom</button><button type="button" id="lrc-map-zo">- Zoom</button><button type="button" id="lrc-map-rst">Reset</button></div>
      `}
      <div style="display:flex;gap:6px;margin-top:2px">
        <input type="text" class="in" id="lrc-map-search-q" placeholder="Search place or address..." aria-label="Search place or address">
        <button type="button" id="lrc-map-search-btn" style="flex:0 0 auto">Find</button>
      </div>
      <label class="inline"><input type="checkbox" id="lrc-map-route" ${MAP_ROUTE_ON ? 'checked' : ''}> Draw chronological trip path</label>
      <label>Assign to photo <select id="lrc-map-photo">${photos.map((p) => `<option value="${p.id}">${p.filename.replace(/</g, '&lt;')}</option>`).join('') || '<option value="">No photos in library</option>'}</select></label>
      <label>Place name<input type="text" class="in" id="lrc-map-place" placeholder="e.g. Paris, France"></label>
      <div class="lrc-btn-row">
        <button type="button" id="lrc-map-clr" ${!tagged.length ? 'disabled' : ''}>Clear Photo GPS</button>
      </div>
      <p class="muted" id="lrc-map-msg" style="font-size:11.5px;margin:2px 0"></p>
      <b class="hd">Quick City Tag Presets</b>
      <div class="lrc-btn-row">${CITIES.map(([nm, la, lo]) => `<button type="button" data-city="${nm}:${la}:${lo}">${nm}</button>`).join('')}</div>
      <details id="lrc-gmp-key-det" style="margin-top:4px" ${GMP_AUTH_ERR || !gmpCfg.hasKey ? 'open' : ''}><summary style="font-size:11.5px">Google Maps Key (Optional Desktop Override)</summary>
        <div style="display:flex;gap:5px;margin-top:6px">
          <input type="password" class="in" id="lrc-gmp-key" value="${savedKey.replace(/"/g, '&quot;')}" placeholder="Paste Browser Google Maps API key (AIza...)">
          <button type="button" id="lrc-gmp-save" style="flex:0 0 auto">Apply</button>
        </div>
        <p class="muted" style="font-size:10.5px;margin:4px 0 0">Stored locally in this browser. Or set <code>GOOGLE_MAPS_API_KEY</code> before launching.</p>
      </details>
      <b class="hd">Geotagged Shots</b>
      <div id="lrc-map-pins" style="font-size:12px;display:flex;flex-direction:column;gap:4px"></div>
    `;

    const selEl = document.getElementById('lrc-map-photo');
    if (selEl && curId && photos.some((p) => p.id == curId)) selEl.value = String(curId);
    const msgEl = document.getElementById('lrc-map-msg');
    const setMsg = (txt) => { if (msgEl) msgEl.textContent = txt; };
    if (opts && opts.notice) setMsg(opts.notice);

    const gBtn = document.getElementById('lrc-map-use-g');
    const vBtn = document.getElementById('lrc-map-use-v');
    if (gBtn) gBtn.onclick = () => {
      const det = document.getElementById('lrc-gmp-key-det');
      if (!gmpCfg.hasKey || !gmpCfg.apiKey) {
        if (det) det.open = true;
        setMsg('Paste a browser Google Maps API key (AIza...) below and click Apply.');
        document.getElementById('lrc-gmp-key')?.focus();
        return;
      }
      if (GMP_AUTH_ERR && window.__gmpFailedKey === gmpCfg.apiKey) {
        if (det) det.open = true;
        setMsg(`Current Maps key was rejected (${GMP_AUTH_ERR}). Paste a valid AIza... Maps JS API key below and click Apply, or use Offline Vector Map.`);
        document.getElementById('lrc-gmp-key')?.focus();
        return;
      }
      GMP_QUOTA_HIT = false;
      GMP_AUTH_ERR = '';
      MAP_ENGINE = 'auto';
      gBtn.disabled = true;
      gBtn.textContent = 'Loading…';
      renderMapModule(stage, panel, photos);
    };
    if (vBtn) vBtn.onclick = () => { MAP_ENGINE = 'vector'; renderMapModule(stage, panel, photos); };

    const saveKeyBtn = document.getElementById('lrc-gmp-save');
    if (saveKeyBtn) {
      saveKeyBtn.onclick = () => {
        const val = (document.getElementById('lrc-gmp-key')?.value || '').trim();
        try { if (val) localStorage.setItem('sg.gmpKey', val); else localStorage.removeItem('sg.gmpKey'); } catch (_) {}
        GMP_QUOTA_HIT = false;
        GMP_AUTH_ERR = '';
        window.__gmpFailedKey = '';
        window.__gmpLoadPromise = null;
        window.__gmpLoadKey = '';
        MAP_ENGINE = val || gmpCfg.hasKey ? 'auto' : 'vector';
        renderMapModule(stage, panel, photos);
      };
    }

    const clrBtn = document.getElementById('lrc-map-clr');
    if (clrBtn) {
      clrBtn.onclick = async () => {
        const selPhotoId = Number(selEl?.value || 0);
        if (!selPhotoId) return;
        await fetch('/api/lrc/meta/' + selPhotoId, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gps_lat: null, gps_lon: null, gps_place: '' }),
        });
        await loadLrcMeta();
        renderMapModule(stage, panel, photos);
      };
    }

    const applyCityOrCoords = async (lat, lon, labelHint) => {
      const selPhotoId = Number(selEl?.value || 0);
      if (!selPhotoId) { setMsg('Import and select a photo first to assign coordinates.'); return; }
      let place = (document.getElementById('lrc-map-place')?.value || '').trim() || labelHint || '';
      if (!place && canUseGoogle) {
        try {
          const r = await fetch(`/api/lrc/maps/geocode?lat=${lat}&lon=${lon}`, {
            headers: savedKey ? { 'X-Maps-Api-Key': savedKey } : {},
          });
          if (r.status === 429) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'Geocoding quota exceeded' } }));
          } else if (r.ok) {
            const g = await r.json();
            if (g.ok) place = [g.city, g.country].filter(Boolean).join(', ') || g.formattedAddress || '';
          }
        } catch (_) {}
      }
      await fetch('/api/lrc/meta/' + selPhotoId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gps_lat: +Number(lat).toFixed(5), gps_lon: +Number(lon).toFixed(5), gps_place: place }),
      });
      await loadLrcMeta();
      renderMapModule(stage, panel, photos);
    };

    panel.querySelectorAll('[data-city]').forEach((b) => {
      b.onclick = async () => {
        const [nm, la, lo] = b.dataset.city.split(':');
        await applyCityOrCoords(Number(la), Number(lo), nm);
      };
    });

    const routeCb = document.getElementById('lrc-map-route');
    if (routeCb) routeCb.onchange = () => { MAP_ROUTE_ON = routeCb.checked; renderMapModule(stage, panel, photos); };

    // Populate Geotagged Shots interactive list
    const pinsBox = document.getElementById('lrc-map-pins');
    let focusPinFn = null;
    if (pinsBox) {
      pinsBox.innerHTML = orderedTagged.length
        ? orderedTagged.map((p) => {
            const m = LRC_META[p.id];
            return `<div class="lrc-map-pin-row" data-pid="${p.id}">
              <img src="/thumb/${p.id}" alt="" style="width:32px;height:24px;object-fit:cover;border-radius:4px">
              <div style="min-width:0;flex:1"><b>${p.filename.replace(/</g, '&lt;')}</b><div class="muted" style="font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${(m.gps_place || `${Number(m.gps_lat).toFixed(2)}, ${Number(m.gps_lon).toFixed(2)}`).replace(/</g, '&lt;')}</div></div>
              <button type="button" data-open-dev="${p.id}" title="Edit in Develop" style="padding:2px 6px;font-size:10.5px">Edit</button>
            </div>`;
          }).join('')
        : '<span class="muted">No geotagged photos yet. Click the map or pick a city preset above.</span>';
      pinsBox.querySelectorAll('[data-open-dev]').forEach((btn) => {
        btn.onclick = async (ev) => {
          ev.stopPropagation();
          const pid = Number(btn.dataset.openDev);
          if (typeof openPhoto === 'function') await openPhoto(pid);
          setMod('dev');
        };
      });
      pinsBox.querySelectorAll('.lrc-map-pin-row').forEach((row) => {
        row.onclick = () => {
          const pid = Number(row.dataset.pid);
          if (selEl) selEl.value = String(pid);
          if (focusPinFn) focusPinFn(pid);
        };
      });
    }

    // --- GOOGLE MAPS ENGINE ---
    if (useGoogle) {
      try {
        await loadGoogleMapsSdk(gmpCfg.apiKey);
        const mapsLib = await google.maps.importLibrary('maps');
        const coreLib = await google.maps.importLibrary('core').catch(() => ({}));
        const markerLib = await google.maps.importLibrary('marker').catch(() => ({}));
        const placesLib = await google.maps.importLibrary('places').catch(() => ({}));
        const GMap = mapsLib.Map;
        const ColorScheme = mapsLib.ColorScheme || coreLib.ColorScheme || (window.google && window.google.maps && window.google.maps.ColorScheme) || { DARK: 'DARK', LIGHT: 'LIGHT' };
        const AdvancedMarkerElement = markerLib && markerLib.AdvancedMarkerElement;
        const { PlaceAutocompleteElement, Place } = placesLib || {};

        const host = document.getElementById('gmp-map-host');
        const hud = document.getElementById('lrc-map-hud');
        if (!host) return;

        const firstPin = orderedTagged[0] ? LRC_META[orderedTagged[0].id] : null;
        const initCenter = firstPin ? { lat: Number(firstPin.gps_lat), lng: Number(firstPin.gps_lon) } : { lat: 37.7749, lng: -122.4194 };

        const gmap = new GMap(host, {
          center: initCenter,
          zoom: orderedTagged.length ? 5 : 3,
          mapId: gmpCfg.mapId || 'DEMO_MAP_ID',
          mapTypeId: MAP_TYPE_ID,
          colorScheme: MAP_DARK ? (ColorScheme.DARK || 'DARK') : (ColorScheme.LIGHT || 'LIGHT'),
          internalUsageAttributionIds: [gmpCfg.attributionId || 'gmp_mcp_codeassist_v1_aistudio'],
          gestureHandling: 'greedy',
          streetViewControl: true,
          fullscreenControl: true,
        });

        const typeSel = document.getElementById('lrc-map-type');
        if (typeSel) {
          typeSel.value = MAP_TYPE_ID;
          typeSel.onchange = () => { MAP_TYPE_ID = typeSel.value; gmap.setMapTypeId(MAP_TYPE_ID); };
        }
        const darkCb = document.getElementById('lrc-map-dark');
        if (darkCb) {
          darkCb.onchange = () => { MAP_DARK = darkCb.checked; renderMapModule(stage, panel, photos); };
        }

        // Single shared InfoWindow for clean DOM reuse
        if (!MAP_ACTIVE_INFO && google.maps.InfoWindow) MAP_ACTIVE_INFO = new google.maps.InfoWindow();
        const markersById = new Map();
        const pathCoords = [];

        const buildPinNode = (p, m, idx) => {
          const wrap = document.createElement('div');
          wrap.className = 'gmp-photo-pin';
          wrap.innerHTML = `<img src="/thumb/${p.id}" alt=""><span>#${idx + 1}</span>`;
          return wrap;
        };

        orderedTagged.forEach((p, idx) => {
          if (!AdvancedMarkerElement) return;
          const m = LRC_META[p.id];
          const pos = { lat: Number(m.gps_lat), lng: Number(m.gps_lon) };
          pathCoords.push(pos);
          const marker = new AdvancedMarkerElement({
            map: gmap,
            position: pos,
            title: `${p.filename} — ${m.gps_place || ''}`,
            content: buildPinNode(p, m, idx),
            gmpClickable: true,
          });
          const openMarkerInfo = () => {
            if (!MAP_ACTIVE_INFO) return;
            const box = document.createElement('div');
            box.style.cssText = 'color:#0f172a;font:12px/1.4 system-ui,sans-serif;max-width:210px';
            box.innerHTML = `<img src="/thumb/${p.id}" style="width:100%;height:110px;object-fit:cover;border-radius:6px;display:block;margin-bottom:6px">
              <b>${p.filename.replace(/</g, '&lt;')}</b>
              <div style="color:#475569;font-size:11px;margin:2px 0">${(m.gps_place || '').replace(/</g, '&lt;')} (${Number(m.gps_lat).toFixed(3)}, ${Number(m.gps_lon).toFixed(3)})</div>`;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = 'Open in Develop';
            btn.style.cssText = 'margin-top:4px;padding:4px 8px;border-radius:6px;border:1px solid #0284c7;background:#0ea5e9;color:#fff;font-weight:600;cursor:pointer;width:100%';
            btn.onclick = async () => {
              if (typeof openPhoto === 'function') await openPhoto(p.id);
              setMod('dev');
            };
            box.appendChild(btn);
            MAP_ACTIVE_INFO.setContent(box);
            MAP_ACTIVE_INFO.open({ anchor: marker, map: gmap });
          };
          marker.addListener('click', openMarkerInfo);
          markersById.set(p.id, { marker, pos, openMarkerInfo });
        });

        // Chronological trip path Polyline
        if (MAP_ROUTE_ON && pathCoords.length >= 2 && google.maps.Polyline) {
          new google.maps.Polyline({
            path: pathCoords,
            geodesic: true,
            strokeColor: '#00e5ff',
            strokeOpacity: 0.78,
            strokeWeight: 3,
            map: gmap,
          });
        }

        const fitAllGoogle = () => {
          if (!pathCoords.length) { gmap.setCenter({ lat: 20, lng: 0 }); gmap.setZoom(2); return; }
          if (pathCoords.length === 1) { gmap.panTo(pathCoords[0]); gmap.setZoom(11); return; }
          const bounds = new google.maps.LatLngBounds();
          pathCoords.forEach((pt) => bounds.extend(pt));
          gmap.fitBounds(bounds, 60);
        };
        if (orderedTagged.length >= 2) fitAllGoogle();
        document.getElementById('lrc-map-fit').onclick = fitAllGoogle;

        focusPinFn = (pid) => {
          const hit = markersById.get(pid);
          if (!hit) return;
          gmap.panTo(hit.pos);
          if (gmap.getZoom() < 11) gmap.setZoom(12);
          hit.openMarkerInfo();
        };

        // Mount modern PlaceAutocompleteElement
        const paHost = document.getElementById('gmp-place-host');
        if (paHost && PlaceAutocompleteElement) {
          try {
            const pac = new PlaceAutocompleteElement({ includedPrimaryTypes: [] });
            pac.id = 'gmp-autocomplete-el';
            paHost.appendChild(pac);
            const onSelectPlace = async (ev) => {
              try {
                const placePrediction = ev.placePrediction || (ev.detail && ev.detail.placePrediction);
                let place = ev.place;
                if (!place && placePrediction && typeof placePrediction.toPlace === 'function') {
                  place = placePrediction.toPlace();
                }
                if (!place) return;
                await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
                if (place.location) {
                  const lat = place.location.lat();
                  const lon = place.location.lng();
                  gmap.panTo({ lat, lng: lon });
                  gmap.setZoom(12);
                  const plInput = document.getElementById('lrc-map-place');
                  const label = place.displayName || place.formattedAddress || '';
                  if (plInput) plInput.value = label;
                  setMsg(`Centered on ${label}. Click anywhere on map to drop pin for selected photo.`);
                }
              } catch (err) {
                if (/QUOTA|RESOURCE_EXHAUSTED/i.test(String(err))) {
                  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'Places quota exceeded' } }));
                }
              }
            };
            pac.addEventListener('gmp-select', onSelectPlace);
            pac.addEventListener('gmp-placeselect', onSelectPlace);
          } catch (_) {}
        }

        // Text search using Places Search (via server proxy or Place.searchByText)
        const sBtn = document.getElementById('lrc-map-search-btn');
        const sIn = document.getElementById('lrc-map-search-q');
        const runSearch = async () => {
          const q = (sIn?.value || '').trim();
          if (!q) return;
          setMsg(`Searching "${q}"...`);
          try {
            if (Place && typeof Place.searchByText === 'function') {
              const { places } = await Place.searchByText({
                textQuery: q,
                fields: ['displayName', 'formattedAddress', 'location'],
                maxResultCount: 1,
              });
              const pl = places && places[0];
              if (pl && pl.location) {
                gmap.panTo(pl.location);
                gmap.setZoom(12);
                const label = pl.displayName || pl.formattedAddress || q;
                const plInput = document.getElementById('lrc-map-place');
                if (plInput) plInput.value = label;
                setMsg(`Found "${label}". Click map to geotag selected photo.`);
                return;
              }
            }
            const pr = await fetch(`/api/lrc/maps/search?q=${encodeURIComponent(q)}`, {
              headers: savedKey ? { 'X-Maps-Api-Key': savedKey } : {},
            });
            const pj = await pr.json().catch(() => ({}));
            if (pr.status === 429 || pj.quotaExceeded) {
              window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'Places search quota exceeded' } }));
              return;
            }
            const first = (pj.places || [])[0];
            if (first) {
              gmap.panTo({ lat: first.lat, lng: first.lon });
              gmap.setZoom(12);
              const plInput = document.getElementById('lrc-map-place');
              if (plInput) plInput.value = first.name || first.address || q;
              setMsg(`Found "${first.name}". Click map to geotag selected photo.`);
            } else {
              setMsg(`No match for "${q}".`);
            }
          } catch (err) {
            if (/QUOTA|RESOURCE_EXHAUSTED/i.test(String(err))) {
              window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'Places search quota exceeded' } }));
            } else {
              setMsg(`Search failed: ${err && err.message || err}`);
            }
          }
        };
        if (sBtn) sBtn.onclick = runSearch;
        if (sIn) sIn.onkeydown = (ev) => { if (ev.key === 'Enter') runSearch(); };

        // Hover HUD + Click-to-Geotag + Reverse Geocode
        gmap.addListener('mousemove', (ev) => {
          if (hud && ev.latLng) {
            hud.textContent = `Google Maps · ${ev.latLng.lat().toFixed(4)}°, ${ev.latLng.lng().toFixed(4)}° · Click to geotag active photo`;
          }
        });
        gmap.addListener('click', async (ev) => {
          if (!ev.latLng) return;
          await applyCityOrCoords(ev.latLng.lat(), ev.latLng.lng(), '');
        });
        return;
      } catch (err) {
        const emsg = String((err && err.message) || err || 'unavailable');
        const isQuota = /QUOTA|RESOURCE_EXHAUSTED/i.test(emsg);
        if (isQuota) {
          triggerGmpQuotaBanner(emsg, true);
          return;
        }
        MAP_ENGINE = 'vector';
        return renderMapModule(stage, panel, photos, {
          notice: `Google Maps unavailable (${emsg}); using Offline Vector Map.`,
        });
      }
    }

    // --- OFFLINE VECTOR WORLD MAP FALLBACK ---
    const mc = document.getElementById('lrc-map-canvas');
    const hud = document.getElementById('lrc-map-hud');
    if (!mc) return;
    const ctx = mc.getContext('2d');

    const proj = (lon, lat, w, h) => {
      const x = ((lon + 180) / 360) * w;
      const y = ((90 - lat) / 180) * h;
      return [(x - w / 2) * MAP_ZOOM + w / 2 + MAP_PX, (y - h / 2) * MAP_ZOOM + h / 2 + MAP_PY];
    };
    const invProj = (sx, sy, w, h) => {
      const x = (sx - w / 2 - MAP_PX) / MAP_ZOOM + w / 2;
      const y = (sy - h / 2 - MAP_PY) / MAP_ZOOM + h / 2;
      return [(x / w) * 360 - 180, 90 - (y / h) * 180];
    };

    const LANDMASSES = [
      [[-168,66],[-162,71],[-140,70],[-126,71],[-106,74],[-84,71],[-64,63],[-56,52],[-66,44],[-75,35],[-80,26],[-82,30],[-90,29],[-97,26],[-96,19],[-88,21],[-84,11],[-78,8],[-83,9],[-92,14],[-105,20],[-112,24],[-117,32],[-122,38],[-124,48],[-135,57],[-152,60],[-165,61]],
      [[-58,78],[-42,83],[-18,81],[-22,70],[-44,60],[-52,66]],
      [[-24,65],[-18,66],[-14,65],[-19,63]],
      [[-78,9],[-72,12],[-62,10],[-50,1],[-35,-6],[-38,-14],[-41,-22],[-49,-28],[-54,-34],[-63,-41],[-67,-54],[-74,-53],[-75,-42],[-71,-30],[-70,-18],[-77,-12],[-81,-5],[-79,2]],
      [[-10,54],[-6,58],[-2,58],[2,52],[-5,50],[-7,52]],
      [[-9,37],[-9,43],[-2,43],[-4,48],[3,51],[8,54],[8,58],[5,61],[14,68],[28,71],[44,68],[60,70],[80,73],[105,77],[135,71],[175,66],[162,55],[142,54],[136,44],[129,35],[122,39],[121,31],[114,22],[109,19],[109,11],[103,2],[99,14],[94,18],[88,22],[80,10],[72,20],[66,24],[56,26],[49,29],[44,12],[34,29],[36,36],[26,41],[22,37],[16,40],[12,44],[8,44],[3,42],[-5,36]],
      [[130,32],[135,34],[141,38],[145,44],[141,45],[138,38],[132,35]],
      [[-17,15],[-15,26],[-6,36],[10,37],[12,33],[24,32],[32,31],[43,12],[51,12],[45,2],[40,-10],[35,-24],[28,-33],[18,-35],[15,-24],[12,-12],[9,4],[2,6],[-8,5],[-15,11]],
      [[44,-18],[49,-12],[50,-16],[47,-25],[44,-24]],
      [[114,-22],[122,-17],[131,-12],[136,-12],[142,-11],[149,-20],[153,-28],[150,-37],[142,-38],[136,-35],[128,-32],[115,-34]],
      [[132,-2],[141,-4],[150,-10],[144,-9],[136,-5]],
      [[172,-35],[178,-38],[172,-44],[167,-46],[170,-41]],
    ];

    function paintMap() {
      const w = mc.width, h = mc.height;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#040b18');
      skyGrad.addColorStop(0.5, '#07172d');
      skyGrad.addColorStop(1, '#040b18');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.font = '10px monospace';
      for (let lon = -150; lon <= 150; lon += 30) {
        const [x] = proj(lon, 0, w, h);
        ctx.strokeStyle = lon === 0 ? 'rgba(103, 199, 255, 0.24)' : 'rgba(103, 199, 255, 0.10)';
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.fillText(`${lon}°`, x + 3, 12);
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        const [, y] = proj(0, lat, w, h);
        ctx.strokeStyle = lat === 0 ? 'rgba(103, 199, 255, 0.24)' : 'rgba(103, 199, 255, 0.10)';
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.fillText(`${lat === 0 ? 'EQ' : lat + '°'}`, 6, y - 4);
      }

      ctx.fillStyle = 'rgba(30, 62, 102, 0.78)';
      ctx.strokeStyle = 'rgba(103, 199, 255, 0.42)';
      ctx.lineWidth = 1.1;
      for (const poly of LANDMASSES) {
        ctx.beginPath();
        poly.forEach(([lo, la], i) => {
          const [px, py] = proj(lo, la, w, h);
          ctx[i ? 'lineTo' : 'moveTo'](px, py);
        });
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }

      // Chronological trip path on Vector map
      if (MAP_ROUTE_ON && orderedTagged.length >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        orderedTagged.forEach((p, idx) => {
          const m = LRC_META[p.id];
          const [px, py] = proj(Number(m.gps_lon), Number(m.gps_lat), w, h);
          ctx[idx ? 'lineTo' : 'moveTo'](px, py);
        });
        ctx.stroke();
        ctx.restore();
      }

      const placed = [];
      for (const p of orderedTagged) {
        const m = LRC_META[p.id];
        const [px, py] = proj(Number(m.gps_lon), Number(m.gps_lat), w, h);
        const cluster = placed.find((c) => Math.hypot(c.x - px, c.y - py) < 18);
        if (cluster) { cluster.count++; continue; }
        placed.push({ x: px, y: py, label: m.gps_place || p.filename, count: 1 });
      }
      for (const pin of placed) {
        ctx.beginPath(); ctx.arc(pin.x, pin.y, pin.count > 1 ? 11 : 7, 0, Math.PI * 2);
        ctx.fillStyle = pin.count > 1 ? '#38bdf8' : '#00e5ff'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#04121f'; ctx.stroke();
        ctx.fillStyle = '#04121f';
        if (pin.count > 1) {
          ctx.font = '700 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(pin.count), pin.x, pin.y + 4);
          ctx.textAlign = 'left';
        }
        ctx.fillStyle = '#f8fafc'; ctx.font = '600 11px sans-serif';
        ctx.fillText(pin.count > 1 ? `${pin.label} (+${pin.count - 1})` : pin.label, pin.x + 12, pin.y + 4);
      }
    }

    const fitVector = () => {
      if (!orderedTagged.length) { MAP_ZOOM = 1; MAP_PX = 0; MAP_PY = 0; paintMap(); return; }
      const w = mc.width, h = mc.height;
      const xs = orderedTagged.map((p) => ((Number(LRC_META[p.id].gps_lon) + 180) / 360) * w);
      const ys = orderedTagged.map((p) => ((90 - Number(LRC_META[p.id].gps_lat)) / 180) * h);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const spanX = Math.max(40, maxX - minX + 80), spanY = Math.max(40, maxY - minY + 80);
      MAP_ZOOM = Math.max(1, Math.min(6, Math.min(w / spanX, h / spanY) * 0.78));
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      MAP_PX = (w / 2 - cx) * MAP_ZOOM;
      MAP_PY = (h / 2 - cy) * MAP_ZOOM;
      paintMap();
    };
    document.getElementById('lrc-map-fit').onclick = fitVector;
    focusPinFn = (pid) => {
      const m = LRC_META[pid];
      if (!m || m.gps_lat == null) return;
      const w = mc.width, h = mc.height;
      const x = ((Number(m.gps_lon) + 180) / 360) * w;
      const y = ((90 - Number(m.gps_lat)) / 180) * h;
      MAP_ZOOM = Math.max(MAP_ZOOM, 3);
      MAP_PX = (w / 2 - x) * MAP_ZOOM;
      MAP_PY = (h / 2 - y) * MAP_ZOOM;
      paintMap();
    };

    const sBtn = document.getElementById('lrc-map-search-btn');
    const sIn = document.getElementById('lrc-map-search-q');
    const runVectorSearch = async () => {
      const q = (sIn?.value || '').trim();
      if (!q) return;
      const localMatch = CITIES.find(([nm]) => nm.toLowerCase().includes(q.toLowerCase()));
      if (localMatch) {
        MAP_ZOOM = 3.5;
        const x = ((localMatch[2] + 180) / 360) * mc.width;
        const y = ((90 - localMatch[1]) / 180) * mc.height;
        MAP_PX = (mc.width / 2 - x) * MAP_ZOOM;
        MAP_PY = (mc.height / 2 - y) * MAP_ZOOM;
        const plInput = document.getElementById('lrc-map-place');
        if (plInput) plInput.value = localMatch[0];
        paintMap();
        setMsg(`Centered on preset city ${localMatch[0]}.`);
        return;
      }
      if (canUseGoogle) {
        try {
          const pr = await fetch(`/api/lrc/maps/search?q=${encodeURIComponent(q)}`, { headers: savedKey ? { 'X-Maps-Api-Key': savedKey } : {} });
          const pj = await pr.json().catch(() => ({}));
          if (pr.status === 429 || pj.quotaExceeded) { window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'Search quota exceeded' } })); return; }
          const first = (pj.places || [])[0];
          if (first) {
            MAP_ZOOM = 4;
            const x = ((first.lon + 180) / 360) * mc.width;
            const y = ((90 - first.lat) / 180) * mc.height;
            MAP_PX = (mc.width / 2 - x) * MAP_ZOOM;
            MAP_PY = (mc.height / 2 - y) * MAP_ZOOM;
            const plInput = document.getElementById('lrc-map-place');
            if (plInput) plInput.value = first.name || first.address || q;
            paintMap();
            setMsg(`Found "${first.name}". Click map to geotag selected photo.`);
            return;
          }
        } catch (_) {}
      }
      setMsg(`Offline Vector Map: pick one of the preset cities or click directly on the map.`);
    };
    if (sBtn) sBtn.onclick = runVectorSearch;
    if (sIn) sIn.onkeydown = (ev) => { if (ev.key === 'Enter') runVectorSearch(); };

    let md = null, moved = false;
    mc.onpointerdown = (e) => { md = { x: e.clientX, y: e.clientY, px: MAP_PX, py: MAP_PY }; moved = false; mc.setPointerCapture(e.pointerId); };
    mc.onpointermove = (e) => {
      const rect = mc.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * mc.width;
      const sy = ((e.clientY - rect.top) / rect.height) * mc.height;
      const [lo, la] = invProj(sx, sy, mc.width, mc.height);
      hud.textContent = `Offline Vector Map · ${la.toFixed(2)}°, ${lo.toFixed(2)}° · Zoom ${MAP_ZOOM.toFixed(1)}×`;
      if (!md) return;
      if (Math.hypot(e.clientX - md.x, e.clientY - md.y) > 4) moved = true;
      MAP_PX = md.px + (e.clientX - md.x);
      MAP_PY = md.py + (e.clientY - md.y);
      paintMap();
    };
    mc.onwheel = (e) => {
      e.preventDefault();
      MAP_ZOOM = Math.max(0.8, Math.min(8, MAP_ZOOM * (e.deltaY < 0 ? 1.2 : 0.85)));
      paintMap();
    };
    mc.onpointerup = async (e) => {
      if (!md) return;
      md = null;
      if (!moved) {
        const rect = mc.getBoundingClientRect();
        const sx = ((e.clientX - rect.left) / rect.width) * mc.width;
        const sy = ((e.clientY - rect.top) / rect.height) * mc.height;
        const [lon, lat] = invProj(sx, sy, mc.width, mc.height);
        await applyCityOrCoords(lat, lon, '');
      }
    };
    const zi = document.getElementById('lrc-map-zi');
    const zo = document.getElementById('lrc-map-zo');
    const rst = document.getElementById('lrc-map-rst');
    if (zi) zi.onclick = () => { MAP_ZOOM = Math.min(8, MAP_ZOOM * 1.4); paintMap(); };
    if (zo) zo.onclick = () => { MAP_ZOOM = Math.max(0.8, MAP_ZOOM / 1.4); paintMap(); };
    if (rst) rst.onclick = () => { MAP_ZOOM = 1; MAP_PX = 0; MAP_PY = 0; paintMap(); };
    paintMap();
  }

  // --- BOOK MODULE (Multi-page Pagination, Custom Margins/Gutters, Ratio & EXIF Footers) ---
  let BOOK_CFG = { title: 'Studio Photo Book', layout: '2up', bg: '#ebe7de', pad: 24, gap: 12, ratio: '11/8.5', exif: true, page: 0 };
  function renderBookModule(stage, panel, photos) {
    const selList = (typeof batchIds === 'function' && batchIds().length) ? photos.filter((p) => batchIds().includes(p.id)) : photos;
    const drawBook = () => {
      const cols = BOOK_CFG.layout === '1up' ? 1 : 2;
      const perPage = BOOK_CFG.layout === '1up' ? 1 : BOOK_CFG.layout === '4up' ? 4 : 2;
      const totalPages = Math.max(1, Math.ceil(selList.length / perPage));
      BOOK_CFG.page = Math.max(0, Math.min(totalPages - 1, BOOK_CFG.page));
      const items = selList.slice(BOOK_CFG.page * perPage, (BOOK_CFG.page + 1) * perPage);
      const fg = BOOK_CFG.bg === '#334155' || BOOK_CFG.bg === '#111827' ? '#f8fafc' : '#18181b';
      stage.innerHTML = `
        <div class="lrc-sheet" data-book-page="${BOOK_CFG.page + 1}" data-book-total="${totalPages}" style="background:${BOOK_CFG.bg};color:${fg};aspect-ratio:${BOOK_CFG.ratio};padding:${BOOK_CFG.pad}px;gap:${BOOK_CFG.gap}px;grid-template-columns:repeat(${cols},1fr);grid-template-rows:auto 1fr">
          <div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:baseline">
            <span style="font-size:16px;font-weight:700;letter-spacing:.04em">${BOOK_CFG.title.replace(/</g, '&lt;')}</span>
            <span style="font-size:11px;opacity:.6">Page ${BOOK_CFG.page + 1} / ${totalPages}</span>
          </div>
          ${items.length ? items.map((p) => {
            const m = LRC_META[p.id] || {};
            const ex = BOOK_CFG.exif ? [p.focal ? `${Math.round(p.focal)}mm` : '', p.fnum ? `f/${p.fnum}` : '', p.iso ? `ISO ${p.iso}` : ''].filter(Boolean).join(' · ') : '';
            const cap = (m.iptc_title || p.filename) + (ex ? ` — ${ex}` : '');
            return `<div class="lrc-sheet-cell"><img src="/thumb/${p.id}" alt="${p.filename}"><div class="lrc-sheet-cap">${cap.replace(/</g, '&lt;')}</div></div>`;
          }).join('')
            : '<div style="grid-column:1/-1;display:flex;align-items:center;justify-content:center;color:#64748b">Import photos to populate Book spreads.</div>'}
        </div>
      `;
    };
    panel.innerHTML = `
      <b class="hd">Book Spread Designer</b>
      <label>Book Title<input type="text" class="in" id="lrc-bk-title" value="${BOOK_CFG.title.replace(/"/g, '&quot;')}"></label>
      <label>Page Layout<select id="lrc-bk-lay"><option value="1up">1-Up Feature Page</option><option value="2up">2-Up Spread</option><option value="4up">4-Photo Story Grid</option></select></label>
      <label>Trim Ratio<select id="lrc-bk-rat"><option value="11/8.5">Landscape 11×8.5</option><option value="297/210">A4 Landscape</option><option value="1/1">Square Folio 10×10</option></select></label>
      <label>Page Paper<select id="lrc-bk-bg"><option value="#ebe7de">Gallery Matte Paper</option><option value="#f5f0e6">Warm Ivory Paper</option><option value="#ffffff">Bright White</option><option value="#334155">Obsidian Folio</option></select></label>
      <label>Margin (${BOOK_CFG.pad} px)<input type="range" id="lrc-bk-pad" min="8" max="48" value="${BOOK_CFG.pad}" aria-label="Book page margin"></label>
      <label>Gutter (${BOOK_CFG.gap} px)<input type="range" id="lrc-bk-gap" min="4" max="28" value="${BOOK_CFG.gap}" aria-label="Book page gutter"></label>
      <label class="inline"><input type="checkbox" id="lrc-bk-ex" ${BOOK_CFG.exif ? 'checked' : ''}> Include EXIF metadata strip</label>
      <div class="lrc-btn-row"><button type="button" id="lrc-bk-prev">Prev Page</button><button type="button" id="lrc-bk-next">Next Page</button></div>
      <button type="button" id="lrc-bk-print" style="margin-top:8px">Print / Export Book PDF</button>
    `;
    document.getElementById('lrc-bk-lay').value = BOOK_CFG.layout;
    document.getElementById('lrc-bk-rat').value = BOOK_CFG.ratio;
    document.getElementById('lrc-bk-bg').value = BOOK_CFG.bg;
    document.getElementById('lrc-bk-title').oninput = (e) => { BOOK_CFG.title = e.target.value; drawBook(); };
    document.getElementById('lrc-bk-lay').onchange = (e) => { BOOK_CFG.layout = e.target.value; BOOK_CFG.page = 0; drawBook(); };
    document.getElementById('lrc-bk-rat').onchange = (e) => { BOOK_CFG.ratio = e.target.value; drawBook(); };
    document.getElementById('lrc-bk-bg').onchange = (e) => { BOOK_CFG.bg = e.target.value; drawBook(); };
    document.getElementById('lrc-bk-pad').oninput = (e) => { BOOK_CFG.pad = +e.target.value; drawBook(); };
    document.getElementById('lrc-bk-gap').oninput = (e) => { BOOK_CFG.gap = +e.target.value; drawBook(); };
    document.getElementById('lrc-bk-ex').onchange = (e) => { BOOK_CFG.exif = e.target.checked; drawBook(); };
    document.getElementById('lrc-bk-prev').onclick = () => {
      BOOK_CFG.page--;
      drawBook();
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = `Book spread: Page ${BOOK_CFG.page + 1}.`;
    };
    document.getElementById('lrc-bk-next').onclick = () => {
      BOOK_CFG.page++;
      drawBook();
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = `Book spread: Page ${BOOK_CFG.page + 1}.`;
    };
    document.getElementById('lrc-bk-print').onclick = () => {
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = 'Opening system print / PDF export for Book spread...';
      window.print();
    };
    drawBook();
  }

  // --- SLIDESHOW MODULE (Ken Burns Motion + Surface Matte + Interactive Progress Dots) ---
  function renderSlideshowModule(stage, panel, photos) {
    let playing = false, sec = 3, showCap = true, kenBurns = true, stageBg = '#05070c';
    const renderSlide = () => {
      if (!photos.length) {
        stage.innerHTML = `<div class="lrc-slide-stage" style="background:${stageBg}"><p class="muted">Import photos into your Library to play a Slideshow.</p></div>`;
        return;
      }
      SLIDE_IDX = ((SLIDE_IDX % photos.length) + photos.length) % photos.length;
      const p = photos[SLIDE_IDX];
      const m = LRC_META[p.id] || {};
      const ex = [p.camera, p.focal ? `${Math.round(p.focal)}mm` : '', p.fnum ? `f/${p.fnum}` : '', p.iso ? `ISO ${p.iso}` : ''].filter(Boolean).join(' · ');
      const dots = photos.slice(0, 24).map((_, i) => `<span class="${i === SLIDE_IDX ? 'on' : ''}" data-sdot="${i}"></span>`).join('');
      stage.innerHTML = `
        <div class="lrc-slide-stage ${kenBurns ? 'kb' : ''}" id="lrc-sl-box" style="background:${stageBg}">
          <img src="/thumb/${p.id}" alt="${p.filename}">
          ${showCap ? `<div class="lrc-slide-cap"><b>${m.iptc_title || p.filename}</b> (${SLIDE_IDX + 1}/${photos.length})${ex ? ' · ' + ex : ''}</div>` : ''}
          <div class="lrc-slide-dots">${dots}</div>
        </div>
      `;
      stage.querySelectorAll('[data-sdot]').forEach((d) => {
        d.onclick = () => { SLIDE_IDX = Number(d.dataset.sdot); renderSlide(); };
      });
    };
    panel.innerHTML = `
      <b class="hd">Slideshow Player</b>
      <div class="lrc-btn-row">
        <button type="button" id="lrc-sl-prev">Prev</button>
        <button type="button" id="lrc-sl-play">Play</button>
        <button type="button" id="lrc-sl-next">Next</button>
      </div>
      <label>Slide duration <select id="lrc-sl-sec"><option value="2">2 seconds</option><option value="3" selected>3 seconds</option><option value="5">5 seconds</option><option value="8">8 seconds</option></select></label>
      <label>Screen background <select id="lrc-sl-bg"><option value="#05070c">Obsidian Black</option><option value="#18181b">Gallery Charcoal</option><option value="#f4f4f5">Museum White</option></select></label>
      <label class="inline"><input type="checkbox" id="lrc-sl-kb" checked> Smooth Ken Burns zoom</label>
      <label class="inline"><input type="checkbox" id="lrc-sl-cap" checked> Show EXIF &amp; Title caption</label>
      <button type="button" id="lrc-sl-fs" style="margin-top:8px">Fullscreen Show</button>
    `;
    document.getElementById('lrc-sl-prev').onclick = () => {
      SLIDE_IDX--;
      renderSlide();
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = photos.length ? `Slideshow: Slide ${SLIDE_IDX + 1} / ${photos.length}.` : 'Import photos to play Slideshow.';
    };
    document.getElementById('lrc-sl-next').onclick = () => {
      SLIDE_IDX++;
      renderSlide();
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = photos.length ? `Slideshow: Slide ${SLIDE_IDX + 1} / ${photos.length}.` : 'Import photos to play Slideshow.';
    };
    document.getElementById('lrc-sl-sec').onchange = (e) => {
      sec = Number(e.target.value);
      if (playing) { stopSlideshowTimer(); SLIDE_TIMER = setInterval(() => { SLIDE_IDX++; renderSlide(); }, sec * 1000); }
    };
    document.getElementById('lrc-sl-bg').onchange = (e) => { stageBg = e.target.value; renderSlide(); };
    document.getElementById('lrc-sl-kb').onchange = (e) => { kenBurns = e.target.checked; renderSlide(); };
    document.getElementById('lrc-sl-cap').onchange = (e) => { showCap = e.target.checked; renderSlide(); };
    document.getElementById('lrc-sl-play').onclick = (e) => {
      playing = !playing;
      e.target.textContent = playing ? 'Pause' : 'Play';
      e.target.setAttribute('aria-pressed', playing ? 'true' : 'false');
      stopSlideshowTimer();
      if (playing && photos.length) SLIDE_TIMER = setInterval(() => { SLIDE_IDX++; renderSlide(); }, sec * 1000);
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = playing ? `Slideshow playing (${sec}s per slide).` : 'Slideshow paused.';
    };
    document.getElementById('lrc-sl-fs').onclick = () => {
      const box = document.getElementById('lrc-sl-box');
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = 'Toggling Fullscreen Slideshow...';
      if (box && box.requestFullscreen) box.requestFullscreen().catch(() => {});
    };
    renderSlide();
  }

  // --- PRINT MODULE (Contact Sheet Pagination, Paper Ratios, Custom Header, Padding/Spacing) ---
  function renderPrintModule(stage, panel, photos) {
    let cols = 3, rows = 2, pad = 22, gap = 10, ratio = '11/8.5', showNames = true, headerTxt = 'Contact Sheet', page = 0;
    const paintSheet = () => {
      const perPage = Math.max(1, cols * rows);
      const totalPages = Math.max(1, Math.ceil(photos.length / perPage));
      page = Math.max(0, Math.min(totalPages - 1, page));
      const items = photos.slice(page * perPage, (page + 1) * perPage);
      stage.innerHTML = `
        <div class="lrc-sheet" data-print-sheet="${page + 1}" data-print-total="${totalPages}" style="aspect-ratio:${ratio};padding:${pad}px;gap:${gap}px;grid-template-columns:repeat(${cols},1fr);grid-template-rows:auto repeat(${rows},1fr)">
          <div style="grid-column:1/-1;display:flex;justify-content:space-between;font-size:12px;font-weight:700;border-bottom:1px solid #cbd5e1;padding-bottom:4px">
            <span>${headerTxt.replace(/</g, '&lt;')}</span><span>Sheet ${page + 1} / ${totalPages}</span>
          </div>
          ${items.length ? items.map((p) => `<div class="lrc-sheet-cell"><img src="/thumb/${p.id}" alt="${p.filename}">${showNames ? `<div class="lrc-sheet-cap">${p.filename}</div>` : ''}</div>`).join('')
            : '<div style="grid-column:1/-1;grid-row:2/-1;display:flex;align-items:center;justify-content:center;color:#64748b">No photos available for Contact Sheet.</div>'}
        </div>
      `;
    };
    panel.innerHTML = `
      <b class="hd">Contact Sheet &amp; Print Lab</b>
      <label>Sheet Header<input type="text" class="in" id="lrc-pr-hdr" value="Contact Sheet"></label>
      <label>Paper Format<select id="lrc-pr-rat"><option value="11/8.5">US Letter Landscape</option><option value="297/210">A4 Landscape</option><option value="8.5/11">US Letter Portrait</option></select></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
        <label>Columns<input type="number" class="in" id="lrc-pr-cols" min="1" max="6" value="3"></label>
        <label>Rows<input type="number" class="in" id="lrc-pr-rows" min="1" max="6" value="2"></label>
      </div>
      <label>Margin<input type="range" id="lrc-pr-pad" min="8" max="42" value="22" aria-label="Print sheet margin"></label>
      <label>Spacing<input type="range" id="lrc-pr-gap" min="4" max="24" value="10" aria-label="Print sheet spacing"></label>
      <label class="inline"><input type="checkbox" id="lrc-pr-names" checked> Print filenames</label>
      <div class="lrc-btn-row"><button type="button" id="lrc-pr-prev">Prev Sheet</button><button type="button" id="lrc-pr-next">Next Sheet</button></div>
      <div class="lrc-btn-row" style="margin-top:8px"><button type="button" id="lrc-pr-print">Print / Save PDF</button></div>
    `;
    document.getElementById('lrc-pr-hdr').oninput = (e) => { headerTxt = e.target.value; paintSheet(); };
    document.getElementById('lrc-pr-rat').onchange = (e) => { ratio = e.target.value; paintSheet(); };
    document.getElementById('lrc-pr-cols').oninput = (e) => { cols = Math.max(1, Math.min(6, +e.target.value || 3)); page = 0; paintSheet(); };
    document.getElementById('lrc-pr-rows').oninput = (e) => { rows = Math.max(1, Math.min(6, +e.target.value || 2)); page = 0; paintSheet(); };
    document.getElementById('lrc-pr-pad').oninput = (e) => { pad = +e.target.value; paintSheet(); };
    document.getElementById('lrc-pr-gap').oninput = (e) => { gap = +e.target.value; paintSheet(); };
    document.getElementById('lrc-pr-names').onchange = (e) => { showNames = e.target.checked; paintSheet(); };
    document.getElementById('lrc-pr-prev').onclick = () => {
      page--;
      paintSheet();
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = `Print Contact Sheet: Sheet ${page + 1}.`;
    };
    document.getElementById('lrc-pr-next').onclick = () => {
      page++;
      paintSheet();
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = `Print Contact Sheet: Sheet ${page + 1}.`;
    };
    document.getElementById('lrc-pr-print').onclick = () => {
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = 'Opening system print / Save PDF dialog...';
      window.print();
    };
    paintSheet();
  }

  // --- WEB GALLERY MODULE ---
  function renderWebModule(stage, panel, photos) {
    let title = 'Photorium Portfolio', subtitle = 'Curated Studio Exhibition', theme = 'dark';
    const paintWebPreview = () => {
      const bg = theme === 'light' ? '#f5f5f4' : theme === 'film' ? '#09090b' : '#080c16';
      const fg = theme === 'light' ? '#18181b' : '#f1f5f9';
      stage.innerHTML = `
        <div style="width:100%;height:100%;overflow:auto;padding:24px;border-radius:10px;border:1px solid var(--border);background:${bg};color:${fg}">
          <div style="border-bottom:1px solid rgba(148,163,184,.25);padding-bottom:10px;margin-bottom:16px">
            <h2 style="margin:0">${title.replace(/</g, '&lt;')}</h2>
            <p style="margin:4px 0 0;opacity:.68;font-size:12px">${subtitle.replace(/</g, '&lt;')} · ${photos.length} photograph(s)</p>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:12px">
            ${photos.length ? photos.map((p) => {
              const m = LRC_META[p.id] || {};
              const ex = [p.focal ? `${Math.round(p.focal)}mm` : '', p.fnum ? `f/${p.fnum}` : '', p.iso ? `ISO ${p.iso}` : ''].filter(Boolean).join(' · ');
              return `<div style="border:1px solid rgba(148,163,184,.22);border-radius:8px;overflow:hidden"><img src="/thumb/${p.id}" style="width:100%;height:132px;object-fit:cover;display:block"><div style="padding:7px 9px;font-size:11.5px"><b>${(m.iptc_title || p.filename).replace(/</g, '&lt;')}</b><div style="opacity:.65;font-size:10.5px">${ex || '&nbsp;'}</div></div></div>`;
            }).join('')
              : '<p style="opacity:.65">Import photos to preview &amp; export an HTML Web Gallery.</p>'}
          </div>
        </div>
      `;
    };
    panel.innerHTML = `
      <b class="hd">HTML Web Gallery Publisher</b>
      <label>Gallery Title<input type="text" class="in" id="lrc-wb-title" value="Photorium Portfolio"></label>
      <label>Subtitle / Photographer<input type="text" class="in" id="lrc-wb-sub" value="Curated Studio Exhibition"></label>
      <label>Theme<select id="lrc-wb-theme"><option value="dark">Dark Studio</option><option value="light">Minimal Light</option><option value="film">Film Showcase</option></select></label>
      <button type="button" id="lrc-wb-dl" style="margin-top:8px">Download Standalone HTML Gallery</button>
      <p class="muted" id="lrc-wb-msg" style="font-size:11.5px"></p>
    `;
    document.getElementById('lrc-wb-title').oninput = (e) => { title = e.target.value; paintWebPreview(); };
    document.getElementById('lrc-wb-sub').oninput = (e) => { subtitle = e.target.value; paintWebPreview(); };
    document.getElementById('lrc-wb-theme').onchange = (e) => { theme = e.target.value; paintWebPreview(); };
    document.getElementById('lrc-wb-dl').onclick = async () => {
      const msg = document.getElementById('lrc-wb-msg');
      msg.textContent = 'Packaging standalone gallery HTML...';
      const ids = typeof batchIds === 'function' ? batchIds() : [];
      const resp = await fetch('/api/lrc/web-gallery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, theme, ids }),
      });
      const blob = await resp.blob();
      const a = document.createElement('a');
      const u = URL.createObjectURL(blob);
      a.href = u; a.download = 'photorium-gallery.html'; a.click();
      setTimeout(() => URL.revokeObjectURL(u), 30000);
      msg.textContent = `Downloaded self-contained gallery (${(blob.size / 1024).toFixed(0)} KB).`;
    };
    paintWebPreview();
  }

  // Extend window.setMod cleanly
  if (typeof window.setMod === 'function') {
    const _setMod0 = window.setMod;
    window.setMod = function (m) {
      window.__sgPopovers && window.__sgPopovers.closeAll && window.__sgPopovers.closeAll();
      const dedKeys = ['map', 'book', 'slide', 'print', 'web'];
      if (!dedKeys.includes(m)) {
        stopSlideshowTimer();
        const r = _setMod0.apply(this, arguments);
        for (const [k] of DED_MODS) {
          const b = document.getElementById('lrc-tab-' + k);
          if (b) b.classList.remove('on');
        }
        if (m !== 'dev') { cropOv.hidden = true; ACTIVE_TOOL = null; loupeHud.hidden = true; }
        else { drawCropOverlay(); updateLoupeHud(); scheduleScopes(); }
        return r;
      }
      mod = m;
      document.body.dataset.m = m;
      const tp = document.getElementById('top');
      if (tp && window.innerWidth > 1024) document.documentElement.style.setProperty('--hh', tp.offsetHeight + 'px');
      cropOv.hidden = true;
      ACTIVE_TOOL = null;
      loupeHud.hidden = true;
      tL.classList.remove('on');
      tD.classList.remove('on');
      for (const [k] of DED_MODS) {
        const b = document.getElementById('lrc-tab-' + k);
        if (b) b.classList.toggle('on', k === m);
      }
      renderDedicatedWorkspace(m);
    };
  }

  // Global Hotkeys (6..9 labels, G stack, C compare, N survey, I Loupe HUD, Esc closes overlays, Slide Space/Arrows)
  addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === 'Escape' && !cmpOv.hidden) { cmpOv.hidden = true; CMP_MODE = null; return; }
    if (e.ctrlKey || e.metaKey || e.altKey || (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox')) return;
    if (typeof mod !== 'undefined' && mod === 'slide') {
      if (e.key === 'ArrowRight') { const nx = document.getElementById('lrc-sl-next'); if (nx) nx.click(); return; }
      if (e.key === 'ArrowLeft') { const pv = document.getElementById('lrc-sl-prev'); if (pv) pv.click(); return; }
      if (e.key === ' ') { e.preventDefault(); const pl = document.getElementById('lrc-sl-play'); if (pl) pl.click(); return; }
    }
    const k = e.key.toLowerCase();
    if (k === '6') setColorLabelOnTargets('red');
    else if (k === '7') setColorLabelOnTargets('yellow');
    else if (k === '8') setColorLabelOnTargets('green');
    else if (k === '9') setColorLabelOnTargets('blue');
    else if (k === 'g') groupOrUnstack(e.shiftKey ? 'unstack' : 'group');
    else if (k === 'c') openCompareSurvey('two');
    else if (k === 'n') openCompareSurvey('survey');
    else if (k === 'i' && typeof mod !== 'undefined' && mod === 'dev') {
      LOUPE_ON = !LOUPE_ON;
      const lb = document.getElementById('lrc-loupe-btn');
      if (lb) lb.classList.toggle('on', LOUPE_ON);
      updateLoupeHud();
    }
  });

  if (typeof SK_DATA !== 'undefined' && Array.isArray(SK_DATA)) {
    SK_DATA.push(
      { c: 'Library', k: '6 – 9', d: 'Set color label (Red / Yellow / Green / Blue)' },
      { c: 'Library', k: 'G / Shift+G', d: 'Group / unstack selected photos' },
      { c: 'Library', k: 'C / N', d: '2-Up Compare view / Multi-photo Survey view' },
      { c: 'Develop', k: 'I', d: 'Toggle EXIF & Profile Loupe HUD' }
    );
  }

  // ========== 7. Lightroom Classic-Style Top Dropdown Menus (Library ▾ & Develop ▾) + Clean Pro Sidebar ==========
  (function initLrcDropdownMenus() {
    const tLBtn = document.getElementById('tL');
    const tDBtn = document.getElementById('tD');
    if (!tLBtn || !tDBtn) return;

    let CLEAN_PRO = true;
    try {
      const savedClean = localStorage.getItem('sg.lrcCleanPro');
      if (savedClean === '0') CLEAN_PRO = false;
    } catch (_) {}

    function syncCleanProBodyClass() {
      document.body.classList.toggle('lrc-clean-pro', CLEAN_PRO);
      const toggleBtn = document.getElementById('lrc-spec-toggle-all');
      if (toggleBtn) toggleBtn.textContent = CLEAN_PRO ? 'Show All Inline' : 'Clean LrC Rack';
    }
    syncCleanProBodyClass();

    // Ensure secondary specialized sections get stable references & dock bar in #p .devonly
    const proSecs = document.getElementById('pro-dev-sections');
    if (proSecs) {
      const proKids = proSecs.querySelectorAll(':scope > details');
      if (proKids[0] && !proKids[0].id) proKids[0].id = 'pro-sec-optics';
      if (proKids[1] && !proKids[1].id) proKids[1].id = 'pro-sec-director';
      if (proKids[2] && !proKids[2].id) proKids[2].id = 'pro-sec-privacy';
    }

    const devPanelBox = document.querySelector('#p .devonly');
    if (devPanelBox && !document.getElementById('lrc-spec-dock-bar')) {
      const dockBar = document.createElement('div');
      dockBar.id = 'lrc-spec-dock-bar';
      dockBar.className = 'lrc-spec-dock-bar';
      dockBar.innerHTML = `
        <span>Specialized Labs (Open via <b>Develop ▾</b>)</span>
        <button type="button" id="lrc-spec-toggle-all" title="Toggle between clean Lightroom Classic core rack and all panels inline">${CLEAN_PRO ? 'Show All Inline' : 'Clean LrC Rack'}</button>
      `;
      const anchor = document.getElementById('rzd') || document.getElementById('upd') || document.getElementById('pro-dev-sections');
      if (anchor && anchor.parentNode === devPanelBox) devPanelBox.insertBefore(dockBar, anchor);
      else devPanelBox.appendChild(dockBar);
      document.getElementById('lrc-spec-toggle-all').onclick = () => {
        CLEAN_PRO = !CLEAN_PRO;
        try { localStorage.setItem('sg.lrcCleanPro', CLEAN_PRO ? '1' : '0'); } catch (_) {}
        syncCleanProBodyClass();
      };
    }

    function openFocusedDevelopSection(elId) {
      if (typeof window.setMod === 'function' && (typeof mod === 'undefined' || mod !== 'dev')) {
        if (typeof PH !== 'undefined' && Array.isArray(PH) && PH.length && (typeof curId === 'undefined' || !curId) && typeof window.openPhoto === 'function') {
          window.openPhoto(PH[0].id);
        }
        window.setMod('dev');
      }
      const sec = document.getElementById(elId);
      if (!sec) return;
      sec.classList.add('lrc-pinned-open');
      sec.open = true;
      if (elId === 'lrc-sec-scopes') scheduleScopes();
      if (elId === 'lrc-sec-cg' && typeof lrcSyncFns !== 'undefined') lrcSyncFns.forEach((fn) => { try { fn(); } catch (_) {} });
      requestAnimationFrame(() => {
        try { sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
      });
    }

    function collapseSpecializedSections() {
      document.querySelectorAll('#p .lrc-pinned-open').forEach((el) => {
        el.classList.remove('lrc-pinned-open');
      });
    }

    // Add carets cleanly to Library & Develop buttons without breaking text reads
    function attachCaret(btn, menuKey) {
      if (btn.querySelector('.lrc-nav-caret')) return;
      const caret = document.createElement('span');
      caret.className = 'lrc-nav-caret';
      caret.setAttribute('role', 'button');
      caret.setAttribute('aria-label', `${menuKey === 'lib' ? 'Library' : 'Develop'} tools menu`);
      caret.textContent = '▾';
      btn.appendChild(caret);
      return caret;
    }

    const libCaret = attachCaret(tLBtn, 'lib');
    const devCaret = attachCaret(tDBtn, 'dev');

    const ddHost = document.createElement('div');
    ddHost.innerHTML = `
      <div id="lrc-menu-lib" class="lrc-dropdown" role="menu" aria-label="Library workspace menu" hidden>
        <div class="lrc-dd-top">
          <span class="lrc-dd-title">Library Tools</span>
          <span class="lrc-dd-sub">Cull, Sort &amp; Composite</span>
        </div>
        <div class="lrc-dd-sec">
          <div class="lrc-dd-hd">Views &amp; Comparison</div>
          <button type="button" class="lrc-dd-item" data-act="lib-grid" data-guide-key="library">
            <span class="lrc-dd-item-main"><strong>Grid Catalog View</strong><small>Browse thumbnails, stars, flags &amp; color labels</small></span>
            <span class="lrc-dd-k">G</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-cmp" data-guide-key="Compare, HDR &amp; Selective Sync">
            <span class="lrc-dd-item-main"><strong>2-Up Compare View</strong><small>Select vs Candidate side-by-side louver</small></span>
            <span class="lrc-dd-k">C</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-srv" data-guide-key="Compare, HDR &amp; Selective Sync">
            <span class="lrc-dd-item-main"><strong>Multi-Photo Survey View</strong><small>Rate and cull up to 12 selected frames</small></span>
            <span class="lrc-dd-k">N</span>
          </button>
        </div>
        <div class="lrc-dd-sec">
          <div class="lrc-dd-hd">AI Culling &amp; Sorting</div>
          <button type="button" class="lrc-dd-item" data-act="lib-sort" data-guide-key="sort-open-btn">
            <span class="lrc-dd-item-main"><strong>AI File Sorter &amp; Analysis</strong><small>Natural language sort, blur, exposure &amp; B&amp;W scan</small></span>
            <span class="lrc-dd-k">AI</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-dup" data-guide-key="dupd">
            <span class="lrc-dd-item-main"><strong>AI Duplicate &amp; Best-Shot Finder</strong><small>dHash burst clustering &amp; sharpness scorer</small></span>
            <span class="lrc-dd-k">Cull</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-batch" data-guide-key="baid">
            <span class="lrc-dd-item-main"><strong>AI Batch Edit Suite</strong><small>3-Phase refine, Auto Tone/Denoise &amp; Colorize</small></span>
            <span class="lrc-dd-k">Batch</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-smart" data-guide-key="Smart Collections">
            <span class="lrc-dd-item-main"><strong>New Smart Collection</strong><small>Auto-filtered rating, flag, RAW &amp; keyword rules</small></span>
            <span class="lrc-dd-k">Rule</span>
          </button>
        </div>
        <div class="lrc-dd-sec">
          <div class="lrc-dd-hd">Compositing, Merge &amp; Catalog Sync</div>
          <button type="button" class="lrc-dd-item" data-act="lib-pano" data-guide-key="comp-pano-btn">
            <span class="lrc-dd-item-main"><strong>AI Smart Panorama Stitching</strong><small>Align &amp; feather-blend 2–6 overlapping frames</small></span>
            <span class="lrc-dd-k">Pano</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-mexp" data-guide-key="comp-mexp-btn">
            <span class="lrc-dd-item-main"><strong>Multiple Exposure Studio</strong><small>Blend 2–10 layers (Screen, Add, Lighten)</small></span>
            <span class="lrc-dd-k">Blend</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-hdr" data-guide-key="Compare, HDR &amp; Selective Sync">
            <span class="lrc-dd-item-main"><strong>Merge to HDR</strong><small>Align &amp; fuse exposure-bracketed frames</small></span>
            <span class="lrc-dd-k">HDR</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-story" data-guide-key="story-match-btn">
            <span class="lrc-dd-item-main"><strong>AI Story-Match Selected</strong><small>Harmonize WB &amp; contrast across a shoot</small></span>
            <span class="lrc-dd-k">Sync</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-tether" data-guide-key="lrc-tether-open">
            <span class="lrc-dd-item-main"><strong>Tether, Watch Folders &amp; Repair</strong><small>USB tether, disk watch &amp; missing file relinker</small></span>
            <span class="lrc-dd-k">Disk</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="lib-lrc26" data-guide-key="lrc26-bridge">
            <span class="lrc-dd-item-main"><strong>LrC 2026 Bridge &amp; Catalog Sync</strong><small>Sync edits &amp; .xmp sidecars with Lightroom Classic</small></span>
            <span class="lrc-dd-k">LrC</span>
          </button>
        </div>
      </div>

      <div id="lrc-menu-dev" class="lrc-dropdown" role="menu" aria-label="Develop workspace menu" hidden>
        <div class="lrc-dd-top">
          <span class="lrc-dd-title">Develop Labs &amp; Studio</span>
          <span class="lrc-dd-sub">Lightroom Rack + Specialized</span>
        </div>
        <div class="lrc-dd-sec">
          <div class="lrc-dd-hd">Core Lightroom Classic Rack</div>
          <button type="button" class="lrc-dd-item" data-act="dev-core" data-guide-key="Exposure">
            <span class="lrc-dd-item-main"><strong>Core Develop Workspace</strong><small>Basic Tone, Curve, Crop &amp; Masks (clean rack)</small></span>
            <span class="lrc-dd-k">D</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-scopes" data-guide-key="Cinema Scopes &amp; Proofing">
            <span class="lrc-dd-item-main"><strong>Cinema Scopes (Parade / Vector)</strong><small>Live RGB Parade, Luma Waveform &amp; Skin Line</small></span>
            <span class="lrc-dd-k">Scope</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-cg" data-guide-key="Color Grading (4-Way Wheels)">
            <span class="lrc-dd-item-main"><strong>4-Way Color Grading Wheels</strong><small>Shadows, Midtones, Highlights &amp; Global wheels</small></span>
            <span class="lrc-dd-k">Wheels</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-pc" data-guide-key="point color">
            <span class="lrc-dd-item-main"><strong>Point Color &amp; Soft Proofing</strong><small>Targeted hue/sat shift &amp; gamut warning</small></span>
            <span class="lrc-dd-k">Proof</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-cal" data-guide-key="Camera Profiles, LUTs &amp; Calibration">
            <span class="lrc-dd-item-main"><strong>Profiles, 3D .cube LUTs &amp; Calibration</strong><small>Load .cube/.xmp presets &amp; RGB primary shifts</small></span>
            <span class="lrc-dd-k">LUT</span>
          </button>
        </div>
        <div class="lrc-dd-sec">
          <div class="lrc-dd-hd">Specialized AI &amp; Optical Labs</div>
          <button type="button" class="lrc-dd-item" data-act="dev-optics" data-guide-key="pro-sec-optics">
            <span class="lrc-dd-item-main"><strong>Optical Lens &amp; Vintage Film Lab</strong><small>Bokeh shapes, halation, Portra/Cinestill &amp; leaks</small></span>
            <span class="lrc-dd-k">Film</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-director" data-guide-key="pro-sec-director">
            <span class="lrc-dd-item-main"><strong>AI Art Director &amp; Style Deconstructor</strong><small>Mood-to-Grade, Composition Guides &amp; Reference Match</small></span>
            <span class="lrc-dd-k">Mood</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-diag" data-guide-key="pro-diag-btn">
            <span class="lrc-dd-item-main"><strong>Pre-Edit Diagnostic AI</strong><small>Detect highlight clip, shadow crush &amp; one-click fixes</small></span>
            <span class="lrc-dd-k">Diag</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-restore" data-guide-key="Restore and colorize old photos">
            <span class="lrc-dd-item-main"><strong>Restore &amp; Colorize Old Photos</strong><small>Scratch repair, faded scan contrast &amp; AI colorize</small></span>
            <span class="lrc-dd-k">Scan</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-upscale" data-guide-key="AI Upscale (Magnific-style Detailer)">
            <span class="lrc-dd-item-main"><strong>AI Upscale (Magnific Detailer)</strong><small>2x–4x detail synthesis for Portraits, Art &amp; Arch</small></span>
            <span class="lrc-dd-k">2x–4x</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-smartselect" data-guide-key="Smart Selection">
            <span class="lrc-dd-item-main"><strong>Smart Selection (Circle / Box / AI)</strong><small>Edit text, copy signature/stamp, ask AI &amp; extract</small></span>
            <span class="lrc-dd-k">Shift+S</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-privacy" data-guide-key="pro-sec-privacy">
            <span class="lrc-dd-item-main"><strong>Privacy Blur &amp; Client Brand Kits</strong><small>Auto face mosaic boxes &amp; watermark brand presets</small></span>
            <span class="lrc-dd-k">Brand</span>
          </button>
        </div>
        <div class="lrc-dd-sec">
          <div class="lrc-dd-hd">Compositing &amp; Studio Bridges</div>
          <button type="button" class="lrc-dd-item" data-act="dev-lensba" data-guide-key="lens-ba-btn">
            <span class="lrc-dd-item-main"><strong>Lens Profile B/A Distortion Overlay</strong><small>Split distortion mesh &amp; vignette contour HUD</small></span>
            <span class="lrc-dd-k">Shift+L</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-pano" data-guide-key="comp-pano-btn">
            <span class="lrc-dd-item-main"><strong>AI Smart Panorama Stitching</strong><small>Multi-frame alignment &amp; feather seam blending</small></span>
            <span class="lrc-dd-k">Pano</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-mexp" data-guide-key="comp-mexp-btn">
            <span class="lrc-dd-item-main"><strong>Multiple Exposure Studio</strong><small>Layer multiple images with blend &amp; opacity stacks</small></span>
            <span class="lrc-dd-k">Mix</span>
          </button>
          <button type="button" class="lrc-dd-item" data-act="dev-lrc26" data-guide-key="lrc26-bridge">
            <span class="lrc-dd-item-main"><strong>Export .XMP &amp; LrC 2026 Bridge</strong><small>Adobe Camera Raw .xmp sidecars &amp; plugin link</small></span>
            <span class="lrc-dd-k">.XMP</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(ddHost);

    const libMenu = document.getElementById('lrc-menu-lib');
    const devMenu = document.getElementById('lrc-menu-dev');
    let openMenuKey = null;

    function closeAllMenus() {
      openMenuKey = null;
      libMenu.hidden = true;
      devMenu.hidden = true;
      tLBtn.classList.remove('dd-open');
      tDBtn.classList.remove('dd-open');
    }
    if (window.__sgPopovers) window.__sgPopovers.register('lrc-menu', closeAllMenus);

    function positionMenu(menuEl, anchorBtn) {
      const r = anchorBtn.getBoundingClientRect();
      const mw = Math.min(326, window.innerWidth - 16);
      const left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.left));
      menuEl.style.left = Math.round(left) + 'px';
      menuEl.style.top = Math.round(r.bottom + 6) + 'px';
    }

    function openMenu(key) {
      if (document.body.dataset.uiMode === 'beginner') return;
      if (openMenuKey === key) { closeAllMenus(); return; }
      if (window.__sgPopovers) window.__sgPopovers.closeAll('lrc-menu');
      closeAllMenus();
      openMenuKey = key;
      const menuEl = key === 'lib' ? libMenu : devMenu;
      const anchor = key === 'lib' ? tLBtn : tDBtn;
      menuEl.hidden = false;
      anchor.classList.add('dd-open');
      positionMenu(menuEl, anchor);
    }

    // Clicking the caret always toggles dropdown; clicking already-active Library/Develop tab also toggles dropdown!
    if (libCaret) {
      libCaret.addEventListener('click', (e) => {
        e.stopPropagation();
        openMenu('lib');
      });
    }
    if (devCaret) {
      devCaret.addEventListener('click', (e) => {
        e.stopPropagation();
        openMenu('dev');
      });
    }

    const origTLClick = tLBtn.onclick;
    tLBtn.onclick = function (e) {
      if (e && e.target && e.target.closest && e.target.closest('.lrc-nav-caret')) return;
      const alreadyLib = typeof mod !== 'undefined' && mod === 'lib';
      if (typeof origTLClick === 'function') origTLClick.apply(this, arguments);
      else if (typeof window.setMod === 'function') window.setMod('lib');
      if (alreadyLib && document.body.dataset.uiMode !== 'beginner') {
        openMenu('lib');
      } else {
        closeAllMenus();
      }
    };

    const origTDClick = tDBtn.onclick;
    tDBtn.onclick = function (e) {
      if (e && e.target && e.target.closest && e.target.closest('.lrc-nav-caret')) return;
      const alreadyDev = typeof mod !== 'undefined' && mod === 'dev';
      if (typeof origTDClick === 'function') origTDClick.apply(this, arguments);
      else if (typeof window.setMod === 'function') window.setMod('dev');
      if (alreadyDev && document.body.dataset.uiMode !== 'beginner') {
        openMenu('dev');
      } else {
        closeAllMenus();
      }
    };

    function runMenuAction(act) {
      closeAllMenus();
      const clickId = (id) => { const el = document.getElementById(id); if (el) el.click(); };
      const switchLibThen = (fn) => {
        if (typeof window.setMod === 'function' && (typeof mod === 'undefined' || mod !== 'lib')) window.setMod('lib');
        setTimeout(fn, 20);
      };

      switch (act) {
        case 'lib-grid':
          if (typeof window.setMod === 'function') window.setMod('lib');
          break;
        case 'lib-cmp': openCompareSurvey('two'); break;
        case 'lib-srv': openCompareSurvey('survey'); break;
        case 'lib-sort':
          if (window.sgAiFileSorter && typeof window.sgAiFileSorter.open === 'function') window.sgAiFileSorter.open();
          else switchLibThen(() => clickId('sort-open-btn'));
          break;
        case 'lib-dup':
          switchLibThen(() => {
            const dup = document.getElementById('dupd');
            if (dup) dup.open = true;
            clickId('duprun');
          });
          break;
        case 'lib-batch':
          switchLibThen(() => {
            const b = document.getElementById('baid');
            if (b) { b.open = true; try { b.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {} }
          });
          break;
        case 'lib-smart': switchLibThen(() => clickId('lrc-smart-new')); break;
        case 'lib-pano':
        case 'dev-pano': clickId('comp-pano-btn'); break;
        case 'lib-mexp':
        case 'dev-mexp': clickId('comp-mexp-btn'); break;
        case 'lib-hdr': clickId('lrc-hdr-open'); break;
        case 'lib-story': switchLibThen(() => clickId('pro-story-lib-btn')); break;
        case 'lib-tether': clickId('lrc-tether-open'); break;
        case 'lib-lrc26':
          if (typeof window.sgOpenLrc2026 === 'function') window.sgOpenLrc2026('plugin');
          break;

        case 'dev-core':
          collapseSpecializedSections();
          if (typeof window.setMod === 'function') window.setMod('dev');
          break;
        case 'dev-scopes': openFocusedDevelopSection('lrc-sec-scopes'); break;
        case 'dev-cg': openFocusedDevelopSection('lrc-sec-cg'); break;
        case 'dev-pc': openFocusedDevelopSection('lrc-sec-pc'); break;
        case 'dev-cal': openFocusedDevelopSection('lrc-sec-cal'); break;
        case 'dev-optics': openFocusedDevelopSection('pro-sec-optics'); break;
        case 'dev-director': openFocusedDevelopSection('pro-sec-director'); break;
        case 'dev-privacy': openFocusedDevelopSection('pro-sec-privacy'); break;
        case 'dev-restore': openFocusedDevelopSection('rzd'); break;
        case 'dev-upscale': openFocusedDevelopSection('upd'); break;
        case 'dev-diag':
          openFocusedDevelopSection('pro-sec-director');
          setTimeout(() => clickId('pro-diag-btn'), 40);
          break;
        case 'dev-lensba':
          if (typeof window.setMod === 'function' && (typeof mod === 'undefined' || mod !== 'dev')) window.setMod('dev');
          if (window.sgLensOverlay && typeof window.sgLensOverlay.toggle === 'function') window.sgLensOverlay.toggle();
          else clickId('lens-ba-btn');
          break;
        case 'dev-smartselect':
          if (typeof window.setMod === 'function' && (typeof mod === 'undefined' || mod !== 'dev')) window.setMod('dev');
          if (window.sgSmartSelect && typeof window.sgSmartSelect.open === 'function') window.sgSmartSelect.open();
          break;
        case 'dev-lrc26':
          if (typeof window.sgOpenLrc2026 === 'function') window.sgOpenLrc2026('xmp');
          break;
      }
    }

    ddHost.querySelectorAll('.lrc-dd-item[data-act]').forEach((btn) => {
      btn.onclick = () => runMenuAction(btn.dataset.act);
    });

    document.addEventListener('pointerdown', (e) => {
      if (!openMenuKey) return;
      if (ddHost.contains(e.target) || tLBtn.contains(e.target) || tDBtn.contains(e.target)) return;
      closeAllMenus();
    }, true);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && openMenuKey) closeAllMenus();
    }, true);
    window.addEventListener('resize', () => {
      if (openMenuKey === 'lib') positionMenu(libMenu, tLBtn);
      else if (openMenuKey === 'dev') positionMenu(devMenu, tDBtn);
    });
  })();

  loadLrcMeta();
  loadSmartColls();
  window.addEventListener('sg:studio-unlocked', () => {
    loadLrcMeta();
    loadSmartColls();
  });
})();

