/* ShutterGlass client part 04/07: library. Classic script (not a module) on purpose: all parts share one global scope and run in this order. */
//ENDAUTOAI
const runAutoDenoise=()=>{const n=estNoise();if(!n){st.textContent='Open a photo first';return}
 const cl=x=>Math.max(0,Math.min(1,Math.round(x*100)/100));
 const p=PH.find(x=>x.id==curId),iso=(p&&p.iso)||0;
 const isoBoost=iso>=6400?.14:iso>=3200?.1:iso>=1600?.06:iso>=800?.03:0;
 V.dl=cl((2.35*n.y-.012)/.12+isoBoost);V.dc=cl((3.4*n.c-.008)/.13+isoBoost*.85);
 dnDirty=true;sync();draw();push();
 st.textContent='Auto noise reduction: luminance '+Math.round(V.dl*100)+', color '+Math.round(V.dc*100)+' (estimated noise '+(n.y*100).toFixed(2)+'%'+(iso?', ISO '+iso:'')+')'};
an2.onclick=()=>typeof runQuickAiAction==='function'?runQuickAiAction('Auto Denoise',runAutoDenoise):runAutoDenoise();
let CLIP=0;const clipT=()=>{CLIP=CLIP?0:1;clb.classList.toggle('on',!!CLIP);draw()};clb.onclick=clipT;
const SK_DATA=[
 {c:'Library',k:'0 – 5',d:'Set star rating (0 clears)'},
 {c:'Library',k:'P',d:'Flag photo as Picked'},
 {c:'Library',k:'X',d:'Flag photo as Rejected'},
 {c:'Library',k:'U',d:'Clear Pick / Reject flag'},
 {c:'Library',k:'Delete',d:'Delete photo from library'},
 {c:'Library',k:'Ctrl / Shift + Click',d:'Multi-select thumbnails'},
 {c:'Library',k:'Double-click',d:'Open photo in Develop'},
 {c:'Everywhere',k:'← / →',d:'Previous / next photo'},
 {c:'Everywhere',k:'?',d:'Toggle keyboard shortcuts'},
 {c:'Develop',k:'Ctrl+Z',d:'Undo last edit'},
 {c:'Develop',k:'Ctrl+Y / Ctrl+Shift+Z',d:'Redo edit'},
 {c:'Develop',k:'Y',d:'Toggle Before / After split'},
 {c:'Develop',k:'\\',d:'Hold / toggle Original Before view'},
 {c:'Develop',k:'J',d:'Toggle highlight & shadow clipping'},
 {c:'Develop',k:'Z',d:'Toggle 100% zoom'},
 {c:'Develop',k:'+ / - / Wheel',d:'Zoom in or out'},
 {c:'Develop',k:'Space + Drag',d:'Pan zoomed canvas'},
 {c:'Develop',k:'Shift+H',d:'Hide or show all glass panels'},
 {c:'Develop',k:'Shift+S',d:'Smart Selection (Circle, Lasso, Box, AI & Marks)'},
 {c:'Develop',k:'Double-click slider',d:'Reset slider to 0'},
 {c:'AI Chat',k:'Ctrl+K',d:'Focus AI Chat input'},
 {c:'AI Chat',k:'Enter',d:'Send AI Chat prompt'},
 {c:'AI Chat',k:'Esc',d:'Close modals or Export menu'}
];
let SK_CAT='All';
function skRender(){const q=(skq.value||'').trim().toLowerCase();const rows=SK_DATA.filter(x=>(SK_CAT=='All'||x.c==SK_CAT)&&(!q||x.k.toLowerCase().includes(q)||x.d.toLowerCase().includes(q)||x.c.toLowerCase().includes(q)));
 sklist.innerHTML=rows.length?rows.map(x=>`<div class=sk-item><div><span class=sk-cat>${x.c}</span><span>${x.d}</span></div><kbd>${x.k}</kbd></div>`).join(''):'<p class=muted>No matching shortcuts.</p>'}
function skOpen(e){
 if(e&&e.preventDefault)e.preventDefault();
 if(!sk)return;
 if(sk.open){try{sk.close()}catch(_){}return}
 skq.value='';SK_CAT='All';
 [...sktabs.children].forEach(b=>b.classList.toggle('on',b.dataset.c=='All'));
 skRender();
 try{if(!sk.open)sk.showModal()}catch(_){try{sk.setAttribute('open','')}catch(_){}}
 if(skc&&typeof skc.focus==='function')skc.focus({preventScroll:true});
}
sktabs.onclick=e=>{const b=e.target.closest('button');if(!b)return;SK_CAT=b.dataset.c;[...sktabs.children].forEach(x=>x.classList.toggle('on',x===b));skRender()};
skq.oninput=skRender;
hb.onclick=skOpen;
hb.addEventListener('click',()=>{window.__sgPopovers&&window.__sgPopovers.closeAll&&window.__sgPopovers.closeAll()});
skc.onclick=()=>sk.close();
if(sk&&!sk.__bdWired){sk.__bdWired=true;sk.addEventListener('click',e=>{if(e.target===sk)try{sk.close()}catch(_){}})}
addEventListener('keydown',e=>{const t=e.target;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()=='k'&&document.body.dataset.m=='dev'){e.preventDefault();cmi.focus();return}
 if(e.ctrlKey||e.metaKey||e.altKey||(/INPUT|SELECT|TEXTAREA/.test(t.tagName)&&t.type!='range'&&t.type!='checkbox'))return;
 if(e.key=='?'){e.preventDefault();sk.open?sk.close():skOpen()}else if((e.key=='j'||e.key=='J')&&document.body.dataset.m!='lib'){clipT()}});
//LIB
let PH=[],curId=null,selId=null,mod='lib',saveT=0,selSet=new Set();
window.__sgPopovers=window.__sgPopovers||(()=>{
 const closers=new Map();
 const closeAll=(except)=>{
  for(const [k,fn] of closers){if(k===except)continue;try{fn()}catch(_){}}
 };
 const register=(k,fn)=>{if(k&&typeof fn==='function')closers.set(k,fn)};
 window.addEventListener('keydown',(e)=>{if(e.key==='Escape')closeAll()},true);
 document.addEventListener('pointerdown',(e)=>{
  const t=e.target&&e.target.closest?e.target:null;
  if(t&&(t.closest('#top nav > button, #sg-top-sorter-btn, #sg-tab-academy, #hb')||!t.closest('.sg-popover, .lrc-menu, #stpro-dropdown, #sg-cmd-palette, .xpanel')))closeAll();
 },true);
 document.addEventListener('click',(e)=>{
  const t=e.target&&e.target.closest?e.target:null;
  if(t&&(t.closest('#top nav > button, #sg-top-sorter-btn, #sg-tab-academy, #hb')||!t.closest('.sg-popover, .lrc-menu, #stpro-dropdown, #sg-cmd-palette, .xpanel')))closeAll();
 },true);
 return{register,closeAll};
})();
function setMod(m){
 window.__sgPopovers&&window.__sgPopovers.closeAll&&window.__sgPopovers.closeAll();
 if(typeof window.__sgCancelPubOpen==='function')window.__sgCancelPubOpen();
 if(typeof window.closeActiveStudioModals==='function')window.closeActiveStudioModals();
 mod=m;document.body.dataset.m=m;tL.classList.toggle('on',m=='lib');tD.classList.toggle('on',m=='dev');
 const tp=document.getElementById('top');
 if(tp&&window.innerWidth>1024){document.documentElement.style.setProperty('--hh',tp.offsetHeight+'px')}
 if(m=='dev')draw();
 th.scrollTop=th.scrollLeft=0;
 if(!TH.full){TH.a=TH.b=-1}
 renderTh(false);
 if(m=='dev'&&curId)thReveal(curId);
 mark();
}
tL.onclick=()=>setMod('lib');tD.onclick=()=>{if(selId&&selId!=curId)openPhoto(selId);setMod('dev')};
function queueSave(){clearTimeout(saveT);saveT=setTimeout(()=>{if(curId)patch(curId,{edit:saveStr()},colOut())},600)}
async function patch(id,o,x){
 try{
  const r=await fetch('/photos/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(x?{...o,...x}:o)});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const p=PH.find(x=>x.id==id);if(p)Object.assign(p,o);refreshCls();mark();if(typeof window.LRC_DECORATE_THUMBS==='function')window.LRC_DECORATE_THUMBS();if(typeof st!=='undefined'&&st&&o){if('rating'in o)st.textContent=o.rating?`Rated ${p?p.filename:'photo'} ${o.rating}★.`:`Cleared rating on ${p?p.filename:'photo'}.`;else if('flag'in o)st.textContent=o.flag==='picked'?`Picked ${p?p.filename:'photo'}.`:o.flag==='rejected'?`Rejected ${p?p.filename:'photo'}.`:`Cleared flag on ${p?p.filename:'photo'}.`}window.dispatchEvent(new CustomEvent('sg:photo-patched',{detail:{id,patch:o}}));
 }catch(err){
  if(window.sgNotifyError)window.sgNotifyError({code:window.sgClassifyError?window.sgClassifyError(err&&err.message,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL',title:'Could not save photo changes',message:(err&&err.message)||'Failed to update photo metadata.',retryLabel:'Retry Save',onRetry:()=>patch(id,o,x)});
 }
}
const cls=p=>p.flag=='rejected'?'rj':p.flag=='picked'?'pk':'';
const badge=p=>{const b=[];if(p.grpn>1)b.push('\u00d7'+p.grpn+(p.best?' best':''));if(p.soft)b.push('soft');return b.length?'<b class=bd>'+b.join(' \u00b7 ')+'</b>':''};
const cellHTML=p=>`<span class=cell><img loading=lazy decoding=async src=/thumb/${p.id} alt="${String(p.filename||'').replace(/"/g,'&quot;')}" title="${String(p.filename||'').replace(/"/g,'&quot;')}${p.master?' (virtual copy)':''}" data-id=${p.id} class="${cls(p)}${p.master?' vc':''}" onclick="pick(${p.id},event)" ondblclick="openPhoto(${p.id});setMod('dev')" oncontextmenu="window.openPhotoContextMenu&&window.openPhotoContextMenu(${p.id},event)">${badge(p)}</span>`;
// Only the cells near the viewport are in the page; the rest are stood in for by padding, so a library of tens of thousands of photos stays light.
const TH={full:false,empty:false,a:-1,b:-1,raf:0,limit:240};
function thGeom(){const lib=mod=='lib',w=th.firstElementChild,cs=getComputedStyle(w||th),gap=parseFloat(cs.columnGap)||parseFloat(cs.gap)||12,pad=parseFloat(getComputedStyle(th).paddingLeft)||12;
 if(lib){const cols=Math.max(1,Math.floor((th.clientWidth-2*pad+gap)/(160+gap)));return{lib,cols,pitch:120+gap,pad,gap}}
 return{lib,cols:1,pitch:104+gap,pad,gap}}
const thWrap=(h,pt,pb,pl,pr)=>'<div class=thw style="padding:'+pt+'px '+pr+'px '+pb+'px '+pl+'px">'+h+'</div>';
function renderTh(force){const N=PH.length;
 const activeChip=typeof window.__sgGetActiveSortChip==='function'?window.__sgGetActiveSortChip():'all';
 const hasFilter=activeChip!=='all'||(typeof fr!=='undefined'&&fr&&fr.value!=='0')||(typeof ff!=='undefined'&&ff&&!!ff.value)||(typeof fq!=='undefined'&&fq&&!!fq.value.trim())||(typeof fx2!=='undefined'&&fx2&&!!fx2.value);
 if(N===0&&mod=='lib'){if(!TH.empty||force||hasFilter){TH.full=false;TH.empty=true;TH.a=TH.b=-1;th.innerHTML=hasFilter?`<div class="sg-lib-empty sg-lib-filtered"><div class="sg-le-icon"><svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg></div><h3>No Photos Match "${activeChip==='bw'?'B&amp;W':activeChip}" Filter</h3><p>None of the current catalog photos matched this filter. Reset the filter to view your full library.</p><div class="sg-le-actions"><button type="button" class="sg-le-pri" onclick="window.__sgResetSortChip&&window.__sgResetSortChip()">Show All Photos</button></div></div>`:`<div class="sg-lib-empty"><div class="sg-le-icon"><svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-6 6-2-2-5 5"/></svg></div><h3>Your Photorium Library is Empty</h3><p>Import photos from your device, load starter samples, or launch Gemini Studio to create and edit with AI.</p><div class="sg-le-actions"><button type="button" class="sg-le-pri" onclick="f.click()">+ Import Photos</button><button type="button" onclick="window.importSamplePhotos&&window.importSamplePhotos()">Load Starter Samples</button><button type="button" onclick="document.getElementById('gs-open-btn')?.click()">✦ Gemini Studio</button></div></div>`}mark();return}
 if(N<=TH.limit){if(!TH.full||TH.empty||force){TH.empty=false;th.innerHTML=thWrap(PH.map(cellHTML).join(''),0,0,0,0);TH.full=true;TH.a=TH.b=-1}mark();return}
 TH.empty=false;const g=thGeom();let a,b,rows=Math.ceil(N/g.cols);
 if(g.lib){const r0=Math.max(0,Math.floor((th.scrollTop-g.pad)/g.pitch)-2),r1=Math.min(rows-1,Math.ceil((th.scrollTop+Math.min(th.clientHeight,innerHeight))/g.pitch)+2);a=r0*g.cols;b=Math.min(N,(r1+1)*g.cols)}
 else{a=Math.max(0,Math.floor(th.scrollLeft/g.pitch)-12);b=Math.min(N,Math.ceil((th.scrollLeft+Math.min(th.clientWidth,innerWidth))/g.pitch)+12)}
 if(!force&&!TH.full&&a==TH.a&&b==TH.b)return;TH.full=false;TH.a=a;TH.b=b;
 const h=PH.slice(a,b).map(cellHTML).join('');
 th.innerHTML=g.lib?thWrap(h,Math.floor(a/g.cols)*g.pitch,Math.max(0,rows-Math.ceil(b/g.cols))*g.pitch,0,0):thWrap(h,0,0,a*g.pitch,(N-b)*g.pitch);
 mark();if(!TH.settle){TH.settle=requestAnimationFrame(()=>{TH.settle=0;renderTh()})}}
function thReveal(id){const i=PH.findIndex(p=>p.id==id);if(i<0)return;
 if(!TH.full){const g=thGeom();if(g.lib){const y=Math.floor(i/g.cols)*g.pitch+g.pad;if(y<th.scrollTop||y+120>th.scrollTop+th.clientHeight)th.scrollTop=Math.max(0,y-Math.min(th.clientHeight,innerHeight)/2)}else{const x=i*g.pitch;if(x<th.scrollLeft||x+104>th.scrollLeft+th.clientWidth)th.scrollLeft=Math.max(0,x-th.clientWidth/2)}renderTh()}
 const im=document.querySelector('#th img[data-id="'+id+'"]');if(im&&im.scrollIntoView)im.scrollIntoView({block:'nearest'})}
th.addEventListener('scroll',()=>{if(!TH.full&&!TH.raf)TH.raf=requestAnimationFrame(()=>{TH.raf=0;renderTh()})},{passive:true});
addEventListener('resize',()=>{if(!TH.full)renderTh(true)});
let _refreshSeq=0;
async function refresh(){
 const mySeq=++_refreshSeq;
 const qUrl='/photos?rating='+fr.value+'&flag='+ff.value+'&q='+encodeURIComponent(fq.value)+'&coll='+fc.value+'&sort='+so.value+'&f='+fx2.value+'&cam='+encodeURIComponent(fcam.value);
 let r=null,netErr=null;
 for(let attempt=0;attempt<2;attempt++){
  try{
   r=await fetch(qUrl);
   netErr=null;
   if(mySeq!==_refreshSeq)return;
   if(r.ok)break;
   if((r.status===423||r.status===503)&&attempt===0){await new Promise(res=>setTimeout(res,260));if(mySeq!==_refreshSeq)return;continue}
   break;
  }catch(err){
   netErr=err;
   if(mySeq!==_refreshSeq)return;
   if(attempt===0){await new Promise(res=>setTimeout(res,260));if(mySeq!==_refreshSeq)return}
  }
 }
 if(!r||!r.ok){
  const status=r?r.status:0;
  const msg=netErr?('Could not reach catalog server: '+(netErr.message||netErr)):('Server returned HTTP '+status+' while querying /photos.');
  if(window.sgNotifyError)window.sgNotifyError({code:status===423?'ERR_DB_LOCKED':(window.sgClassifyError?window.sgClassifyError(msg,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL'),title:'Could not load Library catalog',message:msg,retryLabel:'Retry Catalog',onRetry:()=>refresh()});
  PH=[];renderTh(true);return;
 }
 const data=await r.json();
 if(mySeq!==_refreshSeq)return;
 let nextPh=Array.isArray(data)?data:[];
 if(typeof window.__sgFilterRefreshPH==='function')nextPh=window.__sgFilterRefreshPH(nextPh);
 PH=nextPh;
 // Prune stale selected IDs that no longer exist in the catalog
 const liveIds=new Set(PH.map(x=>x.id));
 for(const sid of [...selSet]){if(!liveIds.has(sid))selSet.delete(sid)}
 if(selId&&!liveIds.has(selId))selId=PH.length?PH[0].id:null;
 renderTh(true);
}
function refreshCls(){const byId=new Map(PH.map(x=>[x.id,x]));document.querySelectorAll('#th img').forEach(i=>{const p=byId.get(+i.dataset.id);i.classList.remove('rj','pk');if(p&&cls(p))i.classList.add(cls(p))})}
function pick(id,ev){const isCompactMob=window.matchMedia&&window.matchMedia('(max-width: 1024px)').matches;
 if(mod=='lib'&&isCompactMob&&window.SG_MOBILE_SELECT){selSet.has(id)?selSet.delete(id):selSet.add(id);selId=id;mark();return}
 if(mod=='lib'&&ev&&(ev.ctrlKey||ev.metaKey)){if(!selSet.size&&selId)selSet.add(selId);selSet.has(id)?selSet.delete(id):selSet.add(id);selId=id}
 else if(mod=='lib'&&ev&&ev.shiftKey&&selId){const a=PH.findIndex(p=>p.id==selId),b=PH.findIndex(p=>p.id==id);selSet=new Set(PH.slice(Math.min(a,b),Math.max(a,b)+1).map(p=>p.id))}
 else{selSet=new Set([id]);selId=id}
 if(mod=='dev')openPhoto(id);else if(isCompactMob&&mod=='lib'){openPhoto(id);setMod('dev');return}
 mark()}
function getSelectedPhotoIds(){
 if(mod==='dev'&&curId&&!selSet.size)return [curId];
 if(selSet.size)return [...selSet];
 if(selId)return [selId];
 return [];
}
window.getSelectedPhotoIds=getSelectedPhotoIds;
function mark(){const id=mod=='lib'?selId:curId;const imgs=th.querySelectorAll('img');for(let k=0;k<imgs.length;k++){const i=imgs[k];const on=mod=='lib'&&selSet.size?selSet.has(+i.dataset.id):i.dataset.id==id;if(i.classList.contains('on')!==on)i.classList.toggle('on',on)}
 const selIds=getSelectedPhotoIds();
 const totalN=PH.length;
 bn.textContent=selIds.length>1?`${selIds.length} of ${totalN} photos selected`:selIds.length===1?`1 of ${totalN} photo selected · Right-click for actions`:(totalN?`${totalN} photos · Ctrl/Shift-click to multi-select`:'Import photos to begin.');
 const delBtn=document.getElementById('bdel');
 if(delBtn){delBtn.disabled=!selIds.length;delBtn.textContent=selIds.length>1?`Delete (${selIds.length})`:'Delete'}
 const p=PH.find(x=>x.id==id);if(document.activeElement!==kw)kw.value=p?p.keywords||'':'';rt.textContent=p?'\u2605'.repeat(p.rating)+'\u2606'.repeat(5-p.rating)+'  '+p.flag:''}
for(const _fEl of [fr,ff,fc,so,fx2,fcam]){if(_fEl){_fEl.dataset.selectedFilter=_fEl.value||'';_fEl.onchange=()=>{_fEl.dataset.selectedFilter=_fEl.value||'';const lbl=_fEl.options&&_fEl.selectedIndex>=0?_fEl.options[_fEl.selectedIndex].textContent:_fEl.value;if(typeof st!=='undefined'&&st)st.textContent='Filter/sort updated: '+(lbl||'All')+'.';const fn=typeof window.refresh==='function'?window.refresh:refresh;Promise.resolve(fn()).catch(()=>{});}}}
let qT=0;fq.oninput=()=>{clearTimeout(qT);qT=setTimeout(()=>{const fn=typeof window.refresh==='function'?window.refresh:refresh;Promise.resolve(fn()).catch(()=>{})},250)};
const J=(u,m,b)=>fetch(u,{method:m,headers:{'Content-Type':'application/json'},body:b&&JSON.stringify(b)});
async function loadColls(keepSel){const r=await fetch('/collections');if(!r.ok)return;const cs=await r.json(),prev=fc.value,pa=ac.value;
 if(!Array.isArray(cs))return;
 fc.innerHTML='<option value="">All photos</option>'+cs.map(c=>`<option value=${c.id}>${c.name.replace(/</g,'&lt;')} (${c.n})</option>`).join('');
 ac.innerHTML='<option value="">Choose...</option>'+cs.map(c=>`<option value=${c.id}>${c.name.replace(/</g,'&lt;')}</option>`).join('');
 if(keepSel!==false){fc.value=prev;ac.value=pa}if(fc.selectedIndex<0)fc.value=''}
nc.onclick=async()=>{const n=prompt('Collection name');if(!n||!n.trim())return;const r=await J('/collections','POST',{name:n});if(!r.ok){st.textContent='Could not create the collection';return}
 const j=await r.json();await loadColls();fc.value=j.id;refresh()};
dcl.onclick=async()=>{if(!fc.value){st.textContent='Choose a collection to delete first';return}if(!confirm('Delete this collection? The photos stay in the library.'))return;
 await J('/collections/'+fc.value,'DELETE');fc.value='';await loadColls(false);refresh()};
ac.onchange=async()=>{try{if(!ac.value)return;ac.dataset.selectedCollection=ac.value;let ids=typeof batchIds==='function'?batchIds():[];if(!ids.length&&selId)ids=[selId];if(!ids.length&&Array.isArray(PH)&&PH.length){ids=[PH[0].id];selId=PH[0].id;if(typeof mark==='function')mark();}if(!ids.length){st.textContent='Import or select a photo first';ac.value='';return}
 const res=await J('/collections/'+ac.value+'/photos','POST',{ids});if(res&&res.ok){const optTxt=ac.options[ac.selectedIndex]?.textContent||'collection';st.textContent=`Added ${ids.length} photo(s) to "${optTxt}".`;}ac.value='';await loadColls()}catch(_){st.textContent='Could not update collection.';ac.value=''}};
rmc.onclick=async()=>{if(!fc.value||!selId){st.textContent='Open a collection and select a photo first';return}
 await J('/collections/'+fc.value+'/photos/'+selId,'DELETE');await loadColls();refresh()};
kw.onchange=()=>{const id=selId;if(!id)return;patch(id,{keywords:kw.value.split(',').map(x=>x.trim()).filter(Boolean).join(', ')})};
loadColls();

// ===== Delete Confirmation Dialog, Context Menu, Info/EXIF Modal, Quick Preview & Rename =====
(()=>{
 const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 if(!document.getElementById('sg-lib-ux-css')){
  const cs=document.createElement('style');cs.id='sg-lib-ux-css';
  cs.textContent=`
   #sg-photo-ctx-menu{position:fixed;z-index:2147482500;min-width:228px;max-width:280px;background:rgba(16,20,31,.98);border:1px solid rgba(255,255,255,.15);border-radius:11px;padding:5px;box-shadow:0 18px 42px rgba(0,0,0,.62);font:12.5px/1.35 Inter,system-ui,-apple-system,sans-serif;color:#e2e8f0;backdrop-filter:blur(12px)}
   #sg-photo-ctx-menu[hidden]{display:none}
   .sg-ctx-it{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;background:transparent;border:0;color:inherit;text-align:left;padding:7px 10px;border-radius:7px;cursor:pointer;font-size:12.5px}
   .sg-ctx-it:hover,.sg-ctx-it:focus{background:rgba(61,214,255,.16);color:#fff;outline:none}
   .sg-ctx-it.danger{color:#ff9aa3}.sg-ctx-it.danger:hover{background:rgba(255,95,109,.2);color:#ffd1d5}
   .sg-ctx-it:disabled{opacity:.42;cursor:not-allowed}
   .sg-ctx-it kbd{font:500 10.5px/1 ui-monospace,Consolas,monospace;opacity:.6;border:0;background:transparent;padding:0}
   .sg-ctx-sep{height:1px;background:rgba(255,255,255,.1);margin:4px 6px}
   .sg-ctx-row{display:flex;gap:3px;padding:4px 8px;align-items:center;justify-content:space-between}
   .sg-ctx-mini{padding:3px 6px;border-radius:6px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#e2e8f0;font-size:11.5px;cursor:pointer}
   .sg-ctx-mini:hover{background:rgba(61,214,255,.22);border-color:rgba(61,214,255,.45)}
   #sg-delete-dlg,#sg-photo-info-dlg,#sg-rename-dlg{width:min(460px,92vw);padding:20px;border-radius:14px;border:1px solid rgba(255,255,255,.15);background:rgba(15,19,30,.98);color:#f1f5f9;box-shadow:0 24px 60px rgba(0,0,0,.7)}
   #sg-delete-dlg::backdrop,#sg-photo-info-dlg::backdrop,#sg-rename-dlg::backdrop,#sg-quick-prev::backdrop{background:rgba(4,7,15,.72);backdrop-filter:blur(5px)}
   .sg-dlg-opts{display:flex;flex-direction:column;gap:8px;margin:14px 0}
   .sg-dlg-opt{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);cursor:pointer;text-align:left;color:inherit}
   .sg-dlg-opt:hover{border-color:rgba(61,214,255,.45);background:rgba(61,214,255,.08)}
   .sg-dlg-opt.danger{border-color:rgba(255,95,109,.35)}.sg-dlg-opt.danger:hover{border-color:#ff5f6d;background:rgba(255,95,109,.15)}
   .sg-dlg-opt strong{display:block;font-size:13px;color:#fff}.sg-dlg-opt span{display:block;font-size:11.5px;color:#94a3b8;margin-top:2px}
   .sg-info-grid{display:grid;grid-template-columns:120px 1fr;gap:6px 10px;font-size:12px;margin:10px 0}
   .sg-info-grid dt{color:#94a3b8}.sg-info-grid dd{margin:0;word-break:break-word;color:#f1f5f9}
   #sg-quick-prev{max-width:94vw;max-height:92vh;padding:12px;border-radius:14px;border:1px solid rgba(255,255,255,.15);background:rgba(7,10,18,.97);color:#f1f5f9}
   #sg-quick-prev img{max-width:86vw;max-height:76vh;object-fit:contain;display:block;margin:0 auto;border-radius:8px;background:#000}
  `;
  document.head.appendChild(cs);
 }

 const menu=document.createElement('div');
 menu.id='sg-photo-ctx-menu';
 menu.hidden=true;
 menu.setAttribute('role','menu');
 document.body.appendChild(menu);

 function closeCtxMenu(){menu.hidden=true;menu.innerHTML=''}
 window.__sgPopovers&&window.__sgPopovers.register&&window.__sgPopovers.register('photoCtx',closeCtxMenu);
 document.addEventListener('click',e=>{if(!menu.hidden&&!menu.contains(e.target))closeCtxMenu()});
 document.addEventListener('scroll',()=>closeCtxMenu(),true);
 window.addEventListener('resize',()=>closeCtxMenu());

 async function executeDelete(ids,mode){
  let r,j={};
  try{
   r=await fetch('/photos/delete-batch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids,mode})});
   j=await r.json().catch(()=>({}));
  }catch(err){
   const em=(err&&err.message)||'Delete request failed';
   if(window.sgNotifyError)window.sgNotifyError({code:'ERR_DELETE_FAILED',message:em,retryLabel:'Retry Delete',onRetry:()=>executeDelete(ids,mode)});
   st.textContent='Delete issue: '+em;
   return;
  }
  if(!r.ok||!j.ok){
   const em=(j.fileErrors&&j.fileErrors.join('; '))||j.error||('HTTP '+r.status);
   if(window.sgNotifyError)window.sgNotifyError({code:j.code||'ERR_DELETE_FAILED',message:em,retryLabel:'Retry Delete',onRetry:()=>executeDelete(ids,mode)});
   st.textContent='Delete issue: '+em;
  }
  if(mode==='trash'&&Array.isArray(j.filePathsForTrash)&&j.filePathsForTrash.length){
   if(window.__PHOTORIUM_DESKTOP__&&typeof window.__PHOTORIUM_DESKTOP__.trashFiles==='function'){
    const trashAction=async()=>{
     const tr=await window.__PHOTORIUM_DESKTOP__.trashFiles(j.filePathsForTrash);
     if(!tr||!tr.ok){
      if(window.sgNotifyError)window.sgNotifyError({code:'ERR_DELETE_FAILED',title:'Could not move all files to Trash',message:'Removed from library, but some files could not be moved to Recycle Bin/Trash.',retryLabel:'Retry Trash Move',onRetry:trashAction});
      return false;
     }
     return true;
    };
    await trashAction();
   }
  }
  const delSet=new Set(j.deletedIds||ids);
  if(delSet.has(curId)){curId=null;loaded=false}
  for(const d of delSet)selSet.delete(d);
  if(delSet.has(selId))selId=null;
  await refresh();
  if(typeof loadColls==='function')loadColls().catch(()=>{});
  st.textContent=`Removed ${(j.deletedIds||ids).length} photo(s) (${mode==='library'?'from Library only':mode==='trash'?'moved to Trash':'deleted permanently'}).`;
 }

 window.openDeletePhotosDialog=function openDeletePhotosDialog(targetIds){
  const ids=(Array.isArray(targetIds)&&targetIds.length?targetIds:getSelectedPhotoIds()).filter(Boolean);
  if(!ids.length){st.textContent='Select one or more photos to delete.';return}
  closeCtxMenu();
  const hasDesktopTrash=Boolean(window.__PHOTORIUM_DESKTOP__&&typeof window.__PHOTORIUM_DESKTOP__.trashFiles==='function');
  let dlg=document.getElementById('sg-delete-dlg');
  if(!dlg){dlg=document.createElement('dialog');dlg.id='sg-delete-dlg';document.body.appendChild(dlg)}
  const n=ids.length;
  const first=PH.find(x=>x.id==ids[0]);
  const title=n===1?`Delete "${first?.filename||'photo'}"?`:`Delete ${n} selected photos?`;
  dlg.innerHTML=`
   <h3 style="margin:0 0 6px;font-size:16px">${esc(title)}</h3>
   <p style="margin:0;font-size:12px;color:#94a3b8">Choose how you want to remove ${n===1?'this photo':'these photos'}. Virtual copies belonging to a master photo are removed with it.</p>
   <div class="sg-dlg-opts">
    <button type="button" class="sg-dlg-opt" data-mode="library">
     <div><strong>Remove from Library only</strong><span>Keeps original files safely on disk. You can re-import them anytime.</span></div>
    </button>
    <button type="button" class="sg-dlg-opt" data-mode="trash" ${hasDesktopTrash?'':'disabled style="opacity:.48;cursor:not-allowed"'}>
     <div><strong>Move to ${/Mac/i.test(navigator.platform||'')?'Trash':'Recycle Bin'}</strong><span>${hasDesktopTrash?'Removes from Photorium and moves the source files to your OS Trash / Recycle Bin.':'Available in the Desktop app (Windows, macOS, Linux). Use Remove from Library on Web.'}</span></div>
    </button>
    <button type="button" class="sg-dlg-opt danger" data-mode="permanent">
     <div><strong>Delete permanently</strong><span>Warning: Removes from Library and permanently deletes the stored original files. This cannot be undone.</span></div>
    </button>
   </div>
   <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" id="sg-del-cancel">Cancel</button></div>
  `;
  dlg.querySelector('#sg-del-cancel').onclick=()=>dlg.close();
  dlg.querySelectorAll('.sg-dlg-opt[data-mode]').forEach(btn=>{
   btn.onclick=async()=>{
    const mode=btn.dataset.mode;
    dlg.close();
    await executeDelete(ids,mode);
   };
  });
  try{if(!dlg.open)dlg.showModal()}catch(_){dlg.setAttribute('open','')}
 };

 window.openRenamePhotoDialog=function openRenamePhotoDialog(id){
  const p=PH.find(x=>x.id==id);if(!p)return;
  let dlg=document.getElementById('sg-rename-dlg');
  if(!dlg){dlg=document.createElement('dialog');dlg.id='sg-rename-dlg';document.body.appendChild(dlg)}
  dlg.innerHTML=`
   <h3 style="margin:0 0 8px;font-size:15px">Rename photo</h3>
   <input type="text" id="sg-ren-in" value="${esc(p.filename||'')}" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.35);color:#fff;font-size:13px">
   <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">
    <button type="button" id="sg-ren-cx">Cancel</button>
    <button type="button" id="sg-ren-ok" style="background:rgba(61,214,255,.22);border-color:rgba(61,214,255,.5);color:#fff;font-weight:700">Save Name</button>
   </div>`;
  const inp=dlg.querySelector('#sg-ren-in');
  dlg.querySelector('#sg-ren-cx').onclick=()=>dlg.close();
  const save=async()=>{
   const name=(inp.value||'').trim();if(!name)return;
   try{
    const r=await fetch('/photos/'+id+'/rename',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({filename:name})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok||!j.ok){if(window.sgNotifyError)window.sgNotifyError({code:j.code||'ERR_APP_INTERNAL',message:j.error||'Rename failed',retryLabel:'Retry Rename',onRetry:save});return false}
    dlg.close();await refresh();st.textContent='Renamed photo to "'+j.filename+'".';
    return true;
   }catch(err){
    if(window.sgNotifyError)window.sgNotifyError({code:'ERR_APP_INTERNAL',message:(err&&err.message)||'Rename failed',retryLabel:'Retry Rename',onRetry:save});
    return false;
   }
  };
  dlg.querySelector('#sg-ren-ok').onclick=save;
  inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save()}};
  try{if(!dlg.open)dlg.showModal()}catch(_){dlg.setAttribute('open','')}
  setTimeout(()=>{inp.focus();inp.select()},20);
 };

 window.openPhotoInfoDialog=async function openPhotoInfoDialog(id){
  let dlg=document.getElementById('sg-photo-info-dlg');
  if(!dlg){dlg=document.createElement('dialog');dlg.id='sg-photo-info-dlg';document.body.appendChild(dlg)}
  let r=null,info=null;
  try{
   r=await fetch('/photos/'+id+'/info');
   info=await r.json().catch(()=>null);
  }catch(_){}
  if(!r||!r.ok||!info){if(window.sgNotifyError)window.sgNotifyError({code:'ERR_FILE_NOT_FOUND',message:'Could not load photo metadata.',retryLabel:'Retry Info',onRetry:()=>openPhotoInfoDialog(id)});return}
  const sz=info.fileSize?(info.fileSize>=1048576?(info.fileSize/1048576).toFixed(2)+' MB':Math.round(info.fileSize/1024)+' KB'):'Unknown';
  const exp=[info.focal?info.focal+' mm':'',info.fnum?'f/'+info.fnum:'',info.shutter?('1/'+Math.round(1/info.shutter)+'s'):'',info.iso?'ISO '+info.iso:''].filter(Boolean).join(' · ')||'—';
  dlg.innerHTML=`
   <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
    <h3 style="margin:0;font-size:15px">Photo Info &amp; EXIF</h3>
    <button type="button" id="sg-inf-x" aria-label="Close">&times;</button>
   </div>
   <dl class="sg-info-grid">
    <dt>Filename</dt><dd>${esc(info.filename)}</dd>
    <dt>Format</dt><dd>${esc(String(info.ext||'').toUpperCase())}${info.isRaw?' (RAW)':''}</dd>
    <dt>File size</dt><dd>${esc(sz)} ${info.existsOnDisk?'':'(missing on disk)'}</dd>
    <dt>Captured</dt><dd>${esc(info.taken||'—')}</dd>
    <dt>Camera</dt><dd>${esc(info.camera||'—')}</dd>
    <dt>Lens</dt><dd>${esc(info.lens||'—')}</dd>
    <dt>Exposure</dt><dd>${esc(exp)}</dd>
    <dt>Rating / Flag</dt><dd>${'★'.repeat(info.rating||0)}${'☆'.repeat(5-(info.rating||0))} · ${esc(info.flag||'none')}</dd>
    <dt>Virtual copies</dt><dd>${info.virtualCopies||0}</dd>
    <dt>Disk path</dt><dd>${esc(info.diskPath)}</dd>
   </dl>
   <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">
    <button type="button" id="sg-inf-cp">Copy Path</button>
    <button type="button" id="sg-inf-cl">Close</button>
   </div>`;
  dlg.querySelector('#sg-inf-x').onclick=()=>dlg.close();
  dlg.querySelector('#sg-inf-cl').onclick=()=>dlg.close();
  dlg.querySelector('#sg-inf-cp').onclick=async ev=>{
   const ok=window.sgCopyText?await window.sgCopyText(info.diskPath):false;
   ev.target.textContent=ok?'Copied!':'Failed';setTimeout(()=>{ev.target.textContent='Copy Path'},1500);
  };
  try{if(!dlg.open)dlg.showModal()}catch(_){dlg.setAttribute('open','')}
 };

 window.openQuickPreview=function openQuickPreview(id){
  const p=PH.find(x=>x.id==id);if(!p)return;
  let dlg=document.getElementById('sg-quick-prev');
  if(!dlg){dlg=document.createElement('dialog');dlg.id='sg-quick-prev';document.body.appendChild(dlg)}
  dlg.innerHTML=`
   <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px">
    <b style="font-size:13px">${esc(p.filename)}</b>
    <div style="display:flex;gap:6px">
     <button type="button" id="sg-qp-dev">Open in Develop</button>
     <button type="button" id="sg-qp-cl">Close (Space/Esc)</button>
    </div>
   </div>
   <img src="/thumb/${p.id}" alt="${esc(p.filename)}">
   <div style="text-align:center;font-size:11.5px;color:#94a3b8;margin-top:6px">${'★'.repeat(p.rating||0)}${'☆'.repeat(5-(p.rating||0))} · ${esc(p.flag||'none')} · Use ← / → to browse</div>`;
  dlg.querySelector('#sg-qp-cl').onclick=()=>dlg.close();
  dlg.querySelector('#sg-qp-dev').onclick=()=>{dlg.close();openPhoto(p.id);setMod('dev')};
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
  try{if(!dlg.open)dlg.showModal()}catch(_){dlg.setAttribute('open','')}
 };

 window.openPhotoContextMenu=function openPhotoContextMenu(id,ev){
  if(ev){ev.preventDefault();ev.stopPropagation()}
  if(!selSet.has(id)){selSet=new Set([id]);selId=id;mark()}
  const ids=getSelectedPhotoIds();
  const n=ids.length||1;
  const p=PH.find(x=>x.id==id);
  const canReveal=Boolean(window.__PHOTORIUM_DESKTOP__&&typeof window.__PHOTORIUM_DESKTOP__.revealInFolder==='function');
  menu.innerHTML=`
   <button type="button" class="sg-ctx-it" data-act="open">Open in Develop <kbd>Enter</kbd></button>
   <button type="button" class="sg-ctx-it" data-act="preview">Quick Preview <kbd>Space</kbd></button>
   <div class="sg-ctx-sep"></div>
   <button type="button" class="sg-ctx-it" data-act="selall">Select All <kbd>Ctrl+A</kbd></button>
   <button type="button" class="sg-ctx-it" data-act="desel">Deselect <kbd>Esc</kbd></button>
   <div class="sg-ctx-sep"></div>
   <div class="sg-ctx-row" aria-label="Rate photo">
    ${[0,1,2,3,4,5].map(r=>`<button type="button" class="sg-ctx-mini" data-rate="${r}" title="${r?r+' stars':'Clear rating'}">${r?r+'★':'0'}</button>`).join('')}
   </div>
   <div class="sg-ctx-row" aria-label="Flag photo">
    <button type="button" class="sg-ctx-mini" data-flag="picked" style="flex:1">Pick (P)</button>
    <button type="button" class="sg-ctx-mini" data-flag="rejected" style="flex:1">Reject (X)</button>
    <button type="button" class="sg-ctx-mini" data-flag="none" style="flex:1">Clear</button>
   </div>
   <div class="sg-ctx-sep"></div>
   <button type="button" class="sg-ctx-it" data-act="rename" ${n>1?'disabled':''}>Rename...</button>
   <button type="button" class="sg-ctx-it" data-act="vcopy">Duplicate (Virtual Copy)</button>
   <button type="button" class="sg-ctx-it" data-act="export">Export ${n>1?`(${n})`:'Selected'}</button>
   <button type="button" class="sg-ctx-it" data-act="info" ${n>1?'disabled':''}>View Info / EXIF Metadata</button>
   <button type="button" class="sg-ctx-it" data-act="copypath" ${n>1?'disabled':''}>Copy File Path</button>
   <button type="button" class="sg-ctx-it" data-act="reveal" ${canReveal&&n===1?'':'disabled'}>Reveal in ${/Mac/i.test(navigator.platform||'')?'Finder':'Explorer'}</button>
   <div class="sg-ctx-sep"></div>
   <button type="button" class="sg-ctx-it danger" data-act="delete">Delete / Remove ${n>1?`(${n})`:''}... <kbd>Del</kbd></button>
  `;
  menu.hidden=false;
  const x=(ev&&ev.clientX)||120,y=(ev&&ev.clientY)||120;
  const mw=menu.offsetWidth||240,mh=menu.offsetHeight||360;
  menu.style.left=Math.max(8,Math.min(x,window.innerWidth-mw-8))+'px';
  menu.style.top=Math.max(8,Math.min(y,window.innerHeight-mh-8))+'px';

  menu.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>{
   const r=+b.dataset.rate;ids.forEach(i=>patch(i,{rating:r}));closeCtxMenu();
  });
  menu.querySelectorAll('[data-flag]').forEach(b=>b.onclick=()=>{
   const fl=b.dataset.flag;ids.forEach(i=>patch(i,{flag:fl}));closeCtxMenu();
  });
  menu.querySelectorAll('[data-act]').forEach(b=>b.onclick=async()=>{
   const act=b.dataset.act;closeCtxMenu();
   if(act==='open'){openPhoto(id);setMod('dev')}
   else if(act==='preview'){window.openQuickPreview(id)}
   else if(act==='selall'){selSet=new Set(PH.map(x=>x.id));mark()}
   else if(act==='desel'){selSet.clear();selId=null;mark()}
   else if(act==='rename'){window.openRenamePhotoDialog(id)}
   else if(act==='vcopy'){
    const runVcopy=async()=>{
     let okN=0;
     for(const i of ids){
      const vr=await fetch('/photos/'+i+'/vcopy',{method:'POST'});
      if(!vr.ok)throw new Error('Could not create virtual copy (HTTP '+vr.status+')');
      okN++;
     }
     await refresh();st.textContent=`Created ${okN} virtual cop${okN===1?'y':'ies'}.`;
    };
    runVcopy().catch(err=>{
     if(window.sgNotifyError)window.sgNotifyError({code:'ERR_APP_INTERNAL',title:'Virtual copy failed',message:(err&&err.message)||'Could not create virtual copy.',retryLabel:'Retry Copy',onRetry:runVcopy});
    });
   }else if(act==='export'){if(typeof exportBatch==='function')exportBatch(ids,'Select photos first')}
   else if(act==='info'){window.openPhotoInfoDialog(id)}
   else if(act==='copypath'){
    const r=await fetch('/photos/'+id+'/info');const info=await r.json().catch(()=>null);
    if(info&&info.diskPath&&window.sgCopyText){await window.sgCopyText(info.diskPath);st.textContent='Copied path: '+info.diskPath}
   }else if(act==='reveal'){
    const r=await fetch('/photos/'+id+'/info');const info=await r.json().catch(()=>null);
    if(info&&info.diskPath&&window.__PHOTORIUM_DESKTOP__?.revealInFolder){
     const rv=await window.__PHOTORIUM_DESKTOP__.revealInFolder(info.diskPath);
     if(!rv||!rv.ok)st.textContent=rv?.error||'Could not reveal file.';
    }
   }else if(act==='delete'){window.openDeletePhotosDialog(ids)}
  });
 };

 // Touch long-press (500ms) for Android / mobile context menu
 let lpTimer=0,lpStartX=0,lpStartY=0;
 th.addEventListener('touchstart',e=>{
  const img=e.target&&e.target.closest?e.target.closest('img[data-id]'):null;
  if(!img||e.touches.length!==1)return;
  const t=e.touches[0];lpStartX=t.clientX;lpStartY=t.clientY;
  const pid=+img.dataset.id;
  clearTimeout(lpTimer);
  lpTimer=setTimeout(()=>{window.openPhotoContextMenu(pid,{clientX:lpStartX,clientY:lpStartY,preventDefault(){},stopPropagation(){}})},500);
 },{passive:true});
 th.addEventListener('touchmove',e=>{if(!lpTimer)return;const t=e.touches[0];if(!t||Math.hypot(t.clientX-lpStartX,t.clientY-lpStartY)>12){clearTimeout(lpTimer);lpTimer=0}},{passive:true});
 th.addEventListener('touchend',()=>{clearTimeout(lpTimer);lpTimer=0},{passive:true});

 // Wire sidebar Delete / Deselect / Show All buttons
 const bDel=document.getElementById('bdel');
 if(bDel)bDel.onclick=()=>window.openDeletePhotosDialog(getSelectedPhotoIds());
 const bDes=document.getElementById('bdesel');
 if(bDes)bDes.onclick=()=>{selSet.clear();selId=null;mark()};
 const bAll=document.getElementById('bshowall');
 if(bAll)bAll.onclick=async()=>{
  if(typeof window.__sgResetSortChip==='function'){await window.__sgResetSortChip(false)}
  else{fr.value='0';ff.value='';fq.value='';fc.value='';fx2.value='';fcam.value='';await refresh()}
  st.textContent='Showing all photos (filters cleared).';
 };
})();

addEventListener('keydown',e=>{
 const t=e.target;
 const inField=t&&/INPUT|SELECT|TEXTAREA/.test(t.tagName)&&t.type!='range'&&t.type!='checkbox';
 if(inField)return;
 const anyDlgOpen=Boolean(document.querySelector('dialog[open]'));
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'&&mod==='lib'&&!anyDlgOpen){
  e.preventDefault();selSet=new Set(PH.map(p=>p.id));if(!selId&&PH.length)selId=PH[0].id;mark();return;
 }
 if(e.key==='Escape'){
  const m=document.getElementById('sg-photo-ctx-menu');
  if(m&&!m.hidden){m.hidden=true;return}
  if(!anyDlgOpen&&mod==='lib'&&selSet.size>0){selSet.clear();selId=null;mark()}
  return;
 }
 if(anyDlgOpen){
  const qp=document.getElementById('sg-quick-prev');
  if(qp&&qp.open&&(e.key===' '||e.key==='Escape')){e.preventDefault();qp.close()}
  return;
 }
 const id=mod=='lib'?selId:curId;
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(mod==='lib'&&PH.length&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
  e.preventDefault();
  const idx=Math.max(0,PH.findIndex(x=>x.id==selId));
  const cols=Math.max(1,(thGeom&&thGeom().cols)||4);
  let next=idx;
  if(e.key==='ArrowLeft')next=Math.max(0,idx-1);
  else if(e.key==='ArrowRight')next=Math.min(PH.length-1,idx+1);
  else if(e.key==='ArrowUp')next=Math.max(0,idx-cols);
  else if(e.key==='ArrowDown')next=Math.min(PH.length-1,idx+cols);
  selId=PH[next].id;selSet=new Set([selId]);thReveal(selId);mark();return;
 }
 if(!id)return;
 if('012345'.includes(e.key)&&e.key.length==1)tgt().forEach(i=>patch(i,{rating:+e.key}));
 else if(e.key=='p'||e.key=='P')tgt().forEach(i=>patch(i,{flag:'picked'}));
 else if(e.key=='x'||e.key=='X')tgt().forEach(i=>patch(i,{flag:'rejected'}));
 else if(e.key=='u'||e.key=='U')tgt().forEach(i=>patch(i,{flag:'none'}));
 else if(e.key==='Enter'&&mod==='lib'){e.preventDefault();openPhoto(id);setMod('dev')}
 else if(e.key===' '&&mod==='lib'){e.preventDefault();window.openQuickPreview&&window.openQuickPreview(id)}
 else if(e.key==='Delete'||e.key==='Backspace'){
  e.preventDefault();
  window.openDeletePhotosDialog&&window.openDeletePhotosDialog(getSelectedPhotoIds());
 }
});
refresh().then(()=>{if(!PH.length)st.textContent='Import photos to begin.'});

// export options: metadata + watermark + size (saved in this browser)
const XD={tpl:'{name}-edited',q:95,long:0,ar:0,sharp:0,spd:'balanced',meta:'all',creator:'',copyright:'',kw:0,wm:0,type:'text',text:'(c) Your name',size:20,op:60,pos:'br',mg:3,shadow:1};
try{Object.assign(XD,JSON.parse(localStorage.getItem('studio.export')||'{}'))}catch(_){}
let WMI=null;
const XB=[['xq','q','n'],['xnt','tpl','s'],['xr','long','n'],['xspd','spd','s'],['xm','meta','s'],['xa','creator','s'],['xc','copyright','s'],['xk','kw','b'],['xw','wm','b'],['xt','type','s'],['xs','text','s'],['xz','size','n'],['xo','op','n'],['xp','pos','s'],['xg','mg','n'],['xh','shadow','b']];
function xsync(){for(const [i,k,t] of XB){const el=document.getElementById(i);if(!el)continue;if(t=='b')el.checked=!!XD[k];else if(document.activeElement!==el)el.value=XD[k];
  if(el.type=='range'){el.style.setProperty('--p',((el.value-el.min)/(el.max-el.min)*100)+'%');const o=document.getElementById(i+'o');if(o)o.value=el.value+(i=='xq'?'':i=='xg'?' %':' %')}}
 xtl.style.display=XD.type=='text'?'':'none';xil.style.display=XD.type=='image'?'':'none'}
for(const [i,k,t] of XB){const el=document.getElementById(i);if(!el)continue;el.addEventListener(t=='b'||el.tagName=='SELECT'?'change':'input',()=>{XD[k]=t=='b'?(el.checked?1:0):t=='n'?(+el.value||0):el.value;try{localStorage.setItem('studio.export',JSON.stringify(XD))}catch(_){}xsync();xprev()})}
function drawWM(ctx,w,h){if(!XD.wm)return;const tw=Math.max(1,w*XD.size/100),m=Math.min(w,h)*XD.mg/100;let bw=tw,bh,paint;
 if(XD.type=='image'){if(!WMI)return;bh=tw*WMI.height/WMI.width;paint=(x,y)=>ctx.drawImage(WMI,x,y,bw,bh)}
 else{const t=(XD.text||'').trim();if(!t)return;ctx.save();ctx.font='600 100px Inter, system-ui, sans-serif';const mt=ctx.measureText(t);ctx.restore();
  const f=100*tw/Math.max(mt.width,1),asc=mt.actualBoundingBoxAscent*f/100,desc=mt.actualBoundingBoxDescent*f/100;bh=asc+desc;
  paint=(x,y)=>{ctx.font='600 '+f+'px Inter, system-ui, sans-serif';ctx.textBaseline='alphabetic';ctx.fillStyle='#fff';
   if(XD.shadow){ctx.shadowColor='rgba(0,0,0,.65)';ctx.shadowBlur=f*.12;ctx.shadowOffsetY=f*.03}ctx.fillText(t,x,y+asc)}}
 const p=XD.pos,x=p[1]=='l'?m:p[1]=='c'?(w-bw)/2:w-bw-m,y=p[0]=='t'?m:p[0]=='m'?(h-bh)/2:h-bh-m;
 ctx.save();ctx.globalAlpha=XD.op/100;paint(x,y);ctx.restore()}
function xprev(){const ok=typeof loaded!='undefined'&&loaded&&c.width>1;xv.width=280;xv.height=ok?Math.max(60,Math.min(400,Math.round(280*c.height/c.width))):190;
 const k=xv.getContext('2d');k.clearRect(0,0,xv.width,xv.height);
 if(ok){const sp0=SPL;SPL=0;draw();k.drawImage(c,0,0,xv.width,xv.height);SPL=sp0;draw()}else{k.fillStyle='#6b7a8c';k.fillRect(0,0,xv.width,xv.height)}drawWM(k,xv.width,xv.height)}
xv.onclick=xprev;xd.addEventListener('toggle',xprev);
/* outside-click / Esc closing for the export panel is handled where the panel is floated (end of file) */

async function xloadWM(){try{const r=await fetch('/watermark?t='+Date.now());if(!r.ok||r.status===204){WMI=null;xin.textContent='No image uploaded yet';xprev();return}
  const u=URL.createObjectURL(await r.blob());await new Promise((ok,no)=>{const im=new Image();im.onload=()=>{WMI=im;URL.revokeObjectURL(u);ok()};im.onerror=no;im.src=u});xin.textContent=WMI.width+' x '+WMI.height+' px'}
 catch(_){WMI=null}xprev()}
xi.onchange=async()=>{const f=xi.files[0];if(!f)return;const r=await fetch('/watermark',{method:'POST',body:f});xi.value='';
 if(!r.ok){let m='';try{m=(await r.json()).error}catch(_){}st.textContent=m||'Could not upload that image';return}await xloadWM()};
xid.onclick=async()=>{await fetch('/watermark',{method:'DELETE'});await xloadWM()};
xsync();xloadWM();

// full-size export: server sends linear 16-bit RGB, Worker builds IEEE-754 float16/float32 LUT buffer, WebGL renders in reused tiles, OffscreenCanvas encodes JPEG
const tick=()=>new Promise(r=>setTimeout(r));
const EXP_MK_CANVAS=(w,h)=>{if(typeof OffscreenCanvas!=='undefined'&&typeof OffscreenCanvas.prototype.convertToBlob==='function')return new OffscreenCanvas(w,h);
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv};
const EXP_TO_BLOB=async(cv,q)=>typeof cv.convertToBlob==='function'?await cv.convertToBlob({type:'image/jpeg',quality:q}):await new Promise(r=>cv.toBlob(r,'image/jpeg',q));
const EXP_TILE_CACHE={px8:null,ims:new Map()};
const EXP_UNPACK=(()=>{
 let w=null,url=null,seq=0;const pend=new Map();
 const src=`
 const _f32=new Float32Array(1),_u32=new Uint32Array(_f32.buffer);
 function f32ToF16(val){
  _f32[0]=val;const x=_u32[0],sign=(x>>>16)&0x8000,mant=x&0x7fffff;let exp=(x>>>23)&0xff;
  if(exp===0)return sign;if(exp===255)return sign|(mant?0x7e00:0x7c00);exp-=127;
  if(exp<-24)return sign;if(exp<-14){return sign|((mant|0x800000)>>>((-14-exp)+13))}
  if(exp>15)return sign|0x7c00;let h=sign|((exp+15)<<10)|(mant>>>13);const rem=mant&0x1fff;
  if(rem>0x1000||(rem===0x1000&&(h&1)))h++;return h;
 }
 const LUT_F16=new Uint16Array(65536),LUT_F32=new Float32Array(65536);
 for(let i=0;i<65536;i++){const v=i/65535;LUT_F32[i]=v;LUT_F16[i]=f32ToF16(v)}
 onmessage=e=>{
  const {id,buf,useHalf}=e.data;
  try{
   const [width,height]=new Uint32Array(buf,0,2),d=new Uint16Array(buf,8),n=width*height;
   if(useHalf){
    const out=new Uint16Array(n*4),L=LUT_F16;
    for(let i=0,k=0,j=0;i<n;i++){out[j++]=L[d[k++]];out[j++]=L[d[k++]];out[j++]=L[d[k++]];out[j++]=0x3C00}
    postMessage({id,w:width,h:height,isHalf:true,rgbaBuf:out.buffer},[out.buffer]);
   }else{
    const out=new Float32Array(n*4),L=LUT_F32;
    for(let i=0,k=0,j=0;i<n;i++){out[j++]=L[d[k++]];out[j++]=L[d[k++]];out[j++]=L[d[k++]];out[j++]=1}
    postMessage({id,w:width,h:height,isHalf:false,rgbaBuf:out.buffer},[out.buffer]);
   }
  }catch(err){postMessage({id,err:String(err&&err.message||err)})}
 };`;
 function ensure(){
  if(typeof Worker==='undefined')return null;
  if(!w){
   url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
   w=new Worker(url);
   w.onmessage=ev=>{const p=pend.get(ev.data.id);if(!p)return;pend.delete(ev.data.id);if(ev.data.err)p.rej(new Error(ev.data.err));else p.res(ev.data)};
   w.onerror=ev=>{for(const p of pend.values())p.rej(new Error(ev.message||'Unpack worker error'));pend.clear()};
  }
  return w;
 }
 function syncFallback(buf,useHalf){
  const [width,height]=new Uint32Array(buf,0,2),d=new Uint16Array(buf,8),n=width*height;
  const out=new Float32Array(n*4);for(let i=0,k=0,j=0;i<n;i++){out[j++]=d[k++]/65535;out[j++]=d[k++]/65535;out[j++]=d[k++]/65535;out[j++]=1}
  return{w:width,h:height,isHalf:false,rgbaBuf:out.buffer};
 }
 return async function(buf,useHalf){
  const wk=ensure();if(!wk)return syncFallback(buf,useHalf);
  const id=++seq;
  return await new Promise((res,rej)=>{pend.set(id,{res,rej});try{wk.postMessage({id,buf,useHalf},[buf])}catch(err){pend.delete(id);rej(err)}});
 };
})();

function expDecodeUrl(id,vOverride){
 const v=vOverride||V,spd=(XD.spd||'balanced'),LE0=+XD.long||0;
 let fastM=0;
 if(LE0>0&&spd!=='max'){
  const kx=Math.max(.05,1-(v.cl||0)-(v.cr||0)),ky=Math.max(.05,1-(v.ct||0)-(v.cb||0));
  let m=Math.min(kx,ky);
  if(id==curId&&typeof loaded!='undefined'&&loaded&&W>0&&H>0){m=W>=H?Math.max(kx,(H/W)*ky):Math.max((W/H)*kx,ky)}
  fastM=Math.min(6000,Math.max(Math.min(400,LE0),Math.ceil(LE0/Math.max(.05,m))+2));
 }
 return (fastM?'/decode/'+id+'?max='+fastM:'/decode/'+id+'?full=1')+'&quality='+spd+(typeof rawLookQ=='function'?rawLookQ():'');
}
async function packBFor(ms,tw,th){
 const bw0=Math.max(1,tw>>1),bh0=Math.max(1,th>>1),d=new Uint8Array(bw0*bh0*4);
 const brs=ms.slice(0,4).map((m,i)=>({m,i})).filter(x=>x.m&&x.m.t=='br');
 if(brs.length){
  const cv=EXP_MK_CANVAS(bw0,bh0),ctx=cv.getContext('2d');
  for(const {m,i} of brs){
   ctx.clearRect(0,0,bw0,bh0);
   if(m.ai){await new Promise(ok=>{const im=new Image();im.onload=()=>{ctx.drawImage(im,0,0,bw0,bh0);ok()};im.onerror=ok;im.src=m.ai})}
   if(Array.isArray(m.strokes)&&m.strokes.length){
    for(const s of m.strokes){ctx.globalCompositeOperation=s.e?'destination-out':'source-over';ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle='#fff';ctx.globalAlpha=s.fl==null?1:s.fl;ctx.lineWidth=(s.z||4)*bw0/100;ctx.beginPath();(s.q||[]).forEach((p,q)=>ctx[q?'lineTo':'moveTo'](p[0]*bw0,p[1]*bh0));ctx.stroke();ctx.globalAlpha=1}
   }
   const a=ctx.getImageData(0,0,bw0,bh0).data,ct=m.ct>0?1+m.ct*8:1;
   for(let j=0;j<bw0*bh0;j++){let vv=a[j*4+3];if(ct>1&&vv>0&&vv<255)vv=Math.max(0,Math.min(255,(vv-127.5)*ct+127.5));d[j*4+i]=vv}
  }
 }
 gl.activeTexture(gl.TEXTURE2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,bw0,bh0,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
}
// output sharpening after the resize (unsharp mask, radius follows the picture size); all exports are sRGB JPEG
function xSharpen(cv,a){try{const w=cv.width,h=cv.height,x=cv.getContext('2d'),t=EXP_MK_CANVAS(w,h),tx=t.getContext('2d');
 if(!('filter' in tx))return false;tx.filter='blur('+Math.max(.5,Math.min(w,h)/1400).toFixed(2)+'px)';tx.drawImage(cv,0,0);tx.filter='none';
 const o=x.getImageData(0,0,w,h),b=tx.getImageData(0,0,w,h),d=o.data,e=b.data;for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++){const df=d[i+k]-e[i+k];if(df>2||df<-2)d[i+k]=d[i+k]+a*df}
 x.putImageData(o,0,0);return true}catch(_){return false}}
async function exportFull(id,toServer,prefetchedBufPromise,overrideEdit,opts={}){
 const eObj=overrideEdit||{V,pts,masks,layers};
 const v={...D,...(eObj.V||{})},pts0=eObj.pts||[[0,0],[1,1]],ms=(eObj.masks||[]).slice(0,4),ly0=typeof lyFix=='function'?lyFix(eObj.layers||[]):[];
 const lim=gl.getParameter(gl.MAX_TEXTURE_SIZE),p=PH.find(x=>x.id==id),keep=[],fbs=[];
 const wantDN=v.dl>0||v.dc>0,wantN=ms.some(m=>(m.a.nr||0)>0),notes=[],spd=opts.spd||XD.spd||'balanced',wantBlobOnly=!!opts.returnBlob;
 try{
  if(!opts.quiet)st.textContent='Decoding the photo...';
  let buf;
  if(prefetchedBufPromise){buf=await prefetchedBufPromise}
  else{const res=await fetch(expDecodeUrl(id,v));if(!res.ok)throw new Error('server error '+res.status);buf=await res.arrayBuffer()}
  const [w0,h0]=new Uint32Array(buf,0,2);
  if(v.hb&&v.hb.length)hbFull(new Uint16Array(buf,8),w0,h0,v.hb);
  if(v.erases&&v.erases.length&&typeof window.sgEraseFull==='function')await window.sgEraseFull(new Uint16Array(buf,8),w0,h0,v.erases);
  const useHalf=Boolean(CBF&&spd!=='max');
  const unp=await EXP_UNPACK(buf,useHalf);
  buf=null;
  const w=unp.w,h=unp.h;
  if(Math.max(w,h)>lim)throw new Error('this graphics card handles textures up to '+lim+' px, the photo is '+w+' x '+h);
  const oddRot=((v.rot|0)%2+2)%2===1,rw=oddRot?h:w,rh=oddRot?w:h;
  const ow=Math.max(1,Math.round(rw*(1-v.cl-v.cr))),oh=Math.max(1,Math.round(rh*(1-v.ct-v.cb)));
  if(ow*oh>268e6||Math.max(ow,oh)>16384)throw new Error('an output of '+ow+' x '+oh+' is too large for the browser to save');
  const sc=(id==curId&&typeof loaded!='undefined'&&loaded&&W>0)?w/W:Math.max(1,Math.max(w,h)/2400),stride=Math.max(1,Math.round(sc));
  while(gl.getError());
  const mk16=u=>{tex(u,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
   if(gl.getError()==gl.OUT_OF_MEMORY)throw new Error('not enough graphics memory for this photo');const t=gl.getParameter(gl.TEXTURE_BINDING_2D);keep.push(t);return t};
  const mkFb=t=>{const F=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,F);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
   const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)==gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);fbs.push(F);return ok?F:null};
  mk16(5);
  const srcView=unp.isHalf?new Uint16Array(unp.rgbaBuf):new Float32Array(unp.rgbaBuf);
  const srcType=unp.isHalf?gl.HALF_FLOAT:gl.FLOAT;
  const upRows=w*h<=4000000?h:512;
  let lastTick=performance.now();
  gl.activeTexture(gl.TEXTURE5);
  for(let y0=0;y0<h;y0+=upRows){
   const n=Math.min(upRows,h-y0);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,y0,w,n,gl.RGBA,srcType,srcView.subarray(y0*w*4,(y0+n)*w*4));
   if(y0+n<h&&performance.now()-lastTick>32){if(!opts.quiet)st.textContent='Uploading '+Math.round(100*(y0+n)/h)+'%';await tick();lastTick=performance.now()}
  }
  unp.rgbaBuf=null;
  const SR=512,dnPass=async(F,l,k2,srcU,label)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,F);gl.useProgram(PD);gl.uniform1i(UD('T'),srcU);
   gl.uniform1f(UD('dl'),l);gl.uniform1f(UD('dc'),k2);gl.uniform1i(UD('ST'),stride);
   for(let y0=0;y0<h;y0+=SR){const n=Math.min(SR,h-y0);gl.viewport(0,y0,w,n);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if(performance.now()-lastTick>32){if(!opts.quiet)st.textContent=label+Math.round(100*(y0+n)/h)+'%';await tick();lastTick=performance.now()}if(gl.isContextLost())throw new Error('the graphics context was lost')}
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)};
  let useDN=false,useN=false;
  if((wantDN||wantN)&&!CBF)notes.push('noise reduction was skipped (this browser cannot render it)');
  if(wantDN&&CBF){const F=mkFb(mk16(6));if(F){await dnPass(F,v.dl,v.dc,5,'Noise reduction ');useDN=true}else notes.push('noise reduction was skipped (not enough graphics support)')}
  if(wantN&&CBF){const F=mkFb(mk16(7));if(F){await dnPass(F,.8,.8,5,'Mask noise reduction ');useN=true}else notes.push('mask noise reduction was skipped')}
  // tiles: up to 2048px when GPU supports it, FBO capped cleanly to ow x oh, ImageData & px8 buffers reused
  const TS=lim>=4096?2048:Math.min(1024,lim);
  const fboW=Math.min(TS,ow),fboH=Math.min(TS,oh);
  tex(8,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,fboW,fboH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);const tt=gl.getParameter(gl.TEXTURE_BINDING_2D);keep.push(tt);
  const TF=mkFb(tt);gl.useProgram(P);
  gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,1,0,gl.RED,gl.UNSIGNED_BYTE,lut(pts0));
  if(overrideEdit){await packBFor(ms,w,h)}else if(brushDirty){packB();brushDirty=false}
  setU(v,ms,false);gl.uniform1i(U('sm'),-1);gl.uniform1i(U('T'),useDN?6:5);gl.uniform1i(U('N'),useN?7:5);
  gl.uniform2f(U('O'),ow,oh);gl.uniform2f(U('S'),w,h);gl.uniform1f(U('ES'),sc);
  const out=EXP_MK_CANVAS(ow,oh),ox=out.getContext('2d');
  if(!EXP_TILE_CACHE.px8||EXP_TILE_CACHE.px8.length<fboW*fboH*4)EXP_TILE_CACHE.px8=new Uint8Array(fboW*fboH*4);
  const px8=EXP_TILE_CACHE.px8,LYX=PL?ly0.filter(l=>l.vis):[],LCX={t:[],f:[],w:0,h:0};if(LYX.length)lyTargets(LCX,fboW,fboH);
  gl.bindFramebuffer(gl.FRAMEBUFFER,TF);const total=Math.ceil(ow/TS)*Math.ceil(oh/TS);let done=0;
  for(let y0=0;y0<oh;y0+=TS)for(let x0=0;x0<ow;x0+=TS){const tw=Math.min(TS,ow-x0),th=Math.min(TS,oh-y0);
   gl.uniform2f(U('TO'),x0,oh-y0-th);gl.viewport(0,0,tw,th);if(LYX.length)gl.bindFramebuffer(gl.FRAMEBUFFER,LCX.f[0]);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   if(LYX.length){runLayers(LCX,LYX,tw,th,x0,oh-y0-th,ow,oh,TF);gl.useProgram(P)}gl.readPixels(0,0,tw,th,gl.RGBA,gl.UNSIGNED_BYTE,px8);
   const key=tw+'x'+th;let im=EXP_TILE_CACHE.ims.get(key);if(!im){im=ox.createImageData(tw,th);EXP_TILE_CACHE.ims.set(key,im)}
   const rowB=tw*4;for(let r=0;r<th;r++)im.data.set(px8.subarray((th-1-r)*rowB,(th-r)*rowB),r*rowB);
   ox.putImageData(im,x0,y0);
   done++;if(done<total&&performance.now()-lastTick>32){if(!opts.quiet)st.textContent='Rendering '+Math.round(100*done/total)+'%';await tick();lastTick=performance.now()}
   if(gl.isContextLost())throw new Error('the graphics context was lost')}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);lyFree(LCX);
  let fin=out;const LE=+XD.long||0,AR=+XD.ar||0;
  if(AR){let cw=ow,ch=oh;if(ow/oh>AR)cw=Math.round(oh*AR);else ch=Math.round(ow/AR);if(cw!=ow||ch!=oh){fin=EXP_MK_CANVAS(Math.max(1,cw),Math.max(1,ch));fin.getContext('2d').drawImage(out,Math.floor((ow-cw)/2),Math.floor((oh-ch)/2),cw,ch,0,0,cw,ch)}}
  {const fw=fin.width,fh=fin.height;
   if(LE>0&&Math.max(fw,fh)>LE){const k=LE/Math.max(fw,fh),nw=Math.max(1,Math.round(fw*k)),nh=Math.max(1,Math.round(fh*k)),src=fin;fin=EXP_MK_CANVAS(nw,nh);
    const fx=fin.getContext('2d');fx.imageSmoothingEnabled=true;fx.imageSmoothingQuality=spd==='fast'?'medium':'high';fx.drawImage(src,0,0,nw,nh)}}
  if(typeof window.LRC_APPLY_EXPORT==='function')fin=await window.LRC_APPLY_EXPORT(fin,v,id);
  if(+XD.sharp>0&&!xSharpen(fin,+XD.sharp))notes.push('output sharpening was skipped (this browser cannot do it)');
  if(XD.wm&&XD.type=='image'&&!WMI)notes.push('the watermark was skipped because no watermark image is uploaded');
  drawWM(fin.getContext('2d'),fin.width,fin.height);
  if(!wantBlobOnly&&!toServer&&typeof window.LRC_HANDLE_FORMAT_EXPORT==='function'){const lrcMsg=await window.LRC_HANDLE_FORMAT_EXPORT(fin,p,id,notes);if(lrcMsg){if(!opts.quiet)st.textContent=lrcMsg;return}}
  const blob=await EXP_TO_BLOB(fin,Math.min(1,Math.max(.1,XD.q/100)));if(!blob)throw new Error('the browser could not encode a '+fin.width+' x '+fin.height+' JPEG');
  if(wantBlobOnly)return blob;
  const xopts=encodeURIComponent(JSON.stringify({meta:XD.meta,stripGps:!!XD.stripGps,creator:XD.creator,copyright:XD.copyright,keywords:!!XD.kw,w:fin.width,h:fin.height}));
  let where='',data=blob;const errText=async(r,d)=>{try{return(await r.json()).error||d}catch(_){return d}};
  if(toServer){const sr=await fetch('/export/'+id+'?save=1&name='+encodeURIComponent(outName(p,window.BN||1))+'&o='+xopts,{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob});if(!sr.ok)throw new Error(await errText(sr,'the server could not save the file'));where=' to '+(await sr.json()).path}
  else{try{const sr=await fetch('/export/'+id+'?o='+xopts,{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob});if(!sr.ok)throw new Error(await errText(sr,'server error '+sr.status));data=await sr.blob()}
   catch(err){notes.push('metadata was not written ('+(err&&err.message||err)+')')}
   const a=document.createElement('a');const du=URL.createObjectURL(data);a.href=du;a.download=outName(p,1)+'.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(du),60000)}
  if(!opts.quiet)st.textContent='Saved '+fin.width+' x '+fin.height+' JPEG'+where+' ('+(data.size/1048576).toFixed(1)+' MB).'+(notes.length?' Note: '+notes.join('; ')+'.':'');
 }finally{
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);for(const F of fbs)gl.deleteFramebuffer(F);for(const t of keep)gl.deleteTexture(t);
  gl.useProgram(PD);gl.uniform1i(UD('ST'),1);gl.useProgram(P);gl.uniform2f(U('TO'),0,0);gl.uniform1f(U('ES'),0);gl.uniform1i(U('N'),4);brushDirty=true;dnDirty=true;nDirty=true;
  gl.activeTexture(gl.TEXTURE0);if(!opts.skipRedraw&&loaded){const msg=st.textContent;draw();st.textContent=msg}}}
ef.onclick=async()=>{if(!curId||!loaded){st.textContent='Open a photo in Develop first';return}
 ef.disabled=e.disabled=true;try{await exportFull(curId)}catch(err){const msg=(err&&err.message||err);st.textContent='Full-size export failed: '+msg;if(window.sgNotifyError)window.sgNotifyError({code:window.sgClassifyError?window.sgClassifyError(msg,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL',title:'Full-size export failed',message:String(msg),retryLabel:'Retry Export',onRetry:()=>exportFull(curId)})}finally{ef.disabled=e.disabled=false}};

// presets, batch, AI masks
const NOCOPY=['cl','cr','ct','cb','an','fl','fv','rot','hs','hb','fx','fy','erases','smartOverlays'],clone=o=>JSON.parse(JSON.stringify(o));
const LRC_NOCOPY=new Set(['tr_asp','tr_scl','tr_x','tr_y','lens_shape','lens_depth_vis','zone_xray','sh_mask_vis']);
const BUILTIN=[['Black & white',{V:{sa:-1,co:.2}}],['Vivid',{V:{vi:.35,sa:.15,co:.15}}],['Matte',{V:{co:-.1,bl:.2},pts:[[0,.06],[.25,.27],[.75,.78],[1,.94]]}],
 ['Warm',{V:{te:.25,ti:.05}}],['Cool',{V:{te:-.25}}],['Punch',{V:{co:.3,vi:.3,hi:-.15,sh:.15}}],['Soft portrait',{V:{co:-.15,sh:.2,vi:-.05,dl:.25}}],['Clean shadows',{V:{sh:.5,bl:-.1,wh:.2}}]];
const LRC_BUILTIN=[
 ['Film Portra Warm',{V:{ex:.08,co:-.06,hi:-.22,sh:.24,bl:.08,te:.14,ti:.04,vi:.16,sa:-.04,gr:.14,s0:.1,l1:.12,s3:-.12,l3:-.06,lrc:{profile:'portrait',cg_sh_h:38,cg_sh_s:14,cg_sh_l:4,cg_md_h:42,cg_md_s:12,cg_hi_h:44,cg_hi_s:18,cg_gl_h:40,cg_gl_s:6,cg_blnd:62,cg_bal:12,cal_rh:.08,cal_rs:.12,pro_warmth:18,grain_amt:.16,grain_sz:22}},pts:[[0,.03],[.25,.25],[.75,.79],[1,.97]]}],
 ['Teal & Orange Cinema',{V:{co:.18,hi:-.26,sh:.16,wh:.1,bl:-.08,vi:.22,sa:.04,cy:.12,h0:.06,h1:-.06,h4:-.12,h5:.1,s1:.22,s4:.18,s5:.24,lrc:{profile:'vivid',cg_sh_h:198,cg_sh_s:32,cg_sh_l:-4,cg_md_h:204,cg_md_s:8,cg_hi_h:34,cg_hi_s:30,cg_hi_l:6,cg_blnd:55,cg_bal:15,cal_rh:-.14,cal_rs:.24,cal_bh:-.22,cal_bs:.18,halation:18}},pts:[[0,.01],[.22,.19],[.78,.83],[1,.98]]}],
 ['Moody Editorial Matte',{V:{ex:-.05,co:.12,hi:-.34,sh:.14,bl:.16,te:-.06,vi:-.12,sa:-.18,cy:.18,dh:.1,vg:-.18,gr:.18,s2:-.32,s3:-.38,l3:-.18,s4:-.22,lrc:{profile:'flat',cg_sh_h:168,cg_sh_s:16,cg_sh_l:-6,cg_hi_h:46,cg_hi_s:14,cg_gl_h:180,cg_gl_s:6,cg_blnd:68,cg_bal:-10,p_sh:-12,p_dk:-8,p_lt:6,p_hi:-10,grain_amt:.22}},pts:[[0,.07],[.22,.22],[.76,.78],[1,.93]]}],
 ['Fuji Classic Chrome',{V:{co:.16,hi:-.24,sh:-.08,wh:.12,bl:-.06,vi:-.08,sa:-.12,cy:.14,tx:.08,h2:.14,s2:-.18,s3:-.28,l3:-.14,s5:-.22,l5:-.12,s0:.14,lrc:{profile:'landscape',cg_sh_h:206,cg_sh_s:12,cg_md_h:45,cg_md_s:8,cg_hi_h:48,cg_hi_s:10,cg_blnd:58,cal_st:-.06,cal_gh:-.14,cal_gs:-.1,halation:12}},pts:[[0,.02],[.25,.23],[.75,.81],[1,.98]]}],
 ['Golden Hour Glow',{V:{ex:.1,co:-.04,hi:-.28,sh:.28,bl:.06,te:.26,ti:.06,vi:.18,sa:.06,cy:-.08,lrc:{profile:'portrait',cg_sh_h:28,cg_sh_s:14,cg_hi_h:42,cg_hi_s:34,cg_hi_l:8,cg_gl_h:38,cg_gl_s:12,cg_blnd:66,cg_bal:24,pro_bloom:22,pro_warmth:32}},pts:[[0,.03],[.28,.29],[.75,.8],[1,.98]]}],
 ['Clean Studio Pastel',{V:{ex:.14,co:-.08,hi:-.2,sh:.3,wh:.12,bl:.1,te:-.04,ti:.08,vi:.12,sa:-.08,dl:.15,lrc:{profile:'portrait',cg_sh_h:230,cg_sh_s:10,cg_sh_l:8,cg_hi_h:350,cg_hi_s:12,cg_hi_l:6,cg_blnd:70,cg_bal:10,skin_smooth:.18}},pts:[[0,.04],[.25,.28],[.75,.8],[1,.97]]}]
];
window.LRC_BUILTIN=LRC_BUILTIN;
let SP=[],clip=null,clipSrc=null;
const LRC_QUICK_KEY='studio.lrcQuickPreset';
const escH=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const presetNameOf=val=>{
 if(!val)return '';
 if(val[0]=='b')return (BUILTIN[+val.slice(1)]||[])[0]||'';
 if(val[0]=='l')return (LRC_BUILTIN[+val.slice(1)]||[])[0]||'';
 if(val[0]=='s')return (SP.find(x=>x.id==val.slice(1))||{}).name||'';
 return '';
};
const presetOf=val=>val[0]=='b'?(BUILTIN[+val.slice(1)]||[])[1]:val[0]=='l'?(LRC_BUILTIN[+val.slice(1)]||[])[1]:(SP.find(x=>x.id==val.slice(1))||{}).data;
const isSavedLrcVal=val=>!!(val&&(val[0]=='s'||val[0]=='l')&&presetOf(val));
function pickQuickLrcVal(){
 if(typeof bp!=='undefined'&&bp&&isSavedLrcVal(bp.value))return bp.value;
 try{const stored=localStorage.getItem(LRC_QUICK_KEY)||'';if(isSavedLrcVal(stored))return stored}catch(_){}
 const savedWithLrc=SP.find(x=>x&&x.data&&((x.data.V&&x.data.V.lrc)||x.data.lrc));
 if(savedWithLrc)return 's'+savedWithLrc.id;
 if(SP.length)return 's'+SP[SP.length-1].id;
 return 'l0';
}
function syncBatchPresetUi(){
 const qb=document.getElementById('blrc-quick'),hint=document.getElementById('blrc-hint'),delB=document.getElementById('blrc-del');
 const cur=typeof bp!=='undefined'&&bp?bp.value:'';
 const qv=pickQuickLrcVal(),qName=presetNameOf(qv)||'Film Portra Warm',isUser=qv[0]=='s';
 if(qb){
  const short=qName.length>26?qName.slice(0,25)+'\u2026':qName;
  qb.textContent='\u26A1 Apply "'+(short)+'" to Selected';
  qb.title='Apply '+(isUser?'saved preset':'Lightroom Classic color preset')+' "'+qName+'" to all selected photos simultaneously';
 }
 if(hint){
  hint.textContent=(isUser?'Saved preset ready: ':'LrC preset ready: ')+qName+' \u00B7 Applies simultaneously to all selected photos.';
 }
 if(delB)delB.hidden=!(cur&&cur[0]=='s');
}
async function loadPresets(){try{const r=await fetch('/presets');if(!r.ok)SP=[];else{const d=await r.json();SP=Array.isArray(d)?d:[]}}catch(_){SP=[]}
 const savedOpt=SP.length?'<optgroup label="Saved &amp; Imported (LrC / Custom)">'+SP.map(x=>`<option value=s${x.id}>${escH(x.name)}</option>`).join('')+'</optgroup>':'';
 const lrcOpt='<optgroup label="Lightroom Classic Color Presets">'+LRC_BUILTIN.map((b,i)=>`<option value=l${i}>LrC \u00B7 ${escH(b[0])}</option>`).join('')+'</optgroup>';
 const toneOpt='<optgroup label="Quick Tone Presets">'+BUILTIN.map((b,i)=>`<option value=b${i}>${escH(b[0])}</option>`).join('')+'</optgroup>';
 const o='<option value="">Choose preset...</option>'+savedOpt+lrcOpt+toneOpt;
 const a=dp.value,b=bp.value;dp.innerHTML=bp.innerHTML=ip.innerHTML=o;dp.value=a;bp.value=b;
 if(!bp.value){try{const qk=localStorage.getItem(LRC_QUICK_KEY)||'';if(qk)bp.value=qk}catch(_){}}
 if(bp.selectedIndex<0)bp.value='';
 {let q='';try{q=localStorage.getItem('studio.ip')||''}catch(_){}ip.value=q;if(ip.selectedIndex<0)ip.value=''}
 if(dp.selectedIndex<0)dp.value='';
 syncBatchPresetUi();
}
function extractLrcPatch(pr){
 if(!pr||typeof pr!=='object')return null;
 const a=pr.lrc&&typeof pr.lrc==='object'?pr.lrc:null;
 const b=pr.V&&pr.V.lrc&&typeof pr.V.lrc==='object'?pr.V.lrc:null;
 if(!a&&!b)return null;
 return {...(a?clone(a):{}),...(b?clone(b):{})};
}
function mergeEdit(es,pr){let o;try{o=JSON.parse(es)}catch(_){}o=o||{};
 const prevV=o.V&&typeof o.V==='object'?clone(o.V):{};
 const prV=pr&&pr.V&&typeof pr.V==='object'?clone(pr.V):{};
 const lrcPatch=extractLrcPatch(pr);
 delete prV.lrc;
 const V2={...D,...prevV,...prV};
 if(lrcPatch||(prevV.lrc&&typeof prevV.lrc==='object')){
  V2.lrc={...(prevV.lrc&&typeof prevV.lrc==='object'?prevV.lrc:{}),...(lrcPatch||{})};
 }
 const ms=pr.replaceAiMasks?(o.masks||[]).filter(m=>m&&m.src!=='aistyle'&&!/\(AI\)$/.test(m.nm||'')):(o.masks||[]);let n=ms.reduce((a,m)=>Math.max(a,m.id),0);
 for(const m of pr.masks||[]){if(ms.length>=4)break;ms.push({...clone(m),id:++n})}
 return JSON.stringify({V:V2,pts:pr.pts?clone(pr.pts):(o.pts||[[0,0],[1,1]]),masks:ms,layers:o.layers||[],snaps:o.snaps||[]})}
function applyCurrent(pr){
 const prevLrc=V&&V.lrc&&typeof V.lrc==='object'?clone(V.lrc):null;
 const prV=pr&&pr.V&&typeof pr.V==='object'?clone(pr.V):{};
 const lrcPatch=extractLrcPatch(pr);
 delete prV.lrc;
 V={...V,...prV};
 if(prevLrc||lrcPatch){V.lrc={...(prevLrc||{}),...(lrcPatch||{})};if(typeof window.LRC_PRO_STATE==='function')window.LRC_PRO_STATE(V)}
 if(pr.pts)pts=clone(pr.pts);if(pr.replaceAiMasks)masks=masks.filter(m=>m&&m.src!=='aistyle'&&!/\(AI\)$/.test(m.nm||''));for(const m of pr.masks||[]){if(masks.length>=4)break;const nm={...clone(m),id:++mid};masks.push(nm);if(nm.t=='br'&&typeof renderBrush==='function')renderBrush(nm)}
 if(masks.length&&(sel<0||sel>=masks.length))sel=Math.max(0,masks.length-1);dnDirty=true;nDirty=true;brushDirty=true;sync();ui();draw();push()}
function presetFrom(es){let o;try{o=JSON.parse(es)}catch(_){}if(!o)return null;const Vp={};
 for(const k in o.V||{}){
  if(NOCOPY.includes(k))continue;
  if(k==='lrc'&&o.V.lrc&&typeof o.V.lrc==='object'){
   const lrcClean={};
   for(const lk in o.V.lrc){if(!LRC_NOCOPY.has(lk)&&o.V.lrc[lk]!==undefined)lrcClean[lk]=clone(o.V.lrc[lk])}
   if(Object.keys(lrcClean).length)Vp.lrc=lrcClean;
  }else if(o.V[k]!==D[k]){Vp[k]=typeof o.V[k]==='object'&&o.V[k]!==null?clone(o.V[k]):o.V[k]}
 }
 const id=!o.pts||(o.pts.length==2&&o.pts[0][0]==0&&o.pts[0][1]==0&&o.pts[1][0]==1&&o.pts[1][1]==1);
 return {V:Vp,pts:id?null:clone(o.pts),masks:(o.masks||[]).filter(m=>m.t!='br').map(clone)}}
function batchIds(){const s=selSet.size?selSet:new Set(selId?[selId]:[]);return PH.filter(p=>s.has(p.id)).map(p=>p.id)}
function tgt(){const i=batchIds();return mod=='lib'&&i.length?i:[mod=='lib'?selId:curId]}
pa.onclick=()=>{const pr=dp.value&&presetOf(dp.value);if(!pr)return void(st.textContent='Choose a preset first');if(!loaded)return void(st.textContent='Open a photo first');applyCurrent(pr);st.textContent='Preset applied. Ctrl+Z undoes it.'};
ps.onclick=async()=>{if(!loaded)return void(st.textContent='Open a photo first');const n=prompt('Preset name');if(!n||!n.trim())return;
 const pr=presetFrom(snap());const r=await J('/presets','POST',{name:n,data:pr});if(!r.ok)return void(st.textContent='Could not save the preset');
 const j=await r.json();await loadPresets();dp.value='s'+j.id;try{localStorage.setItem(LRC_QUICK_KEY,'s'+j.id)}catch(_){}syncBatchPresetUi();st.textContent='Preset saved (includes Lightroom Classic color grading; excludes crop, rotation & brush masks).'};
pd.onclick=async()=>{if(!dp.value||dp.value[0]!='s')return void(st.textContent='Choose one of your own presets to delete');if(!confirm('Delete this preset?'))return;
 await J('/presets/'+dp.value.slice(1),'DELETE');dp.value='';await loadPresets()};
async function batchApply(pr,skip,label){const ids=batchIds().filter(i=>i!=skip);if(!ids.length)return void(st.textContent='Select 1 or more photos first (or click "Select all shown").');
 const qb=document.getElementById('blrc-quick'),ab=document.getElementById('ba');
 if(qb)qb.disabled=true;if(ab)ab.disabled=true;
 const tag=label?(' "'+label+'"'):'';
 st.textContent='Applying'+tag+' to '+ids.length+' photo'+(ids.length>1?'s':'')+' simultaneously...';
 try{
  const bgIds=[];
  for(const id of ids){
   if(id==curId&&loaded)applyCurrent(pr);
   else bgIds.push(id);
  }
  const CHUNK=10;
  for(let i=0;i<bgIds.length;i+=CHUNK){
   const slice=bgIds.slice(i,i+CHUNK);
   await Promise.all(slice.map(async id=>{
    const p=PH.find(x=>x.id==id);
    const edit=mergeEdit(p&&p.edit,pr);
    const res=await fetch('/photos/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({edit})});
    if(res.ok&&p)p.edit=edit;
   }));
  }
  refreshCls();mark();
  const msg='Applied'+tag+' to '+ids.length+' selected photo'+(ids.length>1?'s':'')+' simultaneously.';
  st.textContent=msg;
  const hint=document.getElementById('blrc-hint');if(hint)hint.textContent=msg;
 }finally{if(qb)qb.disabled=false;if(ab)ab.disabled=false}
}
bp.onchange=()=>{if(isSavedLrcVal(bp.value)){try{localStorage.setItem(LRC_QUICK_KEY,bp.value)}catch(_){}}syncBatchPresetUi()};
ba.onclick=()=>{const pr=bp.value&&presetOf(bp.value);if(!pr)return void(st.textContent='Choose a preset first');if(isSavedLrcVal(bp.value)){try{localStorage.setItem(LRC_QUICK_KEY,bp.value)}catch(_){}}syncBatchPresetUi();batchApply(pr,null,presetNameOf(bp.value))};
{
 const qb=document.getElementById('blrc-quick'),addBtn=document.getElementById('blrc-add'),addBox=document.getElementById('blrc-add-box');
 const nameInp=document.getElementById('blrc-name'),saveBtn=document.getElementById('blrc-save-cur'),impBtn=document.getElementById('blrc-imp-btn');
 const fileInp=document.getElementById('blrc-file'),delBtn=document.getElementById('blrc-del'),closeBtn=document.getElementById('blrc-close'),hint=document.getElementById('blrc-hint');
 if(qb)qb.onclick=()=>{
  const val=pickQuickLrcVal(),pr=presetOf(val),nm=presetNameOf(val);
  if(!pr)return void(st.textContent='Add or select a Lightroom Classic color preset first.');
  bp.value=val;try{localStorage.setItem(LRC_QUICK_KEY,val)}catch(_){}syncBatchPresetUi();
  batchApply(pr,null,nm);
 };
 if(addBtn&&addBox)addBtn.onclick=()=>{
  addBox.hidden=!addBox.hidden;
  if(!addBox.hidden&&nameInp){if(!nameInp.value&&selId){const p=PH.find(x=>x.id==selId);if(p&&p.filename)nameInp.placeholder='e.g. '+p.filename.replace(/\.[^.]+$/,'').slice(0,22)+' Look'}nameInp.focus()}
 };
 if(closeBtn&&addBox)closeBtn.onclick=()=>{addBox.hidden=true};
 if(saveBtn)saveBtn.onclick=async()=>{
  const name=(nameInp&&nameInp.value||'').trim();
  if(!name){if(hint)hint.textContent='Enter a preset name first, or click Import .xmp / .lrtemplate / .cube.';st.textContent='Enter a preset name first.';if(nameInp)nameInp.focus();return}
  let rawEdit=loaded?snap():null;
  if(!rawEdit&&selId){const p=PH.find(x=>x.id==selId);if(p&&p.edit)rawEdit=p.edit}
  if(!rawEdit){st.textContent='Open a photo in Develop (or edit a photo first) to save its look.';if(hint)hint.textContent=st.textContent;return}
  const pr=presetFrom(rawEdit);
  if(!pr||(!Object.keys(pr.V||{}).length&&!pr.pts&&!(pr.masks&&pr.masks.length))){st.textContent='Adjust color, exposure, or grading sliders on the photo before saving.';if(hint)hint.textContent=st.textContent;return}
  const r=await J('/presets','POST',{name,data:pr});
  if(!r.ok)return void(st.textContent='Could not save the preset.');
  const j=await r.json(),newVal='s'+j.id;
  await loadPresets();bp.value=newVal;try{localStorage.setItem(LRC_QUICK_KEY,newVal)}catch(_){}
  if(nameInp)nameInp.value='';if(addBox)addBox.hidden=true;syncBatchPresetUi();
  st.textContent='Saved Lightroom Classic color preset "'+name+'". Click Apply to batch-apply simultaneously.';
 };
 if(impBtn&&fileInp)impBtn.onclick=()=>fileInp.click();
 if(fileInp)fileInp.onchange=async()=>{
  const files=[...(fileInp.files||[])];fileInp.value='';if(!files.length)return;
  let imported=0,lastVal='',lastName='';
  for(const file of files){
   try{
    const content=await file.text();
    const prRes=await fetch('/api/lrc/lut/parse',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filename:file.name,content})});
    const parsed=await prRes.json();
    if(!prRes.ok)throw new Error(parsed.error||'Parse failed');
    let pname='',pdata=null;
    if(parsed.kind==='cube'){
     pname=(parsed.title||file.name.replace(/\.cube$/i,'')).trim().slice(0,80);
     pdata={V:{lrc:{lut:{title:pname,size:parsed.size,table:parsed.table}}}};
    }else{
     pname=(parsed.name||file.name.replace(/\.(xmp|lrtemplate)$/i,'')).trim().slice(0,80);
     const cleanV={};
     for(const [k,v] of Object.entries(parsed.V||{})){if(!NOCOPY.includes(k))cleanV[k]=v}
     if(parsed.lrc&&typeof parsed.lrc==='object'){cleanV.lrc=parsed.lrc}
     pdata={V:cleanV,pts:parsed.pts||null};
    }
    const saveRes=await J('/presets','POST',{name:pname,data:pdata});
    if(saveRes.ok){const sj=await saveRes.json();lastVal='s'+sj.id;lastName=pname;imported++}
   }catch(err){st.textContent='Could not import '+file.name+': '+(err&&err.message||err)}
  }
  if(imported>0){
   await loadPresets();if(lastVal)bp.value=lastVal;
   try{if(lastVal)localStorage.setItem(LRC_QUICK_KEY,lastVal)}catch(_){}
   if(addBox)addBox.hidden=true;syncBatchPresetUi();
   st.textContent='Imported '+imported+' Lightroom Classic preset'+(imported>1?'s':'')+(lastName?' ("'+lastName+'")':'')+' — ready to apply simultaneously.';
  }
 };
 if(delBtn)delBtn.onclick=async()=>{
  if(!bp.value||bp.value[0]!='s')return;
  const delName=presetNameOf(bp.value);
  await J('/presets/'+bp.value.slice(1),'DELETE');
  try{if(localStorage.getItem(LRC_QUICK_KEY)===bp.value)localStorage.removeItem(LRC_QUICK_KEY)}catch(_){}
  bp.value='';await loadPresets();st.textContent='Deleted preset "'+(delName||'custom')+'".';
 };
}
bcp.onclick=()=>{const src=mod=='dev'&&curId?curId:selId;if(!src)return void(st.textContent='Select the photo to copy from');
 const es=src==curId&&loaded?snap():(PH.find(x=>x.id==src)||{}).edit;clip=es&&presetFrom(es);clipSrc=src;
 st.textContent=clip?'Copied the settings (not crop, rotation, flip or brush masks).':'That photo has no edits to copy.'};
bv.onclick=()=>{if(!clip)return void(st.textContent='Copy settings from a photo first');batchApply(clip,clipSrc,'Copied settings')};
bs.onclick=()=>{selSet=new Set(PH.map(p=>p.id));mark()};
bx.onclick=()=>exportBatch(batchIds(),'Select photos first');
bxa.onclick=()=>exportBatch(PH.map(p=>p.id),'There are no photos to export');
window.addEventListener('sg:studio-unlocked',()=>{loadColls();refresh();loadPresets();xloadWM()});
