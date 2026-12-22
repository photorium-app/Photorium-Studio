/* ShutterGlass client part 07/07: layers-2. Classic script (not a module) on purpose: all parts share one global scope and run in this order. */
if(typeof window!=='undefined'){const _g=window;if(typeof _g.CSS==='undefined')_g.CSS={};if(typeof _g.CSS.escape!=='function')_g.CSS.escape=v=>String(v).replace(/([^\w-])/g,'\\$1');if(typeof _g.CSS.supports!=='function')_g.CSS.supports=()=>false;}
const MDL_STATE={dir:'library/models',models:[],packages:[],recommendedPackageId:'speed',hardware:null,activePackageId:null,manifestPackageId:null,confirmId:null,pollers:{}};
const mdlEsc=t=>String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const mdlFmtMb=mb=>{const n=Number(mb||0);if(n>=1024)return (n/1024).toFixed(2)+' GB';return Math.round(n)+' MB'};
const mdlFmtTime=s=>{s=Math.max(0,Math.round(s||0));if(s<60)return s+'s';const m=Math.floor(s/60),r=s%60;return r?`${m}m ${r}s`:`${m}m`};
function mdlFormatErrText(raw){
 const s=String(raw||'');
 return s.replace(/https?:\/\/[^\s"'<>]+/g,u=>{
  try{const p=new URL(u);const pathPart=p.pathname.length>36?p.pathname.slice(0,32)+'…':p.pathname;return `${p.origin}${pathPart}`;}
  catch(_){return u.length>64?u.slice(0,60)+'…':u;}
 });
}
async function mdlCopyText(txt,btn){
 const val=String(txt||'');
 let ok=false;
 try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(val);ok=true;}}catch(_){}
 if(!ok){
  try{
   const ta=document.createElement('textarea');ta.value=val;ta.style.cssText='position:fixed;opacity:0;pointer-events:none';
   document.body.appendChild(ta);ta.select();ok=document.execCommand('copy');ta.remove();
  }catch(_){}
 }
 if(btn){
  const orig=btn.textContent;
  btn.textContent=ok?'Copied!':'Copy failed';
  setTimeout(()=>{btn.textContent=orig;},1800);
 }
}
function mdlDetectClientPlatform(){
 const ua=String(navigator.userAgent||'');
 if(/Android/i.test(ua)||Boolean(window.Capacitor?.isNativePlatform?.()&&/Android/i.test(ua)))return 'android';
 if(/Win/i.test(ua)||/Win/i.test(navigator.platform||''))return (MDL_STATE.hardware?.is32Bit?'win-x86':'win-x64');
 if(/Mac/i.test(ua)||/Mac/i.test(navigator.platform||''))return 'macos';
 if(/Linux/i.test(ua)||/Linux/i.test(navigator.platform||''))return 'linux';
 return 'web';
}
function resolveClientRuntimeBadges(m){
 const clientPlat=mdlDetectClientPlatform();
 const hw=MDL_STATE.hardware||{};
 const serverPlat=m.hostPlatform||hw.hostPlatform||'';
 // Prefer server-computed OS/arch providers when running on desktop/matching OS
 if(clientPlat!=='android'&&Array.isArray(m.activeProviders)&&m.activeProviders.length&&(!serverPlat||serverPlat===clientPlat)){
  return m.activeProviders.slice(0,3);
 }
 const fmts=(Array.isArray(m.formats)?m.formats:[]).map(f=>String(f));
 const upper=fmts.map(f=>f.toUpperCase());
 const out=[];
 if(clientPlat==='android'){
  if(upper.some(f=>f.includes('TFLITE')))out.push('TFLite');
  else if(upper.some(f=>f.includes('NCNN')))out.push('NCNN');
  else if(upper.some(f=>f.includes('ONNX')))out.push('ONNX');
  out.push('CPU / NNAPI');
  return Array.from(new Set(out)).slice(0,3);
 }
 if(m.ollamaTag){
  out.push('Ollama','GGUF');
  if(clientPlat==='macos')out.push('Metal');
  else if(clientPlat==='win-x86')out.push('CPU (32-bit)');
  else out.push(hw.gpu?.backend==='cuda'?'CUDA':(clientPlat==='win-x64'&&hw.gpu?.dedicated?'DirectML':'CPU'));
  return Array.from(new Set(out)).slice(0,3);
 }
 if(upper.some(f=>f.includes('ONNX')&&f.includes('INT8')))out.push('ONNX INT8');
 else if(upper.some(f=>f.includes('ONNX')))out.push('ONNX');
 else if(upper.some(f=>f.includes('SAFETENSORS')))out.push('Safetensors');
 if(clientPlat==='macos')out.push(upper.some(f=>f.includes('COREML'))?'CoreML':'Metal (MPS)');
 else if(clientPlat==='win-x86')out.push('CPU (32-bit)');
 else if(clientPlat==='win-x64')out.push(hw.gpu?.backend==='cuda'?'CUDA':(hw.gpu?.dedicated?'DirectML':'CPU'));
 else if(clientPlat==='linux')out.push(hw.gpu?.backend==='cuda'?'CUDA':'CPU');
 else out.push(upper.some(f=>f.includes('WEBGPU'))?'WebGPU':'WASM CPU');
 return Array.from(new Set(out)).slice(0,3);
}

function mdlCompatClass(verdict){
 if(verdict==='optimal')return 'sg-compat-optimal';
 if(verdict==='heavy')return 'sg-compat-heavy';
 if(verdict==='fallback')return 'sg-compat-good';
 return 'sg-compat-good';
}

function mdlCardHtml(m,compact){
 const job=m.activeJob;
 const jStatus=job&&job.status;
 const isDl=jStatus==='downloading'||jStatus==='verifying';
 const isPaused=jStatus==='paused';
 const isFailed=jStatus==='failed';
 const statusCls=m.installed?'cfg-ok':isFailed?'sg-compat-heavy':(m.builtinFallbackReady!==false&&!m.ollamaTag?'cfg-ok':'cfg-no');
 const statusTxt=m.installed?'Ready'
  :jStatus==='verifying'?'Verifying SHA-256...'
  :isDl?`Downloading ${job.progress||0}%`
  :isPaused?`Paused ${job.progress||0}%`
  :isFailed?'Failed'
  :(m.ollamaTag?'Ollama setup':(m.downloadUrl?'Ready (Built-in fallback)':'Ready (Built-in)'));
 const tierTag=m.tier?`<span class="sg-tier-tag">${mdlEsc(String(m.tier).replace(/_/g,' '))}</span>`:'';
 const runtimeList=resolveClientRuntimeBadges(m);
 const fmtTags=(!compact&&runtimeList.length)?runtimeList.map(f=>`<span class="sg-tier-tag">${mdlEsc(f)}</span>`).join(''):'';
 const compat=m.compatibility;
 const compatPill=compat&&!compact?`<span class="sg-compat-pill ${mdlCompatClass(compat.verdict)}">${mdlEsc(compat.label||'Compatible')}</span>`:'';
 const compatNote=(!compact&&compat&&(compat.verdict==='heavy'||compat.verdict==='fallback'))
  ?`<div style="font-size:10.5px;margin-top:4px;color:${compat.verdict==='heavy'?'#fca5a5':'#fde68a'}">${mdlEsc(compat.reason)}${compat.suggestedAlternative?` Better fit: <b>${mdlEsc(compat.suggestedAlternative)}</b>.`:''}</div>`:'';
 const progHtml=(isDl||isPaused)
  ?`<div class="ai-mdl-prog"><progress value=${job.progress||0} max=100></progress><div style="display:flex;align-items:center;gap:6px;margin-top:3px;flex-wrap:wrap"><span class=muted style="font-size:10.5px;flex:1">${mdlEsc(job.message)}</span>${isDl?`<button type=button class=mdl-pause-btn data-jid="${mdlEsc(job.jobId)}" data-mid="${mdlEsc(m.id)}">Pause</button>`:`<button type=button class=mdl-resume-btn data-jid="${mdlEsc(job.jobId)}" data-mid="${mdlEsc(m.id)}">Resume</button>`}<button type=button class=mdl-cancel-btn data-jid="${mdlEsc(job.jobId)}" data-mid="${mdlEsc(m.id)}">Cancel</button></div></div>`:'';
 const shortErr=isFailed&&job.error?mdlFormatErrText(job.error):'';
 const mdlErrCode=isFailed&&job.error&&/checksum|sha-?256/i.test(job.error)?'ERR_MODEL_CHECKSUM_FAILED':'ERR_MODEL_DOWNLOAD_BLOCKED';
 const mdlSolUrl=(typeof window.sgGetTroubleshootUrl==='function'?window.sgGetTroubleshootUrl(mdlErrCode):('/landing.html#troubleshoot-'+mdlErrCode));
 const errHtml=(isFailed&&job.error)
  ?`<div style="font-size:10.5px;margin-top:4px;color:#fca5a5;display:flex;align-items:flex-start;gap:6px;flex-wrap:wrap;padding:5px 7px;border-radius:6px;background:rgba(127,29,29,0.22);border:1px solid rgba(248,113,113,0.32)"><span style="flex:1;min-width:160px;overflow-wrap:anywhere;word-break:break-word" title="${mdlEsc(job.error)}">${mdlEsc(shortErr)}</span><button type=button class=mdl-copy-err-btn data-err="${mdlEsc(job.error)}">Copy Error</button><button type=button class=mdl-retry-btn data-jid="${mdlEsc(job.jobId||'')}" data-mid="${mdlEsc(m.id)}">Retry</button><a href="${mdlEsc(mdlSolUrl)}" target="_blank" rel="noopener noreferrer" style="color:#7dd3fc;text-decoration:underline;align-self:center">Solutions &rarr;</a></div>`:'';
 const confirmHtml=(!isDl&&!isPaused&&MDL_STATE.confirmId===m.id)
  ?`<div class="cm-notice" style="margin-top:5px;display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span style="flex:1;min-width:160px">Save ${mdlEsc(m.sizeLabel)} (${mdlEsc(m.license)}) to <code>${mdlEsc(MDL_STATE.dir)}/</code>?${m.ollamaTag?` (Requires Ollama: <code>ollama pull ${mdlEsc(m.ollamaTag)}</code>)`:''}</span><button type=button class=mdl-go-btn data-mid="${mdlEsc(m.id)}">Confirm Download</button><button type=button class=mdl-no-btn data-mid="${mdlEsc(m.id)}">Cancel</button></div>`:'';
 const dlBtnHtml=(!m.installed&&!isDl&&!isPaused&&MDL_STATE.confirmId!==m.id)
  ?`<button type=button class=mdl-dl-btn data-mid="${mdlEsc(m.id)}">${m.ollamaTag?'Ollama Setup':(m.downloadUrl?`Download (${mdlEsc(m.sizeLabel)})`:'Setup Info')}</button>`:'';
 return `<div class="cfg-card ai-mdl-card" data-mdl="${mdlEsc(m.id)}">
  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
   <b style="font-size:${compact?'11.5px':'12.5px'}">${mdlEsc(m.name)}</b>
   <span class="ai-mdl-cat">${mdlEsc(m.category)}</span>
   ${tierTag}${fmtTags}${compatPill}
   <span class=grow></span>
   <span class=${statusCls} style="font-size:11px">${statusTxt}</span>
   ${dlBtnHtml}
  </div>
  ${compact?'':`<div class=muted style="font-size:11px;margin-top:2px">${mdlEsc(m.description)} &middot; ${mdlEsc(m.sizeLabel)} &middot; Min ${m.minRamGb||2} GB RAM${m.minVramGb?` / ${m.minVramGb} GB VRAM`:''} &middot; ${mdlEsc(m.license)}</div>`}
  ${compatNote}${errHtml}${confirmHtml}${progHtml}
 </div>`;
}

function mdlBindContainer(el){
 if(!el)return;
 el.querySelectorAll('.mdl-dl-btn').forEach(b=>{b.onclick=()=>{MDL_STATE.confirmId=b.dataset.mid;aiRenderModelBoxes();genRenderList()}});
 el.querySelectorAll('.mdl-no-btn').forEach(b=>{b.onclick=()=>{MDL_STATE.confirmId=null;aiRenderModelBoxes();genRenderList()}});
 el.querySelectorAll('.mdl-go-btn').forEach(b=>{b.onclick=()=>{MDL_STATE.confirmId=null;aiStartModelDownload(b.dataset.mid)}});
 el.querySelectorAll('.mdl-pause-btn').forEach(b=>{b.onclick=()=>aiPauseModelDownload(b.dataset.jid,b.dataset.mid)});
 el.querySelectorAll('.mdl-resume-btn').forEach(b=>{b.onclick=()=>aiResumeModelDownload(b.dataset.jid,b.dataset.mid)});
 el.querySelectorAll('.mdl-retry-btn').forEach(b=>{b.onclick=()=>aiStartModelDownload(b.dataset.mid)});
 el.querySelectorAll('.mdl-cancel-btn').forEach(b=>{b.onclick=()=>aiCancelModelDownload(b.dataset.jid,b.dataset.mid)});
 el.querySelectorAll('.mdl-copy-err-btn').forEach(b=>{b.onclick=()=>mdlCopyText(b.dataset.err||'',b)});
}

async function aiStartModelDownload(mid){
 const m=MDL_STATE.models.find(x=>x.id===mid);
 if(m)m.activeJob={jobId:'pending_'+mid,modelId:mid,status:'downloading',progress:2,message:`Starting ${m.name} download...`};
 aiRenderModelBoxes();genRenderList();
 try{
  const r=await J('/api/ai/models/download','POST',{id:mid,consent:true});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){
   const msg=j.error||'Could not start download for this model.';
   if(m)m.activeJob={jobId:'',modelId:mid,status:'failed',progress:0,error:msg,message:msg};
   if(typeof st!=='undefined'&&st)st.textContent=msg;
   if(j.requiresOllama&&typeof cmm!=='undefined'&&cmm)cmm.textContent=msg;
   aiRenderModelBoxes();genRenderList();
   return {ok:false,error:msg,requiresOllama:Boolean(j.requiresOllama)};
  }
  if(m)m.activeJob=j;
  aiRenderModelBoxes();genRenderList();
  if(j.status==='downloading'||j.status==='verifying'){
   aiPollModelJob(j.jobId||j.id,mid);
  }else if(j.status==='completed'){
   if(m)m.installed=true;
   await aiModelsRefresh();
  }
  return {ok:true,job:j};
 }catch(err){
  const msg='Model download failed: '+(err&&err.message||err);
  if(m)m.activeJob={jobId:'',modelId:mid,status:'failed',progress:0,error:msg,message:msg};
  if(typeof st!=='undefined'&&st)st.textContent=msg;
  aiRenderModelBoxes();genRenderList();
  return {ok:false,error:msg};
 }
}

async function aiPauseModelDownload(jid,mid){
 try{
  const r=await J('/api/ai/models/pause/'+encodeURIComponent(jid),'POST',{});
  const j=await r.json().catch(()=>null);
  const m=MDL_STATE.models.find(x=>x.id===mid);
  if(m&&j)m.activeJob=j;
  if(MDL_STATE.pollers[mid]){clearTimeout(MDL_STATE.pollers[mid]);delete MDL_STATE.pollers[mid]}
  aiRenderModelBoxes();genRenderList();
 }catch(_){}
}

async function aiResumeModelDownload(jid,mid){
 try{
  const r=await J('/api/ai/models/resume/'+encodeURIComponent(jid),'POST',{});
  const j=await r.json().catch(()=>null);
  const m=MDL_STATE.models.find(x=>x.id===mid);
  if(m&&j)m.activeJob=j;
  aiRenderModelBoxes();genRenderList();
  if(j&&j.jobId)aiPollModelJob(j.jobId,mid);
 }catch(_){}
}

async function aiCancelModelDownload(jid,mid){
 try{await J('/api/ai/models/cancel/'+encodeURIComponent(jid),'POST',{})}catch(_){}
 if(MDL_STATE.pollers[mid]){clearTimeout(MDL_STATE.pollers[mid]);delete MDL_STATE.pollers[mid]}
 const m=MDL_STATE.models.find(x=>x.id===mid);
 if(m)m.activeJob=null;
 aiRenderModelBoxes();genRenderList();
}

function aiPollModelJob(jid,mid){
 if(!jid)return;
 if(MDL_STATE.pollers[mid])clearTimeout(MDL_STATE.pollers[mid]);
 const step=async()=>{
  try{
   const r=await fetch('/api/ai/models/jobs/'+encodeURIComponent(jid));
   const j=await r.json().catch(()=>null);
   if(!j)return;
   const m=MDL_STATE.models.find(x=>x.id===mid);
   if(m)m.activeJob=j;
   aiRenderModelBoxes();genRenderList();
   if(j.status==='downloading'||j.status==='verifying'){
    MDL_STATE.pollers[mid]=setTimeout(step,400);
   }else{
    delete MDL_STATE.pollers[mid];
    if(j.status==='completed'){
     if(m)m.installed=true;
     if(typeof st!=='undefined'&&st)st.textContent=j.message||'Model verified & ready.';
     if(typeof bait!='undefined')bait.textContent=j.message||'Model verified & ready.';
     await aiModelsRefresh();
    }else if(j.status==='failed'){
     if(typeof st!=='undefined'&&st)st.textContent=j.error||j.message||'Download failed.';
    }
   }
  }catch(_){delete MDL_STATE.pollers[mid]}
 };
 MDL_STATE.pollers[mid]=setTimeout(step,300);
}

window.aiRenderModelBoxes=function aiRenderModelBoxes(){
 const models=MDL_STATE.models||[];
 if(!models.length)return;
 const pick=ids=>models.filter(m=>ids.includes(m.id));
 const mounts=[
  ['rzDlBox',pick(['colorizer','deoldify_lite']),true],
  ['baidlcolor',pick(['colorizer','deoldify_lite']),true],
  ['upDlBox',pick(['realesr_general_x4v3','realesrgan_x2','realesrgan_x4_plus']),true],
  ['baidlup',pick(['realesr_general_x4v3','realesrgan_x2','realesrgan_x4_plus']),true],
 ];
 for(const [id,list,compact] of mounts){
  const el=document.getElementById(id);
  if(!el)continue;
  el.innerHTML=`<div class=ai-mdl-stack>${list.map(m=>mdlCardHtml(m,compact)).join('')}</div>`;
  mdlBindContainer(el);
 }
};

window.aiModelsRefresh=async function aiModelsRefresh(){
 const defaultModels=[
  {id:'denoise_lite',name:'Fast Denoise Lite (ONNX INT8)',category:'AI Denoise',tier:'ultra_light',profile:'ultra_light',minRamGb:1.5,minVramGb:0,formats:['ONNX INT8','TFLite','WebGPU'],description:'Quantized INT8 denoiser tuned for 32-bit Windows, laptops & Android.',sizeLabel:'~18 MB',license:'Apache-2.0',installed:false,runtimeReady:true},
  {id:'relight_lite',name:'Auto Relight & Enhance Lite',category:'Relight / Enhance',tier:'ultra_light',profile:'ultra_light',minRamGb:1.5,minVramGb:0,formats:['ONNX INT8','CoreML','TFLite'],description:'Compact tone recovery and shadow relighting for low-RAM devices.',sizeLabel:'~22 MB',license:'MIT License',installed:false,runtimeReady:true},
  {id:'sam_mobile',name:'MobileSAM Fast Mask',category:'Segmentation',tier:'ultra_light',profile:'ultra_light',minRamGb:2,minVramGb:0,formats:['ONNX','NCNN','WebGPU'],description:'Compact tap-to-mask segmenter for snappy laptop & mobile execution.',sizeLabel:'~40 MB',license:'Apache-2.0',installed:false,runtimeReady:true},
  {id:'realesrgan_x2',name:'Real-ESRGAN x2 Fast',category:'AI Upscaler',tier:'light',profile:'speed',minRamGb:2,minVramGb:0,formats:['ONNX','NCNN','TFLite'],description:'Lightweight 2x neural detail upscaler with fast CPU speed.',sizeLabel:'~34 MB',license:'BSD-3-Clause',installed:false,runtimeReady:true},
  {id:'lama_lite_int8',name:'LaMa Lite INT8 Inpaint',category:'Object Removal',tier:'light',profile:'speed',minRamGb:2,minVramGb:0,formats:['ONNX INT8','NCNN','TFLite'],description:'Compact object & wire remover for older laptops & 32-bit PCs.',sizeLabel:'~52 MB',license:'Apache-2.0',installed:false,runtimeReady:true},
  {id:'clip_tagger_lite',name:'Smart Tagger & Cull (MobileCLIP)',category:'Tagging & Sorting',tier:'light',profile:'speed',minRamGb:2,minVramGb:0,formats:['ONNX','CoreML','WebGPU'],description:'Fast local scene tagging, duplicate sorting & burst culling.',sizeLabel:'~65 MB',license:'MIT License',installed:false,runtimeReady:true},
  {id:'deoldify_lite',name:'Colorizer Lite (INT8)',category:'AI Restoration',tier:'light',profile:'speed',minRamGb:2,minVramGb:0,formats:['ONNX INT8','TFLite'],description:'Fast archival B&W colorization tuned for CPUs & laptops.',sizeLabel:'~48 MB',license:'BSD-2-Clause',installed:false,runtimeReady:true},
  {id:'qwen2_5_1_5b',name:'Qwen 2.5 (1.5B Ultra-Light)',category:'Local AI Chat',tier:'ultra_light',profile:'ultra_light',minRamGb:3,minVramGb:0,formats:['GGUF Q4','Ollama'],description:'Tiny local chat assistant via Ollama/GGUF for 4 GB laptops.',sizeLabel:'~980 MB (Ollama)',license:'Apache-2.0',ollamaTag:'qwen2.5:1.5b',installed:false,runtimeReady:true},
  {id:'qwen2_5_3b',name:'Qwen 2.5 (3B Instruct)',category:'Local AI Chat',tier:'light',profile:'speed',minRamGb:4,minVramGb:0,formats:['GGUF Q4','Ollama'],description:'Compact LLM tuned for instant slider commands on 4–8 GB PCs.',sizeLabel:'~1.9 GB (Ollama)',license:'Apache-2.0',ollamaTag:'qwen2.5:3b',installed:false,runtimeReady:true},
  {id:'lama_onnx',name:'LaMa ONNX Object Remover',category:'Object Removal',tier:'balanced',profile:'balanced',minRamGb:4,minVramGb:0,formats:['ONNX FP32','DirectML','CoreML'],description:'Fast Fourier convolution inpainter for wire, tourist & dust removal.',sizeLabel:'~196 MB',license:'Apache-2.0',installed:false,runtimeReady:true},
  {id:'realesr_general_x4v3',name:'Real-ESRGAN x4 Balanced',category:'AI Upscaler',tier:'balanced',profile:'balanced',minRamGb:4,minVramGb:0,formats:['ONNX','NCNN','PyTorch'],description:'Detail-preserving neural photo upscaler for crisp 4x enlargement.',sizeLabel:'~64 MB',license:'BSD-3-Clause',installed:false,runtimeReady:true},
  {id:'colorizer',name:'DeOldify Colorizer',category:'AI Restoration',tier:'balanced',profile:'balanced',minRamGb:4,minVramGb:0,formats:['ONNX','CoreML'],description:'Neural colorization and faded-print restoration for B&W scans.',sizeLabel:'~128 MB',license:'BSD-2-Clause',installed:false,runtimeReady:true},
  {id:'llama3_8b',name:'Llama 3 (8B Instruct)',category:'Local AI Chat',tier:'balanced',profile:'balanced',minRamGb:8,minVramGb:6,formats:['GGUF Q4','Ollama'],description:'Open-source instruction LLM via Ollama/OpenAI-compatible server.',sizeLabel:'~4.7 GB (Ollama)',license:'Meta Llama 3 License',ollamaTag:'llama3:8b',installed:false,runtimeReady:true},
  {id:'realesrgan_x4_plus',name:'Real-ESRGAN x4 Plus Ultra',category:'AI Upscaler',tier:'heavy',profile:'quality',minRamGb:8,minVramGb:6,formats:['ONNX FP16','DirectML','CUDA'],description:'High-fidelity 4x photo reconstruction for GPUs with 6+ GB VRAM.',sizeLabel:'~68 MB',license:'BSD-3-Clause',installed:false,runtimeReady:true},
  {id:'sdxl_inpaint',name:'SDXL Inpaint Ultra',category:'Generative AI',tier:'heavy',profile:'quality',minRamGb:16,minVramGb:10,formats:['Safetensors','CUDA','MPS'],description:'Workstation SDXL generative fill requiring a dedicated 10+ GB VRAM GPU.',sizeLabel:'~6.8 GB',license:'OpenRAIL++',installed:false,runtimeReady:true},
  {id:'sam_segment',name:'SAM ViT-H Segment Anything',category:'Segmentation',tier:'heavy',profile:'quality',minRamGb:12,minVramGb:6,formats:['ONNX','CUDA','CoreML'],description:'High-precision segmentation weights for workstation GPUs.',sizeLabel:'~375 MB',license:'Apache-2.0',installed:false,runtimeReady:true}
 ];
 try{
  const j=await(await fetch('/api/ai/models/status',{cache:'no-store'})).json();
  MDL_STATE.dir=j.modelsDir||'library/models';
  const serverModels=j.models||[];
  const merged=[...serverModels];
  for(const dm of defaultModels){
   if(!merged.some(x=>x.id===dm.id))merged.push(dm);
  }
  MDL_STATE.models=merged;
  if(Array.isArray(j.packages)&&j.packages.length)MDL_STATE.packages=j.packages;
  if(j.recommendedPackageId)MDL_STATE.recommendedPackageId=j.recommendedPackageId;
  if(j.hardware)MDL_STATE.hardware=j.hardware;
  for(const m of MDL_STATE.models){
   if(m.activeJob&&(m.activeJob.status==='downloading'||m.activeJob.status==='verifying')&&!MDL_STATE.pollers[m.id]){
    aiPollModelJob(m.activeJob.jobId||m.activeJob.id,m.id);
   }
  }
  aiRenderModelBoxes();
  try{window.dispatchEvent(new CustomEvent('sg:models-updated'))}catch(_){}
 }catch(_){
  MDL_STATE.models=defaultModels;
  aiRenderModelBoxes();
  try{window.dispatchEvent(new CustomEvent('sg:models-updated'))}catch(_){}
 }
};

let LAST_GEN_STATUS=null;
function renderPackageManifestPanel(pkg){
 if(!pkg)return '';
 const items=Array.isArray(pkg.models)?pkg.models:[];
 const missing=items.filter(m=>!m.installed&&!m.ollamaTag);
 const dlMissing=missing.filter(m=>Boolean(m.downloadUrl&&m.expectedFile));
 const missingMb=missing.reduce((s,m)=>s+Number(m.diskMb||0),0);
 const estSec=Math.max(0,Math.round(missingMb/18));
 const rows=items.map(m=>{
  const badge=m.installed?'<span class="cfg-ok">Installed</span>'
   :(m.ollamaTag?`<span class="sg-tier-tag">Ollama: ${mdlEsc(m.ollamaTag)}</span>`
   :(m.downloadUrl?'<span class="sg-compat-pill sg-compat-good">Direct Download</span>':'<span class="sg-tier-tag">Manual weight</span>'));
  return `<div style="display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);font-size:11px">
   <span style="flex:1;min-width:120px"><b>${mdlEsc(m.name)}</b> <span class=muted>(${mdlEsc(m.sizeLabel)})</span></span>
   ${badge}
  </div>`;
 }).join('');
 const tools=(Array.isArray(pkg.wiredTools)&&pkg.wiredTools.length)?pkg.wiredTools.join(' · '):'Local Studio Editing';
 return `<div class="cfg-card" id="sg-pkg-manifest-box" style="margin-top:10px;border-color:rgba(56,189,248,0.45)">
  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
   <b style="font-size:12.5px">Download Manifest: ${mdlEsc(pkg.name)}</b>
   <span class="sg-compat-pill ${mdlCompatClass(pkg.compatibility?.verdict)}">${mdlEsc(pkg.compatibility?.label||'Compatible')}</span>
   <span class=grow></span>
   <button type=button id="sg-pkg-manifest-close">Close</button>
  </div>
  <div class=muted style="font-size:11px;margin-bottom:6px">
   <b>Tools powered:</b> ${mdlEsc(tools)}<br>
   <b>Missing download size:</b> ${mdlFmtMb(missingMb)}${estSec?` (~${mdlFmtTime(estSec)} est.)`:' (all present!)'} · <b>Target:</b> <code>${mdlEsc(MDL_STATE.dir)}/</code>
  </div>
  <div>${rows}</div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
   <button type=button id="sg-pkg-activate-go">${dlMissing.length?`Activate & Download ${dlMissing.length} Missing Weight(s)`:'Activate Package'}</button>
   <span class=muted style="font-size:10.5px;align-self:center">${dlMissing.length?'Runs real HTTPS download with SHA-256 verification. Built-in Offline stays active until finished.':'All ready weights verified on disk.'}</span>
  </div>
 </div>`;
}

function renderPackagesSection(hw,packages,recId){
 const sec=document.getElementById('cfgPackagesSection');
 if(!sec)return;
 const glProbe=(typeof glDiagProbe==='function')?glDiagProbe():{renderer:'WebGL2',soft:false};
 const pkgs=Array.isArray(packages)&&packages.length?packages:[];
 if(!pkgs.length){
  sec.innerHTML=`<div style="display:flex;align-items:center;gap:8px"><b style="font-size:12.5px">Local AI Packages</b><span class=muted style="font-size:11px">Loading PC hardware &amp; compatibility matrix...</span></div>`;
  return;
 }
 const archTag=hw.arch==='ia32'?'32-bit (ia32)':(hw.arch||'x64');
 const ramTxt=`${hw.ramGb||'?'} GB RAM${hw.freeRamGb!=null?` (${hw.freeRamGb} GB free)`:''}`;
 const diskTxt=hw.diskFreeGb!=null?` · ${hw.diskFreeGb} GB free disk`:'';
 const gpuTxt=hw.gpu&&hw.gpu.name?`${hw.gpu.name}${hw.gpu.vramGb?` (${hw.gpu.vramGb} GB VRAM)`:''}`:(glProbe.renderer||'CPU / WebGL2');
 const cards=pkgs.map(p=>{
  const isRec=p.recommended||p.id===recId;
  const isAct=MDL_STATE.activePackageId===p.id;
  const c=p.compatibility||{verdict:'good',label:'Good Fit',reason:''};
  const mdlNames=(p.models||[]).map(m=>m.name).join(' · ')||(p.modelIds||[]).join(', ');
  const sizeBadge=p.totalDiskMb!=null?`${mdlFmtMb(p.totalDiskMb)} weights`:'';
  return `<div class="sg-pkg-card${isRec?' is-rec':''}${isAct?' is-active':''}" data-pkg="${mdlEsc(p.id)}">
   <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
    <b style="font-size:12.5px">${mdlEsc(p.name)}</b>
    ${isRec?'<span class="sg-compat-pill sg-compat-optimal">Recommended for Your PC</span>':''}
   </div>
   <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
    <span class="sg-tier-tag">${mdlEsc(String(p.profile||p.tier).replace(/_/g,' '))}</span>
    <span class="sg-compat-pill ${mdlCompatClass(c.verdict)}">${mdlEsc(c.label)}</span>
    <span class=muted style="font-size:10.5px">${p.minRamGb||2}+ GB RAM${p.minVramGb?` · ${p.minVramGb}+ GB VRAM`:''}${sizeBadge?` · ${sizeBadge}`:''}</span>
   </div>
   <p class=muted style="font-size:11px;margin:0">${mdlEsc(p.summary)}</p>
   <div class=muted style="font-size:10.5px"><b>Includes:</b> ${mdlEsc(mdlNames)}</div>
   <div style="font-size:10.5px;color:${c.verdict==='heavy'?'#fca5a5':c.verdict==='fallback'?'#fde68a':'#cbd5e1'}">${mdlEsc(c.reason)}${c.suggestedAlternative?` Better fit: <b>${mdlEsc(c.suggestedAlternative)}</b>.`:''}</div>
   <div style="margin-top:auto;padding-top:4px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">
    <button type=button class="sg-pkg-manifest-btn" data-pkg-id="${mdlEsc(p.id)}">View Manifest</button>
    <button type=button class="sg-pkg-apply-btn" data-pkg-id="${mdlEsc(p.id)}">${isAct?'Active · Activate':'Apply & Activate'}</button>
   </div>
  </div>`;
 }).join('');
 const manifestPkg=MDL_STATE.manifestPackageId?pkgs.find(x=>x.id===MDL_STATE.manifestPackageId):null;
 sec.innerHTML=`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
  <b style="font-size:13px">Local AI Packages · PC Hardware Match</b>
  <span class="sg-tier-tag">${mdlEsc(hw.cpuCount||'?')} cores · ${mdlEsc(archTag)} · ${mdlEsc(ramTxt)}${mdlEsc(diskTxt)} · ${mdlEsc(gpuTxt)}${glProbe.soft?' (Software WebGL)':''}</span>
 </div>
 <div class="sg-pkg-grid">${cards}</div>
 ${manifestPkg?renderPackageManifestPanel(manifestPkg):''}
 <div id="sg-pkg-apply-status" class="muted" role="status" style="font-size:11px;margin-top:8px">Pick a package tailored to your PC. Clicking Apply &amp; Activate opens its download manifest and starts real verified downloads for missing weights.</div>`;

 sec.querySelectorAll('.sg-pkg-manifest-btn').forEach(btn=>{
  btn.onclick=()=>{
   MDL_STATE.manifestPackageId=btn.dataset.pkgId;
   renderPackagesSection(hw,pkgs,recId);
  };
 });
 sec.querySelectorAll('.sg-pkg-apply-btn').forEach(btn=>{
  btn.onclick=()=>{
   MDL_STATE.manifestPackageId=btn.dataset.pkgId;
   renderPackagesSection(hw,pkgs,recId);
   const mfBox=document.getElementById('sg-pkg-manifest-box');
   if(mfBox)mfBox.scrollIntoView({behavior:'smooth',block:'nearest'});
  };
 });
 const closeBtn=document.getElementById('sg-pkg-manifest-close');
 if(closeBtn)closeBtn.onclick=()=>{MDL_STATE.manifestPackageId=null;renderPackagesSection(hw,pkgs,recId)};
 const actBtn=document.getElementById('sg-pkg-activate-go');
 if(actBtn&&manifestPkg){
  actBtn.onclick=async()=>{
   actBtn.disabled=true;actBtn.textContent='Activating...';
   try{
    const r=await J('/api/ai/packages/activate','POST',{packageId:manifestPkg.id});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||('HTTP '+r.status));
    MDL_STATE.activePackageId=manifestPkg.id;
    if(j.defaultLocalModel){AICFG.localModel=j.defaultLocalModel;if(typeof cfgLocalModel!=='undefined'&&cfgLocalModel)cfgLocalModel.value=j.defaultLocalModel}
    if(j.activeGenBackend){AICFG.genBackend=j.activeGenBackend;if(typeof cfgGenBe!=='undefined'&&cfgGenBe){cfgGenBe.value=j.activeGenBackend;cfgGenBe.dataset.selectedBackend=j.activeGenBackend}}
    cfgSave();cfgSyncUI();if(window.sgAiEngine)window.sgAiEngine.syncAll();
    const stEl=document.getElementById('sg-pkg-apply-status');
    const dlIds=Array.isArray(j.downloadableIds)?j.downloadableIds:[];
    if(stEl)stEl.textContent=j.message||'Package updated.';
    if(typeof st!=='undefined'&&st)st.textContent=j.message||'Package updated.';
    if(typeof cmm!=='undefined'&&cmm)cmm.textContent=j.message||'Package updated.';
    if(dlIds.length){
     for(const mid of dlIds){
      await aiStartModelDownload(mid);
     }
    }
    renderPackagesSection(hw,pkgs,recId);
    genRenderList();
   }catch(err){
    const msg='Package activation failed: '+(err&&err.message||err);
    const stEl=document.getElementById('sg-pkg-apply-status');if(stEl)stEl.textContent=msg;
    if(typeof st!=='undefined'&&st)st.textContent=msg;
   }finally{
    actBtn.disabled=false;
   }
  };
 }
}

function genRenderList(){
 if(typeof cfgGenList==='undefined'||!cfgGenList)return;
 const hw=(LAST_GEN_STATUS&&LAST_GEN_STATUS.hardware)||MDL_STATE.hardware||{};
 const pkgs=(LAST_GEN_STATUS&&LAST_GEN_STATUS.packages)||MDL_STATE.packages||[];
 const recId=(LAST_GEN_STATUS&&LAST_GEN_STATUS.recommendedPackageId)||MDL_STATE.recommendedPackageId||'speed';
 if(typeof cfgHw!=='undefined'&&(LAST_GEN_STATUS||MDL_STATE.hardware)){
  const vram=hw.gpu&&hw.gpu.vramGb?` (${hw.gpu.vramGb} GB VRAM)`:'';
  const disk=hw.diskFreeGb!=null?` · ${hw.diskFreeGb} GB free disk`:'';
  cfgHw.textContent=`Hardware: ${hw.cpuCount||'?'} cores (${hw.arch||'x64'}) · ${hw.ramGb||'?'} GB RAM${hw.freeRamGb!=null?` (${hw.freeRamGb} GB free)`:''}${disk} · GPU: ${(hw.gpu&&hw.gpu.name)||'CPU'}${vram}`;
 }
 renderPackagesSection(hw,pkgs,recId);
 const backends=(LAST_GEN_STATUS&&LAST_GEN_STATUS.backends)||[];
 const cpuBuiltins=backends.filter(b=>b.id==='builtin_inpaint'||b.id==='opencv_inpaint').map(b=>`<div class=cfg-card><div style="display:flex;align-items:center;gap:8px"><b>${mdlEsc(b.name)}</b><span class=grow></span><span class=${b.installed?'cfg-ok':'cfg-no'}>${b.installed?'Ready':'Not installed'}</span></div><div class=muted style="font-size:11px;margin-top:3px">${mdlEsc(b.role)} &middot; ${mdlEsc(b.license)}</div>${!b.installed?`<code class=cmd>${mdlEsc(b.installCommand)}</code>`:''}</div>`).join('');
 const mdlCards=(MDL_STATE.models||[]).map(m=>mdlCardHtml(m,false)).join('');
 cfgGenList.innerHTML=`<div style="display:flex;align-items:center;gap:8px;margin:8px 0 4px"><b class=hd style="margin:0">Local AI Models (${(MDL_STATE.models||[]).filter(m=>m.installed).length}/${(MDL_STATE.models||[]).length} ready in ${mdlEsc(MDL_STATE.dir)}/)</b><span class=grow></span><button type=button id=cfgMdlRefresh>Refresh status</button></div>${mdlCards}${cpuBuiltins}`;
 mdlBindContainer(cfgGenList);
 const rb=document.getElementById('cfgMdlRefresh');if(rb)rb.onclick=()=>genStatusLoad();
 if(typeof cfgGenBe!=='undefined'){
  for(const o of cfgGenBe.options){
   if(o.value==='gemini'||o.value==='openai'||o.value==='local')continue;
   const id=o.value=='diffusers_sd'?'diffusers_inpaint':o.value;const b=backends.find(x=>x.id==id||x.id==o.value);const m=(MDL_STATE.models||[]).find(x=>x.id==id||x.id==o.value);const inst=(b&&b.installed)||(m&&m.installed);const nm=((b&&b.name)||(m&&m.name)||o.textContent).replace(/\s*\((?:Ready|Desktop weights required|Optional weights.*)\)$/,'');
   o.textContent=inst?(nm+' (Ready)'):(nm+' (Optional weights — Built-in Offline active)');
  }
 }
}

async function genStatusLoad(){
 try{
  const [gRes]=await Promise.all([fetch('/api/gen/status',{cache:'no-store'}).then(r=>r.json()),aiModelsRefresh()]);
  LAST_GEN_STATUS=gRes;
  genRenderList();
  try{window.dispatchEvent(new CustomEvent('sg:models-updated'))}catch(_){}
 }catch(_){cfgHw.textContent='Could not query /api/gen/status.'}
}
aiModelsRefresh();
function cfgSwitchTab(paneId){
 const tabs=document.getElementById('cfgTabs');if(!tabs)return;
 for(const btn of tabs.querySelectorAll('button')){const on=btn.dataset.pane===paneId;btn.classList.toggle('on',on);btn.setAttribute('aria-selected',on?'true':'false')}
 for(const p of aiCfg.querySelectorAll('.cfg-pane'))p.hidden=(p.id!==paneId);
 if(paneId==='cfgPaneRaw')rawProfilesLoad();
 if(paneId==='cfgPaneDiag')diagLoadStatus();
}
async function rawProfilesLoad(){
 const el=document.getElementById('cfgRawStatus');if(!el)return;
 try{const j=await(await fetch('/api/raw/profiles')).json();
  if(!j.calibrated||!(j.profiles||[]).length){
   const safeMsg=String(j.message||'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
   el.innerHTML=`<b>Status:</b> <span class=cfg-no>Not calibrated</span><p class=muted style="margin:6px 0 0">${safeMsg}</p>`;
  }else{
   el.innerHTML=`<b>Status:</b> <span class=cfg-ok>${j.profiles.length} calibrated camera profile(s)</span>`+j.profiles.map(p=>`<div style="margin-top:6px;font-size:12px"><b>${p.camera}</b> &middot; EV ${Number(p.exposure_ev||0).toFixed(2)} &middot; LOO mean &Delta;E<sub>00</sub>: ${p.loo_mean_de00??'N/A'}, p95: ${p.loo_p95_de00??'N/A'} (${p.pairs_count||'?'} pairs)</div>`).join('');
  }
 }catch(err){el.textContent='Could not query /api/raw/profiles: '+err.message}
}
function glDiagProbe(){
 const dbg=gl.getExtension('WEBGL_debug_renderer_info');
 const renderer=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):(gl.getParameter(gl.RENDERER)||'WebGL2');
 const vendor=dbg?gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL):(gl.getParameter(gl.VENDOR)||'');
 const maxTex=gl.getParameter(gl.MAX_TEXTURE_SIZE);
 const fltLin=!!gl.getExtension('OES_texture_float_linear');
 const soft=/swiftshader|llvmpipe|softpipe|software/i.test(renderer+' '+vendor);
 return{renderer,vendor,maxTex,cbf:!!CBF,fltLin,soft};
}
let LAST_DIAG_REPORT='';
async function diagLoadStatus(){
 const g=glDiagProbe();
 document.getElementById('diagGpuInfo').textContent=g.renderer+(g.vendor?' ('+g.vendor+')':'');
 document.getElementById('diagGlWarn').hidden=!g.soft;
 document.getElementById('diagMaxTex').textContent=g.maxTex+' px';
 document.getElementById('diagFloatSupport').textContent=`CBF16/32: ${g.cbf?'Yes':'No'} · Float linear: ${g.fltLin?'Yes':'No'}`;
 try{const j=await(await fetch('/api/diag/status')).json();
  document.getElementById('diagRawMode').textContent=j.rawMode||'Unknown';
  document.getElementById('diagPyVer').textContent=`${j.runtime} · Python ${j.pythonVersion} · Profiles: ${(j.cameraProfiles||[]).length} · Calibration RAWs: ${j.calibrationPairsFound||0}`;
  const tb=document.getElementById('diagLibsList');
  tb.innerHTML=Object.entries(j.libraries||{}).map(([k,v])=>`<tr><td><code>${k}</code></td><td><span class=${v.installed?'cfg-ok':'cfg-no'}>${v.installed?'Installed':'Not installed'}</span></td><td class=muted>${v.version||v.error||''}</td></tr>`).join('');
  LAST_DIAG_REPORT=JSON.stringify({webgl:g,server:j},null,2);
 }catch(err){document.getElementById('diagPyVer').textContent='Could not query /api/diag/status: '+err.message}
}
async function diagRunSelfTest(){
 const outEl=document.getElementById('diagSelfTestRes'),btn=document.getElementById('diagSelfTestBtn');
 btn.disabled=true;outEl.textContent='Running 2 MP (1600x1250) pipeline self-test...';
 const g=glDiagProbe(),keep=[],fbs=[],spd=(typeof XD!=='undefined'&&XD.spd)||'balanced',useHalf=Boolean(CBF&&spd!=='max');
 try{
  const t0=performance.now();
  const res=await fetch('/api/diag/selftest-image?w=1600&h=1250');if(!res.ok)throw new Error('HTTP '+res.status);
  const buf=await res.arrayBuffer();const t1=performance.now();
  const tu0=performance.now();
  const unp=await EXP_UNPACK(buf,useHalf);
  const w=unp.w,h=unp.h,tUnpack=performance.now()-tu0;
  const tup0=performance.now();
  tex(5,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);keep.push(gl.getParameter(gl.TEXTURE_BINDING_2D));
  const srcView=unp.isHalf?new Uint16Array(unp.rgbaBuf):new Float32Array(unp.rgbaBuf);
  gl.activeTexture(gl.TEXTURE5);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,unp.isHalf?gl.HALF_FLOAT:gl.FLOAT,srcView);
  const t2=performance.now(),tUpload=t2-tup0;
  const TS=g.maxTex>=4096?2048:Math.min(1024,g.maxTex),fboW=Math.min(TS,w),fboH=Math.min(TS,h);
  tex(8,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,fboW,fboH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);const tt=gl.getParameter(gl.TEXTURE_BINDING_2D);keep.push(tt);
  const TF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,TF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tt,0);fbs.push(TF);
  gl.useProgram(P);gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,1,0,gl.RED,gl.UNSIGNED_BYTE,lut([[0,0],[1,1]]));
  setU(D,[],false);gl.uniform1i(U('sm'),-1);gl.uniform1i(U('T'),5);gl.uniform1i(U('N'),5);
  gl.uniform2f(U('O'),w,h);gl.uniform2f(U('S'),w,h);gl.uniform1f(U('ES'),1);
  const cvOut=EXP_MK_CANVAS(w,h),ox=cvOut.getContext('2d');
  if(!EXP_TILE_CACHE.px8||EXP_TILE_CACHE.px8.length<fboW*fboH*4)EXP_TILE_CACHE.px8=new Uint8Array(fboW*fboH*4);
  const px8=EXP_TILE_CACHE.px8;
  gl.bindFramebuffer(gl.FRAMEBUFFER,TF);
  for(let y0=0;y0<h;y0+=TS)for(let x0=0;x0<w;x0+=TS){const tw=Math.min(TS,w-x0),th=Math.min(TS,h-y0);
   gl.uniform2f(U('TO'),x0,h-y0-th);gl.viewport(0,0,tw,th);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   gl.readPixels(0,0,tw,th,gl.RGBA,gl.UNSIGNED_BYTE,px8);
   const key=tw+'x'+th;let im=EXP_TILE_CACHE.ims.get(key);if(!im){im=ox.createImageData(tw,th);EXP_TILE_CACHE.ims.set(key,im)}
   const rowB=tw*4;for(let r=0;r<th;r++)im.data.set(px8.subarray((th-1-r)*rowB,(th-r)*rowB),r*rowB);
   ox.putImageData(im,x0,y0)}
  gl.finish();const t3=performance.now();
  const blob=await EXP_TO_BLOB(cvOut,0.95);const t4=performance.now();
  const mr=await fetch('/api/diag/selftest-meta',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob});
  const mj=await mr.json().catch(()=>({}));const t5=performance.now();
  const summary={dimensions:`${w}x${h}`,qualityMode:spd,uploadFormat:unp.isHalf?'RGBA16F/HALF_FLOAT':'RGBA16F/FLOAT',tileSize:TS,renderer:g.renderer,softwareGL:g.soft,stagesMs:{decode:+(t1-t0).toFixed(1),unpack:+tUnpack.toFixed(1),upload:+tUpload.toFixed(1),render:+(t3-t2).toFixed(1),encode:+(t4-t3).toFixed(1),metadata:+(t5-t4).toFixed(1),total:+(t5-t0).toFixed(1)},jpegBytes:mj.bytes||blob.size};
  LAST_DIAG_REPORT=JSON.stringify(summary,null,2);
  outEl.textContent=`PASS (${w}x${h}, ${spd} · ${summary.uploadFormat}, TS=${TS}, ${(blob.size/1024).toFixed(0)} KB JPEG)\n`+
   `Renderer: ${g.renderer}${g.soft?' [Software GL — not representative of real GPU]':''}\n`+
   `decode=${summary.stagesMs.decode}ms | unpack=${summary.stagesMs.unpack}ms | upload=${summary.stagesMs.upload}ms | render=${summary.stagesMs.render}ms | encode=${summary.stagesMs.encode}ms | meta=${summary.stagesMs.metadata}ms | TOTAL=${summary.stagesMs.total}ms`;
 }catch(err){outEl.textContent='Self-test failed: '+(err&&err.message||err)}
 finally{
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);for(const F of fbs)gl.deleteFramebuffer(F);for(const t of keep)gl.deleteTexture(t);
  gl.useProgram(P);gl.uniform2f(U('TO'),0,0);gl.uniform1f(U('ES'),0);gl.activeTexture(gl.TEXTURE0);if(loaded)draw();
  btn.disabled=false;
 }
}
async function cfgTestConnection(mode){
 const resEl=document.getElementById(mode==='local'?'cfgTestLocalRes':'cfgTestCloudRes');
 const btn=document.getElementById(mode==='local'?'cfgTestLocalBtn':'cfgTestCloudBtn');
 if(!resEl||!btn)return;
 btn.disabled=true;resEl.textContent='Testing (1 minimal probe)...';
 try{
  const body=mode==='local'?{provider:'local',localEndpoint:cfgLocalUrl.value.trim(),localModel:cfgLocalModel.value.trim()}:{provider:AICFG.backend==='openai'?'openai':'gemini',apiKey:cfgKey.value.trim(),cloudModel:cfgModel.value.trim()};
  const r=await J('/api/chat/test','POST',body);const j=await r.json().catch(()=>({}));
  resEl.textContent=j.ok?`Connected (${j.latencyMs} ms, model: ${j.model})`:`Error: ${j.error||('HTTP '+r.status)}`;
  resEl.className=j.ok?'cfg-ok':'cfg-no';
 }catch(err){resEl.textContent='Error: '+err.message;resEl.className='cfg-no'}finally{btn.disabled=false}
}
cmcfg.onclick=()=>{if(typeof window.closeActiveStudioModals==='function')window.closeActiveStudioModals(aiCfg);cfgSyncUI();genStatusLoad();cfgSwitchTab('cfgPaneAi');if(!aiCfg.open)aiCfg.showModal()};aiCfgClose.onclick=()=>aiCfg.close();
if(document.getElementById('cfgPackagesBtn'))document.getElementById('cfgPackagesBtn').onclick=async()=>{if(!aiCfg.open)aiCfg.showModal();cfgSwitchTab('cfgPaneAi');await genStatusLoad();const sec=document.getElementById('cfgPackagesSection');if(sec){sec.scrollIntoView({behavior:'smooth',block:'nearest'});const stEl=document.getElementById('sg-pkg-apply-status');if(stEl)stEl.textContent='Showing Local AI Packages matched to your detected CPU, RAM, disk, and GPU.'}};
if(document.getElementById('cfgTabs'))document.getElementById('cfgTabs').onclick=e=>{const b=e.target.closest('button[data-pane]');if(b)cfgSwitchTab(b.dataset.pane)};
if(document.getElementById('cfgTestLocalBtn'))document.getElementById('cfgTestLocalBtn').onclick=()=>cfgTestConnection('local');
if(document.getElementById('cfgTestCloudBtn'))document.getElementById('cfgTestCloudBtn').onclick=()=>cfgTestConnection('cloud');
if(document.getElementById('diagSelfTestBtn'))document.getElementById('diagSelfTestBtn').onclick=diagRunSelfTest;
if(document.getElementById('diagCopyReportBtn'))document.getElementById('diagCopyReportBtn').onclick=async()=>{
 if(!LAST_DIAG_REPORT)await diagLoadStatus();
 try{await navigator.clipboard.writeText(LAST_DIAG_REPORT);document.getElementById('diagSelfTestRes').textContent='Copied diagnostics report to clipboard.\n'+document.getElementById('diagSelfTestRes').textContent}
 catch(_){document.getElementById('diagSelfTestRes').textContent=LAST_DIAG_REPORT}
};
{const rawCb=document.getElementById('cfgRawLook');if(rawCb){
 try{rawCb.checked=localStorage.getItem('sg.rawLook')==='1'}catch(_){}
 rawCb.onchange=()=>{try{localStorage.setItem('sg.rawLook',rawCb.checked?'1':'0')}catch(_){}if(curId&&loaded)openPhoto(curId)};
}}
cfgBe.dataset.selectedBackend=cfgBe.value||'auto';
cfgGenBe.dataset.selectedBackend=cfgGenBe.value||'builtin_inpaint';
cfgBe.onchange=()=>{AICFG.backend=cfgBe.value;cfgBe.dataset.selectedBackend=cfgBe.value;cfgSave();cfgSyncUI();if(window.sgAiEngine)window.sgAiEngine.syncAll();const lbl=cfgBe.options[cfgBe.selectedIndex]?.textContent||cfgBe.value;if(typeof st!=='undefined')st.textContent='AI Chat & Vision provider set to: '+lbl+'.';if(typeof cmm!=='undefined')cmm.textContent='AI provider: '+lbl+'.';};
cfgLocalUrl.oninput=()=>{AICFG.localEndpoint=cfgLocalUrl.value;cfgSave()};
cfgLocalModel.oninput=()=>{AICFG.localModel=cfgLocalModel.value;cfgSave()};
cfgKey.oninput=()=>{const t=(AICFG.backend==='gemini'||AICFG.backend==='openai')?AICFG.backend:cfgResolvedChatBackend();if(t==='gemini'||t==='openai'){AICFG.keys[t]=cfgKey.value.trim();cfgSave()}};
cfgModel.oninput=()=>{const t=(AICFG.backend==='gemini'||AICFG.backend==='openai')?AICFG.backend:cfgResolvedChatBackend();if(t==='gemini'||t==='openai'){AICFG.models[t]=cfgModel.value.trim();cfgSave()}};
cfgCloudOpt.onchange=()=>{AICFG.cloudOptIn=cfgCloudOpt.checked;cfgSave()};
cfgGenBe.onchange=()=>{AICFG.genBackend=cfgGenBe.value;cfgGenBe.dataset.selectedBackend=cfgGenBe.value;cfgSave();if(window.sgAiEngine)window.sgAiEngine.syncAll();const lbl=cfgGenBe.options[cfgGenBe.selectedIndex]?.textContent||cfgGenBe.value;if(typeof st!=='undefined')st.textContent='Generative edit backend set to: '+lbl+'.';if(typeof cmm!=='undefined')cmm.textContent='Generative backend: '+lbl+'.';};
cfgSyncUI();
cmt.onclick=()=>{cmhist.hidden=!cmhist.hidden;cmt.classList.toggle('on',!cmhist.hidden)};
cmbefore.onclick=()=>{bf.checked=!bf.checked;cmbefore.classList.toggle('on',bf.checked);draw()};
cmundo.onclick=()=>{if(hx>0){un.onclick();cmPushMsg('a','Reverted last edit.')}};
function cmPushMsg(role,text,extraEl){
 const d=document.createElement('div');d.className='cm-msg '+role;d.textContent=text;
 if(extraEl)d.appendChild(extraEl);cmhist.appendChild(d);cmhist.scrollTop=cmhist.scrollHeight;
 try{window.dispatchEvent(new CustomEvent('sg:cm-message',{detail:{role,text}}))}catch(_){}
 return d;
}
function cmPreviewUrl(){
 if(!loaded||c.width<2)return undefined;
 const k=Math.min(1,480/Math.max(c.width,c.height)),t=document.createElement('canvas');
 t.width=Math.max(8,Math.round(c.width*k));t.height=Math.max(8,Math.round(c.height*k));
 t.getContext('2d').drawImage(c,0,0,t.width,t.height);return t.toDataURL('image/jpeg',.78);
}
function cmApplyOpsToState(stateV,statePts,stateMasks,stateLayers,calls,live){
 const parts=[],cl=(v,a,b)=>Math.max(a,Math.min(b,v)),r2=x=>Math.round(x*100)/100;
 for(const call of calls.slice(0,6)){
  if(!call||typeof call!=='object')continue;
  const a=call.args||{};
  if(call.name=='set_sliders'&&a.values){
   const abs=a.mode=='absolute';
   for(const [k,val] of Object.entries(a.values)){
    const num=+val;if(!Number.isFinite(num))continue;
    if(k=='denoise'){const dv=cl(abs?num/100:(stateV.dl||0)+num/100,0,1);stateV.dl=stateV.dc=r2(dv);if(live)dnDirty=true;parts.push('Denoise '+(num>0&&!abs?'+':'')+Math.round(num));continue}
    const mp=CM_KEYMAP[k];if(!mp)continue;
    const [vk,sc]=mp,lo=vk=='ex'?-5:vk=='sp'?0:-1,hi=vk=='ex'?5:1,delta=num/sc;
    stateV[vk]=r2(cl(abs?delta:(stateV[vk]||0)+delta,lo,hi));
    parts.push(k+' '+(num>0&&!abs?'+':'')+(vk=='ex'?delta.toFixed(2):Math.round(num)));
   }
  }else if(call.name=='add_local_mask'){
   const adj=a.adjustments||{},ma={ex:cl(+adj.exposure||0,-3,3),co:cl((+adj.contrast||0)/100,-1,1),sa:cl((+adj.saturation||0)/100,-1,1),te:cl((+adj.temp||0)/100,-1,1),sh:cl((+adj.shadows||0)/100,-1,1),sp:cl((+adj.clarity||0)/100,0,1),nr:0};
   const kind=a.kind=='sky'?'lin':a.kind=='brush'?'br':'rad';
   const nm=a.name||(a.kind=='sky'?'Sky':a.kind=='subject'?'Subject':'AI Mask');
   const existIdx=stateMasks.findIndex(x=>x.nm===nm);
   if(stateMasks.length>=4&&existIdx<0)continue;
   const m={id:existIdx>=0?stateMasks[existIdx].id:++mid,t:kind,nm,p:a.kind=='sky'?[.5,.05,.5,.52]:[.2,.5,.8,.5],c:[.5,.45],r:.28,f:a.feather!=null?cl(+a.feather,0,1):.45,inv:a.invert?1:0,a:ma,strokes:[],size:6,lo:.5,hi:1,col:[.5,.5,.5],tol:.2};
   if(existIdx>=0)stateMasks[existIdx]=m;else stateMasks.push(m);
   if(live){sel=existIdx>=0?existIdx:stateMasks.length-1;brushDirty=true;if(a.kind=='sky'&&curId)fetch('/segment/'+curId+'?kind=sky&size=1400').then(async res=>{if(res.ok){const b=await res.blob(),fr=new FileReader();fr.onload=()=>{m.t='br';m.ai=fr.result;renderBrush(m);ui();draw()};fr.readAsDataURL(b)}}).catch(()=>{})}
   parts.push((existIdx>=0?'Updated ':'Added ')+m.nm+' mask');
  }else if(call.name=='add_layer'){
   const bmIdx=Math.max(0,BMN.findIndex(x=>x.toLowerCase().replace(/\s/g,'')===String(a.blendMode||'normal').toLowerCase()));
   const adj=a.adjustments||{},lv={};
   for(const [k,v] of Object.entries(adj)){const mp=CM_KEYMAP[k];if(mp)lv[mp[0]]=cl((+v||0)/mp[1],-1,1);else if(k=='exposure')lv.ex=cl(+v||0,-3,3)}
   const lidNew=lyNewId();stateLayers.push({id:lidNew,type:'adj',name:String(a.name||'AI Layer').slice(0,40),vis:1,op:cl(a.opacity!=null?+a.opacity:1,0,1),bm:bmIdx,v:lv,col:[.5,.5,.5],mask:lyMkMask()});
   if(live)lsel=stateLayers.length-1;parts.push('Added layer "'+(a.name||'AI Layer')+'"');
  }else if(call.name=='set_layer_mask'&&stateLayers.length){
   const tgt=stateLayers.find(l=>String(l.id)==String(a.layerId))||stateLayers[stateLayers.length-1];
   tgt.mask={...lyMkMask(),t:2,cx:.5,cy:.48,r:.42,f:.4};parts.push('Masked layer "'+tgt.name+'"');
  }else if(call.name=='crop'){
   const x=cl(+a.x||0,0,.45),y=cl(+a.y||0,0,.45),w=cl(+a.w||1,.1,1-x),h=cl(+a.h||1,.1,1-y);
   stateV.cl=r2(x);stateV.cr=r2(Math.max(0,1-x-w));stateV.ct=r2(y);stateV.cb=r2(Math.max(0,1-y-h));
   if(a.angle!=null)stateV.an=cl(+a.angle,-45,45);parts.push('Cropped');
  }else if(call.name=='heal'){
   const x=cl(+a.x||.5,.02,.98),y=cl(+a.y||.5,.02,.98),r=cl(+a.radius||.03,.01,.15),dx=a.sx!=null?+a.sx-x:r*2.5,dy=a.sy!=null?+a.sy-y:0;
   stateV.hs=(stateV.hs||[]).slice(0,7).concat([{x,y,r,f:.5,dx,dy}]);parts.push('Added heal spot');
  }else if(call.name=='match_reference'&&live){
   if(MT.ref)mtRun();parts.push('Matched reference');
  }
 }
 return parts;
}
window.sgGetAiConfig=()=>AICFG;
window.sgShowAiRequirementDialog=function sgShowAiRequirementDialog(opts){
 const o=opts||{};
 let dlg=document.getElementById('sg-ai-dep-dlg');
 if(!dlg){
  dlg=document.createElement('dialog');
  dlg.id='sg-ai-dep-dlg';
  dlg.className='sg-ai-dep-dlg';
  dlg.innerHTML=`
   <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
    <span class="sg-eng-badge" id="sg-dep-badge">AI Engine</span>
    <h3 id="sg-dep-title" style="margin:0;font-size:15px">Engine Configuration Required</h3>
    <span class="grow"></span>
    <button type="button" id="sg-dep-close">Close</button>
   </div>
   <p id="sg-dep-msg" style="margin:0 0 14px;font-size:13px;line-height:1.5;color:var(--text-muted)"></p>
   <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
    <button type="button" id="sg-dep-builtin" hidden>Switch to Built-in (Offline)</button>
    <button type="button" id="sg-dep-local">Setup / Download Local App</button>
    <button type="button" id="sg-dep-optin" hidden>Enable Cloud Opt-In &amp; Retry</button>
    <button type="button" id="sg-dep-settings" class="primary">Open AI Settings</button>
   </div>
  `;
  document.body.appendChild(dlg);
  dlg.querySelector('#sg-dep-close').onclick=()=>dlg.close();
 }
 const reqLabel=o.requiredEngine||'Gemini API';
 const badgeEl=dlg.querySelector('#sg-dep-badge');
 badgeEl.textContent=reqLabel;
 badgeEl.dataset.eng=reqLabel.toLowerCase().includes('gemini')?'gemini':reqLabel.toLowerCase().includes('openai')||reqLabel.toLowerCase().includes('chatgpt')?'openai':reqLabel.toLowerCase().includes('local')?'local':'builtin';
 dlg.querySelector('#sg-dep-title').textContent=(o.toolName?o.toolName+' · ':'')+reqLabel+' Required';
 dlg.querySelector('#sg-dep-msg').textContent=o.message||`This tool requires ${reqLabel}. Add your API key or connect Local AI in Settings.`;
 const bBuiltin=dlg.querySelector('#sg-dep-builtin');
 const bLocal=dlg.querySelector('#sg-dep-local');
 const bOptin=dlg.querySelector('#sg-dep-optin');
 const bSettings=dlg.querySelector('#sg-dep-settings');
 bBuiltin.hidden=!o.allowBuiltinFallback;
 bBuiltin.onclick=()=>{dlg.close();if(typeof o.onUseBuiltin==='function')o.onUseBuiltin()};
 bLocal.onclick=()=>{dlg.close();const dd=document.getElementById('desktop-dlg');if(dd&&typeof dd.showModal==='function'){dd.showModal()}else{cmcfg.click()}};
 bOptin.hidden=!o.needsOptIn;
 bOptin.onclick=()=>{AICFG.cloudOptIn=true;cfgSave();cfgSyncUI();dlg.close();if(typeof o.onRetry==='function')o.onRetry()};
 bSettings.onclick=()=>{
  dlg.close();
  if(reqLabel.toLowerCase().includes('gemini'))AICFG.backend='gemini';
  else if(reqLabel.toLowerCase().includes('openai')||reqLabel.toLowerCase().includes('chatgpt'))AICFG.backend='openai';
  else if(reqLabel.toLowerCase().includes('local'))AICFG.backend='local';
  cfgSave();cfgSyncUI();genStatusLoad();cfgSwitchTab('cfgPaneAi');
  if(!aiCfg.open)aiCfg.showModal();
  setTimeout(()=>{try{(reqLabel.toLowerCase().includes('local')?cfgLocalUrl:cfgKey).focus()}catch(_){}},60);
 };
 if(typeof window.closeActiveStudioModals==='function')window.closeActiveStudioModals(dlg);
 if(!dlg.open)dlg.showModal();
};

window.sgCheckAiEngine=function sgCheckAiEngine(engine,toolName,opts){
 const eng=String(engine||'builtin').toLowerCase();
 const o=opts||{};
 if(eng==='builtin'||eng==='builtin_inpaint'||eng==='keyword')return {ok:true,engine:'builtin'};
 if(eng==='gemini'||eng==='cloud'){
  const key=String((AICFG.keys&&AICFG.keys.gemini)||'').trim();
  const opt=!!AICFG.cloudOptIn;
  if(!opt){
   window.sgShowAiRequirementDialog({requiredEngine:'Gemini API',toolName,needsOptIn:true,message:`"${toolName||'This AI tool'}" requires Gemini API + one-tap Cloud Opt-in in AI Settings.`,allowBuiltinFallback:!!o.allowBuiltinFallback,onUseBuiltin:o.onUseBuiltin,onRetry:o.onRetry});
   return {ok:false,needsOptIn:true};
  }
  if(!key&&!o.allowServerEnvFallback){
   window.sgShowAiRequirementDialog({requiredEngine:'Gemini API',toolName,message:`"${toolName||'This AI tool'}" requires a Gemini API Key. Open AI Settings to paste your key or switch to Built-in (Offline).`,allowBuiltinFallback:!!o.allowBuiltinFallback,onUseBuiltin:o.onUseBuiltin,onRetry:o.onRetry});
   return {ok:false,needsApiKey:true};
  }
  return {ok:true,engine:'gemini'};
 }
 if(eng==='openai'||eng==='chatgpt'){
  const key=String((AICFG.keys&&AICFG.keys.openai)||'').trim();
  const opt=!!AICFG.cloudOptIn;
  if(!opt){
   window.sgShowAiRequirementDialog({requiredEngine:'ChatGPT / OpenAI',toolName,needsOptIn:true,message:`"${toolName||'This AI tool'}" requires ChatGPT / OpenAI Cloud Opt-in in AI Settings.`,allowBuiltinFallback:!!o.allowBuiltinFallback,onUseBuiltin:o.onUseBuiltin,onRetry:o.onRetry});
   return {ok:false,needsOptIn:true};
  }
  if(!key){
   window.sgShowAiRequirementDialog({requiredEngine:'ChatGPT / OpenAI',toolName,message:`"${toolName||'This AI tool'}" requires an OpenAI API Key. Add it in AI Settings or switch to Built-in (Offline).`,allowBuiltinFallback:!!o.allowBuiltinFallback,onUseBuiltin:o.onUseBuiltin,onRetry:o.onRetry});
   return {ok:false,needsApiKey:true};
  }
  return {ok:true,engine:'openai'};
 }
 if(eng==='local'){
  const ep=String(AICFG.localEndpoint||'').trim();
  if(!ep){
   window.sgShowAiRequirementDialog({requiredEngine:'Local AI',toolName,message:`"${toolName||'This AI tool'}" requires a running Local AI server (e.g. Ollama / ComfyUI) configured in AI Settings.`,allowBuiltinFallback:!!o.allowBuiltinFallback,onUseBuiltin:o.onUseBuiltin,onRetry:o.onRetry});
   return {ok:false,needsLocalAi:true};
  }
  return {ok:true,engine:'local'};
 }
 return {ok:true,engine:eng};
};

window.sgAiEngine=(function(){
 const ENGINE_LABELS={auto:'Auto / Best Available',builtin:'Built-in (Offline)',gemini:'Gemini',openai:'ChatGPT',local:'Local Model'};
 const CAPABILITIES={
  style_studio:{label:'AI Style Studio',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin','gemini','openai','local'],offlineNote:'Subject, lighting & aesthetic analysis + layered masks run built-in offline with zero downloads. Gemini/ChatGPT/Local add vision critique & custom creator lookup.'},
  batch_auto:{label:'Batch Auto Edit',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin'],offlineNote:'Multi-worker pixel calibration & shoot consistency run built-in offline out-of-the-box.'},
  batch_smart:{label:'Smart Scene AI Batch',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin','gemini','openai','local'],offlineNote:'Per-photo scene detection, Subject/Background/Sky masking, optical bokeh, adaptive denoise, sharpening, B&W/vintage restoration & smart upscaling run offline out-of-the-box. Gemini, OpenAI, or Local Vision add neural scene recipes; local DeOldify/ONNX models enhance colorization & upscaling.'},
  batch_enhance:{label:'Batch AI Enhance',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin'],offlineNote:'Exposure, contrast, dehaze, clarity & texture run built-in offline via parallel workers.'},
  batch_style:{label:'Batch Style Studio',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin'],offlineNote:'Per-photo subject detection, portrait bokeh & layered style masks run built-in offline out-of-the-box.'},
  batch_mystyle:{label:'Batch My Style',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin'],offlineNote:'Scene detection & learned personal look transfer run built-in offline.'},
  batch_3phase:{label:'3-Phase AI Batch',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin'],offlineNote:'3-Phase Edit, Score & Refine runs built-in offline; optional Vision AI Opinion uses Gemini, ChatGPT, or Local LLM.'},
  batch_match:{label:'Batch Match Reference',builtinSupported:true,localSupported:false,geminiSupported:false,openaiSupported:false,defaultEngine:'builtin',autoPriority:['builtin'],offlineNote:'Color & tonal reference matching runs natively offline in-browser.'},
  smart_cull:{label:'AI Smart Cull',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['gemini','openai','local','builtin'],offlineNote:'Focus sharpness & exposure telemetry run offline; closed-eye blinking detection requires Gemini Vision, ChatGPT Vision, or a Local Vision model.'},
  restore:{label:'Old Photo Restore',builtinSupported:false,localSupported:true,geminiSupported:false,openaiSupported:false,defaultEngine:'local',autoPriority:['local'],localKind:'opencv',offlineNote:'Requires Local AI OpenCV (opencv-python-headless) on your server/desktop app; cannot run purely in browser JS.'},
  colorize:{label:'AI Colorize',builtinSupported:false,localSupported:true,geminiSupported:false,openaiSupported:false,defaultEngine:'local',autoPriority:['local'],localKind:'colorizer',offlineNote:'Requires Local AI OpenCV + DeOldify weights (~128 MB in library/models).'},
  upscale:{label:'AI Upscale',builtinSupported:true,localSupported:true,geminiSupported:false,openaiSupported:false,defaultEngine:'auto',autoPriority:['local','builtin'],localKind:'upscaler',builtinKind:'opencv',offlineNote:'Standard Bicubic needs Local OpenCV; AI Detailer 4x requires Local ONNX + Real-ESRGAN weights.'},
  duplicate_finder:{label:'Duplicate & Best-Shot Picker',builtinSupported:true,localSupported:false,geminiSupported:false,openaiSupported:false,defaultEngine:'builtin',autoPriority:['builtin'],offlineNote:'Perceptual dHash, color layout & sharpness scoring run 100% built-in offline.'},
  chat:{label:'AI Edit Assistant',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['gemini','openai','local','builtin'],offlineNote:'Keyword look rules work built-in offline; natural multimodal commands & preview critique use Gemini, ChatGPT, or a Local LLM.'},
  gen_remove:{label:'Generative Object Removal',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin','gemini','openai','local'],offlineNote:'Built-in exemplar inpaint works offline; Gemini, ChatGPT, or Local AI (LaMa/SD/endpoint) handle complex backgrounds.'},
  gen_scene:{label:'Generative Scene / Sky / Relight',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['gemini','openai','local','builtin'],localKind:'diffusion_or_endpoint',offlineNote:'Built-in offline engine handles background, sky, relight & canvas extension locally; Gemini, ChatGPT, or Local Diffusion give fuller generative synthesis.'},
  masks:{label:'AI Subject / Sky / Semantic Masks',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin','gemini','openai','local'],offlineNote:'Subject, Sky, Skin, Water & Foliage segmentation works built-in offline; Gemini/ChatGPT add tighter vision bounding boxes.'},
  sam_mask:{label:'Click-to-Mask (SAM)',builtinSupported:true,localSupported:true,geminiSupported:false,openaiSupported:false,defaultEngine:'auto',autoPriority:['local','builtin'],localKind:'sam',offlineNote:'Full Segment Anything requires Local sam_segment (~375 MB); Built-in Tap-to-Mask works immediately offline.'},
  quick_ai:{label:'Quick AI Adjustments',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin'],offlineNote:'Instant Auto AI, Enhance, Tone, Color & Denoise run offline in milliseconds; Gemini/ChatGPT/Local can generate vision-guided recipes.'},
  object_eraser:{label:'Object, Shadow & Glare Eraser',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin','gemini','openai','local'],offlineNote:'Built-in exemplar synthesis works offline; Gemini, ChatGPT, or Local AI assist on complex scenes.'},
  cpl_deglare:{label:'CPL AI De-Glare',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin','gemini','openai','local'],offlineNote:'Built-in polarization de-glare works offline; Gemini, ChatGPT, or Local AI enhance dense window reflections.'},
  smart_select:{label:'Smart Select & Region AI',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin','gemini','openai','local'],offlineNote:'Region classification, text/stamp extraction & erase work offline; Ask AI uses Gemini, ChatGPT, Local LLM, or Built-in heuristics.'},
  art_director:{label:'AI Art Director Critique',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['gemini','openai','local','builtin'],offlineNote:'Telemetry exposure/contrast rubric works offline; Gemini, ChatGPT, or Local Vision LLM provide rich editorial feedback.'},
  file_sorter:{label:'AI File & Folder Sorter',builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin','gemini','openai','local'],offlineNote:'File, EXIF, scene, blur & duplicate sorting work built-in offline; NL prompts optionally use Gemini, ChatGPT, or Local LLM.'},
  gemini_studio:{label:'Gemini Studio (Text/Image/Veo)',builtinSupported:false,localSupported:false,geminiSupported:true,openaiSupported:false,defaultEngine:'gemini',autoPriority:['gemini'],offlineNote:'Cloud-only workspace powered directly by Google Gemini & Veo APIs (cannot run offline or via Local/ChatGPT).'}
 };
 const MOUNTS=[];
 function getCap(featureId){return CAPABILITIES[featureId]||{label:featureId,builtinSupported:true,localSupported:true,geminiSupported:true,openaiSupported:true,defaultEngine:'auto',autoPriority:['builtin'],offlineNote:'Built-in offline engine supported.'}}
 function getAvailableLocalModels(){
  const mdls=MDL_STATE&&Array.isArray(MDL_STATE.models)?MDL_STATE.models:[];
  const installed=mdls.filter(m=>m.installed);
  const bks=(LAST_GEN_STATUS&&Array.isArray(LAST_GEN_STATUS.backends))?LAST_GEN_STATUS.backends:[];
  const hasBk=id=>bks.some(b=>b.id===id&&b.installed)||installed.some(m=>m.id===id);
  const ep=String(AICFG.localEndpoint||'').trim();
  const hasChatLlm=!!ep||installed.some(m=>/llama|phi3|mistral|codellama/i.test(m.id));
  const hasDiffusion=hasBk('sd15_inpaint')||hasBk('diffusers_inpaint');
  const hasLama=hasBk('lama_onnx');
  const hasSam=hasBk('sam_segment');
  const hasOpenCv=hasBk('opencv_inpaint')||(typeof BAI!=='undefined'&&!!BAI.cv)||(typeof RZ_STATE!=='undefined'&&!!RZ_STATE.opencv)||(typeof UP_STATE!=='undefined'&&!!UP_STATE.opencv);
  const hasColorizer=hasBk('colorizer')||(typeof BAI!=='undefined'&&!!BAI.colorizer)||(typeof RZ_STATE!=='undefined'&&!!RZ_STATE.colorizer);
  const hasUpscaler=installed.some(m=>/realesr/i.test(m.id))||(typeof BAI!=='undefined'&&!!BAI.onnx&&Array.isArray(BAI.models)&&BAI.models.length>0)||(typeof UP_STATE!=='undefined'&&!!UP_STATE.onnxruntime&&Array.isArray(UP_STATE.models)&&UP_STATE.models.length>0);
  return{installed,hasLocalEndpoint:!!ep,localEndpoint:ep,localModel:String(AICFG.localModel||'').trim(),hasChatLlm,hasDiffusion,hasLama,hasSam,hasOpenCv,hasColorizer,hasUpscaler};
 }
 function isLocalReadyForCap(cap,lm){
  const k=cap.localKind||'endpoint';
  if(k==='opencv')return{ok:lm.hasOpenCv,reason:'Install OpenCV (pip install opencv-python-headless) in Desktop / Local AI.'};
  if(k==='colorizer')return{ok:lm.hasOpenCv&&lm.hasColorizer,reason:lm.hasOpenCv?'Download DeOldify Colorizer weights (~128 MB) in AI Settings / Models.':'Install OpenCV + DeOldify Colorizer weights in Local AI.'};
  if(k==='upscaler')return{ok:lm.hasOpenCv&&lm.hasUpscaler,reason:'AI Detailer needs OpenCV + ONNX Runtime + Real-ESRGAN weights in library/models/.'};
  if(k==='sam')return{ok:lm.hasSam,reason:'Full Segment Anything requires local sam_segment (~375 MB) weights. Built-in Tap-to-Mask works offline.'};
  if(k==='diffusion_or_endpoint')return{ok:lm.hasDiffusion||lm.hasLocalEndpoint,reason:'Download Stable Diffusion Inpaint or configure a Local AI endpoint in AI Settings.'};
  if(k==='endpoint')return{ok:lm.hasChatLlm||lm.hasLocalEndpoint,reason:'Configure a running Ollama / LM Studio endpoint in AI Settings.'};
  return{ok:lm.hasLocalEndpoint||lm.installed.length>0,reason:'Configure Local AI endpoint or download a local model in AI Settings.'};
 }
 function isEngineReady(eng,featureId){
  const cap=getCap(featureId);
  const lm=getAvailableLocalModels();
  if(eng==='builtin'){
   if(!cap.builtinSupported)return{ok:false,reason:`${cap.label} cannot run offline with Built-in rules.`};
   if(cap.builtinKind==='opencv'&&!lm.hasOpenCv)return{ok:false,reason:'Requires Local OpenCV (opencv-python-headless) on your server.'};
   return{ok:true};
  }
  if(eng==='gemini'){
   if(!cap.geminiSupported)return{ok:false,reason:`${cap.label} does not use Gemini API.`};
   const hasKey=!!String((AICFG.keys&&AICFG.keys.gemini)||'').trim();
   if(!AICFG.cloudOptIn)return{ok:false,needsOptIn:true,reason:'Enable Cloud Opt-In and add your Gemini API key in AI Settings.'};
   if(!hasKey)return{ok:false,needsApiKey:true,reason:'Add a Gemini API key in AI Settings (or server GEMINI_API_KEY env).'};
   return{ok:true};
  }
  if(eng==='openai'){
   if(!cap.openaiSupported)return{ok:false,reason:`${cap.label} does not use ChatGPT / OpenAI.`};
   const hasKey=!!String((AICFG.keys&&AICFG.keys.openai)||'').trim();
   if(!AICFG.cloudOptIn)return{ok:false,needsOptIn:true,reason:'Enable Cloud Opt-In and add your OpenAI API key in AI Settings.'};
   if(!hasKey)return{ok:false,needsApiKey:true,reason:'Add an OpenAI API key in AI Settings.'};
   return{ok:true};
  }
  if(eng==='local'){
   if(!cap.localSupported)return{ok:false,reason:`${cap.label} does not run via Local Models.`};
   return isLocalReadyForCap(cap,lm);
  }
  return{ok:false,reason:'Unknown engine'};
 }
 function getFeatureEngine(featureId){
  const map=AICFG.toolEngines||{};
  const v=map[featureId];
  if(v&&ENGINE_LABELS[v])return v;
  return getCap(featureId).defaultEngine||'auto';
 }
 function setFeatureEngine(featureId,eng){
  if(!AICFG.toolEngines||typeof AICFG.toolEngines!=='object')AICFG.toolEngines={};
  const next=ENGINE_LABELS[eng]?eng:getCap(featureId).defaultEngine;
  AICFG.toolEngines[featureId]=next;
  if(next==='builtin'){
   if(featureId==='chat'&&typeof cfgBe!=='undefined'&&cfgBe){AICFG.backend='keyword';cfgBe.value='keyword';cfgBe.dataset.selectedBackend='keyword';}
   if((featureId==='gen_remove'||featureId==='gen_scene')&&typeof cfgGenBe!=='undefined'&&cfgGenBe){AICFG.genBackend='builtin_inpaint';cfgGenBe.value='builtin_inpaint';cfgGenBe.dataset.selectedBackend='builtin_inpaint';}
  }else if(next==='gemini'||next==='openai'||next==='local'){
   if(featureId==='chat'&&typeof cfgBe!=='undefined'&&cfgBe){AICFG.backend=next;cfgBe.value=next;cfgBe.dataset.selectedBackend=next;}
   if((featureId==='gen_remove'||featureId==='gen_scene')&&typeof cfgGenBe!=='undefined'&&cfgGenBe){AICFG.genBackend=next;cfgGenBe.value=next;cfgGenBe.dataset.selectedBackend=next;}
  }else if(next==='auto'){
   if(featureId==='chat'&&typeof cfgBe!=='undefined'&&cfgBe){AICFG.backend='auto';cfgBe.value='auto';cfgBe.dataset.selectedBackend='auto';}
  }
  cfgSave();
  syncAll();
  const ev=evaluate(featureId);
  try{window.dispatchEvent(new CustomEvent('sg:engine-changed',{detail:{featureId,engine:next,evaluation:ev}}))}catch(_){}
  if(typeof st!=='undefined'&&st)st.textContent=`${ev.label}: ${ev.badgeText}${ev.canRun?' — '+ev.note:' ('+ev.missingReason+')'}`;
  if(typeof cmm!=='undefined'&&cmm&&(featureId==='chat'||featureId==='gen_remove'||featureId==='gen_scene')){
   cmm.setAttribute('role','status');
   cmm.dataset.status=ev.canRun?'ready':'needs-setup';
   cmm.textContent=`${ev.label} mode: ${ev.badgeText}. ${ev.note}`;
  }
  return ev;
 }
 function evaluate(featureId,overrideEngine){
  const cap=getCap(featureId);
  const selected=overrideEngine||getFeatureEngine(featureId);
  let resolved=selected;
  let status='ready';
  let missingReason='';
  if(selected==='auto'){
   const order=Array.isArray(cap.autoPriority)&&cap.autoPriority.length?cap.autoPriority:['builtin'];
   let picked=null;
   for(const cand of order){
    if(isEngineReady(cand,featureId).ok){picked=cand;break}
   }
   if(picked){
    resolved=picked;
    status='ready';
   }else{
    resolved=order[0]||'builtin';
    const chk=isEngineReady(resolved,featureId);
    status=cap.builtinSupported?'fallback':'blocked';
    missingReason=chk.reason||'Engine configuration required.';
   }
  }else{
   const chk=isEngineReady(selected,featureId);
   if(chk.ok){
    resolved=selected;
    status='ready';
   }else{
    resolved=selected;
    status=(cap.builtinSupported&&selected!=='builtin'&&isEngineReady('builtin',featureId).ok)?'fallback':'blocked';
    missingReason=chk.reason||'Engine not ready.';
   }
  }
  const canRun=status==='ready';
  const fallbackEngine=cap.builtinSupported&&isEngineReady('builtin',featureId).ok?'builtin':null;
  const engName=ENGINE_LABELS[resolved]||resolved;
  let badgeText='',badgeEng=resolved,tone='ok',note='';
  if(status==='ready'){
   badgeText=selected==='auto'?(resolved==='builtin'?'Auto · Built-in Offline':`Auto · ${engName}`):(resolved==='builtin'?'Built-in (Offline · Ready)':`${engName} · Ready`);
   badgeEng=resolved;
   tone='ok';
   note=resolved==='builtin'
    ?(cap.offlineNote||'Runs built-in offline with no downloads or cloud API needed.')
    :(resolved==='local'?`Using your Local AI (${cap.localKind==='endpoint'?(AICFG.localModel||'Ollama endpoint'):'installed desktop package/weights'}).`:`Using ${engName} (compressed preview + settings via Cloud API).`);
  }else if(status==='fallback'){
   badgeText=`${engName} · Setup Needed`;
   badgeEng='warn';
   tone='warn';
   note=`${missingReason} Built-in Offline fallback is available.`;
  }else{
   badgeText=`${engName} · Unavailable`;
   badgeEng='warn';
   tone='warn';
   note=`${missingReason} ${cap.offlineNote||''}`;
  }
  return{featureId,label:cap.label,selected,resolved,status,canRun,fallbackEngine,missingReason,badgeText,badgeEng,tone,note:note.trim(),cap};
 }
 function ensureReady(featureId,opts){
  const o=opts||{};
  const ev=evaluate(featureId,o.engine);
  if(ev.canRun)return{ok:true,engine:ev.resolved,usedFallback:false,evaluation:ev};
  const allowBuiltin=o.allowBuiltinFallback!==undefined?!!o.allowBuiltinFallback:!!ev.fallbackEngine;
  const reqEng=ev.resolved==='gemini'?'Gemini API':ev.resolved==='openai'?'ChatGPT / OpenAI':ev.resolved==='local'?'Local AI':'Built-in (Offline)';
  if(typeof window.sgShowAiRequirementDialog==='function'){
   const chk=isEngineReady(ev.resolved,featureId);
   window.sgShowAiRequirementDialog({
    requiredEngine:reqEng,
    toolName:o.toolName||ev.label,
    needsOptIn:!!chk.needsOptIn,
    message:ev.missingReason||ev.note,
    allowBuiltinFallback:allowBuiltin,
    onUseBuiltin:()=>{
     if(o.switchToolOnFallback!==false)setFeatureEngine(featureId,'builtin');
     if(typeof o.onUseBuiltin==='function')o.onUseBuiltin(ev);
    },
    onRetry:()=>{if(typeof o.onRetry==='function')o.onRetry(evaluate(featureId))},
   });
  }
  return{ok:false,engine:ev.resolved,evaluation:ev};
 }
 function optionSuffix(eng,featureId){
  const cap=getCap(featureId);
  if(eng==='auto')return '';
  if(eng==='builtin'){
   if(!cap.builtinSupported)return ' (Not supported offline)';
   if(cap.builtinKind==='opencv'&&!getAvailableLocalModels().hasOpenCv)return ' (Needs OpenCV)';
   return ' (Offline · Ready)';
  }
  if(eng==='gemini'){
   if(!cap.geminiSupported)return ' (N/A for this tool)';
   return isEngineReady('gemini',featureId).ok?' (Cloud · Ready)':' (Needs Key / Opt-in)';
  }
  if(eng==='openai'){
   if(!cap.openaiSupported)return ' (N/A for this tool)';
   return isEngineReady('openai',featureId).ok?' (Cloud · Ready)':' (Needs Key / Opt-in)';
  }
  if(eng==='local'){
   if(!cap.localSupported)return ' (N/A for this tool)';
   return isEngineReady('local',featureId).ok?' (Installed · Ready)':' (Setup / Download needed)';
  }
  return '';
 }
 function renderModesSummary(cap,resolved){
  const modes=[];
  if(cap.builtinSupported)modes.push({id:'builtin',label:'Built-in Offline',active:resolved==='builtin'});
  if(cap.localSupported)modes.push({id:'local',label:'Local AI',active:resolved==='local'});
  if(cap.geminiSupported||cap.openaiSupported)modes.push({id:'online',label:'Online (Gemini/OpenAI)',active:resolved==='gemini'||resolved==='openai'});
  return 'Modes: '+modes.map(m=>m.active?`[${m.label} ✓]`:m.label).join(' · ');
 }
 function renderMount(rec){
  const el=typeof rec.el==='string'?document.getElementById(rec.el):rec.el;
  if(!el)return;
  const fid=typeof rec.getFeatureId==='function'?rec.getFeatureId():rec.featureId;
  const ev=evaluate(fid);
  el.className='sg-ai-eng-bar'+(rec.compact?' compact':'');
  let selEl=el.querySelector('select.sg-ai-eng-select');
  let badgeEl=el.querySelector('.sg-eng-badge');
  let noteEl=el.querySelector('.sg-ai-cap-note');
  let modesEl=el.querySelector('.sg-ai-modes-line');
  let cfgBtn=el.querySelector('.sg-ai-cfg-mini');
  if(!selEl){
   el.innerHTML=`<div class="sg-ai-eng-row"><label style="font-size:11px;color:var(--text-muted,#94a3b8);margin:0;white-space:nowrap">Engine</label><select class="sg-ai-eng-select" aria-label="AI Engine Selector"></select><button type="button" class="sg-eng-badge" data-eng="builtin" role="status" style="cursor:pointer;border:1px solid rgba(255,255,255,.16);padding:2px 8px;border-radius:6px;font-size:10.5px" title="Click to confirm or switch AI execution mode"></button><button type="button" class="sg-ai-cfg-mini" style="font-size:10.5px;padding:2px 7px;margin:0" hidden>Setup</button></div><div class="sg-ai-modes-line" style="font-size:10.5px;opacity:.78;margin-top:3px"></div><div class="sg-ai-cap-note" role="status"></div>`;
   selEl=el.querySelector('select.sg-ai-eng-select');
   badgeEl=el.querySelector('.sg-eng-badge');
   noteEl=el.querySelector('.sg-ai-cap-note');
   modesEl=el.querySelector('.sg-ai-modes-line');
   cfgBtn=el.querySelector('.sg-ai-cfg-mini');
   cfgBtn.onclick=()=>{
    const curFid=typeof rec.getFeatureId==='function'?rec.getFeatureId():rec.featureId;
    const curEv=evaluate(curFid);
    if(curEv.resolved==='gemini'||curEv.resolved==='openai'||curEv.resolved==='local'){AICFG.backend=curEv.resolved;cfgSave();cfgSyncUI()}
    genStatusLoad();cfgSwitchTab('cfgPaneAi');if(!aiCfg.open)aiCfg.showModal();
   };
   badgeEl.onclick=()=>{
    const curFid=typeof rec.getFeatureId==='function'?rec.getFeatureId():rec.featureId;
    const curEv=evaluate(curFid);
    if(curEv.canRun&&curEv.cap.builtinSupported){
     const nextEng=curEv.selected==='builtin'?'auto':'builtin';
     setFeatureEngine(curFid,nextEng);
     selEl.value=nextEng;
    }else{
     cfgBtn.click();
    }
   };
  }
  selEl.onchange=()=>{
   const curFid=typeof rec.getFeatureId==='function'?rec.getFeatureId():rec.featureId;
   const ev2=setFeatureEngine(curFid,selEl.value);
   selEl.dataset.selectedEngine=ev2.selected;
   selEl.dataset.resolvedEngine=ev2.resolved;
   selEl.dataset.canRun=ev2.canRun?'1':'0';
   el.dataset.engine=ev2.resolved;
   if(typeof rec.onChange==='function')rec.onChange(selEl.value,ev2);
  };
  const order=['auto','builtin','gemini','openai','local'];
  const curOpts=[...selEl.options];
  if(curOpts.length!==order.length){
   selEl.innerHTML=order.map(k=>`<option value="${k}"></option>`).join('');
  }
  for(let i=0;i<order.length;i++){
   const k=order[i],opt=selEl.options[i];
   opt.value=k;
   opt.textContent=(ENGINE_LABELS[k]||k)+optionSuffix(k,fid);
   opt.selected=(k===ev.selected);
  }
  selEl.value=ev.selected;
  selEl.dataset.selectedEngine=ev.selected;
  selEl.dataset.resolvedEngine=ev.resolved;
  selEl.dataset.canRun=ev.canRun?'1':'0';
  selEl.title=`Engine: ${ev.badgeText}`;
  el.dataset.engine=ev.resolved;
  badgeEl.textContent=ev.badgeText;
  badgeEl.dataset.eng=ev.badgeEng;
  if(modesEl)modesEl.textContent=renderModesSummary(ev.cap,ev.resolved);
  noteEl.textContent=ev.note;
  noteEl.className='sg-ai-cap-note '+(ev.tone==='warn'?'warn':'ok');
  cfgBtn.hidden=ev.canRun;
  if(rec.externalBadgeEl){
   const b=typeof rec.externalBadgeEl==='string'?document.getElementById(rec.externalBadgeEl):rec.externalBadgeEl;
   if(b){b.textContent=ev.badgeText;b.dataset.eng=ev.badgeEng}
  }
 }
 function syncAll(){for(const r of MOUNTS)renderMount(r)}
 function mount(target,featureIdOrFn,opts){
  const o=opts||{};
  const rec={
   el:target,
   featureId:typeof featureIdOrFn==='function'?featureIdOrFn():featureIdOrFn,
   getFeatureId:typeof featureIdOrFn==='function'?featureIdOrFn:null,
   compact:!!o.compact,
   onChange:o.onChange||null,
   externalBadgeEl:o.externalBadgeEl||null,
  };
  const existIdx=MOUNTS.findIndex(m=>m.el===target);
  if(existIdx>=0)MOUNTS[existIdx]=rec;else MOUNTS.push(rec);
  renderMount(rec);
  return rec;
 }
 function getRequestPayload(featureId,overrideEngine){
  const ev=evaluate(featureId,overrideEngine);
  const eng=ev.resolved;
  return{
   engine:eng,
   cloudOptIn:!!AICFG.cloudOptIn,
   apiKey:(eng==='gemini'||eng==='openai')?(AICFG.keys&&AICFG.keys[eng]||''):'',
   cloudModel:(eng==='gemini'||eng==='openai')?(AICFG.models&&AICFG.models[eng]||''):'',
   localEndpoint:eng==='local'?(AICFG.localEndpoint||''):'',
   localModel:eng==='local'?(AICFG.localModel||''):'',
  };
 }
 window.addEventListener('sg:aicfg-changed',syncAll);
 window.addEventListener('sg:models-updated',syncAll);
 return{ENGINE_LABELS,CAPABILITIES,getAvailableLocalModels,isEngineReady,getFeatureEngine,setFeatureEngine,evaluate,ensureReady,getRequestPayload,mount,syncAll};
})();

function exportActiveMaskBinaryDataUrl(){
 const m=typeof masks!=='undefined'&&Array.isArray(masks)?masks[sel]:null;
 if(!m||m.t!=='br')return null;
 try{
  const srcCvs=bc(m);
  const binCvs=document.createElement('canvas');
  binCvs.width=srcCvs.width;binCvs.height=srcCvs.height;
  const bx=binCvs.getContext('2d');
  bx.fillStyle='#000000';
  bx.fillRect(0,0,binCvs.width,binCvs.height);
  bx.drawImage(srcCvs,0,0);
  return binCvs.toDataURL('image/png');
 }catch(_){return null}
}

async function runGenerativeEdit(args,opts={}){
 if((!curId||!loaded)&&typeof PH!=='undefined'&&Array.isArray(PH)&&PH.length&&typeof openPhoto==='function'){
  const tid=(typeof selId!=='undefined'&&selId)||PH[0].id;
  if(tid){await openPhoto(tid);if(typeof setMod==='function'&&document.body.dataset.m!=='dev')setMod('dev')}
 }
 if(!curId||!loaded){if(typeof cmm!=='undefined'&&cmm){cmm.dataset.status='error';cmm.textContent='Import or open a photo in Develop first.';}return}
 const maskPngDataUrl=exportActiveMaskBinaryDataUrl();
 const bounds={x:.42,y:.26,w:.16,h:.36};
 const seedEl=document.getElementById('cmGenSeed');
 const uiSeed=seedEl&&seedEl.value!==''?parseInt(seedEl.value,10):undefined;
 const seed=Number.isFinite(args.seed)?args.seed:(Number.isFinite(uiSeed)?uiSeed:undefined);

 const action=args.action||'remove_object';
 const prompt=String(args.prompt||'').trim();
 const featId=action==='remove_object'?'gen_remove':'gen_scene';
 const engPref=window.sgAiEngine.getFeatureEngine(featId);
 const engEval=window.sgAiEngine.evaluate(featId);

 // Determine active image-editing backend
 let activeBe='builtin_inpaint';
 if(engPref!=='auto'){
  activeBe=engEval.resolved==='builtin'?'builtin_inpaint':engEval.resolved;
 }else{
  const gb=AICFG.genBackend||'builtin_inpaint';
  if(gb!=='builtin_inpaint'){
   activeBe=gb;
  }else if(engEval.resolved&&engEval.resolved!=='builtin'){
   activeBe=engEval.resolved;
  }else if(AICFG.backend&&AICFG.backend!=='keyword'&&AICFG.backend!=='auto'){
   activeBe=AICFG.backend;
  }
 }
 if(activeBe==='builtin_inpaint'&&action!=='remove_object'&&engPref==='auto'&&!opts.skipPrecheck){
  const ready=window.sgAiEngine.evaluate('gen_scene');
  if(ready.canRun&&ready.resolved&&ready.resolved!=='builtin'){
   activeBe=ready.resolved;
  }
 }
 if(!opts.skipPrecheck&&activeBe!=='builtin_inpaint'){
  const chk=window.sgAiEngine.ensureReady(featId,{
   engine:activeBe==='gemini'||activeBe==='openai'||activeBe==='local'?activeBe:undefined,
   toolName:action==='remove_object'?'Generative Object Removal':'Generative Scene Edit',
   allowBuiltinFallback:true,
   onUseBuiltin:()=>{AICFG.genBackend='builtin_inpaint';window.sgAiEngine.setFeatureEngine(featId,'builtin');cfgSave();runGenerativeEdit(args,{...opts,skipPrecheck:true})},
   onRetry:()=>runGenerativeEdit(args,{...opts,skipPrecheck:true}),
  });
  if(!chk.ok)return;
 }
 if(typeof cmm!=='undefined'&&cmm)cmm.dataset.status='running';

 const cArgs=cloudArgs();
 const body={
  photoId:curId,
  backend:activeBe,
  apiKey:activeBe==='gemini'?(AICFG.keys.gemini||''):activeBe==='openai'?(AICFG.keys.openai||''):cArgs.apiKey,
  cloudOptIn:!!AICFG.cloudOptIn,
  localEndpoint:AICFG.localEndpoint||'',
  localModel:AICFG.localModel||'',
  action,
  prompt,
  seed,
  maskPngDataUrl,
  bounds,
  faceConfirmed:!!opts.faceConfirmed,
  downloadConsent:!!opts.downloadConsent,
 };
 const res=await J('/api/gen/jobs','POST',body);const j=await res.json().catch(()=>({}));
 if(res.status==409&&j.requiresFaceConfirmation){
  const box=document.createElement('div');box.className='cm-acts';
  const b1=document.createElement('button');b1.textContent='Confirm & proceed with face edit';
  b1.onclick=()=>{b1.disabled=true;runGenerativeEdit(args,{...opts,faceConfirmed:true})};
  box.appendChild(b1);cmhist.hidden=false;cmt.classList.add('on');
  cmPushMsg('a','Confirmation needed: '+j.reason,box);cmm.textContent='Confirmation required before generative edit.';return;
 }
 if(res.status==409&&j.requiresDownloadConsent){
  const box=document.createElement('div');box.className='cm-acts';
  const b1=document.createElement('button');b1.textContent='Consent ('+j.downloadSize+') & continue';
  b1.onclick=()=>{b1.disabled=true;runGenerativeEdit(args,{...opts,downloadConsent:true})};
  box.appendChild(b1);cmhist.hidden=false;cmt.classList.add('on');
  cmPushMsg('a',j.reason+(j.downloadUrl?' ('+j.downloadUrl+')':''),box);cmm.textContent='Download consent required.';return;
 }
 if(!res.ok){
  if(j.needsApiKey||j.needsOptIn||j.needsLocalAi){
   window.sgShowAiRequirementDialog({
    requiredEngine:j.requiredEngine||'Gemini API',
    toolName:'AI Image Edit',
    needsOptIn:!!j.needsOptIn,
    message:j.error||'AI engine configuration required.',
    allowBuiltinFallback:action==='remove_object',
    onUseBuiltin:()=>{AICFG.genBackend='builtin_inpaint';cfgSave();runGenerativeEdit(args,opts)},
    onRetry:()=>runGenerativeEdit(args,opts),
   });
  }
  cmm.textContent=(j.error||'Generative edit failed')+(j.installCommand?' — Run: '+j.installCommand:'');
  cmPushMsg('a',cmm.textContent);
  return;
 }
 CMCTX.activeJobId=j.jobId||j.id;genprog.hidden=false;genbar.value=j.progress||12;geneta.textContent='Running...';
 genstop.onclick=async()=>{if(CMCTX.activeJobId)await J('/api/gen/jobs/'+CMCTX.activeJobId+'/stop','POST');genprog.hidden=true;cmm.textContent='Generative edit stopped.'};
 const parentId=curId;
 for(;;){
  await new Promise(z=>setTimeout(z,380));
  const q=await(await fetch('/api/gen/jobs/'+(j.id||j.jobId))).json();
  genbar.value=q.progress||0;geneta.textContent=(q.progress||0)+'% · ~'+(q.etaSeconds||0)+'s';
  if(q.status=='completed'){
   genprog.hidden=true;await refresh();await openPhoto(q.resultPhotoId);
   CMCTX.lastGenId=q.resultPhotoId;CMCTX.lastGenParentId=parentId;
   gendisc.hidden=false;gendiscmsg.textContent='AI edited copy active'+(q.scaleNote?' · '+q.scaleNote:'');
   cmm.textContent=q.message;cmPushMsg('a',q.message);break;
  }
  if(q.status=='failed'||q.status=='stopped'){
   genprog.hidden=true;
   const errTxt=q.error||q.message||'Stopped';
   cmm.textContent=errTxt;cmPushMsg('a',errTxt);
   if(/missing|key|local ai|opt-in|unedited/i.test(errTxt)){
    window.sgShowAiRequirementDialog({requiredEngine:j.requiredEngine||'AI Engine',toolName:'AI Image Edit',message:errTxt});
   }
   break;
  }
 }
}
gendiscbtn.onclick=async()=>{if(!CMCTX.lastGenId)return;const gid=CMCTX.lastGenId,pid=CMCTX.lastGenParentId;
 await fetch('/photos/'+gid,{method:'DELETE'});CMCTX.lastGenId=null;gendisc.hidden=true;await refresh();if(pid)await openPhoto(pid);cmm.textContent='Discarded generated copy and returned to source photo.'};
async function cmApplyLibraryCalls(libCalls){
 const notes=[];
 for(const call of libCalls){
  const a=call.args||{};
  if(call.name=='filter_library'){
   if(a.query!=null)fq.value=a.query;
   if(a.flag!=null)ff.value=a.flag;
   if(a.minRating!=null)fr.value=String(a.minRating||0);
   if(a.sort)so.value=a.sort;
   if(a.badge==='blur')fx2.value='soft';
   else if(a.badge==='')fx2.value='';
   await refresh();notes.push('Filtered library ('+PH.length+' shown)');
  }else if(call.name=='flag_photos'&&Array.isArray(a.photoIds)&&a.photoIds.length){
   for(const pid of a.photoIds){const body={flag:a.flag};if(a.rating!=null)body.rating=a.rating;await patch(pid,body)}
   notes.push('Flagged '+a.photoIds.length+' photo(s) as '+a.flag);
  }else if(call.name=='add_keywords'&&Array.isArray(a.photoIds)&&a.keywords?.length){
   for(const pid of a.photoIds){
    const cur=PH.find(x=>x.id==pid),existing=(cur?.keywords||'').split(',').map(s=>s.trim()).filter(Boolean);
    const merged=[...new Set([...existing,...a.keywords])].join(', ');
    await patch(pid,{keywords:merged});
   }
   notes.push('Tagged '+a.photoIds.length+' photo(s)');
  }else if(call.name=='create_collection'&&a.name){
   const r=await J('/collections','POST',{name:a.name});
   if(r.ok){
    const cj=await r.json();
    if(Array.isArray(a.photoIds)&&a.photoIds.length)await J('/collections/'+cj.id+'/photos','POST',{ids:a.photoIds});
    await loadColls();fc.value=String(cj.id);await refresh();
    notes.push('Created collection "'+a.name+'" ('+(a.photoIds?.length||0)+')');
   }
  }
 }
 return notes;
}
function cmGetChatFeatureId(){
 const actEl=document.getElementById('cmGenAction'),genAct=actEl&&actEl.value?actEl.value:'auto';
 return genAct==='auto'?'chat':genAct==='remove_object'?'gen_remove':'gen_scene';
}
if(document.getElementById('cm-eng-bar')&&window.sgAiEngine){
 window.sgAiEngine.mount('cm-eng-bar',cmGetChatFeatureId,{compact:true});
 const actEl=document.getElementById('cmGenAction');
 if(actEl){
  actEl.dataset.selectedAction=actEl.value||'auto';
  actEl.addEventListener('change',()=>{
   actEl.dataset.selectedAction=actEl.value||'auto';
   window.sgAiEngine.syncAll();
   const placeholders={
    auto:'Ask AI: "warm sunset mood, lift shadows, replace sky"',
    remove_object:'Describe object to remove (optional — mask or click photo)...',
    replace_background:'Describe new background (e.g. "misty alpine pine forest")...',
    change_sky:'Describe new sky (e.g. "golden sunset clouds")...',
    relight:'Describe relighting (e.g. "soft warm rim light from left")...',
    extend_canvas:'Describe how to extend the borders...'
   };
   if(typeof cmi!=='undefined'&&cmi)cmi.placeholder=placeholders[actEl.value]||placeholders.auto;
   const lbl=actEl.options[actEl.selectedIndex]?.textContent||actEl.value;
   if(typeof cmg!=='undefined'&&cmg)cmg.textContent=actEl.value==='auto'?'Apply':'Run '+lbl.replace(/^Gen:\s*/,'');
   if(typeof cmm!=='undefined'&&cmm){cmm.setAttribute('role','status');cmm.dataset.status='action-changed';cmm.textContent=`AI Action mode: ${lbl}.`;}
   if(typeof st!=='undefined'&&st)st.textContent=`AI Chat action set to: ${lbl}.`;
  });
 }
 const scopeEl=document.getElementById('cmscope');
 if(scopeEl){
  scopeEl.dataset.selectedScope=scopeEl.value||'current';
  scopeEl.addEventListener('change',()=>{
   scopeEl.dataset.selectedScope=scopeEl.value||'current';
   const lbl=scopeEl.options[scopeEl.selectedIndex]?.textContent||scopeEl.value;
   if(typeof cmm!=='undefined'&&cmm){cmm.setAttribute('role','status');cmm.dataset.status='scope-changed';cmm.textContent=`AI Chat target scope: ${lbl}.`;}
   if(typeof st!=='undefined'&&st)st.textContent=`AI Chat target scope: ${lbl}.`;
  });
 }
}
async function cmApply(t,opts={}){
 t=(t||'').trim();
 const actEl=document.getElementById('cmGenAction'),genAct=actEl&&actEl.value!=='auto'?actEl.value:null;
 if(genAct){
  if((!loaded||!curId)&&typeof PH!=='undefined'&&Array.isArray(PH)&&PH.length&&typeof openPhoto==='function'){
   const tid=(typeof selId!=='undefined'&&selId)||PH[0].id;
   if(tid){await openPhoto(tid);if(typeof setMod==='function'&&document.body.dataset.m!=='dev')setMod('dev')}
  }
  if(!loaded){cmm.dataset.status='error';cmm.textContent='Open a photo in Develop first for generative edits.';return}
  cmhist.hidden=false;cmt.classList.add('on');cmPushMsg('u',`[${genAct}] ${t||'(default)'}`);cmi.value='';
  await runGenerativeEdit({action:genAct,prompt:t});return;
 }
 if(!t)return;
 const chatPref=window.sgAiEngine?window.sgAiEngine.getFeatureEngine('chat'):'auto';
 const chatEval=window.sgAiEngine?window.sgAiEngine.evaluate('chat'):{resolved:AICFG.backend==='keyword'?'builtin':cfgResolvedChatBackend(),selected:'auto'};
 const effEng=opts.forceBuiltin?'builtin':(chatPref==='auto'?(AICFG.backend&&AICFG.backend!=='auto'?(AICFG.backend==='keyword'?'builtin':AICFG.backend):chatEval.resolved):chatEval.resolved);
 if(!opts.forceBuiltin&&chatPref!=='auto'&&effEng!=='builtin'&&window.sgAiEngine){
  const chk=window.sgAiEngine.ensureReady('chat',{
   engine:effEng,
   toolName:'AI Edit Assistant',
   allowBuiltinFallback:true,
   onUseBuiltin:()=>cmApply(t,{...opts,forceBuiltin:true}),
   onRetry:()=>cmApply(t,opts),
  });
  if(!chk.ok)return;
 }
 const postBackend=effEng==='builtin'?'keyword':effEng;
 const postApiKey=(postBackend==='gemini'||postBackend==='openai')?(AICFG.keys[postBackend]||''):'';
 const postModel=(postBackend==='gemini'||postBackend==='openai')?(AICFG.models[postBackend]||''):'';
 cmhist.hidden=false;cmt.classList.add('on');cmPushMsg('u',t);cmi.value='';
 const scope=cmscope.value;cmm.textContent='Thinking...';
 try{
  const regionPrev = window.__SG_REGION_PREVIEW__ || undefined;
  if (window.__SG_REGION_PREVIEW__) window.__SG_REGION_PREVIEW__ = null;
  const previewDataUrl = regionPrev || ((postBackend=='keyword'||!loaded)?undefined:cmPreviewUrl());
  const libSnap=(typeof PH!=='undefined'&&Array.isArray(PH))?PH.slice(0,250).map(x=>({id:x.id,filename:x.filename,flag:x.flag,rating:x.rating,sharp:x.sharp,soft:x.soft,keywords:x.keywords})):[];
  const res=await J('/chat','POST',{provider:postBackend,apiKey:postApiKey,cloudModel:postModel,message:t,backend:postBackend,cloudOptIn:AICFG.cloudOptIn,localEndpoint:AICFG.localEndpoint,localModel:AICFG.localModel,previewDataUrl,currentEdit:loaded?{V,pts,masks,layers}:undefined,context:{mode:typeof mod!=='undefined'?mod:'dev',loaded:!!loaded,libraryPhotos:libSnap,lastToolCalls:CMCTX.lastToolCalls}});
  const j=await res.json().catch(()=>({}));
  if(!res.ok){
   const box=document.createElement('div');box.className='cm-acts';
   if(j.needsOptIn){const ob=document.createElement('button');ob.textContent='Enable Cloud AI & retry';ob.onclick=()=>{AICFG.cloudOptIn=true;cfgSave();cfgSyncUI();cmApply(t)};box.appendChild(ob)}
   if(j.needsApiKey||j.needsLocalAi){const sb=document.createElement('button');sb.textContent='Open AI Settings';sb.onclick=()=>cmcfg.click();box.appendChild(sb)}
   cmm.textContent=j.error||('Chat error '+res.status);
   cmPushMsg('a',cmm.textContent,box.children.length?box:null);
   if(j.needsApiKey||j.needsOptIn||j.needsLocalAi){
    window.sgShowAiRequirementDialog({
     requiredEngine:postBackend==='openai'?'ChatGPT / OpenAI':postBackend==='local'?'Local AI':'Gemini API',
     toolName:'AI Edit Prompt',
     needsOptIn:!!j.needsOptIn,
     message:j.error||'AI engine configuration required.',
     allowBuiltinFallback:true,
     onUseBuiltin:()=>cmApply(t,{forceBuiltin:true}),
     onRetry:()=>cmApply(t),
    });
   }
   return;
  }
  if(j.intent=='undo'){if(hx>0&&loaded){un.onclick();cmm.textContent='Undid the previous edit.'}else cmm.textContent='Nothing to undo yet.';cmPushMsg('a',cmm.textContent);return}
  if(j.intent=='reset'){if(loaded){r.onclick();cmm.textContent=j.reply||'Reset all adjustments.'}else cmm.textContent='Open a photo to reset adjustments.';cmPushMsg('a',cmm.textContent);return}
  if(j.intent=='repeat_last'){
   const calls=CMCTX.lastToolCalls;if(!calls||!calls.length){cmm.textContent='Nothing to repeat yet.';cmPushMsg('a',cmm.textContent);return}
   const ids=batchIds().filter(id=>id!=curId);if(!ids.length){cmm.textContent='Select other photos in the Library strip first.';cmPushMsg('a',cmm.textContent);return}
   for(const id of ids){const p=PH.find(x=>x.id==id);let o={};try{o=JSON.parse(p&&p.edit||'{}')}catch(_){}
    const v2={...D,...(o.V||{})},m2=o.masks||[],l2=lyFix(o.layers||[]),pt2=o.pts||[[0,0],[1,1]];
    cmApplyOpsToState(v2,pt2,m2,l2,calls,false);await patch(id,{edit:JSON.stringify({V:v2,pts:pt2,masks:m2,layers:l2,snaps:o.snaps||[]})})}
   cmm.textContent='Applied the same edit to '+ids.length+' other selected photo(s).';cmPushMsg('a',cmm.textContent);return;
  }
  const calls=Array.isArray(j.calls)?j.calls:[];
  const LIB_NAMES=new Set(['create_collection','add_keywords','flag_photos','filter_library']);
  const libCalls=calls.filter(c=>LIB_NAMES.has(c.name));
  const genCall=calls.find(c=>c.name=='generative_edit');
  const nonGen=calls.filter(c=>c.name!='generative_edit'&&!LIB_NAMES.has(c.name));
  let parts=[];
  if(libCalls.length){
   const lnotes=await cmApplyLibraryCalls(libCalls);
   parts.push(...lnotes);
  }
  if(nonGen.length){
   if(!loaded&&typeof selId!=='undefined'&&selId){await openPhoto(selId);if(typeof setMod=='function')setMod('dev')}
   if(loaded){
    parts.push(...cmApplyOpsToState(V,pts,masks,layers,nonGen,true));
    if(parts.length){sync();ui();lyRender();draw();push();cmundo.disabled=false;CMCTX.lastToolCalls=nonGen}
    if(scope=='selected'){
     for(const id of batchIds())if(id!=curId){const p=PH.find(x=>x.id==id);let o={};try{o=JSON.parse(p&&p.edit||'{}')}catch(_){}
      const v2={...D,...(o.V||{})},m2=o.masks||[],l2=lyFix(o.layers||[]),pt2=o.pts||[[0,0],[1,1]];
      cmApplyOpsToState(v2,pt2,m2,l2,nonGen,false);await patch(id,{edit:JSON.stringify({V:v2,pts:pt2,masks:m2,layers:l2,snaps:o.snaps||[]})})}
    }
   }else{
    parts.push('Open a photo first to apply slider adjustments');
   }
  }
  const rej=(j.rejected&&j.rejected.length)?' ('+j.rejected.length+' rejected)':'';
  const msgText=(parts.length?'Applied: '+parts.join(', '):j.reply||'Done')+rej+(j.notice?' ['+j.notice+']':'');
  cmm.textContent=msgText;
  const actRow=document.createElement('div');actRow.className='cm-acts';
  if(nonGen.length&&loaded){
   const ub=document.createElement('button');ub.textContent='Undo';ub.onclick=()=>cmundo.onclick();
   const bb=document.createElement('button');bb.textContent='Show me before';bb.onclick=()=>cmbefore.onclick();
   actRow.append(ub,bb);
  }
  if(j.needsApiKey){
   const kb=document.createElement('button');kb.textContent='Add API Key';kb.onclick=()=>cmcfg.click();
   actRow.append(kb);
  }
  cmPushMsg('a',msgText,actRow.children.length?actRow:null);
  if(genCall)await runGenerativeEdit(genCall.args);
 }catch(err){cmm.textContent='Error: '+err.message;cmPushMsg('a',cmm.textContent)}
}
cmg.onclick=()=>cmApply(cmi.value);cmi.addEventListener('keydown',e=>{e.stopPropagation();if(e.key=='Enter')cmApply(cmi.value)});
{const samBtn=document.getElementById('msam');let SAM_ARMED=false,SAM_TAP_FALLBACK=false;
 const setSamArm=v=>{SAM_ARMED=!!v;if(samBtn)samBtn.classList.toggle('on',SAM_ARMED);if(SAM_ARMED&&loaded)c.style.cursor='crosshair';else if(!SAM_ARMED&&c.style.cursor==='crosshair')c.style.cursor=''};
 if(samBtn)samBtn.onclick=async()=>{
  if(!loaded||!curId)return void(st.textContent='Open a photo in Develop first.');
  if(SAM_ARMED){setSamArm(false);st.textContent='Click-to-mask cancelled.';return}
  try{
   const j=await(await fetch('/api/gen/status')).json();
   const sam=(j.backends||[]).find(b=>b.id==='sam_segment');
   const maskPref=window.sgAiEngine?window.sgAiEngine.getFeatureEngine('masks'):'auto';
   if(maskPref==='builtin'){
    SAM_TAP_FALLBACK=true;setSamArm(true);
    st.textContent='Built-in Tap-to-Mask armed: click any subject/object on the canvas.';return;
   }
   if(!sam||!sam.installed){
    const msg=`SAM click-to-mask local weights (${(sam&&sam.downloadSize)||'~375 MB'}) are not installed. You can use Built-in Tap-to-Mask offline right now or install segment-anything in Local AI.`;
    st.textContent=msg;
    if(typeof window.sgShowAiRequirementDialog==='function'){
     window.sgShowAiRequirementDialog({
      requiredEngine:'Local AI',
      toolName:'Click-to-Mask (SAM)',
      message:msg,
      allowBuiltinFallback:true,
      onUseBuiltin:()=>{SAM_TAP_FALLBACK=true;setSamArm(true);st.textContent='Built-in Tap-to-Mask armed: click on any object to isolate it.'},
     });
    }
    return;
   }
   SAM_TAP_FALLBACK=false;
   setSamArm(true);st.textContent='SAM armed: click on the subject or object you want to mask.';
  }catch(err){st.textContent='Could not check SAM status: '+err.message}
 };
 c.addEventListener('pointerdown',async e=>{
  if(!SAM_ARMED||!loaded||!curId)return;
  e.preventDefault();e.stopPropagation();setSamArm(false);
  if(masks.length>=4)return void(st.textContent='Up to 4 masks');
  const u=ap(e);st.textContent=SAM_TAP_FALLBACK?'Running Built-in Tap-to-Mask at clicked point...':'Running Segment Anything at clicked point...';
  try{
   const payload={photoId:curId,x:u[0],y:u[1],downloadConsent:true};
   if(SAM_TAP_FALLBACK)payload.mode='tap';
   const r=await J('/api/gen/sam-mask','POST',payload);
   const j=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(j.error||('SAM error '+r.status));
   addMask('br');const m=masks[sel];m.ai=j.maskPngDataUrl;m.nm=SAM_TAP_FALLBACK?'Tap Mask':'SAM Click';renderBrush(m);ui();draw();push();
   st.textContent=(SAM_TAP_FALLBACK?'Tap mask':'SAM mask')+' created ('+(j.pixels||0)+' px). Use Brush/Erase to refine.';
  }catch(err){st.textContent='Click-to-mask failed: '+err.message}
 },true);
}
{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(SR){cmv.hidden=false;cmv.onclick=()=>{const r=new SR();r.lang=navigator.language||'en-US';cmv.classList.add('on');cmm.textContent='Listening...';
 r.onresult=e=>{cmi.value=e.results[0][0].transcript;cmApply(cmi.value)};r.onerror=e=>{cmm.textContent='Voice input failed ('+e.error+'). Your browser may send speech to its own online service; typing stays fully local.'};r.onend=()=>cmv.classList.remove('on');try{r.start()}catch(_){cmv.classList.remove('on')}}}}
// ===== Learned "My style": the average of the manual moves you make across photos. Exposure is left out because it depends on the photo. =====
const STK=['co','hi','sh','wh','bl','te','ti','vi','sa','sp','tx','cy','dh','vg'];let STY={n:0,s:{}};try{STY=JSON.parse(localStorage.getItem('spe.style')||'')||STY}catch(_){}if(!STY.s)STY={n:0,s:{}};
function styLearn(){if(!loaded||hx<1)return;let any=0;const s=STY.s;for(const k of STK){const v=Math.max(-.6,Math.min(.6,V[k]||0));s[k]=(s[k]||0)+v;if(Math.abs(v)>.02)any=1}
 if(any){STY.n++;try{localStorage.setItem('spe.style',JSON.stringify(STY))}catch(_){}}styShow()}
function styShow(){cms.hidden=STY.n<3;cms.title='Apply the average of your edits on '+STY.n+' photos'}
cms.onclick=()=>{if(!loaded||STY.n<3)return;const conf=Math.min(1,STY.n/8),parts=[];for(const k of STK){const a=STY.s[k]/STY.n*conf;if(Math.abs(a)<.02||!EL[k])continue;V[k]=Math.round(Math.max(-1,Math.min(1,(V[k]||0)+a))*100)/100;parts.push(sbName(k)+' '+(a>0?'+':'')+Math.round(a*100))}
 if(!parts.length){cmm.textContent='Your past edits have no consistent look yet.';return}sync();draw();push();cmm.textContent='My style (from '+STY.n+' photos, '+Math.round(conf*100)+'% strength): '+parts.join(', ')+'. Ctrl+Z undoes it.'};
{const _o=openPhoto;openPhoto=async function(){try{styLearn()}catch(_){}return _o.apply(this,arguments)}}
styShow();
// ===== Style cloning: measure a reference picture and move this photo's sliders toward its look (brightness, contrast, white balance, colour strength) =====
cmx.onclick=()=>{if(!loaded){cmm.textContent='Open a photo in Develop first.';return}cmfl.value='';cmfl.click()};
// ===== Match photo: transfer a reference photo's look (tone curve, shadow/midtone/highlight tints, saturation) =====
// Everything here is measured from pixels: histogram matching and colour statistics. It is not a neural network.
const MT={ref:null,name:'',prev:null,str:70,skin:1,last:''};
const mtDisp=(px,w,h,lin)=>{const st=Math.max(1,Math.floor(Math.sqrt(w*h/60000))),o=[];for(let y=0;y<h;y+=st)for(let x=0;x<w;x+=st){const k=(y*w+x)*4;o.push(lin?enc1(Math.max(0,Math.min(1,px[k]))):px[k]/255,lin?enc1(Math.max(0,Math.min(1,px[k+1]))):px[k+1]/255,lin?enc1(Math.max(0,Math.min(1,px[k+2]))):px[k+2]/255)}return Float32Array.from(o)};
const mtL=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
function mtHist(d){const h=new Float32Array(256);let n=0;for(let i=0;i<d.length;i+=3){h[Math.min(255,mtL(d,i)*255|0)]++;n++}for(let i=0;i<256;i++)h[i]/=Math.max(1,n);return h}
function mtDist(ha,hb){let a=0,b=0,s=0;for(let i=0;i<256;i++){a+=ha[i];b+=hb[i];s+=Math.abs(a-b)}return s/256}      // mean gap between the two cumulative histograms, 0 = identical, 1 = opposite
function mtSkin(d){let n=0,sh=0,sc=0,cnt=0;for(let i=0;i<d.length;i+=3){cnt++;const r=d[i],g=d[i+1],b=d[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),dl=mx-mn,l=mtL(d,i);
  if(mx==r&&dl>.04&&g>=b){const h=60*(((g-b)/dl+6)%6),sa=dl/mx;if(h<50&&sa>.15&&sa<.7&&l>.2&&l<.88){n++;sh+=h;sc+=sa}}}return{frac:n/Math.max(1,cnt),hue:n?sh/n:0}}
function mtSat(d){let s=0,n=0;for(let i=0;i<d.length;i+=3){const mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]);s+=mx>0?(mx-mn)/mx:0;n++}return s/Math.max(1,n)}
function mtZone(d,lo,hi){const m=[0,0,0];let n=0;for(let i=0;i<d.length;i+=3){const l=mtL(d,i);if(l>=lo&&l<hi){m[0]+=d[i];m[1]+=d[i+1];m[2]+=d[i+2];n++}}if(n<20)return null;const L=(.2126*m[0]+.7152*m[1]+.0722*m[2])/n;return[m[0]/n-L,m[1]/n-L,m[2]/n-L]}
// d* are display-space RGB samples (0..1); E is the existing curve points; returns the new curve, the tint layers and the saturation change
function matchCore(dc,dr,str,skin,E){const hc=mtHist(dc),hr=mtHist(dr),T=new Float32Array(256);let ac=0,ar=0,j=0;const cr=new Float32Array(256);for(let i=0;i<256;i++){ar+=hr[i];cr[i]=ar}
 for(let i=0;i<256;i++){ac+=hc[i];while(j<255&&cr[j]<ac-1e-6)j++;T[i]=j/255}
 const sm=new Float32Array(256);for(let i=0;i<256;i++){let s=0,n=0;for(let k=-7;k<=7;k++){const q=i+k;if(q>=0&&q<256){s+=T[q];n++}}sm[i]=s/n}
 for(let i=1;i<256;i++)if(sm[i]<sm[i-1])sm[i]=sm[i-1];
 const xs=[0,.06,.14,.25,.375,.5,.625,.75,.86,.94,1],ev=x=>sm[Math.min(255,Math.round(x*255))],mv=x=>x+str*(ev(x)-x);
 let ys=xs.map(mv);ys[0]=Math.min(ys[0],.04);ys[ys.length-1]=Math.max(.9,Math.min(1,ys[ys.length-1]));for(let i=1;i<ys.length;i++)ys[i]=Math.max(ys[i],ys[i-1]);
 const M=x=>{if(x<=0)return ys[0];for(let i=1;i<xs.length;i++)if(x<=xs[i]){const t=(x-xs[i-1])/(xs[i]-xs[i-1]);return ys[i-1]+t*(ys[i]-ys[i-1])}return ys[ys.length-1]};
 const El=lut(E||[[0,0],[1,1]]),pts=xs.map((x,i)=>{let y=M(El[Math.round(x*255)]/255);y=Math.max(0,Math.min(1,y));return[x,y]});for(let i=1;i<pts.length;i++)if(pts[i][1]<pts[i-1][1])pts[i][1]=pts[i-1][1];
 const sk=mtSkin(dc),prot=skin&&sk.frac>.02,layers=[];
 for(const [nm,lo,hi] of [['shadows',0,.33],['midtones',.33,.66],['highlights',.66,1.01]]){if(prot&&nm=='midtones')continue;const a=mtZone(dc,lo,hi),b=mtZone(dr,lo,hi);if(!a||!b)continue;
  const dd=[0,1,2].map(k=>b[k]-a[k]);if(Math.max(...dd.map(Math.abs))<.008)continue;layers.push({nm,lo:Math.min(lo,1),hi:Math.min(hi,1),col:dd.map(v=>Math.max(.15,Math.min(.85,.5+1.6*v)))})}
 const sa=Math.max(-.5,Math.min(.5,(mtSat(dr)/Math.max(mtSat(dc),.02)-1)*.6*str));
 return{pts,layers,sa,skin:sk.frac,prot,before:mtDist(hc,hr)}}
function matchRemove(silent){const had=layers.some(l=>/^Match:/.test(l.name));if(MT.prev){pts=MT.prev.pts;V.sa=MT.prev.sa;MT.prev=null}else if(!had){if(!silent)mtm.textContent='There is no match to remove.';return false}
 layers=layers.filter(l=>!/^Match:/.test(l.name));lsel=Math.min(lsel,layers.length-1);lyRender();sync();if(typeof drawCurve=='function')drawCurve();draw();if(!silent)push();if(!silent)mtm.textContent='Match removed. The previous curve and layers are back.';return true}
function mtSkinIdx(d){const o=[];for(let i=0,j=0;i<d.length;i+=3,j++){const r=d[i],g=d[i+1],b=d[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),dl=mx-mn,l=mtL(d,i);if(mx==r&&dl>.04&&g>=b){const h=60*(((g-b)/dl+6)%6),sa=dl/mx;if(h<50&&sa>.15&&sa<.7&&l>.2&&l<.88)o.push(i)}}return o}
function mtHueAt(d,idx){let sx=0,sy=0;for(const i of idx){const mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]),dl=mx-mn;if(dl<1e-4)continue;const h=((mx==d[i]?((d[i+1]-d[i+2])/dl+6)%6:mx==d[i+1]?(d[i+2]-d[i])/dl+2:(d[i]-d[i+1])/dl+4)*60)*Math.PI/180;sx+=Math.cos(h);sy+=Math.sin(h)}return Math.atan2(sy,sx)*180/Math.PI}
function mtCanvasDisp(){draw();const t=document.createElement('canvas');t.width=96;t.height=64;const x=t.getContext('2d');x.drawImage(c,0,0,96,64);const cur=x.getImageData(0,0,96,64).data,o=new Float32Array(96*64*3);for(let i=0,j=0;i<cur.length;i+=4){o[j++]=cur[i]/255;o[j++]=cur[i+1]/255;o[j++]=cur[i+2]/255}return o}
function matchApply(){if(!MT.ref||!loaded)return null;matchRemove(true);
 const dc=mtCanvasDisp(),sk=mtSkinIdx(dc),h0=sk.length>12?mtHueAt(dc,sk):0,prev={pts:JSON.parse(JSON.stringify(pts)),sa:V.sa||0},base=prev.sa;
 // normal pass first. If skin tones are present, check the real rendering and back off until the skin hue has moved by 8 degrees at most
 const steps=MT.skin&&sk.length>12?[{c:1,t:1,s:1},{c:1,t:.5,s:.5},{c:1,t:0,s:0},{c:.75,t:0,s:0},{c:.5,t:0,s:0}]:[{c:1,t:1,s:1}];let r=null,shift=0,used=0;
 for(const st of steps){pts=JSON.parse(JSON.stringify(prev.pts));V.sa=base;layers=layers.filter(l=>!/^Match:/.test(l.name));const str=MT.str/100;
  r=matchCore(dc,MT.ref,str*st.c,MT.skin,prev.pts);pts=r.pts;V.sa=Math.round((base+r.sa*st.s)*100)/100;r.sa=r.sa*st.s;if(!st.t)r.layers=[];
  for(const L of r.layers)layers.push({id:lyNewId(),type:'fill',name:'Match: '+L.nm,vis:1,op:str*st.t,bm:4,v:{},col:L.col,mask:{...lyMkMask(),t:3,lo:L.lo,hi:L.hi,f:.3}});
  layers=layers.filter(l=>!/^Match:/.test(l.name)||l.op>.001);lsel=layers.length-1;lyRender();draw();
  if(!(MT.skin&&sk.length>12))break;let dh=mtHueAt(mtCanvasDisp(),sk)-h0;dh=Math.abs(((dh+540)%360)-180);shift=dh;used++;if(dh<=8)break}
 MT.prev=prev;MT.last=shift;r.shift=shift;r.backoff=used>1;sync();if(typeof drawCurve=='function')drawCurve();draw();push();return r}
const mtRun=()=>{try{const r=matchApply();if(!r)return;mtm.textContent='Matched to '+MT.name+' at '+MT.str+'%: tone curve'+(r.layers.length?', '+r.layers.map(l=>l.nm).join(' / ')+' tint':'')+(Math.abs(r.sa)>.01?', saturation '+(r.sa>0?'+':'')+Math.round(r.sa*100):'')+(r.prot?'. Skin tones found: the midtone tint was skipped and skin hue moved '+r.shift.toFixed(1)+' degrees'+(r.backoff?' after easing the match off to protect it':''):'')+'. Ctrl+Z undoes it.'}catch(e){mtm.textContent='Could not match: '+e.message}};
{const box=document.createElement('div');box.id='mtp';box.hidden=true;box.innerHTML='<label>Match strength <input type=range id=mts min=0 max=100 value=70 aria-label="Match strength"> <output id=mtv>70%</output></label><label><input type=checkbox id=mtk checked> Protect skin tones</label><div><button id=mtl>Use selected library photo</button> <button id=mtr>Remove match</button></div><p class=muted id=mtm></p>';
 cmm.insertAdjacentElement('afterend',box);window.mtm=box.querySelector('#mtm');
 if(typeof cmmt!='undefined')cmmt.onclick=()=>{box.hidden=!box.hidden;cmmt.classList.toggle('on',!box.hidden)};
 box.querySelector('#mts').oninput=function(){MT.str=+this.value;box.querySelector('#mtv').textContent=this.value+'%'};box.querySelector('#mts').onchange=()=>mtRun();
 box.querySelector('#mtk').onchange=function(){MT.skin=this.checked?1:0;mtRun()};box.querySelector('#mtr').onclick=()=>matchRemove(false);
 box.querySelector('#mtl').onclick=async()=>{try{const id=typeof selId!='undefined'&&selId?selId:null;if(!id)throw new Error('select a photo in the Library first');const q=await baiPixels(id);MT.ref=mtDisp(q.px,q.w,q.h,1);MT.name='library photo';box.hidden=false;cmmt.classList.add('on');mtRun()}catch(e){box.hidden=false;mtm.textContent='Could not use that photo: '+e.message}}}
cmx.onclick=()=>{if(!loaded){cmm.textContent='Open a photo in Develop first.';return}cmfl.value='';cmfl.click()};
cmfl.onchange=async()=>{const f=cmfl.files[0];if(!f)return;mtp.hidden=false;cmmt.classList.add('on');mtm.textContent='Reading the reference...';
 try{const bm=await createImageBitmap(f),k=Math.min(1,640/Math.max(bm.width,bm.height)),w=Math.max(8,Math.round(bm.width*k)),h=Math.max(8,Math.round(bm.height*k)),cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const x=cv.getContext('2d');x.drawImage(bm,0,0,w,h);MT.ref=mtDisp(x.getImageData(0,0,w,h).data,w,h,0);MT.name=f.name;mtRun()}
 catch(e){mtm.textContent='Could not use that picture: '+e.message}};
//ENDCMD

// ===== icon-only toolbar: neutral line icons, the accent colour only on a tool that is switched on =====
{const sv=d=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
 const IB={pt:sv('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M15 4v16"/>'),
  un:sv('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),re:sv('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),
  sv:sv('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14" stroke-dasharray="2 2"/><path d="M7 12h2M15 12h2"/>'),
  clb:sv('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>'),
  zf:sv('<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>'),zfl:sv('<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/><path d="M4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5"/>'),
  e:sv('<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 19h16"/>'),ef:sv('<path d="M12 3v9M8 8l4 4 4-4"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 17h.1M11 17h6"/>')};
 for(const id in IB){const b=document.getElementById(id);if(!b)continue;const name=b.textContent.trim(),tip=b.title;b.innerHTML=IB[id];b.classList.add('ib');b.setAttribute('aria-label',name);b.title=tip?name+' - '+tip:name}
 for(const id of ['zbt','z2','z4','zr']){const b=document.getElementById(id);if(b){b.classList.add('ib','zt');if(id=='zr')b.textContent='1:1'}}}

// ===== live co-editing: every save also sends the small list of operations (docOps) the other editors need; the server relays them in one global order =====
const COL={es:null,id:null,n:1,base:null,sent:[]};
const colPath=o=>o.op=='set'?o.path:o.op=='orderLayers'?'order':'layer:'+o.id;
function colOut(){const cur=snap();const ops=COL.base?docOps(COL.base,cur):[];COL.base=cur;if(!ops.length)return null;COL.sent.push({paths:new Set(ops.map(colPath)),ops,conflict:false});return{ops,by:DOC.by}}
function colBadge(){const b=document.getElementById('colb');if(!b)return;b.hidden=COL.n<2;b.textContent='\u25cf '+COL.n+' editing'}
function docApply(d,ops){for(const o of ops){
  if(o.op=='set'){if(o.path=='pts')d.pts=o.value;else if(o.path=='masks')d.masks=o.value;else if(o.path.startsWith('V/')){const k=o.path.slice(2);if(o.value===undefined||o.value===null)delete d.V[k];else d.V[k]=o.value}}
  else if(o.op=='addLayer'||o.op=='setLayer'){const f=lyFix([o.value])[0],i=d.layers.findIndex(l=>l.id==f.id);if(i<0)d.layers.push(f);else d.layers[i]=f}
  else if(o.op=='addHeal'){const cur=d.V.hb||[];d.V.hb=cur.concat((o.value||[]).filter(n=>!cur.some(c=>JSON.stringify(c)===JSON.stringify(n))))}
  else if(o.op=='removeLayer')d.layers=d.layers.filter(l=>l.id!=o.id);
  else if(o.op=='orderLayers'){const m=new Map(d.layers.map(l=>[l.id,l])),n=o.value.filter(id=>m.has(id)).map(id=>m.get(id));for(const l of d.layers)if(!o.value.includes(l.id))n.push(l);d.layers=n}}
 return d}
// remote operations go into the live edit AND into the "last synced" baseline, so a change you have made but not yet sent is still sent afterwards
function colApply(ops){const d=docApply({V,pts,masks,layers},ops);V=d.V;pts=d.pts;masks=d.masks;layers=d.layers;
 if(COL.base){const b=JSON.parse(COL.base);docApply(b,ops);COL.base=JSON.stringify(b)}
 if(lsel>=layers.length)lsel=layers.length-1;dnDirty=true;sync();draw()}
function colMsg(m){
  if(m.type=='peers'){COL.n=m.n;colBadge();return}
  if(m.type!='ops')return;
  if(m.by!==DOC.by){for(const e of COL.sent)if(m.ops.some(o=>e.paths.has(colPath(o))))e.conflict=true;colApply(m.ops)}
  else{const e=COL.sent.shift();if(e&&e.conflict)colApply(e.ops)}}   // our own change comes back in server order; if someone else touched the same setting meanwhile, re-apply ours so everyone ends the same
function colJoin(id){if(COL.es){COL.es.close();COL.es=null}COL.id=id;COL.n=1;COL.sent=[];COL.base=snap();colBadge();
  if(typeof EventSource=='undefined')return;const es=new EventSource('/collab/'+id+'/stream');es.onmessage=ev=>{try{colMsg(JSON.parse(ev.data))}catch(_){}};COL.es=es}
{const _open=openPhoto;openPhoto=async function(id){const r=await _open.apply(this,arguments);colJoin(id);if(typeof gendisc!='undefined')gendisc.hidden=!(CMCTX.lastGenId&&id==CMCTX.lastGenId);if(typeof cmbefore!='undefined')cmbefore.classList.toggle('on',bf.checked);return r}}
addEventListener('pagehide',()=>{if(COL.es)COL.es.close()});
