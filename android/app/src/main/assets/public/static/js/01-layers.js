/* ShutterGlass client part 01/07: layers. Classic script (not a module) on purpose: all parts share one global scope and run in this order. */

const C=[['Light'],['ex','Exposure',-5,5,.01,1],['co','Contrast'],['hi','Highlights'],['sh','Shadows'],['wh','Whites'],['bl','Blacks'],
['Color'],['te','Temp'],['ti','Tint'],['vi','Vibrance'],['sa','Saturation'],
['Detail'],['dl','Luminance noise reduction',0,100,1,100],['dc','Color noise reduction',0,100,1,100],['sp','Sharpening',0,100,1,100],
['Effects'],['tx','Texture'],['cy','Clarity'],['dh','Dehaze'],['vg','Vignette'],['gr','Grain',0,100,1,100],
['Lens and geometry'],['dsx','Distortion'],['vt','Vertical'],['hz','Horizontal'],['zm','Zoom'],['ca','Chromatic aberration'],
['Crop and rotate'],['an','Rotate',-45,45,.1,1],['cl','Crop left %',0,50,.5,100],['cr','Crop right %',0,50,.5,100],['ct','Crop top %',0,50,.5,100],['cb','Crop bottom %',0,50,.5,100]];
const D={ex:0,co:0,hi:0,sh:0,wh:0,bl:0,te:0,ti:0,vi:0,sa:0,dl:0,dc:0,sp:0,tx:0,cy:0,dh:0,vg:0,gr:0,ap:0,fx:.5,fy:.5,fm:0,fr:.15,bk:.5,dsx:0,vt:0,hz:0,zm:0,ca:0,pr:null,pg:null,pb:null,hs:null,hb:null,h0:0,h1:0,h2:0,h3:0,h4:0,h5:0,h6:0,h7:0,s0:0,s1:0,s2:0,s3:0,s4:0,s5:0,s6:0,s7:0,l0:0,l1:0,l2:0,l3:0,l4:0,l5:0,l6:0,l7:0,cl:0,cr:0,ct:0,cb:0,an:0,fl:0,fv:0,rot:0};
let SPL=0,SPX=.5,HQ=0,HT=0,SN=[],CFW=1,CFH=1,FULL=0,RQ=0;
// the preview is drawn at the size it is shown (device pixels) while fitted; 1:1 zoom and every export use the full working size
function previewScale(fw,fh){if(FULL||ZM.z>0)return 1;const a=VW.clientWidth,b=VW.clientHeight;if(!a||!b)return 1;const want=Math.min(a/fw,b/fh)*(devicePixelRatio||1);return want>=.97?1:Math.min(1,Math.ceil(want*8)/8)}
// redraws caused by dragging a slider or a mask are merged into one per screen refresh
function drawLive(){if(RQ)return;RQ=requestAnimationFrame(()=>{RQ=0;draw()})}
let V={...D},pts=[[0,0],[1,1]],masks=[],layers=[],lsel=-1,sel=-1,mid=0,W=1,H=1,bw=1,bh=1,loaded=false,dnDirty=true,brushDirty=true,fb=null,fb2=null,nDirty=true,cvs={},aiI={};const SC={},EL={},tool={erase:0,show:0};
onerror=m=>{st.textContent='Error: '+m};onunhandledrejection=ev=>{st.textContent='Error: '+(ev.reason&&ev.reason.message||ev.reason)};
const gl=c.getContext('webgl2',{preserveDrawingBuffer:true});if(!gl){st.textContent='This browser has no WebGL2, so previews cannot be drawn. Try current Chrome, Edge or Firefox.';throw new Error('no webgl2')}
gl.getExtension('OES_texture_float_linear');const CBF=gl.getExtension('EXT_color_buffer_float');
const vs=`#version 300 es
layout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}`;
const ENC=`vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}`;
const fs=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D T,K,B,N;uniform vec2 S,O,TO;uniform float ES;uniform int mt[4],sm;uniform vec4 mg[4];uniform vec3 hsl[8];uniform sampler2D KC;uniform float ucc,clp;uniform int nsp;uniform vec4 spt[8];uniform vec2 sps[8];
uniform float ex,co,hi,sh,wh,bl,te,ti,vi,sa,cl,cr,ct,cb,an,fl,fv,rot,sp,tx,cy,dh,vg,gr,dsx,vt,hz,zm,ca,ap,fx,fy,fm,fr,bk,mex[4],mco[4],msa[4],mte[4],msh[4],msp[4],mnr[4],minv[4];out vec4 o;${ENC}
vec3 SRC;
float cv(float x){return texture(K,vec2(clamp(x,0.,1.)*(255./256.)+.5/256.,.5)).r;}
float mval(int i,vec2 uv){float m=0.;
 if(mt[i]==1){vec2 a=mg[i].xy*S,b=mg[i].zw*S,d=b-a;m=1.-clamp(dot(uv*S-a,d)/max(dot(d,d),1e-6),0.,1.);}
 else if(mt[i]==2){float d=length((uv-mg[i].xy)*S)/(max(mg[i].z,1e-4)*S.x);m=1.-smoothstep(1.-max(mg[i].w,.01),1.,d);}
 else if(mt[i]==3)m=texture(B,uv)[i];
 else if(mt[i]==4){float y=dot(SRC,vec3(.2126,.7152,.0722)),f=max(mg[i].z,.01);m=smoothstep(mg[i].x-f,mg[i].x,y)*(1.-smoothstep(mg[i].y,mg[i].y+f,y));}
 else if(mt[i]==5)m=1.-smoothstep(mg[i].w*.5,mg[i].w,length(SRC-mg[i].xyz));else return 0.;
 return minv[i]>.5?1.-m:m;}
float dep(vec2 u){vec2 df=(u-vec2(fx,fy))*vec2(S.x/S.y,1.);
 if(fm>1.5)return mt[0]==0?0.:1.-mval(0,u);
 float d=fm<.5?length(df):abs(u.y-fy)*1.25;return clamp((d-fr)/.6,0.,1.);}
void main(){
 vec2 p=(gl_FragCoord.xy+TO)/O;p.y=1.-p.y;
 vec2 RS=(rot>.5&&rot<1.5)||(rot>=2.5)?vec2(S.y,S.x):S;
 vec2 q=vec2(cl,ct)+p*vec2(1.-cl-cr,1.-ct-cb);if(fl>.5)q.x=1.-q.x;if(fv>.5)q.y=1.-q.y;
 {vec2 g_=q-.5;vec2 ga=g_*vec2(RS.x/RS.y,1.);g_*=1.+dsx*.6*dot(ga,ga);g_.x*=1.+vt*.7*g_.y;g_.y*=1.+hz*.7*g_.x;g_/=1.+zm*.5;q=g_+.5;}
 vec2 d=(q-.5)*RS;float a=radians(an);d=vec2(cos(a)*d.x-sin(a)*d.y,sin(a)*d.x+cos(a)*d.y);vec2 uv=d/RS+.5;
 if(rot>.5&&rot<1.5)uv=vec2(uv.y,1.-uv.x);
 else if(rot>=1.5&&rot<2.5)uv=vec2(1.-uv.x,1.-uv.y);
 else if(rot>=2.5)uv=vec2(1.-uv.y,uv.x);
 vec2 uvh=uv;
 for(int i=0;i<8;i++){if(i>=nsp)break;float dd=length((uv-spt[i].xy)*S)/(max(spt[i].z,1e-4)*S.x);float w=1.-smoothstep(1.-max(spt[i].w,.01),1.,dd);uvh=mix(uvh,uv+sps[i],w);}
 SRC=enc(max(texture(T,uvh).rgb,0.));
 float eex=ex,eco=co,esa=sa,ete=te,esh=sh,esp=sp,enr=0.;
 for(int i=0;i<4;i++){float m=mval(i,uv);eex+=m*mex[i];eco+=m*mco[i];esa+=m*msa[i];ete+=m*mte[i];esh+=m*msh[i];esp+=m*msp[i];enr+=m*mnr[i];}
 vec2 oc=(uv-.5)*ca*.004;vec3 c=vec3(texture(T,uvh+oc).r,texture(T,uvh).g,texture(T,uvh-oc).b),c0=c;
 float coc=ap>.1?max(0.,dep(uv)*.02*S.x*(1.8/ap)-.0006*S.x):0.,skp=1.-clamp(coc/3.,0.,1.);
 if(coc>.6){vec3 acc=c;float ws=1.;
  for(int i=0;i<24;i++){float rr=sqrt((float(i)+.5)/24.),th=float(i)*2.39996;vec2 o=vec2(cos(th),sin(th))*rr*coc/S;vec3 sv=texture(T,uvh+o).rgb;
   float cs=max(0.,dep(uv+o)*.02*S.x*(1.8/ap)-.0006*S.x);float w=clamp(cs-rr*coc+1.,0.,1.)*(1.+bk*dot(sv,vec3(.2126,.7152,.0722))*6.);acc+=sv*w;ws+=w;}
  c=acc/ws;c0=c;}
 if(enr>0.)c=mix(c,texture(N,uvh).rgb,clamp(enr,0.,1.));
 if(esp>0.){vec2 e=max(ES,1.)/S;vec3 bl_=(texture(T,uvh+vec2(e.x,0.)).rgb+texture(T,uvh-vec2(e.x,0.)).rgb+texture(T,uvh+vec2(0.,e.y)).rgb+texture(T,uvh-vec2(0.,e.y)).rgb)*.25;c+=(c0-bl_)*esp*2.*skp;}
 if(abs(cy)+abs(tx)>.001){vec2 e1=max(ES,1.)/S;vec3 b1=vec3(0),b2=vec3(0);
  for(int i=0;i<8;i++){float a_=float(i)*.785398;vec2 dr=vec2(cos(a_),sin(a_))*e1;b1+=texture(T,uvh+dr*3.).rgb;b2+=texture(T,uvh+dr*12.).rgb;}
  c+=((c0-b1*.125)*tx*1.2+(c0-b2*.125)*cy)*skp;}
 c*=exp2(eex)*vec3(1.+.3*ete,1.-.3*ti,1.-.3*ete);
 c=enc(max(c,0.));
 float l=dot(c,vec3(.2126,.7152,.0722));
 c+=esh*.35*pow(1.-clamp(l,0.,1.),3.)+hi*.35*l*l*l;
 float lo=-bl*.15,up=1.-wh*.2;c=(c-lo)/(up-lo);
 c=mix(vec3(.5),c,1.+eco*.5);
 c=vec3(cv(c.r),cv(c.g),cv(c.b));
 if(ucc>.5){vec3 ix=c*(255./256.)+.5/256.;c=vec3(texture(KC,vec2(ix.r,.5)).r,texture(KC,vec2(ix.g,.5)).g,texture(KC,vec2(ix.b,.5)).b);}
 float g=dot(c,vec3(.2126,.7152,.0722)),m=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 c=mix(vec3(g),c,(1.+esa)*(1.+vi*(1.-m)));
 float ha=0.;for(int i=0;i<8;i++)ha+=abs(hsl[i].x)+abs(hsl[i].y)+abs(hsl[i].z);
 float mxv=max(c.r,max(c.g,c.b)),dl_=mxv-min(c.r,min(c.g,c.b));
 if(ha>1e-4&&dl_>.002){float h=mxv==c.r?mod((c.g-c.b)/dl_,6.):mxv==c.g?(c.b-c.r)/dl_+2.:(c.r-c.g)/dl_+4.;h*=60.;float sat=dl_/max(mxv,1e-4),dH=0.,dS=0.,dV=0.;
  float cen[8]=float[8](0.,30.,60.,120.,180.,240.,270.,320.);
  for(int i=0;i<8;i++){float dd=abs(mod(h-cen[i]+180.,360.)-180.),w=max(0.,1.-dd/45.);w=w*w*(3.-2.*w);dH+=w*hsl[i].x;dS+=w*hsl[i].y;dV+=w*hsl[i].z;}
  h=mod(h+dH*30.+360.,360.);sat=clamp(sat*(1.+dS),0.,1.);float v2=clamp(mxv*(1.+dV*.5),0.,1.);
  vec3 k3=mod(vec3(5.,3.,1.)+h/60.,6.);c=v2-v2*sat*clamp(min(k3,4.-k3),0.,1.);}
 if(abs(dh)>.001){float dk=min(c.r,min(c.g,c.b));if(dh>0.){float hz=dk*dh*.85;c=(c-hz)/(1.-hz);}else c=mix(c,vec3(.78),-dh*.4);}
 {vec2 pp=p-.5;pp.x*=O.x/O.y;c*=clamp(1.+vg*smoothstep(.3,.9,length(pp)),0.,2.);}
 c+=(fract(sin(dot(floor(gl_FragCoord.xy+TO),vec2(12.9898,78.233)))*43758.5453)-.5)*gr*.18;
 if(sm>=0)c=mix(c,vec3(1.,0.,0.),.5*mval(sm,uv));
 if(clp>.5){if(max(c.r,max(c.g,c.b))>=.995)c=mix(c,vec3(1.,.1,.1),.85);else if(min(c.r,min(c.g,c.b))<=.005)c=mix(c,vec3(.1,.25,1.),.85);}
 o=vec4(clamp(c,0.,1.),1.);}`;
const fsd=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D T;uniform float dl,dc;uniform int ST;out vec4 o;${ENC}
vec3 dec(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 ld(ivec2 p){return enc(max(texelFetch(T,clamp(p,ivec2(0),textureSize(T,0)-1),0).rgb,0.));}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 L=vec3(.2126,.7152,.0722);
 vec3 c0=ld(p);float y0=dot(c0,L);vec3 h0=c0-y0;float sy=.01+dl*.12,sc=.01+dc*.15,ay=0.,wy=0.,wc=0.;vec3 ac=vec3(0);
 for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){vec3 c=ld(p+ivec2(i,j)*max(ST,1));float y=dot(c,L),s=float(i*i+j*j);
  float w=exp(-s/8.-(y-y0)*(y-y0)/(2.*sy*sy));ay+=w*y;wy+=w;
  vec3 h=c-y,e=h-h0;float w2=exp(-s/8.-dot(e,e)/(2.*sc*sc));ac+=w2*h;wc+=w2;}
 float y=dl>.001?ay/wy:y0;vec3 h=dc>.001?ac/wc:h0;o=vec4(dec(max(vec3(y)+h,0.)),1.);}`;
const mk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(x);return x};
const prog=(f)=>{const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,vs));gl.attachShader(p,mk(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);return p};
const P=prog(fs),PD=prog(fsd);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
const U=n=>gl.getUniformLocation(P,n),UD=n=>gl.getUniformLocation(PD,n);

// ===== Adjustment layers: composited after the develop pass, in display space, ping-pong between two textures =====
const BMN=['Normal','Multiply','Screen','Overlay','Soft Light','Hard Light','Darken','Lighten','Color Dodge','Color Burn','Difference','Exclusion','Color','Luminosity'];
const LDEF=[['ex','Exposure',-300,300],['co','Contrast',-100,100],['hi','Highlights',-100,100],['sh','Shadows',-100,100],['wh','Whites',-100,100],['bl','Blacks',-100,100],['te','Temp',-100,100],['ti','Tint',-100,100],['vi','Vibrance',-100,100],['sa','Saturation',-100,100],['hu','Hue shift',-100,100]];
const FSL=`#version 300 es
precision highp float;
uniform sampler2D uIn;uniform vec2 uOff,uFull;uniform int ty,bm,mt;uniform float op,inv,mf,ex,co,hi,sh,wh,bl,te,ti,vi,sa,hu;uniform vec3 col;uniform vec4 mp;out vec4 o;
float L(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 toLin(vec3 c){c=max(c,0.);return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 toSrg(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 adj(vec3 c){
 c=toSrg(toLin(c)*exp2(ex)*vec3(1.+.3*te,1.-.3*ti,1.-.3*te));
 float l=L(c),lc=clamp(l,0.,1.);c+=sh*.35*pow(1.-lc,3.)+hi*.35*l*l*l;
 float lo=-bl*.15,up=1.-wh*.2;c=(c-lo)/(up-lo);c=.5+(c-.5)*(1.+co*.5);
 float g=L(c),m=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(g),c,(1.+sa)*(1.+vi*(1.-m)));
 if(abs(hu)>.001){float a=hu*1.5708,cs=cos(a),sn=sin(a);vec3 k=vec3(.57735);c=c*cs+cross(k,c)*sn+k*dot(k,c)*(1.-cs);}
 return c;}
vec3 clipC(vec3 c){float l=L(c),n=min(c.r,min(c.g,c.b)),x=max(c.r,max(c.g,c.b));if(n<0.)c=l+(c-l)*l/(l-n);if(x>1.)c=l+(c-l)*(1.-l)/(x-l);return c;}
vec3 setLum(vec3 c,float l){return clipC(c+vec3(l-L(c)));}
vec3 bmode(vec3 a,vec3 b){
 if(bm==1)return a*b;
 if(bm==2)return 1.-(1.-a)*(1.-b);
 if(bm==3)return mix(2.*a*b,1.-2.*(1.-a)*(1.-b),step(.5,a));
 if(bm==4){vec3 d=mix(((16.*a-12.)*a+4.)*a,sqrt(a),step(.25,a));return mix(a-(1.-2.*b)*a*(1.-a),a+(2.*b-1.)*(d-a),step(.5,b));}
 if(bm==5)return mix(2.*a*b,1.-2.*(1.-a)*(1.-b),step(.5,b));
 if(bm==6)return min(a,b);
 if(bm==7)return max(a,b);
 if(bm==8)return min(a/max(1.-b,1e-3),1.);
 if(bm==9)return 1.-min((1.-a)/max(b,1e-3),1.);
 if(bm==10)return abs(a-b);
 if(bm==11)return a+b-2.*a*b;
 if(bm==12)return setLum(b,L(a));
 if(bm==13)return setLum(a,L(b));
 return b;}
float msk(vec2 p,vec3 a){float m=1.;
 if(mt==1){vec2 d=mp.zw-mp.xy;float t=clamp(dot(p-mp.xy,d)/max(dot(d,d),1e-6),0.,1.);m=1.-smoothstep(0.,1.,t);}
 else if(mt==2){float r=length((p-mp.xy)*vec2(uFull.x/uFull.y,1.));m=1.-smoothstep(mp.z*(1.-mf),mp.z,r);}
 else if(mt==3){float y=L(a);m=smoothstep(mp.x-mp.z,mp.x,y)*(1.-smoothstep(mp.y,mp.y+mp.z,y));}
 else if(mt==4){float mx=max(a.r,max(a.g,a.b)),mn=min(a.r,min(a.g,a.b)),d=mx-mn,h=0.;
  if(d>1e-4){h=mx==a.r?mod((a.g-a.b)/d,6.):mx==a.g?(a.b-a.r)/d+2.:(a.r-a.g)/d+4.;h/=6.;}
  float dh=abs(h-mp.x);dh=min(dh,1.-dh);m=(1.-smoothstep(mp.y*(1.-mf),mp.y,dh))*smoothstep(.04,.2,d/max(mx,1e-3));}
 return mix(m,1.-m,inv);}
void main(){vec3 a=texelFetch(uIn,ivec2(gl_FragCoord.xy),0).rgb;vec2 p=(gl_FragCoord.xy+uOff)/uFull;p.y=1.-p.y;
 vec3 b=ty==1?col:adj(a);o=vec4(mix(a,clamp(bmode(a,b),0.,1.),clamp(op,0.,1.)*msk(p,a)),1.);}`;
let PL=null;try{PL=prog(FSL)}catch(e){console.warn('Layer shader failed to compile; layers are disabled.',e)}
const UL=n=>gl.getUniformLocation(PL,n),LAYC={t:[],f:[],w:0,h:0};
const lyr=()=>PL?layers.filter(l=>l.vis):[];
function lyFree(cx){for(const t of cx.t)gl.deleteTexture(t);for(const f of cx.f)gl.deleteFramebuffer(f);cx.t=[];cx.f=[];cx.w=cx.h=0}
function lyTargets(cx,w,h){if(cx.w==w&&cx.h==h&&cx.t.length==2)return cx;lyFree(cx);
 for(const hp of CBF?[1,0]:[0]){gl.activeTexture(gl.TEXTURE10);
  for(let i=0;i<2;i++){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   if(hp)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);cx.t.push(t);cx.f.push(f)}
  const ok=cx.f.every(f=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f);return gl.checkFramebufferStatus(gl.FRAMEBUFFER)==gl.FRAMEBUFFER_COMPLETE});
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(ok)break;lyFree(cx)}
 cx.w=w;cx.h=h;return cx}
function maskP(m){if(m.t==1){const a=(m.a||0)*Math.PI/180,d=[Math.sin(a),Math.cos(a)],cx=.5+d[0]*(m.pos-.5),cy=.5+d[1]*(m.pos-.5),h=m.len/2;return[cx-d[0]*h,cy-d[1]*h,cx+d[0]*h,cy+d[1]*h]}
 if(m.t==3)return[m.lo,m.hi,Math.max(m.f,.01)*.5,0];
 if(m.t==4)return[m.hue,m.w,0,0];
 return[m.cx,m.cy,m.r,0]}
function layerU(l){const v=l.v||{},m=l.mask||{t:0};gl.uniform1i(UL('ty'),l.type=='fill'?1:0);gl.uniform1i(UL('bm'),l.bm|0);gl.uniform1f(UL('op'),l.op);gl.uniform3fv(UL('col'),l.col);
 for(const k of LDEF)gl.uniform1f(UL(k[0]),v[k[0]]||0);gl.uniform1i(UL('mt'),m.t|0);gl.uniform1f(UL('inv'),m.inv?1:0);gl.uniform1f(UL('mf'),m.f==null?.4:m.f);gl.uniform4fv(UL('mp'),maskP(m))}
// the develop pass has already been drawn into cx.t[0]; this runs each layer over the previous result and writes the last one to dst (null = the canvas)
function runLayers(cx,list,w,h,ox,oy,fw,fh,dst){gl.useProgram(PL);gl.uniform1i(UL('uIn'),10);gl.uniform2f(UL('uOff'),ox,oy);gl.uniform2f(UL('uFull'),fw,fh);gl.viewport(0,0,w,h);let s=0;
 list.forEach((l,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,i==list.length-1?dst:cx.f[1-s]);gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,cx.t[s]);layerU(l);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);s=1-s});
 gl.bindFramebuffer(gl.FRAMEBUFFER,dst);gl.activeTexture(gl.TEXTURE0)}

// ===== layer state and panel =====
let lid=0;
const lyNewId=()=>{let n;do n=1+Math.floor(Math.random()*1e9);while(layers.some(l=>l.id==n));return n};
const lyMkMask=()=>({t:0,a:0,pos:.5,len:.6,cx:.5,cy:.5,r:.4,f:.4,inv:0,lo:0,hi:.35,hue:.6,w:.1});
function lyFix(a){a=(Array.isArray(a)?a:[]).filter(l=>l&&typeof l=='object');for(const l of a)if(l.id>lid)lid=l.id;
 return a.map(l=>({id:l.id>0?l.id:lyNewId(),type:l.type=='fill'?'fill':'adj',name:String(l.name||'Layer').slice(0,40),vis:l.vis===0?0:1,op:Number.isFinite(l.op)?Math.min(1,Math.max(0,l.op)):1,bm:Math.min(BMN.length-1,Math.max(0,l.bm|0)),v:l.v&&typeof l.v=='object'?l.v:{},
  col:Array.isArray(l.col)&&l.col.length==3?l.col.map(x=>Math.min(1,Math.max(0,+x||0))):[.5,.5,.5],mask:{...lyMkMask(),...(l.mask||{})}}))}
const IC={eye:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
 eyeoff:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".5"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6C3.7 8.3 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4-.9"/></svg>',
 up:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
 down:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>',
 dup:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
 del:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
 chev:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>'};
function lyBtn(svg,title,fn){const b=document.createElement('button');b.className='ic';b.innerHTML=svg;b.title=title;b.setAttribute('aria-label',title);b.onclick=e=>{e.stopPropagation();fn()};return b}
let _lyRngSeq=0;
function lyRow(box,name,min,max,val,step,fmt,def,on){const r=document.createElement('div');r.className='row';r.innerHTML='<span class=nm></span><output></output><input type=range>';
 r.firstChild.textContent=name;const o=r.querySelector('output'),i=r.querySelector('input');i.id='ly-rng-'+(++_lyRngSeq)+'-'+String(name||'s').toLowerCase().replace(/[^a-z0-9]+/g,'-');i.setAttribute('aria-label',name);i.min=min;i.max=max;i.step=step;i.value=val;
 const pt=()=>{i.style.setProperty('--p',((i.value-min)/(max-min)*100)+'%');o.value=fmt(+i.value)};pt();
 let _lt=0;i.addEventListener('touchend',()=>{const n=Date.now();if(n-_lt<280){i.value=def;i.oninput();push();_lt=0}else _lt=n},{passive:true});
 i.oninput=()=>{pt();on(+i.value);drawLive()};i.onchange=push;i.ondblclick=()=>{i.value=def;i.oninput();push()};box.appendChild(r)}
const lyPct=v=>(v>0?'+':'')+Math.round(v),lyHex=c=>'#'+c.map(x=>Math.round(Math.min(1,Math.max(0,x))*255).toString(16).padStart(2,'0')).join(''),lyUnhex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255);
function lyAdd(type){const n=layers.filter(l=>l.type==type).length+1;layers.push({id:lyNewId(),type,name:(type=='fill'?'Colour fill ':'Adjustment ')+n,vis:1,op:1,bm:type=='fill'?4:0,v:{},col:[.9,.6,.3],mask:lyMkMask()});lsel=layers.length-1;lyRender();draw();push()}
function lyMove(d){const i=lsel,j=i+d;if(j<0||j>=layers.length)return;[layers[i],layers[j]]=[layers[j],layers[i]];lsel=j;lyRender();draw();push()}
function lyDup(){const l=layers[lsel];if(!l)return;const c=JSON.parse(JSON.stringify(l));c.id=lyNewId();c.name=(l.name+' copy').slice(0,40);layers.splice(lsel+1,0,c);lsel++;lyRender();draw();push()}
function lyDel(){if(lsel<0)return;layers.splice(lsel,1);lsel=Math.min(lsel,layers.length-1);lyRender();draw();push()}
function lyRender(){const list=document.getElementById('lyl'),box=document.getElementById('lyc');if(!list||!box)return;
 for(const l of layers)if(l.id>lid)lid=l.id;if(lsel>=layers.length)lsel=layers.length-1;list.textContent='';box.textContent='';
 document.getElementById('lpn').textContent=layers.length?String(layers.length):'';
 if(!PL){const p=document.createElement('p');p.className='muted';p.textContent='Layers need WebGL2 with a working shader compiler, which this browser did not provide.';list.appendChild(p);return}
 if(!layers.length){const p=document.createElement('p');p.className='muted';p.textContent='No layers yet. An adjustment layer changes the photo on top of your base edit without touching it; a colour fill tints it using a blend mode. Both can be masked and faded.';list.appendChild(p)}
 for(let i=layers.length-1;i>=0;i--){const l=layers[i],row=document.createElement('div');row.className='lyr'+(i==lsel?' on':'');
  const nm=document.createElement('span');nm.className='lyn';nm.textContent=l.name;const tg=document.createElement('span');tg.className='muted lyt';tg.textContent=BMN[l.bm]+(l.op<1?' '+Math.round(l.op*100)+'%':'');
  row.append(lyBtn(l.vis?IC.eye:IC.eyeoff,l.vis?'Hide layer':'Show layer',()=>{l.vis=l.vis?0:1;lyRender();draw();push()}),nm,tg);row.onclick=()=>{lsel=i;lyRender()};list.appendChild(row)}
 const l=layers[lsel];if(!l)return;
 const nmI=document.createElement('input');nmI.type='text';nmI.className='in';nmI.value=l.name;nmI.maxLength=40;nmI.setAttribute('aria-label','Layer name');
 nmI.oninput=()=>{l.name=nmI.value||'Layer';const e=list.querySelector('.lyr.on .lyn');if(e)e.textContent=l.name};nmI.onchange=push;box.appendChild(nmI);
 const bar=document.createElement('div');bar.className='lybar';
 const bs=document.createElement('select');bs.setAttribute('aria-label','Blend mode');BMN.forEach((n,k)=>{const o=document.createElement('option');o.value=k;o.textContent=n;bs.appendChild(o)});bs.value=l.bm;
 bs.onchange=()=>{l.bm=+bs.value;lyRender();draw();push()};bar.appendChild(bs);
 bar.append(lyBtn(IC.up,'Move layer up',()=>lyMove(1)),lyBtn(IC.down,'Move layer down',()=>lyMove(-1)),lyBtn(IC.dup,'Duplicate layer',lyDup),lyBtn(IC.del,'Delete layer',lyDel));box.appendChild(bar);
 lyRow(box,'Opacity',0,100,Math.round(l.op*100),1,v=>Math.round(v)+'%',100,v=>{l.op=v/100;const e=list.querySelector('.lyr.on .lyt');if(e)e.textContent=BMN[l.bm]+(l.op<1?' '+Math.round(l.op*100)+'%':'')});
 if(l.type=='fill'){const r=document.createElement('label');r.className='lycol';r.append('Colour ');const ci=document.createElement('input');ci.type='color';ci.value=lyHex(l.col);ci.oninput=()=>{l.col=lyUnhex(ci.value);draw()};ci.onchange=push;r.appendChild(ci);box.appendChild(r)}
 else{const h=document.createElement('b');h.className='hd';h.textContent='Adjustments';box.appendChild(h);
  for(const k of LDEF)lyRow(box,k[1],k[2],k[3],Math.round((l.v[k[0]]||0)*100),1,lyPct,0,v=>{l.v[k[0]]=v/100});
  const rb=document.createElement('button');rb.textContent='Reset adjustments';rb.onclick=()=>{l.v={};lyRender();draw();push()};box.appendChild(rb)}
 const mh=document.createElement('b');mh.className='hd';mh.textContent='Mask';box.appendChild(mh);const m=l.mask;
 const ms=document.createElement('select');ms.setAttribute('aria-label','Mask type');[['None',0],['Linear gradient',1],['Radial',2],['Luminosity range',3],['Colour range',4]].forEach(a=>{const o=document.createElement('option');o.textContent=a[0];o.value=a[1];ms.appendChild(o)});ms.value=m.t;
 ms.onchange=()=>{m.t=+ms.value;lyRender();draw();push()};box.appendChild(ms);
 if(m.t==1){lyRow(box,'Angle',-180,180,m.a,1,v=>v+'\u00b0',0,v=>{m.a=v});lyRow(box,'Position',0,100,Math.round(m.pos*100),1,v=>v+'%',50,v=>{m.pos=v/100});lyRow(box,'Length',5,100,Math.round(m.len*100),1,v=>v+'%',60,v=>{m.len=v/100})}
 if(m.t==2){lyRow(box,'Centre X',0,100,Math.round(m.cx*100),1,v=>v+'%',50,v=>{m.cx=v/100});lyRow(box,'Centre Y',0,100,Math.round(m.cy*100),1,v=>v+'%',50,v=>{m.cy=v/100});lyRow(box,'Radius',2,100,Math.round(m.r*100),1,v=>v+'%',40,v=>{m.r=v/100});lyRow(box,'Feather',0,100,Math.round(m.f*100),1,v=>v+'%',40,v=>{m.f=v/100})}
 if(m.t==3){lyRow(box,'Darkest tone',0,100,Math.round(m.lo*100),1,v=>v+'%',0,v=>{m.lo=v/100});lyRow(box,'Brightest tone',0,100,Math.round(m.hi*100),1,v=>v+'%',35,v=>{m.hi=v/100});lyRow(box,'Feather',0,100,Math.round(m.f*100),1,v=>v+'%',40,v=>{m.f=v/100})}
 if(m.t==4){lyRow(box,'Hue',0,360,Math.round(m.hue*360),1,v=>v+'\u00b0',216,v=>{m.hue=v/360});lyRow(box,'Range',2,50,Math.round(m.w*100),1,v=>v+'%',10,v=>{m.w=v/100});lyRow(box,'Feather',0,100,Math.round(m.f*100),1,v=>v+'%',40,v=>{m.f=v/100})}
 if(m.t){const iv=document.createElement('label');const ck=document.createElement('input');ck.type='checkbox';ck.checked=!!m.inv;ck.onchange=()=>{m.inv=ck.checked?1:0;draw();push()};iv.append(ck,' Invert mask');box.appendChild(iv)}}
document.getElementById('lpa').onclick=()=>lyAdd('adj');document.getElementById('lpf').onclick=()=>lyAdd('fill');
document.getElementById('lpc').onclick=()=>document.getElementById('lp').classList.toggle('mini');
document.getElementById('pt').onclick=()=>{const b=document.getElementById('pt');const hp=document.body.classList.toggle('hp');b.classList.toggle('on',hp);b.setAttribute('aria-pressed',hp?'true':'false');b.dataset.panelsHidden=hp?'1':'0';if(typeof st!=='undefined'&&st)st.textContent=hp?'Side panels hidden for full-canvas darkroom view (Shift+H to restore).':'Side panels visible.';if(typeof placeDV==='function')placeDV();if(typeof draw==='function'&&loaded)draw()};
if(window.ResizeObserver){const tp=document.getElementById('top');let _tpRaf=0,_tpH=-1;new ResizeObserver(()=>{if(_tpRaf)return;_tpRaf=requestAnimationFrame(()=>{_tpRaf=0;const h=tp?tp.offsetHeight:0;if(h>0&&h!==_tpH){_tpH=h;document.documentElement.style.setProperty('--hh',h+'px')}})}).observe(tp)}
addEventListener('keydown',ev=>{if(ev.shiftKey&&(ev.key=='H'||ev.key=='h')&&document.body.dataset.m=='dev'&&!/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)){ev.preventDefault();document.getElementById('pt').onclick()}});
const _texUnits=new Map();
const tex=(unit,f)=>{gl.activeTexture(gl.TEXTURE0+unit);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,f);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t};
tex(1,gl.LINEAR);tex(2,gl.LINEAR);gl.useProgram(P);gl.uniform1i(U('K'),1);gl.uniform1i(U('B'),2);gl.uniform1i(U('N'),4);tex(9,gl.LINEAR);gl.uniform1i(U('KC'),9);
function lut(P_){const n=P_.length,x=P_.map(p=>p[0]),y=P_.map(p=>p[1]),d=[],m=[];
 for(let i=0;i<n-1;i++)d[i]=(y[i+1]-y[i])/(x[i+1]-x[i]);
 m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2;
 for(let i=0;i<n-1;i++){if(d[i]==0){m[i]=m[i+1]=0}else{const a=m[i]/d[i],b=m[i+1]/d[i],s=a*a+b*b;if(s>9){const t=3/Math.sqrt(s);m[i]=t*a*d[i];m[i+1]=t*b*d[i]}}}
 const o=new Uint8Array(256);for(let k=0;k<256;k++){const t=k/255;let i=0;while(i<n-2&&t>x[i+1])i++;
 const h=x[i+1]-x[i],s=(t-x[i])/h,s2=s*s,s3=s2*s;
 const v=(2*s3-3*s2+1)*y[i]+(s3-2*s2+s)*h*m[i]+(-2*s3+3*s2)*y[i+1]+(s3-s2)*h*m[i+1];o[k]=Math.max(0,Math.min(255,Math.round(v*255)))}return o}
// masks: brush canvases
function bc(m){if(!cvs[m.id]){const k=document.createElement('canvas');k.width=bw;k.height=bh;cvs[m.id]=k}return cvs[m.id]}
function stroke(x,s){if(s.sn&&SRC&&s.q.length){const c=snapStroke(s);if(c){x.save();x.globalCompositeOperation=s.e?'destination-out':'source-over';x.drawImage(c,0,0);x.restore();return}}
 x.globalCompositeOperation=s.e?'destination-out':'source-over';x.lineCap=x.lineJoin='round';x.strokeStyle=x.shadowColor='#fff';x.globalAlpha=s.fl==null?1:s.fl;
 x.lineWidth=s.z*bw/100;x.shadowBlur=x.lineWidth*(1-(s.h==null?.5:s.h));x.beginPath();s.q.forEach((p,i)=>x[i?'lineTo':'moveTo'](p[0]*bw,p[1]*bh));
 if(s.q.length==1)x.lineTo(s.q[0][0]*bw+.1,s.q[0][1]*bh);x.stroke();x.globalAlpha=1}
// edge-aware brush: the stroke only covers pixels whose colour is close to the colour under the stroke's path, so it stops at real edges
function snapStroke(s){const t=document.createElement('canvas');t.width=bw;t.height=bh;const tx=t.getContext('2d');stroke(tx,{...s,e:0,sn:0});
 const lw=s.z*bw/100*(1+(1-(s.h==null?.5:s.h))),xs=s.q.map(p=>p[0]*bw),ys=s.q.map(p=>p[1]*bh),x0=Math.max(0,Math.floor(Math.min(...xs)-lw)),y0=Math.max(0,Math.floor(Math.min(...ys)-lw)),x1=Math.min(bw,Math.ceil(Math.max(...xs)+lw)),y1=Math.min(bh,Math.ceil(Math.max(...ys)+lw));
 if(x1<=x0||y1<=y0)return null;const img=tx.getImageData(x0,y0,x1-x0,y1-y0),d=img.data,e=v=>Math.pow(Math.max(0,v),1/2.2),ref=[0,0,0],sq=[0,0,0];let n=0;
 const at=(u,v)=>{const ix=Math.min(W-1,Math.max(0,Math.round(u*W))),iy=Math.min(H-1,Math.max(0,Math.round(v*H))),k=(iy*W+ix)*4;return[e(SRC[k]),e(SRC[k+1]),e(SRC[k+2])]};
 // the reference colour is what is under the START of the stroke (a small disc), so painting outward from an object stays on that object
 const r0=Math.max(1,lw*.25);for(let k=0;k<13;k++){const an=k*2.4,rr=k?r0*Math.sqrt(k/13):0,c=at(s.q[0][0]+Math.cos(an)*rr/bw,s.q[0][1]+Math.sin(an)*rr/bh);for(let j=0;j<3;j++){ref[j]+=c[j];sq[j]+=c[j]*c[j]}n++}
 for(let k=0;k<3;k++){ref[k]/=n;sq[k]=Math.sqrt(Math.max(0,sq[k]/n-ref[k]*ref[k]))}
 const sg=Math.max(.05,.06+Math.max(sq[0],sq[1],sq[2])*1.5),inv=1/(2*sg*sg);
 for(let y=0;y<y1-y0;y++)for(let xx=0;xx<x1-x0;xx++){const o=(y*(x1-x0)+xx)*4;if(!d[o+3])continue;const k=(Math.min(H-1,Math.round((y+y0)*H/bh))*W+Math.min(W-1,Math.round((xx+x0)*W/bw)))*4,
  dr=e(SRC[k])-ref[0],dg=e(SRC[k+1])-ref[1],db=e(SRC[k+2])-ref[2];d[o+3]=d[o+3]*Math.exp(-(dr*dr+dg*dg+db*db)*inv)}
 const out=document.createElement('canvas');out.width=bw;out.height=bh;out.getContext('2d').putImageData(img,x0,y0);return out}
