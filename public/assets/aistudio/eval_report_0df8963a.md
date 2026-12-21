# Photorium Full Evaluation Report

## App Overview & Architecture Details

- **App:** Photorium (Photorium-Studio, v1.86.0)
- **Stack:** Windows Desktop App (Electron + Node/Express + SQLite)
- **Description:** Photorium (Photorium-Studio, v1.86.0) is a Windows desktop photography and RAW/image editing application built with Electron, Node/Express, and SQLite. It organizes workflows across Library, Develop, Map, Book, Slideshow, Web, and File Sorter, combining canvas/preview rendering, built-in offline/local/AI/enhancement tools, and UI/state controls evaluated via CDP/Playwright.
- **Window Title / URL:** `Photorium` | `http://127.0.0.1:53544/`
- **Max Control Timeout:** 120s (2 minutes)
- **Scanned Tabs:** Library, Develop (Detected in UI: Library, Develop, Map, Book, Slideshow, Print, Web, File Sorter)
- **DOM Snapshot Counts:** Buttons/Roles=721, Selects=101, Canvases=24, Images=12
- **Overall Run Metrics:** Avg Score=7.02/10, Avg Control Time=1.11s, Worked=240, No-op=47, Failed/Partial=0, Page Errors=0

- **Connection:** `CDP (http://127.0.0.1:9222)`
- **Gemini API Key:** Enabled
- **Tester Images:** Default app view
- **Total Time:** 794.5s (capped at 1800s)
- **Skipped by Config:** Print tab, Search, Mic/Voice (auto-dismissed popups)
- **Items Evaluated:** 287 (Samsung Object Eraser: 0 | Other Removal Tools: 6 | Other AI Tools: 139)

## 1. Samsung Object Eraser (Dedicated Check)

- **Not Found in Visible UI:** No control explicitly matching Samsung Object Eraser was detected in the scanned tabs/views.

## 2. Other Object Removal / Eraser Tools

- **[Library | in_app_1_golden_landscape_jpg] cmGenAction: Gen: Remove Object** → **Not Working** (No-op, 2/10, 2.34s / Fast)
  - Why this score: Scored 2/10 because activating the control after 2.34s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] ✦ Eraser** → **Satisfactory** (Worked, 8/10, 2.12s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 2.12s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_1_golden_landscape_jpg] Chat & Sliders Gen: Remove Object Gen: Replace Background Gen: Change ** → **Not Working** (No-op, 2/10, 2.1s / Fast)
  - Why this score: Scored 2/10 because activating the control after 2.1s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] cmGenAction: Gen: Remove Object** → **Not Working** (No-op, 2/10, 2.33s / Fast)
  - Why this score: Scored 2/10 because activating the control after 2.33s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_image_2] ✦ Eraser** → **Satisfactory** (Worked, 8/10, 2.11s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 2.11s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_3] ✦ Eraser** → **Satisfactory** (Worked, 8/10, 2.12s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 2.12s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.

## 3. All Other AI Tools Across the App

- **[Library | in_app_1_golden_landscape_jpg] AI & Academy ▼** → **Satisfactory** (Worked, 8/10, 1.75s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.75s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] select: Built-in (Offline) (Offline · Ready)** → **Satisfactory** (Worked, 8/10, 1.93s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] select: Gemini (Needs Key / Opt-in)** → **Not Working** (No-op, 2/10, 1.92s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.92s produced no meaningful image change (0.02%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0.02%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0.02%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] AI File Sorter** → **Satisfactory** (Worked, 8/10, 1.73s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.73s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] Stitch Panorama** → **Satisfactory** (Worked, 8/10, 2.52s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 2.52s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] All** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] Sharp** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] Blurry** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] Duplicates** → **Satisfactory** (Worked, 8/10, 1.7s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.7s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] Under-exp** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] Over-exp** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] B&W** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] Review Rejects** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] AI Story-Match Selected** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] All photos Sort: Scene · Balanced Color (3) Sort: Type · JPEG Photos (** → **Satisfactory** (Worked, 8/10, 1.7s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.7s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] fc: Sort: Scene · Balanced Color (3)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] fc: Sort: Type · JPEG Photos (3)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] ac: Sort: Scene · Balanced Color** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] ac: Sort: Type · JPEG Photos** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] baimode: AI Enhance each photo (Built-in)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] baimode: Match photos to a reference photo (Built-in)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] baimode: Restore old photos · makes copies (Local OpenCV)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] baimode: Colorize with AI · makes copies (Local Model Download)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] baimode: Upscale · makes copies (Built-in or ONNX Model)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] bai3base: Auto AI edit** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.).
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation (May require thumbnail/batch selection or an explicit Apply/Run step.).
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] baiculleng: Built-in Offline Telemetry (Sharpness & Exposure)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0.02%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0.02%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0.02%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] apm: Mask 1 (your subject)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] upm: Standard Bicubic (Built-in Offline)** → **Not Working** (No-op, 2/10, 1.92s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.92s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] sg-rt-mode-select: Lightweight Web App Mode (Gates Heavy/Local Tools t** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] sort-scope: Selected Photos Only** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] gs-chat-model: gemini-2.5-pro (Deep Reasoning)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_1_golden_landscape_jpg] Summon LumiBot** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Satisfactory** (Worked, 8/10, 1.93s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_1_golden_landscape_jpg] qst3-cmp-cat: AI & Retouching** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] AI & Academy ▼** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_1_golden_landscape_jpg] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10, 1.73s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.73s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_1_golden_landscape_jpg] AI Chat** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_1_golden_landscape_jpg] Match** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_1_golden_landscape_jpg] AI Settings** → **Not Working** (No-op, 2/10, 1.71s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.71s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] Auto / Best Available Built-in (Offline) (Offline · Ready) Gemini (Nee** → **Not Working** (No-op, 2/10, 1.7s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.7s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] select: Built-in (Offline) (Offline · Ready)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] AUTO · LOCAL MODEL** → **Not Working** (No-op, 2/10, 1.71s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.71s produced no meaningful image change (0.02%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0.02%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0.02%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] Match photo...** → **Not Working** (No-op, 2/10, 1.71s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.71s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] fc: Sort: Scene · Balanced Color (3)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] ac: Sort: Scene · Balanced Color** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] baimode: Auto edit each photo (Built-in)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.).
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation (May require thumbnail/batch selection or an explicit Apply/Run step.).
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] bai3base: Auto AI edit** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.).
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation (May require thumbnail/batch selection or an explicit Apply/Run step.).
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] baiculleng: Built-in Offline Telemetry (Sharpness & Exposure)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] apm: Mask 1 (your subject)** → **Satisfactory** (Worked, 8/10, 1.73s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.73s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_1_golden_landscape_jpg] upm: Standard Bicubic (Built-in Offline)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] cfgBe: Auto / Best Available (Smart Default)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1)** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] sg-rt-mode-select: Lightweight Web App Mode (Gates Heavy/Local Tools t** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0.01%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0.01%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0.01%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] sort-scope: Selected Photos Only** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] gs-chat-model: gemini-4-argon** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Develop | in_app_1_golden_landscape_jpg] Summon LumiBot** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_1_golden_landscape_jpg] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Satisfactory** (Worked, 8/10, 1.93s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_1_golden_landscape_jpg] qst3-cmp-cat: AI & Retouching** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_image_2] AI & Academy ▼** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Launch AI Learning Academy** → **Satisfactory** (Worked, 8/10, 1.77s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.77s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] AI File Sorter** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Stitch Panorama** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] All** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Sharp** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Blurry** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Duplicates** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Under-exp** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Over-exp** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] B&W** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Review Rejects** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] AI Story-Match Selected** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] fc: Sort: Scene · Balanced Color (3)** → **Satisfactory** (Worked, 8/10, 1.99s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] ac: Sort: Scene · Balanced Color** → **Satisfactory** (Worked, 8/10, 1.99s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] ac: Sort: Type · JPEG Photos** → **Satisfactory** (Worked, 8/10, 1.99s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] baimode: Auto edit each photo (Built-in)** → **Satisfactory** (Worked, 8/10, 1.98s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] baimode: AI Enhance each photo (Built-in)** → **Satisfactory** (Worked, 8/10, 1.98s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Satisfactory** (Worked, 8/10, 1.99s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Satisfactory** (Worked, 8/10, 1.99s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Satisfactory** (Worked, 8/10, 1.98s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] baimode: Match photos to a reference photo (Built-in)** → **Satisfactory** (Worked, 8/10, 1.99s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] baimode: Restore old photos · makes copies (Local OpenCV)** → **Satisfactory** (Worked, 8/10, 1.96s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.96s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] baimode: Colorize with AI · makes copies (Local Model Download)** → **Satisfactory** (Worked, 8/10, 1.98s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] Summon LumiBot** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Satisfactory** (Worked, 8/10, 1.98s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] sg-er-engine: Engine: Built-in (Offline)** → **Satisfactory** (Worked, 8/10, 1.99s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] sg-er-engine: Engine: Gemini API** → **Satisfactory** (Worked, 8/10, 1.98s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_2] sg-er-engine: Engine: Local Model** → **Satisfactory** (Worked, 8/10, 1.98s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_2] AI & Academy ▼** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_2] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_2] One-Tap AI Auto Enhance** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_2] Summon LumiBot** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_2] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Satisfactory** (Worked, 8/10, 1.94s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.94s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_2] sg-er-engine: Engine: Built-in (Offline)** → **Satisfactory** (Worked, 8/10, 1.93s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_2] sg-er-engine: Engine: Gemini API** → **Satisfactory** (Worked, 8/10, 1.93s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_2] sg-er-engine: Engine: Local Model** → **Not Working** (No-op, 2/10, 1.93s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0.09%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0.09%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0.09%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_image_3] AI & Academy ▼** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] AI File Sorter** → **Satisfactory** (Worked, 8/10, 1.74s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.74s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Stitch Panorama** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] All** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Sharp** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Blurry** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Duplicates** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Under-exp** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Over-exp** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] B&W** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Review Rejects** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] AI Story-Match Selected** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] All photos Sort: Scene · Balanced Color (3) Sort: Type · JPEG Photos (** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] fc: Sort: Scene · Balanced Color (3)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Choose... Sort: Scene · Balanced Color Sort: Type · JPEG Photos** → **Not Working** (No-op, 2/10, 1.7s / Fast)
  - Why this score: Scored 2/10 because activating the control after 1.7s produced no meaningful image change (0.13%) and no UI/state feedback.
  - Failure diagnosis: Produced no canvas/pixel change (0.13%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure.
  - Bad: No image change (0.13%) and no UI/state feedback detected after activation.
  - How to improve: Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates.
- **[Library | in_app_image_3] ac: Sort: Scene · Balanced Color** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] ac: Sort: Type · JPEG Photos** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Remove from this collection** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] baimode: Auto edit each photo (Built-in)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] baimode: AI Enhance each photo (Built-in)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] baimode: AI Style Studio · Editor & Subject AI (Built-in)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] baimode: 3-Phase AI Batch (Edit, Examine & Refine)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] baimode: Match photos to a reference photo (Built-in)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] baimode: Restore old photos · makes copies (Local OpenCV)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] baimode: Colorize with AI · makes copies (Local Model Download)** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] Summon LumiBot** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Satisfactory** (Worked, 8/10, 1.94s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.94s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] sg-er-engine: Engine: Built-in (Offline)** → **Satisfactory** (Worked, 8/10, 1.93s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] sg-er-engine: Engine: Gemini API** → **Satisfactory** (Worked, 8/10, 1.93s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Library | in_app_image_3] sg-er-engine: Engine: Local Model** → **Satisfactory** (Worked, 8/10, 1.93s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_3] AI & Academy ▼** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_3] ✦ Gemini Studio** → **Satisfactory** (Worked, 8/10, 1.72s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_3] AI Chat** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_3] Summon LumiBot** → **Satisfactory** (Worked, 8/10, 1.71s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.
- **[Develop | in_app_image_3] qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email)** → **Satisfactory** (Worked, 8/10, 1.94s / Fast)
  - Why this score: Scored 8/10 because it executed cleanly in 1.94s (Fast) without errors or heavy clipping, with room for split preview and detail polish.
  - Failure diagnosis: None.
  - Bad: None obvious from telemetry.
  - How to improve: Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness.

## 4. Full Evaluated Items Table

| Image | Tab | Item | Category | Status | Verdict | Score | Speed | Why This Score | Failure Diagnosis | What Is Bad | How To Improve |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| in_app_1_golden_landscape_jpg | Library | AI & Academy ▼ | AI Tool | Worked | **Satisfactory** | 8/10 | 1.75s (Fast) | Scored 8/10 because it executed cleanly in 1.75s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | select: Built-in (Offline) (Offline · Ready) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.93s (Fast) | Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | select: Gemini (Needs Key / Opt-in) | AI Tool | No-op | **Not Working** | 2/10 | 1.92s (Fast) | Scored 2/10 because activating the control after 1.92s produced no meaningful image change (0.02%) and no UI/state feedback. | Produced no canvas/pixel change (0.02%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.02%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | cmGenAction: Gen: Remove Object | Other Removal | No-op | **Not Working** | 2/10 | 2.34s (Fast) | Scored 2/10 because activating the control after 2.34s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | AI File Sorter | AI Tool | Worked | **Satisfactory** | 8/10 | 1.73s (Fast) | Scored 8/10 because it executed cleanly in 1.73s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Stitch Panorama | AI Tool | Worked | **Satisfactory** | 8/10 | 2.52s (Fast) | Scored 8/10 because it executed cleanly in 2.52s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | All | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Sharp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Blurry | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Duplicates | AI Tool | Worked | **Satisfactory** | 8/10 | 1.7s (Fast) | Scored 8/10 because it executed cleanly in 1.7s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Under-exp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Over-exp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | B&W | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Review Rejects | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | AI Story-Match Selected | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | All photos Sort: Scene · Balanced Color (3) Sort: Type · JPEG Photos ( | AI Tool | Worked | **Satisfactory** | 8/10 | 1.7s (Fast) | Scored 8/10 because it executed cleanly in 1.7s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | fc: Sort: Scene · Balanced Color (3) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | fc: Sort: Type · JPEG Photos (3) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | ac: Sort: Scene · Balanced Color | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | ac: Sort: Type · JPEG Photos | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | baimode: AI Enhance each photo (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | baimode: Match photos to a reference photo (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | baimode: Restore old photos · makes copies (Local OpenCV) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | baimode: Upscale · makes copies (Built-in or ONNX Model) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | bai3base: Auto AI edit | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). | Produced no canvas/pixel change (0%) and no DOM/UI state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation (May require thumbnail/batch selection or an explicit Apply/Run step.). | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | baiculleng: Built-in Offline Telemetry (Sharpness & Exposure) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0.02%) and no UI/state feedback. | Produced no canvas/pixel change (0.02%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.02%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | apm: Mask 1 (your subject) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | upm: Standard Bicubic (Built-in Offline) | AI Tool | No-op | **Not Working** | 2/10 | 1.92s (Fast) | Scored 2/10 because activating the control after 1.92s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | cfgBe: Auto / Best Available (Smart Default) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | sg-rt-mode-select: Lightweight Web App Mode (Gates Heavy/Local Tools t | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | sort-scope: Selected Photos Only | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | gs-chat-model: gemini-2.5-pro (Deep Reasoning) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.93s (Fast) | Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | qst3-cmp-cat: AI & Retouching | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Develop ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Color & Tone ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Lens & Lab ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Export & Showcase ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | 🔊 Sound | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Settings | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Download App | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Theme: Neon | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Mode: Pro | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | v1.86.3 | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | ? | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | cmscope: Selected | General Tool | No-op | **Not Working** | 2/10 | 0.6s (Fast) | Scored 2/10 because activating the control after 0.6s produced no meaningful image change (0.14%) and no UI/state feedback. | Produced no canvas/pixel change (0.14%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.14%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | Essential | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Full Pro Studio | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Multi-Exposure | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Painter: Off | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Library | Flag: Picked ✓ Flag: Rejected ✕ Flag: Clear Rating: 5 ★ Rating: 4 ★ Ra | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0%) and no UI/state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). | Produced no canvas/pixel change (0%) and no DOM/UI state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation (May require thumbnail/batch selection or an explicit Apply/Run step.). | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Library | lrc3-paint-act: Flag: Rejected ✕ | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | AI & Academy ▼ | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | 1.73s (Fast) | Scored 8/10 because it executed cleanly in 1.73s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | AI Chat | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | ✦ Eraser | Other Removal | Worked | **Satisfactory** | 8/10 | 2.12s (Fast) | Scored 8/10 because it executed cleanly in 2.12s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Match | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | AI Settings | AI Tool | No-op | **Not Working** | 2/10 | 1.71s (Fast) | Scored 2/10 because activating the control after 1.71s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Auto / Best Available Built-in (Offline) (Offline · Ready) Gemini (Nee | AI Tool | No-op | **Not Working** | 2/10 | 1.7s (Fast) | Scored 2/10 because activating the control after 1.7s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | select: Built-in (Offline) (Offline · Ready) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | AUTO · LOCAL MODEL | AI Tool | No-op | **Not Working** | 2/10 | 1.71s (Fast) | Scored 2/10 because activating the control after 1.71s produced no meaningful image change (0.02%) and no UI/state feedback. | Produced no canvas/pixel change (0.02%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.02%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Chat & Sliders Gen: Remove Object Gen: Replace Background Gen: Change  | Other Removal | No-op | **Not Working** | 2/10 | 2.1s (Fast) | Scored 2/10 because activating the control after 2.1s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | cmGenAction: Gen: Remove Object | Other Removal | No-op | **Not Working** | 2/10 | 2.33s (Fast) | Scored 2/10 because activating the control after 2.33s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Match photo... | AI Tool | No-op | **Not Working** | 2/10 | 1.71s (Fast) | Scored 2/10 because activating the control after 1.71s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | fc: Sort: Scene · Balanced Color (3) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | ac: Sort: Scene · Balanced Color | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | baimode: Auto edit each photo (Built-in) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). | Produced no canvas/pixel change (0%) and no DOM/UI state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation (May require thumbnail/batch selection or an explicit Apply/Run step.). | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | bai3base: Auto AI edit | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). | Produced no canvas/pixel change (0%) and no DOM/UI state feedback (May require thumbnail/batch selection or an explicit Apply/Run step.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation (May require thumbnail/batch selection or an explicit Apply/Run step.). | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | baiculleng: Built-in Offline Telemetry (Sharpness & Exposure) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | apm: Mask 1 (your subject) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.73s (Fast) | Scored 8/10 because it executed cleanly in 1.73s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | upm: Standard Bicubic (Built-in Offline) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | cfgBe: Auto / Best Available (Smart Default) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | cfgGenBe: Gemini Image AI · Cloud API (gemini-nano-banana-2.1) | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | sg-rt-mode-select: Lightweight Web App Mode (Gates Heavy/Local Tools t | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0.01%) and no UI/state feedback. | Produced no canvas/pixel change (0.01%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | sort-scope: Selected Photos Only | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | gs-chat-model: gemini-4-argon | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.93s (Fast) | Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | qst3-cmp-cat: AI & Retouching | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Develop ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Color & Tone ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Lens & Lab ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Export & Showcase ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | 🔇 Muted | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Download App | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Theme: Classic | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Mode: Pro | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | v1.86.3 | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Ref View | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | ? | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_1_golden_landscape_jpg | Develop | Soft Proof (S) | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0.14%) and no UI/state feedback. | Produced no canvas/pixel change (0.14%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.14%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Panels | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Undo | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0.01%) and no UI/state feedback (Tested before any prior edit history entry was recorded.). | Produced no canvas/pixel change (0.01%) and no DOM/UI state feedback (Tested before any prior edit history entry was recorded.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.01%) and no UI/state feedback detected after activation (Tested before any prior edit history entry was recorded.). | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Redo | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0%) and no UI/state feedback (Tested before any prior edit history entry was recorded.). | Produced no canvas/pixel change (0%) and no DOM/UI state feedback (Tested before any prior edit history entry was recorded.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation (Tested before any prior edit history entry was recorded.). | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Split | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0.01%) and no UI/state feedback. | Produced no canvas/pixel change (0.01%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Select | General Tool | No-op | **Not Working** | 2/10 | 0.38s (Fast) | Scored 2/10 because activating the control after 0.38s produced no meaningful image change (0%) and no UI/state feedback. | Produced no canvas/pixel change (0%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_1_golden_landscape_jpg | Develop | Lens B/A | General Tool | No-op | **Not Working** | 2/10 | 0.38s (Fast) | Scored 2/10 because activating the control after 0.38s produced no meaningful image change (0.01%) and no UI/state feedback. | Produced no canvas/pixel change (0.01%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.01%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_image_2 | Library | AI & Academy ▼ | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Launch AI Learning Academy | AI Tool | Worked | **Satisfactory** | 8/10 | 1.77s (Fast) | Scored 8/10 because it executed cleanly in 1.77s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | AI File Sorter | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Stitch Panorama | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | All | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Sharp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Blurry | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Duplicates | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Under-exp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Over-exp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | B&W | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Review Rejects | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | AI Story-Match Selected | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | fc: Sort: Scene · Balanced Color (3) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.99s (Fast) | Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | ac: Sort: Scene · Balanced Color | AI Tool | Worked | **Satisfactory** | 8/10 | 1.99s (Fast) | Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | ac: Sort: Type · JPEG Photos | AI Tool | Worked | **Satisfactory** | 8/10 | 1.99s (Fast) | Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | baimode: Auto edit each photo (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.98s (Fast) | Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | baimode: AI Enhance each photo (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.98s (Fast) | Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.99s (Fast) | Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.99s (Fast) | Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.98s (Fast) | Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | baimode: Match photos to a reference photo (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.99s (Fast) | Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | baimode: Restore old photos · makes copies (Local OpenCV) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.96s (Fast) | Scored 8/10 because it executed cleanly in 1.96s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.98s (Fast) | Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.98s (Fast) | Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | sg-er-engine: Engine: Built-in (Offline) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.99s (Fast) | Scored 8/10 because it executed cleanly in 1.99s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | sg-er-engine: Engine: Gemini API | AI Tool | Worked | **Satisfactory** | 8/10 | 1.98s (Fast) | Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | sg-er-engine: Engine: Local Model | AI Tool | Worked | **Satisfactory** | 8/10 | 1.98s (Fast) | Scored 8/10 because it executed cleanly in 1.98s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Develop ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Color & Tone ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Lens & Lab ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Export & Showcase ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | 🔊 Sound | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Settings | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Download App | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Theme: Neon | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Mode: Beginner | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | v1.86.3 | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | 0.41s (Fast) | Scored 8/10 because it executed cleanly in 0.41s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | ? | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Show All Photos | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Essential | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Full Pro Studio | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0.09%) and no UI/state feedback. | Produced no canvas/pixel change (0.09%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.09%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_image_2 | Library | Import Photo | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Pro Mode | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Library | Multi-Exposure | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | AI & Academy ▼ | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | ✦ Eraser | Other Removal | Worked | **Satisfactory** | 8/10 | 2.11s (Fast) | Scored 8/10 because it executed cleanly in 2.11s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | One-Tap AI Auto Enhance | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.94s (Fast) | Scored 8/10 because it executed cleanly in 1.94s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | sg-er-engine: Engine: Built-in (Offline) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.93s (Fast) | Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | sg-er-engine: Engine: Gemini API | AI Tool | Worked | **Satisfactory** | 8/10 | 1.93s (Fast) | Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | sg-er-engine: Engine: Local Model | AI Tool | No-op | **Not Working** | 2/10 | 1.93s (Fast) | Scored 2/10 because activating the control after 1.93s produced no meaningful image change (0.09%) and no UI/state feedback. | Produced no canvas/pixel change (0.09%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.09%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_image_2 | Develop | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Develop ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Color & Tone ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Lens & Lab ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Export & Showcase ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | 🔇 Muted | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Download App | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Theme: Classic | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Mode: Beginner | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | v1.86.3 | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Ref View | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | ? | General Tool | Worked | **Satisfactory** | 8/10 | 0.41s (Fast) | Scored 8/10 because it executed cleanly in 0.41s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Soft Proof (S) | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Panels | General Tool | No-op | **Not Working** | 2/10 | 0.38s (Fast) | Scored 2/10 because activating the control after 0.38s produced no meaningful image change (0.11%) and no UI/state feedback. | Produced no canvas/pixel change (0.11%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.11%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_image_2 | Develop | Undo | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Redo | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Split | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Select | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_2 | Develop | Lens B/A | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | AI & Academy ▼ | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | AI File Sorter | AI Tool | Worked | **Satisfactory** | 8/10 | 1.74s (Fast) | Scored 8/10 because it executed cleanly in 1.74s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Stitch Panorama | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | All | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Sharp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Blurry | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Duplicates | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Under-exp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Over-exp | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | B&W | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Review Rejects | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | AI Story-Match Selected | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | All photos Sort: Scene · Balanced Color (3) Sort: Type · JPEG Photos ( | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | fc: Sort: Scene · Balanced Color (3) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Choose... Sort: Scene · Balanced Color Sort: Type · JPEG Photos | AI Tool | No-op | **Not Working** | 2/10 | 1.7s (Fast) | Scored 2/10 because activating the control after 1.7s produced no meaningful image change (0.13%) and no UI/state feedback. | Produced no canvas/pixel change (0.13%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.13%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_image_3 | Library | ac: Sort: Scene · Balanced Color | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | ac: Sort: Type · JPEG Photos | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Remove from this collection | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | baimode: Auto edit each photo (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | baimode: AI Enhance each photo (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | baimode: AI Style Studio · Editor & Subject AI (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | baimode: 3-Phase AI Batch (Edit, Examine & Refine) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | baimode: AI Smart Cull · Focus, Eyes & Framing (Cloud / Local) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | baimode: Match photos to a reference photo (Built-in) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | baimode: Restore old photos · makes copies (Local OpenCV) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | baimode: Colorize with AI · makes copies (Local Model Download) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.94s (Fast) | Scored 8/10 because it executed cleanly in 1.94s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | sg-er-engine: Engine: Built-in (Offline) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.93s (Fast) | Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | sg-er-engine: Engine: Gemini API | AI Tool | Worked | **Satisfactory** | 8/10 | 1.93s (Fast) | Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | sg-er-engine: Engine: Local Model | AI Tool | Worked | **Satisfactory** | 8/10 | 1.93s (Fast) | Scored 8/10 because it executed cleanly in 1.93s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Develop ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Color & Tone ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Lens & Lab ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Export & Showcase ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | 🔊 Sound | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Settings | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Download App | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Theme: Neon | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Mode: Pro | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | v1.86.3 | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | ? | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Show All Photos | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0.15%) and no UI/state feedback. | Produced no canvas/pixel change (0.15%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.15%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_image_3 | Library | Essential | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Full Pro Studio | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Multi-Exposure | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Painter: Off | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Library | Flag: Picked ✓ Flag: Rejected ✕ Flag: Clear Rating: 5 ★ Rating: 4 ★ Ra | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | AI & Academy ▼ | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | ✦ Gemini Studio | AI Tool | Worked | **Satisfactory** | 8/10 | 1.72s (Fast) | Scored 8/10 because it executed cleanly in 1.72s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | AI Chat | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | ✦ Eraser | Other Removal | Worked | **Satisfactory** | 8/10 | 2.12s (Fast) | Scored 8/10 because it executed cleanly in 2.12s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Summon LumiBot | AI Tool | Worked | **Satisfactory** | 8/10 | 1.71s (Fast) | Scored 8/10 because it executed cleanly in 1.71s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | qst-st-eng: Gemini 4 Hydrogen Vision (Deep Critique + Email) | AI Tool | Worked | **Satisfactory** | 8/10 | 1.94s (Fast) | Scored 8/10 because it executed cleanly in 1.94s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | File ▾ | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Develop ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Color & Tone ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Lens & Lab ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Export & Showcase ▼ | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | 🔇 Muted | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | 🎯 TAT Eyedropper | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Download App | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Theme: Classic | General Tool | Worked | **Satisfactory** | 8/10 | 0.4s (Fast) | Scored 8/10 because it executed cleanly in 0.4s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Mode: Pro | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Cloud | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Profile VIP | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | v1.86.3 | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Ref View | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Lights Out | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Commands Ctrl+P | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | ? | General Tool | Worked | **Satisfactory** | 8/10 | 0.39s (Fast) | Scored 8/10 because it executed cleanly in 0.39s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Soft Proof (S) | General Tool | Worked | **Satisfactory** | 8/10 | 0.38s (Fast) | Scored 8/10 because it executed cleanly in 0.38s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Panels | General Tool | No-op | **Not Working** | 2/10 | 0.37s (Fast) | Scored 2/10 because activating the control after 0.37s produced no meaningful image change (0.06%) and no UI/state feedback. | Produced no canvas/pixel change (0.06%) and no DOM/UI state feedback. Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.06%) and no UI/state feedback detected after activation. | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_image_3 | Develop | Undo | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Redo | General Tool | No-op | **Not Working** | 2/10 | 0.38s (Fast) | Scored 2/10 because activating the control after 0.38s produced no meaningful image change (0.18%) and no UI/state feedback (Tested before any prior edit history entry was recorded.). | Produced no canvas/pixel change (0.18%) and no DOM/UI state feedback (Tested before any prior edit history entry was recorded.). Likely unwired handler, missing prerequisite (such as selection/mask/backend/mode), or silent failure. | No image change (0.18%) and no UI/state feedback detected after activation (Tested before any prior edit history entry was recorded.). | Connect tool action to real processing logic, clear status/toast feedback, and visible preview/state updates. |
| in_app_image_3 | Develop | Split | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Select | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
| in_app_image_3 | Develop | Lens B/A | General Tool | Worked | **Satisfactory** | 8/10 | 0.37s (Fast) | Scored 8/10 because it executed cleanly in 0.37s (Fast) without errors or heavy clipping, with room for split preview and detail polish. | None. | None obvious from telemetry. | Add before/after split comparison preview, fine-tune edge/detail preservation, and maintain fast responsiveness. |
