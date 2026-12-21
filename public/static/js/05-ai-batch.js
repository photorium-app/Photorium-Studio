/* ShutterGlass client part 05/07: ai-batch. Classic script (not a module) on purpose: all parts share one global scope and run in this order. */
async function exportBatch(ids,none){if(!ids.length)return void(st.textContent=none);if(!confirm('Export '+ids.length+' photo(s) at full size into library/exports? This can take a while.'))return;
 bx.disabled=bxa.disabled=ef.disabled=e.disabled=true;window.EXP_CANCEL=false;
 const box=document.getElementById('expProgBox'),txt=document.getElementById('expProgTxt'),bar=document.getElementById('expProgBar'),eta=document.getElementById('expProgEta'),stopBtn=document.getElementById('expProgStop');
 if(box){box.hidden=false;bar.value=0;bar.max=ids.length;txt.textContent='Preparing batch export...';eta.textContent='';
  stopBtn.disabled=false;stopBtn.onclick=()=>{window.EXP_CANCEL=true;stopBtn.disabled=true;txt.textContent='Stopping after current photo...'}}
 const fetchBuf=url=>fetch(url).then(r=>{if(!r.ok)throw new Error('server error '+r.status);return r.arrayBuffer()});
 const editFor=id=>{if(id==curId&&loaded)return{V:{...V},pts:JSON.parse(JSON.stringify(pts)),masks:JSON.parse(JSON.stringify(masks)),layers:JSON.parse(JSON.stringify(layers))};
  const p=PH.find(x=>x.id==id);try{return JSON.parse(p&&p.edit||'{}')}catch(_){return{}}};
 let ok=0,bad=[];const tBatch=performance.now();
 try{
  if(curId&&loaded)await patch(curId,{edit:saveStr()});
  const edits=ids.map(editFor);
  let nextPromise=ids.length?fetchBuf(expDecodeUrl(ids[0],edits[0].V)):null;
  for(let i=0;i<ids.length;i++){
   if(window.EXP_CANCEL)break;
   const id=ids[i],p=PH.find(x=>x.id==id),nm=p?p.filename:id;
   const curPromise=nextPromise;
   nextPromise=(i+1<ids.length&&!window.EXP_CANCEL)?fetchBuf(expDecodeUrl(ids[i+1],edits[i+1].V)):null;
   if(txt){txt.textContent=`Exporting ${i+1} of ${ids.length}: ${nm}`;bar.value=i}
   st.textContent=`Batch ${i+1} of ${ids.length}: exporting ${nm}...`;
   try{
    window.BN=i+1;
    await exportFull(id,true,curPromise,edits[i],{skipRedraw:true,quiet:true});
    ok++;
   }catch(err){bad.push(nm+' ('+(err&&err.message||err)+')')}
   const doneCnt=ok+bad.length,elapsed=performance.now()-tBatch,perPhoto=elapsed/Math.max(1,doneCnt),remSec=Math.max(0,Math.round(((ids.length-doneCnt)*perPhoto)/1000));
   if(bar)bar.value=doneCnt;
   if(eta)eta.textContent=doneCnt<ids.length?`~${remSec}s ETA`:`${(elapsed/1000).toFixed(1)}s`;
  }
 }finally{
  bx.disabled=bxa.disabled=ef.disabled=e.disabled=false;
  if(box)setTimeout(()=>{box.hidden=true},1800);
  if(loaded)draw();
 }
 const totS=((performance.now()-tBatch)/1000).toFixed(2);
 st.textContent=(window.EXP_CANCEL?'Batch export stopped: ':'Batch export done: ')+ok+' saved to library/exports in '+totS+'s'+(bad.length?', '+bad.length+' failed: '+bad.join('; '):'')+'.';}
async function refineEdges(){if(!curId||!loaded)return void(st.textContent='Open a photo in Develop first, then paint a brush mask to refine its edges.');const m=masks[sel];if(!m||m.t!='br')return void(st.textContent='Select a Brush mask first, then paint strokes to refine edges.');const id=curId,k=bc(m);let any=false;try{const d=k.getContext('2d').getImageData(0,0,bw,bh).data;for(let j=3;j<d.length;j+=64)if(d[j]>8){any=true;break}}catch(_){}
 if(!any)return void(st.textContent='Paint or select something first, then refine its edges.');st.textContent='Refining the edges at '+Math.min(3000,Math.max(1400,+sz.value||2400))+' px (a few seconds)...';
 try{const blob=await new Promise(r=>k.toBlob(r,'image/png')),res=await fetch('/refine/'+id+'?size='+Math.min(3000,Math.max(1400,+sz.value||2400)),{method:'POST',body:blob});
  if(!res.ok){let t='';try{t=(await res.json()).error}catch(_){}throw new Error(t||'server error '+res.status)}
  const url=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;res.blob().then(b=>f.readAsDataURL(b))});
  if(id!=curId)return;m.ai=url;m.strokes=[];renderBrush(m);ui();draw();push();st.textContent='Edges refined. Strokes were merged into the mask; keep painting with the brush to add or remove, or press Refine edges again.'}
 catch(e){st.textContent='Could not refine: '+e.message}}
async function addAI(kind){if(!loaded||!curId)return void(st.textContent='Open a photo in Develop first');if(masks.length>=4)return void(st.textContent='Up to 4 masks');
 const id=curId;
 const engApi=window.sgAiEngine;
 const ev=engApi?engApi.evaluate('masks'):{resolved:'builtin',canRun:true};
 if(ev.resolved!=='builtin'&&engApi){
  const chk=engApi.ensureReady('masks',{toolName:'AI '+kind+' Mask',allowBuiltinFallback:true,onUseBuiltin:()=>addAI(kind)});
  if(!chk.ok)return;
 }
 st.textContent=kind=='sky'?'Finding the sky...':kind=='background'?'Selecting background...':'Selecting foreground subject...';
 let url='';
 if(ev.resolved!=='builtin'&&engApi){
  const payload=Object.assign({photoId:id,kind},engApi.getRequestPayload('masks'));
  const sr=await fetch('/api/ai/semantic-mask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const sj=await sr.json().catch(()=>({}));
  if(sr.ok&&sj.maskPngDataUrl)url=sj.maskPngDataUrl;
 }
 if(!url){
  const r=await fetch('/segment/'+id+'?kind='+kind+'&size='+Math.min(3000,Math.max(1400,+sz.value||2400)));if(!r.ok){let m='';try{m=(await r.json()).error}catch(_){}return void(st.textContent=m||'Selection failed ('+r.status+')')}
  url=await new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=rej;r.blob().then(b=>f.readAsDataURL(b))});
 }
 if(id!=curId)return;addMask('br');const m=masks[sel];m.ai=url;m.nm=kind=='sky'?'Sky':kind=='background'?'Background (AI)':'Subject (AI)';renderBrush(m);ui();draw();push();
 st.textContent=(kind=='sky'?'Sky':kind=='background'?'Background':'Subject')+' selected ('+(engApi?(engApi.ENGINE_LABELS[ev.resolved]||ev.resolved):'Built-in')+'). Use the brush and Erase to refine it, or Invert for the opposite.'}
mj.onclick=()=>addAI('subject');if(typeof mbg!=='undefined'&&mbg)mbg.onclick=()=>addAI('background');msk.onclick=()=>addAI('sky');
if(typeof msblur!=='undefined'&&msblur)msblur.onclick=async()=>{
 if(!loaded||!curId)return void(st.textContent='Open a photo in Develop first');
 const engApi=window.sgAiEngine;
 const ev=engApi?engApi.evaluate('masks'):{resolved:'builtin',canRun:true};
 if(ev.resolved!=='builtin'&&engApi){
  const chk=engApi.ensureReady('masks',{toolName:'AI Subject Lens Blur',allowBuiltinFallback:true,onUseBuiltin:()=>msblur.click()});
  if(!chk.ok)return;
 }
 const id=curId;st.textContent='Isolating AI Subject for Optical Lens Blur...';
 const r=await fetch('/segment/'+id+'?kind=subject&size='+Math.min(3000,Math.max(1400,+sz.value||2400)));
 if(!r.ok){let m='';try{m=(await r.json()).error}catch(_){}return void(st.textContent=m||'Subject selection failed ('+r.status+')')}
 const url=await new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=rej;r.blob().then(b=>f.readAsDataURL(b))});
 if(id!=curId)return;
 let m0=masks[0];
 if(!m0||m0.nm!=='Subject (AI)'){
  const base={id:++mid,t:'br',nm:'Subject (AI)',p:[.2,.5,.8,.5],c:[.5,.5],r:.25,f:.5,inv:0,a:{ex:0,co:0,sa:0,te:0,sh:0,sp:0,nr:0},strokes:[],size:4,lo:.5,hi:1,col:[.5,.5,.5],tol:.2};
  masks=[base,...masks.slice(0,3)];m0=masks[0];
 }
 m0.t='br';m0.inv=0;m0.ai=url;sel=0;
 V.fm=2;V.ap=V.ap>.1?V.ap:2.0;
 renderBrush(m0);sync();ui();draw();push();
 st.textContent='AI Subject Lens Blur enabled (f/'+V.ap.toFixed(1)+'). Adjust Aperture in Lens Blur to control background bokeh.';
};
// snapshots and virtual copies
// Collaboration-ready document: every layer has a stable id, every save carries a schema version, a revision number and an author id,
// and docOps() turns two saved states into a small list of operations (the building block for live co-editing and merging).
const DOC={schema:2,rev:0,by:(()=>{try{let k=localStorage.getItem('spe.cid');if(!k){k=Math.random().toString(36).slice(2,10);localStorage.setItem('spe.cid',k)}return k}catch(_){return'local'}})()};
const saveStr=()=>JSON.stringify({V,pts,masks,layers,snaps:SN,meta:{schema:DOC.schema,rev:++DOC.rev,by:DOC.by,t:Date.now()}});
function docOps(a,b){const A=typeof a=='string'?JSON.parse(a):a,B=typeof b=='string'?JSON.parse(b):b,ops=[];
 const ha=(A.V||{}).hb||[],hbn=(B.V||{}).hb||[],hbAdd=hbn.length>ha.length&&ha.every((x,i)=>JSON.stringify(x)===JSON.stringify(hbn[i]));
 if(hbAdd)ops.push({op:'addHeal',value:hbn.slice(ha.length)});   // new strokes are sent as additions, so two people healing at once keep both
 for(const k of new Set([...Object.keys(A.V||{}),...Object.keys(B.V||{})]))if(!(k=='hb'&&hbAdd)&&JSON.stringify((A.V||{})[k])!==JSON.stringify((B.V||{})[k]))ops.push({op:'set',path:'V/'+k,value:(B.V||{})[k]});
 if(JSON.stringify(A.pts)!==JSON.stringify(B.pts))ops.push({op:'set',path:'pts',value:B.pts});
 const la=new Map((A.layers||[]).map(l=>[l.id,l])),lb=new Map((B.layers||[]).map(l=>[l.id,l]));
 for(const [id,l] of lb){if(!la.has(id))ops.push({op:'addLayer',id,value:l});else if(JSON.stringify(la.get(id))!==JSON.stringify(l))ops.push({op:'setLayer',id,value:l})}
 for(const id of la.keys())if(!lb.has(id))ops.push({op:'removeLayer',id});
 if(JSON.stringify((A.layers||[]).map(l=>l.id))!==JSON.stringify((B.layers||[]).map(l=>l.id)))ops.push({op:'orderLayers',value:(B.layers||[]).map(l=>l.id)});
 if(JSON.stringify(A.masks)!==JSON.stringify(B.masks))ops.push({op:'set',path:'masks',value:B.masks});return ops}
function snui(){snl.textContent='';if(!SN.length){const p=document.createElement('p');p.className='muted';p.textContent='No snapshots for this photo.';snl.appendChild(p);return}
 SN.forEach((s,i)=>{const d=document.createElement('div');d.className='sn';const n=document.createElement('span');n.textContent=s.n;n.title=s.n;
  const a=document.createElement('button');a.textContent='Apply';a.onclick=()=>snApply(i);const x=document.createElement('button');x.textContent='Delete';x.onclick=()=>snDel(i);d.append(n,a,x);snl.appendChild(d)})}
sna.onclick=()=>{if(!loaded||!curId)return void(st.textContent='Open a photo in Develop first');const n=prompt('Snapshot name','Snapshot '+(SN.length+1));if(!n||!n.trim())return;
 SN.push({n:n.trim().slice(0,60),d:JSON.parse(snap())});snui();queueSave();st.textContent='Snapshot saved with this photo.'};
function snApply(i){const s=SN[i];if(!s)return;load(JSON.stringify(s.d));push();st.textContent='Applied snapshot "'+s.n+'". Ctrl+Z undoes it.'}
function snDel(i){if(!confirm('Delete this snapshot?'))return;SN.splice(i,1);snui();queueSave()}
bvc.onclick=async()=>{const ids=batchIds();if(!ids.length)return void(st.textContent='Select a photo first');
 if(curId&&loaded)await patch(curId,{edit:saveStr()});let last=0,bad=0;
 for(const id of ids){const r=await J('/photos/'+id+'/vcopy','POST');if(r.ok)last=(await r.json()).id;else bad++}
 await refresh();if(last){selId=last;selSet=new Set([last]);mark()}
 st.textContent=bad?'Could not create '+bad+' virtual cop'+(bad>1?'ies':'y')+'.':'Created '+ids.length+' virtual cop'+(ids.length>1?'ies':'y')+'. A copy has its own edit, rating and flag, and shares the original file.'};
snui();
loadPresets();mark();
const fmtS=v=>!v?'':v>=1?v+' s':'1/'+Math.round(1/v)+' s';
function infoOf(p){if(!p)return'Select a photo to see its capture details.';const a=[p.camera,p.lens,p.focal&&Math.round(p.focal)+' mm',p.fnum&&'f/'+p.fnum,fmtS(p.shutter),p.iso&&'ISO '+p.iso].filter(Boolean);
 return(a.length?a.join(' \u00b7 '):'No capture data in this file')+(p.taken?'\n'+p.taken.replace('T',' '):'')+(p.sharp?'\nFocus score '+p.sharp.toFixed(1)+(p.soft?' (soft compared with the rest of the library)':''):'')}
{const m0=mark;mark=function(){m0();const id=mod=='lib'?selId:curId;info.style.whiteSpace='pre-line';info.textContent=infoOf(PH.find(x=>x.id==id))}}
async function loadFacets(){try{const f=await(await fetch('/facets')).json(),prev=fcam.value;fcam.innerHTML='<option value="">All cameras</option>'+f.cameras.map(c=>`<option>${c.replace(/</g,'&lt;')}</option>`).join('');fcam.value=prev}catch(_){}}
bkp.onclick=async()=>{bkn.textContent='Backing up...';try{const r=await fetch('/backup',{method:'POST'}),j=await r.json();bkn.textContent=r.ok?'Backup saved: '+j.name:'Backup failed: '+(j.error||r.status)}catch(e){bkn.textContent='Backup failed: '+e.message}};
rsc.onclick=async()=>{bkn.textContent='Scanning photos (RAW files take a while)...';try{const j=await(await fetch('/reindex',{method:'POST'})).json();bkn.textContent='Scanned '+j.updated+' photo'+(j.updated==1?'':'s')+(j.failed?', '+j.failed+' could not be read':'');await refresh();loadFacets()}catch(e){bkn.textContent='Scan failed: '+e.message}};
chk.onclick=async()=>{bkn.textContent='Checking...';try{const j=await(await fetch('/integrity')).json();bkn.textContent='Database '+j.db+' \u00b7 '+j.photos+' photos \u00b7 missing originals '+j.missing_originals+' \u00b7 missing thumbnails '+j.missing_thumbs+' \u00b7 '+j.free_gb+' GB free'}catch(e){bkn.textContent='Check failed: '+e.message}};
loadFacets();fetch('/backups').then(r=>r.json()).then(b=>{bkn.textContent=b.length?'Last backup: '+b[0].when.replace('T',' '):'No backup yet. One is made automatically each day and after imports.'}).catch(()=>{});
//ENDLIB

// ---- professional workflow additions: framing, 100% zoom, keyboard culling, import defaults, export presets and naming
const VW=document.getElementById('v');
const ASP={orig:null,'1:1':1,'4:5':4/5,'5:4':5/4,'3:2':3/2,'2:3':2/3,'16:9':16/9,'9:16':9/16,'4:3':4/3,'3:4':3/4};
function cropTo(ratio){if(!loaded)return void(st.textContent='Open a photo first');const m={cl:0,cr:0,ct:0,cb:0},oddRot=((V.rot|0)%2+2)%2===1,rw=oddRot?H:W,rh=oddRot?W:H,ar=rw/rh;
 if(ratio){if(ar>ratio)m.cl=m.cr=Math.round((1-ratio/ar)/2*10000)/10000;else if(ar<ratio)m.ct=m.cb=Math.round((1-ar/ratio)/2*10000)/10000}
 Object.assign(V,m);sync();draw();push();st.textContent=ratio?'Cropped to the centre of the frame. Fine-tune with Crop Overlay or sliders.':'Crop removed.'}
cas.onchange=()=>{if(cas.value!='free')cropTo(ASP[cas.value])};
crr.onclick=()=>{cropTo(null);cas.value='free'};
function gdUpd(){const on=gdc.checked&&loaded&&!VW.classList.contains('zm');gd.hidden=!on;if(!on)return;const a=VW.getBoundingClientRect(),b=c.getBoundingClientRect();
 Object.assign(gd.style,{left:(b.left-a.left+VW.scrollLeft)+'px',top:(b.top-a.top+VW.scrollTop)+'px',width:b.width+'px',height:b.height+'px'})}
{const d0=draw;draw=function(){const r=d0.apply(this,arguments);zApply();gdUpd();moDraw();return r}}
let _vwRoRaf=0;gdc.onchange=gdUpd;addEventListener('resize',gdUpd);new ResizeObserver(()=>{if(_vwRoRaf)return;_vwRoRaf=requestAnimationFrame(()=>{_vwRoRaf=0;gdUpd();moDraw();if(loaded)drawLive()})}).observe(VW);
// zoom & touch gestures: pinch-to-zoom, two-finger pan, double-tap zoom, mouse wheel, buttons (Fit, 100%, 200%, 400%), keys + - Z.
const ZM={z:0},zDpr=()=>devicePixelRatio||1;
const zFit=()=>Math.min(VW.clientWidth/CFW,VW.clientHeight/CFH,1/zDpr())*zDpr();
const zCur=()=>ZM.z||c.getBoundingClientRect().width*zDpr()/CFW;
const zoomHud=(()=>{const h=document.createElement('div');h.id='sg-zoom-hud';h.className='sg-zoom-hud';h.hidden=true;
 h.innerHTML='<span id="sg-zoom-val">100%</span><button type="button" id="sg-zoom-fit" aria-label="Reset zoom to fit">Fit</button>';
 VW.appendChild(h);h.querySelector('#sg-zoom-fit').addEventListener('click',ev=>{ev.stopPropagation();zSet(0)});return h})();
const zoomValEl=zoomHud.querySelector('#sg-zoom-val');
function zApply(){if(!ZM.z){c.style.width=c.style.height='';VW.classList.remove('zm','px')}
 else{VW.classList.add('zm');VW.classList.toggle('px',ZM.z>=2);c.style.width=CFW*ZM.z/zDpr()+'px';c.style.height=CFH*ZM.z/zDpr()+'px'}
 zbt.classList.toggle('on',!!ZM.z&&Math.abs(ZM.z-1)<.005);
 const pct=loaded?Math.round(zCur()*100)+'%':'';zl.textContent=pct;
 if(zoomValEl)zoomValEl.textContent=pct||'100%';
 zoomHud.hidden=!loaded||!ZM.z||mod!='dev'}
window.ZM=ZM;window.zCur=zCur;
function zSet(z,ex,ey){if(!loaded)return;z=Math.max(.05,Math.min(8,z));const b=c.getBoundingClientRect(),a=VW.getBoundingClientRect();
 if(ex==null){ex=a.left+VW.clientWidth/2;ey=a.top+VW.clientHeight/2}
 const fx=Math.min(1,Math.max(0,(ex-b.left)/Math.max(1,b.width))),fy=Math.min(1,Math.max(0,(ey-b.top)/Math.max(1,b.height)));
 ZM.z=z<=zFit()*1.001?0:z;zApply();draw();
 const n=c.getBoundingClientRect();if(ZM.z){VW.scrollLeft+=n.left+fx*n.width-ex;VW.scrollTop+=n.top+fy*n.height-ey}
 gdUpd();moDraw();placeDV()}
window.zSet=zSet;
function zoomT(){if(!loaded)return;const was=ZM.z&&Math.abs(ZM.z-1)<.01;zSet(was?0:1);
 st.textContent=was?'Fit to window.':'100%: one pixel of the '+CFW+' x '+CFH+' px working copy per screen pixel. Pinch or scroll wheel to zoom, drag to pan.'}
async function zReal(){if(!loaded)return;const id=curId;
 if(+sz.value<6000){sz.value='6000';st.textContent='Loading the full-size photo...';await sz.onchange();if(!loaded||curId!=id)return}
 zSet(1);st.textContent='1:1 pixels: '+CFW+' x '+CFH+' px, one photo pixel per screen pixel. Scroll to zoom, drag to move around, Fit to go back.'+(Math.max(CFW,CFH)<6000?'':' (If your photo is larger than 6000 px, this is the largest size the editor loads.)')}
zr.onclick=zReal;zbt.onclick=zoomT;zf.onclick=()=>zSet(0);z2.onclick=()=>zSet(2);z4.onclick=()=>zSet(4);
VW.addEventListener('wheel',e=>{if(!loaded||mod!='dev')return;e.preventDefault();const dy=e.deltaY*(e.deltaMode==1?16:1);zSet(zCur()*Math.exp(-dy*(e.ctrlKey?.01:.002)),e.clientX,e.clientY)},{passive:false});
VW.addEventListener('scroll',()=>{moDraw()},{passive:true});
let ZSP=0,ZP=null,PINCH=null,lastCanvasTap={t:0,x:0,y:0};
const TPTRS=new Map();
function startPinch(p1,p2,via){
 const d0=Math.max(8,Math.hypot(p2.x-p1.x,p2.y-p1.y)),mx=(p1.x+p2.x)/2,my=(p1.y+p2.y)/2;
 const b=c.getBoundingClientRect();
 PINCH={via,d0,z0:zCur(),fx:Math.min(1,Math.max(0,(mx-b.left)/Math.max(1,b.width))),fy:Math.min(1,Math.max(0,(my-b.top)/Math.max(1,b.height)))};
 ZP=null;VW.classList.remove('panning');window.__SG_PINCHING__=true;
 if(typeof window.__sgCancelMaskInteraction=='function')window.__sgCancelMaskInteraction();
 if(typeof window.__sgCancelHealInteraction=='function')window.__sgCancelHealInteraction();
}
function updatePinch(p1,p2){
 if(!PINCH||!loaded||mod!='dev')return;
 const d=Math.max(8,Math.hypot(p2.x-p1.x,p2.y-p1.y)),mx=(p1.x+p2.x)/2,my=(p1.y+p2.y)/2;
 const targetZ=Math.max(.05,Math.min(8,PINCH.z0*(d/PINCH.d0)));
 const wasZm=ZM.z>0,nextZm=targetZ<=zFit()*1.001?0:targetZ,stillZm=nextZm>0;
 ZM.z=nextZm;
 if(wasZm!==stillZm)draw();else zApply();
 const n=c.getBoundingClientRect();
 if(ZM.z){VW.scrollLeft+=n.left+PINCH.fx*n.width-mx;VW.scrollTop+=n.top+PINCH.fy*n.height-my}
 gdUpd();moDraw();placeDV();
}
function endPinch(){if(!PINCH)return;PINCH=null;if(loaded)draw();gdUpd();moDraw();placeDV()}
VW.addEventListener('pointerdown',e=>{
 if(!loaded||mod!='dev'||(e.target.closest&&e.target.closest('#dv,#sg-zoom-hud,#sg-lr-compare')))return;
 if(e.pointerType=='mouse'){
  if(!VW.classList.contains('zm'))return;
  const tool_=masks[sel]||HEAL||FOCUS;if(!(e.button==1||ZSP||(e.button==0&&!tool_)))return;
  e.preventDefault();e.stopPropagation();ZP={x:e.clientX,y:e.clientY,l:VW.scrollLeft,t:VW.scrollTop,id:e.pointerId,moved:false,mouse:true};
  try{VW.setPointerCapture(e.pointerId)}catch(_){}VW.classList.add('panning');return
 }
 TPTRS.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(TPTRS.size>=2){
  const pts=[...TPTRS.values()];startPinch(pts[0],pts[1],'pointer');e.preventDefault();e.stopPropagation();return
 }
 const tool_=masks[sel]||HEAL||FOCUS;
 if(VW.classList.contains('zm')&&!tool_){
  e.preventDefault();e.stopPropagation();ZP={x:e.clientX,y:e.clientY,l:VW.scrollLeft,t:VW.scrollTop,id:e.pointerId,moved:false,mouse:false};
  try{VW.setPointerCapture(e.pointerId)}catch(_){}VW.classList.add('panning')
 }
},true);
addEventListener('pointermove',e=>{
 if(e.pointerType!='mouse'&&TPTRS.has(e.pointerId)){
  TPTRS.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(PINCH&&PINCH.via=='pointer'&&TPTRS.size>=2){const pts=[...TPTRS.values()];updatePinch(pts[0],pts[1]);return}
 }
 if(!ZP||e.pointerId!=ZP.id)return;
 const dx=e.clientX-ZP.x,dy=e.clientY-ZP.y;if(Math.hypot(dx,dy)>4)ZP.moved=true;
 VW.scrollLeft=ZP.l-dx;VW.scrollTop=ZP.t-dy;
},true);
const zEnd=e=>{
 if(e.pointerType!='mouse'&&TPTRS.has(e.pointerId)){
  TPTRS.delete(e.pointerId);
  if(PINCH&&PINCH.via=='pointer'&&TPTRS.size<2)endPinch();
  if(TPTRS.size===0){
   const wasPinch=!!window.__SG_PINCHING__;window.__SG_PINCHING__=false;
   const tool_=masks[sel]||HEAL||FOCUS;
   if(!wasPinch&&!(ZP&&ZP.moved)&&!tool_&&e.type=='pointerup'&&loaded&&mod=='dev'&&(!e.target.closest||!e.target.closest('#dv,#sg-zoom-hud,#sg-lr-compare'))){
    const now=Date.now();
    if(now-lastCanvasTap.t<300&&Math.hypot(e.clientX-lastCanvasTap.x,e.clientY-lastCanvasTap.y)<38){
     lastCanvasTap.t=0;const tz=Math.min(4,Math.max(1,zFit()*2));zSet(ZM.z>0?0:tz,e.clientX,e.clientY);
    }else lastCanvasTap={t:now,x:e.clientX,y:e.clientY};
   }
  }
 }
 if(ZP&&e.pointerId==ZP.id){ZP=null;VW.classList.remove('panning')}
};
addEventListener('pointerup',zEnd,true);addEventListener('pointercancel',zEnd,true);
VW.addEventListener('touchstart',e=>{
 if(!loaded||mod!='dev')return;
 if(e.touches.length>=2){
  e.preventDefault();
  if(TPTRS.size<2){const t=e.touches;startPinch({x:t[0].clientX,y:t[0].clientY},{x:t[1].clientX,y:t[1].clientY},'touch')}
 }
},{passive:false});
VW.addEventListener('touchmove',e=>{
 if(!loaded||mod!='dev')return;
 if(e.touches.length>=2){
  e.preventDefault();
  if(TPTRS.size<2){
   const t=e.touches;
   if(!PINCH)startPinch({x:t[0].clientX,y:t[0].clientY},{x:t[1].clientX,y:t[1].clientY},'touch');
   else if(PINCH.via=='touch')updatePinch({x:t[0].clientX,y:t[0].clientY},{x:t[1].clientX,y:t[1].clientY});
  }
 }
},{passive:false});
const zTouchEnd=e=>{
 if(PINCH&&PINCH.via=='touch'&&e.touches.length<2)endPinch();
 if(e.touches.length===0&&TPTRS.size===0)window.__SG_PINCHING__=false;
};
VW.addEventListener('touchend',zTouchEnd,{passive:true});VW.addEventListener('touchcancel',zTouchEnd,{passive:true});
addEventListener('keydown',e=>{if(mod!='dev'||!loaded||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(e.key==' '){ZSP=1;if(e.target.tagName!='BUTTON')e.preventDefault()}
 else if(e.key=='+'||e.key=='='){zSet(zCur()*1.5)}else if(e.key=='-'||e.key=='_'){zSet(zCur()/1.5)}});
addEventListener('keyup',e=>{if(e.key==' ')ZSP=0});
{const o=openPhoto;openPhoto=async function(){ZM.z=0;TPTRS.clear();PINCH=null;window.__SG_PINCHING__=false;zApply();return o.apply(this,arguments)}}
sz.onchange=async()=>{if(!curId||!loaded)return;const id=curId;clearTimeout(saveT);await patch(id,{edit:saveStr()});
 try{await openPhoto(id);st.textContent='Working size '+c.width+' x '+c.height+' px.'}catch(err){sz.value='2400';st.textContent='This computer could not load that size ('+err.message+'). Went back to 2400 px.';await openPhoto(id)}};
function nav(d){const ids=PH.map(p=>p.id),cur=mod=='lib'?selId:curId;let i=ids.indexOf(cur);if(i<0)i=d>0?-1:ids.length;const n=ids[Math.min(ids.length-1,Math.max(0,i+d))];if(n==null||n==cur)return false;
 selSet=new Set([n]);selId=n;
 if(mod=='dev'){if(curId&&loaded){clearTimeout(saveT);patch(curId,{edit:saveStr()})}openPhoto(n)}
 else{mark();thReveal(n)}return true}
addEventListener('pointerup',e=>{if(e.target&&e.target.type=='range')e.target.blur()},true);
addEventListener('change',e=>{const t=e.target;if(t&&(t.tagName=='SELECT'||t.type=='checkbox'))t.blur()},true);
addEventListener('keydown',e=>{const t=e.target;if(e.ctrlKey||e.metaKey||e.altKey||(/INPUT|SELECT|TEXTAREA/.test(t.tagName)&&t.type!='range'&&t.type!='checkbox'&&t.type!='button'&&t.type!='file'||t.tagName=='SELECT'||t.tagName=='TEXTAREA')||document.querySelector('dialog[open]'))return;
 if(e.key=='ArrowRight'||e.key=='ArrowLeft'){e.preventDefault();nav(e.key=='ArrowRight'?1:-1);return}
 if((e.key=='z'||e.key=='Z')&&mod=='dev'){zoomT();return}
 if(adv.checked&&selSet.size<=1&&('12345'.includes(e.key)&&e.key.length==1||e.key=='p'||e.key=='x'))nav(1)});
async function importDefaults(ids){if(!ids||!ids.length)return'';const pr=ip.value&&presetOf(ip.value),kws=ik.value.split(',').map(x=>x.trim()).filter(Boolean);if(!pr&&!kws.length)return'';
 for(const id of ids){const p=PH.find(x=>x.id==id);if(!p)continue;const o={};if(pr)o.edit=mergeEdit(p.edit,pr);
  if(kws.length){const have=(p.keywords||'').split(',').map(x=>x.trim()).filter(Boolean);o.keywords=[...new Set([...have,...kws])].join(', ')}await patch(id,o)}
 return'Applied '+(pr?'the preset':'')+(pr&&kws.length?' and ':'')+(kws.length?'keywords':'')+' to '+ids.length+' imported photo'+(ids.length>1?'s':'')+'.'}
ip.onchange=()=>{try{localStorage.setItem('studio.ip',ip.value)}catch(_){}};
try{ik.value=localStorage.getItem('studio.ik')||''}catch(_){}
ik.oninput=()=>{try{localStorage.setItem('studio.ik',ik.value)}catch(_){}};
const XPP={full:{long:0,q:95,ar:0,sharp:0},web:{long:2048,q:85,ar:0,sharp:.3},social:{long:1350,q:85,ar:0,sharp:.3},email:{long:1200,q:80,ar:0,sharp:.3},print:{long:0,q:100,ar:0,sharp:.15},
 igpost:{long:1350,q:88,ar:4/5,sharp:.45},igsq:{long:1080,q:88,ar:1,sharp:.45},story:{long:1920,q:88,ar:9/16,sharp:.45},tiktok:{long:1920,q:88,ar:9/16,sharp:.45},yt:{long:1920,q:88,ar:16/9,sharp:.4},fb:{long:2048,q:85,ar:0,sharp:.35}};
function xppSync(){xpp.value=Object.keys(XPP).find(k=>XPP[k].long==XD.long&&XPP[k].q==XD.q&&(XPP[k].ar||0)==(XD.ar||0))||'custom'}
xpp.onchange=()=>{const p=XPP[xpp.value];if(!p)return;Object.assign(XD,p);try{localStorage.setItem('studio.export',JSON.stringify(XD))}catch(_){}xsync();xppSync();xprev()};
xq.addEventListener('input',xppSync);xr.addEventListener('input',()=>{XD.ar=0;XD.sharp=0;xppSync()});xppSync();
function outName(p,n){const base=((p&&p.filename)||'photo').replace(/\.[^.]+$/,''),d=(p&&p.taken?p.taken.slice(0,10):new Date().toISOString().slice(0,10));
 return((XD.tpl||'').trim()||'{name}-edited').replace(/\{name\}/g,base).replace(/\{date\}/g,d).replace(/\{n\}/g,String(n||1).padStart(3,'0')).replace(/\{rating\}/g,p?p.rating:0).replace(/[\\\/:*?"<>|]/g,'-')}

// ---- restore and colorize old photos
const RZ_STATE={opencv:false,colorizer:false,models:'library/models',missing:[]};
async function rzStatus(){try{const j=await(await fetch('/restore/status')).json();
 Object.assign(RZ_STATE,{opencv:!!j.opencv,colorizer:!!j.colorizer,models:j.models||'library/models',missing:j.missing||[]});
 rzb.disabled=false;rzcb.disabled=false;
 rzt.textContent=!j.opencv?'Restoring needs OpenCV on the server. Click Restore or download the Local App to install opencv-python-headless.':
  j.colorizer?'The AI colorizer is installed.':'The AI colorizer weights are not installed yet in '+RZ_STATE.models+'. Click Colorize to see setup instructions.';
 if(window.sgAiEngine)window.sgAiEngine.syncAll();}
 catch(_){rzt.textContent='The server could not be reached.'}}
async function rzRun(kind){if(!curId||!loaded)return void(st.textContent='Open a photo first');
 const engApi=window.sgAiEngine;
 if(engApi){
  const chk=engApi.ensureReady(kind==='colorize'?'colorize':'restore',{toolName:kind==='colorize'?'AI Colorize':'Photo Restore',allowBuiltinFallback:false,onRetry:()=>rzRun(kind)});
  if(!chk.ok)return;
 }
 if(!RZ_STATE.opencv||(kind=='colorize'&&!RZ_STATE.colorizer)){
  const missTxt=kind=='colorize'
   ?(!RZ_STATE.opencv?'Colorize requires OpenCV + DeOldify weights on Local AI.':'DeOldify Colorizer weights are missing in '+RZ_STATE.models+': '+RZ_STATE.missing.join(', ')+'.')
   :'Photo Restoration requires OpenCV (`pip install opencv-python-headless`) on your Local AI server.';
  st.textContent=missTxt;
  if(typeof window.sgShowAiRequirementDialog==='function'){
   window.sgShowAiRequirementDialog({requiredEngine:'Local AI',toolName:kind=='colorize'?'AI Colorize':'Photo Restore',message:missTxt});
  }
  return;
 }
 const body=kind=='restore'?{neutral:rzn.checked,levels:rzl.checked,repair:+rzr.value,denoise:+rzg.value,sharpen:+rzs.value}:{strength:+rzcs.value};
 rzb.disabled=rzcb.disabled=true;st.textContent=kind=='restore'?'Restoring. Large scans can take a minute...':'Colorizing...';
 try{const r=await fetch('/'+kind+'/'+curId,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});let j={};try{j=await r.json()}catch(_){}
  if(!r.ok)throw new Error(j.error||('server error '+r.status));
  await refresh();await openPhoto(j.id);st.textContent=j.message}
 catch(e){st.textContent=e.message}finally{await rzStatus()}}
rzb.onclick=()=>rzRun('restore');rzcb.onclick=()=>rzRun('colorize');rzStatus();

// ---- upscale
const upEsc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const UP_STATE={opencv:false,onnxruntime:false,models:[],dir:'library/models'};
function upSync(){if(typeof upm==='undefined'||!upm)return;const ai=upm.value=='ai';upm.dataset.selectedMethod=upm.value;if(typeof upx!=='undefined'&&upx&&upx.parentElement)upx.parentElement.style.display=(ai&&UP_STATE.models.length)?'':'none';if(typeof ups!=='undefined'&&ups&&ups.options&&ups.options[0])ups.options[0].textContent=ai?"The model's own size (usually 4x)":'2x';if(window.sgAiEngine)window.sgAiEngine.syncAll();}
async function upStatus(){try{const j=await(await fetch('/upscale/status')).json();Object.assign(UP_STATE,{opencv:!!j.opencv,onnxruntime:!!j.onnxruntime,models:j.models||[],dir:j.dir||'library/models'});if(typeof upx!=='undefined'&&upx)upx.innerHTML=UP_STATE.models.length?UP_STATE.models.map(m=>`<option>${upEsc(m)}</option>`).join(''):'<option value="builtin-4x">Built-in Fallback</option>';
 const ai=UP_STATE.onnxruntime&&UP_STATE.models.length;const aiOpt=typeof upm!=='undefined'&&upm?upm.querySelector('option[value=ai]'):null;if(aiOpt){aiOpt.disabled=false;aiOpt.textContent=ai?'AI Detailer (Magnific-style · ONNX Ready)':'AI Detailer (Magnific-style · Built-in Fallback)';}
 if(typeof upt!=='undefined'&&upt){upt.setAttribute('role','status');upt.textContent=!j.opencv?'Upscaling needs OpenCV (pip install opencv-python-headless) in Local AI. Click below for setup instructions.':!j.onnxruntime?'AI upscaling needs ONNX Runtime (pip install onnxruntime). Standard (Bicubic) mode works offline.':
  !j.models.length?'No ONNX upscaler weights yet in '+UP_STATE.dir+'. Standard (Bicubic) mode works offline.':'AI models found: '+j.models.join(', ')+'.';}
 if(typeof upb!=='undefined'&&upb)upb.disabled=false;upSync()}catch(_){if(typeof upt!=='undefined'&&upt)upt.textContent='The server could not be reached.'}}
if(typeof upm!=='undefined'&&upm)upm.onchange=()=>{upm.dataset.selectedMethod=upm.value;if(window.sgAiEngine)window.sgAiEngine.setFeatureEngine('upscale',upm.value==='ai'?'local':'builtin');upSync();const lbl=(upm.options&&upm.selectedIndex>=0)?upm.options[upm.selectedIndex].textContent:upm.value;if(typeof upt!=='undefined'&&upt)upt.textContent='Upscale method set to '+lbl+'.';if(typeof st!=='undefined'&&st)st.textContent='Upscale method set to '+lbl+'.'};
upb.onclick=async()=>{if(!curId||!loaded){if(typeof PH!=='undefined'&&Array.isArray(PH)&&PH.length&&typeof openPhoto==='function'){await openPhoto((typeof selId!=='undefined'&&selId)||PH[0].id)}else{return void(st.textContent='Open a photo first')}}
 if(window.sgAiEngine){
  const chk=window.sgAiEngine.ensureReady('upscale',{toolName:'AI Upscale',allowBuiltinFallback:UP_STATE.opencv,onUseBuiltin:()=>{upm.value='standard';upSync();upb.click()}});
  if(!chk.ok)return;
 }
 if(!UP_STATE.opencv||(upm.value=='ai'&&(!UP_STATE.onnxruntime||!UP_STATE.models.length))){
  const msg=!UP_STATE.opencv?'Upscaling requires OpenCV (`opencv-python-headless`) installed in Local AI.':'AI Detailer upscaling requires ONNX Runtime + .onnx weights in '+UP_STATE.dir+'. Switch Method to Standard (Bicubic) or install Local AI.';
  st.textContent=msg;
  if(typeof upt!=='undefined'&&upt)upt.textContent=msg;
  if(typeof window.sgShowAiRequirementDialog==='function'){
   window.sgShowAiRequirementDialog({requiredEngine:'Local AI',toolName:'AI Upscale',message:msg,allowBuiltinFallback:UP_STATE.opencv,onUseBuiltin:()=>{upm.value='standard';upSync();upb.click()}});
  }
  return;
 }
 const body={method:upm.value,model:upx.value,scale:ups.value=='native'&&upm.value=='standard'?'2':ups.value};upb.disabled=true;st.textContent='Starting the upscale...';
 try{const r=await fetch('/upscale/'+curId,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});let j={};try{j=await r.json()}catch(_){}
  if(!r.ok)throw new Error(j.error||('server error '+r.status));
  for(;;){await new Promise(z=>setTimeout(z,700));const q=await(await fetch('/upscale/job/'+j.job)).json();
   if(q.done){if(q.error)throw new Error(q.error);await refresh();await openPhoto(q.id);st.textContent=q.message;break}
   st.textContent='Upscaling '+Math.round((q.progress||0)*100)+'%. Large photos can take a long time with an AI model.'}}
 catch(e){st.textContent=e.message}finally{upb.disabled=false}};
upStatus();
//LIB
// ---- AI batch edit: run the automatic analysis, or the restore / colorize / upscale tools, over every selected photo
const baiEl=id=>document.getElementById(id),baiDec=x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);
const BAI={undo:null,stop:0,busy:0,ref:null,refId:0,refName:'',cv:false,colorizer:false,onnx:false,models:[],missing:[],dir:'library/models'};
const BAIG={tone:['ex','co','wh','bl','sh','hi'],col:['te','ti','vi'],nz:['dl','dc'],sharp:['sp'],fin:['cy','tx','dh']};
const BAI_CACHE=new Map();
function baiCacheGet(k){const v=BAI_CACHE.get(k);if(!v)return null;BAI_CACHE.delete(k);BAI_CACHE.set(k,v);return v}
function baiCacheSet(k,v){if(BAI_CACHE.has(k))BAI_CACHE.delete(k);else if(BAI_CACHE.size>=450){const fk=BAI_CACHE.keys().next().value;if(fk!==undefined)BAI_CACHE.delete(fk)}BAI_CACHE.set(k,v)}
// read a photo's pixels the way the editor does, without touching the open photo or WebGL
async function baiPixels(id,maxPx){const targetMax=maxPx||Math.min(+sz.value||2400,512);const res=await fetch('/decode/'+id+'?max='+targetMax+(typeof rawLookQ=='function'?rawLookQ():''));if(!res.ok)throw new Error('could not read the photo (server error '+res.status+')');
 const b=await res.arrayBuffer(),[w,h]=new Uint32Array(b,0,2),d=new Uint16Array(b,8),px=new Float32Array(w*h*4);
 for(let i=0,j=0;i<w*h;i++){px[j++]=d[i*3]/65535;px[j++]=d[i*3+1]/65535;px[j++]=d[i*3+2]/65535;px[j++]=1}return{px,w,h}}
// the analyzers read the globals SRC, W and H: swap them in for one synchronous call and always put them back
function baiWith(p,fn){const s=[SRC,W,H];SRC=p.px;W=p.w;H=p.h;try{return fn()}finally{SRC=s[0];W=s[1];H=s[2]}}
function baiEdit(id){const es=id==curId&&loaded?snap():(PH.find(x=>x.id==id)||{}).edit;let o;try{o=JSON.parse(es)}catch(_){}return o||{}}
// turn one photo's measured values into the sliders to save: honours the checkboxes, "keep my sliders" and the strength, and returns null when nothing would visibly change
const BAIT={cy:.08,tx:.08,dh:.08,ex:.15,co:.08,wh:.1,bl:.1,sh:.08,hi:.08,te:.08,ti:.08,vi:.08,dl:.05,dc:.05,sp:.05};
function baiAutoSelect(o,opt,have){const out={};let big=false;
 for(const g in BAIG)if(opt[g])for(const k of BAIG[g]){if(opt.keep&&have[k]!==undefined&&have[k]!==D[k])continue;const v=Math.round((D[k]+(o[k]-D[k])*opt.st)*100)/100;out[k]=v;if(Math.abs(v-D[k])>=BAIT[k])big=true}
 return big?out:null}
// photos from one shoot (capture times within 20 minutes of each other) should share one white balance and a similar exposure,
// otherwise every frame is judged by its own content and a series flickers. Photos that are far from the group (other light) are left alone.
function baiConsistent(meas){const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[a.length>>1]},r=x=>Math.round(x*100)/100,G=[];let cur=[],groups=0;
 for(const m of meas){const t=(PH.find(x=>x.id==m.id)||{}).taken;m.t=t?Date.parse(t):NaN}
 const timed=meas.filter(m=>!isNaN(m.t)).sort((a,b)=>a.t-b.t);
 for(const m of timed){if(cur.length&&m.t-cur[cur.length-1].t>20*60000){G.push(cur);cur=[]}cur.push(m)}if(cur.length)G.push(cur);
 const nt=meas.filter(m=>isNaN(m.t));if(nt.length)G.push(nt);
 for(const g of G){if(g.length<3)continue;const gx=med(g.map(m=>m.o.ex)),gt=med(g.map(m=>m.o.te)),gi=med(g.map(m=>m.o.ti));let used=0;
  for(const m of g){const o=m.o,w=.75-.5*m.conf;if(Math.abs(o.te-gt)<.4&&Math.abs(o.ti-gi)<.4){o.te=r(o.te+w*(gt-o.te));o.ti=r(o.ti+w*(gi-o.ti));used++}
   if(Math.abs(o.ex-gx)<1)o.ex=r(o.ex+.3*(gx-o.ex))}
  if(used>=3)groups++}
 return groups}
function baiStats(p){return baiWith(p,()=>{const A=analyze();if(!A)return null;const L=A.L.slice().sort((a,b)=>a-b),q=f=>L[Math.min(L.length-1,Math.floor(L.length*f))];
 return{sat:A.sat,gR:A.gR,gB:A.gB,med:Math.max(baiDec(q(.5)),1e-4),p10:q(.1),p90:q(.9)}})}
// the settings that bring photo t to the same overall brightness, color balance and contrast as reference r
function baiMatchVals(t,r,opt){const out={},cl=(v,m)=>Math.max(-m,Math.min(m,v)),rd=x=>Math.round(x*100)/100;let ex=0;
 if(opt.ex||opt.co)ex=cl(Math.log2(r.med/t.med),2.5);if(opt.ex)out.ex=rd(ex);
 if(opt.co){const sc=Math.pow(2,opt.ex?ex:0),ts=enc1(Math.min(1,baiDec(t.p90)*sc))-enc1(Math.min(1,baiDec(t.p10)*sc));out.co=rd(cl(2*((r.p90-r.p10)/Math.max(ts,.05)-1),.6))}
 if(opt.wb){const GR=t.gR/r.gR,GB=t.gB/r.gB,ti=cl((1-2/(GR+GB))/.3,.6),te=cl((GR-GB)*(1-.3*ti)/.6,.6);out.te=rd(te*.9);out.ti=rd(ti*.9)}return out}
async function baiSave(id,vals,prev){if(!Object.keys(vals).length)return false;
 if(id==curId&&loaded){prev[id]={cur:snap()};applyCurrent({V:vals})}
 else{const p=PH.find(x=>x.id==id);prev[id]={es:p&&p.edit||null};await patch(id,{edit:mergeEdit(p&&p.edit,{V:vals})})}return true}
const baiName=id=>(PH.find(x=>x.id==id)||{}).filename||('photo '+id);
function baiProg(i,n,verb,startMs){
 baip.hidden=false;baip.max=n;baip.value=i;
 let meta='';
 if(startMs&&i>=2){
  const elS=(performance.now()-startMs)/1000;
  if(elS>0.3){
   const rate=i/elS,remS=Math.max(0,Math.ceil((n-i)/Math.max(rate,0.01)));
   meta=` (${rate.toFixed(1)}/s · ~${remS}s left)`;
  }
 }
 bait.textContent=verb+' '+Math.min(n,Math.floor(i)+1)+' of '+n+meta+'...';
}
// ---- analysis workers: decode and measure photos off the main thread, several at once (falls back to the main thread if workers are unavailable)
const BW={pool:[],q:[],ok:typeof Worker!='undefined',url:null};
function bwSrc(){return 'var SRC=null,W=0,H=0;const enc1='+enc1.toString()+';const ZERO='+JSON.stringify(ZERO)+';\n'+[estNoise,autoTone,hueOf,simAt,guardEdit,analyze,autoColor,autoAI,enhanceAI].map(f=>f.toString()).join('\n')+`
onmessage=async e=>{const m=e.data;try{const res=await fetch(m.url);if(!res.ok)throw new Error('could not read the photo (server error '+res.status+')');
 const b=await res.arrayBuffer(),dm=new Uint32Array(b,0,2),w=dm[0],h=dm[1],d=new Uint16Array(b,8),px=new Float32Array(w*h*4);
 for(let i=0,j=0;i<w*h;i++){px[j++]=d[i*3]/65535;px[j++]=d[i*3+1]/65535;px[j++]=d[i*3+2]/65535;px[j++]=1}
 SRC=px;W=w;H=h;const r=m.mode=='enhance'?enhanceAI(m.lv):autoAI();postMessage({id:m.id,r:r})}catch(err){postMessage({id:m.id,err:String(err&&err.message||err)})}}`}
const bwN=()=>Math.max(2,Math.min(6,(navigator.hardwareConcurrency||4)));
function bwGet(){if(!BW.ok)return null;try{if(!BW.url)BW.url=URL.createObjectURL(new Blob([bwSrc()],{type:'text/javascript'}));
 while(BW.pool.length<bwN()){const w=new Worker(BW.url);w.busy=null;w.onmessage=ev=>bwDone(w,ev.data);w.onerror=ev=>bwFail(w,ev.message||'worker error');BW.pool.push(w)}}catch(e){BW.ok=false;return null}return BW.pool}
function baiAnalyzeW(id,mode,lv){return new Promise((res,rej)=>{BW.q.push({id,mode,lv,res,rej});bwPump()})}
function bwPump(){const ws=bwGet();if(!ws){while(BW.q.length)BW.q.shift().rej(new Error('workers unavailable'));return}
 const analysisMax=Math.min(+sz.value||2400,512);
 for(const w of ws){if(w.busy||!BW.q.length)continue;const t=BW.q.shift();w.busy=t;w.postMessage({id:t.id,url:location.origin+'/decode/'+t.id+'?max='+analysisMax+(typeof rawLookQ=='function'?rawLookQ():''),mode:t.mode,lv:t.lv})}}
function bwDone(w,m){const t=w.busy;w.busy=null;if(t){if(m.err)t.rej(new Error(m.err));else t.res(m.r)}bwPump()}
function bwFail(w,msg){const t=w.busy;w.busy=null;BW.ok=false;BW.pool=BW.pool.filter(x=>x!==w);try{w.terminate()}catch(_){}if(t)t.rej(new Error(msg));while(BW.q.length)BW.q.shift().rej(new Error(msg))}
function bwStop(){for(const w of BW.pool)try{w.terminate()}catch(_){}BW.pool=[];if(BW.url){URL.revokeObjectURL(BW.url);BW.url=null}}
async function baiEditRun(ids,mode){const prev={},sum={n:0,skip:0,bright:0,dark:0,wb:0,nz:0,gentle:0,groups:0,fail:[]};
 if(window.sgAiEngine&&typeof baiFeatureForMode==='function'){
  const chk=window.sgAiEngine.ensureReady(baiFeatureForMode(mode),{toolName:'AI Batch Edit',allowBuiltinFallback:true});
  if(!chk.ok){bait.textContent='Waiting for AI Engine selection or setup.';return;}
 }
 if(mode=='match'&&!BAI.ref)throw new Error('Choose a reference photo first.');
 const isA=mode=='auto'||mode=='enhance',opt=isA?{fin:mode=='enhance'&&baifin.checked,tone:baitone.checked,col:baicol.checked,nz:bainz.checked,sharp:baish.checked,keep:baikeep.checked,st:baist.value/100}:{ex:baimex.checked,wb:baimwb.checked,co:baimco.checked};
 if(!Object.values(opt).some(Boolean))throw new Error('Tick at least one thing to adjust.');
 const todo=ids.filter(i=>!(mode=='match'&&i==BAI.refId));let meas=[];
 // pass 1: measure every photo (nothing is changed yet, so Stop here leaves everything as it was)
 const conc=isA&&BW.ok?bwN():4;let next=0,done=0;const t0=performance.now();
  const one=async()=>{while(!BAI.stop){const i=next++;if(i>=todo.length)return;const id=todo[i];
   try{if(isA){let r=null;if(BW.ok){try{r=await baiAnalyzeW(id,mode,+baien.value)}catch(e){if(BW.ok)throw e}}
     if(!r){const p=await baiPixels(id);r=baiWith(p,mode=='enhance'?()=>enhanceAI(+baien.value):autoAI)}
     if(!r)throw new Error('could not analyze it');meas[i]={id,o:r.o,conf:r.conf,g:r.g,xf:r.xf||[],flags:r.flags||[]}}
    else{const p=await baiPixels(id);meas[i]={id,vals:baiMatchVals(baiStats(p),BAI.ref,opt)}}}
   catch(e){sum.fail.push(baiName(id)+': '+e.message)}
   baiProg(++done,todo.length,'Analyzing photo',t0)}};
  await Promise.all(Array.from({length:conc},one));meas=meas.filter(Boolean);bwStop();
 if(BAI.stop){BAI.undo=null;bait.textContent='Stopped before changing anything.'+(sum.fail.length?' Problems: '+sum.fail.join('; '):'');return}
 if(isA&&baiset.checked){sum.groups=baiConsistent(meas);for(const m of meas)if(m.g){const gd=guardEdit(m.g,m.o);m.o=gd.o;m.flags=gd.flags.concat(m.xf)}}
 const flagged=[];
 // pass 2: concurrent save
 let sNext=0,sDone=0;const tSave=performance.now();
 const saveOne=async()=>{while(!BAI.stop){const i=sNext++;if(i>=meas.length)return;const m=meas[i];
  try{const vals=isA?baiAutoSelect(m.o,opt,baiEdit(m.id).V||{}):m.vals;
   if(vals&&await baiSave(m.id,vals,prev)){sum.n++;if(vals.ex>.25)sum.bright++;if(vals.ex<-.25)sum.dark++;if(Math.abs(vals.te||0)>.05||Math.abs(vals.ti||0)>.05)sum.wb++;if(vals.dl>.05||vals.dc>.05)sum.nz++;if(m.conf!==undefined&&m.conf<.5)sum.gentle++;if(m.flags&&m.flags.length)flagged.push({id:m.id,why:m.flags})}else sum.skip++;m.g=null}
  catch(e){sum.fail.push(baiName(m.id)+': '+e.message)}
  baiProg(++sDone,meas.length,'Saving photo',tSave)}};
 await Promise.all(Array.from({length:5},saveOne));
 BAI.undo=Object.keys(prev).length?{prev}:null;BAI.flagged=flagged.map(f=>f.id);
 const bits=[];if(sum.bright)bits.push(sum.bright+' brightened');if(sum.dark)bits.push(sum.dark+' darkened');if(sum.wb)bits.push('white balance on '+sum.wb);if(sum.nz)bits.push('noise reduction on '+sum.nz);if(sum.gentle)bits.push(sum.gentle+' with gentle colour because the scene is strongly coloured');if(flagged.length)bits.push(flagged.length+' to double-check: '+flagged.slice(0,4).map(f=>baiName(f.id)+' ('+f.why[0]+')').join(', ')+(flagged.length>4?', ...':''));if(sum.groups)bits.push(sum.groups+' shoot'+(sum.groups==1?'':'s')+' kept consistent');
 const sec=((performance.now()-t0)/1000).toFixed(1);
 bait.textContent=`Edited ${sum.n} photo${sum.n==1?'':'s'} in ${sec}s`+(bits.length?' ('+bits.join(', ')+')':'')+(sum.skip?'. '+sum.skip+' already looked fine and were left alone':'')+'. Open one in Develop to see it, or press Undo last batch edit.'+(sum.fail.length?' Problems: '+sum.fail.join('; '):'')}

async function baiAutoDenoiseRun(ids){
 const prev={},flagged=[],fails=[];let applied=0,clean=0;
 const cl01=x=>Math.max(0,Math.min(1,Math.round(x*100)/100));
 let next=0,done=0;const t0=performance.now();
 const worker=async()=>{while(!BAI.stop){const i=next++;if(i>=ids.length)return;
  const id=ids[i],pMeta=PH.find(x=>x.id==id)||{},iso=+pMeta.iso||0;
  try{
   const p=await baiPixels(id),nz=baiWith(p,estNoise);
   if(!nz)throw new Error('could not measure noise');
   const isoBoost=iso>=6400?.14:iso>=3200?.10:iso>=1600?.06:iso>=800?.03:0;
   const dl=cl01((2.35*nz.y-.012)/.12+isoBoost);
   const dc=cl01((3.4*nz.c-.008)/.13+isoBoost*.85);
   if(nz.y>.03||iso>=3200||pMeta.soft)flagged.push({id,why:nz.y>.03?'high noise':iso>=3200?'ISO '+iso:'soft focus'});
   if(dl>=.04||dc>=.04){
    if(await baiSave(id,{dl,dc},prev))applied++;
   }else{
    clean++;
   }
  }catch(e){fails.push(baiName(id)+': '+e.message)}
  baiProg(++done,ids.length,'Denoising photo',t0);
  if(done%5===0)await new Promise(r=>setTimeout(r,0));
 }};
 await Promise.all(Array.from({length:4},worker));
 BAI.undo=Object.keys(prev).length?{prev}:null;
 BAI.flagged=flagged.map(f=>f.id);
 const flagTxt=flagged.length?' · '+flagged.length+' noisy/soft flagged for Check ('+flagged.slice(0,3).map(f=>baiName(f.id)).join(', ')+(flagged.length>3?', ...':'')+')':'';
 const sec=((performance.now()-t0)/1000).toFixed(1);
 bait.textContent=(BAI.stop?'Stopped. ':'')+`Auto denoise applied to ${applied} photo${applied==1?'':'s'} in ${sec}s`+(clean?' ('+clean+' already clean)':'')+flagTxt+'.'+(fails.length?' Problems: '+fails.join('; '):'');
}

async function baiStyleBatchRun(ids,mode){
 const studio=window.sgAiStyleStudio;
 if(!studio||typeof studio.computeStyledEditState!=='function'){
  throw new Error('AI Style Studio engine is still loading. Try again in a moment.');
 }
 if(window.sgAiEngine&&typeof baiFeatureForMode==='function'){
  const chk=window.sgAiEngine.ensureReady(baiFeatureForMode(mode),{toolName:'AI Batch Style',allowBuiltinFallback:true});
  if(!chk.ok){bait.textContent='Waiting for AI Engine selection or setup.';return;}
 }
 const isStyle=mode==='style';
 const style=isStyle?studio.getStyleById(baiEl('baistyleid')&&baiEl('baistyleid').value):null;
 if(isStyle&&!style)throw new Error('Choose a creator or editor style first.');
 if(!isStyle&&studio.summarizeSceneStyles().total<1){
  throw new Error('No personal scene edits learned yet. Edit a photo or click "Manage Learned Scenes" -> "Learn From Current Photo" first.');
 }
 const intensity=isStyle?+(baiEl('baistylestr')?.value??80):+(baiEl('baimystylestr')?.value??85);
 const useAutoBase=isStyle?!!baiEl('baistyleauto')?.checked:!!baiEl('baimystyleauto')?.checked;
 const keepShoot=isStyle?!!baiEl('baistyleset')?.checked:!!baiEl('baimystyleset')?.checked;
 const useGuard=isStyle?!!baiEl('baistyleguard')?.checked:true;
 const genreStyle=isStyle?(baiEl('baistylestyle')?.value||'auto'):'auto';
 const styleOpts=isStyle?{
  subjectMask:baiEl('baistylesubject')?!!baiEl('baistylesubject').checked:true,
  bgMask:baiEl('baistylebg')?!!baiEl('baistylebg').checked:true,
  toneGrade:baiEl('baistyletone')?!!baiEl('baistyletone').checked:true,
  cropSuggest:baiEl('baistylecrop')?!!baiEl('baistylecrop').checked:false,
  portraitBokeh:baiEl('baistylebokeh')?!!baiEl('baistylebokeh').checked:true,
 }:{subjectMask:false,bgMask:false,toneGrade:true,cropSuggest:false,portraitBokeh:false};

 const prev={},meas=[],flagged=[],fails=[],scenes={};
 let applied=0,groups=0,maskedCount=0,bokehCount=0,cacheHits=0;
 const tStart=performance.now();
 const lookQ=typeof rawLookQ==='function'?rawLookQ():'';
 const conc=Math.min(5,Math.max(2,(navigator.hardwareConcurrency||4)));

 // Pass 1: Parallel per-image subject, lighting, aesthetic & scene analysis (with LRU cache)
 let next1=0,done1=0;
 const analyzeWorker=async()=>{
  while(!BAI.stop){
   const idx=next1++;
   if(idx>=ids.length)return;
   const id=ids[idx];
   const cacheKey=`${id}:${lookQ}`;
   try{
    let cached=baiCacheGet(cacheKey);
    if(cached&&(!isStyle||cached.analysisByGenre[genreStyle])&&(!useAutoBase||cached.ar)){
     cacheHits++;
     meas[idx]={
      id,
      ar:cached.ar,
      o:cached.ar?JSON.parse(JSON.stringify(cached.ar.o)):null,
      conf:cached.ar?cached.ar.conf:1,
      g:cached.gObj,
      scene:cached.scene,
      analysis:isStyle?cached.analysisByGenre[genreStyle]:null,
      flags:cached.ar&&cached.ar.flags?cached.ar.flags:[],
     };
    }else{
     const p=await baiPixels(id);
     const info=baiWith(p,()=>{
      const ar=cached?.ar||(useAutoBase?autoAI():null);
      const sc=cached?.scene||studio.detectScene();
      const gObj=cached?.gObj||(ar&&ar.g?ar.g:(typeof analyze==='function'?(analyze()||{}).g:null));
      const analysis=(isStyle&&typeof studio.analyzePhotoForStyle==='function')?studio.analyzePhotoForStyle(genreStyle):null;
      return{ar,sc,gObj,analysis};
     });
     if(!cached)cached={ar:info.ar,sc:info.sc,scene:info.sc,gObj:info.gObj,analysisByGenre:{}};
     else{if(info.ar&&!cached.ar)cached.ar=info.ar;if(info.gObj&&!cached.gObj)cached.gObj=info.gObj;}
     if(isStyle&&info.analysis)cached.analysisByGenre[genreStyle]=info.analysis;
     baiCacheSet(cacheKey,cached);
     meas[idx]={
      id,
      ar:info.ar,
      o:info.ar?JSON.parse(JSON.stringify(info.ar.o)):null,
      conf:info.ar?info.ar.conf:1,
      g:info.gObj,
      scene:info.sc,
      analysis:info.analysis,
      flags:info.ar&&info.ar.flags?info.ar.flags:[],
     };
    }
   }catch(e){
    fails.push(baiName(id)+': '+e.message);
   }
   done1++;
   baiProg(done1,ids.length,'Analyzing subject & aesthetic per photo',tStart);
   if(done1%4===0)await new Promise(r=>setTimeout(r,0));
  }
 };
 await Promise.all(Array.from({length:conc},analyzeWorker));

 const readyMeas=meas.filter(Boolean);
 if(BAI.stop){
  BAI.undo=null;
  bait.textContent='Stopped before changing anything.'+(fails.length?' Problems: '+fails.join('; '):'');
  return;
 }

 if(keepShoot&&useAutoBase&&styleOpts.toneGrade){
  const withTone=readyMeas.filter(m=>m.o);
  if(withTone.length>=3)groups=baiConsistent(withTone);
 }

 // Pass 2: Parallel compute tailored style + per-photo masks + portrait depth separation + save
 let next2=0,done2=0;
 const tSave=performance.now();
 const saveWorker=async()=>{
  while(!BAI.stop){
   const idx=next2++;
   if(idx>=readyMeas.length)return;
   const m=readyMeas[idx];
   try{
    const baseEdit=baiEdit(m.id);
    const styled=studio.computeStyledEditState({
     baseEdit,
     style,
     intensityPct:intensity,
     useAutoBase,
     autoAiResult:m.ar?Object.assign({},m.ar,{o:m.o}):null,
     mode,
     sceneOverride:m.scene,
     genreStyle,
     sceneAnalysis:m.analysis,
     options:styleOpts,
    });
    if(!styled.ok)throw new Error(styled.error||'Style calculation failed');

    let photoFlags=Array.isArray(m.flags)?m.flags.slice():[];
    if(useGuard&&m.g&&typeof guardEdit==='function'&&styleOpts.toneGrade&&!(styled.V.lrc&&styled.V.lrc.bw_on)){
     const gd=guardEdit(m.g,{
      ...ZERO,
      ex:styled.V.ex,co:styled.V.co,hi:styled.V.hi,sh:styled.V.sh,
      wh:styled.V.wh,bl:styled.V.bl,te:styled.V.te,ti:styled.V.ti,vi:styled.V.vi,
     });
     Object.assign(styled.V,gd.o);
     if(gd.flags&&gd.flags.length)photoFlags=photoFlags.concat(gd.flags);
    }

    const nextMasks=Array.isArray(styled.masks)?styled.masks:[];
    if(nextMasks.length)maskedCount++;
    if(styled.appliedBokehF)bokehCount++;

    if(m.id==curId&&loaded){
     prev[m.id]={cur:snap(),snaps:JSON.parse(JSON.stringify(SN))};
     applyCurrent({V:styled.V,pts:styled.pts,masks:nextMasks,replaceAiMasks:isStyle});
    }else{
     const pObj=PH.find(x=>x.id==m.id);
     prev[m.id]={es:pObj&&pObj.edit||null};
     await patch(m.id,{edit:mergeEdit(pObj&&pObj.edit,{V:styled.V,pts:styled.pts,masks:nextMasks,replaceAiMasks:isStyle})});
    }
    applied++;
    const tag=styled.resolvedGenre||m.scene;
    if(tag)scenes[tag]=(scenes[tag]||0)+1;
    if(photoFlags.length)flagged.push({id:m.id,why:photoFlags});
    m.g=null;
   }catch(e){
    fails.push(baiName(m.id)+': '+e.message);
   }
   done2++;
   baiProg(done2,readyMeas.length,isStyle?'Applying '+style.name:'Applying scene style',tSave);
   if(done2%5===0)await new Promise(r=>setTimeout(r,0));
  }
 };
 await Promise.all(Array.from({length:5},saveWorker));

 BAI.undo=Object.keys(prev).length?{prev}:null;
 BAI.flagged=flagged.map(f=>f.id);

 const totalSec=((performance.now()-tStart)/1000).toFixed(1);
 const sceneBits=Object.entries(scenes).map(([k,n])=>n+' '+k).join(', ');
 const parts=[];
 if(maskedCount)parts.push(maskedCount+' layered AI masks');
 if(bokehCount)parts.push(bokehCount+' portrait depth separation');
 if(groups)parts.push(groups+' shoot'+(groups===1?'':'s')+' kept consistent');
 if(sceneBits)parts.push('detected: '+sceneBits);
 if(cacheHits)parts.push(cacheHits+' cached');
 if(flagged.length)parts.push(flagged.length+' to double-check: '+flagged.slice(0,3).map(f=>baiName(f.id)+' ('+f.why[0]+')').join(', ')+(flagged.length>3?', ...':''));

 const label=isStyle?`${style.name} (${Math.round(intensity)}%)`:`Scene-Aware "My Style" (${Math.round(intensity)}%)`;
 bait.textContent=`Applied ${label} to ${applied} photo${applied===1?'':'s'} in ${totalSec}s${parts.length?' ('+parts.join('; ')+')':''}. Open any photo in Develop to inspect masks or press Undo last batch edit.${fails.length?' Problems: '+fails.join('; '):''}`;
}

