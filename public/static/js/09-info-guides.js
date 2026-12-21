/* ShutterGlass Photoshop-Style 2-Second Hover Feature Info & Real-Photo Auto-Looping Tooltips */
(() => {
  'use strict';

  const DWELL_MS = 2000;
  const MOVE_TOLERANCE_PX = 4;

  // Local real photography samples (preloaded once on boot — zero external URLs)
  const SAMPLE_PATHS = {
    portrait: '/assets/samples/portrait_studio.jpg',
    landscape: '/assets/samples/golden_landscape.jpg',
    night: '/assets/samples/night_street.jpg',
    arch: '/assets/samples/architecture_wide.jpg',
    pano: '/assets/samples/coastal_panorama.jpg',
  };

  const SAMPLE_IMGS = {};
  Object.entries(SAMPLE_PATHS).forEach(([key, src]) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    SAMPLE_IMGS[key] = img;
  });

  // Curated catalog of studio features that open 2-second Photoshop-style animated photo tooltips.
  const GUIDES = {
    // --- Top Nav Dropdowns & File Menu ---
    tL: {
      cat: 'Module',
      title: 'Library Catalog & Culling ▾',
      scene: 'library',
      sample: 'pano',
      key: 'G',
      desc: 'Browse shoots in Grid, 2-Up Compare, or Survey views, run AI File Sorter, find duplicates, and stitch panoramas.',
      tips: ['Click the Library ▾ caret (or click Library again when active) to open quick culling & merge tools.']
    },
    tD: {
      cat: 'Module',
      title: 'Develop Darkroom & Labs ▾',
      scene: 'exposure',
      sample: 'landscape',
      key: 'D',
      desc: 'Switch between your clean Lightroom Classic Develop rack and specialized AI, Optical Film, Scopes & Bridge labs.',
      tips: ['Click Develop ▾ to pin Scopes, Color Grading, Optical Lab, or Diagnostics without cluttering the sidebar.']
    },
    'sg-file-btn': {
      cat: 'Catalog',
      title: 'File, Import & Export Menu',
      scene: 'output',
      sample: 'pano',
      key: 'Ctrl+O',
      desc: 'Import JPEG/PNG/RAW photos, save full-resolution JPEG/16-bit TIFF/16-bit PNG masters, or export .XMP presets.',
      tips: ['Supports camera RAW demosaicing, sidecar .xmp export, and non-destructive virtual copies.']
    },

    // --- Pro Workspace Modules ---
    'lrc-tab-map': {
      cat: 'Module',
      title: 'Map GPS Cartography',
      scene: 'map',
      sample: 'pano',
      desc: 'Plot photos on Google Maps or the built-in Offline Vector Map, search locations, and trace trip routes.',
      tips: ['Select a photo and click anywhere on the map or a city preset to geotag it.', 'Turn on "Draw chronological trip path" to connect locations in shoot order.']
    },
    'lrc-tab-book': {
      cat: 'Module',
      title: 'Book Spread Designer',
      scene: 'output',
      sample: 'pano',
      desc: 'Arrange selected photos into multi-page 1-Up, 2-Up, or 4-Up photo book spreads ready for PDF printing.',
      tips: ['Switch paper color between Gallery White, Warm Ivory, or Obsidian Folio.', 'Click "Print / Export Book PDF" to save a clean vector layout PDF.']
    },
    'lrc-tab-slide': {
      cat: 'Module',
      title: 'Slideshow Player',
      scene: 'output',
      sample: 'landscape',
      desc: 'Play your catalog as a smooth cinematic slideshow with Ken Burns motion zoom and EXIF captions.',
      tips: ['Use Spacebar to Play/Pause and Left/Right arrows to step through slides.', 'Click Fullscreen Show to present cleanly without panels.']
    },
    'lrc-tab-print': {
      cat: 'Module',
      title: 'Print & Contact Sheets',
      scene: 'output',
      sample: 'arch',
      desc: 'Build customizable contact sheets with exact rows, columns, margins, paper sizes, and filenames.',
      tips: ['Choose US Letter or A4 Landscape/Portrait paper ratios.', 'Toggle "Print filenames" to proof sheets with clients.']
    },
    'lrc-tab-web': {
      cat: 'Module',
      title: 'Web Gallery Publisher',
      scene: 'output',
      sample: 'pano',
      desc: 'Generate a self-contained single-file HTML portfolio gallery with dark, light, or film themes.',
      tips: ['Downloads a single .html file with embedded optimized photos and EXIF metadata.']
    },

    // --- AI Chat, AI Settings, LrC Bridge & Lens Overlay ---
    cmtog: {
      cat: 'AI Chat',
      title: 'AI Chat Bar',
      scene: 'aichat',
      sample: 'landscape',
      key: 'Ctrl+K',
      desc: 'Describe any edit, lighting tweak, or library query in plain English using Local Keywords, Ollama LLMs, or Cloud Gemini/OpenAI.',
      tips: ['Switch providers anytime in AI Settings.', 'Try "golden hour warm glow, recover sky highlights" or "best portraits".']
    },
    'lens-ba-btn': {
      cat: 'Optics HUD',
      title: 'Lens Profile B/A Distortion Overlay',
      scene: 'lensba',
      sample: 'arch',
      key: 'Shift+L',
      desc: 'Projects a split barrel/pincushion distortion mesh and vignette contour grid right over the live viewport.',
      tips: ['Verify vertical architectural straightening and edge light falloff before exporting.']
    },
    'lrc26-bridge': {
      cat: 'Adobe Bridge',
      title: 'LrC 2026 Bridge & .XMP Sync',
      scene: 'output',
      sample: 'landscape',
      desc: 'Pair directly with Adobe Lightroom Classic 2026, sync catalog edits, and export compliant .xmp sidecar files.',
      tips: ['Use Library ▾ or Develop ▾ to open the Bridge or export instant Adobe Camera Raw .XMP sidecars.']
    },
    'lrc-tether-open': {
      cat: 'Tether & Disk',
      title: 'Tether, Watch Folders & Relinker',
      scene: 'library',
      sample: 'portrait',
      desc: 'Monitor local shoot folders for incoming frames, tether supported cameras, and repair moved catalog paths.',
      tips: ['Great for studio tethered shoots where new frames auto-import into your active collection.']
    },
    cmGenAction: {
      cat: 'Generative AI',
      title: 'Generative Removal, Sky & Relight',
      scene: 'aigen',
      sample: 'portrait',
      desc: 'Remove objects, replace backgrounds, swap skies, relight scenes, or extend canvas as safe non-destructive generated copies.',
      tips: ['Paint a brush mask over the region you want to alter or let Auto Detect isolate the subject.']
    },
    cmx: {
      cat: 'Look Match',
      title: 'Match Photo Reference',
      scene: 'colorgrade',
      sample: 'landscape',
      desc: 'Pick any reference photograph to transfer its tone curve, shadow/highlight tints, and contrast look.',
      tips: ['Great for matching indoor or mixed-lighting shoots to a hero reference frame.']
    },
    'ns-aicfg-btn': {
      cat: 'Settings',
      title: 'AI Models, Cloud LLM & RAW Settings',
      scene: 'aichat',
      sample: 'landscape',
      desc: 'Configure Gemini Studio & OpenAI API keys, Ollama local endpoints, local diffusion weights, and GPU diagnostics.',
      tips: ['API keys stay in your browser unless explicitly paired with a cloud request.']
    },
    'lrc-hdr-aicfg': {
      cat: 'Settings',
      title: 'AI, RAW & Diagnostics Settings',
      scene: 'aichat',
      sample: 'arch',
      desc: 'Manage AI providers (Keyword, Ollama, Gemini, OpenAI), calibrated camera profiles, and WebGL2 GPU diagnostics.',
      tips: ['Run the 2 MP Export Self-Test in Diagnostics to benchmark your GPU pipeline.']
    },

    // --- Darkroom Comparison, Clipping & Pro Export ---
    bf: {
      cat: 'Compare',
      title: 'Before / Original Toggle',
      scene: 'compare',
      sample: 'landscape',
      key: '\\',
      desc: 'Temporarily switches the viewport to show the unedited original image for instant comparison.',
      tips: ['Check whether your edits improved natural color and detail compared to the raw capture.']
    },
    sv: {
      cat: 'Compare',
      title: 'Split Before / After Curtain',
      scene: 'compare',
      sample: 'landscape',
      key: 'Y',
      desc: 'Draws a draggable vertical divider across the photo: Original on the left, Edited on the right.',
      tips: ['Drag the glowing center handle left and right to inspect transitions carefully.']
    },
    clb: {
      cat: 'Exposure Check',
      title: 'Clipping Warning Overlay',
      scene: 'exposure',
      sample: 'landscape',
      key: 'J',
      desc: 'Highlights pure blown-out whites in red and crushed pure blacks in blue right on the photo.',
      tips: ['Pull Highlights down if bright clouds turn red; lift Shadows or Blacks if details turn blue.']
    },
    sz: {
      cat: 'Performance',
      title: 'Develop Working Buffer Size',
      scene: 'upscale',
      sample: 'arch',
      desc: 'Sets the GPU working canvas resolution (2400px fast, 3600px large, or 6000px full).',
      tips: ['2400px keeps sliders instant; final full-size exports still render at full source quality.']
    },
    ef: {
      cat: 'Export',
      title: 'Export Full Size & Archival',
      scene: 'output',
      sample: 'pano',
      desc: 'Renders your non-destructive stack at full resolution using JPEG, 8/16-bit TIFF, or 16-bit PNG settings.',
      tips: ['Open Export options inside File to customize TIFF/PNG16 formats, resizing, and watermarks.']
    },
    xspd: {
      cat: 'Export Speed',
      title: 'Export Quality vs Speed',
      scene: 'upscale',
      sample: 'arch',
      desc: 'Balances GPU half-float speed (Fast / Balanced) against full-precision 32-bit float rendering (Max).',
      tips: ['Balanced uses FP16 tiles for ~2.5x faster batch export with virtually identical pixels.']
    },
    'lrc-exp-fmt': {
      cat: 'Archival',
      title: 'JPEG, 16-Bit TIFF & 16-Bit PNG',
      scene: 'output',
      sample: 'pano',
      desc: 'Export uncompressed 8/16-bit Baseline RGB TIFF or lossless 16-bit PNG alongside standard JPEG.',
      tips: ['Use 16-bit TIFF or PNG when sending masters to commercial printers or external retouchers.']
    },
    xw: {
      cat: 'Branding',
      title: 'Visual Text & Logo Watermarks',
      scene: 'output',
      sample: 'portrait',
      desc: 'Overlay customizable text or transparent PNG logo watermarks across any corner or center position.',
      tips: ['Combine with Client Brand Kits to switch studio signatures in one click.']
    },
    'pro-steg-on': {
      cat: 'Protection',
      title: 'Invisible Anti-AI SGWM Watermark',
      scene: 'output',
      sample: 'portrait',
      desc: 'Embeds an invisible 3x-redundant SGWM copyright payload inside pixel LSBs for provenance verification.',
      tips: ['Use "Export Lossless PNG (Stego)" for 100% lossless signature verification later.']
    },
    'pro-steg-png': {
      cat: 'Protection',
      title: 'Lossless Steganography PNG Export',
      scene: 'output',
      sample: 'portrait',
      desc: 'Exports a lossless PNG containing your invisible verifiable SGWM artist/copyright signature.',
      tips: ['Drop any exported PNG into "Verify Stego Signature" below to prove authorship.']
    },

    // --- Library AI Sorter, Compositing & Pro Batch ---
    library: {
      cat: 'Catalog View',
      title: 'Grid Catalog & Smart Culling',
      scene: 'library',
      sample: 'pano',
      key: 'G',
      desc: 'Organize shoots using Pick/Reject flags, 1–5 Star ratings, Color Labels, and perceptual burst stacks.',
      tips: ['Press P to Pick, X to Reject, 1–5 for stars, and G to stack burst sequences.']
    },
    'sort-open-btn': {
      cat: 'AI Sorter',
      title: 'Sort with AI',
      scene: 'aibatch',
      sample: 'pano',
      desc: 'Analyzes every library photo for sharpness, exposure, blur, color/B&W, and perceptual duplicates in seconds.',
      tips: ['Creates smart collections and flags blurry shots with Preview-before-Apply control.']
    },
    'comp-pano-btn': {
      cat: 'Composite',
      title: 'Stitch Panorama',
      scene: 'pano',
      sample: 'pano',
      desc: 'Automatically aligns and cosine-feather blends 2 to 6 overlapping frames into one wide panorama.',
      tips: ['Select overlapping shots in the grid (Ctrl-click), then click Stitch Panorama.']
    },
    'comp-mexp-btn': {
      cat: 'Composite',
      title: 'Multiple Exposure Studio',
      scene: 'mexp',
      sample: 'portrait',
      desc: 'Blends 2 to 10 photographs together using Screen, Additive, Lighten, Darken, or Average modes.',
      tips: ['Ideal for double-exposure portraits layered with golden landscapes or coastal scenes.']
    },
    'story-match-btn': {
      cat: 'AI Matching',
      title: 'AI Story-Match Selected',
      scene: 'aibatch',
      sample: 'landscape',
      desc: 'Aligns selected photos into a cohesive color temperature, contrast, and exposure story across a shoot.',
      tips: ['Select frames from the same sequence before running to harmonize the gallery.']
    },
    'pro-story-lib-btn': {
      cat: 'AI Matching',
      title: 'AI Story-Match Selected',
      scene: 'aibatch',
      sample: 'landscape',
      desc: 'Aligns selected photos into a cohesive color temperature, contrast, and exposure story across a shoot.',
      tips: ['Select frames from the same sequence before running to harmonize the gallery.']
    },
    bvc: {
      cat: 'Non-Destructive',
      title: 'Create Virtual Copy',
      scene: 'library',
      sample: 'pano',
      desc: 'Creates an independent second edit version (e.g., Color + B&W) sharing the exact same original file.',
      tips: ['Takes almost zero disk space because the source file is never duplicated.']
    },
    baid: {
      cat: 'AI Batch Edit',
      title: 'AI Batch Edit Suite',
      scene: 'aibatch',
      sample: 'landscape',
      desc: 'Auto-edits, enhances, 3-phase refines, denoises, colorizes, restores, or upscales selected photos together.',
      tips: ['Try "3-Phase AI Batch" for iterative Edit -> Examine -> Refine with skin & over-edit guards.']
    },
    baigo: {
      cat: 'AI Batch Edit',
      title: 'Run AI Batch on Selected',
      scene: 'aibatch',
      sample: 'landscape',
      desc: 'Executes the chosen AI editing workflow across highlighted thumbnails with full batch Undo.',
      tips: ['Every adjustment stays editable afterward in Develop.']
    },
    baidn: {
      cat: 'AI Denoise',
      title: 'Auto Denoise Selected',
      scene: 'detail',
      sample: 'night',
      desc: 'Measures each photo\'s luminance & chroma noise + EXIF ISO and applies calibrated noise reduction.',
      tips: ['Cleans high-ISO shadow blotches while automatically flagging soft or extreme-ISO frames.']
    },
    dupd: {
      cat: 'AI Culling',
      title: 'AI Duplicate Finder & Best-Shot Picker',
      scene: 'library',
      sample: 'pano',
      desc: 'Finds near-duplicate bursts using perceptual dHash + color similarity and crowns the sharpest best shot.',
      tips: ['Review duplicate groups side-by-side before flagging or removing burst clones.']
    },

    // --- Specialized Labs Pinned via Develop ▾ ---
    'pro-sec-optics': {
      cat: 'Optical Lab',
      title: 'Optical Lens & Vintage Film Lab',
      scene: 'color',
      sample: 'night',
      desc: 'Add organic 35mm film stock emulations (Portra 400, CineStill 800T), optical halation, bokeh blades & light leaks.',
      tips: ['Pair CineStill 800T with Night Street scenes for iconic warm cyan/amber neon halation.']
    },
    'pro-sec-director': {
      cat: 'AI Director',
      title: 'AI Art Director & Diagnostics',
      scene: 'aichat',
      sample: 'portrait',
      desc: 'Generate cohesive color looks from mood prompts, deconstruct reference stills, and overlay pro composition guides.',
      tips: ['Check Pre-Edit Diagnostics first to catch subtle highlight clipping or shadow crush automatically.']
    },
    'pro-diag-btn': {
      cat: 'Diagnostics AI',
      title: 'Pre-Edit Diagnostic AI',
      scene: 'exposure',
      sample: 'landscape',
      desc: 'Scans the active photo histogram for clipped highlights, crushed blacks, color cast, and recommends one-click fixes.',
      tips: ['Run before heavy grading so your tone foundation starts balanced and neutral.']
    },
    'pro-sec-privacy': {
      cat: 'Studio Delivery',
      title: 'Privacy Blur & Client Brand Kits',
      scene: 'privacy',
      sample: 'portrait',
      desc: 'Automatically detect & mosaic-blur client faces for privacy compliance and store saved watermark Brand Kits.',
      tips: ['Switch client watermark presets in a single click before batch export.']
    },
    'lrc-tool-crop': {
      cat: 'Geometry',
      title: 'Interactive Crop & Straighten',
      scene: 'optics',
      sample: 'arch',
      desc: 'Drag crop corners, lock editorial aspect ratios (4:5, 16:9, 3:2), and rotate skewed horizons cleanly.',
      tips: ['Align skyscrapers along the Rule-of-Thirds vertical guides.']
    },
    'lrc-tool-upright': {
      cat: 'Geometry Pro',
      title: 'Guided Upright Perspective',
      scene: 'lensba',
      sample: 'arch',
      desc: 'Draw straight guide lines along tilting building edges to snap vertical and horizontal perspective square.',
      tips: ['Draw two vertical lines on opposite building edges for clean architectural correction.']
    },
    'lrc-tool-tatc': {
      cat: 'Targeted Edit',
      title: 'TAT: Direct Photo Tone Scrub',
      scene: 'curve',
      sample: 'landscape',
      desc: 'Click and drag directly up/down on shadows, skies, or highlights in the photo to bend that tonal range.',
      tips: ['Eliminates guessing which tone slider controls a specific cliff or cloud band.']
    },
    'lrc-tool-tath': {
      cat: 'Targeted Edit',
      title: 'TAT: Direct Photo HSL Scrub',
      scene: 'hsl',
      sample: 'night',
      desc: 'Click and drag directly over any color on the canvas to shift that exact hue family\'s Saturation or Luminance.',
      tips: ['Drag vertically over sunset orange or neon cyan to tailor that color directly.']
    },
    'lrc-loupe-btn': {
      cat: 'Inspection',
      title: '2x Pixel Precision Loupe',
      scene: 'upscale',
      sample: 'arch',
      key: 'Z',
      desc: 'Hover over any region to inspect true 100%+ detail, focus accuracy, and noise reduction smoothness.',
      tips: ['Essential when dialing in Sharpening and Luminance Noise Reduction.']
    },
    'lrc-auto-lens': {
      cat: 'Optics',
      title: 'Auto EXIF Lens Correction',
      scene: 'lensba',
      sample: 'arch',
      desc: 'Reads embedded lens metadata and automatically counters optical barrel distortion and corner vignette.',
      tips: ['Works especially well on wide-angle street and architectural frames.']
    },

    // --- Develop Sliders & Color/Detail Science ---
    Exposure: { cat: 'Tone', title: 'Exposure (EV Brightness)', scene: 'exposure', sample: 'landscape', desc: 'Adjusts overall brightness of the whole photograph in photographer f-stops (-5 to +5 EV).', tips: ['Set Exposure first so midtones and faces look natural before fine-tuning Shadows or Highlights.'] },
    Contrast: { cat: 'Tone', title: 'Contrast (Midtone Punch)', scene: 'curve', sample: 'landscape', desc: 'Expands or compresses the gap between bright and dark tones to add punch or a soft matte look.', tips: ['Move right for crisp dramatic punch; move left for gentle low-contrast portraits.'] },
    Highlights: { cat: 'Tone', title: 'Highlights Recovery', scene: 'exposure', sample: 'landscape', desc: 'Darkens or brightens only the brightest areas like skies, clouds, snow, and specular reflections.', tips: ['Slide left (-40 to -80) to bring back cloud texture and detail in bright skies.'] },
    Shadows: { cat: 'Tone', title: 'Shadows Recovery', scene: 'exposure', sample: 'landscape', desc: 'Brightens dark foregrounds, faces in shade, or moody buildings without blowing out the sky.', tips: ['Great for backlit scenes — slide right (+30 to +60) to reveal hidden detail.'] },
    Whites: { cat: 'Tone', title: 'White Point Clipping', scene: 'exposure', sample: 'landscape', desc: 'Sets the brightest white ceiling of your image so highlights feel luminous without clipping.', tips: ['Turn on Clipping (J) and raise Whites just until tiny red dots appear, then nudge back.'] },
    Blacks: { cat: 'Tone', title: 'Black Point Depth', scene: 'exposure', sample: 'night', desc: 'Anchors the deepest blacks in your photo so shadows look rich and three-dimensional instead of washed out.', tips: ['Lower slightly (-10 to -25) for cinematic depth, or raise slightly for an airy film fade.'] },
    Temp: { cat: 'White Balance', title: 'Color Temperature (Cool ↔ Warm)', scene: 'color', sample: 'landscape', desc: 'Shifts white balance between cool blue (left) and warm golden amber (right) to fix color casts.', tips: ['Warm up shaded portraits (+Temp) or cool down overly yellow indoor tungsten lighting (-Temp).'] },
    Tint: { cat: 'White Balance', title: 'Tint (Green ↔ Magenta)', scene: 'color', sample: 'portrait', desc: 'Balances green vs magenta color casts often caused by fluorescent lights or lush foliage.', tips: ['Pairs with Temp for true neutral whites and natural skin tones.'] },
    Vibrance: { cat: 'Color', title: 'Smart Vibrance (Skin-Safe)', scene: 'color', sample: 'portrait', desc: 'Boosts dull, muted colors while automatically protecting skin tones and already-vivid areas from clipping.', tips: ['Prefer Vibrance over Saturation for portraits and sunsets — it keeps skin looking natural.'] },
    Saturation: { cat: 'Color', title: 'Global Saturation', scene: 'color', sample: 'night', desc: 'Equally intensifies or mutes every color in the photo all the way down to monochrome.', tips: ['Subtle adjustments (+5 to +20) add richness; use -100 only for neutral grayscale.'] },
    Texture: { cat: 'Detail', title: 'Fine Texture', scene: 'upscale', sample: 'portrait', desc: 'Enhances medium-fine surface detail like fabric, hair, bark, and stone without altering overall brightness.', tips: ['Subtle negative Texture (-15) softly smooths skin; positive (+20) brings out crisp detail.'] },
    Clarity: { cat: 'Detail', title: 'Local Midtone Clarity', scene: 'upscale', sample: 'arch', desc: 'Boosts local contrast around edges to add grit and depth to architecture, cars, and rocky landscapes.', tips: ['Keep low on close-up portraits, and boost +15 to +35 on architecture & street photography.'] },
    Dehaze: { cat: 'Atmosphere', title: 'Atmospheric Dehaze', scene: 'detail', sample: 'pano', desc: 'Cuts through fog, haze, washed-out skies, and lens flare while restoring deep coastal & horizon contrast.', tips: ['Slide right (+15 to +45) to punch through hazy horizons; slide left for dreamy glow.'] },
    'Luminance noise reduction': { cat: 'Detail', title: 'Luminance Noise Reduction', scene: 'detail', sample: 'night', desc: 'Smooths grainy low-light speckles from high-ISO shots while preserving structural edges.', tips: ['Zoom to 100% (Z) and adjust between 15–45 so grain fades without turning faces waxy.'] },
    'Color noise reduction': { cat: 'Detail', title: 'Chroma Color Denoise', scene: 'detail', sample: 'night', desc: 'Removes red, green, and purple digital color blotches commonly visible in dark shadows.', tips: ['Usually 20–40 completely eliminates digital color speckles with zero loss of sharpness.'] },
    Sharpening: { cat: 'Detail', title: 'Edge Sharpening (2.2x Preview)', scene: 'upscale', sample: 'arch', desc: 'Crisps up micro-edges after demosaicing or resizing for tack-sharp eyes, brickwork, and foliage.', tips: ['Apply moderate sharpening (20–50) while checking the magnified loupe so edges avoid bright halos.'] },
    Vignette: { cat: 'Effects', title: 'Post-Crop Vignette', scene: 'effects', sample: 'portrait', desc: 'Gently darkens (left) or brightens (right) photo corners to draw the viewer\'s eye straight to your subject.', tips: ['A subtle dark vignette (-15 to -30) adds natural studio portrait focus.'] },
    Grain: { cat: 'Effects', title: 'Organic Film Grain', scene: 'effects', sample: 'night', desc: 'Adds classic silver-halide darkroom film texture and cohesive organic character.', tips: ['Looks especially timeless paired with Black & White or Matte presets.'] },

    // --- Panels, Masks, Grading, Scopes & Specialized Tools ---
    'Tone curve': { cat: 'Develop', title: 'Parametric & Point Tone Curve', scene: 'curve', sample: 'landscape', desc: 'Sculpts brightness across Shadows, Midtones, and Highlights with clickable spline control points.', tips: ['Pull Highlights up and Shadows gently down for a classic pro S-curve.', 'Double-click any curve point to remove it.'] },
    'Color Grading (4-Way Wheels)': { cat: 'Color', title: '4-Way Color Grading Wheels', scene: 'colorgrade', sample: 'landscape', desc: 'Separately tint Shadows, Midtones, Highlights, and Global color plus Balance & Blending.', tips: ['Drag the puck inside any wheel to shift hue & saturation; double-click a wheel to reset.', 'Classic cinema recipe: cool teal Shadows + warm golden Highlights.'] },
    'Camera Profiles, LUTs & Calibration': { cat: 'Color Science', title: 'Profiles, 3D LUTs (.cube / .xmp) & Calibration', scene: 'colorgrade', sample: 'night', desc: 'Load 3D .cube film LUTs, import Lightroom .xmp presets, and fine-tune R/G/B primary calibration.', tips: ['Drag LUT Intensity to blend cinema film looks from 0% to 100%.', 'Import real Adobe .cube LUTs and .xmp files directly from your computer.'] },
    'point color': { cat: 'Color Precision', title: 'Point Color & Soft Proofing', scene: 'hsl', sample: 'night', desc: 'Shifts hue, saturation, and luminance exclusively around a sampled target color with live gamut warnings.', tips: ['Use the eyedropper and Range Visualizer mask to isolate exact signage, skin, or foliage tones.'] },
    'Local masks': { cat: 'Selective Edits', title: 'Non-Destructive Local Masks', scene: 'mask', sample: 'landscape', desc: 'Edit only a specific region (Sky, Subject, Gradient, Radial glow, Luminance, Color, or Brush) independently.', tips: ['Combine AI Sky or Subject masks with Linear/Radial gradients and Refine Edges for seamless transitions.'] },
    ml: { cat: 'Masking', title: 'Linear Gradient Mask', scene: 'mask', sample: 'landscape', desc: 'Creates a smooth straight-line transition across horizons — classic for darkening bright skies.', tips: ['Drag across the photo from where the effect starts to where it fades out cleanly.'] },
    mr: { cat: 'Masking', title: 'Radial Gradient Mask', scene: 'mask', sample: 'portrait', desc: 'Creates an adjustable oval spotlight to brighten faces/subjects or softly darken surrounding edges.', tips: ['Drag the center dot to move and the outer handle to resize/feather.'] },
    mb: { cat: 'Masking', title: 'Selective Adjustment Brush', scene: 'mask', sample: 'portrait', desc: 'Paint selective Exposure, Warmth, Clarity, or Denoise right onto exact areas with optional Edge Snap.', tips: ['Use bracket keys or sliders to change brush Size, Hardness, Flow, and Feather.'] },
    mn: { cat: 'Masking', title: 'Luminance Range Mask', scene: 'mask', sample: 'landscape', desc: 'Targets pixels strictly by brightness (e.g., only deep shadows or bright clouds).', tips: ['Drag Min/Max range and Feather sliders to isolate highlights or darks cleanly.'] },
    mo: { cat: 'Masking', title: 'Color Range Mask', scene: 'mask', sample: 'night', desc: 'Targets a specific color anywhere in the image — click on the photo to sample it.', tips: ['Use Tolerance to narrow or widen which shades are included.'] },
    mj: { cat: 'Masking', title: 'AI Subject Selection', scene: 'mask', sample: 'portrait', desc: 'Automatically isolates the main person or foreground subject so you can pop them from the background.', tips: ['Requires the Subject model (click Download in Settings if not installed yet).'] },
    msk: { cat: 'Masking', title: 'Auto Sky Mask', scene: 'mask', sample: 'landscape', desc: 'Automatically detects and masks the sky so you can deepen blues or add sunset warmth without affecting the ground.', tips: ['Click Refine Edges if tree branches overlap the sky boundary.'] },
    msam: { cat: 'Masking', title: 'SAM Point-Click Object Mask', scene: 'mask', sample: 'arch', desc: 'Click once on any object to trace its exact silhouette using Segment Anything.', tips: ['Install SAM model weights in AI Settings if prompted.'] },
    'Crop and framing': { cat: 'Framing', title: 'Interactive Crop & Ratio Guides', scene: 'optics', sample: 'arch', desc: 'Reframe, straighten horizons, or lock aspect ratios (1:1, 4:5 Instagram, 16:9, 3:2) with rule-of-thirds overlay.', tips: ['Turn on Thirds grid to align eyes or horizons effortlessly.'] },
    'Restore and colorize old photos': { cat: 'AI Restoration', title: 'Restore & Colorize Vintage Scans', scene: 'aigen', sample: 'portrait', desc: 'Repairs dust/scratches, restores faded contrast, and colorizes black-and-white scans into new non-destructive copies.', tips: ['Download optional local DeOldify/Restoration weights right inside the card if desired.'] },
    'AI Upscale (Magnific-style Detailer)': { cat: 'AI Super-Res', title: 'AI Upscale & Detailer (2x–4x)', scene: 'upscale', sample: 'arch', desc: 'Enlarges photos 2x–4x with crisp Magnific-style micro-detail synthesis while saving a separate high-res copy.', tips: ['Switch Optimize For to Portraits, Architecture, Art, or Film for best edge fidelity.'] },
    aen: { cat: 'One-Click AI', title: 'AI Enhance', scene: 'aibatch', sample: 'landscape', desc: 'Intelligent one-click pro develop pass combining tone balance, safe skin color, and crisp finishing clarity/dehaze.', tips: ['Switch between Natural, Balanced, and Strong intensity right next to the button.'] },
    aa: { cat: 'One-Click AI', title: 'Auto AI Edit', scene: 'aibatch', sample: 'landscape', desc: 'Analyzes histogram percentiles and scene brightness (night/snow aware) to set balanced Develop sliders.', tips: ['All sliders remain live and editable afterward so you stay 100% in control.'] },
    acb: { cat: 'One-Click AI', title: 'Auto Color Balance', scene: 'color', sample: 'portrait', desc: 'Removes unwanted cool or warm color casts automatically using scene-aware white balance math.', tips: ['Fast starting point for mixed indoor lighting.'] },
    at: { cat: 'One-Click AI', title: 'Auto Tone', scene: 'exposure', sample: 'landscape', desc: 'Automatically balances Exposure, Highlights, Shadows, Whites, and Blacks while avoiding clipped details.', tips: ['Pair with Auto Color or tweak Shadows manually to taste.'] },
    an2: { cat: 'One-Click AI', title: 'Auto Denoise', scene: 'detail', sample: 'night', desc: 'Measures sensor grain & ISO and dials in balanced Luminance & Color Noise Reduction.', tips: ['Inspect at 100% zoom (Z) to verify clean shadow detail.'] },
    lp: { cat: 'Layers', title: 'Adjustment & Fill Layers', scene: 'mask', sample: 'portrait', desc: 'Stack multiple non-destructive adjustment or color tint layers with opacity, blend modes, and brush masks.', tips: ['Click + Adjust for regional tone/color stacks or + Fill for cinematic color washes.'] },
    'Color Labels & Stacks (Keys 6–9, G)': { cat: 'Library Pro', title: 'Color Labels & Burst Stacks', scene: 'library', sample: 'pano', key: '6–9 / G', desc: 'Organize shoots using Red/Yellow/Green/Blue/Purple color tags and group burst shots into collapsible stacks.', tips: ['Press G to group selected bursts cleanly, and Shift+G to unstack.'] },
    'Compare, HDR & Selective Sync': { cat: 'Pro Studio', title: '2-Up Compare, Survey, HDR & Selective Sync', scene: 'compare', sample: 'pano', key: 'C / N', desc: 'Compare two shots side-by-side (C), survey a group (N), merge bracketed HDR frames, or sync chosen slider groups.', tips: ['Select 2–6 exposure brackets and click "Merge HDR..." for dynamic highlight+shadow merge.'] },
    'Smart Collections': { cat: 'Automation', title: 'Dynamic Smart Collections', scene: 'library', sample: 'pano', desc: 'Auto-updating rules-based collections (e.g., Rating ≥ 4 AND Keyword = Wedding OR ISO ≤ 800).', tips: ['Photos automatically appear in or leave Smart Collections as you rate and tag them.'] },
    'IPTC Metadata & GPS Location': { cat: 'Metadata', title: 'IPTC Title, Caption, Creator & GPS', scene: 'map', sample: 'pano', desc: 'Embed Title, Caption, Creator, Copyright, lens profile, and exact GPS coordinates into catalog metadata.', tips: ['Click "Save Metadata" to persist IPTC tags for Web Galleries and exports.'] },
    'Cinema Scopes & Proofing': { cat: 'Scopes', title: 'RGB Parade, Waveform, Vectorscope & Soft Proof', scene: 'scopes', sample: 'portrait', desc: 'Studio broadcast scopes monitor exposure distribution, highlight clipping, skin-tone line, and gamut warnings.', tips: ['Keep skin tones aligned along the warm skin-tone indicator line on the Vectorscope.'] },
    'Precision Crop, Upright & TAT': { cat: 'Geometry Pro', title: 'Straighten, Guided Upright & Targeted Adjust (TAT)', scene: 'optics', sample: 'arch', desc: 'Click & drag directly on crooked buildings (Guided Upright), draw custom crops, or scrub colors/tones straight on the photo.', tips: ['Enable TAT: Tone or TAT: HSL and drag up/down directly over any sky, tree, or sweater!'] },
    multi_format_export: { cat: 'Archival Export', title: 'Multi-Format & Metadata Export Suite', scene: 'pano', sample: 'pano', desc: 'Export high-precision JPEG, lossless PNG8/PNG16, WebP, 8/16-bit TIFF, or 16-bit Archival RAW Master TIFF with full camera EXIF and GPS preservation.', tips: ['Preserves original camera Make, Model, Lens, ISO, Shutter, FNumber, and GPS coordinates unless stripped.'] },
    metadata_preserve: { cat: 'Metadata', title: 'EXIF, GPS & XMP Preservation', scene: 'map', sample: 'pano', desc: 'Retains camera EXIF data and non-visual XMP creator/copyright attribution across all format encoders.', tips: ['Toggle "Strip GPS" to remove location coordinates while retaining camera optics and copyright.'] },
  };

  function cleanText(raw) {
    return String(raw || '').replace(/[▾▸×?ⓘ]/g, '').replace(/\s+/g, ' ').trim();
  }

  function findCuratedFeature(target) {
    if (!target || !target.closest) return null;
    if (target.closest('#sg-info-pop')) return null;

    if (target.tagName === 'TEXTAREA') return null;
    if (target.tagName === 'INPUT' && ['text', 'password', 'email', 'search', 'number', 'url'].includes(target.type)) return null;

    let el = target;
    for (let depth = 0; el && el !== document.body && depth < 6; depth++, el = el.parentElement) {
      if (el.id === 'sg-info-pop') return null;

      // Explicit data-guide-key attribute (used by Pro dropdown items, overlays, etc.)
      const gKey = el.dataset && el.dataset.guideKey ? String(el.dataset.guideKey).trim() : '';
      if (gKey && GUIDES[gKey]) {
        return { el, guide: { keyId: gKey, ...GUIDES[gKey] } };
      }

      // Exact curated ID match
      if (el.id && GUIDES[el.id]) {
        return { el, guide: { keyId: el.id, ...GUIDES[el.id] } };
      }

      // Develop & LRC slider row match (.row with .nm)
      if (el.classList && el.classList.contains('row')) {
        const nm = el.querySelector('.nm');
        const label = cleanText(nm ? nm.textContent : '');
        if (label && GUIDES[label]) {
          return { el, guide: { keyId: label, ...GUIDES[label] } };
        }
        if (/orton|bloom/i.test(label)) {
          return { el, guide: { keyId: label, cat: 'Finishing', title: 'Orton Optical Bloom', scene: 'effects', sample: 'portrait', desc: 'Adds dreamy darkroom optical glow around highlights without washing out midtone detail.', tips: ['Blend 10–35% for atmospheric portraits and forested landscapes.'] } };
        }
        if (/highlight warmth/i.test(label)) {
          return { el, guide: { keyId: label, cat: 'Finishing', title: 'Highlight Warmth Roll-off', scene: 'color', sample: 'landscape', desc: 'Warms bright highlights subtly with film-like golden highlight compression.', tips: ['Great for sunset skies, golden hour skin highlights, and tungsten glow.'] } };
        }
        if (/point color/i.test(label)) {
          return { el, guide: { keyId: label, cat: 'Color Precision', title: 'Point Color Selective Shift', scene: 'hsl', sample: 'night', desc: 'Shifts hue, saturation, and luminance exclusively around a sampled target color.', tips: ['Use the eyedropper and Range Visualizer mask to isolate exact foliage, skin, or wardrobe colors.'] } };
        }
      }

      // Summary / Section Header exact match
      if (el.tagName === 'SUMMARY' || (el.classList && el.classList.contains('hd')) || (el.tagName === 'B' && el.closest('.gh'))) {
        const txt = cleanText(el.textContent);
        if (txt && GUIDES[txt]) {
          return { el, guide: { keyId: txt, ...GUIDES[txt] } };
        }
      }

      // Curated checkbox/select label match
      if (el.tagName === 'LABEL') {
        const inner = el.querySelector('input[id], select[id]');
        if (inner && GUIDES[inner.id]) {
          return { el, guide: { keyId: inner.id, ...GUIDES[inner.id] } };
        }
      }
    }
    return null;
  }

  // ========== 2. Photoshop-Style Real-Photo Demo Video Popover ==========
  let POP_EL = null;
  let POP_CANVAS = null;
  let POP_RAF = null;
  let POP_START = 0;
  let ACTIVE_GUIDE = null;
  let ACTIVE_TARGET_EL = null;
  const LOOP_MS = 4400;

  function ensurePopover() {
    if (POP_EL) return POP_EL;
    POP_EL = document.createElement('div');
    POP_EL.id = 'sg-info-pop';
    POP_EL.setAttribute('role', 'tooltip');
    POP_EL.setAttribute('aria-label', 'Feature Video Guide');
    POP_EL.hidden = true;
    POP_EL.innerHTML = `
      <div class="sg-pop-head">
        <span class="sg-pop-cat" id="sg-pop-cat">Guide</span>
        <b class="sg-pop-title" id="sg-pop-title">Feature Guide</b>
        <button type="button" class="sg-pop-hbtn" id="sg-pop-close" aria-label="Close guide">&times;</button>
      </div>
      <div class="sg-pop-video-wrap">
        <div class="sg-pop-ba-bar" id="sg-pop-ba-bar">
          <span class="sg-pop-pill" id="sg-pop-pill-left">Before</span>
          <span class="sg-pop-pill is-after" id="sg-pop-pill-right">After · Live</span>
        </div>
        <canvas id="sg-pop-canvas" width="576" height="324" aria-label="Looping real-photo feature demonstration"></canvas>
      </div>
      <div class="sg-pop-body">
        <p class="sg-pop-desc" id="sg-pop-desc"></p>
        <ul class="sg-pop-tips" id="sg-pop-tips"></ul>
        <div class="sg-pop-foot">
          <span style="color:#64748b">Hover 2s · Live Real-Photo Preview</span>
          <span id="sg-pop-key-wrap" hidden>Shortcut <span class="sg-pop-key" id="sg-pop-key"></span></span>
        </div>
      </div>
    `;
    document.body.appendChild(POP_EL);
    POP_CANVAS = POP_EL.querySelector('#sg-pop-canvas');
    POP_EL.querySelector('#sg-pop-close').onclick = closeGuide;
    return POP_EL;
  }

  function closeGuide() {
    if (POP_RAF) { cancelAnimationFrame(POP_RAF); POP_RAF = null; }
    if (POP_EL) POP_EL.hidden = true;
    ACTIVE_GUIDE = null;
    ACTIVE_TARGET_EL = null;
  }

  function placePopover(anchor) {
    if (!POP_EL) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pw = Math.min(352, vw - 20);
    const ph = POP_EL.offsetHeight || 355;
    if (!anchor || !anchor.getBoundingClientRect) {
      POP_EL.style.left = Math.max(10, Math.round((vw - pw) / 2)) + 'px';
      POP_EL.style.top = Math.max(10, Math.round((vh - ph) / 2)) + 'px';
      return;
    }
    const r = anchor.getBoundingClientRect();
    let left = r.left - pw - 12;
    if (left < 10) left = r.right + 12;
    if (left + pw > vw - 10) left = Math.max(10, vw - pw - 10);
    let top = r.top - 16;
    if (top + ph > vh - 10) top = Math.max(10, vh - ph - 10);
    if (top < 10) top = 10;
    POP_EL.style.left = Math.round(left) + 'px';
    POP_EL.style.top = Math.round(top) + 'px';
  }

  // Draws a real photograph from /assets/samples/* using proportional cover crop + simulated Lightroom/Photoshop adjustments
  function drawSamplePhoto(ctx, sampleKey, x, y, w, h, fx = {}) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    const img = SAMPLE_IMGS[sampleKey] || SAMPLE_IMGS.landscape;
    const exp = Number(fx.exp || 0);
    const con = Number(fx.con || 0);
    const sat = Number(fx.sat ?? 1);
    const warm = Number(fx.warm || 0);
    const blurPx = Number(fx.blur || 0);
    const gray = Number(fx.gray || 0);

    const briPct = Math.max(35, Math.min(220, Math.round(100 * Math.pow(2, exp * 0.7))));
    const conPct = Math.max(55, Math.min(185, Math.round(100 + con * 55)));
    const satPct = Math.max(0, Math.min(230, Math.round(sat * 100)));
    const filters = [`brightness(${briPct}%)`, `contrast(${conPct}%)`, `saturate(${satPct}%)`];
    if (gray > 0) filters.push(`grayscale(${Math.round(Math.min(1, gray) * 100)}%)`);
    if (blurPx > 0) filters.push(`blur(${blurPx.toFixed(1)}px)`);

    if (img && img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(w / iw, h / ih) * (fx.zoom || 1);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = x + (w - dw) * (fx.panX ?? 0.5);
      const dy = y + (h - dh) * (fx.panY ?? 0.5);
      ctx.filter = filters.join(' ');
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.filter = 'none';
    } else {
      const bg = ctx.createLinearGradient(x, y, x, y + h);
      bg.addColorStop(0, '#13274a');
      bg.addColorStop(1, '#091224');
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
    }

    // White balance Temp overlay (Warm Amber vs Cool Blue)
    if (Math.abs(warm) > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = warm > 0
        ? `rgba(255, 168, 68, ${Math.min(0.68, warm * 0.75)})`
        : `rgba(68, 152, 255, ${Math.min(0.68, -warm * 0.75)})`;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }

    // Shadow recovery lift overlay
    if (fx.shadows && fx.shadows > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = `rgba(90, 108, 128, ${Math.min(0.38, fx.shadows * 0.45)})`;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }

    // Haze veil (used for Before state of Dehaze demos)
    if (fx.haze && fx.haze > 0) {
      ctx.fillStyle = `rgba(218, 228, 240, ${Math.min(0.62, fx.haze)})`;
      ctx.fillRect(x, y, w, h);
    }

    // Post-crop vignette
    if (fx.vig) {
      const vg = ctx.createRadialGradient(x + w / 2, y + h / 2, w * 0.22, x + w / 2, y + h / 2, w * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, fx.vig < 0 ? `rgba(0,0,0,${Math.min(0.88, -fx.vig)})` : `rgba(255,255,255,${Math.min(0.6, fx.vig)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(x, y, w, h);
    }

    ctx.restore();
  }

  function drawAnimCursor(ctx, cx, cy, clickPulse) {
    ctx.save();
    if (clickPulse) {
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.translate(cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#031525';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, 17); ctx.lineTo(5, 13); ctx.lineTo(10, 20); ctx.lineTo(13, 18); ctx.lineTo(8, 11); ctx.lineTo(14, 11);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawSliderOverlay(ctx, x, y, w, label, t01, valText) {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 13, 28, 0.88)';
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 44, 10);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 12.5px Inter, system-ui, sans-serif';
    ctx.fillText(label, x + 12, y + 17);
    ctx.fillStyle = '#00e5ff';
    ctx.textAlign = 'right';
    ctx.font = '700 12.5px monospace';
    ctx.fillText(valText, x + w - 12, y + 17);
    ctx.textAlign = 'left';

    const tx = x + 14, tw = w - 28, ty = y + 32;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(tx, ty - 2, tw, 4);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(tx, ty - 2, tw * t01, 4);
    ctx.beginPath();
    ctx.arc(tx + tw * t01, ty, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  function renderVideoFrame(guide, p01) {
    if (!POP_CANVAS) return;
    const ctx = POP_CANVAS.getContext('2d');
    const W = POP_CANVAS.width, H = POP_CANVAS.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070f22';
    ctx.fillRect(0, 0, W, H);

    const osc = 0.5 - 0.5 * Math.cos(p01 * Math.PI * 2);
    const scene = guide.scene || 'exposure';
    const sample = guide.sample || 'landscape';

    const pillL = document.getElementById('sg-pop-pill-left');
    const pillR = document.getElementById('sg-pop-pill-right');
    if (pillL && pillR) {
      if (scene === 'library' || scene === 'map' || scene === 'scopes') {
        pillL.textContent = scene.toUpperCase();
        pillR.textContent = 'LIVE STUDIO';
      } else {
        pillL.textContent = 'BEFORE';
        pillR.textContent = osc > 0.5 ? 'AFTER · ADJUSTED' : 'PREVIEWING';
      }
    }

    if (scene === 'exposure' || scene === 'color' || scene === 'effects') {
      const exp = scene === 'exposure' ? (osc - 0.38) * 1.3 : 0.08;
      const warm = scene === 'color' ? (osc - 0.5) * 1.45 : 0.08;
      const vig = scene === 'effects' ? -(osc * 0.78) : -0.1;
      const sat = scene === 'color' ? 0.78 + osc * 0.52 : 1.06;

      // Split reveal: static Before on left of wipe, live graded real photo on right
      const wipeX = 20 + (W - 40) * 0.28;
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 84, { exp: -0.22, warm: -0.1, sat: 0.82 });
      ctx.save();
      ctx.beginPath(); ctx.rect(wipeX, 14, W - 20 - wipeX, H - 84); ctx.clip();
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 84, { exp, warm, sat, vig, con: 0.14 });
      ctx.restore();

      ctx.strokeStyle = 'rgba(0,229,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(wipeX, 14); ctx.lineTo(wipeX, H - 70); ctx.stroke();

      // Live Histogram HUD
      ctx.fillStyle = 'rgba(5,10,22,0.78)';
      ctx.fillRect(W - 138, 22, 108, 42);
      ctx.fillStyle = 'rgba(0,229,255,0.68)';
      ctx.beginPath();
      ctx.moveTo(W - 134, 60);
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const peak = 0.25 + (scene === 'exposure' ? osc * 0.48 : 0.24);
        const hBar = Math.exp(-Math.pow((u - peak) / 0.22, 2)) * 30;
        ctx.lineTo(W - 134 + u * 100, 60 - hBar);
      }
      ctx.lineTo(W - 34, 60); ctx.closePath(); ctx.fill();

      const vTxt = scene === 'exposure'
        ? `${((osc - 0.38) * 2.4 >= 0 ? '+' : '') + ((osc - 0.38) * 2.4).toFixed(1)} EV`
        : scene === 'color'
          ? `${Math.round((osc - 0.5) * 80)}`
          : `-${Math.round(osc * 65)}`;
      drawSliderOverlay(ctx, 42, H - 64, W - 84, guide.title, osc, vTxt);
      drawAnimCursor(ctx, 56 + (W - 112) * osc, H - 32, osc > 0.45 && osc < 0.55);
    } else if (scene === 'upscale') {
      // 2.2x Magnified Loupe inset comparing soft/low-res before vs tack-sharp detail
      const split = Math.round(20 + (W - 40) * (0.25 + 0.5 * osc));
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 68, { blur: 2.2, con: -0.15 });
      ctx.save();
      ctx.beginPath(); ctx.rect(split, 14, W - 20 - split, H - 68); ctx.clip();
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 68, { con: 0.25, sat: 1.1 });
      ctx.restore();
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(split, 14); ctx.lineTo(split, H - 54); ctx.stroke();

      // Circular 2.2x Magnifier Loupe riding along the split
      const lx = split, ly = H * 0.43, lr = 52;
      ctx.save();
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.clip();
      drawSamplePhoto(ctx, sample, lx - lr, ly - lr, lr * 2, lr * 2, { zoom: 2.2, con: 0.32, sat: 1.12 });
      ctx.restore();
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(4,9,22,0.85)'; ctx.fillRect(lx - 26, ly + lr - 18, 52, 16);
      ctx.fillStyle = '#00e5ff'; ctx.font = '800 10px monospace'; ctx.textAlign = 'center';
      ctx.fillText('2.2x LOUPE', lx, ly + lr - 6);
      ctx.textAlign = 'left';

      drawSliderOverlay(ctx, 42, H - 54, W - 84, guide.title, osc, `${Math.round(25 + osc * 75)}%`);
    } else if (scene === 'detail') {
      const split = Math.round(W * (0.22 + 0.56 * osc));
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 68, { haze: 0.44, blur: 1.4, exp: -0.08 });
      ctx.save();
      ctx.beginPath(); ctx.rect(20 + split, 14, W - 40 - split, H - 68); ctx.clip();
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 68, { haze: 0, con: 0.22, sat: 1.14, exp: 0.08 });
      ctx.restore();
      // Subtle grain speckle left of split
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      for (let i = 0; i < 42; i++) {
        const nx = 26 + ((i * 73) % Math.max(12, split - 10));
        const ny = 20 + ((i * 137) % (H - 92));
        ctx.fillRect(nx, ny, 2, 2);
      }
      const lx = 20 + split, ly = H * 0.42;
      ctx.beginPath(); ctx.arc(lx, ly, 40, 0, Math.PI * 2);
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3; ctx.stroke();
      drawSliderOverlay(ctx, 42, H - 54, W - 84, guide.title, osc, `${Math.round(osc * 100)}%`);
    } else if (scene === 'curve') {
      drawSamplePhoto(ctx, sample, 20, 16, 300, H - 40, { exp: osc * 0.25, con: (osc - 0.3) * 0.45, shadows: (1 - osc) * 0.25 });
      const gx = 340, gy = 20, gs = 212;
      ctx.fillStyle = '#091228'; ctx.strokeStyle = 'rgba(56,189,248,0.4)'; ctx.lineWidth = 1.5;
      ctx.fillRect(gx, gy, gs, gs); ctx.strokeRect(gx, gy, gs, gs);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      for (let k = 1; k < 4; k++) {
        ctx.beginPath(); ctx.moveTo(gx + gs * k / 4, gy); ctx.lineTo(gx + gs * k / 4, gy + gs); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx, gy + gs * k / 4); ctx.lineTo(gx + gs, gy + gs * k / 4); ctx.stroke();
      }
      const p1y = gy + gs * (0.76 + osc * 0.08), p2y = gy + gs * (0.24 - osc * 0.09);
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx, gy + gs);
      ctx.bezierCurveTo(gx + gs * 0.3, p1y, gx + gs * 0.7, p2y, gx + gs, gy);
      ctx.stroke();
      for (const [cx, cy] of [[gx + gs * 0.3, p1y], [gx + gs * 0.7, p2y]]) {
        ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      }
      drawAnimCursor(ctx, gx + gs * 0.7, p2y, true);
    } else if (scene === 'colorgrade') {
      drawSamplePhoto(ctx, sample, 20, 16, 290, H - 40, { exp: 0.08, warm: osc * 0.55 - 0.25, con: 0.16 });
      const wheels = [
        ['Shadows', 392, 86, '#38bdf8', osc * Math.PI * 2],
        ['Midtones', 506, 86, '#fbbf24', osc * Math.PI * 2 + 2.1],
        ['Highlights', 392, 206, '#fb7185', osc * Math.PI * 2 + 4.2],
        ['Global', 506, 206, '#34d399', osc * Math.PI * 2 + 1.0],
      ];
      for (const [nm, wx, wy, col, ang] of wheels) {
        const grad = ctx.createRadialGradient(wx, wy, 3, wx, wy, 40);
        grad.addColorStop(0, '#1e293b'); grad.addColorStop(1, col);
        ctx.beginPath(); ctx.arc(wx, wy, 40, 0, Math.PI * 2);
        ctx.fillStyle = grad; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#cbd5e1'; ctx.font = '600 11px Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(nm, wx, wy + 54);
        const px = wx + Math.cos(ang) * 18 * osc, py = wy + Math.sin(ang) * 18 * osc;
        ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      }
      ctx.textAlign = 'left';
      drawAnimCursor(ctx, 392 + Math.cos(osc * Math.PI * 2) * 18 * osc, 86 + Math.sin(osc * Math.PI * 2) * 18 * osc, false);
    } else if (scene === 'mask') {
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 64, { exp: 0.06, con: 0.12 });
      const maskH = (H - 64) * (0.38 + 0.18 * osc);
      const mg = ctx.createLinearGradient(0, 14, 0, 14 + maskH);
      mg.addColorStop(0, `rgba(244, 63, 94, ${0.42 + osc * 0.25})`);
      mg.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(20, 14, W - 40, maskH);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W * 0.5, 46); ctx.lineTo(W * 0.5, 46 + maskH * 0.65); ctx.stroke();
      for (const yy of [46, 46 + maskH * 0.65]) {
        ctx.beginPath(); ctx.arc(W * 0.5, yy, 6, 0, Math.PI * 2); ctx.fillStyle = '#00e5ff'; ctx.fill(); ctx.stroke();
      }
      drawAnimCursor(ctx, W * 0.5, 46 + maskH * 0.65, true);
      ctx.fillStyle = '#cbd5e1'; ctx.font = '600 12.5px Inter, sans-serif';
      ctx.fillText('Selective Mask Overlay (Isolated Edit Zone)', 26, H - 22);
    } else if (scene === 'lensba') {
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 58, { con: 0.15, vig: -(1 - osc) * 0.45 });
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.72)'; ctx.lineWidth = 1.4;
      const bow = (1 - osc) * 24;
      for (let r = 1; r <= 4; r++) {
        const yy = 14 + ((H - 58) * r) / 5;
        ctx.beginPath();
        ctx.moveTo(20, yy);
        ctx.quadraticCurveTo(W / 2, yy + (r < 3 ? -bow : bow), W - 20, yy);
        ctx.stroke();
      }
      drawSliderOverlay(ctx, 42, H - 52, W - 84, 'Distortion & Vignette Mesh', osc, osc > 0.5 ? 'CORRECTED' : 'RAW OPTICS');
    } else if (scene === 'optics') {
      const ang = (1 - osc) * 0.08;
      ctx.save();
      ctx.translate(W / 2, (H - 36) / 2);
      ctx.rotate(ang);
      drawSamplePhoto(ctx, sample, -220, -110, 440, 220, { exp: 0.08, con: 0.12 });
      ctx.restore();
      const pad = 16 + osc * 22;
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2.5;
      ctx.strokeRect(56 + pad, 24 + pad * 0.5, W - 112 - pad * 2, H - 78 - pad);
      ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1;
      for (let k = 1; k <= 2; k++) {
        const bx = 56 + pad, bw = W - 112 - pad * 2, by = 24 + pad * 0.5, bh = H - 78 - pad;
        ctx.beginPath(); ctx.moveTo(bx + bw * k / 3, by); ctx.lineTo(bx + bw * k / 3, by + bh); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx, by + bh * k / 3); ctx.lineTo(bx + bw, by + bh * k / 3); ctx.stroke();
      }
      drawAnimCursor(ctx, W - 56 - pad, H - 54 - pad * 0.5, false);
    } else if (scene === 'pano') {
      // Three coastal frames sliding seamlessly together into one wide panorama
      const gap = Math.round((1 - osc) * 26);
      const fw = 164, fh = 198, topY = 44;
      for (let k = 0; k < 3; k++) {
        const sx = 42 + k * (164 + gap) - gap;
        drawSamplePhoto(ctx, 'pano', sx, topY, fw, fh, { panX: k * 0.5, zoom: 1.05, exp: 0.08 });
        ctx.strokeStyle = osc > 0.78 ? 'rgba(52, 211, 153, 0.85)' : 'rgba(0, 229, 255, 0.75)';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, topY, fw, fh);
      }
      drawSliderOverlay(ctx, 42, H - 54, W - 84, '3-Frame Align & Cosine Seam', osc, osc > 0.75 ? 'STITCHED' : 'ALIGNING...');
    } else if (scene === 'mexp') {
      drawSamplePhoto(ctx, 'portrait', 20, 14, W - 40, H - 64, { con: 0.16 });
      ctx.save();
      ctx.globalAlpha = 0.25 + osc * 0.52;
      ctx.globalCompositeOperation = 'screen';
      drawSamplePhoto(ctx, 'landscape', 20, 14, W - 40, H - 64, { warm: 0.3, sat: 1.25 });
      ctx.restore();
      drawSliderOverlay(ctx, 42, H - 54, W - 84, 'Multiple Exposure Screen Blend', osc, `${Math.round((0.25 + osc * 0.52) * 100)}%`);
    } else if (scene === 'privacy') {
      drawSamplePhoto(ctx, 'portrait', 20, 14, W - 40, H - 62, { exp: 0.05 });
      const bx = W * 0.42, by = 52, bw = 98, bh = 114;
      if (osc > 0.25) {
        drawSamplePhoto(ctx, 'portrait', bx, by, bw, bh, { blur: 6 * osc, zoom: 1.0 });
        ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, bh);
      }
      drawSliderOverlay(ctx, 42, H - 54, W - 84, 'Face Mosaic Privacy Guard', osc, osc > 0.25 ? 'PROTECTED' : 'SCANNING...');
    } else if (scene === 'scopes') {
      drawSamplePhoto(ctx, sample, 20, 16, 268, H - 40, { exp: 0.08, con: 0.12 });
      const sx = 304, sy = 20, sw = 250, sh = H - 48;
      ctx.fillStyle = '#060c1a'; ctx.strokeStyle = 'rgba(56,189,248,0.35)';
      ctx.fillRect(sx, sy, sw, sh); ctx.strokeRect(sx, sy, sw, sh);
      const cols = ['#f87171', '#4ade80', '#60a5fa'];
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = cols[c];
        const ox = sx + 14 + c * 76;
        for (let i = 0; i < 18; i++) {
          const h1 = 40 + Math.sin(i * 0.4 + p01 * 6 + c) * 35 + 45;
          ctx.fillRect(ox + i * 3.6, sy + sh - 18 - h1, 2.4, h1);
        }
      }
      ctx.fillStyle = '#94a3b8'; ctx.font = '700 11px monospace';
      ctx.fillText('RGB PARADE · LUMINANCE WAVEFORM', sx + 14, sy + 18);
    } else if (scene === 'aibatch' || scene === 'aigen' || scene === 'aichat') {
      const phases = scene === 'aigen'
        ? ['1. Scan Defects', '2. Synthesize', '3. Save Copy']
        : scene === 'aichat'
          ? ['"Golden & Crisp"', 'Apply Tools', 'Preview Ready']
          : ['1. Edit', '2. Examine', '3. Refine'];
      const curPhase = Math.min(2, Math.floor(p01 * 3));
      phases.forEach((lbl, i) => {
        const px = 24 + i * 178, py = 18;
        const on = i <= curPhase;
        ctx.fillStyle = on ? 'rgba(0, 229, 255, 0.22)' : 'rgba(255, 255, 255, 0.06)';
        ctx.strokeStyle = on ? '#00e5ff' : 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(px, py, 166, 28, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = on ? '#ffffff' : '#94a3b8';
        ctx.font = '700 11.5px Inter, sans-serif';
        ctx.fillText(lbl, px + 12, py + 18);
      });
      drawSamplePhoto(ctx, sample, 24, 60, W - 48, H - 84, { exp: -0.25, haze: 0.28, sat: scene === 'aigen' ? 0.15 : 0.72 });
      const revW = (W - 48) * Math.min(1, p01 * 1.15);
      ctx.save(); ctx.beginPath(); ctx.rect(24, 60, revW, H - 84); ctx.clip();
      drawSamplePhoto(ctx, sample, 24, 60, W - 48, H - 84, { exp: 0.14, warm: 0.22, sat: 1.2, con: 0.16 });
      ctx.restore();
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(24 + revW, 60); ctx.lineTo(24 + revW, H - 24); ctx.stroke();
    } else if (scene === 'map') {
      ctx.fillStyle = '#06142b'; ctx.fillRect(20, 14, W - 40, H - 48);
      ctx.strokeStyle = 'rgba(56,189,248,0.18)'; ctx.lineWidth = 1;
      for (let x = 60; x < W - 40; x += 64) { ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, H - 34); ctx.stroke(); }
      for (let y = 48; y < H - 34; y += 52) { ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(W - 20, y); ctx.stroke(); }
      const pts = [[116, 118, 'Big Sur'], [260, 88, 'Reykjavik'], [410, 152, 'Amalfi'], [492, 198, 'Kyoto']];
      ctx.save(); ctx.setLineDash([7, 5]); ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      const vis = Math.max(1, Math.min(4, Math.ceil(p01 * 4)));
      for (let i = 0; i < vis; i++) ctx[i ? 'lineTo' : 'moveTo'](pts[i][0], pts[i][1]);
      ctx.stroke(); ctx.restore();
      for (let i = 0; i < vis; i++) {
        const [px, py, nm] = pts[i];
        ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#00e5ff'; ctx.fill(); ctx.strokeStyle = '#031525'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#f8fafc'; ctx.font = '700 11px Inter, sans-serif'; ctx.fillText(nm, px + 12, py + 4);
      }
      drawAnimCursor(ctx, pts[vis - 1][0], pts[vis - 1][1], true);
    } else if (scene === 'compare') {
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 52, { exp: -0.22, sat: 0.72, haze: 0.18 });
      const sp = 20 + (W - 40) * osc;
      ctx.save(); ctx.beginPath(); ctx.rect(sp, 14, W - 20 - sp, H - 52); ctx.clip();
      drawSamplePhoto(ctx, sample, 20, 14, W - 40, H - 52, { exp: 0.14, warm: 0.24, sat: 1.2, con: 0.16 });
      ctx.restore();
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sp, 14); ctx.lineTo(sp, H - 38); ctx.stroke();
      ctx.fillStyle = '#00e5ff'; ctx.beginPath(); ctx.roundRect(sp - 8, H * 0.42, 16, 30, 8); ctx.fill();
      drawAnimCursor(ctx, sp, H * 0.48, false);
    } else if (scene === 'library') {
      const keys = ['portrait', 'landscape', 'night', 'arch', 'pano', 'landscape'];
      const cols = 3, cw = 162, ch = 108, ox = 32, oy = 34;
      const hi = Math.floor(p01 * 6) % 6;
      for (let i = 0; i < 6; i++) {
        const cx = ox + (i % cols) * (cw + 14), cy = oy + Math.floor(i / cols) * (ch + 16);
        drawSamplePhoto(ctx, keys[i], cx, cy, cw, ch, { exp: 0.06, con: 0.1 });
        ctx.strokeStyle = i === hi ? '#00e5ff' : 'rgba(255,255,255,0.24)';
        ctx.lineWidth = i === hi ? 3 : 1;
        ctx.strokeRect(cx, cy, cw, ch);
        if (i <= hi) {
          ctx.fillStyle = '#fbbf24'; ctx.font = '700 11px sans-serif';
          ctx.fillText('★★★★★', cx + 8, cy + ch - 9);
        }
        if (i === hi) {
          ctx.fillStyle = '#22c55e'; ctx.fillRect(cx + 8, cy + 8, 44, 17);
          ctx.fillStyle = '#031525'; ctx.font = '700 9.5px Inter, sans-serif'; ctx.fillText('PICKED', cx + 12, cy + 20);
        }
      }
      drawAnimCursor(ctx, ox + (hi % cols) * (cw + 14) + 75, oy + Math.floor(hi / cols) * (ch + 16) + 52, true);
    } else if (scene === 'hsl') {
      const hues = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7'];
      const act = Math.floor(p01 * hues.length) % hues.length;
      drawSamplePhoto(ctx, sample, 20, 16, 250, H - 44, { exp: 0.1, sat: 0.88 + osc * 0.55, warm: act < 2 ? 0.3 : -0.1 });
      hues.forEach((col, i) => {
        const bx = 294 + i * 38, bh = i === act ? 60 + osc * 110 : 84;
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(bx, 32, 24, 180);
        ctx.fillStyle = col; ctx.fillRect(bx, 212 - bh, 24, bh);
        if (i === act) {
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(bx - 2, 30, 28, 184);
          drawAnimCursor(ctx, bx + 12, 212 - bh, false);
        }
      });
    } else {
      const progW = Math.round((W - 112) * Math.min(1, p01 * 1.15));
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(66, 24, W - 132, H - 94);
      drawSamplePhoto(ctx, sample, 84, 38, 186, 134, { exp: 0.08, warm: 0.14 });
      drawSamplePhoto(ctx, 'landscape', 290, 38, 186, 134, { exp: 0.08, sat: 1.16 });
      ctx.fillStyle = '#0f172a'; ctx.font = '700 12.5px Inter, sans-serif';
      ctx.fillText('Photorium Pro Studio Master Delivery', 84, 198);
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(56, H - 48, W - 112, 10);
      ctx.fillStyle = '#00e5ff'; ctx.fillRect(56, H - 48, progW, 10);
    }
  }

  function tickVideo() {
    if (!POP_EL || POP_EL.hidden || !ACTIVE_GUIDE) return;
    const elapsed = (performance.now() - POP_START) % LOOP_MS;
    const p01 = elapsed / LOOP_MS;
    renderVideoFrame(ACTIVE_GUIDE, p01);
    POP_RAF = requestAnimationFrame(tickVideo);
  }

  function showGuide(guide, targetEl) {
    ensurePopover();
    ACTIVE_GUIDE = guide;
    ACTIVE_TARGET_EL = targetEl || null;

    POP_EL.querySelector('#sg-pop-cat').textContent = guide.cat || 'Guide';
    POP_EL.querySelector('#sg-pop-title').textContent = guide.title || 'Feature';
    POP_EL.querySelector('#sg-pop-desc').textContent = guide.desc || '';
    const ul = POP_EL.querySelector('#sg-pop-tips');
    ul.innerHTML = (guide.tips || []).map((t) => `<li>${t.replace(/</g, '&lt;')}</li>`).join('');
    const kwWrap = POP_EL.querySelector('#sg-pop-key-wrap');
    const kwEl = POP_EL.querySelector('#sg-pop-key');
    if (guide.key) { kwWrap.hidden = false; kwEl.textContent = guide.key; }
    else { kwWrap.hidden = true; }

    POP_EL.hidden = false;
    POP_START = performance.now();
    if (POP_RAF) cancelAnimationFrame(POP_RAF);
    tickVideo();
    requestAnimationFrame(() => placePopover(targetEl));
  }

  // ========== 3. Stationary 2-Second Mouse-Dwell Trigger ==========
  let DWELL_TIMER = null;
  let CLOSE_GRACE_TIMER = null;
  let DWELL_EL = null;
  let LAST_X = -1;
  let LAST_Y = -1;

  function clearDwell() {
    if (DWELL_TIMER) {
      clearTimeout(DWELL_TIMER);
      DWELL_TIMER = null;
    }
    DWELL_EL = null;
  }

  function scheduleCloseGrace() {
    if (CLOSE_GRACE_TIMER) return;
    CLOSE_GRACE_TIMER = setTimeout(() => {
      CLOSE_GRACE_TIMER = null;
      if (POP_EL && !POP_EL.hidden) closeGuide();
    }, 220);
  }

  function cancelCloseGrace() {
    if (CLOSE_GRACE_TIMER) {
      clearTimeout(CLOSE_GRACE_TIMER);
      CLOSE_GRACE_TIMER = null;
    }
  }

  function startDwell(el, guide, x, y) {
    if (DWELL_TIMER) clearTimeout(DWELL_TIMER);
    DWELL_EL = el;
    LAST_X = x;
    LAST_Y = y;
    DWELL_TIMER = setTimeout(() => {
      DWELL_TIMER = null;
      if (!DWELL_EL || !document.body.contains(DWELL_EL)) return;
      showGuide(guide, el);
    }, DWELL_MS);
  }

  document.addEventListener('mousemove', (e) => {
    if (POP_EL && !POP_EL.hidden && POP_EL.contains(e.target)) {
      cancelCloseGrace();
      return;
    }
    const found = findCuratedFeature(e.target);
    if (!found) {
      clearDwell();
      if (POP_EL && !POP_EL.hidden) scheduleCloseGrace();
      return;
    }

    const { el, guide } = found;
    if (POP_EL && !POP_EL.hidden) {
      if (el === ACTIVE_TARGET_EL) {
        cancelCloseGrace();
        return;
      }
      scheduleCloseGrace();
    }

    const moved = Math.hypot(e.clientX - LAST_X, e.clientY - LAST_Y);
    if (el !== DWELL_EL || moved >= MOVE_TOLERANCE_PX) {
      startDwell(el, guide, e.clientX, e.clientY);
    }
  }, true);

  document.addEventListener('mouseleave', () => {
    clearDwell();
    if (POP_EL && !POP_EL.hidden) scheduleCloseGrace();
  });

  if (window.__sgPopovers && typeof window.__sgPopovers.register === 'function') {
    window.__sgPopovers.register('info-pop', () => {
      clearDwell();
      closeGuide();
    });
  }

  document.addEventListener('pointerdown', (e) => {
    clearDwell();
    if (POP_EL && !POP_EL.hidden && !POP_EL.contains(e.target)) {
      closeGuide();
    }
  }, true);

  document.addEventListener('click', (e) => {
    clearDwell();
    if (POP_EL && !POP_EL.hidden && !POP_EL.contains(e.target)) {
      closeGuide();
    }
  }, true);

  document.addEventListener('wheel', () => {
    clearDwell();
  }, { capture: true, passive: true });

  document.addEventListener('scroll', () => {
    clearDwell();
  }, { capture: true, passive: true });

  document.addEventListener('keydown', (e) => {
    clearDwell();
    if (e.key === 'Escape' && POP_EL && !POP_EL.hidden) closeGuide();
  }, true);

  window.addEventListener('blur', () => {
    clearDwell();
    closeGuide();
  });

  window.SG_INFO_GUIDES = {
    open: (key) => showGuide(GUIDES[key] || { cat: 'Guide', title: key, scene: 'exposure', sample: 'landscape', desc: '', tips: [] }, null),
    close: closeGuide,
    count: () => Object.keys(GUIDES).length,
    delayMs: DWELL_MS,
  };
})();
