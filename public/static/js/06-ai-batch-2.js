/* ShutterGlass client part 06/07: ai-batch-2. Classic script (not a module) on purpose: all parts share one global scope and run in this order. */
async function baiQueue(ids,mode){const made=[],errs=[],verb={restore:'Restoring photo',color:'Colorizing photo',up:'Upscaling photo'}[mode];
 for(let i=0;i<ids.length&&!BAI.stop;i++){const id=ids[i];baiProg(i,ids.length,verb);
  try{let url,body;
   if(mode=='restore'){url='/restore/'+id;body={neutral:bairn.checked,levels:bairl.checked,repair:+bairr.value,denoise:+bairg.value,sharpen:+bairs.value}}
   else if(mode=='color'){url='/colorize/'+id;body={strength:+baics.value}}
   else{
    const reqMethod=(baium.value==='ai'&&(!BAI.onnx||!BAI.models.length))?'standard':baium.value;
    url='/upscale/'+id;body={method:reqMethod,model:baiux.value,scale:baius.value}
   }
   const r=await J(url,'POST',body);let j={};try{j=await r.json()}catch(_){}if(!r.ok)throw new Error(j.error||('server error '+r.status));let nid=j.id;
   if(mode=='up')for(;;){await new Promise(z=>setTimeout(z,700));const q=await(await fetch('/upscale/job/'+j.job)).json();if(q.error)throw new Error(q.error);if(q.done){nid=q.id;break}baiProg(i+(q.progress||0),ids.length,verb)}
   made.push(nid)}catch(e){errs.push(baiName(id)+': '+e.message)}}
 await refresh();if(made.length){selSet=new Set(made);selId=made[0];mark()}
 bait.textContent=(BAI.stop?'Stopped. ':'')+'Made '+made.length+' new photo'+(made.length==1?'':'s')+(made.length?' (they are selected now). The originals are untouched.':'.')+(errs.length?' Problems: '+errs.join('; '):'')}
async function baiRun(){if(BAI.busy)return;BAI.flagged=[];const mode=baimode.value;const cullScopeEl=baiEl('baicullscope');const ids=mode=='cull'&&cullScopeEl&&cullScopeEl.value=='library'?PH.map(x=>x.id):batchIds();if(!ids.length){bait.textContent=mode=='cull'?'Import photos into your library first, or select photos to cull.':'Select photos first (Ctrl-click or Shift-click the thumbnails).';return}
 if(mode=='restore'&&ids.length>1&&!confirm('Make '+ids.length+' restored copies? Large scans can take a minute each.'))return;
 BAI.busy=1;BAI.stop=0;baiSync();
 try{await(mode=='smart'?baiSmartSceneBatchRun(ids):mode=='cull'?baiSmartCullRun(ids):mode=='3phase'?baiThreePhaseRun(ids):(mode=='style'||mode=='mystyle'?baiStyleBatchRun(ids,mode):(mode=='auto'||mode=='match'||mode=='enhance'?baiEditRun(ids,mode):baiQueue(ids,mode))))}catch(e){bait.textContent=e.message}finally{BAI.busy=0;baip.hidden=true;baiSync()}}
async function baiUndo(){const u=BAI.undo;if(!u||BAI.busy)return;BAI.busy=1;baiSync();let n=0;
 try{
  if(u.type=='cull'&&Array.isArray(u.flags)){
   const r=await J('/api/ai/smart-cull/apply','POST',{changes:u.flags});
   if(!r.ok)throw new Error('Failed to restore previous flags');
   n=u.flags.length;
   await refresh();
   BAI.undo=null;BAI.cullRev=[];if(baiEl('baicullrepbtn'))baiEl('baicullrepbtn').hidden=true;
   bait.textContent='Restored previous Pick/Reject flags on '+n+' photo'+(n==1?'':'s')+'.';
   return;
  }
  for(const k in u.prev){const id=+k,e=u.prev[k];n++;if(e.cur!==undefined){if(id==curId&&loaded){load(e.cur);if(e.snaps!==undefined){SN=JSON.parse(JSON.stringify(e.snaps));typeof snui=='function'&&snui()}push()}else await patch(id,{edit:e.cur})}else await patch(id,{edit:e.es})}
  BAI.undo=null;BAI.rev=[];BAI.smartRep=null;if(bai3revbtn)bai3revbtn.hidden=true;if(baiEl('baismartrepbtn'))baiEl('baismartrepbtn').hidden=true;bait.textContent='Put back the settings of '+n+' photo'+(n==1?'':'s')+'.'}
 catch(e){bait.textContent='Undo failed: '+e.message}finally{BAI.busy=0;baiSync()}}
function baiFeatureForMode(m){
 return m==='smart'?'batch_smart':m==='style'?'batch_style':m==='mystyle'?'batch_mystyle':m==='3phase'?'batch_3phase':m==='cull'?'smart_cull':m==='match'?'batch_match':m==='restore'?'restore':m==='color'?'colorize':m==='up'?'upscale':m==='enhance'?'batch_enhance':'batch_auto';
}
function baiNote(){const m=baimode.value,feat=baiFeatureForMode(m);
 const ev=(window.sgAiEngine&&typeof window.sgAiEngine.evaluate==='function')?window.sgAiEngine.evaluate(feat):null;
 const prefix=ev?`[${ev.badgeText}] `:'';
 let t='';
 if(m=='smart')t=prefix+'Detects every photo’s scene individually and applies tailored tone, Subject/Background/Sky AI masks, optical bokeh (on Portraits/Wildlife/Product), adaptive denoise, sharpening, B&W/vintage restoration, and smart AI upscaling (auto-picks 2x–4x on low-res, vintage or cropped photos). Originals remain untouched for upscaled/colorized copies.';
 else if(m=='auto')t=prefix+'Auto edit measures each photo with fast parallel pixel statistics and sets its sliders safely. Photos you already edited keep those sliders if the box is ticked, and photos from the same shoot share one white balance.';
 else if(m=='enhance')t=prefix+'AI Enhance runs Auto edit plus dehaze, clarity and texture using Photorium’s built-in engine, backing off on noisy or night scenes.';
 else if(m=='style')t=prefix+'Analyzes each photo individually (subject, person vs. landscape/wildlife, lighting & color), masks the subject/background, applies subtle lens depth separation on portraits when enabled, and grades cleanly with cached parallel workers.';
 else if(m=='mystyle')t=prefix+'Inspects each selected photo automatically (Portrait, Landscape, Night, Architecture, General) and applies your learned personal edits for that scene category, calibrated per photo with full Undo.';
 else if(m=='3phase')t=prefix+'3-Phase AI Batch: Phase 1 applies Enhance (or Match Reference); Phase 2 scores clipping, cast, skin & sharpness; Phase 3 refines iteratively with snapshots.';
 else if(m=='cull')t=(ev&&ev.note)||'AI Smart Cull inspects focus blur, closed eyes, and framing across selected photos or the whole library, flagging Rejected (X) and Picked (P) with full Undo.';
 else if(m=='match')t=prefix+'Matches overall brightness, white balance and contrast to your chosen reference photo.';
 else if(m=='restore')t=BAI.cv?'[Local AI · OpenCV] Makes a restored copy of each selected photo from its original scan. Originals remain untouched.':'[Setup Needed] Restoring requires Local OpenCV on the server. Run: pip install opencv-python-headless, then restart.';
 else if(m=='color')t=!BAI.cv?'[Setup Needed] Colorizing requires Local OpenCV on the server. Run: pip install opencv-python-headless, then restart.':BAI.colorizer?'[Local AI · Model Ready] Colors black-and-white photos using local weights and saves new copies.':'[Model Download Needed] AI colorizer weights are not downloaded yet. Put these files in '+BAI.dir+': '+BAI.missing.join(', ')+'.';
 else t=!BAI.cv?'[Setup Needed] Upscaling requires Local OpenCV on the server. Run: pip install opencv-python-headless, then restart.':'[Local AI · ONNX Model / Built-in Bicubic] Makes a larger copy of each selected photo; choose Standard Bicubic for built-in resize or AI Detailer when an ONNX model is installed.';
 if(!BAI.busy)bait.textContent=t}
function baiRefreshStyleControls(){
 const studio=window.sgAiStyleStudio;
 if(!studio)return;
 const sel=baiEl('baistyleid');
 if(sel&&(!sel.options.length||sel.dataset.syncing==='1')){
  sel.dataset.syncing='';
  studio.populateStyleSelect(sel);
 }
 const stat=baiEl('baimystylestat');
 if(stat){
  const sum=studio.summarizeSceneStyles();
  stat.textContent=sum.total>0?`Learned ${sum.total} edit(s): ${sum.byScene.join(' · ')}.`:'No personal edits learned yet. Edit a photo or click Manage Learned Scenes -> Learn From Current Photo.';
 }
}
function baiSync(){const m=baimode.value,cullLib=m=='cull'&&baiEl('baicullscope')&&baiEl('baicullscope').value=='library',n=cullLib?PH.length:batchIds().length;
 for(const k of ['smart','auto','enhance','style','mystyle','3phase','cull','match','restore','color','up'])if(baiEl('baio-'+k))baiEl('baio-'+k).hidden=!(k==m||(m=='enhance'&&k=='auto'));
 if(m=='style'||m=='mystyle')baiRefreshStyleControls();
 const ai=baium.value=='ai';if(baiux&&baiux.parentElement)baiux.parentElement.style.display=ai?'':'none';
 const cullSel=baiEl('baiculleng');
 if(cullSel&&window.sgAiEngine){
  const cullPref=window.sgAiEngine.getFeatureEngine('smart_cull');
  if(cullSel.value!==cullPref&&[...cullSel.options].some(o=>o.value===cullPref))cullSel.value=cullPref;
 }
 const smartSel=baiEl('baismarteng');
 if(smartSel&&window.sgAiEngine){
  const smartPref=window.sgAiEngine.getFeatureEngine('batch_smart');
  if(smartSel.value!==smartPref&&[...smartSel.options].some(o=>o.value===smartPref))smartSel.value=smartPref;
 }
 if(baimode)baimode.dataset.selectedMode=baimode.value;
 if(baium)baium.dataset.selectedMethod=baium.value;
 if(baiEl('baistylestyle'))baiEl('baistylestyle').dataset.selectedStyle=baiEl('baistylestyle').value;
 if(baiEl('bai3base'))baiEl('bai3base').dataset.selectedBase=baiEl('bai3base').value;
 if(cullSel)cullSel.dataset.selectedEngine=cullSel.value;
 if(smartSel)smartSel.dataset.selectedEngine=smartSel.value;
 const baiBadge=baiEl('bai-eng-badge');
 if(baiBadge){
  if(window.sgAiEngine){
   const ev=window.sgAiEngine.evaluate(baiFeatureForMode(m));
   baiBadge.textContent=ev.badgeText;baiBadge.dataset.eng=ev.badgeEng;
  }else if(m=='restore'){baiBadge.textContent='Local AI · OpenCV';baiBadge.dataset.eng='local'}
  else if(m=='color'){baiBadge.textContent=BAI.colorizer?'Local AI · Model Ready':'Local AI · Model Download';baiBadge.dataset.eng='local'}
  else if(m=='up'&&ai){baiBadge.textContent=BAI.models.length?'Local AI · ONNX Ready':'Built-in Fallback · Ready';baiBadge.dataset.eng=BAI.models.length?'local':'builtin'}
  else{baiBadge.textContent='Built-in (Offline · Ready)';baiBadge.dataset.eng='builtin'}
 }
 if(window.sgAiEngine&&typeof window.sgAiEngine.syncAll==='function')window.sgAiEngine.syncAll();
 const noStyle=m=='style'&&(!baiEl('baistyleid')||!baiEl('baistyleid').value);
 const noMyStyle=m=='mystyle'&&(!window.sgAiStyleStudio||window.sgAiStyleStudio.summarizeSceneStyles().total<1);
 baigo.disabled=!!BAI.busy||!n||(m=='match'&&!BAI.ref)||noStyle||noMyStyle;
 baigo.textContent=m=='cull'?(n?(cullLib?'Smart Cull '+n+' library photo'+(n>1?'s':''):'Smart Cull '+n+' selected photo'+(n>1?'s':'')):'Run Smart Cull'):(n?'Run on '+n+' selected photo'+(n>1?'s':''):'Run on selected photos');
 const dnBtn=baiEl('baidn');if(dnBtn)dnBtn.disabled=!!BAI.busy||!batchIds().length;
 baichk.hidden=!(BAI.flagged&&BAI.flagged.length)||!!BAI.busy;baistop.hidden=!BAI.busy;baiun.disabled=!!BAI.busy||!BAI.undo;baimode.disabled=!!BAI.busy;baiEl('bair').textContent=BAI.ref?'Reference: '+BAI.refName:'No reference photo chosen yet.';
 if(bai3revbtn)bai3revbtn.hidden=!(BAI.rev&&BAI.rev.length)||!!BAI.busy;
 if(baiEl('baismartupopts')&&baiEl('baismartup'))baiEl('baismartupopts').style.display=baiEl('baismartup').checked?'flex':'none';
 const smartRepBtn=baiEl('baismartrepbtn');if(smartRepBtn)smartRepBtn.hidden=!(BAI.smartRep&&BAI.smartRep.items&&BAI.smartRep.items.length)||!!BAI.busy;
 const cullRepBtn=baiEl('baicullrepbtn');if(cullRepBtn)cullRepBtn.hidden=!(BAI.cullRev&&BAI.cullRev.length)||!!BAI.busy}
async function baiStatus(){try{const a=await(await fetch('/restore/status')).json(),u=await(await fetch('/upscale/status')).json();
 Object.assign(BAI,{cv:!!a.opencv,colorizer:!!a.colorizer,missing:a.missing||[],dir:a.models||BAI.dir,onnx:!!u.onnxruntime,models:u.models||[]});
 baiux.innerHTML=BAI.models.length?BAI.models.map(x=>'<option>'+String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</option>').join(''):'<option value="builtin-4x">Built-in Detail Fallback (Offline)</option>';
 const o=baium.querySelector('option[value=ai]');
 if(o){
  o.disabled=false;
  o.textContent=(BAI.onnx&&BAI.models.length)?'AI Detailer (Magnific-style · ONNX Ready)':'AI Detailer (Magnific-style · Built-in Fallback)';
 }}catch(_){}
 baiSync();baiNote();if(typeof window.aiRenderModelBoxes==='function')window.aiRenderModelBoxes();
 try{window.dispatchEvent(new CustomEvent('sg:models-updated'))}catch(_){}}
baichk.onclick=()=>{selSet=new Set(BAI.flagged);selId=BAI.flagged[0];mark();baiSync()};
if(baiEl('baidn'))baiEl('baidn').onclick=async()=>{const ids=batchIds();if(!ids.length){bait.textContent='Select photos first (Ctrl-click or Shift-click the thumbnails).';return}
 if(BAI.busy)return;BAI.busy=1;BAI.stop=0;BAI.flagged=[];baiSync();
 try{await baiAutoDenoiseRun(ids)}catch(e){bait.textContent=e.message}finally{BAI.busy=0;baip.hidden=true;baiSync()}};
if(typeof bait!=='undefined'&&bait)bait.setAttribute('role','status');
baimode.onchange=()=>{baimode.dataset.selectedMode=baimode.value;baiSync();baiNote();const lbl=baimode.options[baimode.selectedIndex]?.textContent||baimode.value;if(typeof bait!=='undefined'&&bait&&!BAI.busy)bait.textContent='AI Batch mode: '+lbl+'.';if(typeof st!=='undefined'&&st)st.textContent='AI Batch mode: '+lbl+'.';};
baium.onchange=()=>{baium.dataset.selectedMethod=baium.value;baiSync();baiNote();const lbl=baium.options[baium.selectedIndex]?.textContent||baium.value;if(typeof bait!=='undefined'&&bait)bait.textContent='Upscale batch method: '+lbl+'.';if(typeof st!=='undefined'&&st)st.textContent='Batch upscale method: '+lbl+'.';};
if(typeof baiux!=='undefined'&&baiux){baiux.dataset.selectedModel=baiux.value||'';baiux.onchange=()=>{baiux.dataset.selectedModel=baiux.value||'';if(baiux.value&&typeof baium!=='undefined'&&baium.value!=='ai'){baium.value='ai';baium.dataset.selectedMethod='ai'}baiSync();baiNote();const lbl=baiux.options[baiux.selectedIndex]?.textContent||baiux.value;if(typeof bait!=='undefined'&&bait)bait.textContent='Upscale AI engine: '+lbl+'.';if(typeof st!=='undefined'&&st)st.textContent='Upscale AI engine: '+lbl+'.';};}
baigo.onclick=baiRun;baistop.onclick=()=>{BAI.stop=1;bait.textContent='Stopping after the current photo...'};baiun.onclick=baiUndo;
if(baiEl('baismartstr'))baiEl('baismartstr').oninput=e=>{const o=baiEl('baismartstro');if(o)o.textContent=e.target.value+'%'};
if(baiEl('baismartup'))baiEl('baismartup').onchange=()=>baiSync();
if(baiEl('baismarteng'))baiEl('baismarteng').onchange=e=>{e.target.dataset.selectedEngine=e.target.value;if(window.sgAiEngine)window.sgAiEngine.setFeatureEngine('batch_smart',e.target.value);baiSync();baiNote()};
function baiOpenSmartReport(){
 const rep=BAI.smartRep,dlg=baiEl('baiSmartRep');
 if(!rep||!rep.items||!rep.items.length||!dlg)return;
 const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const sum=baiEl('baiSmartSum');
 const extra=[];if(rep.colorizedCount)extra.push(`${rep.colorizedCount} colorized`);if(rep.upscaledCount)extra.push(`${rep.upscaledCount} upscaled`);
 if(sum)sum.textContent=`${rep.items.length} photo${rep.items.length===1?'':'s'} edited${extra.length?' · '+extra.join(' · '):''}`;
 const chips=baiEl('baiSmartChips');
 if(chips)chips.innerHTML=Object.entries(rep.scenes||{}).map(([k,n])=>`<span style="font-size:11px;padding:3px 9px;border-radius:6px;background:rgba(56,189,248,.14);border:1px solid rgba(56,189,248,.32);color:#bae6fd">${esc(n+' '+k)}</span>`).join('');
 const list=baiEl('baiSmartList');
 if(list)list.innerHTML=rep.items.map(it=>`<div style="display:flex;flex-direction:column;gap:3px;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03)"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b>${esc(it.name)}</b><span style="font-size:11px;padding:1px 7px;border-radius:5px;background:rgba(16,185,129,.16);color:#6ee7b7">${esc(it.scene)}</span><span class=muted style="font-size:11px">${esc(it.source)}</span></div><div class=muted style="font-size:11.5px">${esc((it.actions||[]).join(' · '))}${it.reason?' — '+esc(it.reason):''}</div></div>`).join('');
 if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
}
if(baiEl('baismartrepbtn'))baiEl('baismartrepbtn').onclick=baiOpenSmartReport;
if(baiEl('baiSmartRepClose'))baiEl('baiSmartRepClose').onclick=()=>{const d=baiEl('baiSmartRep');if(d&&typeof d.close==='function')d.close();};
if(baiEl('baiSmartUndoBtn'))baiEl('baiSmartUndoBtn').onclick=async()=>{const d=baiEl('baiSmartRep');if(d&&typeof d.close==='function')d.close();await baiUndo()};
if(baiEl('baistylestr'))baiEl('baistylestr').oninput=e=>{const o=baiEl('baistylestro');if(o)o.textContent=e.target.value+'%'};
if(baiEl('baimystylestr'))baiEl('baimystylestr').oninput=e=>{const o=baiEl('baimystylestro');if(o)o.textContent=e.target.value+'%'};
if(baiEl('baistyleid'))baiEl('baistyleid').onchange=()=>{baiSync();const sel=baiEl('baistyleid');if(typeof st!=='undefined'&&st&&sel)st.textContent='AI Batch style: '+(sel.options[sel.selectedIndex]?.textContent||sel.value)+'.';};
if(baiEl('baistylestyle'))baiEl('baistylestyle').onchange=e=>{e.target.dataset.selectedStyle=e.target.value;baiSync();const lbl=e.target.options[e.target.selectedIndex]?.textContent||e.target.value;if(typeof bait!=='undefined'&&bait)bait.textContent='Style genre set: '+lbl+'.';if(typeof st!=='undefined'&&st)st.textContent='Style genre set: '+lbl+'.';};
if(baiEl('bai3base'))baiEl('bai3base').onchange=e=>{e.target.dataset.selectedBase=e.target.value;baiSync();const lbl=e.target.options[e.target.selectedIndex]?.textContent||e.target.value;if(typeof bait!=='undefined'&&bait)bait.textContent='3-Phase Phase 1 base: '+lbl+'.';if(typeof st!=='undefined'&&st)st.textContent='3-Phase Phase 1 base: '+lbl+'.';};
if(baiEl('baistyleadd'))baiEl('baistyleadd').onclick=()=>{if(!window.sgAiStyleStudio)return;window.sgAiStyleStudio.open('add',{onSaved:s=>{const sel=baiEl('baistyleid');if(sel){window.sgAiStyleStudio.populateStyleSelect(sel,s.id);sel.value=s.id}baiSync()}})};
if(baiEl('baistylebrowse'))baiEl('baistylebrowse').onclick=()=>{window.sgAiStyleStudio&&window.sgAiStyleStudio.open('roster')};
if(baiEl('baimystylestudio'))baiEl('baimystylestudio').onclick=()=>{window.sgAiStyleStudio&&window.sgAiStyleStudio.open('mystyle')};
addEventListener('sg:styles-updated',()=>{const sel=baiEl('baistyleid');if(sel&&window.sgAiStyleStudio){window.sgAiStyleStudio.populateStyleSelect(sel)}baiRefreshStyleControls();baiSync()});
if(baiEl('baicullscope'))baiEl('baicullscope').onchange=()=>{baiSync();const sel=baiEl('baicullscope');if(typeof st!=='undefined'&&st&&sel)st.textContent='Smart Cull scope: '+(sel.options[sel.selectedIndex]?.textContent||sel.value)+'.';};
if(baiEl('baiculleng'))baiEl('baiculleng').onchange=e=>{e.target.dataset.selectedEngine=e.target.value;if(window.sgAiEngine)window.sgAiEngine.setFeatureEngine('smart_cull',e.target.value);baiSync();baiNote();const lbl=e.target.options[e.target.selectedIndex]?.textContent||e.target.value;if(typeof bait!=='undefined'&&bait)bait.textContent='Smart Cull engine: '+lbl+'.';if(typeof st!=='undefined'&&st)st.textContent='Smart Cull engine: '+lbl+'.';};
bairb.onclick=async()=>{const id=selId;if(!id)return void(bait.textContent='Select the reference photo in the grid first.');if(BAI.busy)return;BAI.busy=1;baiSync();bait.textContent='Reading the reference photo...';
 try{const s=baiStats(await baiPixels(id));if(!s)throw new Error('could not analyze it');BAI.ref=s;BAI.refId=id;BAI.refName=baiName(id);baiNote()}catch(e){bait.textContent='Could not use that photo: '+e.message}finally{BAI.busy=0;baiSync()}};
{const _mk=mark;mark=function(){_mk.apply(this,arguments);baiSync()}}
baiStatus();
function baiMountEngineBars(){
 if(!window.sgAiEngine)return;
 window.sgAiEngine.mount('bai-eng-bar',()=>baiFeatureForMode(baimode.value),{
  compact:true,
  externalBadgeEl:'bai-eng-badge',
  onChange:()=>{
   if(baimode.value==='smart'&&baiEl('baismarteng'))baiEl('baismarteng').value=window.sgAiEngine.getFeatureEngine('batch_smart');
   if(baimode.value==='cull'&&baiEl('baiculleng'))baiEl('baiculleng').value=window.sgAiEngine.getFeatureEngine('smart_cull');
   if(baimode.value==='up'&&typeof baium!=='undefined'){
    const uev=window.sgAiEngine.evaluate('upscale');
    if(uev.resolved==='builtin')baium.value='standard';
   }
   baiNote();
  }
 });
 window.sgAiEngine.mount('dup-eng-bar','duplicate_finder',{compact:true,externalBadgeEl:'dup-eng-badge'});
 window.sgAiEngine.mount('rz-eng-bar','restore',{compact:true,externalBadgeEl:'rz-eng-badge'});
 window.sgAiEngine.mount('up-eng-bar','upscale',{
  compact:true,
  externalBadgeEl:'up-eng-badge',
  onChange:eng=>{
   const upmEl=document.getElementById('upm');
   if(upmEl){
    if(eng==='builtin')upmEl.value='standard';
    else if(eng==='local'&&!upmEl.querySelector('option[value=ai]').disabled)upmEl.value='ai';
    if(typeof upSync==='function')upSync();
   }
  }
 });
 window.sgAiEngine.mount('masks-eng-bar','masks',{compact:true,externalBadgeEl:'masks-eng-badge'});
 window.sgAiEngine.mount('quick-ai-eng-bar','quick_ai',{compact:true,externalBadgeEl:'quick-ai-eng-badge'});
}
setTimeout(()=>{baiRefreshStyleControls();baiMountEngineBars();baiSync();baiNote()},0);
setTimeout(()=>{baiRefreshStyleControls();baiSync()},200);

// ---- Goal 1: 3-Phase AI Batch Engine (Phase 1 Edit, Phase 2 Examine & Rate, Phase 3 Refine + Review Grid)
BAI.rev=[];
function baiSimGrid(p,v,gw,gh){
 const sw=Math.min(gw||72,p.w),sh=Math.min(gh||72,p.h),out=new Float32Array(sw*sh*3);
 const k=Math.pow(2,v.ex||0),gr=1+.3*(v.te||0),gg=1-.3*(v.ti||0),gb=1-.3*(v.te||0);
 const lo=-(v.bl||0)*.15,up=1-(v.wh||0)*.2,cf=1+(v.co||0)*.5,sa=1+(v.sa||0),vi=v.vi||0,shd=v.sh||0,hi=v.hi||0,dh=v.dh||0;
 const cl01=x=>x<0?0:x>1?1:x;
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const sx=Math.min(p.w-1,Math.floor(x*p.w/sw)),sy=Math.min(p.h-1,Math.floor(y*p.h/sh)),si=(sy*p.w+sx)*4,oi=(y*sw+x)*3;
  let r=enc1(Math.max(0,p.px[si]*k*gr)),g=enc1(Math.max(0,p.px[si+1]*k*gg)),b=enc1(Math.max(0,p.px[si+2]*k*gb));
  const l=.2126*r+.7152*g+.0722*b,lc=cl01(l),a=shd*.35*Math.pow(1-lc,3)+hi*.35*l*l*l;
  r+=a;g+=a;b+=a;r=(r-lo)/(up-lo);g=(g-lo)/(up-lo);b=(b-lo)/(up-lo);r=.5+(r-.5)*cf;g=.5+(g-.5)*cf;b=.5+(b-.5)*cf;
  const gl=.2126*r+.7152*g+.0722*b,m0=Math.max(r,g,b)-Math.min(r,g,b),f=sa*(1+vi*(1-m0));
  r=gl+(r-gl)*f;g=gl+(g-gl)*f;b=gl+(b-gl)*f;
  if(dh>0){const hz=Math.min(r,g,b)*dh*.85;r=(r-hz)/(1-hz);g=(g-hz)/(1-hz);b=(b-hz)/(1-hz)}
  else if(dh<0){const t=-dh*.4;r+=(.78-r)*t;g+=(.78-g)*t;b+=(.78-b)*t}
  out[oi]=cl01(r);out[oi+1]=cl01(g);out[oi+2]=cl01(b);
 }
 return{rgb:out,sw,sh};
}
function baiThumbFromGrid(g){
 const cv=document.createElement('canvas');cv.width=g.sw;cv.height=g.sh;const ctx=cv.getContext('2d'),id=ctx.createImageData(g.sw,g.sh);
 for(let i=0,j=0;i<g.sw*g.sh;i++){id.data[j++]=Math.round(g.rgb[i*3]*255);id.data[j++]=Math.round(g.rgb[i*3+1]*255);id.data[j++]=Math.round(g.rgb[i*3+2]*255);id.data[j++]=255}
 ctx.putImageData(id,0,0);return cv.toDataURL('image/jpeg',.82);
}
function baiMeasureAndScore(p,v,protectSkin,baseNoise){
 const g=baiSimGrid(p,v,72,72),n=g.sw*g.sh,Ls=new Float32Array(n),bins=new Uint8Array(256);
 let hiClip=0,loClip=0,nCnt=0,nr=0,ng=0,nb=0,skCnt=0,skGood=0,skLum=0,gradSum=0,lapSum=0;
 const lumaAt=(x,y)=>{const k=(y*g.sw+x)*3;return .2126*g.rgb[k]+.7152*g.rgb[k+1]+.0722*g.rgb[k+2]};
 for(let i=0;i<n;i++){
  const r=g.rgb[i*3],gr=g.rgb[i*3+1],b=g.rgb[i*3+2],mx=Math.max(r,gr,b),mn=Math.min(r,gr,b),y=.2126*r+0.7152*gr+0.0722*b;
  Ls[i]=y;bins[Math.min(255,Math.round(y*255))]=1;
  if(mx>=.99)hiClip++;if(mn<=.01)loClip++;
  if(mx-mn<.14&&y>.15&&y<.85){nCnt++;nr+=r;ng+=gr;nb+=b}
  const er=r*255,eg=gr*255,eb=b*255,cb=128-.168736*er-.331264*eg+.5*eb,cr=128+.5*er-.418688*eg-.081312*eb;
  if(cb>=77&&cb<=127&&cr>=133&&cr<=173&&er>eg&&eg>=eb*.85&&er>55){
   const h=hueOf(r,gr,b);skCnt++;skLum+=y;if(h>=5&&h<=42)skGood++;
  }
 }
 for(let y=1;y<g.sh-1;y++)for(let x=1;x<g.sw-1;x++){
  const c0=lumaAt(x,y),gx=Math.abs(lumaAt(x+1,y)-lumaAt(x-1,y)),gy=Math.abs(lumaAt(x,y+1)-lumaAt(x,y-1));
  gradSum+=(gx+gy)*.5;lapSum+=Math.abs(4*c0-lumaAt(x-1,y)-lumaAt(x+1,y)-lumaAt(x,y-1)-lumaAt(x,y+1));
 }
 const sorted=Float32Array.from(Ls).sort(),q=f=>sorted[Math.min(n-1,Math.floor(n*f))];
 const spread=q(.9)-q(.1),med=q(.5),hiFrac=hiClip/n,loFrac=loClip/n;
 const wbCast=nCnt>25?(Math.abs(nr/nCnt-ng/nCnt)+Math.abs(nb/nCnt-ng/nCnt)):0;
 const skinFrac=skCnt/n,skinBadFrac=skCnt>12?1-skGood/skCnt:0,skinAvgLum=skCnt?skLum/skCnt:.5;
 const nzRaw=baseNoise?baseNoise.y:0.015,noiseEff=Math.max(0,nzRaw*(1-(v.dl||0)*.65)*(1+Math.max(0,v.ex||0)*.25));
 const sharpScore=Math.min(1,(gradSum/Math.max(1,(g.sw-2)*(g.sh-2)))*(1+(v.sp||0)*.6+(v.cy||0)*.3+(v.tx||0)*.25)*9);
 let usedBins=0;for(let i=0;i<256;i++)usedBins+=bins[i];
 const bandingRisk=Math.max(0,1-usedBins/Math.max(40,(spread*255*.75)));
 const pen={
  'Highlight clipping':Math.min(28,Math.max(0,(hiFrac-.012)*360)),
  'Shadow crushing':Math.min(24,Math.max(0,(loFrac-.025)*260)),
  'White balance cast':Math.min(22,Math.max(0,(wbCast-.03)*220)),
  'Skin-tone safety':protectSkin&&skCnt>12?Math.min(20,skinBadFrac*28+(skinAvgLum<.35?10:skinAvgLum>.85?8:0)):0,
  'Exposure balance':Math.min(20,Math.abs(med-.47)>0.16?(Math.abs(med-.47)-.16)*55:0),
  'Contrast spread':Math.min(20,spread<.38?(.38-spread)*55:spread>.85?(spread-.85)*35:0),
  'Noise level':Math.min(18,Math.max(0,(noiseEff-.025)*320)),
  'Sharpness':Math.min(14,sharpScore<.38?(.38-sharpScore)*34:0),
  'Banding risk':Math.min(10,bandingRisk*14)
 };
 let totPen=0,weakestAspect='Overall balance',maxPen=0;
 const problems=[],deltas={};
 for(const k in pen){totPen+=pen[k];if(pen[k]>maxPen){maxPen=pen[k];weakestAspect=k}}
 if(hiFrac>.015){problems.push('Highlights clipped ('+(hiFrac*100).toFixed(1)+'%)');deltas.hi=-.18;deltas.wh=-.1;if(med>.55)deltas.ex=-.14}
 if(loFrac>.035){problems.push('Shadows crushed ('+(loFrac*100).toFixed(1)+'%)');deltas.sh=.18;deltas.bl=.12}
 if(wbCast>.035){problems.push('WB color cast on near-neutrals ('+(wbCast*100).toFixed(1)+'%)');const mr=nr/Math.max(1,nCnt),mg=ng/Math.max(1,nCnt),mb=nb/Math.max(1,nCnt);deltas.te=Math.max(-.18,Math.min(.18,(mb-mr)*.65));deltas.ti=Math.max(-.12,Math.min(.12,(mg-(mr+mb)*.5)*.5))}
 if(protectSkin&&skCnt>12&&(skinBadFrac>.2||skinAvgLum<.36)){problems.push('Skin tone luminance/hue range needs care');if(skinAvgLum<.38)deltas.sh=(deltas.sh||0)+.1;if(skinBadFrac>.2)deltas.te=Math.max(-.08,Math.min(.08,(deltas.te||0)*.4))}
 if(med<.32){problems.push('Overall exposure too dark (median '+(med*100).toFixed(0)+'%)');deltas.ex=(deltas.ex||0)+.22}
 else if(med>.70){problems.push('Overall exposure too bright (median '+(med*100).toFixed(0)+'%)');deltas.ex=(deltas.ex||0)-.22}
 if(spread<.38){problems.push('Low contrast spread ('+(spread*100).toFixed(0)+'%)');deltas.co=.14;deltas.cy=.1;deltas.dh=.08}
 if(noiseEff>.028){problems.push('Sensor noise visible ('+(noiseEff*100).toFixed(1)+'%)');deltas.dl=.18;deltas.dc=.2}
 if(sharpScore<.38){problems.push('Soft edge sharpness');deltas.sp=.14}
 if(bandingRisk>.35){problems.push('Potential tonal banding ('+usedBins+' bins)');if((deltas.co||0)>0)deltas.co*=.5}
 if(!problems.length)problems.push('Balanced exposure, color, and tonal spread');
 const score=Math.max(5,Math.min(100,Math.round(100-totPen)));
 return{score,weakestAspect,problems,deltas,metrics:{hiFrac,loFrac,wbCast,spread,noiseEff,sharpScore,bandingRisk},thumb:baiThumbFromGrid(g)};
}
async function baiThreePhaseRun(ids){
 const maxRounds=+bai3rounds.value||3,protectSkin=bai3skin.checked,overGuard=bai3guard.checked,wantVis=bai3vis.checked,baseMode=bai3base.value;
 const autoDenoise3p=!baiEl('bai3nz')||baiEl('bai3nz').checked;
 const prev={},results=[],flagged3p=[],todo=ids.filter(i=>!(BAI.ref&&baseMode=='enhance'&&i==BAI.refId));
 if(!todo.length){bait.textContent='Select at least one target photo.';return}
 for(let i=0;i<todo.length&&!BAI.stop;i++){
  const id=todo[i],name=baiName(id),pMeta=PH.find(x=>x.id==id)||{},iso=+pMeta.iso||0;
  baiProg(i,todo.length,'3-Phase Batch: editing');
  try{
   const curEditObj=baiEdit(id),hadSnaps=Array.isArray(curEditObj.snaps)?JSON.parse(JSON.stringify(curEditObj.snaps)):[];
   if(id==curId&&loaded)prev[id]={cur:snap(),snaps:JSON.parse(JSON.stringify(SN))};
   else prev[id]={es:curEditObj&&Object.keys(curEditObj).length?JSON.stringify(curEditObj):null};
   const p=await baiPixels(id),nz=baiWith(p,estNoise),gObj=baiWith(p,analyze).g;
   const initialV={...D,...(curEditObj.V||{})};
   const initEval=baiMeasureAndScore(p,initialV,protectSkin,nz);
   // Phase 1: Edit (Enhance, Auto, or Match Reference if chosen)
   let baseVals={};
   if(BAI.ref&&baseMode=='enhance')baseVals=baiMatchVals(baiStats(p),BAI.ref,{ex:1,wb:1,co:1});
   else{
    const ar=baiWith(p,baseMode=='enhance'?()=>enhanceAI(1):autoAI);
    if(ar&&ar.o)baseVals=ar.o;
   }
   let r1V={...D,...baseVals};
   if(autoDenoise3p&&nz){
    const cl01=x=>Math.max(0,Math.min(1,Math.round(x*100)/100));
    const isoBoost=iso>=6400?.14:iso>=3200?.10:iso>=1600?.06:iso>=800?.03:0;
    r1V.dl=Math.max(r1V.dl||0,cl01((2.35*nz.y-.012)/.12+isoBoost));
    r1V.dc=Math.max(r1V.dc||0,cl01((3.4*nz.c-.008)/.13+isoBoost*.85));
   }else if(!autoDenoise3p){
    r1V.dl=initialV.dl||0;
    r1V.dc=initialV.dc||0;
   }
   if(overGuard&&gObj){const gd=guardEdit(gObj,{...ZERO,...r1V});Object.assign(r1V,gd.o)}
   // Phase 2: Examine & rate
   const r1Eval=baiMeasureAndScore(p,r1V,protectSkin,nz);
   const rounds=[{round:0,label:'Original',V:{...initialV},eval:initEval},{round:1,label:'Phase 1 (Base Edit)',V:{...r1V},eval:r1Eval}];
   let bestIdx=r1Eval.score>=initEval.score?1:0,curV={...rounds[bestIdx].V},curEval=rounds[bestIdx].eval;
   // Phase 3: Refine iteratively, keep only if score strictly improves
   for(let rd=2;rd<=maxRounds+1&&!BAI.stop;rd++){
    baiProg(i+(rd-1)/(maxRounds+2),todo.length,'3-Phase Batch: refining round '+rd+' for');
    const ds=curEval.deltas;if(!ds||!Object.keys(ds).length)break;
    const candV={...curV};
    for(const k in ds){
     if(!autoDenoise3p&&(k=='dl'||k=='dc'))continue;
     const stepScale=overGuard?.75:1,lo=k=='ex'?-3:k=='dl'||k=='dc'||k=='sp'?0:-1,hi=k=='ex'?3:1;
     candV[k]=Math.round(Math.max(lo,Math.min(hi,(candV[k]||0)+ds[k]*stepScale))*100)/100;
    }
    if(overGuard&&gObj){const gd=guardEdit(gObj,{...ZERO,...candV});Object.assign(candV,gd.o)}
    const candEval=baiMeasureAndScore(p,candV,protectSkin,nz);
    if(candEval.score>curEval.score){
     rounds.push({round:rd,label:'Round '+rd+' (Score '+candEval.score+')',V:candV,eval:candEval});
     bestIdx=rounds.length-1;curV=candV;curEval=candEval;
    }else break;
   }
   let aiOpinion='';
   if(wantVis){
    try{
     const visEv=window.sgAiEngine?window.sgAiEngine.evaluate('batch_3phase'):{resolved:'builtin'};
     const visBe=visEv.resolved==='gemini'||visEv.resolved==='openai'||visEv.resolved==='local'?visEv.resolved:(isCloud()?cfgResolvedChatBackend():'local');
     const visKey=(visBe==='gemini'||visBe==='openai')?(AICFG.keys[visBe]||''):'';
     const visModel=(visBe==='gemini'||visBe==='openai')?(AICFG.models[visBe]||''):'';
     const cr=await J('/api/chat/critique','POST',{provider:visBe,apiKey:visKey,cloudModel:visModel,backend:visBe==='gemini'||visBe==='openai'?'cloud':'local',cloudOptIn:AICFG.cloudOptIn,localEndpoint:AICFG.localEndpoint,localModel:AICFG.localModel,previewDataUrl:curEval.thumb,score:curEval.score,weakestAspect:curEval.weakestAspect});
     if(cr.ok){const cj=await cr.json();aiOpinion=cj.opinion||''}
    }catch(_){}
   }
   const newSnaps=hadSnaps.filter(s=>!/^3P · /.test(s.n));
   for(let ri=1;ri<rounds.length;ri++){
    newSnaps.push({n:'3P · '+rounds[ri].label+' ('+rounds[ri].eval.score+'/100)',d:{V:{...D,...rounds[ri].V},pts:curEditObj.pts||[[0,0],[1,1]],masks:curEditObj.masks||[],layers:curEditObj.layers||[]}});
   }
   const finalEditObj={V:{...D,...curV},pts:curEditObj.pts||[[0,0],[1,1]],masks:curEditObj.masks||[],layers:curEditObj.layers||[],snaps:newSnaps};
   if(id==curId&&loaded){load(JSON.stringify(finalEditObj));SN=newSnaps;typeof snui=='function'&&snui();push()}
   else await patch(id,{edit:JSON.stringify(finalEditObj)});
   if(curEval.score<68||(nz&&nz.y>.035)||pMeta.soft)flagged3p.push(id);
   for(const rd of rounds)rd.hiThumb=baiThumbFromGrid(baiSimGrid(p,rd.V,192,128));
   results.push({id,name,rounds,chosenIdx:bestIdx,accepted:true,aiOpinion,beforeThumb:rounds[0].hiThumb,afterThumb:rounds[bestIdx].hiThumb});
  }catch(e){results.push({id,name,error:e.message})}
 }
 BAI.undo=Object.keys(prev).length?{prev}:null;
 BAI.rev=results;
 BAI.flagged=flagged3p;
 if(BAI.stop){bait.textContent='Stopped 3-Phase Batch. Completed '+results.length+' of '+todo.length+'.';return}
 const ok=results.filter(r=>!r.error);
 const avg0=ok.length?Math.round(ok.reduce((s,r)=>s+r.rounds[0].eval.score,0)/ok.length):0;
 const avg1=ok.length?Math.round(ok.reduce((s,r)=>s+r.rounds[r.chosenIdx].eval.score,0)/ok.length):0;
 bait.textContent='3-Phase Batch done on '+ok.length+' photo'+(ok.length==1?'':'s')+': avg score '+avg0+' -> '+avg1+'/100.'+(flagged3p.length?' '+flagged3p.length+' flagged for Check.':'')+' Review rounds or Undo.';
 if(ok.length)baiRevOpen();
}
function baiRevOpen(){
 const ok=BAI.rev.filter(r=>!r.error);
 baiRevSum.textContent=ok.length+' photo'+(ok.length==1?'':'s')+' measured & refined (rounds stored as snapshots)';
 baiRevGrid.innerHTML=BAI.rev.map((r,idx)=>{
  if(r.error)return `<div class=bai-card><b>${String(r.name).replace(/</g,'&lt;')}</b><p class=muted>Error: ${String(r.error).replace(/</g,'&lt;')}</p></div>`;
  const ch=r.rounds[r.chosenIdx],init=r.rounds[0];
  const opts=r.rounds.map((rd,ri)=>`<option value=${ri} ${ri==r.chosenIdx?'selected':''}>${rd.label} — ${rd.eval.score}/100</option>`).join('');
  return `<div class=bai-card data-idx=${idx}>
   <div style="display:flex;align-items:center;gap:8px"><label class=inline style="margin:0"><input type=checkbox class=bai-acc ${r.accepted?'checked':''}> <b>${String(r.name).replace(/</g,'&lt;')}</b></label><span class=grow></span><span class=bai-score>${init.eval.score} &rarr; ${ch.eval.score}/100</span></div>
   <div class=bai-thumbs><figure><img src="${r.beforeThumb}" alt="Before"><figcaption>Before (${init.eval.score})</figcaption></figure><figure><img src="${ch.hiThumb||ch.eval.thumb}" alt="After"><figcaption>Round ${ch.round} (${ch.eval.score})</figcaption></figure></div>
   <div class=muted style="font-size:11px"><b>Weakest aspect:</b> ${ch.eval.weakestAspect}</div>
   <ul style="margin:0;padding-left:18px;font-size:11px;color:var(--text-muted)">${ch.eval.problems.map(x=>'<li>'+x+'</li>').join('')}</ul>
   ${r.aiOpinion?`<div class=bai-opn><b>AI Opinion — Not Measured:</b> ${String(r.aiOpinion).replace(/</g,'&lt;')}</div>`:''}
   <label style="margin:0;font-size:12px">Active round <select class=bai-rd>${opts}</select></label>
  </div>`;
 }).join('');
 baiRevGrid.querySelectorAll('.bai-card').forEach(card=>{
  const idx=+card.dataset.idx,r=BAI.rev[idx];if(!r||r.error)return;
  card.querySelector('.bai-acc').onchange=e=>{r.accepted=e.target.checked};
  card.querySelector('.bai-rd').onchange=async e=>{
   r.chosenIdx=+e.target.value;const rd=r.rounds[r.chosenIdx];
   const curObj=baiEdit(r.id),next={V:{...D,...rd.V},pts:curObj.pts||[[0,0],[1,1]],masks:curObj.masks||[],layers:curObj.layers||[],snaps:curObj.snaps||[]};
   if(r.id==curId&&loaded){load(JSON.stringify(next));push()}else await patch(r.id,{edit:JSON.stringify(next)});
   baiRevOpen();
  };
 });
 if(!baiRev.open)baiRev.showModal();
}
if(bai3revbtn)bai3revbtn.onclick=baiRevOpen;
baiRevClose.onclick=()=>baiRev.close();
baiAccAll.onclick=()=>{for(const r of BAI.rev)r.accepted=true;baiRev.close();bait.textContent='Accepted all 3-Phase AI Batch edits.'};
baiAccSel.onclick=async()=>{
 for(const r of BAI.rev){if(r.error||r.accepted)continue;const prev=(BAI.undo&&BAI.undo.prev||{})[r.id];if(prev){if(prev.cur!==undefined){if(r.id==curId&&loaded){load(prev.cur);push()}else await patch(r.id,{edit:prev.cur})}else await patch(r.id,{edit:prev.es})}}
 baiRev.close();bait.textContent='Kept accepted 3-Phase edits and reverted unchecked photos.';
};
baiUndoAll.onclick=async()=>{baiRev.close();await baiUndo()};

// ---- AI Smart Cull (Auto-Pick Best Shots & Auto-Reject Blur / Closed Eyes / Poor Composition) ----
BAI.cullRev=[];
async function baiSmartCullRun(ids){
 const rawEng=baiEl('baiculleng')?baiEl('baiculleng').value:'auto';
 const cullEv=window.sgAiEngine?window.sgAiEngine.evaluate('smart_cull',rawEng):{resolved:rawEng==='auto'?'builtin':rawEng,selected:rawEng};
 const engine=cullEv.resolved;
 if(rawEng!=='auto'&&rawEng!=='builtin'&&engine!=='builtin'&&window.sgAiEngine){
  const chk=window.sgAiEngine.ensureReady('smart_cull',{
   engine,
   toolName:'AI Smart Cull',
   allowBuiltinFallback:true,
   onUseBuiltin:()=>{if(baiEl('baiculleng'))baiEl('baiculleng').value='builtin';if(window.sgAiEngine)window.sgAiEngine.setFeatureEngine('smart_cull','builtin');baiSync();baiSmartCullRun(ids)},
   onRetry:()=>baiSmartCullRun(ids)
  });
  if(!chk.ok){bait.textContent='Smart Cull engine setup needed, or switch Inspection engine to Built-in Offline Telemetry.';return}
 }
 const rejectBlur=!baiEl('baicullblur')||baiEl('baicullblur').checked;
 const rejectClosedEyes=!baiEl('baiculleyes')||baiEl('baiculleyes').checked;
 const rejectBadComp=!baiEl('baicullcomp')||baiEl('baicullcomp').checked;
 const pickTopPct=Number(baiEl('baiculltop')?baiEl('baiculltop').value:25)||25;
 const apiKey=engine==='gemini'?(AICFG.keys.gemini||''):engine==='openai'?(AICFG.keys.openai||''):'';
 const cloudModel=engine==='gemini'?(AICFG.models.gemini||''):engine==='openai'?(AICFG.models.openai||''):'';
 const CHUNK=6;
 const items=[];
 for(let start=0;start<ids.length&&!BAI.stop;start+=CHUNK){
  const slice=ids.slice(start,start+CHUNK);
  baiProg(start,ids.length,(engine==='gemini'||engine==='openai'||engine==='local')?`${engine==='openai'?'ChatGPT':engine==='gemini'?'Gemini':'Local Vision'} inspecting eyes, focus & framing`:'Analyzing sharpness & composition (Built-in Offline)');
  const res=await J('/api/ai/smart-cull','POST',{
   photoIds:slice,
   engine,
   rejectBlur,
   rejectClosedEyes,
   rejectBadComp,
   pickTopPct,
   applyFlags:false,
   apiKey:apiKey||undefined,
   cloudModel:cloudModel||undefined,
   cloudOptIn:!!AICFG.cloudOptIn,
   localEndpoint:AICFG.localEndpoint||'',
   localModel:AICFG.localModel||''
  });
  const j=await res.json();
  if(!res.ok){
   if(j.needsApiKey&&typeof window.sgShowAiRequirementDialog==='function'){
    window.sgShowAiRequirementDialog({
     requiredEngine:'Gemini API',
     toolName:'AI Smart Cull (Vision)',
     message:j.error||'Gemini API Key required for AI Vision culling.',
     allowBuiltinFallback:true,
     onUseBuiltin:()=>{if(baiEl('baiculleng'))baiEl('baiculleng').value='local';baiSync();baiSmartCullRun(ids)},
     onRetry:()=>baiSmartCullRun(ids)
    });
   }
   throw new Error(j.error||('Smart Cull error '+res.status));
  }
  if(Array.isArray(j.items))items.push(...j.items);
 }
 if(!items.length){bait.textContent=BAI.stop?'Smart Cull stopped before inspecting any photos.':'No photos analyzed.';return}
 // Re-rank non-rejected candidates globally across the entire culled batch/library
 for(const it of items){
  it.proposedFlag=it.defects&&it.defects.length?'rejected':'none';
 }
 const candidates=items.filter(x=>x.proposedFlag!=='rejected').sort((a,b)=>b.combinedScore-a.combinedScore||b.rating-a.rating||b.sharp-a.sharp);
 if(candidates.length){
  const quota=Math.max(1,Math.ceil(candidates.length*pickTopPct/100));
  candidates.forEach((it,idx)=>{
   if(it.rating>=4||it.combinedScore>=74||(idx<quota&&it.combinedScore>=62))it.proposedFlag='picked';
  });
 }
 baiProg(ids.length,ids.length,'Applying Picked & Rejected flags');
 const applyRes=await J('/api/ai/smart-cull/apply','POST',{
  changes:items.map(it=>({id:it.id,flag:it.proposedFlag}))
 });
 const applyJson=await applyRes.json();
 if(!applyRes.ok)throw new Error(applyJson.error||'Could not save cull flags');
 BAI.undo={type:'cull',flags:applyJson.previousFlags||[]};
 BAI.cullRev=items;
 BAI.flagged=items.filter(x=>x.proposedFlag==='rejected').map(x=>x.id);
 await refresh();
 if(baiEl('baicullrepbtn'))baiEl('baicullrepbtn').hidden=false;
 bait.textContent=(BAI.stop?'Stopped early. ':'')+'Smart Cull applied to '+items.length+' photo'+(items.length==1?'':'s')+': '+applyJson.picked+' Picked (✓), '+applyJson.rejected+' Rejected (✕), '+applyJson.cleared+' kept. Undo available.';
 baiCullOpen();
}

function baiCullOpen(){
 const dlg=baiEl('cullDlg'),grid=baiEl('cullGrid'),sum=baiEl('cullSum');
 if(!dlg||!grid)return;
 const pickedN=BAI.cullRev.filter(x=>x.proposedFlag==='picked').length;
 const rejN=BAI.cullRev.filter(x=>x.proposedFlag==='rejected').length;
 const keptN=BAI.cullRev.length-pickedN-rejN;
 if(sum)sum.textContent=`${BAI.cullRev.length} inspected · ${pickedN} Picked (✓) · ${rejN} Rejected (✕) · ${keptN} Unflagged`;
 const sorted=[...BAI.cullRev].sort((a,b)=>{
  const rank=f=>f==='picked'?0:f==='rejected'?1:2;
  return rank(a.proposedFlag)-rank(b.proposedFlag)||b.combinedScore-a.combinedScore;
 });
 const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
 grid.innerHTML=sorted.map((it,idx)=>{
  const badge=it.proposedFlag==='picked'?'<span style="color:#34d399;font-weight:700">✓ PICKED</span>':it.proposedFlag==='rejected'?'<span style="color:#f87171;font-weight:700">✕ REJECTED</span>':'<span class="muted">KEPT</span>';
  return `<div class="bai-card" data-cid="${it.id}">
   <div style="display:flex;align-items:center;gap:8px">
    <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.filename)}</b>
    <span class="grow"></span>
    ${badge}
    <span class="bai-score">${it.combinedScore}/100</span>
   </div>
   <div style="display:flex;gap:10px;align-items:center">
    <img src="/thumb/${it.id}" alt="${esc(it.filename)}" style="width:92px;height:68px;object-fit:cover;border-radius:6px;flex:none;cursor:pointer" onclick="if(typeof openPhoto==='function'){openPhoto(${it.id});if(typeof setMod==='function')setMod('dev');document.getElementById('cullDlg').close();}">
    <div style="min-width:0;flex:1;font-size:11.5px">
     <div class="muted">${it.rating?('★'.repeat(it.rating)+' · '):''}Sharpness ${it.sharp}${it.closedEyes?' · Closed eyes':''}${it.outOfFocus?' · Soft/Blur':''}${it.improperComposition?' · Bad framing':''}</div>
     <div style="margin-top:4px;line-height:1.35">${esc(it.reason)}</div>
    </div>
   </div>
   <div style="display:flex;gap:6px;margin-top:4px">
    <button type="button" class="cull-set" data-id="${it.id}" data-f="picked" ${it.proposedFlag==='picked'?'disabled':''}>Set Picked</button>
    <button type="button" class="cull-set" data-id="${it.id}" data-f="rejected" ${it.proposedFlag==='rejected'?'disabled':''}>Set Rejected</button>
    <button type="button" class="cull-set" data-id="${it.id}" data-f="none" ${it.proposedFlag==='none'?'disabled':''}>Clear Flag</button>
   </div>
  </div>`;
 }).join('');
 grid.querySelectorAll('.cull-set').forEach(btn=>{
  btn.onclick=async()=>{
   const id=+btn.dataset.id,fl=btn.dataset.f;
   await patch(id,{flag:fl});
   const rec=BAI.cullRev.find(x=>x.id===id);
   if(rec)rec.proposedFlag=fl;
   baiCullOpen();
  };
 });
 if(!dlg.open)dlg.showModal();
}

if(baiEl('baicullrepbtn'))baiEl('baicullrepbtn').onclick=baiCullOpen;
if(baiEl('cullClose'))baiEl('cullClose').onclick=()=>baiEl('cullDlg').close();
if(baiEl('cullUndoBtn'))baiEl('cullUndoBtn').onclick=async()=>{baiEl('cullDlg').close();await baiUndo()};
if(baiEl('cullViewPicked'))baiEl('cullViewPicked').onclick=()=>{ff.value='picked';ff.dispatchEvent(new Event('change'));baiEl('cullDlg').close()};
if(baiEl('cullViewRejected'))baiEl('cullViewRejected').onclick=()=>{ff.value='rejected';ff.dispatchEvent(new Event('change'));baiEl('cullDlg').close()};
//ENDLIB
//SMART
// ===== Predictive smart toolbar: suggests the tools you are most likely to reach for next. It learns from your own edits and stays on this computer. =====
const SBP={ex:['co','hi','sh'],co:['hi','sh','wh'],hi:['sh','wh','bl'],sh:['hi','wh','bl'],wh:['bl','co','te'],bl:['te','vi','co'],te:['ti','vi','sa'],ti:['vi','sa','sp'],vi:['sa','sp','vg'],sa:['sp','vg','cy'],sp:['dl','vg','cy'],dl:['sp','vg'],tx:['cy','sp'],cy:['sp','vg'],dh:['co','sa','vi'],vg:['gr','sp'],gr:['layer'],layer:['ex','vi','lymask'],lymask:['ex','sh','vi'],_:['ex','te','layer']};
const SBT={layer:'+ Adjustment layer',lymask:'Mask this layer'};
let SBM={},SBlast='_',SBprev=null;try{SBM=JSON.parse(localStorage.getItem('spe.smart')||'{}')||{}}catch(_){}
const sbName=k=>SBT[k]||(EL[k]&&EL[k].closest('.row')?EL[k].closest('.row').querySelector('.nm').textContent:k);
function sbRank(){const c=SBM[SBlast]||{},pri=SBP[SBlast]||SBP._,sc={};
 for(const k in c)sc[k]=(sc[k]||0)+c[k]*2;pri.forEach((k,i)=>sc[k]=(sc[k]||0)+3-i);
 return Object.keys(sc).filter(k=>k!=SBlast&&(SBT[k]||EL[k])).sort((a,b)=>sc[b]-sc[a]).slice(0,3)}
function sbShow(){const box=document.getElementById('sbl');if(!box)return;box.textContent='';
 for(const k of sbRank()){const b=document.createElement('button');b.className='sbc';b.textContent=sbName(k);b.onclick=()=>sbGo(k);box.appendChild(b)}
 document.getElementById('sb').classList.toggle('on',loaded&&!!box.children.length)}
function sbGo(k){document.body.classList.remove('hp');
 if(k=='layer'){lyAdd('adj');return}
 if(k=='lymask'){if(!layers[lsel])lyAdd('adj');layers[lsel].mask.t=2;lyRender();draw();push();return}
 const e=EL[k];if(!e)return;const r=e.closest('.row')||e;r.scrollIntoView({block:'center',behavior:'smooth'});r.classList.remove('sbp');void r.offsetWidth;r.classList.add('sbp');setTimeout(()=>r.classList.remove('sbp'),2200);try{e.focus({preventScroll:true})}catch(_){}}
function sbSeen(a,b){let A,B;try{A=JSON.parse(a);B=JSON.parse(b)}catch(_){return}
 let k=null;if((B.layers||[]).length>(A.layers||[]).length)k='layer';
 else if((B.layers||[]).length==(A.layers||[]).length&&JSON.stringify(B.layers)!=JSON.stringify(A.layers)&&B.layers.length&&B.layers[B.layers.length-1].mask&&B.layers[B.layers.length-1].mask.t&&!(A.layers[A.layers.length-1]||{mask:{}}).mask.t)k='lymask';
 else for(const q in B.V)if(EL[q]&&B.V[q]!==A.V[q]){k=q;break}
 if(!k)return;if(k!=SBlast){const m=SBM[SBlast]=SBM[SBlast]||{};m[k]=(m[k]||0)+1;try{localStorage.setItem('spe.smart',JSON.stringify(SBM))}catch(_){}}
 SBlast=k}
let SBsnap=null,SBhx=-1;
function sbCheck(){const cur=hist[hx];if(cur===SBsnap&&hx==SBhx)return;if(SBsnap&&cur!==SBsnap&&hx>SBhx)sbSeen(SBsnap,cur);SBsnap=cur;SBhx=hx;sbShow()}
for(const ev of ['change','click','pointerup','keyup'])document.addEventListener(ev,()=>setTimeout(sbCheck,0));
{const _o=openPhoto;openPhoto=async function(){SBlast='_';const r=await _o.apply(this,arguments);SBsnap=hist[hx];SBhx=hx;sbShow();return r}}
document.getElementById('zfl').onclick=()=>{if(!loaded)return;zSet(Math.max(VW.clientWidth/c.width,VW.clientHeight/c.height)*zDpr());st.textContent='Photo fills the screen. Drag to move it, Fit to see it whole.'};
sbShow();
//ENDSMART
//CMD
// ===== Prompt bar: turns words like "moody", "warm" or "a bit brighter" into slider moves. Keyword rules, runs locally, not a language model. =====
const CMW=[ // [words, deltas]; ex is in stops, the others in slider units (1 = 100)
 [/moody|low.?key|brooding|gloomy/,{ex:-.35,co:.2,hi:-.3,sa:-.12,vg:-.3}],
 [/cinematic|film.?look|movie/,{co:.25,sa:-.1,bl:-.15,hi:-.2,te:-.05,vg:-.3,cy:.1}],
 [/dramatic|intense|punchy/,{co:.3,hi:-.3,cy:.25,vi:.15,vg:-.2}],
 [/bright|airy|light and|high.?key|sunny/,{ex:.4,sh:.3,hi:-.1,co:-.1,vi:.1}],
 [/dark|darker|night/,{ex:-.45,sh:-.1}],[/lighter|brighter/,{ex:.4,sh:.15}],
 [/warm|golden|sunset|cozy|summer/,{te:.25,ti:.04}],[/cool|cold|icy|winter|blue/,{te:-.25}],
 [/vibrant|colou?rful|vivid|saturated|rich/,{vi:.35,sa:.1,co:.1}],[/muted|desaturat|subtle colou?r|pastel/,{sa:-.3,vi:-.1}],
 [/faded|matte/,{bl:.28,co:-.12,sa:-.08}],[/vintage|retro|old film|nostalgic/,{sa:-.18,bl:.22,gr:.3,vg:-.2,te:.12,co:-.05}],
 [/black and white|monochrome|b&w|b\/w|grayscale|greyscale/,{sa:-1}],
 [/more contrast|contrasty|crisp contrast/,{co:.25}],[/less contrast|flat|low contrast/,{co:-.25}],
 [/sharp|crisp|detailed|detail/,{sp:.3,tx:.2,cy:.1}],[/soft|dreamy|glow|gentle/,{cy:-.3,tx:-.25,co:-.08}],
 [/clean|clear|remove haze|dehaze|haze/,{dh:.3,co:.08}],[/grain|gritty/,{gr:.3}],
 [/lift(ed)? shadows|open shadows|shadow detail/,{sh:.4}],[/recover highlights|protect highlights|tame highlights/,{hi:-.45}],
 [/portrait|flattering/,{cy:-.12,sh:.12,te:.04}],[/landscape|nature/,{dh:.2,vi:.25,cy:.2}],[/vignette|focus on the centre|focus on the center/,{vg:-.35}]];
function cmParse(t){t=t.toLowerCase();const keepSkin=/skin|natural/.test(t)&&/(keep|natural|protect|preserve|true)/.test(t),mul=/very|much|strong|a lot|really|heavy|extremely/.test(t)?1.6:/slight|bit|subtle|little|gentle|mild/.test(t)?.5:1,out={},used=[];
 for(const [re,d] of CMW)if(re.test(t)){used.push(re.source.split('|')[0].replace(/[^a-z ]/g,''));for(const k in d)out[k]=(out[k]||0)+d[k]*mul}
 for(const k in out)out[k]=Math.max(k=='ex'?-.7:-.5,Math.min(k=='ex'?.7:.5,out[k]));
 if(keepSkin){for(const k of ['te','ti'])if(out[k])out[k]=Math.max(-.12,Math.min(.12,out[k]));for(const k of ['sa','vi'])if(out[k]>0)out[k]*=.5;if(out.cy>0)out.cy=Math.min(out.cy,.1)}
 return{d:out,used,keepSkin}}
const CM_KEYMAP={exposure:['ex',1],contrast:['co',100],highlights:['hi',100],shadows:['sh',100],whites:['wh',100],blacks:['bl',100],temp:['te',100],tint:['ti',100],vibrance:['vi',100],saturation:['sa',100],texture:['tx',100],clarity:['cy',100],dehaze:['dh',100],sharpness:['sp',100],vignette:['vg',100]};
const AICFG={backend:'keyword',keys:{gemini:'',openai:''},models:{gemini:'',openai:''},localEndpoint:'http://localhost:11434/v1/chat/completions',localModel:'llama3.2-vision',cloudOptIn:false,genBackend:'builtin_inpaint',toolEngines:{}};
try{Object.assign(AICFG,JSON.parse(localStorage.getItem('sg.ai.cfg')||'{}'))}catch(_){}
if(AICFG.backend=='cloud')AICFG.backend='gemini';
if(!AICFG.toolEngines||typeof AICFG.toolEngines!=='object')AICFG.toolEngines={};
function cfgResolvedChatBackend(){
 if(AICFG.backend&&AICFG.backend!=='auto')return AICFG.backend;
 if(AICFG.cloudOptIn&&AICFG.keys&&String(AICFG.keys.gemini||'').trim())return 'gemini';
 if(AICFG.cloudOptIn&&AICFG.keys&&String(AICFG.keys.openai||'').trim())return 'openai';
 if(String(AICFG.localEndpoint||'').trim()&&typeof MDL_STATE!=='undefined'&&(MDL_STATE.models||[]).some(m=>m.installed))return 'local';
 return 'keyword';
}
const isCloud=()=>{const b=cfgResolvedChatBackend();return b=='gemini'||b=='openai'};
const cloudArgs=()=>{const b=cfgResolvedChatBackend();return{provider:b,apiKey:(b=='gemini'||b=='openai')?(AICFG.keys[b]||''):'',cloudModel:(b=='gemini'||b=='openai')?(AICFG.models[b]||''):''}};
const CMCTX={history:[],lastToolCalls:[],lastGenId:null,lastGenParentId:null,genPoll:null,activeJobId:null};
function cfgSave(){try{localStorage.setItem('sg.ai.cfg',JSON.stringify(AICFG))}catch(_){}try{window.dispatchEvent(new CustomEvent('sg:aicfg-changed'))}catch(_){}}
function cfgSyncUI(){
 const rb=cfgResolvedChatBackend();
 const lbl=rb=='gemini'?'Gemini API':rb=='openai'?'ChatGPT / OpenAI':rb=='local'?'Local AI':'Built-in (Offline)';
 const autoLbl=AICFG.backend==='auto'?'Auto · '+lbl:lbl;
 cmb.textContent=autoLbl;
 cmb.className='cm-badge sg-eng-badge';
 cmb.dataset.eng=rb=='keyword'?'builtin':rb;
 const sortBadge=document.getElementById('sort-nl-badge');
 if(sortBadge){
  sortBadge.textContent=autoLbl;
  sortBadge.dataset.eng=rb=='keyword'?'builtin':rb;
 }
 cmnotice.hidden=!isCloud();
 cfgBe.value=AICFG.backend;cfgLocalUrl.value=AICFG.localEndpoint;cfgLocalModel.value=AICFG.localModel;cfgCloudOpt.checked=!!AICFG.cloudOptIn;
 cfgLocalBox.hidden=AICFG.backend!='local';
 const showCloudBox=AICFG.backend=='gemini'||AICFG.backend=='openai';
 cfgCloudBox.hidden=!showCloudBox;
 if(showCloudBox){cfgKey.value=AICFG.keys[AICFG.backend]||'';cfgModel.value=AICFG.models[AICFG.backend]||'';cfgKeyFor.textContent='('+(AICFG.backend=='gemini'?'Gemini':'OpenAI')+')'}
 cfgGenBe.value=AICFG.genBackend||'builtin_inpaint';
 try{window.dispatchEvent(new CustomEvent('sg:aicfg-changed'))}catch(_){}
}
