/* ShutterGlass client part 02/07: masks. Classic script (not a module) on purpose: all parts share one global scope and run in this order. */
function renderBrush(m){const x=bc(m).getContext('2d');x.clearRect(0,0,bw,bh);x.globalCompositeOperation='source-over';
 if(m.ai){let im=aiI[m.id];if(!im||im._s!==m.ai){im=new Image();im._s=m.ai;im.onload=()=>renderBrush(m);im.src=m.ai;aiI[m.id]=im}if(im.complete&&im.naturalWidth)x.drawImage(im,0,0,bw,bh)}
 for(const s of m.strokes)stroke(x,s);
 if(m.fe>0&&'filter' in x){const k=bc({id:'f'+m.id}),kx=k.getContext('2d');kx.clearRect(0,0,bw,bh);kx.drawImage(bc(m),0,0);x.clearRect(0,0,bw,bh);x.filter='blur('+(m.fe*bw/120).toFixed(2)+'px)';x.drawImage(k,0,0);x.filter='none'}
 brushDirty=true}
function packB(){const d=new Uint8Array(bw*bh*4);masks.slice(0,4).forEach((m,i)=>{if(m.t=='br'){const a=bc(m).getContext('2d').getImageData(0,0,bw,bh).data;const ct=m.ct>0?1+m.ct*8:1;for(let j=0;j<bw*bh;j++){let v=a[j*4+3];if(ct>1&&v>0&&v<255)v=Math.max(0,Math.min(255,(v-127.5)*ct+127.5));d[j*4+i]=v}}});
 gl.activeTexture(gl.TEXTURE2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,bw,bh,0,gl.RGBA,gl.UNSIGNED_BYTE,d)}
function runDN(F,l,k2){F=F||fb;l=l??V.dl;k2=k2??V.dc;gl.bindFramebuffer(gl.FRAMEBUFFER,F);gl.viewport(0,0,W,H);gl.useProgram(PD);gl.uniform1i(UD('T'),0);
 gl.uniform1f(UD('dl'),l);gl.uniform1f(UD('dc'),k2);gl.activeTexture(gl.TEXTURE0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(P);if(F==fb)dnDirty=false;else nDirty=false}
function setU(v,ms,b){for(const k in v)if(k!='dl'&&k!='dc')gl.uniform1f(U(k),v[k]);
 const A=f=>{const r=[0,0,0,0];ms.forEach((m,i)=>r[i]=f(m));return r};
 for(const k of ['ex','co','sa','te','sh','sp','nr'])gl.uniform1fv(U('m'+k),A(m=>m.a[k]||0));
 gl.uniform1iv(U('mt'),A(m=>({lin:1,rad:2,br:3,lum:4,col:5}[m.t])));gl.uniform1fv(U('minv'),A(m=>m.inv));
 const g=new Float32Array(16);ms.forEach((m,i)=>g.set(m.t=='lin'?m.p:m.t=='lum'?[m.lo,m.hi,m.f,0]:m.t=='col'?[...m.col,m.tol]:[m.c[0],m.c[1],m.r,m.f],i*4));gl.uniform4fv(U('mg'),g);
 gl.uniform1i(U('sm'),!b&&tool.show&&sel>=0&&sel<4?sel:-1);
 const hs=new Float32Array(24);for(let i=0;i<8;i++){hs[i*3]=v['h'+i]||0;hs[i*3+1]=v['s'+i]||0;hs[i*3+2]=v['l'+i]||0}gl.uniform3fv(U('hsl'),hs);
 const cc=!!(v.pr||v.pg||v.pb);gl.uniform1f(U('ucc'),cc?1:0);
 if(cc){const I=[[0,0],[1,1]],R=lut(v.pr||I),G=lut(v.pg||I),B_=lut(v.pb||I),dd=new Uint8Array(1024);for(let i=0;i<256;i++){dd[i*4]=R[i];dd[i*4+1]=G[i];dd[i*4+2]=B_[i];dd[i*4+3]=255}gl.activeTexture(gl.TEXTURE9);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,256,1,0,gl.RGBA,gl.UNSIGNED_BYTE,dd);gl.activeTexture(gl.TEXTURE0)}
 const sp_=v.hs||[],A4=new Float32Array(32),A2=new Float32Array(16);sp_.slice(0,8).forEach((t,i)=>{A4.set([t.x,t.y,t.r,t.f],i*4);A2.set([t.dx,t.dy],i*2)});
 gl.uniform1i(U('nsp'),Math.min(8,sp_.length));gl.uniform4fv(U('spt'),A4);gl.uniform2fv(U('sps'),A2);gl.uniform1f(U('clp'),0)}
const _parentBefore={photoId:0,parentId:0,tex:null,loading:0};
function _freeParentBefore(){if(_parentBefore.tex){try{gl.deleteTexture(_parentBefore.tex)}catch(_){}_parentBefore.tex=null}_parentBefore.parentId=0;_parentBefore.photoId=0;_parentBefore.loading=0}
function _getParentBeforeId(){
 if(!curId)return 0;
 const ctxPid=(window.CMCTX&&window.CMCTX.lastGenId==curId&&window.CMCTX.lastGenParentId)?Number(window.CMCTX.lastGenParentId):0;
 if(ctxPid&&ctxPid!=curId)return ctxPid;
 const ph=(typeof PH!=='undefined'&&Array.isArray(PH))?PH.find(x=>x.id==curId):null;
 const m=ph&&ph.master?Number(ph.master):0;
 return(m&&m!=curId)?m:0;
}
function _ensureParentBeforeTex(){
 const pid=_getParentBeforeId();
 if(!pid){if(_parentBefore.tex)_freeParentBefore();return null}
 if(_parentBefore.parentId===pid&&_parentBefore.photoId===curId&&_parentBefore.tex)return _parentBefore.tex;
 if(_parentBefore.loading===pid)return _parentBefore.tex;
 _parentBefore.loading=pid;_parentBefore.photoId=curId;
 fetch('/decode/'+pid+'?max=1400').then(r=>r.ok?r.arrayBuffer():null).then(buf=>{
  if(!buf||_getParentBeforeId()!==pid)return;
  const [pw,ph]=new Uint32Array(buf,0,2),d=new Uint16Array(buf,8),px=new Float32Array(pw*ph*4);
  for(let i=0,j=0;i<pw*ph;i++){px[j++]=d[i*3]/65535;px[j++]=d[i*3+1]/65535;px[j++]=d[i*3+2]/65535;px[j++]=1}
  if(_parentBefore.tex){try{gl.deleteTexture(_parentBefore.tex)}catch(_){}}
  const flt=gl.getExtension('OES_texture_float_linear')?gl.LINEAR:gl.NEAREST;
  gl.activeTexture(gl.TEXTURE11);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,flt);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,pw,ph,0,gl.RGBA,gl.FLOAT,px);
  gl.activeTexture(gl.TEXTURE0);
  _parentBefore.tex=t;_parentBefore.parentId=pid;_parentBefore.loading=0;
  if(loaded&&SPL)draw();
 }).catch(()=>{_parentBefore.loading=0});
 return _parentBefore.tex;
}
function draw(){if(!loaded)return;const b=bf.checked;healBake(b?null:V.hb);const v=b?D:V,ms=b?[]:masks.slice(0,4),dn=!!fb&&(v.dl>0||v.dc>0);
 if(dn&&dnDirty)runDN();if(fb2&&nDirty&&ms.some(m=>(m.a.nr||0)>0))runDN(fb2,.8,.8);if(brushDirty){packB();brushDirty=false}
 const cropHold=!!window.__SG_CROP_ACTIVE&&!b;
 const dv=cropHold?{...v,cl:0,cr:0,ct:0,cb:0}:v;
 const oddRot=((dv.rot|0)%2+2)%2===1,rw=oddRot?H:W,rh=oddRot?W:H;
 gl.useProgram(P);CFW=Math.max(1,Math.round(rw*(1-dv.cl-dv.cr)));CFH=Math.max(1,Math.round(rh*(1-dv.ct-dv.cb)));
 {const ps=previewScale(CFW,CFH),cw=Math.max(1,Math.round(CFW*ps)),ch=Math.max(1,Math.round(CFH*ps));if(c.width!==cw)c.width=cw;if(c.height!==ch)c.height=ch}
 gl.viewport(0,0,c.width,c.height);
 gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,1,0,gl.RED,gl.UNSIGNED_BYTE,lut(b?[[0,0],[1,1]]:pts));
 setU(dv,ms,b);gl.uniform1f(U('clp'),CLIP&&!b?1:0);gl.uniform2f(U('O'),c.width,c.height);gl.uniform2f(U('S'),W,H);
 gl.uniform1i(U('T'),dn?3:0);
 const LYS=b?[]:lyr();if(LYS.length){lyTargets(LAYC,c.width,c.height);gl.bindFramebuffer(gl.FRAMEBUFFER,LAYC.f[0]);gl.uniform1f(U('clp'),0)}
 gl.activeTexture(gl.TEXTURE0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 if(LYS.length){runLayers(LAYC,LYS,c.width,c.height,0,0,c.width,c.height,null);gl.useProgram(P)}
 if(SPL&&!b){const vb={...D,cl:dv.cl,cr:dv.cr,ct:dv.ct,cb:dv.cb,an:dv.an,fl:dv.fl,fv:dv.fv,rot:dv.rot},x0=Math.round(c.width*SPX);
  const pTex=_ensureParentBeforeTex();
  gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,1,0,gl.RED,gl.UNSIGNED_BYTE,lut([[0,0],[1,1]]));
  setU(vb,[],true);gl.uniform1i(U('T'),0);gl.activeTexture(gl.TEXTURE0);
  if(pTex)gl.bindTexture(gl.TEXTURE_2D,pTex);
  gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,x0,c.height);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.SCISSOR_TEST);
  if(pTex&&_texUnits.has(0))gl.bindTexture(gl.TEXTURE_2D,_texUnits.get(0))}
 drawCurve();placeDV();histo()}
// before/after split, histogram
function placeDV(){if(!SPL||bf.checked||!loaded){dv.hidden=true;return}const a=c.getBoundingClientRect(),b=document.getElementById('v').getBoundingClientRect();
 const pctB=Math.round(SPX*100),pctA=100-pctB,hasPar=!!_getParentBeforeId();
 dv.hidden=false;dv.style.left=(a.left-b.left+VW.scrollLeft)+'px';dv.style.top=(a.top-b.top+VW.scrollTop)+'px';dv.style.width=a.width+'px';dv.style.height=a.height+'px';dv.style.setProperty('--sx',SPX);
 dv.dataset.splitRatio=SPX.toFixed(3);dv.dataset.comparing=hasPar?'parent-original':'current-original';
 const dlEl=dv.querySelector('.dl'),drEl=dv.querySelector('.dr');
 if(dlEl)dlEl.textContent=(hasPar?'Original':'Before')+' '+pctB+'%';
 if(drEl)drEl.textContent=(hasPar?'AI Edited':'After')+' '+pctA+'%';
 if(typeof dvb!=='undefined'&&dvb){dvb.tabIndex=0;dvb.setAttribute('role','slider');dvb.setAttribute('aria-label','Before and After split position');dvb.setAttribute('aria-valuemin','2');dvb.setAttribute('aria-valuemax','98');dvb.setAttribute('aria-valuenow',String(pctB))}}
sv.onclick=async()=>{if(!loaded&&typeof PH!=='undefined'&&Array.isArray(PH)&&PH.length&&typeof openPhoto==='function'){await openPhoto((typeof selId!=='undefined'&&selId)||PH[0].id)}SPL=SPL?0:1;if(SPL&&(SPX<0.02||SPX>0.98))SPX=0.5;sv.classList.toggle('on',!!SPL);sv.setAttribute('aria-pressed',SPL?'true':'false');sv.dataset.splitActive=SPL?'1':'0';if(typeof st!=='undefined')st.textContent=SPL?'Split Before / After active (drag center handle or use Left/Right arrows to compare).':'Split Before / After off.';draw()};
dvb.onpointerdown=ev=>{ev.stopPropagation();try{dvb.setPointerCapture(ev.pointerId)}catch(_){}const a=c.getBoundingClientRect();if(a.width>0){SPX=Math.min(.98,Math.max(.02,(ev.clientX-a.left)/a.width));draw()}};
dvb.onpointermove=ev=>{if(!dvb.hasPointerCapture||!dvb.hasPointerCapture(ev.pointerId))return;const a=c.getBoundingClientRect();if(a.width>0){SPX=Math.min(.98,Math.max(.02,(ev.clientX-a.left)/a.width));draw()}};
dvb.onkeydown=ev=>{if(!SPL)return;if(ev.key==='ArrowLeft'){ev.preventDefault();SPX=Math.max(.02,SPX-0.05);draw()}else if(ev.key==='ArrowRight'){ev.preventDefault();SPX=Math.min(.98,SPX+0.05);draw()}};
window.sgBeforeAfterSplit={
 toggle:()=>sv.onclick(),
 setRatio:r=>{const v=Number(r);if(Number.isFinite(v)){SPX=Math.min(.98,Math.max(.02,v>1?v/100:v));if(!SPL&&typeof sv!=='undefined')sv.onclick();else draw()}return SPX},
 getState:()=>({active:!!SPL,ratio:SPX,hasParentComparison:!!_getParentBeforeId()})
};
addEventListener('resize',placeDV);
addEventListener('keydown',ev=>{const t=ev.target;if(ev.ctrlKey||ev.metaKey||ev.altKey||(t&&/INPUT|SELECT|TEXTAREA/.test(t.tagName)&&t.type!='range'&&t.type!='checkbox'))return;
 if(!loaded||document.body.dataset.m=='lib')return;if(ev.key=='y'||ev.key=='Y')sv.onclick();else if(ev.key=='\\'){bf.checked=!bf.checked;draw()}});
const hc=document.createElement('canvas'),hk=hc.getContext('2d',{willReadFrequently:true}),hgx=hg.getContext('2d');
function histo(){if(HQ)return;const w0=90-(performance.now()-HT);if(w0>0){HQ=setTimeout(()=>{HQ=0;histo()},w0);return}HQ=requestAnimationFrame(()=>{HQ=0;HT=performance.now();if(!loaded||c.width<2)return;
 const sx=SPL&&!bf.checked?Math.round(c.width*SPX):0,sw=Math.max(1,c.width-sx),k=Math.min(1,160/Math.max(sw,c.height)),w=Math.max(1,Math.round(sw*k)),h=Math.max(1,Math.round(c.height*k));
 hc.width=w;hc.height=h;hk.drawImage(c,sx,0,sw,c.height,0,0,w,h);const d=hk.getImageData(0,0,w,h).data,B=[0,1,2].map(()=>new Uint32Array(256));let lo=0,hi=0;
 for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];B[0][r]++;B[1][g]++;B[2][b]++;if(r<=2&&g<=2&&b<=2)lo++;if(r>=253||g>=253||b>=253)hi++}
 let mx=1;for(const a of B)for(let j=2;j<254;j++)mx=Math.max(mx,a[j]);mx*=1.15;const X=hg.width,Y=hg.height,n=w*h;hgx.clearRect(0,0,X,Y);hgx.globalCompositeOperation='lighter';
 ['rgba(235,70,70,.8)','rgba(60,200,90,.8)','rgba(70,120,255,.8)'].forEach((col,ci)=>{hgx.fillStyle=col;hgx.beginPath();hgx.moveTo(0,Y);for(let j=0;j<256;j++)hgx.lineTo(j/255*X,Y-Math.min(1,B[ci][j]/mx)*(Y-2));hgx.lineTo(X,Y);hgx.fill()});
 hgx.globalCompositeOperation='source-over';hn.textContent='Shadows clipped '+(100*lo/n).toFixed(1)+'%  |  Highlights clipped '+(100*hi/n).toFixed(1)+'%'})}
// history
let hist=[],hx=-1;const snap=()=>JSON.stringify({V,pts,masks,layers});
function syncHistUI(){const canUn=Boolean(typeof loaded!=='undefined'&&loaded&&hx>0),canRe=Boolean(typeof loaded!=='undefined'&&loaded&&hx>=0&&hx<hist.length-1);if(typeof un!=='undefined'&&un){un.disabled=!canUn;un.setAttribute('aria-disabled',canUn?'false':'true');un.title=canUn?`Undo (step ${hx+1}/${hist.length})`:'Undo (no earlier edit steps)';un.dataset.step=`${Math.max(0,hx+1)}/${hist.length}`}if(typeof re!=='undefined'&&re){re.disabled=!canRe;re.setAttribute('aria-disabled',canRe?'false':'true');re.title=canRe?`Redo (step ${hx+2}/${hist.length})`:'Redo (no later edit steps)';re.dataset.step=`${Math.max(0,hx+1)}/${hist.length}`}}
function push(){const s=snap();if(hist[hx]===s){syncHistUI();return}hist=hist.slice(0,hx+1);hist.push(s);if(hist.length>150)hist=hist.slice(-150);hx=hist.length-1;syncHistUI();queueSave();window.dispatchEvent(new CustomEvent('sg:history-changed',{detail:{hx,length:hist.length}}))}
function load(s){const o=JSON.parse(s);V=o.V;pts=o.pts;masks=o.masks;layers=lyFix(o.layers);sel=Math.min(sel,masks.length-1);masks.forEach(m=>m.t=='br'&&renderBrush(m));dnDirty=true;brushDirty=true;sync();ui();draw();syncHistUI();if(window.sgOnboardingAcademy&&typeof window.sgOnboardingAcademy.syncBeginnerPanelValues==='function')window.sgOnboardingAcademy.syncBeginnerPanelValues();window.dispatchEvent(new CustomEvent('sg:history-changed',{detail:{hx,length:hist.length}}))}
function sync(){for(const k in EL){EL[k].value=V[k]*SC[k];paint(EL[k])}if(typeof cmSync=='function')cmSync();if(typeof ccSync=='function')ccSync();if(typeof apSync=='function')apSync();ifl.checked=V.fl>0;if(typeof ifv!=='undefined'&&ifv)ifv.checked=V.fv>0;lyRender()}
un.onclick=async()=>{if(!loaded&&typeof PH!=='undefined'&&Array.isArray(PH)&&PH.length&&typeof openPhoto==='function'){await openPhoto((typeof selId!=='undefined'&&selId)||PH[0].id);syncHistUI();if(typeof st!=='undefined')st.textContent='Loaded active photo history.';return}if(loaded&&hx>=0&&snap()!==hist[hx])push();if(hx===0&&loaded){const defSnap=JSON.stringify({V:{...D},pts:[[0,0],[1,1]],masks:[],layers:[]});if(hist[0]!==defSnap){hist.unshift(defSnap);hx=1}}if(hx>0){hx--;load(hist[hx]);queueSave();un.dataset.lastAction='undo:'+hx;if(typeof st!=='undefined')st.textContent=`Undo: restored edit step ${hx+1} of ${hist.length}.`}else{syncHistUI();un.dataset.lastAction='undo:boundary';if(typeof st!=='undefined')st.textContent='Nothing to undo (already at earliest edit state).'}};
re.onclick=async()=>{if(!loaded&&typeof PH!=='undefined'&&Array.isArray(PH)&&PH.length&&typeof openPhoto==='function'){await openPhoto((typeof selId!=='undefined'&&selId)||PH[0].id);syncHistUI();if(typeof st!=='undefined')st.textContent='Loaded active photo history.';return}if(hx<hist.length-1){hx++;load(hist[hx]);queueSave();re.dataset.lastAction='redo:'+hx;if(typeof st!=='undefined')st.textContent=`Redo: restored edit step ${hx+1} of ${hist.length}.`}else{syncHistUI();re.dataset.lastAction='redo:boundary';if(typeof st!=='undefined')st.textContent='Nothing to redo (already at latest edit state).'}};
onkeydown=e=>{if(e.ctrlKey||e.metaKey){const k=e.key.toLowerCase();if(k=='z'){e.preventDefault();(e.shiftKey?re:un).onclick()}if(k=='y'){e.preventDefault();re.onclick()}}};
const OUT={};let cur=s;
const fmt=(k,v)=>{const d=k=='ex'?2:['an','cl','cr','ct','cb'].includes(k)?1:0;return(v>0&&['ex','co','hi','sh','wh','bl','te','ti','vi','sa','an','tx','cy','dh','vg','dsx','vt','hz','zm','ca','h','s','l'].includes(k)?'+':'')+Number(v).toFixed(d)};
function paint(el){el.style.setProperty('--p',((el.value-el.min)/(el.max-el.min)*100)+'%');OUT[el.id].value=fmt(el.id.slice(1),el.value)}
for(const r of C){if(r.length==1){cur=document.createElement('details');cur.open=true;cur.innerHTML='<summary>'+r[0]+'</summary>';s.appendChild(cur);continue}
 const [k,n,lo=-100,hi=100,st_=1,sc=100]=r;SC[k]=sc;
 cur.insertAdjacentHTML('beforeend',`<div class=row><span class=nm>${n}</span><output></output><input type=range id=i${k} aria-label="${n}" min=${lo} max=${hi} step=${st_} value=0></div>`);
 const el=EL[k]=document.getElementById('i'+k);OUT[el.id]=el.parentNode.querySelector('output');paint(el);
 el.oninput=()=>{V[k]=el.value/sc;if(k=='dl'||k=='dc')dnDirty=true;paint(el);drawLive()};el.onchange=push;el.ondblclick=()=>{el.value=0;el.oninput();push()};
 {let _lt=0;el.addEventListener('touchend',()=>{const n=Date.now();if(n-_lt<280){el.value=0;el.oninput();push();_lt=0}else _lt=n},{passive:true})}}
ifl.onchange=()=>{V.fl=ifl.checked?1:0;draw();push()};if(typeof ifv!=='undefined'&&ifv)ifv.onchange=()=>{V.fv=ifv.checked?1:0;draw();push()};bf.onchange=draw;
r.onclick=()=>{V={...D};pts=[[0,0],[1,1]];masks=[];layers=[];lsel=-1;sel=-1;dnDirty=true;brushDirty=true;sync();ui();draw();push()};
// mask UI
const NM={lin:'Linear',rad:'Radial',br:'Brush',lum:'Luminance range',col:'Color range'};
function addMask(t){if(masks.length>=4){st.textContent='Up to 4 masks';return}
 masks.push({id:++mid,t,p:[.2,.5,.8,.5],c:[.5,.5],r:.25,f:t=='lum'?.1:.5,inv:0,a:{ex:0,co:0,sa:0,te:0,sh:0,sp:0,nr:0},strokes:[],size:4,lo:.5,hi:1,col:[.5,.5,.5],tol:.2});sel=masks.length-1;brushDirty=true;ui();draw();push();st.textContent=({lin:'Linear mask added. Drag on the photo from where the effect should be strongest to where it fades out, or click once. Drag the white dots to adjust.',rad:'Radial mask added. Drag out from the centre on the photo, or click once. Drag the centre dot to move it and the edge dot to resize it.',br:'Brush mask added. Paint on the photo.',lum:'Luminance mask added. Choose the brightness range with the sliders.',col:'Color mask added. Click the photo to pick the color.'})[t]||''}
function delM(i){masks.splice(i,1);sel=Math.min(sel,masks.length-1);brushDirty=true;ui();draw();push()}
ml.onclick=()=>addMask('lin');mn.onclick=()=>addMask('lum');mo.onclick=()=>addMask('col');mr.onclick=()=>addMask('rad');mb.onclick=()=>addMask('br');
function ui(){ms.innerHTML=masks.map((m,i)=>`<div><label><input type=radio name=sm ${i==sel?'checked':''} onclick="sel=${i};ui();draw()"> ${i+1} ${m.nm||NM[m.t]}</label><button onclick="delM(${i})">Delete</button></div>`).join('');
  const m=masks[sel];mp.innerHTML=!m?'':[['ex','Exposure',-5,5,.01,1],['co','Contrast'],['sa','Saturation'],['te','Temp'],['sh','Shadows'],['sp','Sharpening',0],['nr','Noise reduction',0]].map(([k,n,lo=-100,hi=100,sp=1,sc=100])=>
  `<label>${n}<input type=range id="msk-${sel}-${k}" aria-label="${n}" min=${lo} max=${hi} step=${sp} value=${m.a[k]*sc} oninput="masks[sel].a.${k}=this.value/${sc};drawLive()" onchange="push()"></label>`).join('')
  +(m.t=='rad'?`<label>Feather<input type=range id="msk-${sel}-rad-fe" aria-label="Radial Feather" min=0 max=100 value=${m.f*100} oninput="masks[sel].f=this.value/100;drawLive()" onchange="push()"></label>`:'')
  +(m.t=='lum'?`<label>Range low<input type=range id="msk-${sel}-lum-lo" aria-label="Luminance Range low" min=0 max=100 value=${m.lo*100} oninput="masks[sel].lo=this.value/100;drawLive()" onchange="push()"></label><label>Range high<input type=range id="msk-${sel}-lum-hi" aria-label="Luminance Range high" min=0 max=100 value=${m.hi*100} oninput="masks[sel].hi=this.value/100;drawLive()" onchange="push()"></label><label>Feather<input type=range id="msk-${sel}-lum-fe" aria-label="Luminance Feather" min=0 max=50 value=${m.f*100} oninput="masks[sel].f=this.value/100;drawLive()" onchange="push()"></label>`:'')
  +(m.t=='col'?`<label>Tolerance<input type=range id="msk-${sel}-col-tol" aria-label="Color Tolerance" min=1 max=100 value=${m.tol*100} oninput="masks[sel].tol=this.value/100;drawLive()" onchange="push()"></label>`:'')
  +(m.t=='br'?`<label>Brush size<input type=range id="msk-${sel}-br-sz" aria-label="Brush size" min=1 max=30 value=${m.size} oninput="masks[sel].size=+this.value"></label><label>Hardness<input type=range id="msk-${sel}-br-hd" aria-label="Brush hardness" min=0 max=100 value=${Math.round((tool.hd??.5)*100)} oninput="tool.hd=this.value/100"></label><label>Flow<input type=range id="msk-${sel}-br-fl" aria-label="Brush flow" min=5 max=100 value=${Math.round((tool.fl??1)*100)} oninput="tool.fl=this.value/100"></label><label><input type=checkbox ${tool.erase?'checked':''} onchange="tool.erase=this.checked?1:0"> Erase</label><label title="The brush stops at real edges: it only paints pixels with a colour close to what is under the stroke"><input type=checkbox ${tool.sn?'checked':''} onchange="tool.sn=this.checked?1:0"> Snap to edges</label><label>Feather<input type=range id="msk-${sel}-br-fe" aria-label="Brush Feather" min=0 max=100 value=${Math.round((m.fe||0)*100)} oninput="masks[sel].fe=this.value/100;renderBrush(masks[sel]);drawLive()" onchange="push()"></label><label>Contrast<input type=range id="msk-${sel}-br-ct" aria-label="Brush Contrast" min=0 max=100 value=${Math.round((m.ct||0)*100)} oninput="masks[sel].ct=this.value/100;brushDirty=true;drawLive()" onchange="push()"></label><div><button onclick="refineEdges()" title="Re-solve the edge of this mask at the photo's working resolution so hair and fine detail are kept">Refine edges</button></div>`:'')
 +`<label><input type=checkbox ${m.inv?'checked':''} onchange="masks[sel].inv=this.checked?1:0;draw();push()"> Invert</label><label><input type=checkbox ${tool.show?'checked':''} onchange="tool.show=this.checked?1:0;draw()"> Show mask</label><p>${m.t=='br'?'Paint on the photo.':m.t=='col'?'Click the photo to pick a color.':m.t=='lum'?'Use the range sliders.':(m.t=='lin'?'Drag on the photo, or click once. Drag the dots to adjust. Full effect at the solid line, none at the dashed line.':'Drag out from the centre, or click once. Drag the dots to move or resize.')}</p>`}
function rotDims(v){const r=((v&&v.rot)|0)&3;return(r===1||r===3)?[H,W]:[W,H]}
function geoQ(q,v,rw,rh){let gx=q[0]-.5,gy=q[1]-.5;const ar=(rw||W)/(rh||H),r2=gx*ar*gx*ar+gy*gy,k=1+v.dsx*.6*r2;gx*=k;gy*=k;gx*=1+v.vt*.7*gy;gy*=1+v.hz*.7*gx;const z=1+v.zm*.5;return[gx/z+.5,gy/z+.5]}
function toImg(px,py){const cl=window.__SG_CROP_ACTIVE?0:V.cl,cr=window.__SG_CROP_ACTIVE?0:V.cr,ct=window.__SG_CROP_ACTIVE?0:V.ct,cb=window.__SG_CROP_ACTIVE?0:V.cb,[rw,rh]=rotDims(V);
 let q=[cl+px*(1-cl-cr),ct+py*(1-ct-cb)];if(V.fl>.5)q[0]=1-q[0];if(V.fv>.5)q[1]=1-q[1];q=geoQ(q,V,rw,rh);
 const dx=(q[0]-.5)*rw,dy=(q[1]-.5)*rh,a=V.an*Math.PI/180;
 const ux=(Math.cos(a)*dx-Math.sin(a)*dy)/rw+.5,uy=(Math.sin(a)*dx+Math.cos(a)*dy)/rh+.5,r=((V.rot|0)%4+4)%4;
 if(r===1)return[uy,1-ux];if(r===2)return[1-ux,1-uy];if(r===3)return[1-uy,ux];return[ux,uy]}
const ap=e=>{const b=c.getBoundingClientRect();return toImg((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)};let dr=0,hd=null,pl=null,lu=null,mpos=null;
const cpos=e=>{const b=c.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
function toView(u){const b=c.getBoundingClientRect(),a=V.an*Math.PI/180,[rw,rh]=rotDims(V),r=((V.rot|0)%4+4)%4;
 const cl=window.__SG_CROP_ACTIVE?0:V.cl,cr=window.__SG_CROP_ACTIVE?0:V.cr,ct=window.__SG_CROP_ACTIVE?0:V.ct,cb=window.__SG_CROP_ACTIVE?0:V.cb;
 let rx=u[0],ry=u[1];if(r===1){rx=1-u[1];ry=u[0]}else if(r===2){rx=1-u[0];ry=1-u[1]}else if(r===3){rx=u[1];ry=1-u[0]}
 const dx=(rx-.5)*rw,dy=(ry-.5)*rh;let qx=(Math.cos(a)*dx+Math.sin(a)*dy)/rw+.5,qy=(-Math.sin(a)*dx+Math.cos(a)*dy)/rh+.5;
 if(V.fl>.5)qx=1-qx;if(V.fv>.5)qy=1-qy;let px=(qx-cl)/(1-cl-cr),py=(qy-ct)/(1-ct-cb);
 for(let i=0;i<4;i++){const t=toImg(px,py);let ex=t[0]-u[0],ey=t[1]-u[1],vx=ex,vy=ey;
  if(r===1){vx=-ey;vy=ex}else if(r===2){vx=-ex;vy=-ey}else if(r===3){vx=ey;vy=-ex}
  px-=vx*(1-cl-cr);py-=vy*(1-ct-cb)}return[px*b.width,py*b.height]}
function handles(m){const b=c.getBoundingClientRect(),[rw]=rotDims(V),cl_=window.__SG_CROP_ACTIVE?0:V.cl,cr_=window.__SG_CROP_ACTIVE?0:V.cr;
 if(m.t=='lin'){const A=toView([m.p[0],m.p[1]]),B=toView([m.p[2],m.p[3]]);return[{k:'a',p:A},{k:'b',p:B},{k:'mid',p:[(A[0]+B[0])/2,(A[1]+B[1])/2]}]}
 if(m.t=='rad'){const C=toView(m.c),R=m.r*(W/rw)*b.width/(1-cl_-cr_);return[{k:'c',p:C},{k:'ring',p:[C[0]+R,C[1]]}]}return[]}
let _maskStartT=0,_maskPtrId=null;
window.__sgCancelMaskInteraction=()=>{if(!dr)return;const m=masks[sel];const qlen=(m&&m.t=='br'&&m.strokes.length)?(m.strokes.at(-1).q||[]).length:99;const wasQuick=(Date.now()-_maskStartT<600)||qlen<=3;dr=0;hd=null;pl=null;tool.show=tool._s||0;
 if(_maskPtrId!=null){try{if(c.hasPointerCapture&&c.hasPointerCapture(_maskPtrId))c.releasePointerCapture(_maskPtrId)}catch(_){}_maskPtrId=null}
 if(m&&m.t=='br'&&wasQuick&&m.strokes.length&&qlen<=4){m.strokes.pop();renderBrush(m)}
 if(loaded)drawLive()};
c.onpointerdown=e=>{if(window.__SG_PINCHING__)return;const m=masks[sel];if(!m||!loaded||bf.checked)return;_maskPtrId=e.pointerId;try{c.setPointerCapture(e.pointerId)}catch(_){}const u=ap(e),cp=cpos(e);dr=1;_maskStartT=Date.now();hd=null;pl=null;lu=u;
 let best=16;for(const h of handles(m)){const d=Math.hypot(h.p[0]-cp[0],h.p[1]-cp[1]);if(d<best){best=d;hd=h.k}}
 tool._s=tool.show;if(m.t=='lin'||m.t=='rad'||m.t=='br')tool.show=1;
 if(!hd){pl=cp;
  if(m.t=='lin')m.p=[u[0],u[1],u[0],u[1]];else if(m.t=='rad'){m.c=u;m.r=.01}else if(m.t=='br'){m.strokes.push({z:m.size,e:tool.erase,q:[u],h:tool.hd,fl:tool.fl,sn:tool.sn?1:0});renderBrush(m)}
  else if(m.t=='col'&&SRC){const ix=Math.min(W-1,Math.max(0,Math.round(u[0]*W))),iy=Math.min(H-1,Math.max(0,Math.round(u[1]*H))),k=(iy*W+ix)*4;m.col=[0,1,2].map(j=>enc1(Math.max(0,SRC[k+j])))}}
 draw();_maskStartT=Date.now()};
c.onpointermove=e=>{if(window.__SG_PINCHING__)return;const m=masks[sel];if(m&&m.t=='br'){mpos=cpos(e);if(!dr)moDraw()}if(!dr||!m)return;const u=ap(e);
 if(hd){if(m.t=='lin'){if(hd=='a'){m.p[0]=u[0];m.p[1]=u[1]}else if(hd=='b'){m.p[2]=u[0];m.p[3]=u[1]}else{const dx=u[0]-lu[0],dy=u[1]-lu[1];m.p=m.p.map((v,i)=>v+(i%2?dy:dx))}}
  else if(m.t=='rad'){if(hd=='c')m.c=[m.c[0]+u[0]-lu[0],m.c[1]+u[1]-lu[1]];else m.r=Math.hypot((u[0]-m.c[0])*W,(u[1]-m.c[1])*H)/W}lu=u}
 else if(m.t=='lin'){m.p[2]=u[0];m.p[3]=u[1]}else if(m.t=='rad')m.r=Math.hypot((u[0]-m.c[0])*W,(u[1]-m.c[1])*H)/W;else if(m.t=='br'){m.strokes.at(-1).q.push(u);renderBrush(m)}draw()};
c.onpointerup=e=>{if(!dr)return;dr=0;const m=masks[sel];tool.show=tool._s||0;
 if(pl&&!hd&&m){const cp=cpos(e);if(Math.hypot(cp[0]-pl[0],cp[1]-pl[1])<5){const u=ap(e);
  if(m.t=='lin'){const y2=u[1]>.7?u[1]-.3:u[1]+.3;m.p=[u[0],u[1],u[0],Math.max(0,Math.min(1,y2))]}else if(m.t=='rad'){m.c=u;m.r=.2}}}
 draw();push()};
c.onpointerleave=()=>{mpos=null;moDraw()};
function moDraw(){const b=c.getBoundingClientRect(),a=VW.getBoundingClientRect(),m=masks[sel];
 const ok=loaded&&m&&!bf.checked&&(m.t=='lin'||m.t=='rad'||m.t=='br');
 if(!ok){mov.hidden=true;return}mov.hidden=false;if(m.t!='br'||true)c.style.cursor='crosshair';
 const d=devicePixelRatio||1,vw=VW.clientWidth,vh=VW.clientHeight,pw=Math.round(vw*d),ph=Math.round(vh*d);
 mov.style.left=VW.scrollLeft+'px';mov.style.top=VW.scrollTop+'px';mov.style.width=vw+'px';mov.style.height=vh+'px';
 if(mov.width!=pw||mov.height!=ph){mov.width=pw;mov.height=ph}
 const x=mov.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,vw,vh);x.translate(b.left-a.left,b.top-a.top);x.lineCap='round';
 const line=(f,dash)=>{x.setLineDash(dash||[]);x.strokeStyle='rgba(0,0,0,.75)';x.lineWidth=3.5;f();x.stroke();x.strokeStyle='#fff';x.lineWidth=1.5;f();x.stroke();x.setLineDash([])};
 const dot=(p,r)=>{r=r||7;x.beginPath();x.arc(p[0],p[1],r,0,7);x.fillStyle='rgba(0,0,0,.75)';x.fill();x.beginPath();x.arc(p[0],p[1],r-1.7,0,7);x.fillStyle='#fff';x.fill()};
 const tag=(t,p)=>{x.font='600 11px sans-serif';x.lineWidth=3;x.strokeStyle='rgba(0,0,0,.7)';x.strokeText(t,p[0]+10,p[1]-10);x.fillStyle='#fff';x.fillText(t,p[0]+10,p[1]-10)};
 if(m.t=='lin'){const A=toView([m.p[0],m.p[1]]),B=toView([m.p[2],m.p[3]]),dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,R=b.width+b.height;
  line(()=>{x.beginPath();x.moveTo(A[0]-nx*R,A[1]-ny*R);x.lineTo(A[0]+nx*R,A[1]+ny*R)});line(()=>{x.beginPath();x.moveTo(B[0]-nx*R,B[1]-ny*R);x.lineTo(B[0]+nx*R,B[1]+ny*R)},[7,6]);
  line(()=>{x.beginPath();x.moveTo(A[0],A[1]);x.lineTo(B[0],B[1])});dot(A);dot(B);dot([(A[0]+B[0])/2,(A[1]+B[1])/2],5);tag('full effect',A);tag('no effect',B)}
 else if(m.t=='rad'){const [rw]=rotDims(V),cl_=window.__SG_CROP_ACTIVE?0:V.cl,cr_=window.__SG_CROP_ACTIVE?0:V.cr,C=toView(m.c),R=Math.max(2,m.r*(W/rw)*b.width/(1-cl_-cr_));line(()=>{x.beginPath();x.arc(C[0],C[1],R,0,7)});dot(C);dot([C[0]+R,C[1]],5)}
 else if(m.t=='br'&&mpos){const [rw]=rotDims(V),cl_=window.__SG_CROP_ACTIVE?0:V.cl,cr_=window.__SG_CROP_ACTIVE?0:V.cr,R=Math.max(2,m.size/100*(W/rw)*b.width/(1-cl_-cr_)/2);line(()=>{x.beginPath();x.arc(mpos[0],mpos[1],R,0,7)})}}

// tone curve widget
const cx=cv.getContext('2d');let drag=-1;
function drawCurve(){cx.clearRect(0,0,256,256);cx.strokeStyle='#333';for(let i=1;i<4;i++){cx.beginPath();cx.moveTo(i*64,0);cx.lineTo(i*64,256);cx.moveTo(0,i*64);cx.lineTo(256,i*64);cx.stroke()}
 const L=lut(pts);cx.strokeStyle='#ddd';cx.beginPath();for(let k=0;k<256;k++)cx[k?'lineTo':'moveTo'](k,255-L[k]);cx.stroke();
 cx.fillStyle='#fff';for(const p of pts){cx.beginPath();cx.arc(p[0]*255,255-p[1]*255,4,0,7);cx.fill()}}
const cp=e=>{const b=cv.getBoundingClientRect();return[(e.clientX-b.left)/b.width,1-(e.clientY-b.top)/b.height]};
cv.onpointerdown=e=>{const [x,y]=cp(e);let i=pts.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)<.05);
 if(i<0){pts.push([x,y]);pts.sort((a,b)=>a[0]-b[0]);i=pts.findIndex(p=>p[0]==x)}drag=i;cv.setPointerCapture(e.pointerId);draw()};
cv.onpointermove=e=>{if(drag<0)return;let [x,y]=cp(e);y=Math.max(0,Math.min(1,y));
 const lo=drag>0?pts[drag-1][0]+.02:0,hi=drag<pts.length-1?pts[drag+1][0]-.02:1;
 x=drag==0?0:drag==pts.length-1?1:Math.max(lo,Math.min(hi,x));pts[drag]=[x,y];draw()};
cv.onpointerup=()=>{if(drag>=0){drag=-1;push()}};
cv.ondblclick=e=>{const [x,y]=cp(e);const i=pts.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)<.05);if(i>0&&i<pts.length-1){pts.splice(i,1);draw();push()}};
// load + export
//IMPORT
const IMPUI=(()=>{const css=document.createElement('style');css.textContent=`#impov{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:10000;min-width:300px;max-width:min(520px,92vw);padding:14px 16px;border-radius:14px;background:rgba(8,14,34,.92);border:1px solid rgba(61,214,255,.45);box-shadow:0 10px 40px rgba(0,0,0,.55),0 0 18px rgba(61,214,255,.18);color:#e6eefc;font:13px system-ui,sans-serif;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#impov[hidden]{display:none}#impov .ir{display:flex;align-items:center;gap:10px}#impov .sp{width:20px;height:20px;border-radius:50%;border:3px solid rgba(61,214,255,.25);border-top-color:#3dd6ff;animation:impspin .8s linear infinite;flex:none}
#impov.done .sp{animation:none;border-color:#3dd6ff;position:relative}#impov.done .sp:after{content:"\u2713";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;color:#3dd6ff}
#impov .tx{flex:1;min-width:0}#impov .nm{opacity:.75;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
#impov .meta{opacity:.68;font-size:10.5px;margin-top:4px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
#impov .bar{height:7px;border-radius:5px;background:rgba(255,255,255,.1);margin-top:8px;overflow:hidden}#impov .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3dd6ff,#8b5cf6);transition:width .2s}
#impov.has-err{border-color:rgba(255,95,109,.55);border-left:4px solid #ff5f6d}
#impov.has-err .bar i{background:linear-gradient(90deg,#f5b942,#ff5f6d)}
#impov button{flex:none;padding:3px 10px}@keyframes impspin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){#impov .sp{animation-duration:2.4s}}
#sg-imp-fail-dlg{width:min(640px,94vw);max-height:84vh;padding:18px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:rgba(15,19,30,.98);color:#f1f5f9}
#sg-imp-fail-dlg::backdrop{background:rgba(4,7,15,.65);backdrop-filter:blur(4px)}
.sg-if-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}
.sg-if-stats{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;font-size:12px}
.sg-if-pill{padding:3px 9px;border-radius:6px;background:rgba(255,255,255,.08);font-weight:600}
.sg-if-pill.ok{background:rgba(52,211,153,.15);color:#6ee7b7}.sg-if-pill.dup{background:rgba(245,185,66,.15);color:#fcd34d}.sg-if-pill.err{background:rgba(255,95,109,.18);color:#ff9aa3}
.sg-if-list{max-height:46vh;overflow:auto;border:1px solid rgba(255,255,255,.1);border-radius:10px;background:rgba(0,0,0,.22);padding:6px;margin-top:8px}
.sg-if-row{display:grid;grid-template-columns:1fr auto;gap:6px 10px;padding:8px 10px;border-bottom:1px solid rgba(255,255,255,.07);font-size:12px;align-items:center}
.sg-if-row:last-child{border-bottom:0}
.sg-if-fn{font-weight:600;word-break:break-word;color:#fff}
.sg-if-rs{font-size:11.5px;color:#cbd5e1;margin-top:2px;word-break:break-word}
.sg-if-code{font:600 10.5px/1.2 ui-monospace,Consolas,monospace;padding:2px 6px;border-radius:4px;background:rgba(255,95,109,.16);color:#ff9aa3;border:1px solid rgba(255,95,109,.35)}
.sg-if-acts{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}`;document.head.appendChild(css);
 const el=document.createElement('div');el.id='impov';el.hidden=true;el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 el.innerHTML='<div class=ir><div class=sp></div><div class=tx><b class=t1></b><div class=nm></div></div><button type=button class=rt hidden>Retry</button><button type=button class=vf hidden>Details / Retry</button><button type=button class=ps>Pause</button><button type=button class=cx>Cancel</button><button type=button class=cl hidden>Close</button></div><div class=bar><i></i></div><div class=meta></div>';document.body.appendChild(el);
 const q=x=>el.querySelector(x);let hideTimer=0;
 q('.cl').onclick=()=>{clearTimeout(hideTimer);el.hidden=true};
 return{el,show(){clearTimeout(hideTimer);el.hidden=false;el.classList.remove('done','has-err');q('.ps').hidden=false;q('.ps').textContent='Pause';q('.cx').hidden=false;q('.cx').disabled=false;q('.rt').hidden=true;q('.vf').hidden=true;q('.cl').hidden=true;q('.meta').textContent=''},
  set(t,n,p,meta){q('.t1').textContent=t;q('.nm').textContent=n||'';q('.bar i').style.width=Math.max(0,Math.min(100,Math.round(p*100)))+'%';if(meta!==undefined)q('.meta').textContent=meta},
  done(t,meta,opts={}){clearTimeout(hideTimer);el.classList.add('done');const hasErr=Boolean(opts.hasErrors);el.classList.toggle('has-err',hasErr);q('.t1').textContent=t;q('.nm').textContent='';q('.bar i').style.width='100%';q('.ps').hidden=true;q('.cx').hidden=true;q('.rt').hidden=!(hasErr&&typeof opts.onRetry==='function');q('.rt').textContent=opts.retryLabel||'Retry Failed';q('.vf').hidden=!hasErr;q('.cl').hidden=!hasErr;if(meta!==undefined)q('.meta').textContent=meta;if(opts.onRetry)q('.rt').onclick=opts.onRetry;if(opts.onViewErrors)q('.vf').onclick=opts.onViewErrors;if(!hasErr){hideTimer=setTimeout(()=>{el.hidden=true;q('.cx').hidden=false;q('.ps').hidden=false},3800)}},
  hide(){clearTimeout(hideTimer);el.hidden=true},cancel:q('.cx'),pause:q('.ps'),viewFail:q('.vf'),retry:q('.rt')}})();
(()=>{try{const savedSz=localStorage.getItem('sg.sz');if(savedSz&&[...sz.options].some(o=>o.value==savedSz))sz.value=savedSz;else if(window.matchMedia&&window.matchMedia('(max-width: 1024px)').matches)sz.value='1400'}catch(_){}sz.addEventListener('change',()=>{try{localStorage.setItem('sg.sz',sz.value)}catch(_){}})})();
const IMP_FMT_TIME=s=>{s=Math.max(0,Math.round(s||0));if(s<60)return s+'s';const m=Math.floor(s/60),r=s%60;return r?`${m}m ${r}s`:`${m}m`};
const IMP_RAW_RE=/\.(cr2|cr3|nef|arw|dng|raf|orf|rw2|pef|srw|tif|tiff)$/i;
const IMP_OK_RE=/\.(jpe?g|png|webp|gif|bmp|tiff?|avif|heic|heif|cr2|cr3|nef|arw|dng|raf|orf|rw2|pef|srw)$/i;
const IMP_FMT_BYTES=b=>{if(!b)return '0 B';if(b<1024*1024)return (b/1024).toFixed(0)+' KB';if(b<1024*1024*1024)return (b/(1024*1024)).toFixed(1)+' MB';return (b/(1024*1024*1024)).toFixed(2)+' GB'};
const IMP_ESC=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
window.__SG_FAILED_IMPORTS__=[];
function openImportSummaryDrawer(summary){
 const s=summary||{importedCount:0,skippedDuplicates:0,failedCount:0,total:0,errorItems:[],retryFiles:[]};
 let dlg=document.getElementById('sg-imp-fail-dlg');
 if(!dlg){
  dlg=document.createElement('dialog');dlg.id='sg-imp-fail-dlg';
  document.body.appendChild(dlg);
 }
 const solBase=typeof window.sgGetTroubleshootUrl==='function'?window.sgGetTroubleshootUrl:'';
 const renderList=(filterText='')=>{
  const q=filterText.trim().toLowerCase();
  const rows=(s.errorItems||[]).filter(it=>!q||String(it.filename||'').toLowerCase().includes(q)||String(it.code||'').toLowerCase().includes(q)||String(it.reason||'').toLowerCase().includes(q));
  const box=dlg.querySelector('#sg-if-list');if(!box)return;
  if(!rows.length){box.innerHTML='<div style="padding:14px;text-align:center;color:#94a3b8;font-size:12px">'+(s.errorItems.length?'No matching failed files.':'No failures recorded.')+'</div>';return}
  box.innerHTML=rows.map(it=>{
   const code=it.code||'ERR_IMPORT_DECODE_FAILED';
   const url=solBase?solBase(code):('/landing.html#troubleshoot-'+code);
   return `<div class="sg-if-row"><div><div class="sg-if-fn">${IMP_ESC(it.filename)}</div><div class="sg-if-rs">${IMP_ESC(it.reason||'Import failed')}</div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><span class="sg-if-code">${IMP_ESC(code)}</span><a href="${IMP_ESC(url)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#7dd3fc;text-decoration:underline">Solutions &rarr;</a></div></div>`;
  }).join('');
 };
 const canRetryFiles=Array.isArray(s.retryFiles)&&s.retryFiles.length>0;
 const canRetryPaths=!canRetryFiles&&Array.isArray(s.retryPaths)&&s.retryPaths.length>0;
 const canRetry=canRetryFiles||canRetryPaths;
 const retryCount=canRetryFiles?s.retryFiles.length:(canRetryPaths?s.retryPaths.length:0);
 dlg.innerHTML=`
  <div class="sg-if-head">
   <h3 style="margin:0;font-size:15px">Import Summary (${s.failedCount?s.failedCount+' Failed':'Complete'})</h3>
   <button type="button" id="sg-if-x" aria-label="Close summary">&times;</button>
  </div>
  <div class="sg-if-stats">
   <span class="sg-if-pill ok">Imported: ${s.importedCount}</span>
   <span class="sg-if-pill dup">Skipped (duplicates): ${s.skippedDuplicates}</span>
   <span class="sg-if-pill err">Failed: ${s.failedCount}</span>
   <span class="sg-if-pill">Total selected: ${s.total}</span>
  </div>
  <input type="search" id="sg-if-filter" placeholder="Filter failed files by name, error code, or reason..." style="width:100%;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.3);color:#fff;font-size:12px">
  <div class="sg-if-list" id="sg-if-list"></div>
  <div class="sg-if-acts">
   <button type="button" id="sg-if-copy">Copy Error Report</button>
   ${canRetry?`<button type="button" id="sg-if-retry" style="background:rgba(61,214,255,.22);border-color:rgba(61,214,255,.5);color:#fff;font-weight:700">Retry Failed (${retryCount})</button>`:''}
   <button type="button" id="sg-if-close">Close</button>
  </div>
 `;
 renderList('');
 dlg.querySelector('#sg-if-filter').oninput=e=>renderList(e.target.value||'');
 dlg.querySelector('#sg-if-x').onclick=()=>dlg.close();
 dlg.querySelector('#sg-if-close').onclick=()=>dlg.close();
 dlg.querySelector('#sg-if-copy').onclick=async(ev)=>{
  const txt=[`Photorium Import Report`,`Imported: ${s.importedCount}`,`Skipped duplicates: ${s.skippedDuplicates}`,`Failed: ${s.failedCount}`,`Total: ${s.total}`,'',...(s.errorItems||[]).map(it=>`- ${it.filename} [${it.code}]: ${it.reason}`)].join('\n');
  const ok=window.sgCopyText?await window.sgCopyText(txt):false;
  ev.target.textContent=ok?'Copied!':'Copy failed';
  setTimeout(()=>{ev.target.textContent='Copy Error Report'},1800);
 };
 const retryBtn=dlg.querySelector('#sg-if-retry');
 if(retryBtn){
  retryBtn.onclick=()=>{
   dlg.close();
   if(canRetryFiles){
    runBatchFileImport([...s.retryFiles],{isRetry:true});
   }else if(canRetryPaths&&typeof window.runDesktopFolderPaths==='function'){
    window.runDesktopFolderPaths([...s.retryPaths]);
   }
  };
 }
 try{if(!dlg.open)dlg.showModal()}catch(_){dlg.setAttribute('open','')}
}
window.openImportSummaryDrawer=openImportSummaryDrawer;
async function runBatchFileImport(rawFileList,opts={}){
 const allInput=[...(rawFileList||[])].filter(Boolean);
 const skippedUnsupported=allInput.filter(x=>!(IMP_OK_RE.test(x.name||'')||(x.type&&x.type.startsWith('image/'))));
 const files=allInput.filter(x=>IMP_OK_RE.test(x.name||'')||(x.type&&x.type.startsWith('image/')));
 if(!files.length){
  st.textContent='No supported image or RAW files found in selection.';
  if(window.sgNotifyError)window.sgNotifyError({code:'ERR_UNSUPPORTED_RAW',title:'No supported photos found',message:'Selected files did not match supported JPEG, PNG, WebP, TIFF, HEIC, or RAW extensions.'});
  return;
 }
 const rawCount=files.filter(x=>IMP_RAW_RE.test(x.name||'')).length;
 const jpgCount=files.length-rawCount;
 const totalBytes=files.reduce((s,x)=>s+(x.size||0),0);
 const isMobile=/Android|iPhone|iPad/i.test(navigator.userAgent||'');
 const isDesktop=Boolean(window.__PHOTORIUM_DESKTOP__);
 const hwCores=Math.max(1,(navigator.hardwareConcurrency||4));
 // Fast zero-copy path import on Electron desktop when file handles expose native disk paths
 if(isDesktop&&!opts.isRetry&&typeof window.runDesktopFolderPaths==='function'&&typeof window.__PHOTORIUM_DESKTOP__.getPathForFile==='function'){
  const nativePaths=[];
  for(const x of files){
   const p=window.__PHOTORIUM_DESKTOP__.getPathForFile(x);
   if(p)nativePaths.push(p);
  }
  if(nativePaths.length===files.length&&nativePaths.length>0){
   await window.runDesktopFolderPaths(nativePaths);
   return;
  }
 }
 // Use 1 worker on mobile / low-core machines; up to 3 on 64-bit desktop for faster preview extraction + zero-copy rename
 const workers=isMobile?1:Math.max(2,Math.min(isDesktop?3:2,Math.floor(hwCores/2)||2));
 const estSecInitial=Math.max(1,Math.round((rawCount*0.28+jpgCount*0.10+(totalBytes/(1024*1024))*0.008)/workers));
 const webNotice=(!isDesktop&&rawCount>=120)?' Browser note: large RAW batches upload in safe chunks so memory stays stable.':'';
 const noticeMsg=`Import queued: ${files.length} files (${rawCount} RAW, ${jpgCount} image · ${IMP_FMT_BYTES(totalBytes)}) — est. ${IMP_FMT_TIME(estSecInitial)} with ${workers} worker${workers>1?'s':''}.${webNotice}`;
 if(files.length>=25||totalBytes>200*1024*1024){st.textContent=noticeMsg}

 let stop=false,paused=false,diskFullStop=false;
 const activeControllers=new Set();
 const pauseWaiters=[];
 const resumeAll=()=>{while(pauseWaiters.length)pauseWaiters.shift()()};
 const waitIfPaused=()=>paused&&!stop?new Promise(r=>pauseWaiters.push(r)):Promise.resolve();
 IMPUI.pause.onclick=()=>{paused=!paused;IMPUI.pause.textContent=paused?'Resume':'Pause';if(!paused)resumeAll()};
 IMPUI.cancel.onclick=()=>{stop=true;paused=false;resumeAll();IMPUI.cancel.disabled=true;for(const ac of activeControllers){try{ac.abort()}catch(_){}}};
 IMPUI.show();
 IMPUI.set(`${opts.isRetry?'Retrying':'Preparing'} ${files.length} files...`,noticeMsg,0,`Est. ${IMP_FMT_TIME(estSecInitial)} · ${rawCount} RAW / ${jpgCount} image`);

 const chunks=[];let curBatch=[],curBytes=0;
 for(const file of files){
  const isHeavy=IMP_RAW_RE.test(file.name||'')||(file.size||0)>8*1024*1024;
  if(isHeavy){
   if(curBatch.length){chunks.push(curBatch);curBatch=[];curBytes=0}
   chunks.push([file]);
  }else{
   if(curBatch.length>=8||curBytes+(file.size||0)>24*1024*1024){chunks.push(curBatch);curBatch=[];curBytes=0}
   curBatch.push(file);curBytes+=(file.size||0);
  }
 }
 if(curBatch.length)chunks.push(curBatch);

 const kwVal=(typeof ik!=='undefined'&&ik&&ik.value)?ik.value.trim():'';
 const all={ids:[],new:[],duplicateIds:[],duplicates:0,errors:[],errorItems:[],retryFiles:[]};
 const fileByName=new Map();
 for(const x of files){const k=x.name||'';if(!fileByName.has(k))fileByName.set(k,[]);fileByName.get(k).push(x)}
 const consumeFileByName=name=>{const arr=fileByName.get(name||'');return arr&&arr.length?arr.shift():null};
 for(const uf of skippedUnsupported){
  all.errors.push(`${uf.name}: Unsupported file type`);
  all.errorItems.push({filename:uf.name||'unknown',code:'ERR_UNSUPPORTED_RAW',reason:'File extension or MIME type is not supported.',retryable:false});
 }
 const tStart=Date.now();
 let doneCount=0,doneBytes=0,chunkCursor=0,lastRefreshAt=0,lastFile='';
 window.__SG_IMPORT_ACTIVE__=true;
 try{
  const triggerDiskFullStop=(reasonMsg,startedChunk)=>{
   if(!diskFullStop){
    diskFullStop=true;
    stop=true;
    paused=false;
    resumeAll();
    for(const ac of activeControllers){try{ac.abort()}catch(_){}}
   }
   const remReason=reasonMsg||'Storage is full — free disk space and click Retry.';
   if(Array.isArray(startedChunk)){
    for(const x of startedChunk){
     if(!all.retryFiles.includes(x))all.retryFiles.push(x);
    }
   }
   return remReason;
  };
  let diskFullMsg='';
  const runWorker=async()=>{
   while(!stop){
    await waitIfPaused();
    if(stop)break;
    const idx=chunkCursor++;
    if(idx>=chunks.length)break;
    const chunk=chunks[idx];
    const chunkBytes=chunk.reduce((s,x)=>s+(x.size||0),0);
    lastFile=chunk[0]?.name||'';
    const ac=new AbortController();activeControllers.add(ac);
    try{
     const fd=new FormData();
     if(kwVal)fd.append('keywords',kwVal);
     fd.append('skipBackup','1');
     for(const x of chunk)fd.append('file',x);
     const r=await fetch('/import?batch=1',{method:'POST',body:fd,signal:ac.signal});
     const txt=await r.text();let j=null;try{j=JSON.parse(txt)}catch(_){}
     if(!r.ok){
      const errMsg=(j&&Array.isArray(j.errors)&&j.errors.length)?j.errors.join('; '):('server error '+r.status);
      const errCode=(j&&j.errorItems&&j.errorItems[0]?.code)||(window.sgClassifyError?window.sgClassifyError(errMsg,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL');
      for(const x of chunk){
       all.errors.push(x.name+': '+errMsg);
       all.errorItems.push({filename:x.name,code:errCode,reason:errMsg,retryable:true});
       if(!all.retryFiles.includes(x))all.retryFiles.push(x);
      }
      if(r.status===507||errCode==='ERR_DISK_FULL'||(j&&j.stoppedEarly)){
       diskFullMsg=triggerDiskFullStop(j?.stoppedReason||errMsg,chunk);
      }
     }else if(j){
      all.ids.push(...(j.ids||[]));
      all.new.push(...(j.new||[]));
      all.duplicateIds.push(...(j.duplicateIds||[]));
      all.duplicates+=(typeof j.skippedDuplicates==='number'?j.skippedDuplicates:(j.duplicates||0));
      all.errors.push(...(j.errors||[]));
      const items=Array.isArray(j.errorItems)&&j.errorItems.length
       ? j.errorItems
       : (j.errors||[]).map(msg=>({filename:String(msg).split(':')[0]||'file',code:window.sgClassifyError?window.sgClassifyError(msg,'ERR_IMPORT_DECODE_FAILED'):'ERR_IMPORT_DECODE_FAILED',reason:String(msg),retryable:true}));
      for(const ei of items){
       all.errorItems.push(ei);
       const matched=consumeFileByName(ei.filename)||chunk.find(x=>x.name===ei.filename);
       if(matched&&!all.retryFiles.includes(matched))all.retryFiles.push(matched);
      }
      if(j.stoppedEarly||items.some(ei=>ei.code==='ERR_DISK_FULL')){
       const firstDisk=items.find(ei=>ei.code==='ERR_DISK_FULL');
       diskFullMsg=triggerDiskFullStop(j.stoppedReason||firstDisk?.reason||'Storage is full — free disk space and click Retry.',[]);
      }
     }
    }catch(err){
     if(stop)break;
     const em=err&&err.message||'upload failed';
     const ec=window.sgClassifyError?window.sgClassifyError(em,'ERR_NETWORK_OFFLINE'):'ERR_NETWORK_OFFLINE';
     for(const x of chunk){
      all.errors.push(x.name+': '+em);
      all.errorItems.push({filename:x.name,code:ec,reason:em,retryable:true});
      if(!all.retryFiles.includes(x))all.retryFiles.push(x);
     }
    }finally{
     activeControllers.delete(ac);
    }
    doneCount+=chunk.length;doneBytes+=chunkBytes;
    const elapsed=Math.max(0.25,(Date.now()-tStart)/1000);
    const rate=doneCount/elapsed;
    const mbps=(doneBytes/(1024*1024))/elapsed;
    const remain=Math.max(0,files.length-doneCount);
    const eta=rate>0?remain/rate:estSecInitial;
    const liveOk=all.new.length,liveDup=all.duplicates,liveBad=all.errorItems.length;
    const meta=`${liveOk} new · ${liveDup} dup · ${liveBad} failed · ${rate.toFixed(1)}/s · ${mbps.toFixed(1)} MB/s · ETA ${IMP_FMT_TIME(eta)}${paused?' · Paused':''}`;
    IMPUI.set(`Processing ${doneCount} / ${files.length}`,lastFile,doneCount/files.length,meta);
    st.textContent=`Importing ${doneCount}/${files.length} (${meta}): ${lastFile}`;
    if(all.new.length&&Date.now()-lastRefreshAt>1500){lastRefreshAt=Date.now();refresh().catch(()=>{})}
   }
  };
  await Promise.all(Array.from({length:Math.min(workers,chunks.length)},()=>runWorker()));
  if(diskFullStop&&chunkCursor<chunks.length){
   for(let rem=chunkCursor;rem<chunks.length;rem++){
    for(const x of chunks[rem]){
     if(!all.retryFiles.includes(x)){
      all.retryFiles.push(x);
      all.errors.push(`${x.name}: Stopped because storage is full (${diskFullMsg||'ENOSPC'})`);
      all.errorItems.push({filename:x.name,code:'ERR_DISK_FULL',reason:diskFullMsg||'Storage is full — free disk space and click Retry.',retryable:true});
     }
    }
   }
  }
  IMPUI.set('Finalizing catalog...','',1,'Refreshing library & saving defaults');
  const dm=await importDefaults(all.new);
  await refresh();if(typeof loadFacets==='function')loadFacets();
  const importedCount=all.new.length;
  const skippedDuplicates=all.duplicates;
  const failedCount=all.errorItems.length;
  const totalSec=((Date.now()-tStart)/1000).toFixed(1);
  const summaryObj={importedCount,skippedDuplicates,failedCount,total:allInput.length,errorItems:all.errorItems,retryFiles:all.retryFiles};
  window.__SG_FAILED_IMPORTS__=all.errorItems;
  if(all.ids.length){
   const selectTarget=all.new.length?all.new:all.ids;
   selSet=new Set(selectTarget);selId=selectTarget[0];
   if(allInput.length===1&&importedCount===1){await openPhoto(selectTarget[0]);setMod('dev')}
   else if(mod==='dev'){await openPhoto(selectTarget[0]);renderTh(true)}
   else{mark();renderTh(true)}
   if(dm)st.textContent=dm;
  }
  const summary=`${diskFullStop?'Paused (Storage Full): ':stop?'Stopped: ':'Imported '}${importedCount} new`+(skippedDuplicates?`, ${skippedDuplicates} skipped (duplicate)`:'')+(failedCount?`, ${failedCount} failed`:'');
  const retryableFiles=[...all.retryFiles];
  const runRetryFn=retryableFiles.length?(()=>runBatchFileImport(retryableFiles,{isRetry:true})):(()=>openImportSummaryDrawer(summaryObj));
  IMPUI.done(summary,`Completed in ${totalSec}s · ${allInput.length} total selected`,{
   hasErrors:failedCount>0,
   retryLabel:retryableFiles.length?`Retry (${retryableFiles.length})`:undefined,
   onRetry:retryableFiles.length?runRetryFn:undefined,
   onViewErrors:()=>openImportSummaryDrawer(summaryObj),
  });
  if(failedCount>0){
   st.textContent=`${summary} — click "Retry" or "Details / Retry" to inspect failed files.`;
   openImportSummaryDrawer(summaryObj);
   if(window.sgNotifyError){
    const primaryCode=diskFullStop?'ERR_DISK_FULL':(all.errorItems[0]?.code||'ERR_IMPORT_PARTIAL');
    window.sgNotifyError({
     code:diskFullStop?'ERR_DISK_FULL':(failedCount===allInput.length?primaryCode:'ERR_IMPORT_PARTIAL'),
     severity:importedCount>0?'warn':'error',
     title:diskFullStop?`Storage full — paused with ${retryableFiles.length} file${retryableFiles.length===1?'':'s'} waiting`:(importedCount>0?`Partial import: ${failedCount} of ${allInput.length} failed`:`Import failed (${failedCount} file${failedCount===1?'':'s'})`),
     message:diskFullStop?(diskFullMsg||'Your drive ran out of space. Free up disk space, then click Retry to continue.'):`Imported ${importedCount} new, skipped ${skippedDuplicates} duplicates, failed ${failedCount}. First error: ${all.errorItems[0]?.filename}: ${all.errorItems[0]?.reason}`,
     details:all.errorItems.slice(0,25),
     retryLabel:retryableFiles.length?`Retry Failed (${retryableFiles.length})`:'Review Failed',
     onRetry:runRetryFn,
    });
   }
  }else if((importedCount||skippedDuplicates)&&!dm){
   st.textContent=`${summary} in ${totalSec}s.`;
  }
 }catch(err){
  IMPUI.hide();
  const em=location.protocol=='file:'?'Run server first (do not open index.html directly).':'Import error: '+err.message;
  st.textContent=em;
  if(window.sgNotifyError)window.sgNotifyError({code:window.sgClassifyError?window.sgClassifyError(em,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL',message:em,retryLabel:'Retry Import',onRetry:()=>runBatchFileImport(allInput,{isRetry:true})});
 }finally{
  window.__SG_IMPORT_ACTIVE__=false;
 }
}
window.runBatchFileImport=runBatchFileImport;
f.onchange=async()=>{if(!f.files.length)return;const list=[...f.files];f.value='';await runBatchFileImport(list)};
(()=>{
 const dirBtn=document.getElementById('fdir-btn');
 const dirInp=document.getElementById('fdir');
 if(dirInp)dirInp.onchange=async()=>{if(!dirInp.files.length)return;const list=[...dirInp.files];dirInp.value='';await runBatchFileImport(list)};
 async function runDesktopFolderPaths(paths){
   window.__SG_IMPORT_ACTIVE__=true;
   try{
    const estRes=await fetch('/import/paths',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({paths,dryRun:true,includeFiles:true})});
    const est=await estRes.json().catch(()=>({}));
    if(!estRes.ok||!est.count){st.textContent=est.error||'No supported photos found in selected folder.';return}
    const fileList=Array.isArray(est.files)&&est.files.length?est.files:null;
    const kwVal=(typeof ik!=='undefined'&&ik&&ik.value)?ik.value.trim():'';
    const t0=Date.now();

    // Legacy single-shot fallback only if server didn't return files[]
    if(!fileList){
     IMPUI.show();IMPUI.cancel.disabled=true;IMPUI.pause.hidden=true;
     IMPUI.set(`Importing ${est.count} photos from folder...`,`${est.rawCount} RAW, ${est.jpegCount} image · ${IMP_FMT_BYTES(est.totalBytes)}`,0.12,`Est. ${IMP_FMT_TIME(est.estimatedSeconds)} · ${est.workers||3} parallel workers (zero-copy linked)`);
     const impRes=await fetch('/import/paths',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({paths,keywords:kwVal})});
     const j=await impRes.json().catch(()=>({}));
     if(!impRes.ok)throw new Error(j.error||('HTTP '+impRes.status));
     await importDefaults(j.new||[]);
     await refresh();if(typeof loadFacets==='function')loadFacets();
     const importedCount=typeof j.importedCount==='number'?j.importedCount:(j.new||[]).length;
     const skippedDuplicates=typeof j.skippedDuplicates==='number'?j.skippedDuplicates:(j.duplicates||0);
     const errorItems=Array.isArray(j.errorItems)?j.errorItems:(j.errors||[]).map(m=>({filename:String(m).split(':')[0]||'file',code:'ERR_IMPORT_DECODE_FAILED',reason:String(m),retryable:false}));
     const failedCount=errorItems.length;
     const elapsed=((Date.now()-t0)/1000).toFixed(1);
     const selList=(j.new&&j.new.length)?j.new:(j.ids||[]);
     if(selList.length){selSet=new Set(selList);selId=selList[0];mark();renderTh(true)}
     const msg=`${j.stoppedEarly?'Paused (Storage Full): ':'Imported '}${importedCount} new`+(skippedDuplicates?`, ${skippedDuplicates} skipped (duplicate)`:'')+(failedCount?`, ${failedCount} failed`:'');
     const summaryObj={importedCount,skippedDuplicates,failedCount,total:j.processed||est.count,errorItems,retryFiles:[],retryPaths:paths};
     const retryFolder=()=>runDesktopFolderPaths(paths);
     IMPUI.done(msg,`Completed in ${elapsed}s${j.linkedMode?' · Zero-copy linked':''}`,{hasErrors:failedCount>0,retryLabel:'Retry Folder',onRetry:failedCount>0?retryFolder:undefined,onViewErrors:()=>openImportSummaryDrawer(summaryObj)});
     st.textContent=`${msg} in ${elapsed}s.`;
     if(failedCount>0){
      openImportSummaryDrawer(summaryObj);
      if(window.sgNotifyError)window.sgNotifyError({code:j.stoppedEarly?'ERR_DISK_FULL':(importedCount>0?'ERR_IMPORT_PARTIAL':(errorItems[0]?.code||'ERR_IMPORT_DECODE_FAILED')),severity:importedCount>0?'warn':'error',message:`${msg}. First error: ${errorItems[0]?.filename}: ${errorItems[0]?.reason}`,retryLabel:'Retry Folder Import',onRetry:retryFolder});
     }
     return;
    }

    // Chunked live-progress desktop import: updates progress bar, enables Pause/Cancel, and streams photos into grid as each batch completes
    const isMobile=/Android|iPhone|iPad/i.test(navigator.userAgent||'');
    const workers=isMobile?1:Math.max(1,Math.min(3,est.workers||2));
    const chunks=[];let curChunk=[],curRaw=0;
    for(const f of fileList){
     const isRaw=Boolean(f.isRaw);
     const hitRawLimit=isRaw&&curRaw>=2;
     const hitAnyLimit=curChunk.length>=(curRaw>0?2:6);
     if(curChunk.length&&(hitRawLimit||hitAnyLimit)){chunks.push(curChunk);curChunk=[];curRaw=0}
     curChunk.push(f);if(isRaw)curRaw++;
    }
    if(curChunk.length)chunks.push(curChunk);

    let stop=false,paused=false,diskFullStop=false,diskFullMsg='';
    const activeControllers=new Set();
    const pauseWaiters=[];
    const resumeAll=()=>{while(pauseWaiters.length)pauseWaiters.shift()()};
    const waitIfPaused=()=>paused&&!stop?new Promise(r=>pauseWaiters.push(r)):Promise.resolve();
    IMPUI.pause.hidden=false;IMPUI.pause.textContent='Pause';
    IMPUI.cancel.disabled=false;
    IMPUI.pause.onclick=()=>{paused=!paused;IMPUI.pause.textContent=paused?'Resume':'Pause';if(!paused)resumeAll()};
    IMPUI.cancel.onclick=()=>{stop=true;paused=false;resumeAll();IMPUI.cancel.disabled=true;for(const ac of activeControllers){try{ac.abort()}catch(_){}}};
    IMPUI.show();
    IMPUI.set(`Importing 0 / ${fileList.length}`,`${est.rawCount} RAW, ${est.jpegCount} image · ${IMP_FMT_BYTES(est.totalBytes)}`,0,`Est. ${IMP_FMT_TIME(est.estimatedSeconds)} · ${workers} parallel worker${workers>1?'s':''} (zero-copy linked)`);

    const all={ids:[],new:[],duplicateIds:[],duplicates:0,errors:[],errorItems:[],retryPaths:[]};
    const pathByName=new Map();
    for(const f of fileList){const k=f.filename||'';if(!pathByName.has(k))pathByName.set(k,[]);pathByName.get(k).push(f.absPath)}
    const consumePathByName=name=>{const arr=pathByName.get(name||'');return arr&&arr.length?arr.shift():null};
    let doneCount=0,doneBytes=0,chunkCursor=0,lastRefreshAt=0,lastFile='',linkedMode=true;

    const triggerDiskFull=(reasonMsg,startedChunk)=>{
     if(!diskFullStop){
      diskFullStop=true;stop=true;paused=false;resumeAll();
      for(const ac of activeControllers){try{ac.abort()}catch(_){}}
     }
     if(Array.isArray(startedChunk)){
      for(const f of startedChunk){if(f.absPath&&!all.retryPaths.includes(f.absPath))all.retryPaths.push(f.absPath)}
     }
     return reasonMsg||'Storage is full — free disk space and click Retry.';
    };

    const runWorker=async()=>{
     while(!stop){
      await waitIfPaused();
      if(stop)break;
      const idx=chunkCursor++;
      if(idx>=chunks.length)break;
      const chunk=chunks[idx];
      const chunkPaths=chunk.map(f=>f.absPath);
      const chunkBytes=chunk.reduce((s,f)=>s+(f.size||0),0);
      lastFile=chunk[0]?.filename||'';
      const ac=new AbortController();activeControllers.add(ac);
      try{
       const impRes=await fetch('/import/paths',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({paths:chunkPaths,keywords:kwVal,skipBackup:true}),
        signal:ac.signal,
       });
       const j=await impRes.json().catch(()=>({}));
       if(!impRes.ok){
        const errMsg=j.error||('HTTP '+impRes.status);
        const errCode=window.sgClassifyError?window.sgClassifyError(errMsg,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL';
        for(const f of chunk){
         all.errors.push(f.filename+': '+errMsg);
         all.errorItems.push({filename:f.filename,code:errCode,reason:errMsg,retryable:true});
         if(f.absPath&&!all.retryPaths.includes(f.absPath))all.retryPaths.push(f.absPath);
        }
        if(impRes.status===507||errCode==='ERR_DISK_FULL'||j.stoppedEarly){
         diskFullMsg=triggerDiskFull(j.stoppedReason||errMsg,chunk);
        }
       }else{
        if(typeof j.linkedMode==='boolean')linkedMode=j.linkedMode;
        all.ids.push(...(j.ids||[]));
        all.new.push(...(j.new||[]));
        all.duplicateIds.push(...(j.duplicateIds||[]));
        all.duplicates+=(typeof j.skippedDuplicates==='number'?j.skippedDuplicates:(j.duplicates||0));
        all.errors.push(...(j.errors||[]));
        const items=Array.isArray(j.errorItems)&&j.errorItems.length
         ? j.errorItems
         : (j.errors||[]).map(m=>({filename:String(m).split(':')[0]||'file',code:window.sgClassifyError?window.sgClassifyError(m,'ERR_IMPORT_DECODE_FAILED'):'ERR_IMPORT_DECODE_FAILED',reason:String(m),retryable:true}));
        for(const ei of items){
         all.errorItems.push(ei);
         const matchedPath=consumePathByName(ei.filename)||(chunk.find(f=>f.filename===ei.filename)?.absPath);
         if(matchedPath&&!all.retryPaths.includes(matchedPath))all.retryPaths.push(matchedPath);
        }
        if(j.stoppedEarly||items.some(ei=>ei.code==='ERR_DISK_FULL')){
         const firstDisk=items.find(ei=>ei.code==='ERR_DISK_FULL');
         diskFullMsg=triggerDiskFull(j.stoppedReason||firstDisk?.reason||'Storage is full — free disk space and click Retry.',[]);
        }
       }
      }catch(err){
       if(stop)break;
       const em=(err&&err.message)||'import failed';
       const ec=window.sgClassifyError?window.sgClassifyError(em,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL';
       for(const f of chunk){
        all.errors.push(f.filename+': '+em);
        all.errorItems.push({filename:f.filename,code:ec,reason:em,retryable:true});
        if(f.absPath&&!all.retryPaths.includes(f.absPath))all.retryPaths.push(f.absPath);
       }
      }finally{
       activeControllers.delete(ac);
      }
      doneCount+=chunk.length;doneBytes+=chunkBytes;
      const elapsed=Math.max(0.25,(Date.now()-t0)/1000);
      const rate=doneCount/elapsed;
      const mbps=(doneBytes/(1024*1024))/elapsed;
      const remain=Math.max(0,fileList.length-doneCount);
      const eta=rate>0?remain/rate:est.estimatedSeconds;
      const liveOk=all.new.length,liveDup=all.duplicates,liveBad=all.errorItems.length;
      const meta=`${liveOk} new · ${liveDup} dup · ${liveBad} failed · ${rate.toFixed(1)}/s · ${mbps.toFixed(1)} MB/s · ETA ${IMP_FMT_TIME(eta)}${paused?' · Paused':''}`;
      IMPUI.set(`Processing ${doneCount} / ${fileList.length}`,lastFile,doneCount/fileList.length,meta);
      st.textContent=`Importing ${doneCount}/${fileList.length} (${meta}): ${lastFile}`;
      if(all.new.length&&Date.now()-lastRefreshAt>1200){lastRefreshAt=Date.now();refresh().catch(()=>{})}
     }
    };

    await Promise.all(Array.from({length:Math.min(workers,chunks.length)},()=>runWorker()));

    if((stop||diskFullStop)&&chunkCursor<chunks.length){
     for(let rem=chunkCursor;rem<chunks.length;rem++){
      for(const f of chunks[rem]){
       if(f.absPath&&!all.retryPaths.includes(f.absPath)){
        all.retryPaths.push(f.absPath);
        if(diskFullStop){
         all.errors.push(`${f.filename}: Stopped because storage is full (${diskFullMsg||'ENOSPC'})`);
         all.errorItems.push({filename:f.filename,code:'ERR_DISK_FULL',reason:diskFullMsg||'Storage is full — free disk space and click Retry.',retryable:true});
        }
       }
      }
     }
    }

    IMPUI.set('Finalizing catalog...','',1,'Refreshing library & saving defaults');
    await importDefaults(all.new);
    await refresh();if(typeof loadFacets==='function')loadFacets();
    const importedCount=all.new.length;
    const skippedDuplicates=all.duplicates;
    const failedCount=all.errorItems.length;
    const elapsed=((Date.now()-t0)/1000).toFixed(1);
    const selList=all.new.length?all.new:all.ids;
    if(selList.length){selSet=new Set(selList);selId=selList[0];mark();renderTh(true)}
    const msg=`${diskFullStop?'Paused (Storage Full): ':stop?'Stopped: ':'Imported '}${importedCount} new`+(skippedDuplicates?`, ${skippedDuplicates} skipped (duplicate)`:'')+(failedCount?`, ${failedCount} failed`:'');
    const retryablePaths=[...all.retryPaths];
    const summaryObj={importedCount,skippedDuplicates,failedCount,total:fileList.length,errorItems:all.errorItems,retryFiles:[],retryPaths:retryablePaths};
    window.__SG_FAILED_IMPORTS__=all.errorItems;
    const retryFolder=()=>runDesktopFolderPaths(retryablePaths.length?retryablePaths:paths);
    IMPUI.done(msg,`Completed in ${elapsed}s${linkedMode?' · Zero-copy linked':''}`,{
     hasErrors:failedCount>0,
     retryLabel:retryablePaths.length?`Retry (${retryablePaths.length})`:undefined,
     onRetry:(failedCount>0||retryablePaths.length)?retryFolder:undefined,
     onViewErrors:()=>openImportSummaryDrawer(summaryObj),
    });
    st.textContent=`${msg} in ${elapsed}s.`;
    if(failedCount>0){
     openImportSummaryDrawer(summaryObj);
     if(window.sgNotifyError)window.sgNotifyError({
      code:diskFullStop?'ERR_DISK_FULL':(importedCount>0?'ERR_IMPORT_PARTIAL':(all.errorItems[0]?.code||'ERR_IMPORT_DECODE_FAILED')),
      severity:importedCount>0?'warn':'error',
      title:diskFullStop?`Storage full — paused with ${retryablePaths.length} file${retryablePaths.length===1?'':'s'} waiting`:(importedCount>0?`Partial import: ${failedCount} of ${fileList.length} failed`:`Import failed (${failedCount} file${failedCount===1?'':'s'})`),
      message:`${msg}. First error: ${all.errorItems[0]?.filename}: ${all.errorItems[0]?.reason}`,
      details:all.errorItems.slice(0,25),
      retryLabel:retryablePaths.length?`Retry Failed (${retryablePaths.length})`:'Retry Folder Import',
      onRetry:retryFolder,
     });
    }
   }catch(err){
    IMPUI.hide();
    const em='Folder import failed: '+(err&&err.message||err);
    st.textContent=em;
    if(window.sgNotifyError)window.sgNotifyError({code:window.sgClassifyError?window.sgClassifyError(em,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL',message:em,retryLabel:'Retry Folder Import',onRetry:()=>runDesktopFolderPaths(paths)});
   }finally{
    window.__SG_IMPORT_ACTIVE__=false;
   }
 }
 window.runDesktopFolderPaths=runDesktopFolderPaths;
 if(dirBtn)dirBtn.onclick=async()=>{
  if(window.__PHOTORIUM_DESKTOP__&&typeof window.__PHOTORIUM_DESKTOP__.selectImportFolder==='function'){
   const pick=await window.__PHOTORIUM_DESKTOP__.selectImportFolder();
   if(!pick||pick.canceled||!Array.isArray(pick.paths)||!pick.paths.length)return;
   await runDesktopFolderPaths(pick.paths);
   return;
  }
  if(dirInp)dirInp.click();
 };
})();
window.importSamplePhotos=async()=>{const samples=['golden_landscape.jpg','portrait_studio.jpg','architecture_wide.jpg'];IMPUI.show();IMPUI.set('Loading starter sample photos...',samples.join(', '),0.2);
 try{const fd=new FormData();for(const name of samples){const r=await fetch('/assets/samples/'+name);if(r.ok){const b=await r.blob();fd.append('file',b,name)}}
  IMPUI.set('Importing starter samples...','',0.6);
  const res=await fetch('/import',{method:'POST',body:fd});if(!res.ok)throw new Error('Server error '+res.status);
  const j=await res.json();await refresh();await importDefaults(j.new||[]);
  if(j.ids&&j.ids.length){await openPhoto(j.ids[0]);selId=j.ids[0];setMod('dev')}
  IMPUI.done(`Loaded ${(j.ids||[]).length} starter photos`)}
 catch(err){IMPUI.hide();st.textContent='Sample import failed: '+err.message;if(window.sgNotifyError)window.sgNotifyError({code:window.sgClassifyError?window.sgClassifyError(err.message,'ERR_APP_INTERNAL'):'ERR_APP_INTERNAL',title:'Sample import failed',message:err.message,retryLabel:'Retry Samples',onRetry:()=>window.importSamplePhotos()})}};
const rawLookQ=()=>{try{return localStorage.getItem('sg.rawLook')==='1'?'&look=1':''}catch(_){return ''}};
async function openPhoto(id){const p=PH.find(x=>x.id==id);st.textContent='Loading...';curId=null;
 try{
  const res=await fetch('/decode/'+id+'?max='+sz.value+rawLookQ());if(!res.ok)throw new Error('Could not open this photo (server error '+res.status+')');
  await loadBuf(await res.arrayBuffer(),p&&p.edit);curId=id;selId=id;mark();
 }catch(err){
  const msg=(err&&err.message)||'Could not open this photo.';
  st.textContent=msg;
  if(window.sgNotifyError)window.sgNotifyError({code:window.sgClassifyError?window.sgClassifyError(msg,'ERR_IMPORT_DECODE_FAILED'):'ERR_IMPORT_DECODE_FAILED',title:'Could not open photo',message:msg,retryLabel:'Retry Open',onRetry:()=>openPhoto(id)});
 }
}
//ENDIMPORT
async function loadBuf(b,edit){const [w,h]=new Uint32Array(b,0,2),d=new Uint16Array(b,8),
 px=new Float32Array(w*h*4);for(let i=0,j=0;i<w*h;i++){px[j++]=d[i*3]/65535;px[j++]=d[i*3+1]/65535;px[j++]=d[i*3+2]/65535;px[j++]=1}
 SRC=px;HB.list=[];HB.bk=[];HB.ref=undefined;W=w;H=h;bw=Math.max(1,w>>1);bh=Math.max(1,h>>1);cvs={};const flt=gl.getExtension('OES_texture_float_linear')?gl.LINEAR:gl.NEAREST;
 if(fb){gl.deleteFramebuffer(fb);fb=null}if(fb2){gl.deleteFramebuffer(fb2);fb2=null}
 for(const u of [0,3,4]){const prevT=_texUnits.get(u);if(prevT)gl.deleteTexture(prevT);_texUnits.delete(u)}
 _texUnits.set(0,tex(0,flt));gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,px);
 const mkF=u=>{_texUnits.set(u,tex(u,flt));gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null);const F=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,F);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,_texUnits.get(u),0);
  const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)==gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(!ok&&F)gl.deleteFramebuffer(F);return ok?F:null};
 fb=CBF?mkF(3):null;fb2=CBF?mkF(4):null;nDirty=true;
 V={...D};pts=[[0,0],[1,1]];masks=[];layers=[];lsel=-1;sel=-1;hist=[];hx=-1;SN=[];loaded=true;dnDirty=true;brushDirty=true;
 if(edit){try{const o=JSON.parse(edit);SN=Array.isArray(o.snaps)?o.snaps:[];V={...D,...o.V};pts=o.pts;masks=o.masks;layers=lyFix(o.layers);masks.forEach(m=>{if(m.id>mid)mid=m.id;if(m.t=='br')renderBrush(m)})}catch(_){}}
 sync();ui();push();typeof snui=='function'&&snui();
 st.textContent=w+' x '+h+' preview'+(fb?'':' (noise reduction not supported by this browser)');draw();typeof xprev=='function'&&xprev()};
//EXPORT
e.onclick=()=>{const was=bf.checked,sp0=SPL;bf.checked=false;SPL=0;FULL=1;draw();FULL=0;c.toBlob(b=>{const a=document.createElement('a');const eu=URL.createObjectURL(b);a.href=eu;setTimeout(()=>URL.revokeObjectURL(eu),60000);a.download='edited.jpg';a.click();bf.checked=was;SPL=sp0;draw()},'image/jpeg',.95)};
//ENDEXPORT
let SRC=null;const enc1=x=>x<=.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-.055;
function estNoise(){if(!SRC)return null;const N=16383;let T=estNoise._T;if(!T){T=new Float32Array(N+1);for(let i=0;i<=N;i++)T[i]=enc1(i/N);estNoise._T=T}
 const s=Math.max(1,Math.round(Math.sqrt(W*H/55000))),ny=Math.max(1,Math.ceil(Math.max(0,H-2)/s)),nx=Math.max(1,Math.ceil(Math.max(0,W-2)/s)),cap=ny*nx;
 const A0=new Float32Array(cap),A1=new Float32Array(cap),A2=new Float32Array(cap),W4=W*4;let ai=0;
 for(let y=1;y<H-1;y+=s){const rowOff=y*W4;for(let x=1;x<W-1;x+=s){
  let l0=0,b0=0,r0=0;
  for(let j=-1;j<=1;j++){const yOff=rowOff+j*W4;for(let i=-1;i<=1;i++){
   const wt=(j===0&&i===0)?4:(j===0||i===0)?-2:1,k=yOff+(x+i)*4;
   const sr=SRC[k],sg=SRC[k+1],sb=SRC[k+2];
   const rv=T[sr<=0?0:sr>=1?N:(sr*N)|0],gv=T[sg<=0?0:sg>=1?N:(sg*N)|0],bv=T[sb<=0?0:sb>=1?N:(sb*N)|0],lv=.2126*rv+.7152*gv+.0722*bv;
   l0+=wt*lv;b0+=wt*(bv-lv);r0+=wt*(rv-lv);
  }}
  A0[ai]=l0<0?-l0:l0;A1[ai]=b0<0?-b0:b0;A2[ai]=r0<0?-r0:r0;ai++}}
 if(!ai)return{y:0,c:0};
 const sg=a=>{const v=a.subarray(0,ai).sort();return(v[ai>>1]||0)/.6745/6};
 return{y:sg(A0),c:(sg(A1)+sg(A2))/2}}
let CM=0;const CMN=['Red','Orange','Yellow','Green','Aqua','Blue','Purple','Magenta'],CMC=['#e5484d','#f08a24','#e5c07b','#5cc46a','#3cc6c6','#4d8bff','#9b6bff','#e056c9'],cmS={};
{const d=document.createElement('details');d.open=true;d.innerHTML='<summary>Color mix</summary><div id=cmc class=chips></div><div id=cmr></div>';
 const col=[...s.children].find(x=>x.firstChild&&x.firstChild.textContent=='Color');s.insertBefore(d,col?col.nextSibling:null);const cmc=d.querySelector('#cmc'),cmr=d.querySelector('#cmr');
 CMN.forEach((n,i)=>{const b=document.createElement('button');b.className='chip'+(i?'':' on');b.style.background=CMC[i];b.title=n;b.setAttribute('aria-label',n);b.onclick=()=>{CM=i;[...cmc.children].forEach((x,j)=>x.classList.toggle('on',j==i));cmSync()};cmc.appendChild(b)});
 for(const [k,n] of [['h','Hue'],['s','Saturation'],['l','Luminance']]){cmr.insertAdjacentHTML('beforeend',`<div class=row><span class=nm>${n}</span><output></output><input type=range id=i${k} aria-label="${n}" min=-100 max=100 step=1 value=0></div>`);
  const el=document.getElementById('i'+k);OUT[el.id]=el.parentNode.querySelector('output');cmS[k]=el;
  el.oninput=()=>{V[k+CM]=el.value/100;paint(el);drawLive()};el.onchange=push;el.ondblclick=()=>{el.value=0;el.oninput();push()};
  {let _lt=0;el.addEventListener('touchend',()=>{const n=Date.now();if(n-_lt<280){el.value=0;el.oninput();push();_lt=0}else _lt=n},{passive:true})}}}
function cmSync(){for(const k in cmS){cmS[k].value=(V[k+CM]||0)*100;paint(cmS[k])}}
