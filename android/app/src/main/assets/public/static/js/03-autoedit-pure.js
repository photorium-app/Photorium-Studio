/* ShutterGlass client part 03/07: autoedit-pure. Classic script (not a module) on purpose: all parts share one global scope and run in this order. */
/* PURE FUNCTIONS: analyze, autoTone, autoColor, autoAI, enhanceAI, simAt, guardEdit are turned into Web Worker source with toString(),
   so inside them you may only use SRC, W, H, enc1 and ZERO. Do not reference anything else, and keep them together in this file. */
function autoTone(A){A=A||analyze();if(!A)return null;const q=A.q,r=x=>Math.round(x*100)/100,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 // scene key: a dark night scene or a bright snow scene is dark or bright on purpose, so it must not be pushed to mid-gray
 const med=Math.max(q.p50,1e-4),key=Math.exp(.6*Math.log(med)+.4*Math.log(Math.max(A.gm,1e-4))),low=q.p50<.05&&q.p998>.5,high=q.p05>.25,blown=A.clip>.15;
 let ex=.85*Math.log2(.18/key);
 // never lift so far that the highlights clip (or lift at all when a lot is already blown out)
 const head=A.clip>.02?.3:Math.log2(.98/Math.max(q.p99,1e-3))+.7;
 ex=cl(ex,high?-.4:blown?-.3:-1.5,low?.8:Math.min(2,Math.max(.3,head)));ex=Math.sign(ex)*Math.max(0,Math.abs(ex)-.12);
 const sc=Math.pow(2,ex),d=v=>enc1(Math.min(1,v*sc)),hi99=d(q.p99),lo01=d(q.p01),spread=d(q.p90)-d(q.p10);
 return{ex:r(ex),wh:r(A.clip>.005?0:cl((.96-hi99)/.3,0,.7)*(high?.5:1)),bl:r(-cl((lo01-.06)/.12,0,1)*.5*(low?.3:1)),co:r(cl((.5-spread)*.8,0,.3))}}
async function runQuickAiAction(actionLabel,builtinFn){
 if(!loaded&&typeof PH!=='undefined'&&Array.isArray(PH)&&PH.length&&typeof openPhoto==='function'){
  const targetId=(typeof selId!=='undefined'&&selId)||PH[0].id;
  if(targetId)await openPhoto(targetId);
 }
 const engApi=window.sgAiEngine;
 const ev=engApi?engApi.evaluate('quick_ai'):{resolved:'builtin',canRun:true};
 if(ev.resolved==='builtin'){
  const res=builtinFn();
  if(window.sgOnboardingAcademy&&typeof window.sgOnboardingAcademy.syncBeginnerPanelValues==='function')window.sgOnboardingAcademy.syncBeginnerPanelValues();
  return res;
 }
 const chk=engApi.ensureReady('quick_ai',{toolName:actionLabel,allowBuiltinFallback:true,onUseBuiltin:()=>{const r=builtinFn();if(window.sgOnboardingAcademy&&typeof window.sgOnboardingAcademy.syncBeginnerPanelValues==='function')window.sgOnboardingAcademy.syncBeginnerPanelValues();return r}});
 if(!chk.ok)return;
 if(!loaded||!curId){st.textContent='Open a photo first';return;}
 st.textContent=actionLabel+' ('+(engApi.ENGINE_LABELS[ev.resolved]||ev.resolved)+')...';
 try{
  let previewDataUrl='';
  if(typeof c!=='undefined'&&c&&c.width>10){
   const tc=document.createElement('canvas'),sc=Math.min(1,420/Math.max(c.width,c.height));
   tc.width=Math.max(64,Math.round(c.width*sc));tc.height=Math.max(64,Math.round(c.height*sc));
   tc.getContext('2d').drawImage(c,0,0,tc.width,tc.height);previewDataUrl=tc.toDataURL('image/jpeg',0.82);
  }
  const payload=Object.assign({photoId:curId,previewDataUrl,action:actionLabel},engApi.getRequestPayload('quick_ai'));
  const res=await fetch('/api/ai/art-director',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const j=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(j.error||('HTTP '+res.status));
  const rec=j.recipe||{};let n=0;
  for(const [k,val] of Object.entries(rec)){if(typeof val==='number'&&k in V){V[k]=val;n++}}
  if(!n)return builtinFn();
  dnDirty=true;sync();draw();push();
  st.textContent=actionLabel+' ('+(j.source||ev.resolved)+'): '+(j.critique||('applied '+n+' adjustments.'))+' Ctrl+Z undoes it.';
 }catch(err){
  builtinFn();
  st.textContent=actionLabel+' fell back to Built-in Offline ('+(err&&err.message||err)+').';
 }
}
at.onclick=()=>runQuickAiAction('Auto Tone',()=>{const t=autoTone();if(!t){st.textContent='Open a photo first';return}Object.assign(V,t);sync();draw();push();st.textContent='Auto tone: exposure '+t.ex.toFixed(2)+', whites '+Math.round(t.wh*100)+', blacks '+Math.round(t.bl*100)+'. Ctrl+Z undoes it.'});
let CCH='r',ccd=-1,HEAL=0,HR=4,HF=50;const CCC={r:'#ff6b6b',g:'#6bd66b',b:'#6b9bff'},I2=()=>[[0,0],[1,1]];
const ccS=document.createElement('details');ccS.open=true;ccS.innerHTML='<summary>Channel curves</summary><div class=chips id=ccc></div><canvas id=cv2 width=256 height=256></canvas>';cv.parentNode.after(ccS);
const ccc=ccS.querySelector('#ccc'),cv2=ccS.querySelector('#cv2'),cx2=cv2.getContext('2d');cv2.style.cssText='display:block;width:100%;aspect-ratio:1;background:var(--bg);border:1px solid var(--border);touch-action:none';
for(const ch of ['r','g','b']){const b=document.createElement('button');b.className='chip'+(ch=='r'?' on':'');b.style.background=CCC[ch];b.title=ch.toUpperCase()+' curve';b.setAttribute('aria-label',ch.toUpperCase()+' curve');b.onclick=()=>{CCH=ch;[...ccc.children].forEach(x=>x.classList.toggle('on',x===b));ccDraw()};ccc.appendChild(b)}
const ccPts=()=>V['p'+CCH]||I2();
function ccDraw(){cx2.clearRect(0,0,256,256);cx2.strokeStyle='#444';for(let i=1;i<4;i++){cx2.beginPath();cx2.moveTo(i*64,0);cx2.lineTo(i*64,256);cx2.moveTo(0,i*64);cx2.lineTo(256,i*64);cx2.stroke()}
 for(const ch of ['r','g','b']){const Q=V['p'+ch];if(!Q&&ch!=CCH)continue;const L=lut(Q||I2());cx2.strokeStyle=CCC[ch];cx2.globalAlpha=ch==CCH?1:.45;cx2.beginPath();for(let k=0;k<256;k++)cx2[k?'lineTo':'moveTo'](k,255-L[k]);cx2.stroke()}
 cx2.globalAlpha=1;cx2.fillStyle=CCC[CCH];for(const q of ccPts()){cx2.beginPath();cx2.arc(q[0]*255,255-q[1]*255,4,0,7);cx2.fill()}}
function ccSync(){ccDraw()}
const ccp=e=>{const b=cv2.getBoundingClientRect();return[(e.clientX-b.left)/b.width,1-(e.clientY-b.top)/b.height]};
cv2.onpointerdown=e=>{const [x,y]=ccp(e),Q=ccPts().map(q=>[...q]);let i=Q.findIndex(q=>Math.hypot(q[0]-x,q[1]-y)<.05);if(i<0){Q.push([x,y]);Q.sort((a,b)=>a[0]-b[0]);i=Q.findIndex(q=>q[0]==x)}ccd=i;V['p'+CCH]=Q;try{cv2.setPointerCapture(e.pointerId)}catch(_){}ccDraw();draw()};
cv2.onpointermove=e=>{if(ccd<0)return;const Q=V['p'+CCH];let [x,y]=ccp(e);y=Math.max(0,Math.min(1,y));const lo=ccd>0?Q[ccd-1][0]+.02:0,hi=ccd<Q.length-1?Q[ccd+1][0]-.02:1;x=ccd==0?0:ccd==Q.length-1?1:Math.max(lo,Math.min(hi,x));Q[ccd]=[x,y];ccDraw();draw()};
cv2.onpointerup=()=>{if(ccd<0)return;ccd=-1;const Q=V['p'+CCH];if(Q.length==2&&Q[0][1]==0&&Q[1][1]==1)V['p'+CCH]=null;ccDraw();draw();push()};
cv2.ondblclick=e=>{const [x,y]=ccp(e),Q=ccPts().map(q=>[...q]),i=Q.findIndex(q=>Math.hypot(q[0]-x,q[1]-y)<.05);if(i>0&&i<Q.length-1){Q.splice(i,1);V['p'+CCH]=Q.length==2&&Q[0][1]==0&&Q[1][1]==1?null:Q;ccDraw();draw();push()}};
const hlS=document.createElement('details');hlS.open=true;hlS.innerHTML='<summary>Healing</summary><div><button id=hlb>Spot tool</button> <button id=hlbr>Brush heal</button> <button id=hlsrc title="Click the photo to choose where the texture is copied from, then paint">Set source</button> <button id=hlau title="Choose the source automatically again">Auto source</button></div><div><button id=hlu>Remove last</button> <button id=hla>Clear all</button></div><div class=row><span class=nm>Radius</span><output>4</output><input type=range id=hr aria-label="Healing radius" min=1 max=15 value=4></div><div class=row><span class=nm>Feather</span><output>50</output><input type=range id=hf aria-label="Healing feather" min=0 max=100 value=50></div><p class=muted id=hln>Turn the tool on, then click a blemish. The source area is picked automatically.</p>';ccS.after(hlS);
const hlb=hlS.querySelector('#hlb'),hln=hlS.querySelector('#hln');
for(const [id,f] of [['hr',v=>HR=v],['hf',v=>HF=v]]){const el=hlS.querySelector('#'+id);el.oninput=()=>{f(+el.value);el.parentNode.querySelector('output').value=el.value;el.style.setProperty('--p',((el.value-el.min)/(el.max-el.min)*100)+'%')}}
const hlbr=hlS.querySelector('#hlbr'),hlsrc=hlS.querySelector('#hlsrc'),hlau=hlS.querySelector('#hlau');const hlM=m=>{HEAL=HEAL==m?0:m;hlb.classList.toggle('on',HEAL==1);hlbr.classList.toggle('on',HEAL==2);c.style.cursor=HEAL?'crosshair':''};
hlb.onclick=()=>hlM(1);hlbr.onclick=()=>{hlM(2);if(HEAL==2)hln.textContent='Paint over the blemish or scratch. The source is chosen automatically, or press Set source first.'};
hlsrc.onclick=()=>{HEAL=2;hlbr.classList.add('on');hlb.classList.remove('on');HSRCP=1;hlsrc.classList.add('on');hln.textContent='Click the part of the photo to copy texture from.'};hlau.onclick=()=>{HSRC=null;HSRCP=0;hlsrc.classList.remove('on');hln.textContent='Source is automatic.'};
hlS.querySelector('#hlu').onclick=()=>{if(V.hb&&V.hb.length){const a=V.hb.slice(0,-1);V.hb=a.length?a:null;draw();push();hln.textContent=a.length+' heal stroke'+(a.length==1?'':'s');return}const a=(V.hs||[]).slice(0,-1);V.hs=a.length?a:null;draw();push();hln.textContent=a.length+' spot'+(a.length==1?'':'s')};
hlS.querySelector('#hla').onclick=()=>{V.hs=null;V.hb=null;draw();push();hln.textContent='Nothing healed'};
function pickSrc(x,y,r){const ar=W/H,L=(u,v)=>{const ix=Math.min(W-1,Math.max(0,Math.round(u*W))),iy=Math.min(H-1,Math.max(0,Math.round(v*H))),k=(iy*W+ix)*4;return .2126*SRC[k]+.7152*SRC[k+1]+.0722*SRC[k+2]};
 let best=null,bs=1e9;if(!SRC)return[r*2.6,0];for(let a=0;a<8;a++){const dx=Math.cos(a*Math.PI/4)*r*2.6,dy=Math.sin(a*Math.PI/4)*r*2.6*ar,sx=x+dx,sy=y+dy;if(sx<r||sx>1-r||sy<r*ar||sy>1-r*ar)continue;
  let s=0;for(let j=0;j<12;j++){const t=j*Math.PI/6,ox=Math.cos(t)*r*1.1,oy=Math.sin(t)*r*1.1*ar;s+=Math.abs(L(x+ox,y+oy)-L(sx+ox,sy+oy))}if(s<bs){bs=s;best=[dx,dy]}}
 return best||[r*2.6,0]}
{const _pd=c.onpointerdown;c.onpointerdown=e=>{if(window.__SG_PINCHING__)return;if(HEAL==1&&loaded&&!bf.checked){if((V.hs||[]).length>=8){hln.textContent='Up to 8 spots. Remove one first.';return}
  const u=ap(e),r=HR/100,[dx,dy]=pickSrc(u[0],u[1],r),a=(V.hs||[]).slice();a.push({x:u[0],y:u[1],r,f:HF/100,dx,dy});V.hs=a;draw();push();hln.textContent=a.length+' spot'+(a.length>1?'s':'')+' (up to 8)';return}_pd(e)}}
//AUTOAI
//HEALBRUSH
// ===== Brush heal: any stroke shape, no spot limit. The source patch keeps its fine texture (high frequencies); the colour and light
// (low frequencies) come from the pixels around the stroke, so there is no visible patch edge and nothing is blurred. =====
const HB={list:[],bk:[],ref:undefined};let HSRC=null,HSRCP=0;
function hbBox(a,w,h,r,n){const t=new Float32Array(a.length),o=new Float32Array(a.length),k=2*r+1,cl=(v,m)=>v<0?0:v>m?m:v;
 for(let y=0;y<h;y++)for(let c=0;c<n;c++){const b=y*w;let s=0;for(let x=-r;x<=r;x++)s+=a[(b+cl(x,w-1))*n+c];for(let x=0;x<w;x++){t[(b+x)*n+c]=s/k;s+=a[(b+cl(x+r+1,w-1))*n+c]-a[(b+cl(x-r,w-1))*n+c]}}
 for(let x=0;x<w;x++)for(let c=0;c<n;c++){let s=0;for(let y=-r;y<=r;y++)s+=t[(cl(y,h-1)*w+x)*n+c];for(let y=0;y<h;y++){o[(y*w+x)*n+c]=s/k;s+=t[(cl(y+r+1,h-1)*w+x)*n+c]-t[(cl(y-r,h-1)*w+x)*n+c]}}return o}
// heals one stroke inside arr (stride 4 float RGBA, or stride 3 with scale 65535); returns the original pixels of the touched region so it can be undone
function hbStroke(arr,st,sc,w,h,s,keep){const R=Math.max(2,s.r*w),pts=s.q.map(p=>[p[0]*w,p[1]*h]),ox=Math.round(s.dx*w),oy=Math.round(s.dy*h),M=Math.ceil(R*1.8)+2;
 let bx0=1e9,by0=1e9,bx1=-1e9,by1=-1e9;for(const p of pts){bx0=Math.min(bx0,p[0]);by0=Math.min(by0,p[1]);bx1=Math.max(bx1,p[0]);by1=Math.max(by1,p[1])}
 const x0=Math.max(0,Math.floor(bx0-R-M)),y0=Math.max(0,Math.floor(by0-R-M)),x1=Math.min(w,Math.ceil(bx1+R+M)),y1=Math.min(h,Math.ceil(by1+R+M)),rw=x1-x0,rh=y1-y0;if(rw<4||rh<4||rw*rh>16e6)return null;
 const D=new Float32Array(rw*rh*3),P=new Float32Array(rw*rh*3),al=new Float32Array(rw*rh),wk=new Float32Array(rw*rh),cl=(v,m)=>v<0?0:v>m?m:v;
 for(let y=0;y<rh;y++)for(let x=0;x<rw;x++){const j=y*rw+x,k=((y+y0)*w+x+x0)*st,k2=(cl(y+y0+oy,h-1)*w+cl(x+x0+ox,w-1))*st;for(let c=0;c<3;c++){D[j*3+c]=arr[k+c]/sc;P[j*3+c]=arr[k2+c]/sc}
  let d=1e9;const px=x+x0,py=y+y0;if(pts.length==1)d=Math.hypot(px-pts[0][0],py-pts[0][1]);
  else for(let i=1;i<pts.length;i++){const ax=pts[i-1][0],ay=pts[i-1][1],dx=pts[i][0]-ax,dy=pts[i][1]-ay,l2=dx*dx+dy*dy||1,t=cl(((px-ax)*dx+(py-ay)*dy)/l2,1);d=Math.min(d,Math.hypot(px-ax-t*dx,py-ay-t*dy))}
  const inner=R*(1-s.f),a=d<=inner?1:d>=R?0:1-(d-inner)/Math.max(R-inner,1e-3);al[j]=a*a*(3-2*a);wk[j]=a>0?0:1}
 const bk=keep?{x0,y0,rw,rh,st,sc,data:D.slice()}:null,rl=Math.max(2,Math.round(R*.5)),lowP=hbBox(P,rw,rh,rl,3),dw=new Float32Array(rw*rh*3);
 for(let j=0;j<rw*rh;j++)for(let c=0;c<3;c++)dw[j*3+c]=D[j*3+c]*wk[j];
 const lowD=(r)=>{const nn=hbBox(wk,rw,rh,r,1),cc=hbBox(dw,rw,rh,r,3);return{nn,cc}},A=lowD(rl*2),B=lowD(rl*5);
 for(let j=0;j<rw*rh;j++){if(al[j]<=0)continue;const y=(j/rw)|0,x=j-y*rw,k=((y+y0)*w+x+x0)*st;
  for(let c=0;c<3;c++){let ld;if(A.nn[j]>.08)ld=A.cc[j*3+c]/A.nn[j];else if(B.nn[j]>.02)ld=B.cc[j*3+c]/B.nn[j];else ld=lowP[j*3+c];
   const hv=Math.max(0,ld+P[j*3+c]-lowP[j*3+c]),v=D[j*3+c]*(1-al[j])+hv*al[j];arr[k+c]=sc==1?v:Math.round(Math.min(1,v)*sc)}}
 return bk}
function hbRestore(b){const{x0,y0,rw,rh,st,sc,data}=b;for(let y=0;y<rh;y++)for(let x=0;x<rw;x++){const k=((y+y0)*W+x+x0)*st,j=(y*rw+x)*3;for(let c=0;c<3;c++)SRC[k+c]=data[j+c]*sc}}
function hbUp(){const flt=gl.getExtension('OES_texture_float_linear')?gl.LINEAR:gl.NEAREST;tex(0,flt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,W,H,0,gl.RGBA,gl.FLOAT,SRC);dnDirty=true;nDirty=true}
// makes the on-screen working copy match the stroke list (only the strokes that changed are redone)
function healBake(list){list=list||[];if(HB.ref===list||!SRC)return;HB.ref=list;let k=0;while(k<HB.list.length&&k<list.length&&JSON.stringify(HB.list[k])===JSON.stringify(list[k]))k++;
 if(k==HB.list.length&&k==list.length)return;for(let i=HB.bk.length-1;i>=k;i--)if(HB.bk[i])hbRestore(HB.bk[i]);HB.bk.length=k;
 for(let i=k;i<list.length;i++)HB.bk[i]=hbStroke(SRC,4,1,W,H,list[i],true);HB.list=list.map(x=>x);hbUp()}
function hbFull(d,w,h,list){for(const s of list)hbStroke(d,3,65535,w,h,s,false)}
// chooses where to copy texture from: a patch whose surroundings look like the surroundings of the stroke (similar light and similar texture), away from the stroke and the photo edge
function hbPick(q,R,w,h){const Lm=(x,y)=>{const ix=Math.min(w-1,Math.max(0,Math.round(x))),iy=Math.min(h-1,Math.max(0,Math.round(y))),k=(iy*w+ix)*4;return[SRC[k],SRC[k+1],SRC[k+2]]},
 pts=q.map(p=>[p[0]*w,p[1]*h]),step=Math.max(1,Math.floor(pts.length/10)),ring=[];let bx0=1e9,by0=1e9,bx1=-1e9,by1=-1e9;
 for(const p of pts){bx0=Math.min(bx0,p[0]);by0=Math.min(by0,p[1]);bx1=Math.max(bx1,p[0]);by1=Math.max(by1,p[1])}
 for(let i=0;i<pts.length;i+=step)for(let a=0;a<8;a++)ring.push([pts[i][0]+Math.cos(a*Math.PI/4)*R*1.4,pts[i][1]+Math.sin(a*Math.PI/4)*R*1.4]);
 const dg=Math.hypot(bx1-bx0,by1-by0)/2+R*1.6,g=(x,y)=>{const a=Lm(x,y),b=Lm(x+2,y),c=Lm(x,y+2);return Math.abs(a[1]-b[1])+Math.abs(a[1]-c[1])};
 const own=ring.map(p=>[Lm(p[0],p[1]),g(p[0],p[1])]);let best=null,bs=1e18;
 for(const k of [2.2,3.2,4.6,6.5,9])for(let a=0;a<24;a++){const dx=Math.cos(a*Math.PI/12)*(dg*k/1.6+R),dy=Math.sin(a*Math.PI/12)*(dg*k/1.6+R);
  if(Math.hypot(dx,dy)<dg+R*1.5)continue;if(bx0+dx-R*2<0||bx1+dx+R*2>w||by0+dy-R*2<0||by1+dy+R*2>h)continue;
  let sc=0;for(let i=0;i<ring.length;i++){const p=ring[i],c=Lm(p[0]+dx,p[1]+dy);sc+=Math.abs(c[0]-own[i][0][0])+Math.abs(c[1]-own[i][0][1])+Math.abs(c[2]-own[i][0][2])+2*Math.abs(g(p[0]+dx,p[1]+dy)-own[i][1])}
  sc+=k*.002*ring.length;if(sc<bs){bs=sc;best=[dx/w,dy/h]}}
 return best||[Math.min(.2,R*3/w+.05),0]}
function hbSimplify(q,R,w,h){const o=[q[0]];for(let i=1;i<q.length-1;i++){const l=o[o.length-1];if(Math.hypot((q[i][0]-l[0])*w,(q[i][1]-l[1])*h)>R*.35)o.push(q[i])}if(q.length>1)o.push(q[q.length-1]);return o.map(p=>[Math.round(p[0]*1e4)/1e4,Math.round(p[1]*1e4)/1e4])}
let HBQ=null;
window.__sgCancelHealInteraction=()=>{HBQ=null};
{const _pd2=c.onpointerdown;c.onpointerdown=e=>{if(window.__SG_PINCHING__)return;if(HEAL==2&&loaded&&!bf.checked){
  if(HSRCP){HSRC=ap(e);HSRCP=0;hlsrc.classList.remove('on');hln.textContent='Source set. Paint over the blemish; the texture is copied from there. "Auto source" goes back to automatic.';return}
  HBQ=[ap(e)];try{c.setPointerCapture(e.pointerId)}catch(_){}hln.textContent='Painting...';return}_pd2(e)}}
c.addEventListener('pointermove',e=>{if(!window.__SG_PINCHING__&&HBQ)HBQ.push(ap(e))});
c.addEventListener('pointerup',e=>{if(!HBQ)return;const q0=HBQ,R=Math.min(HR,8)/100*W;HBQ=null;if(!q0.length)return;
 const q=hbSimplify(q0,R,W,H),r=Math.min(HR,8)/100,[dx,dy]=HSRC?[HSRC[0]-q[0][0],HSRC[1]-q[0][1]]:hbPick(q,R,W,H);
 V.hb=(V.hb||[]).concat([{q,r:Math.round(r*1e4)/1e4,f:HF/100,dx:Math.round(dx*1e4)/1e4,dy:Math.round(dy*1e4)/1e4}]);draw();push();
 hln.textContent=V.hb.length+' heal stroke'+(V.hb.length>1?'s':'')+(HSRC?' (source you picked)':' (source chosen automatically)')+'.'});
//ENDHEALBRUSH
const apS=document.createElement('details');apS.open=true;apS.innerHTML='<summary>Lens aperture</summary><label class=inline><input type=checkbox id=apon> Aperture effect</label><div class=row><span class=nm>Aperture</span><output>f/2.8</output><input type=range id=apr aria-label="Lens aperture" min=0 max=100 value=29></div><label>Standard stops <select id=aps><option>1.8</option><option>2</option><option>2.8</option><option>4</option><option>5.6</option><option>8</option><option>11</option><option>16</option><option>22</option><option>32</option><option>45</option><option>60</option></select></label><label>Focus on <select id=apm><option value=0>A point</option><option value=1>A horizontal line</option><option value=2>Mask 1 (your subject)</option></select></label><div><button id=apf>Set focus point</button></div><div class=row><span class=nm>In-focus size</span><output>15</output><input type=range id=apz aria-label="In-focus size" min=0 max=50 value=15></div><div class=row><span class=nm>Bokeh highlights</span><output>50</output><input type=range id=apb aria-label="Bokeh highlights" min=0 max=100 value=50></div><p class=muted id=apn>Blur is simulated from your focus point or mask. There is no depth sensor or depth model, so it is an approximation of a real lens, not a measurement.</p>';
hlS.after(apS);const aq=id=>apS.querySelector('#'+id),apon=aq('apon'),apr=aq('apr'),aps=aq('aps'),apm=aq('apm'),apz=aq('apz'),apb=aq('apb'),apf=aq('apf');
let APF=2.8,FOCUS=0;const fOf=t=>Math.round(1.8*Math.pow(60/1.8,t/100)*10)/10,tOf=f=>100*Math.log(f/1.8)/Math.log(60/1.8),pt=el=>{el.style.setProperty('--p',((el.value-el.min)/(el.max-el.min)*100)+'%');el.parentNode.querySelector('output').value=el.id=='apr'?'f/'+APF:el.value};
function apSync(){apon.checked=V.ap>0;if(V.ap>0)APF=V.ap;apr.value=tOf(APF);apm.value=V.fm;apz.value=Math.round(V.fr*100);apb.value=Math.round(V.bk*100);
 const near=[...aps.options].reduce((a,o)=>Math.abs(+o.value-APF)<Math.abs(+a.value-APF)?o:a);aps.value=Math.abs(+near.value-APF)<.06?near.value:'';[apr,apz,apb].forEach(pt)}
const apSet=(f,on)=>{APF=f;if(on!==undefined)apon.checked=on;V.ap=apon.checked?APF:0;apr.value=tOf(APF);pt(apr);draw()};
apr.oninput=()=>{APF=fOf(+apr.value);if(!apon.checked)apon.checked=true;V.ap=APF;pt(apr);drawLive()};apr.onchange=()=>{apSync();push()};
aps.onchange=()=>{if(aps.value){apSet(+aps.value,true);apSync();push()}};apon.onchange=()=>{apSet(APF);apSync();push()};
apm.onchange=()=>{V.fm=+apm.value;const lbl=apm.options[apm.selectedIndex]?.textContent||apm.value;if(V.fm===2){if(!(V.ap>0)){V.ap=APF||2.8;apon.checked=true;apSync()}if(!Array.isArray(masks)||!masks.length){if(loaded){draw();push()}if(typeof st!=='undefined')st.textContent='Focus target set to Mask 1 — add Mask 1 in Masks to target subject depth.';return}}if(loaded){draw();push()}if(typeof st!=='undefined')st.textContent='Lens aperture focus target: '+lbl+'.';};apz.oninput=()=>{V.fr=apz.value/100;pt(apz);drawLive()};apz.onchange=push;apb.oninput=()=>{V.bk=apb.value/100;pt(apb);drawLive()};apb.onchange=push;
apf.onclick=()=>{FOCUS=FOCUS?0:1;apf.classList.toggle('on',!!FOCUS);c.style.cursor=FOCUS?'crosshair':'';apm.value=V.fm=0};
{const _p2=c.onpointerdown;c.onpointerdown=e=>{if(window.__SG_PINCHING__)return;if(FOCUS&&loaded&&!bf.checked){const u=ap(e);V.fx=u[0];V.fy=u[1];V.fm=0;FOCUS=0;apf.classList.remove('on');c.style.cursor='';if(!(V.ap>0)){V.ap=APF;apon.checked=true}apSync();draw();push();return}_p2(e)}}
// automatic analysis (statistics and rules, no neural network)
// ---- Safety check: a CPU copy of the develop shader's exposure, white balance, shadows, highlights, whites, blacks, contrast,
// saturation and dehaze steps. It predicts what an edit will look like on a few thousand sample pixels, so the batch tool can catch
// clipped highlights, crushed shadows, runaway colour and shifted skin tones BEFORE saving, and back off. (Clarity, texture, noise
// reduction and sharpening are spatial and are not part of this prediction.)
const ZERO={ex:0,co:0,wh:0,bl:0,sh:0,hi:0,te:0,ti:0,vi:0,sa:0,dh:0};
function hueOf(r,g,b){const mx=Math.max(r,g,b),d=mx-Math.min(r,g,b);if(d<1e-6)return 0;return(mx==r?((g-b)/d+6)%6:mx==g?(b-r)/d+2:(r-g)/d+4)*60}
function simAt(GX,v){const n=GX.n,P=GX.P,k=Math.pow(2,v.ex||0),gr=1+.3*(v.te||0),gg=1-.3*(v.ti||0),gb=1-.3*(v.te||0),lo=-(v.bl||0)*.15,up=1-(v.wh||0)*.2,cf=1+(v.co||0)*.5,sa=1+(v.sa||0),vi=v.vi||0,sh=v.sh||0,hi=v.hi||0,dh=v.dh||0,Ls=new Float32Array(n),skL=[],skH=[];
 let ch=0,cl=0,chroma=0,wr=0,wg=0,wb=0,wl=0,wc=0;const N=16383;let T=simAt._T;if(!T){T=new Float32Array(N+1);for(let i=0;i<=N;i++){const x=i/N;T[i]=x<=.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-.055}simAt._T=T}
 const e=c=>c<=0?0:c<=1?T[(c*N)|0]:1.055*Math.pow(c,1/2.4)-.055;
 for(let i=0;i<n;i++){let r=e(P[3*i]*k*gr),g=e(P[3*i+1]*k*gg),b=e(P[3*i+2]*k*gb);
  const l=.2126*r+.7152*g+.0722*b,lc=l<0?0:l>1?1:l,a=sh*.35*Math.pow(1-lc,3)+hi*.35*l*l*l;r+=a;g+=a;b+=a;
  r=(r-lo)/(up-lo);g=(g-lo)/(up-lo);b=(b-lo)/(up-lo);r=.5+(r-.5)*cf;g=.5+(g-.5)*cf;b=.5+(b-.5)*cf;
  const gl=.2126*r+.7152*g+.0722*b,m0=Math.max(r,g,b)-Math.min(r,g,b),f=sa*(1+vi*(1-m0));r=gl+(r-gl)*f;g=gl+(g-gl)*f;b=gl+(b-gl)*f;
  if(dh>0){const hz=Math.min(r,g,b)*dh*.85;r=(r-hz)/(1-hz);g=(g-hz)/(1-hz);b=(b-hz)/(1-hz)}else if(dh<0){const t=-dh*.4;r+=(.78-r)*t;g+=(.78-g)*t;b+=(.78-b)*t}
  r=r<0?0:r>1?1:r;g=g<0?0:g>1?1:g;b=b<0?0:b>1?1:b;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),y=.2126*r+.7152*g+.0722*b;Ls[i]=y;if(mx>=.995)ch++;if(mn<=.005)cl++;chroma+=mx-mn;
  if(GX.sk[i]){skL.push(y);skH.push(hueOf(r,g,b))}if(GX.wn[i]){wr+=r;wg+=g;wb+=b;wl+=y;wc++}}
 const sorted=Float32Array.from(Ls).sort(),md=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?a[a.length>>1]:0};
 const wt=wc?Math.max(wr,wg,wb)/wc-Math.min(wr,wg,wb)/wc:0;
 return{wN:wc,wTint:wt,wLum:wc?wl/wc:1,med:sorted[n>>1],hiClip:ch/n,loClip:cl/n,chroma:chroma/n,skN:skL.length,skL:md(skL),skH:md(skH)}}
// look at the predicted result and fix what would look bad; returns the corrected sliders, what it did and anything still doubtful
function guardEdit(GX,o){const v=Object.assign({sa:0},o),B=GX.base,acts=[],r2=x=>Math.round(x*100)/100,ex0=v.ex,note=t=>{if(!acts.includes(t))acts.push(t)};let m;
 for(let it=0;it<14;it++){m=simAt(GX,v);let go=false;const nh=m.hiClip-B.hiClip,nl=m.loClip-B.loClip;
  if(GX.wn&&m.wN>=30&&m.wTint>B.wTint+.03&&(Math.abs(v.te)>.01||Math.abs(v.ti)>.01)){v.te=r2(v.te*.5);v.ti=r2(v.ti*.5);note('neutral whites');go=true}
  else if(GX.wn&&m.wN>=30&&m.wLum<B.wLum-.05&&(v.hi<0||v.ex<0)){if(v.hi<0)v.hi=r2(Math.min(0,v.hi+.15));else v.ex=r2(Math.min(0,v.ex+.15));note('keep whites white');go=true}
  else if(nh>.015){if(v.wh>0){v.wh=r2(Math.max(0,v.wh-.25));note('highlight protection');go=true}else if(v.ex>ex0-.9&&v.ex>-1.5){v.ex=r2(v.ex-.15);note('highlight protection');go=true}}
  else if(nl>.03){if(v.bl<0){v.bl=r2(Math.min(0,v.bl+.15));note('shadow protection');go=true}else if(v.co>-.1){v.co=r2(Math.max(-.1,v.co-.08));note('shadow protection');go=true}}
  else if(m.chroma>B.chroma*1.32+.025&&v.vi>0){v.vi=r2(v.vi*.5);note('colour protection');go=true}
  else if(!GX.special&&!(GX.skin&&m.skN>=20)&&m.med>.58&&v.ex>-1.1){v.ex=r2(v.ex-.12);note('brightness check');go=true}
  else if(!GX.special&&!(GX.skin&&m.skN>=20)&&m.med<.36&&v.ex<ex0+.55&&v.ex<1.25){v.ex=r2(v.ex+.12);note('brightness check');go=true}
  else if(GX.skin&&m.skN>=20){
   if(m.skL<.42&&v.ex<ex0+1&&v.ex<1.25){v.ex=r2(v.ex+.12);note('skin brightness');go=true}
   else if(m.skL>.78&&v.ex>ex0-.4){v.ex=r2(v.ex-.12);note('skin brightness');go=true}
   else if(B.skH>=5&&B.skH<=40&&(m.skH<5||m.skH>40)&&(Math.abs(v.te)>.01||Math.abs(v.ti)>.01)){v.te=r2(v.te*.5);v.ti=r2(v.ti*.5);note('skin tone');go=true}}
  if(!go)break}
 const flags=[];if(m.hiClip-B.hiClip>.03)flags.push('highlights may clip');if(m.loClip-B.loClip>.06)flags.push('shadows may be crushed');
 if(!GX.special&&(m.med>.68||m.med<.25))flags.push('overall brightness uncertain');if(GX.skin&&m.skN>=20&&(m.skH<5||m.skH>40||m.skL<.3||m.skL>.88))flags.push('skin tone may be off');
 if(m.wN>=30&&(m.wTint>B.wTint+.04||m.wLum<B.wLum-.08))flags.push('whites may look tinted or gray');if(Math.abs(v.ex)>=1.25)flags.push('big exposure change');if(!('sa' in o))delete v.sa;return{o:v,acts,flags,m}}
function analyze(){if(!SRC)return null;const n=Math.max(1,Math.round(Math.sqrt(W*H/55000))),N=16383;
 let T=analyze._T;if(!T){T=new Float32Array(N+1);for(let i=0;i<=N;i++)T[i]=enc1(i/N);analyze._T=T}
 const cap=Math.max(1,Math.ceil(H/n)*Math.ceil(W/n)),Y=new Float32Array(cap),L=new Float32Array(cap),R=new Float32Array(cap),G=new Float32Array(cap),B=new Float32Array(cap),S=new Float32Array(cap),PR=new Float32Array(cap),PG=new Float32Array(cap),PB=new Float32Array(cap),SK=new Uint8Array(cap),WN=new Uint8Array(cap);
 let sat=0,cnt=0,ns=0,clip=0,sn2=0,lg=0,skn=0,wnn=0;const bins=[0,0,0,0,0,0],W4=W*4;
 for(let y=0;y<H;y+=n){const rowOff=y*W4;for(let x=0;x<W;x+=n){
  const k=rowOff+x*4,r0=SRC[k],g0=SRC[k+1],b0=SRC[k+2],r=r0<0?0:r0>1?1:r0,g=g0<0?0:g0>1?1:g0,b=b0<0?0:b0>1?1:b0;
  const yl=.2126*r+.7152*g+.0722*b;Y[cnt]=yl;L[cnt]=T[(yl*N)|0];lg+=Math.log(yl+1e-4);
  const mx=r>g?(r>b?r:b):(g>b?g:b),mn=r<g?(r<b?r:b):(g<b?g:b),d=mx-mn,sv=mx>0?d/mx:0;
  if(mx>=.97)clip++;PR[cnt]=r;PG[cnt]=g;PB[cnt]=b;
  const er=T[(r*N)|0]*255,eg=T[(g*N)|0]*255,eb=T[(b*N)|0]*255,cb=128-.168736*er-.331264*eg+.5*eb,cr=128+.5*er-.418688*eg-.081312*eb;
  const emn=er<eg?(er<eb?er:eb):(eg<eb?eg:eb),emx=er>eg?(er>eb?er:eb):(eg>eb?eg:eb);
  const wnv=(emn>170&&emx-emn<14)?1:0,skv=(cb>=77&&cb<=127&&cr>=133&&cr<=173&&er>eg&&eg>=eb*.9&&er>60&&mx<.97&&(er-eb)/er>.12&&(er-eb)/er<.5)?1:0;
  WN[cnt]=wnv;SK[cnt]=skv;wnn+=wnv;skn+=skv;
  if(mn>.003&&mx>.02&&mx<.9){R[ns]=r;G[ns]=g;B[ns]=b;S[ns]=sv;ns++}
  sat+=sv;cnt++;if(sv>.3&&mx>.1){const h=mx==r?((g-b)/d+6)%6:mx==g?(b-r)/d+2:(r-g)/d+4;bins[Math.floor(h)%6]++;sn2++}}}
 // colour cast: gray-world on the less colourful 80% of the mid-tone pixels, so a big green lawn or red wall does not decide the white balance
 let gR=1,gB=1,div=0,medS=0;
 if(ns>50){const ss=S.subarray(0,ns).slice().sort(),thr=ss[Math.floor(ns*.8)];medS=ss[ns>>1];let sr=0,sg=0,sb=0,m=0,a1=0,a2=0,b1=0,b2=0;
  for(let i=0;i<ns;i++)if(S[i]<=thr){sr+=R[i];sg+=G[i];sb+=B[i];m++;const u=Math.log(R[i]/G[i]),v=Math.log(B[i]/G[i]);a1+=u;a2+=u*u;b1+=v;b2+=v*v}
  gR=sg/Math.max(sr,1e-6);gB=sg/Math.max(sb,1e-6);div=Math.sqrt(Math.max(0,a2/m-(a1/m)*(a1/m))+Math.max(0,b2/m-(b1/m)*(b1/m)))}
 const ys=Y.subarray(0,cnt).slice().sort(),q=f=>ys[Math.min(ys.length-1,Math.floor(ys.length*f))],dom=sn2>cnt*.15?Math.max(...bins)/sn2:0;
 let lap=0,lc=0;const lw=Math.ceil(Math.sqrt(W*H/60000)),lw4=lw*4,lww4=lw*W4;
 for(let y=lw;y<H-lw;y+=n){const rowOff=y*W4;for(let x=lw;x<W-lw;x+=n){
  const k=rowOff+x*4,fc=.2126*SRC[k]+.7152*SRC[k+1]+.0722*SRC[k+2];
  const fl=.2126*SRC[k-lw4]+.7152*SRC[k-lw4+1]+.0722*SRC[k-lw4+2],fr=.2126*SRC[k+lw4]+.7152*SRC[k+lw4+1]+.0722*SRC[k+lw4+2];
  const fu=.2126*SRC[k-lww4]+.7152*SRC[k-lww4+1]+.0722*SRC[k-lww4+2],fd=.2126*SRC[k+lww4]+.7152*SRC[k+lww4+1]+.0722*SRC[k+lww4+2];
  lap+=Math.abs(4*fc-fl-fr-fu-fd);lc++}}
 const tot=cnt,stp=Math.max(1,Math.floor(tot/6000)),sn=Math.ceil(tot/stp),PP=new Float32Array(sn*3),ssk=new Uint8Array(sn),swn=new Uint8Array(sn);
 let si=0;for(let i=0;i<tot;i+=stp){PP[si*3]=PR[i];PP[si*3+1]=PG[i];PP[si*3+2]=PB[i];ssk[si]=SK[i];swn[si]=WN[i];si++}
 const skf=skn/Math.max(1,tot),GX={n:si,P:PP.subarray(0,si*3),sk:ssk.subarray(0,si),wn:swn.subarray(0,si),skin:skf>.04&&skf<.5,special:(q(.5)<.05&&q(.998)>.5)||q(.05)>.25||clip/Math.max(1,cnt)>.15};GX.base=simAt(GX,ZERO);
 return{g:GX,wn:wnn/Math.max(1,tot),L:L.subarray(0,cnt),Y:ys,q:{p01:q(.01),p05:q(.05),p10:q(.1),p50:q(.5),p90:q(.9),p99:q(.99),p998:q(.998)},gm:Math.exp(lg/Math.max(1,cnt))-1e-4,clip:clip/Math.max(1,cnt),gR,gB,div,medS,ns:ns/Math.max(1,cnt),dom,sat:sat/Math.max(1,cnt),lap:lap/Math.max(1,lc)}}
function autoColor(A){A=A||analyze();if(!A)return null;const cl=(v,m)=>Math.max(-m,Math.min(m,v)),r=x=>Math.round(x*100)/100,sum=A.gR+A.gB;
 let ti=cl((1-2/sum)/.3,.35),te=cl((A.gR-A.gB)*(1-.3*ti)/.6,.6);
 // how far to trust the estimate: few neutral-ish pixels, one single colour everywhere, or one dominant hue all mean "the scene is coloured", not "the light is"
 let conf=.8;if(A.ns<.1)conf*=.4;else if(A.ns<.25)conf*=.7;if(A.div<.12)conf*=.45;else if(A.div<.25)conf*=.75;if(A.dom>.6)conf*=.6;if(A.medS>.6)conf*=.5;if(A.wn>.04)conf*=.15;
 te=cl(te*conf,.3);ti=cl(ti*conf,.2);return{te:r(te),ti:r(ti),vi:r(Math.max(0,Math.min(.26,(.26-A.sat)*2.0))),conf}}
function autoAI(A,nz){A=A||analyze();if(!A)return null;const t=autoTone(A),col=autoColor(A);nz=nz||estNoise();const r=x=>Math.round(x*100)/100,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),cl01=x=>cl(r(x),0,1),sc=Math.pow(2,t.ex),Y=A.Y,N=Y.length,low=A.q.p50<.05&&A.q.p998>.5;
 let dk=0,br=0;for(let i=0;i<N;i++){const v=enc1(Math.min(1,Y[i]*sc));if(v<.16)dk++;else if(v>.89&&v<.988)br++}dk/=N;br/=N;const sk0=A.g.skin?simAt(A.g,{ex:t.ex}):null,skOk=sk0&&sk0.skN>=20&&sk0.skL>=.45;
 // detect backlit contrasty scenes (dark mids/shadows alongside bright highlights) and smooth highlight tail roll-off
 const hiTail=enc1(Math.min(1,A.q.p99*sc)),backlit=(A.q.p50<.22&&A.q.p90>.52)?cl((A.q.p90-A.q.p50-.28)/.4,0,1):0;
 const lift=Math.max(0,t.ex),base=A.lap<.003?.38:A.lap<.006?.26:.15;
 const shBase=Math.min(1,Math.max(0,(dk-.22)/.35))*.44*(low?.4:1)*(skOk?.38:1)+backlit*.14*(low?.3:1);
 const hiRec=Math.max(Math.min(1,br/.05),cl((hiTail-.88)/.1,0,.7))*.42*(A.clip>.05?.45:1);
 // preserve fine luminance edges & micro-detail while targeting chroma blotches slightly stronger
 const dlVal=Math.min(.55,cl01((1.85*nz.y-.012)/.12+lift*.07));
 const o={ex:cl(t.ex,-1.1,1.25),wh:t.wh,bl:t.bl,co:t.co,te:col.te,ti:col.ti,vi:col.vi,sh:cl01(shBase),hi:-cl01(hiRec),
  dl:dlVal,dc:cl01((3.2*nz.c-.008)/.13+lift*.06),sp:cl01(Math.max(.14,base*cl(1-8*nz.y,.52,1))),tx:cl01((A.lap<.003?.22:A.lap<.006?.17:.14)*cl(1-9*nz.y,.45,1))};
 const gd=guardEdit(A.g,o),xf=[];Object.assign(o,gd.o);if(nz.y>.04)xf.push('very noisy file');if(col.conf<.5&&Math.abs(o.te)+Math.abs(o.ti)>.2)xf.push('white balance uncertain');
 const why=[];if(Math.abs(t.ex)>.25)why.push('exposure '+(t.ex>0?'+':'')+t.ex.toFixed(1));if(Math.abs(o.te)>.05||Math.abs(o.ti)>.05)why.push('white balance'+(col.conf<.5?' (gentle, strong colour in the scene)':''));if(o.sh>.05)why.push(backlit>.25?'backlit shadows lifted':'shadows lifted');if(o.hi<-.05)why.push('highlights recovered');if(o.dl>.05||o.dc>.05)why.push('detail-safe noise reduction');why.push('edge-preserving texture & sharpening '+Math.round(o.sp*100));if(gd.acts.length)why.push('safety-checked ('+gd.acts.join(', ')+')');return{o,why,conf:col.conf,g:A.g,xf,flags:gd.flags.concat(xf),acts:gd.acts}}
// AI Enhance = Auto edit, then the finishing touches a photographer adds by eye: dehaze when the picture is flat and milky,
// clarity for mid-tone punch, texture for fine detail without haloing. All of it backs off on noisy files and night scenes. lv: .6 natural, 1 balanced, 1.4 strong.
function enhanceAI(lv){lv=lv||1;const A=analyze();if(!A)return null;const nz=estNoise(),base=autoAI(A,nz);if(!base)return null;
 const o2=Object.assign({},base.o),q=A.q,r=x=>Math.round(x*100)/100,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),sc=Math.pow(2,o2.ex),d=v=>enc1(Math.min(1,v*sc));
 const spread=d(q.p90)-d(q.p10),lo=d(q.p01),low=q.p50<.05&&q.p998>.5,quiet=cl(1-11*nz.y,.35,1)*(low?.55:1),flat=cl((.55-spread)/.3,0,1),haze=cl((lo-.09)/.15,0,1)*flat*(q.p05>.25?.35:1);
 o2.dh=r(cl(.38*haze*lv,0,.42));o2.cy=r(cl((.09+.19*flat)*lv*quiet,0,.34));o2.tx=r(cl((A.lap<.003?.30:A.lap<.006?.22:.16)*lv*quiet,.16,.34));
 o2.vi=r(cl(o2.vi+.04*lv,0,.30));o2.sp=r(Math.max(.14,o2.sp*(quiet<.6?.74:.90)));
 const gd=guardEdit(base.g,o2);Object.assign(o2,gd.o);const why=base.why.slice();if(gd.acts.length)why.push('safety-checked again ('+gd.acts.join(', ')+')');if(o2.dh>.05)why.push('dehaze');why.push('clarity','micro-texture');return{o:o2,why,conf:base.conf,g:base.g,xf:base.xf,flags:gd.flags.concat(base.xf||[]),acts:base.acts.concat(gd.acts)}}
acb.onclick=()=>runQuickAiAction('Auto Color',()=>{const c2=autoColor();if(!c2){st.textContent='Open a photo first';return}Object.assign(V,{te:c2.te,ti:c2.ti,vi:c2.vi});sync();draw();push();st.textContent='Auto color: temperature '+c2.te+', tint '+c2.ti+', vibrance '+Math.round(c2.vi*100)+(c2.conf<.5?' (gentle, the scene is dominated by one colour)':'')+'. Ctrl+Z undoes it.'});
window.runEnhanceAiDirect=()=>runQuickAiAction('AI Enhance',()=>{const r=enhanceAI(+aenl.value||1);if(!r){st.textContent='Open a photo first';return}const prevSnap=typeof snap==='function'?snap():'';Object.assign(V,r.o);if(typeof snap==='function'&&snap()===prevSnap){V.co=Math.round(Math.max(-1,Math.min(1,(V.co||0)+.08))*100)/100;V.vi=Math.round(Math.max(-1,Math.min(1,(V.vi||0)+.07))*100)/100;V.cy=Math.round(Math.max(-1,Math.min(1,(V.cy||0)+.08))*100)/100;V.tx=Math.round(Math.max(-1,Math.min(1,(V.tx||0)+.06))*100)/100}dnDirty=true;sync();draw();push();st.textContent='AI Enhance set: '+r.why.join(', ')+'. Ctrl+Z undoes it.';return r});
aen.onclick=()=>window.runEnhanceAiDirect();
aa.onclick=()=>runQuickAiAction('Auto Edit',()=>{const r=autoAI();if(!r){st.textContent='Open a photo first';return}Object.assign(V,r.o);dnDirty=true;sync();draw();push();st.textContent='Auto edit set: '+r.why.join(', ')+'. Ctrl+Z undoes it.'});
