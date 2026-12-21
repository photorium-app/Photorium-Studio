# Photorium Full Evaluation Report

- **Connection:** `CDP (http://127.0.0.1:9222)`
- **Gemini API Key:** Enabled
- **Tester Images:** Default app view
- **Total Time:** 1074.2s (capped at 1800s)
- **Skipped by Config:** Print tab, Search, Mic/Voice (auto-dismissed popups)
- **Items Evaluated:** 551 (Samsung Object Eraser: 0 | Other Removal Tools: 22 | Other AI Tools: 361)

## 1. Samsung Object Eraser (Dedicated Check)

- **Not Found in Visible UI:** No control explicitly matching Samsung Object Eraser was detected in the scanned tabs/views.

## 2. Other Object Removal / Eraser Tools

- **[Library | default] cmGenAction: Gen: Remove Object** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cfgGenBe: Built-in Fast Local Spot/Inpaint (Ready Out-of-the-Box)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cfgGenBe: Local Diffusion Inpaint (Optional Model Download)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] ✦ Eraser** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Develop | default] cmGenAction: Gen: Remove Object** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cmGenAction: Gen: Remove Object** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cmGenAction: Gen: Remove Object** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cmGenAction: Gen: Remove Object** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cmGenAction: Gen: Remove Object** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cmGenAction: Gen: Remove Object** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.

## 3. All Other AI Tools Across the App

- **[Library | default] AI & Academy ▼** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] select: Auto / Best Available** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.02%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: ChatGPT (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Local Model (Installed · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] cmGenAction: Gen: Replace Background** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cmGenAction: Gen: Change Sky** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cmGenAction: Gen: Relight Scene** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cmGenAction: Gen: Extend Canvas** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] AI File Sorter** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] Stitch Panorama** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] All** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] Sharp** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] Blurry** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] Duplicates** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] Under-exp** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] Over-exp** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] B&W** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] Review Rejects** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] AI Story-Match Selected** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] baimode: Auto edit each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baimode: AI Enhance each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baimode: Match photos to a reference photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baimode: Colorize with AI · makes copies (Local Model Download)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baimode: Upscale · makes copies (Built-in or ONNX Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] select: Auto / Best Available** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: ChatGPT (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Local Model (Installed · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] baistylestyle: Auto-Detect Photo Genre (Per-Photo)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] bai3base: AI Enhance (or Match Reference if set)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] bai3base: Auto AI edit** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baium: AI Detailer (Magnific-style)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baiculleng: Auto / Best Available Vision or Telemetry** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] baiculleng: Gemini Vision AI (Focus, Eyes & Composition)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] select: Auto / Best Available** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Gemini (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: ChatGPT (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.02%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Local Model (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] apm: Mask 1 (your subject)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] select: Built-in (Offline) (Not supported offline)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Gemini (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: ChatGPT (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] select: Local Model (Setup / Download needed)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Library | default] upm: AI Detailer (Magnific-style · Optional Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cfgBe: Google Gemini (Cloud API)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] cfgGenBe: Local AI Endpoint (Diffusion / Ollama)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] sg-gpu-mode-select: Auto (Balanced)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] sort-scope: All Library Photos** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] sort-scope: Selected Photos Only** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] sort-scope: Active Filter Collection** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] sort-scope: Folder / Filename Filter** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] gs-chat-model: gemini-2.5-flash (Fast Multimodal)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] gs-chat-model: gemini-2.5-pro (Deep Reasoning)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] gs-chat-model: gemini-3.1-flash-lite (Instant)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] Summon LumiBot** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Library | default] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Library | default] qst3-cmp-cat: AI & Retouching** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] AI & Academy ▼** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Develop | default] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Develop | default] select: Auto / Best Available** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Develop | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] select: ChatGPT (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] select: Local Model (Installed · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] cmGenAction: Gen: Replace Background** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cmGenAction: Gen: Change Sky** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cmGenAction: Gen: Relight Scene** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cmGenAction: Gen: Extend Canvas** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baimode: Auto edit each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baimode: AI Enhance each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baimode: Match photos to a reference photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baimode: Colorize with AI · makes copies (Local Model Download)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baimode: Upscale · makes copies (Built-in or ONNX Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baistylestyle: Auto-Detect Photo Genre (Per-Photo)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] bai3base: AI Enhance (or Match Reference if set)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] bai3base: Auto AI edit** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baium: AI Detailer (Magnific-style)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baiculleng: Auto / Best Available Vision or Telemetry** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] baiculleng: Gemini Vision AI (Focus, Eyes & Composition)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] select: Gemini (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] select: ChatGPT (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] select: Local Model (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] One-Tap AI Auto Enhance** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] apm: Mask 1 (your subject)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] select: Built-in (Offline) (Not supported offline)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] select: Local Model (Setup / Download needed)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Develop | default] upm: AI Detailer (Magnific-style · Optional Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cfgBe: Google Gemini (Cloud API)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] cfgGenBe: Local AI Endpoint (Diffusion / Ollama)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] sg-gpu-mode-select: Auto (Balanced)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] sort-scope: All Library Photos** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] sort-scope: Selected Photos Only** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] sort-scope: Active Filter Collection** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] sort-scope: Folder / Filename Filter** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] gs-chat-model: gemini-4-carbon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] gs-chat-model: gemini-4-argon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] gs-chat-model: gemini-4-hydrogen** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] gs-chat-model: gemini-3.1-flash-lite** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] Summon LumiBot** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Develop | default] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Develop | default] qst3-cmp-cat: AI & Retouching** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Map | default] select: Auto / Best Available** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Map | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] select: ChatGPT (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] select: Local Model (Installed · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] cmGenAction: Gen: Replace Background** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cmGenAction: Gen: Change Sky** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cmGenAction: Gen: Relight Scene** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cmGenAction: Gen: Extend Canvas** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baimode: Auto edit each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baimode: AI Enhance each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baimode: Match photos to a reference photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baimode: Colorize with AI · makes copies (Local Model Download)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baimode: Upscale · makes copies (Built-in or ONNX Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baistylestyle: Auto-Detect Photo Genre (Per-Photo)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] bai3base: AI Enhance (or Match Reference if set)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] bai3base: Auto AI edit** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baium: AI Detailer (Magnific-style)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baiculleng: Auto / Best Available Vision or Telemetry** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] baiculleng: Gemini Vision AI (Focus, Eyes & Composition)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] select: Gemini (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] select: ChatGPT (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] select: Local Model (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] apm: Mask 1 (your subject)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] select: Built-in (Offline) (Not supported offline)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] select: Local Model (Setup / Download needed)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.02%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Map | default] upm: AI Detailer (Magnific-style · Optional Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cfgBe: Google Gemini (Cloud API)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] cfgGenBe: Local AI Endpoint (Diffusion / Ollama)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] sg-gpu-mode-select: Auto (Balanced)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] sort-scope: All Library Photos** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] sort-scope: Selected Photos Only** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] sort-scope: Active Filter Collection** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] sort-scope: Folder / Filename Filter** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] gs-chat-model: gemini-4-carbon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] gs-chat-model: gemini-4-argon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] gs-chat-model: gemini-4-hydrogen** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] gs-chat-model: gemini-3.1-flash-lite** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] Summon LumiBot** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Map | default] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] qst3-cmp-cat: AI & Retouching** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] sg-er-engine: Engine: Auto / Best Available** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Map | default] sg-er-engine: Engine: Gemini API** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Book | default] select: Auto / Best Available** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Book | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.02%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] select: ChatGPT (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] select: Local Model (Installed · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] cmGenAction: Gen: Replace Background** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cmGenAction: Gen: Change Sky** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cmGenAction: Gen: Relight Scene** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cmGenAction: Gen: Extend Canvas** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baimode: Auto edit each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baimode: AI Enhance each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baimode: Match photos to a reference photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baimode: Colorize with AI · makes copies (Local Model Download)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baimode: Upscale · makes copies (Built-in or ONNX Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baistylestyle: Auto-Detect Photo Genre (Per-Photo)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] bai3base: AI Enhance (or Match Reference if set)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] bai3base: Auto AI edit** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baium: AI Detailer (Magnific-style)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baiculleng: Auto / Best Available Vision or Telemetry** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] baiculleng: Gemini Vision AI (Focus, Eyes & Composition)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] select: Gemini (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] select: ChatGPT (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] select: Local Model (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] apm: Mask 1 (your subject)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] select: Built-in (Offline) (Not supported offline)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] select: Local Model (Setup / Download needed)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Book | default] upm: AI Detailer (Magnific-style · Optional Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cfgBe: Google Gemini (Cloud API)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] cfgGenBe: Local AI Endpoint (Diffusion / Ollama)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] sg-gpu-mode-select: Auto (Balanced)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] sort-scope: All Library Photos** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] sort-scope: Selected Photos Only** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] sort-scope: Active Filter Collection** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] sort-scope: Folder / Filename Filter** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] gs-chat-model: gemini-4-carbon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] gs-chat-model: gemini-4-argon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] gs-chat-model: gemini-4-hydrogen** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] gs-chat-model: gemini-3.1-flash-lite** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] Summon LumiBot** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Book | default] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] qst3-cmp-cat: AI & Retouching** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] sg-er-engine: Engine: Auto / Best Available** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Book | default] sg-er-engine: Engine: Gemini API** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Slideshow | default] select: Auto / Best Available** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Slideshow | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] select: ChatGPT (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] select: Local Model (Installed · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] cmGenAction: Gen: Replace Background** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cmGenAction: Gen: Change Sky** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cmGenAction: Gen: Relight Scene** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cmGenAction: Gen: Extend Canvas** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baimode: Auto edit each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baimode: AI Enhance each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baimode: Match photos to a reference photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baimode: Colorize with AI · makes copies (Local Model Download)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baimode: Upscale · makes copies (Built-in or ONNX Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baistylestyle: Auto-Detect Photo Genre (Per-Photo)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] bai3base: AI Enhance (or Match Reference if set)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] bai3base: Auto AI edit** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baium: AI Detailer (Magnific-style)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baiculleng: Auto / Best Available Vision or Telemetry** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] baiculleng: Gemini Vision AI (Focus, Eyes & Composition)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] select: Gemini (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] select: ChatGPT (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] select: Local Model (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] apm: Mask 1 (your subject)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] select: Built-in (Offline) (Not supported offline)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] select: Local Model (Setup / Download needed)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Slideshow | default] upm: AI Detailer (Magnific-style · Optional Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cfgBe: Google Gemini (Cloud API)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] cfgGenBe: Local AI Endpoint (Diffusion / Ollama)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] sg-gpu-mode-select: Auto (Balanced)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] sort-scope: All Library Photos** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] sort-scope: Selected Photos Only** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] sort-scope: Active Filter Collection** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] sort-scope: Folder / Filename Filter** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] gs-chat-model: gemini-4-carbon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] gs-chat-model: gemini-4-argon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] gs-chat-model: gemini-4-hydrogen** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] gs-chat-model: gemini-3.1-flash-lite** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] Summon LumiBot** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Slideshow | default] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] qst3-cmp-cat: AI & Retouching** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] sg-er-engine: Engine: Auto / Best Available** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Slideshow | default] sg-er-engine: Engine: Gemini API** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Web | default] select: Auto / Best Available** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Web | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] select: ChatGPT (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] select: Local Model (Installed · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] cmGenAction: Gen: Replace Background** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cmGenAction: Gen: Change Sky** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cmGenAction: Gen: Relight Scene** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cmGenAction: Gen: Extend Canvas** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baimode: Auto edit each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baimode: AI Enhance each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baimode: Match photos to a reference photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baimode: Colorize with AI · makes copies (Local Model Download)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baimode: Upscale · makes copies (Built-in or ONNX Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baistylestyle: Auto-Detect Photo Genre (Per-Photo)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] bai3base: AI Enhance (or Match Reference if set)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] bai3base: Auto AI edit** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baium: AI Detailer (Magnific-style)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baiculleng: Auto / Best Available Vision or Telemetry** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] baiculleng: Gemini Vision AI (Focus, Eyes & Composition)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] select: Gemini (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] select: ChatGPT (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] select: Local Model (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] apm: Mask 1 (your subject)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] select: Built-in (Offline) (Not supported offline)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] select: Local Model (Setup / Download needed)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[Web | default] upm: AI Detailer (Magnific-style · Optional Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cfgBe: Google Gemini (Cloud API)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] cfgGenBe: Local AI Endpoint (Diffusion / Ollama)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] sg-gpu-mode-select: Auto (Balanced)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] sort-scope: All Library Photos** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] sort-scope: Selected Photos Only** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] sort-scope: Active Filter Collection** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] sort-scope: Folder / Filename Filter** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] gs-chat-model: gemini-4-carbon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] gs-chat-model: gemini-4-argon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] gs-chat-model: gemini-4-hydrogen** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] gs-chat-model: gemini-3.1-flash-lite** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] Summon LumiBot** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[Web | default] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] qst3-cmp-cat: AI & Retouching** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] sg-er-engine: Engine: Auto / Best Available** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[Web | default] sg-er-engine: Engine: Gemini API** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[File Sorter | default] select: Auto / Best Available** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[File Sorter | default] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] select: ChatGPT (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] select: Local Model (Installed · Ready)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] cmGenAction: Gen: Replace Background** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cmGenAction: Gen: Change Sky** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cmGenAction: Gen: Relight Scene** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cmGenAction: Gen: Extend Canvas** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baimode: Auto edit each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baimode: AI Enhance each photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baimode: Match photos to a reference photo (Built-in)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baimode: Colorize with AI · makes copies (Local Model Download)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baimode: Upscale · makes copies (Built-in or ONNX Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baistylestyle: Auto-Detect Photo Genre (Per-Photo)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] bai3base: AI Enhance (or Match Reference if set)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] bai3base: Auto AI edit** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baium: AI Detailer (Magnific-style)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baiculleng: Auto / Best Available Vision or Telemetry** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] baiculleng: Gemini Vision AI (Focus, Eyes & Composition)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] select: Gemini (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] select: ChatGPT (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0.02%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] select: Local Model (N/A for this tool)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] apm: Mask 1 (your subject)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] select: Built-in (Offline) (Not supported offline)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] select: Local Model (Setup / Download needed)** → **Not Working** (No-op, 2/10)
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic and visible state/preview feedback.
- **[File Sorter | default] upm: AI Detailer (Magnific-style · Optional Model)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cfgBe: Google Gemini (Cloud API)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] cfgGenBe: Local AI Endpoint (Diffusion / Ollama)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] sg-gpu-mode-select: Auto (Balanced)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] sort-scope: All Library Photos** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] sort-scope: Selected Photos Only** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] sort-scope: Active Filter Collection** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] sort-scope: Folder / Filename Filter** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] gs-chat-model: gemini-4-carbon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] gs-chat-model: gemini-4-argon** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] gs-chat-model: gemini-4-hydrogen** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] gs-chat-model: gemini-3.1-flash-lite** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] Summon LumiBot** → **Satisfactory** (Worked, 8/10)
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split preview and refine edge/detail preservation.
- **[File Sorter | default] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] qst3-cmp-cat: AI & Retouching** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] sg-er-engine: Engine: Auto / Best Available** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.
- **[File Sorter | default] sg-er-engine: Engine: Gemini API** → **Not Working** (Failed, 1/10)
  - Bad: Interaction/execution failed: CSS is not defined
  - How to improve: Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool.

## 4. Full Evaluated Items Table

| Image | Tab | Item | Category | Status | Verdict | Score | What Is Bad | How To Improve |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| default | Library | AI & Academy ▼ | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | select: Auto / Best Available | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.02%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: ChatGPT (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Local Model (Installed · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | cmGenAction: Gen: Remove Object | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cmGenAction: Gen: Replace Background | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cmGenAction: Gen: Change Sky | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cmGenAction: Gen: Relight Scene | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cmGenAction: Gen: Extend Canvas | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | AI File Sorter | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Stitch Panorama | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | All | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Sharp | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Blurry | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Duplicates | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Under-exp | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Over-exp | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | B&W | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Review Rejects | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | AI Story-Match Selected | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | baimode: Auto edit each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baimode: AI Enhance each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baimode: Match photos to a reference photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baimode: Upscale · makes copies (Built-in or ONNX Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | select: Auto / Best Available | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: ChatGPT (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Local Model (Installed · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | baistylestyle: Auto-Detect Photo Genre (Per-Photo) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | bai3base: AI Enhance (or Match Reference if set) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | bai3base: Auto AI edit | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baium: AI Detailer (Magnific-style) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baiculleng: Auto / Best Available Vision or Telemetry | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | baiculleng: Gemini Vision AI (Focus, Eyes & Composition) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | select: Auto / Best Available | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Gemini (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: ChatGPT (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.02%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Local Model (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | apm: Mask 1 (your subject) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | select: Built-in (Offline) (Not supported offline) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Gemini (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: ChatGPT (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | select: Local Model (Setup / Download needed) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | upm: AI Detailer (Magnific-style · Optional Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cfgBe: Auto / Best Available (Smart Default) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cfgBe: Google Gemini (Cloud API) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cfgGenBe: Built-in Fast Local Spot/Inpaint (Ready Out-of-the-Box) | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cfgGenBe: Local AI Endpoint (Diffusion / Ollama) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cfgGenBe: Local Diffusion Inpaint (Optional Model Download) | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | sg-gpu-mode-select: Auto (Balanced) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | sort-scope: All Library Photos | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | sort-scope: Selected Photos Only | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | sort-scope: Active Filter Collection | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | sort-scope: Folder / Filename Filter | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | gs-chat-model: gemini-2.5-flash (Fast Multimodal) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | gs-chat-model: gemini-2.5-pro (Deep Reasoning) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | gs-chat-model: gemini-3.1-flash-lite (Instant) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | qst3-cmp-cat: AI & Retouching | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Develop ▼ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Color & Tone ▼ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Lens & Lab ▼ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Export & Showcase ▼ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | 🔊 Sound | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Settings | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Download App | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Theme: Neon | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Mode: Pro | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | ? | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | ★ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Library | ★ | General Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | ✓ | General Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | ✕ | General Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Library | cmscope: Open photo | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cmscope: Selected | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | cmGenAction: Chat & Sliders | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Library | Essential | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | AI & Academy ▼ | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | ✦ Eraser | Other Removal | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | select: Auto / Best Available | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | select: ChatGPT (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | select: Local Model (Installed · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | cmGenAction: Gen: Remove Object | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cmGenAction: Gen: Replace Background | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cmGenAction: Gen: Change Sky | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cmGenAction: Gen: Relight Scene | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cmGenAction: Gen: Extend Canvas | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baimode: Auto edit each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baimode: AI Enhance each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baimode: Match photos to a reference photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baimode: Upscale · makes copies (Built-in or ONNX Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baistylestyle: Auto-Detect Photo Genre (Per-Photo) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | bai3base: AI Enhance (or Match Reference if set) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | bai3base: Auto AI edit | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baium: AI Detailer (Magnific-style) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baiculleng: Auto / Best Available Vision or Telemetry | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | baiculleng: Gemini Vision AI (Focus, Eyes & Composition) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | select: Gemini (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | select: ChatGPT (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | select: Local Model (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | One-Tap AI Auto Enhance | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | apm: Mask 1 (your subject) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | select: Built-in (Offline) (Not supported offline) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | select: Local Model (Setup / Download needed) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | upm: AI Detailer (Magnific-style · Optional Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cfgBe: Auto / Best Available (Smart Default) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cfgBe: Google Gemini (Cloud API) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cfgGenBe: Local AI Endpoint (Diffusion / Ollama) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | sg-gpu-mode-select: Auto (Balanced) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | sort-scope: All Library Photos | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | sort-scope: Selected Photos Only | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | sort-scope: Active Filter Collection | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | sort-scope: Folder / Filename Filter | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | gs-chat-model: gemini-4-carbon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | gs-chat-model: gemini-4-argon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | gs-chat-model: gemini-4-hydrogen | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | gs-chat-model: gemini-3.1-flash-lite | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | qst3-cmp-cat: AI & Retouching | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Develop | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Develop ▼ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Color & Tone ▼ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Lens & Lab ▼ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Export & Showcase ▼ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | 🔇 Muted | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Download App | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Theme: Classic | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Mode: Beginner | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Ref View | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | ? | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Soft Proof (S) | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Panels | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Undo | General Tool | No-op | **Not Working** | 2/10 | No image change (0.24%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | Redo | General Tool | No-op | **Not Working** | 2/10 | No image change (0.23%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Develop | Split | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Select | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Lens B/A | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Develop | Fit | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | select: Auto / Best Available | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | select: ChatGPT (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | select: Local Model (Installed · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | cmGenAction: Gen: Remove Object | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cmGenAction: Gen: Replace Background | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cmGenAction: Gen: Change Sky | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cmGenAction: Gen: Relight Scene | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cmGenAction: Gen: Extend Canvas | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baimode: Auto edit each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baimode: AI Enhance each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baimode: Match photos to a reference photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baimode: Upscale · makes copies (Built-in or ONNX Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baistylestyle: Auto-Detect Photo Genre (Per-Photo) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | bai3base: AI Enhance (or Match Reference if set) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | bai3base: Auto AI edit | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baium: AI Detailer (Magnific-style) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baiculleng: Auto / Best Available Vision or Telemetry | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | baiculleng: Gemini Vision AI (Focus, Eyes & Composition) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | select: Gemini (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | select: ChatGPT (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | select: Local Model (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | apm: Mask 1 (your subject) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | select: Built-in (Offline) (Not supported offline) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | select: Local Model (Setup / Download needed) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.02%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Map | upm: AI Detailer (Magnific-style · Optional Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cfgBe: Auto / Best Available (Smart Default) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cfgBe: Google Gemini (Cloud API) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cfgGenBe: Local AI Endpoint (Diffusion / Ollama) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | sg-gpu-mode-select: Auto (Balanced) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | sort-scope: All Library Photos | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | sort-scope: Selected Photos Only | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | sort-scope: Active Filter Collection | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | sort-scope: Folder / Filename Filter | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | gs-chat-model: gemini-4-carbon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | gs-chat-model: gemini-4-argon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | gs-chat-model: gemini-4-hydrogen | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | gs-chat-model: gemini-3.1-flash-lite | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | qst3-cmp-cat: AI & Retouching | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | sg-er-engine: Engine: Auto / Best Available | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | sg-er-engine: Engine: Gemini API | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | Download App | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | Theme: Neon | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | Mode: Pro | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | ? | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Map | cmscope: Open photo | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cmscope: Selected | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | cmGenAction: Chat & Sliders | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Flag: Picked ✓ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Flag: Rejected ✕ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Flag: Clear | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Rating: 5 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Rating: 4 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Rating: 3 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Color: Red | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Color: Yellow | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Color: Green | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Color: Blue | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Map | lrc3-paint-act: Color: Purple | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | select: Auto / Best Available | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.02%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | select: ChatGPT (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | select: Local Model (Installed · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | cmGenAction: Gen: Remove Object | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cmGenAction: Gen: Replace Background | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cmGenAction: Gen: Change Sky | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cmGenAction: Gen: Relight Scene | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cmGenAction: Gen: Extend Canvas | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baimode: Auto edit each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baimode: AI Enhance each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baimode: Match photos to a reference photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baimode: Upscale · makes copies (Built-in or ONNX Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baistylestyle: Auto-Detect Photo Genre (Per-Photo) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | bai3base: AI Enhance (or Match Reference if set) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | bai3base: Auto AI edit | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baium: AI Detailer (Magnific-style) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baiculleng: Auto / Best Available Vision or Telemetry | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | baiculleng: Gemini Vision AI (Focus, Eyes & Composition) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | select: Gemini (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | select: ChatGPT (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | select: Local Model (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | apm: Mask 1 (your subject) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | select: Built-in (Offline) (Not supported offline) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | select: Local Model (Setup / Download needed) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Book | upm: AI Detailer (Magnific-style · Optional Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cfgBe: Auto / Best Available (Smart Default) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cfgBe: Google Gemini (Cloud API) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cfgGenBe: Local AI Endpoint (Diffusion / Ollama) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | sg-gpu-mode-select: Auto (Balanced) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | sort-scope: All Library Photos | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | sort-scope: Selected Photos Only | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | sort-scope: Active Filter Collection | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | sort-scope: Folder / Filename Filter | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | gs-chat-model: gemini-4-carbon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | gs-chat-model: gemini-4-argon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | gs-chat-model: gemini-4-hydrogen | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | gs-chat-model: gemini-3.1-flash-lite | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | qst3-cmp-cat: AI & Retouching | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | sg-er-engine: Engine: Auto / Best Available | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | sg-er-engine: Engine: Gemini API | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | Download App | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | Theme: Classic | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | Mode: Beginner | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | Cloud | General Tool | Worked | **Needs Improvement** | 6/10 | Strong shift (Brightness 102.8->32.4, Sat 55.8%). | Calibrate default strength and expose fine intensity/feathering controls. |
| default | Book | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | Lights Out | General Tool | Worked | **Needs Improvement** | 6/10 | Strong shift (Brightness 102.8->26.5, Sat 51.3%). | Calibrate default strength and expose fine intensity/feathering controls. |
| default | Book | Commands Ctrl+P | General Tool | Worked | **Needs Improvement** | 6/10 | Strong shift (Brightness 102.8->26.5, Sat 51.3%). | Calibrate default strength and expose fine intensity/feathering controls. |
| default | Book | ? | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Book | cmscope: Open photo | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cmscope: Selected | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | cmGenAction: Chat & Sliders | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Flag: Picked ✓ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Flag: Rejected ✕ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Flag: Clear | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Rating: 5 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Rating: 4 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Rating: 3 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Color: Red | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Color: Yellow | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Color: Green | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Color: Blue | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Book | lrc3-paint-act: Color: Purple | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | select: Auto / Best Available | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | select: ChatGPT (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | select: Local Model (Installed · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | cmGenAction: Gen: Remove Object | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cmGenAction: Gen: Replace Background | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cmGenAction: Gen: Change Sky | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cmGenAction: Gen: Relight Scene | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cmGenAction: Gen: Extend Canvas | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baimode: Auto edit each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baimode: AI Enhance each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baimode: Match photos to a reference photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baimode: Upscale · makes copies (Built-in or ONNX Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baistylestyle: Auto-Detect Photo Genre (Per-Photo) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | bai3base: AI Enhance (or Match Reference if set) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | bai3base: Auto AI edit | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baium: AI Detailer (Magnific-style) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baiculleng: Auto / Best Available Vision or Telemetry | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | baiculleng: Gemini Vision AI (Focus, Eyes & Composition) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | select: Gemini (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | select: ChatGPT (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | select: Local Model (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | apm: Mask 1 (your subject) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | select: Built-in (Offline) (Not supported offline) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | select: Local Model (Setup / Download needed) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Slideshow | upm: AI Detailer (Magnific-style · Optional Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cfgBe: Auto / Best Available (Smart Default) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cfgBe: Google Gemini (Cloud API) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cfgGenBe: Local AI Endpoint (Diffusion / Ollama) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | sg-gpu-mode-select: Auto (Balanced) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | sort-scope: All Library Photos | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | sort-scope: Selected Photos Only | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | sort-scope: Active Filter Collection | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | sort-scope: Folder / Filename Filter | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | gs-chat-model: gemini-4-carbon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | gs-chat-model: gemini-4-argon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | gs-chat-model: gemini-4-hydrogen | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | gs-chat-model: gemini-3.1-flash-lite | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | qst3-cmp-cat: AI & Retouching | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | sg-er-engine: Engine: Auto / Best Available | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | sg-er-engine: Engine: Gemini API | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | Download App | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | Theme: Neon | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | Mode: Pro | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | ? | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Slideshow | cmscope: Open photo | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cmscope: Selected | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | cmGenAction: Chat & Sliders | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Flag: Picked ✓ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Flag: Rejected ✕ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Flag: Clear | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Rating: 5 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Rating: 4 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Rating: 3 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Color: Red | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Color: Yellow | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Color: Green | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Color: Blue | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Slideshow | lrc3-paint-act: Color: Purple | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | select: Auto / Best Available | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | select: ChatGPT (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | select: Local Model (Installed · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | cmGenAction: Gen: Remove Object | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cmGenAction: Gen: Replace Background | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cmGenAction: Gen: Change Sky | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cmGenAction: Gen: Relight Scene | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cmGenAction: Gen: Extend Canvas | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baimode: Auto edit each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baimode: AI Enhance each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baimode: Match photos to a reference photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baimode: Upscale · makes copies (Built-in or ONNX Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baistylestyle: Auto-Detect Photo Genre (Per-Photo) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | bai3base: AI Enhance (or Match Reference if set) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | bai3base: Auto AI edit | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baium: AI Detailer (Magnific-style) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baiculleng: Auto / Best Available Vision or Telemetry | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | baiculleng: Gemini Vision AI (Focus, Eyes & Composition) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | select: Gemini (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | select: ChatGPT (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | select: Local Model (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | apm: Mask 1 (your subject) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | select: Built-in (Offline) (Not supported offline) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | select: Local Model (Setup / Download needed) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | Web | upm: AI Detailer (Magnific-style · Optional Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cfgBe: Auto / Best Available (Smart Default) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cfgBe: Google Gemini (Cloud API) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cfgGenBe: Local AI Endpoint (Diffusion / Ollama) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | sg-gpu-mode-select: Auto (Balanced) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | sort-scope: All Library Photos | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | sort-scope: Selected Photos Only | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | sort-scope: Active Filter Collection | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | sort-scope: Folder / Filename Filter | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | gs-chat-model: gemini-4-carbon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | gs-chat-model: gemini-4-argon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | gs-chat-model: gemini-4-hydrogen | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | gs-chat-model: gemini-3.1-flash-lite | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | qst3-cmp-cat: AI & Retouching | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | sg-er-engine: Engine: Auto / Best Available | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | sg-er-engine: Engine: Gemini API | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | Download App | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | Theme: Classic | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | Mode: Beginner | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | ? | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | Web | cmscope: Open photo | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cmscope: Selected | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | cmGenAction: Chat & Sliders | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Flag: Picked ✓ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Flag: Rejected ✕ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Flag: Clear | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Rating: 5 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Rating: 4 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Rating: 3 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Color: Red | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Color: Yellow | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Color: Green | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Color: Blue | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | Web | lrc3-paint-act: Color: Purple | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | select: Auto / Best Available | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | select: ChatGPT (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | select: Local Model (Installed · Ready) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | cmGenAction: Gen: Remove Object | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cmGenAction: Gen: Replace Background | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cmGenAction: Gen: Change Sky | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cmGenAction: Gen: Relight Scene | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cmGenAction: Gen: Extend Canvas | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baimode: Auto edit each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baimode: AI Enhance each photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baimode: Match photos to a reference photo (Built-in) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baimode: Upscale · makes copies (Built-in or ONNX Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baistylestyle: Auto-Detect Photo Genre (Per-Photo) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | bai3base: AI Enhance (or Match Reference if set) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | bai3base: Auto AI edit | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baium: AI Detailer (Magnific-style) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baiculleng: Auto / Best Available Vision or Telemetry | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | baiculleng: Gemini Vision AI (Focus, Eyes & Composition) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | select: Gemini (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | select: ChatGPT (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0.02%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | select: Local Model (N/A for this tool) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | apm: Mask 1 (your subject) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | select: Built-in (Offline) (Not supported offline) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | select: Local Model (Setup / Download needed) | AI Tool | No-op | **Not Working** | 2/10 | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic and visible state/preview feedback. |
| default | File Sorter | upm: AI Detailer (Magnific-style · Optional Model) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cfgBe: Auto / Best Available (Smart Default) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cfgBe: Google Gemini (Cloud API) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cfgGenBe: Local AI Endpoint (Diffusion / Ollama) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cfgGenBe: OpenCV Telea / Navier-Stokes Inpaint (Desktop weights requir | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cfgGenBe: Local Diffusion Inpaint (Diffusers + Torch) (Desktop weights | Other Removal | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | sg-gpu-mode-select: Auto (Balanced) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | sort-scope: All Library Photos | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | sort-scope: Selected Photos Only | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | sort-scope: Active Filter Collection | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | sort-scope: Folder / Filename Filter | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | gs-chat-model: gemini-4-carbon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | gs-chat-model: gemini-4-argon | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | gs-chat-model: gemini-4-hydrogen | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | gs-chat-model: gemini-3.1-flash-lite | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | qst3-cmp-cat: AI & Retouching | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | sg-er-engine: Engine: Auto / Best Available | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | sg-er-engine: Engine: Gemini API | AI Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | Download App | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | Theme: Neon | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | Mode: Pro | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | ? | General Tool | Worked | **Satisfactory** | 8/10 | None obvious from telemetry. | Add before/after split preview and refine edge/detail preservation. |
| default | File Sorter | cmscope: Open photo | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cmscope: Selected | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | cmGenAction: Chat & Sliders | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Flag: Picked ✓ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Flag: Rejected ✕ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Flag: Clear | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Rating: 5 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Rating: 4 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Rating: 3 ★ | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Color: Red | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Color: Yellow | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Color: Green | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Color: Blue | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
| default | File Sorter | lrc3-paint-act: Color: Purple | General Tool | Failed | **Not Working** | 1/10 | Interaction/execution failed: CSS is not defined | Check control selector, custom dropdown/listbox interaction, modal/overlay blocking, or async handler for this tool. |
