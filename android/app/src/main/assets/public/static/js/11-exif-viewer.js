/* ShutterGlass client extension: <exif-metadata-viewer> Web Component */
(() => {
  'use strict';

  const CURATED_LENS_RULES = [
    { id: 'canon_rf_24_70', maker: 'Canon', match: ['24-70', 'rf24-70', 'ef24-70'], label: 'Canon 24-70mm f/2.8' },
    { id: 'canon_rf_50_12', maker: 'Canon', match: ['50mm', 'rf50', 'ef50'], label: 'Canon 50mm Prime' },
    { id: 'sony_fe_24_70', maker: 'Sony', match: ['fe 24-70', 'gm', 'sel2470'], label: 'Sony FE 24-70mm GM' },
    { id: 'sony_fe_16_35', maker: 'Sony', match: ['16-35', '12-24', '14mm', '20mm'], label: 'Ultra-Wide Rectilinear' },
    { id: 'nikon_z_24_70', maker: 'Nikon', match: ['nikkor z 24-70', '24-120', '24-200'], label: 'Nikkor Z Standard Zoom' },
    { id: 'fuji_xf_18_55', maker: 'Fujifilm', match: ['xf18-55', 'xf16-55', 'xf23', 'xf35', 'xf50', 'xf56', 'xf16', 'xf80', 'xf10-24'], label: 'Fujifilm XF Optics' },
    { id: 'sigma_art_35', maker: 'Sigma', match: ['sigma', '35mm', '85mm'], label: 'Sigma Art Prime' },
    { id: 'iphone_wide', maker: 'Apple', match: ['iphone', 'main camera', 'triple camera'], label: 'iPhone Computational Wide' },
  ];

  function firstNonEmpty() {
    for (let i = 0; i < arguments.length; i++) {
      const v = arguments[i];
      if (v !== null && v !== undefined && String(v).trim() !== '') return v;
    }
    return null;
  }

  function formatIso(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return '—';
      const num = Number(trimmed.replace(/^ISO\s*/i, ''));
      if (Number.isFinite(num) && num > 0) return 'ISO ' + Math.round(num);
      return trimmed;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return '—';
    return 'ISO ' + Math.round(num);
  }

  function formatShutterSpeed(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return '—';
      if (trimmed.includes('/')) {
        return /\bs$/i.test(trimmed) ? trimmed : trimmed + ' s';
      }
      const parsed = Number(trimmed.replace(/\s*s$/i, ''));
      if (!Number.isFinite(parsed) || parsed <= 0) return trimmed;
      value = parsed;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return '—';
    if (num >= 1) {
      return Math.round(num * 10) / 10 + ' s';
    }
    const denom = Math.round(1 / num);
    if (denom >= 2 && Math.abs(1 / denom - num) / num < 0.08) {
      return '1/' + denom + ' s';
    }
    return Number(num.toFixed(2)) + ' s';
  }

  function formatAperture(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return '—';
      if (/^f\//i.test(trimmed)) return 'f/' + trimmed.slice(2);
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed) || parsed <= 0) return trimmed;
      value = parsed;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return '—';
    return 'f/' + Math.round(num * 10) / 10;
  }

  function formatFocalLength(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return '—';
      if (/mm$/i.test(trimmed)) return trimmed;
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed) || parsed <= 0) return trimmed;
      value = parsed;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return '—';
    return Math.round(num) + ' mm';
  }

  function formatTakenDate(value) {
    if (value === null || value === undefined) return '—';
    const str = String(value).trim();
    return str ? str.replace('T', ' ') : '—';
  }

  function formatCalibrationMetric(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return null;
      const parsed = Number(trimmed.replace(/%$/, ''));
      if (!Number.isFinite(parsed)) return trimmed;
      value = parsed;
    }
    const num = Number(value);
    if (!Number.isFinite(num)) return null;
    const pct = Math.abs(num) <= 2 ? Math.round(num * 100) : Math.round(num);
    return (pct > 0 ? '+' : '') + pct + '%';
  }

  function matchRecognizedLens(camera, lens, cameraProfile) {
    const camStr = String(camera || '').trim().toLowerCase();
    const lensStr = String(lens || '').trim().toLowerCase();
    const lensCompact = lensStr.replace(/\s+/g, '');

    if (cameraProfile && lensStr) {
      const entries = []
        .concat(Array.isArray(cameraProfile.lens_profiles) ? cameraProfile.lens_profiles : [])
        .concat(Array.isArray(cameraProfile.lenses) ? cameraProfile.lenses : []);
      for (const item of entries) {
        if (typeof item === 'string') {
          const t = item.trim().toLowerCase();
          if (t && (lensStr.includes(t) || lensCompact.includes(t.replace(/\s+/g, '')))) {
            return { label: (cameraProfile.camera || camera || 'Camera') + ' \u00b7 ' + item.trim() };
          }
        } else if (item && typeof item === 'object') {
          const tokens = []
            .concat(Array.isArray(item.match) ? item.match : [])
            .concat(item.lens ? [item.lens] : [])
            .concat(item.label ? [item.label] : [])
            .map((t) => String(t).trim().toLowerCase())
            .filter(Boolean);
          if (tokens.some((t) => lensStr.includes(t) || lensCompact.includes(t.replace(/\s+/g, '')))) {
            return { label: item.label || item.lens || 'Camera Lens Profile' };
          }
        }
      }
    }

    const hay = (camStr + ' ' + lensStr).trim();
    const hayCompact = hay.replace(/\s+/g, '');
    const hasToken = (m) => hay.includes(m) || hayCompact.includes(m.replace(/\s+/g, ''));
    const hasLensOrPhoneMatch = (p) =>
      p.match.some((m) => {
        const mc = m.replace(/\s+/g, '');
        if (lensStr && (lensStr.includes(m) || lensCompact.includes(mc))) return true;
        return p.maker === 'Apple' && (camStr.includes(m) || hayCompact.includes(mc));
      });

    for (const p of CURATED_LENS_RULES) {
      if (hasToken(p.maker.toLowerCase()) && hasLensOrPhoneMatch(p)) return p;
    }
    for (const p of CURATED_LENS_RULES) {
      if (hasLensOrPhoneMatch(p)) return p;
    }
    return null;
  }

  const CUSTOM_LENS_STORAGE_KEY = 'sg.customLensProfiles';

  function normalizeLensKey(lensModel) {
    return String(lensModel || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function loadCustomLensProfilesFromState() {
    if (typeof window !== 'undefined' && window.CUSTOM_LENS_PROFILES && typeof window.CUSTOM_LENS_PROFILES === 'object') {
      return window.CUSTOM_LENS_PROFILES;
    }
    let map = {};
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_LENS_STORAGE_KEY) || '{}');
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        map = raw;
      }
    } catch (_) {}
    if (typeof window !== 'undefined') {
      window.CUSTOM_LENS_PROFILES = map;
    }
    return map;
  }

  function persistCustomLensProfilesToState(map) {
    if (typeof window !== 'undefined') {
      window.CUSTOM_LENS_PROFILES = map;
      window.sgLensState = {
        ...(window.sgLensState || {}),
        selectedLensModel: window.selectedLensModel || null,
        customLensProfiles: map,
      };
    }
    try {
      localStorage.setItem(CUSTOM_LENS_STORAGE_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function readXmlTag(xml, names) {
    for (const tag of names) {
      const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const attrRe = new RegExp(escaped + '\\s*=\\s*["\']([^"\']+)["\']', 'i');
      const attrMatch = xml.match(attrRe);
      if (attrMatch && attrMatch[1].trim()) return attrMatch[1].trim();

      const elemRe = new RegExp('<(?:[\\w.-]+:)?' + escaped.replace(/^[\\w.-]+:/, '') + '[^>]*>([^<]+)</(?:[\\w.-]+:)?' + escaped.replace(/^[\\w.-]+:/, '') + '>', 'i');
      const elemMatch = xml.match(elemRe);
      if (elemMatch && elemMatch[1].trim()) return elemMatch[1].trim();
    }
    return null;
  }

  function parseCustomLensProfile(filename, rawContent, sizeBytes) {
    const nameStr = String(filename || 'custom.lcp').trim() || 'custom.lcp';
    const text = String(rawContent || '');
    if (!text.trim()) {
      throw new Error('Selected lens profile file is empty.');
    }

    const stem = nameStr.replace(/\.[^.]+$/, '');
    const lowerName = nameStr.toLowerCase();

    if (lowerName.endsWith('.json') || text.trim().startsWith('{')) {
      let jsonObj;
      try {
        jsonObj = JSON.parse(text);
      } catch (_) {
        throw new Error('Invalid JSON lens profile file.');
      }
      const distVal = firstNonEmpty(jsonObj.distortion, jsonObj.dsx);
      const caVal = firstNonEmpty(jsonObj.chromaticAberration, jsonObj.ca);
      const vgVal = firstNonEmpty(jsonObj.vignetting, jsonObj.vg);
      return {
        filename: nameStr,
        format: 'json',
        profileName: String(firstNonEmpty(jsonObj.profileName, jsonObj.label, jsonObj.name, stem)),
        source: 'Custom Profile',
        lensMake: firstNonEmpty(jsonObj.lensMake, jsonObj.maker),
        lensSpecification: firstNonEmpty(jsonObj.lensSpecification, jsonObj.lens),
        distortion: distVal !== null ? formatCalibrationMetric(distVal) : null,
        chromaticAberration: caVal !== null ? formatCalibrationMetric(caVal) : null,
        vignetting: vgVal !== null ? formatCalibrationMetric(vgVal) : null,
        dsx: Number.isFinite(Number(distVal)) ? Number(distVal) : 0,
        ca: Number.isFinite(Number(caVal)) ? Number(caVal) : 0,
        vg: Number.isFinite(Number(vgVal)) ? Number(vgVal) : 0,
        sizeBytes: typeof sizeBytes === 'number' ? sizeBytes : text.length,
        uploadedAt: new Date().toISOString(),
        custom: true,
      };
    }

    // Parse Adobe .lcp / XML camera lens profile metadata & coefficients
    const profileName =
      readXmlTag(text, ['stCamera:LensProfileName', 'crs:LensProfileName', 'stCamera:LensPrettyName', 'stCamera:Lens', 'LensProfileName', 'LensPrettyName']) ||
      stem;
    const lensMake = readXmlTag(text, ['stCamera:Make', 'tiff:Make', 'Make']);
    const lensSpec = readXmlTag(text, ['stCamera:Lens', 'stCamera:LensPrettyName', 'aux:Lens', 'Lens']);
    const distRaw = readXmlTag(text, ['stCamera:RadialDistortParam1', 'RadialDistortParam1', 'crs:LensManualDistortionAmount']);
    const vigRaw = readXmlTag(text, ['stCamera:VignetteAmount', 'VignetteAmount', 'stCamera:VignetteMidpoint']);
    const caRaw = readXmlTag(text, ['stCamera:ScaleFactor', 'stCamera:ChromaticAberration', 'crs:ChromaticAberrationR']);

    const distNum = distRaw !== null && Number.isFinite(Number(distRaw)) ? Number(distRaw) : null;
    const vigNum = vigRaw !== null && Number.isFinite(Number(vigRaw)) ? Number(vigRaw) : null;
    const caNum = caRaw !== null && Number.isFinite(Number(caRaw)) ? Number(caRaw) : null;

    return {
      filename: nameStr,
      format: lowerName.endsWith('.xml') ? 'xml' : 'lcp',
      profileName: String(profileName).trim(),
      source: 'Custom .LCP',
      lensMake: lensMake ? String(lensMake).trim() : null,
      lensSpecification: lensSpec ? String(lensSpec).trim() : null,
      distortion: distNum !== null ? formatCalibrationMetric(distNum) : null,
      chromaticAberration: caNum !== null ? formatCalibrationMetric(caNum) : null,
      vignetting: vigNum !== null ? formatCalibrationMetric(vigNum) : null,
      dsx: distNum !== null ? distNum : 0,
      ca: caNum !== null ? caNum : 0,
      vg: vigNum !== null ? vigNum : 0,
      sizeBytes: typeof sizeBytes === 'number' ? sizeBytes : text.length,
      uploadedAt: new Date().toISOString(),
      custom: true,
    };
  }

  function extractExifView(photo, customProfilesMap) {
    if (!photo || typeof photo !== 'object') {
      return {
        hasSelection: false,
        hasExif: false,
        filename: '',
        iso: '—',
        shutterSpeed: '—',
        aperture: '—',
        lens: '—',
        cameraModel: '—',
        focalLength: '—',
        taken: '—',
        calibration: { hasCalibrationData: false },
        lensCorrectionProfileAvailable: false,
        recognizedProfileName: null,
        selectedLensModel: null,
        associationKey: null,
        customLensProfile: null,
      };
    }

    const exif = photo.exif && typeof photo.exif === 'object' ? photo.exif : {};
    const nestedCalib =
      (exif.lensCalibration && typeof exif.lensCalibration === 'object' && exif.lensCalibration) ||
      (exif.calibration && typeof exif.calibration === 'object' && exif.calibration) ||
      (exif.lensCorrection && typeof exif.lensCorrection === 'object' && exif.lensCorrection) ||
      (exif.lensCalib && typeof exif.lensCalib === 'object' && exif.lensCalib) ||
      {};

    let modelVal = null;
    if (exif.cameraModel) modelVal = exif.cameraModel;
    else if (exif.camera) modelVal = exif.camera;
    else if (exif.make && exif.model) {
      modelVal = String(exif.model).toLowerCase().startsWith(String(exif.make).toLowerCase())
        ? exif.model
        : exif.make + ' ' + exif.model;
    } else if (exif.model) {
      modelVal = exif.model;
    } else if (photo.camera) {
      modelVal = photo.camera;
    }

    const rawLens = firstNonEmpty(exif.lens, exif.lensModel, photo.lens, photo.lensModel);
    const rawAperture = firstNonEmpty(exif.aperture, exif.fnum, exif.fNumber, photo.fnum);
    const rawShutter = firstNonEmpty(exif.shutterSpeed, exif.shutter, exif.exposureTime, photo.shutter);
    const rawIso = firstNonEmpty(exif.iso, photo.iso);
    const rawFocal = firstNonEmpty(exif.focalLength, exif.focal, photo.focal);
    const rawTaken = firstNonEmpty(exif.taken, exif.dateTimeOriginal, photo.taken);

    const cameraModel = modelVal ? String(modelVal).trim() : '—';
    const lens = rawLens ? String(rawLens).trim() : '—';
    const aperture = formatAperture(rawAperture);
    const shutterSpeed = formatShutterSpeed(rawShutter);
    const iso = formatIso(rawIso);
    const focalLength = formatFocalLength(rawFocal);
    const taken = formatTakenDate(rawTaken);

    const activeProfiles = customProfilesMap || loadCustomLensProfilesFromState();
    const stateLens = typeof window !== 'undefined' && window.selectedLensModel ? String(window.selectedLensModel).trim() : '';
    const selectedLensModel = lens !== '—' ? lens : (stateLens || null);
    const associationKey = selectedLensModel
      ? normalizeLensKey(selectedLensModel)
      : 'photo:' + String(photo.id != null ? photo.id : (photo.filename || 'selected'));
    const customLensProfile =
      (activeProfiles && activeProfiles[associationKey]) ||
      (photo.customLensProfile && typeof photo.customLensProfile === 'object' ? photo.customLensProfile : null);

    const profileNameRaw = firstNonEmpty(nestedCalib.profileName, nestedCalib.name, nestedCalib.label, exif.lensProfileName);
    const distortion = formatCalibrationMetric(firstNonEmpty(nestedCalib.distortion, nestedCalib.dsx, exif.distortion, exif.lensDistortion));
    const chromaticAberration = formatCalibrationMetric(firstNonEmpty(nestedCalib.chromaticAberration, nestedCalib.chromatic_aberration, nestedCalib.ca, exif.chromaticAberration, exif.lensCa, exif.ca));
    const vignetting = formatCalibrationMetric(firstNonEmpty(nestedCalib.vignetting, nestedCalib.vg, exif.vignetting, exif.lensVignetting, exif.vg));
    const lensMake = firstNonEmpty(nestedCalib.lensMake, exif.lensMake);
    const lensSpecification = firstNonEmpty(nestedCalib.lensSpecification, nestedCalib.lensInfo, exif.lensSpecification, exif.lensInfo);
    const lensSerialNumber = firstNonEmpty(nestedCalib.lensSerialNumber, nestedCalib.lensSerial, exif.lensSerialNumber, exif.lensSerial);
    const focal35Raw = firstNonEmpty(nestedCalib.focalLength35mm, exif.focalLength35mm);
    const focal35Fmt = focal35Raw != null ? formatFocalLength(focal35Raw) : '—';
    const focalLength35mm = focal35Fmt !== '—' ? focal35Fmt + ' (35mm eq)' : null;

    const hasCalibrationData = Boolean(
      profileNameRaw || distortion || chromaticAberration || vignetting || lensMake || lensSpecification || lensSerialNumber || focalLength35mm,
    );

    const calibration = {
      hasCalibrationData,
      source: nestedCalib.source ? String(nestedCalib.source) : hasCalibrationData ? 'EXIF' : null,
      profileName: profileNameRaw ? String(profileNameRaw).trim() : null,
      distortion,
      chromaticAberration,
      vignetting,
      lensMake: lensMake ? String(lensMake).trim() : null,
      lensSpecification: lensSpecification ? String(lensSpecification).trim() : null,
      lensSerialNumber: lensSerialNumber ? String(lensSerialNumber).trim() : null,
      focalLength35mm,
    };

    const serverRecognized = exif.recognizedProfile || photo.lensProfile || null;
    const clientRecognized = !serverRecognized && !hasCalibrationData
      ? matchRecognizedLens(cameraModel === '—' ? null : cameraModel, lens === '—' ? null : lens, photo.cameraProfile || null)
      : null;
    const matchedProfile = serverRecognized || clientRecognized;
    const lensCorrectionProfileAvailable = Boolean(!hasCalibrationData && (matchedProfile || (photo.lensProfileAvailable && lens !== '—')));

    const hasExif = [cameraModel, lens, aperture, shutterSpeed, iso, focalLength].some((v) => v !== '—') || hasCalibrationData;

    return {
      hasSelection: true,
      hasExif,
      filename: String(photo.filename || (photo.id != null ? 'Photo #' + photo.id : 'Selected photo')),
      iso,
      shutterSpeed,
      aperture,
      lens,
      cameraModel,
      focalLength,
      taken,
      calibration,
      lensCorrectionProfileAvailable,
      recognizedProfileName: lensCorrectionProfileAvailable ? (matchedProfile && matchedProfile.label) || null : null,
      selectedLensModel,
      associationKey,
      customLensProfile,
    };
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function createCheckSvg() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const c = document.createElementNS(svgNS, 'circle');
    c.setAttribute('cx', '12');
    c.setAttribute('cy', '12');
    c.setAttribute('r', '10');
    const p = document.createElementNS(svgNS, 'path');
    p.setAttribute('d', 'm9 12 2 2 4-4');
    svg.appendChild(c);
    svg.appendChild(p);
    return svg;
  }

  function readUploadedFileText(file) {
    if (file && typeof file.text === 'function') {
      return file.text();
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected file.'));
      reader.readAsText(file);
    });
  }

  const SUPPORTED_LCP_EXT_RE = /\.(lcp|xml|json)$/i;

  function isSupportedLcpFile(file) {
    if (!file || !file.name) return false;
    return SUPPORTED_LCP_EXT_RE.test(String(file.name).trim());
  }

  class ExifMetadataViewer extends HTMLElement {
    constructor() {
      super();
      this._photo = null;
      this._selectedCount = 0;
      this._lcpMessage = '';
      this._lcpIsError = false;
      this._lensIdDraft = '';
      this._lensIdDirty = false;
      this._dragDepth = 0;
    }

    get photo() {
      return this._photo;
    }

    set photo(value) {
      this._photo = value || null;
      this._lcpMessage = '';
      this._lcpIsError = false;
      this._lensIdDirty = false;
      this._lensIdDraft = '';
      this.render();
    }

    setPhoto(photo, selectedCount) {
      const prevId = this._photo ? this._photo.id : null;
      const nextId = photo ? photo.id : null;
      if (prevId !== nextId) {
        this._lcpMessage = '';
        this._lcpIsError = false;
        this._lensIdDirty = false;
        this._lensIdDraft = '';
      }
      this._photo = photo || null;
      this._selectedCount = typeof selectedCount === 'number' ? selectedCount : (photo ? 1 : 0);
      if (typeof window !== 'undefined') {
        const photoLens = photo && ((photo.exif && (photo.exif.lens || photo.exif.lensModel)) || photo.lens || photo.lensModel);
        if (photoLens) {
          window.selectedLensModel = String(photoLens).trim();
        } else if (!photo) {
          window.selectedLensModel = null;
        }
      }
      this.render();
    }

    async associateCustomProfileFile(file, overrideLensModel, options) {
      if (!file) return null;
      if (!isSupportedLcpFile(file)) {
        throw new Error(`Unsupported file "${file.name}". Please drop or choose a .lcp, .xml, or .json file.`);
      }
      const customProfiles = loadCustomLensProfilesFromState();
      const view = extractExifView(this._photo, customProfiles);
      const rawText = await readUploadedFileText(file);
      const parsed = parseCustomLensProfile(file.name, rawText, file.size);
      const batchAutoId = Boolean(options && options.batchAutoId);

      const explicitId = (
        overrideLensModel !== undefined
          ? String(overrideLensModel || '').trim()
          : (this._lensIdDirty ? String(this._lensIdDraft || '').trim() : '')
      );

      const targetLens = String(
        batchAutoId
          ? firstNonEmpty(parsed.lensSpecification, parsed.profileName, file.name.replace(/\.[^.]+$/, ''), explicitId, view.selectedLensModel)
          : firstNonEmpty(
              explicitId,
              view.selectedLensModel,
              typeof window !== 'undefined' ? window.selectedLensModel : null,
              parsed.lensSpecification,
              parsed.profileName,
              view.filename,
            ) || 'Selected Lens',
      ).trim();

      const key = explicitId || batchAutoId || view.selectedLensModel || (typeof window !== 'undefined' && window.selectedLensModel) || parsed.lensSpecification || parsed.profileName
        ? normalizeLensKey(targetLens)
        : (view.associationKey || normalizeLensKey(targetLens));

      const entry = {
        ...parsed,
        lensKey: key,
        lensModel: targetLens,
      };

      const nextMap = { ...customProfiles, [key]: entry };
      if (typeof window !== 'undefined' && !batchAutoId) {
        window.selectedLensModel = targetLens;
      }
      persistCustomLensProfilesToState(nextMap);

      if (this._photo && typeof this._photo === 'object' && view.associationKey === key) {
        this._photo.customLensProfile = entry;
      }

      if (typeof fetch === 'function') {
        fetch('/api/lrc/lens-profiles/custom', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lensKey: key, lensModel: targetLens, filename: entry.filename, profile: entry }),
        }).catch(() => {});
      }

      if (!batchAutoId) {
        this._lensIdDraft = targetLens;
        this._lensIdDirty = false;
      }
      this._lcpMessage = `Registered "${entry.filename}" for lens identifier "${targetLens}".`;
      this._lcpIsError = false;
      this.dispatchEvent(
        new CustomEvent('lens-profile-associated', {
          detail: { lensKey: key, lensModel: targetLens, profile: entry, photoId: this._photo && this._photo.id },
          bubbles: true,
        }),
      );
      this.render();
      return entry;
    }

    async associateMultipleProfileFiles(fileList, overrideLensModel) {
      const files = Array.from(fileList || []).filter(Boolean);
      if (!files.length) return [];
      const registered = [];
      const errors = [];
      const batchAutoId = files.length > 1;
      for (const f of files) {
        try {
          const entry = await this.associateCustomProfileFile(
            f,
            batchAutoId ? undefined : overrideLensModel,
            { batchAutoId },
          );
          if (entry) registered.push(entry);
        } catch (err) {
          errors.push((err && err.message) || `Could not parse "${f.name}".`);
        }
      }
      if (files.length > 1 && registered.length > 0 && errors.length === 0) {
        this._lcpMessage = `Registered ${registered.length} .lcp profiles (${registered.map((e) => e.lensModel).join(', ')}).`;
        this._lcpIsError = false;
        this.render();
      } else if (errors.length > 0) {
        this._lcpMessage = errors.join(' ');
        this._lcpIsError = true;
        this.render();
      }
      return registered;
    }

    removeCustomProfile(key, lensLabel) {
      const customProfiles = { ...loadCustomLensProfilesFromState() };
      delete customProfiles[key];
      persistCustomLensProfilesToState(customProfiles);
      if (this._photo && typeof this._photo === 'object') {
        const view = extractExifView(this._photo, customProfiles);
        if (!view.customLensProfile) {
          delete this._photo.customLensProfile;
        }
      }
      if (typeof fetch === 'function' && key) {
        fetch('/api/lrc/lens-profiles/custom?lensKey=' + encodeURIComponent(key), { method: 'DELETE' }).catch(() => {});
      }
      this._lcpMessage = `Removed custom profile for ${lensLabel || key}.`;
      this._lcpIsError = false;
      this.dispatchEvent(
        new CustomEvent('lens-profile-removed', {
          detail: { lensKey: key, lensModel: lensLabel },
          bubbles: true,
        }),
      );
      this.render();
    }

    connectedCallback() {
      if (!this.getAttribute('role')) this.setAttribute('role', 'region');
      if (!this.getAttribute('aria-label')) this.setAttribute('aria-label', 'EXIF Camera Metadata');
      this.render();
    }

    renderLcpManagementSection(data, customProfiles) {
      const lcpBox = el('div', 'exif-lcp-box exif-lcp-mgmt');
      lcpBox.setAttribute('data-testid', 'exif-lcp-management');

      const entries = Object.entries(customProfiles || {})
        .filter((pair) => pair[1] && typeof pair[1] === 'object')
        .map(([k, v]) => ({ key: k, ...v }))
        .sort((a, b) => String(a.lensModel || a.key).localeCompare(String(b.lensModel || b.key)));

      const lcpHdr = el('div', 'exif-lcp-hdr');
      lcpHdr.appendChild(el('span', 'exif-lcp-title', 'LCP Profile Management'));
      const countEl = el('span', 'exif-lcp-count', `${entries.length} registered`);
      countEl.setAttribute('data-testid', 'exif-lcp-count');
      lcpHdr.appendChild(countEl);
      lcpBox.appendChild(lcpHdr);

      if (data.hasSelection && data.customLensProfile) {
        const cp = data.customLensProfile;
        const assigned = el('div', 'exif-lcp-assigned');
        assigned.setAttribute('data-testid', 'exif-lcp-assigned');

        const topRow = el('div', 'exif-lcp-assigned-top');
        const pname = el('span', 'exif-lcp-name', cp.profileName || cp.filename);
        pname.setAttribute('data-exif-field', 'custom-lcp-name');
        pname.title = cp.profileName || cp.filename;
        topRow.appendChild(pname);

        const rmBtn = el('button', 'exif-lcp-remove', 'Remove');
        rmBtn.type = 'button';
        rmBtn.setAttribute('data-testid', 'exif-lcp-remove');
        rmBtn.onclick = () => this.removeCustomProfile(data.associationKey, data.selectedLensModel || data.filename);
        topRow.appendChild(rmBtn);
        assigned.appendChild(topRow);

        const parts = [];
        if (cp.filename) parts.push(cp.filename);
        if (cp.distortion) parts.push('Dist ' + cp.distortion);
        if (cp.chromaticAberration) parts.push('CA ' + cp.chromaticAberration);
        if (cp.vignetting) parts.push('Vig ' + cp.vignetting);
        const metaLine = el('div', 'exif-lcp-meta', parts.join(' \u00b7 ') || 'Associated in app state');
        metaLine.setAttribute('data-exif-field', 'custom-lcp-meta');
        metaLine.title = metaLine.textContent;
        assigned.appendChild(metaLine);
        lcpBox.appendChild(assigned);
      }

      // Lens identifier target field for .lcp registration
      const idGroup = el('div', 'exif-lcp-id-group');
      const idLabel = el('label', 'exif-lcp-id-label');
      idLabel.setAttribute('for', 'exif-lcp-lens-id-input');
      idLabel.textContent = 'Register for lens identifier';
      idGroup.appendChild(idLabel);

      const idInput = document.createElement('input');
      idInput.type = 'text';
      idInput.id = 'exif-lcp-lens-id-input';
      idInput.className = 'exif-lcp-id-input';
      idInput.placeholder = 'e.g. Canon RF 24-70mm f/2.8L';
      idInput.setAttribute('data-testid', 'exif-lcp-lens-id-input');
      idInput.setAttribute('aria-label', 'Lens identifier for LCP registration');
      const resolvedDefaultId = this._lensIdDirty
        ? this._lensIdDraft
        : (data.selectedLensModel || this._lensIdDraft || '');
      idInput.value = resolvedDefaultId;
      idInput.oninput = () => {
        this._lensIdDraft = idInput.value;
        this._lensIdDirty = true;
      };
      idGroup.appendChild(idInput);
      lcpBox.appendChild(idGroup);

      // Drag-and-drop .lcp registration dropzone + file picker fallback
      const dropzone = el('div', 'exif-lcp-dropzone');
      dropzone.setAttribute('data-testid', 'exif-lcp-dropzone');
      dropzone.setAttribute('data-drag-active', 'false');
      dropzone.setAttribute('role', 'region');
      dropzone.setAttribute('aria-label', 'Drag and drop .lcp files to register lens profiles');

      const dropHint = el('div', 'exif-lcp-drop-hint');
      dropHint.appendChild(el('strong', 'exif-lcp-drop-title', 'Drag & drop .lcp file here'));
      dropHint.appendChild(el('span', 'exif-lcp-drop-sub', 'Registers optical distortion, CA & vignette for the lens identifier above'));
      dropzone.appendChild(dropHint);

      const uploadRow = el('div', 'exif-lcp-upload-row');
      uploadRow.setAttribute('data-testid', 'exif-lcp-upload');
      const label = el(
        'label',
        'exif-lcp-label',
        'Or choose .lcp / .xml / .json file',
      );
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.className = 'exif-lcp-input';
      fileInput.accept = '.lcp,.xml,.json';
      fileInput.multiple = true;
      fileInput.setAttribute('data-testid', 'exif-lcp-file-input');
      fileInput.setAttribute('aria-label', 'Upload custom lens correction profile (.lcp)');
      fileInput.onchange = async (ev) => {
        const files = ev.target && ev.target.files;
        if (!files || !files.length) return;
        const targetId = idInput.value.trim();
        await this.associateMultipleProfileFiles(files, targetId || undefined);
        fileInput.value = '';
      };
      label.appendChild(fileInput);
      uploadRow.appendChild(label);
      dropzone.appendChild(uploadRow);

      dropzone.addEventListener('dragenter', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this._dragDepth += 1;
        dropzone.classList.add('is-dragover');
        dropzone.setAttribute('data-drag-active', 'true');
      });
      dropzone.addEventListener('dragover', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
        dropzone.classList.add('is-dragover');
        dropzone.setAttribute('data-drag-active', 'true');
      });
      dropzone.addEventListener('dragleave', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this._dragDepth = Math.max(0, this._dragDepth - 1);
        if (this._dragDepth === 0) {
          dropzone.classList.remove('is-dragover');
          dropzone.setAttribute('data-drag-active', 'false');
        }
      });
      dropzone.addEventListener('drop', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this._dragDepth = 0;
        dropzone.classList.remove('is-dragover');
        dropzone.setAttribute('data-drag-active', 'false');
        const files = ev.dataTransfer && ev.dataTransfer.files;
        if (!files || !files.length) return;
        const targetId = idInput.value.trim();
        await this.associateMultipleProfileFiles(files, targetId || undefined);
      });

      lcpBox.appendChild(dropzone);

      if (this._lcpMessage) {
        const stEl = el('p', 'exif-lcp-status' + (this._lcpIsError ? ' is-error' : ''), this._lcpMessage);
        stEl.setAttribute('data-exif-field', 'lcp-status');
        stEl.setAttribute('data-testid', 'exif-lcp-status');
        lcpBox.appendChild(stEl);
      }

      // Registered LCP profiles directory keyed by lens identifier
      const listWrap = el('div', 'exif-lcp-list');
      listWrap.setAttribute('data-testid', 'exif-lcp-list');
      if (!entries.length) {
        const emptyEl = el('p', 'exif-lcp-empty', 'No custom .lcp profiles registered yet.');
        emptyEl.setAttribute('data-testid', 'exif-lcp-empty');
        listWrap.appendChild(emptyEl);
      } else {
        for (const item of entries) {
          const row = el('div', 'exif-lcp-item');
          row.setAttribute('data-testid', 'exif-lcp-item');
          row.setAttribute('data-lens-key', item.key);

          const rowTop = el('div', 'exif-lcp-item-top');
          const idBadge = el('span', 'exif-lcp-item-id', item.lensModel || item.key);
          idBadge.setAttribute('data-exif-field', 'lcp-item-lens');
          idBadge.title = item.lensModel || item.key;
          rowTop.appendChild(idBadge);

          const actions = el('div', 'exif-lcp-item-actions');
          if (data.hasSelection && data.associationKey === item.key) {
            const actPill = el('span', 'exif-lcp-active-tag', 'Active');
            actPill.setAttribute('data-testid', 'exif-lcp-item-active');
            actions.appendChild(actPill);
          }
          const delBtn = el('button', 'exif-lcp-remove', 'Remove');
          delBtn.type = 'button';
          delBtn.setAttribute('data-testid', 'exif-lcp-item-remove');
          delBtn.setAttribute('aria-label', `Remove LCP profile for ${item.lensModel || item.key}`);
          delBtn.onclick = () => this.removeCustomProfile(item.key, item.lensModel || item.key);
          actions.appendChild(delBtn);

          rowTop.appendChild(actions);
          row.appendChild(rowTop);

          const metaBits = [];
          if (item.profileName && item.profileName !== item.filename) metaBits.push(item.profileName);
          if (item.filename) metaBits.push(item.filename);
          if (item.distortion) metaBits.push('Dist ' + item.distortion);
          if (item.vignetting) metaBits.push('Vig ' + item.vignetting);
          if (item.chromaticAberration) metaBits.push('CA ' + item.chromaticAberration);
          const itemMeta = el('div', 'exif-lcp-item-meta', metaBits.join(' \u00b7 ') || 'Custom .lcp profile');
          itemMeta.setAttribute('data-exif-field', 'lcp-item-meta');
          itemMeta.title = itemMeta.textContent;
          row.appendChild(itemMeta);

          listWrap.appendChild(row);
        }
      }
      lcpBox.appendChild(listWrap);

      return lcpBox;
    }

    render() {
      const customProfiles = loadCustomLensProfilesFromState();
      const data = extractExifView(this._photo, customProfiles);
      const state = !data.hasSelection ? 'empty' : data.hasExif ? 'ready' : 'no-exif';
      const lensStatus = data.customLensProfile
        ? 'custom-associated'
        : data.calibration.hasCalibrationData
          ? 'calibrated'
          : data.lensCorrectionProfileAvailable
            ? 'profile-available'
            : 'none';
      this.dataset.exifState = state;
      this.dataset.exifLensStatus = lensStatus;
      this.dataset.exifCustomProfile = data.customLensProfile ? 'associated' : 'none';
      this.dataset.exifSelectedLens = data.selectedLensModel || '';
      this.textContent = '';

      const hdr = el('div', 'exif-hdr');
      hdr.appendChild(el('span', 'exif-title', 'Camera & EXIF'));
      if (data.hasSelection) {
        const fileLabel = this._selectedCount > 1
          ? data.filename + ' (+' + (this._selectedCount - 1) + ')'
          : data.filename;
        const fn = el('span', 'exif-file', fileLabel);
        fn.title = data.filename;
        fn.setAttribute('data-exif-field', 'filename');
        hdr.appendChild(fn);
      }
      this.appendChild(hdr);

      if (!data.hasSelection) {
        this.appendChild(
          el(
            'p',
            'exif-empty',
            'Select a photo in the Library to inspect its ISO, shutter speed, aperture, lens, and camera model.',
          ),
        );
        this.appendChild(this.renderLcpManagementSection(data, customProfiles));
        return;
      }

      const triad = el('dl', 'exif-triad');
      const triadItems = [
        ['ISO', data.iso, 'iso'],
        ['Shutter', data.shutterSpeed, 'shutter'],
        ['Aperture', data.aperture, 'aperture'],
      ];
      for (const item of triadItems) {
        const stat = el('div', 'exif-stat');
        stat.appendChild(el('dt', 'exif-stat-k', item[0]));
        const val = el(
          'dd',
          'exif-stat-v' + (item[1] === '—' ? ' is-missing' : ''),
          item[1],
        );
        val.setAttribute('data-exif-field', item[2]);
        val.title = item[1];
        stat.appendChild(val);
        triad.appendChild(stat);
      }
      this.appendChild(triad);

      const rows = el('dl', 'exif-rows');
      const specRows = [
        ['Camera', data.cameraModel, 'camera', false],
        ['Lens', data.lens, 'lens', false],
      ];
      if (data.focalLength !== '—') {
        specRows.push(['Focal', data.focalLength, 'focal', true]);
      }
      if (data.taken !== '—') {
        specRows.push(['Captured', data.taken, 'taken', true]);
      }
      for (const r of specRows) {
        const row = el('div', 'exif-row');
        row.appendChild(el('dt', 'exif-row-k', r[0]));
        const val = el(
          'dd',
          'exif-row-v' + (r[3] ? ' is-mono' : '') + (r[1] === '—' ? ' is-missing' : ''),
          r[1],
        );
        val.setAttribute('data-exif-field', r[2]);
        val.title = r[1];
        row.appendChild(val);
        rows.appendChild(row);
      }
      this.appendChild(rows);

      if (data.calibration.hasCalibrationData) {
        const c = data.calibration;
        const calibBox = el('div', 'exif-calib-box');
        calibBox.setAttribute('data-testid', 'exif-lens-calibration');
        const chdr = el('div', 'exif-calib-hdr');
        chdr.appendChild(el('span', 'exif-calib-title', 'Lens Calibration'));
        if (c.source) chdr.appendChild(el('span', 'exif-calib-src', c.source));
        calibBox.appendChild(chdr);

        const cRows = [];
        if (c.profileName) cRows.push(['Profile', c.profileName, 'calib-profile', false]);
        if (c.distortion) cRows.push(['Distortion', c.distortion, 'calib-distortion', true]);
        if (c.chromaticAberration) cRows.push(['Chrom. Aberr.', c.chromaticAberration, 'calib-ca', true]);
        if (c.vignetting) cRows.push(['Vignetting', c.vignetting, 'calib-vignetting', true]);
        if (c.lensSpecification) cRows.push(['Lens Spec', c.lensSpecification, 'calib-spec', true]);
        if (c.focalLength35mm) cRows.push(['35mm Eq.', c.focalLength35mm, 'calib-35mm', true]);
        if (c.lensMake) cRows.push(['Lens Make', c.lensMake, 'calib-make', false]);
        if (c.lensSerialNumber) cRows.push(['Serial No.', c.lensSerialNumber, 'calib-serial', true]);

        const clist = el('dl', 'exif-calib-rows');
        for (const cr of cRows) {
          const row = el('div', 'exif-row');
          row.appendChild(el('dt', 'exif-row-k', cr[0]));
          const val = el('dd', 'exif-row-v' + (cr[3] ? ' is-mono' : ''), cr[1]);
          val.setAttribute('data-exif-field', cr[2]);
          val.title = cr[1];
          row.appendChild(val);
          clist.appendChild(row);
        }
        calibBox.appendChild(clist);
        this.appendChild(calibBox);
      } else if (data.lensCorrectionProfileAvailable) {
        const pBox = el('div', 'exif-profile-box');
        const badge = el('div', 'exif-profile-badge');
        badge.setAttribute('data-testid', 'lens-profile-badge');
        badge.setAttribute('data-exif-field', 'lens-profile-badge');
        badge.appendChild(createCheckSvg());
        badge.appendChild(el('span', '', 'Lens correction profile available'));
        pBox.appendChild(badge);
        if (data.recognizedProfileName) {
          const sub = el('p', 'exif-profile-sub', 'Matched profile: ' + data.recognizedProfileName);
          sub.setAttribute('data-exif-field', 'recognized-profile-name');
          sub.title = data.recognizedProfileName;
          pBox.appendChild(sub);
        }
        this.appendChild(pBox);
      }

      this.appendChild(this.renderLcpManagementSection(data, customProfiles));

      if (!data.hasExif) {
        this.appendChild(
          el('p', 'exif-note', 'No embedded camera EXIF metadata found in this file.'),
        );
      }
    }
  }

  if (!customElements.get('exif-metadata-viewer')) {
    customElements.define('exif-metadata-viewer', ExifMetadataViewer);
  }

  function mountViewer() {
    const libPanel = document.querySelector('#p .libonly');
    if (!libPanel) return null;

    let viewer = document.getElementById('exif-metadata-viewer');
    if (!viewer) {
      viewer = document.createElement('exif-metadata-viewer');
      viewer.id = 'exif-metadata-viewer';
      viewer.setAttribute('data-testid', 'exif-metadata-viewer');

      const findHeader = Array.from(libPanel.children).find(
        (node) => node.tagName === 'B' && node.textContent && node.textContent.trim() === 'Find',
      );
      if (findHeader) {
        libPanel.insertBefore(viewer, findHeader);
      } else {
        const sortBox = document.getElementById('sort-panel-box');
        if (sortBox && sortBox.parentNode === libPanel) {
          libPanel.insertBefore(viewer, sortBox.nextSibling);
        } else {
          libPanel.insertBefore(viewer, libPanel.firstChild);
        }
      }
    }
    return viewer;
  }

  function syncViewer() {
    const viewer = mountViewer();
    if (!viewer) return;
    const list = typeof PH !== 'undefined' && Array.isArray(PH) ? PH : [];
    const activeId = typeof mod !== 'undefined' && mod === 'lib'
      ? (typeof selId !== 'undefined' ? selId : null)
      : ((typeof curId !== 'undefined' && curId != null ? curId : null) ?? (typeof selId !== 'undefined' ? selId : null));
    const activePhoto = activeId != null ? list.find((p) => p.id == activeId) || null : null;
    const count = typeof selSet !== 'undefined' && selSet && typeof selSet.size === 'number'
      ? selSet.size
      : (activePhoto ? 1 : 0);
    viewer.setPhoto(activePhoto, count);
  }

  async function hydrateCustomProfilesFromServer() {
    if (typeof fetch !== 'function') return;
    try {
      const r = await fetch('/api/lrc/lens-profiles/custom');
      if (!r.ok) return;
      const j = await r.json().catch(() => ({}));
      if (j && j.profiles && typeof j.profiles === 'object') {
        const merged = { ...loadCustomLensProfilesFromState(), ...j.profiles };
        persistCustomLensProfilesToState(merged);
        syncViewer();
      }
    } catch (_) {}
  }

  mountViewer();
  syncViewer();
  hydrateCustomProfilesFromServer();

  if (typeof window.mark === 'function') {
    const prevMark = window.mark;
    window.mark = function () {
      const res = prevMark.apply(this, arguments);
      syncViewer();
      return res;
    };
  }

  if (typeof window.refresh === 'function') {
    const prevRefresh = window.refresh;
    window.refresh = async function () {
      const res = await prevRefresh.apply(this, arguments);
      syncViewer();
      return res;
    };
  }

  window.parseCustomLensProfile = parseCustomLensProfile;
  window.syncExifMetadataViewer = syncViewer;
})();

