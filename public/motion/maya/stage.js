import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

export const G9=5.36,S=3.375,WL=.46;
export const MOBILE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&matchMedia('(pointer:coarse)').matches)||(window.__zq??2)<2;const ZQ=window.__zq??2,SK=MOBILE?2:1;
const HF=THREE.HalfFloatType,V2=THREE.Vector2,V3=THREE.Vector3,V4=THREE.Vector4;
const rng=s=>()=>{s=s+0x6D2B79F5|0;let q=Math.imul(s^s>>>15,1|s);q=q+Math.imul(q^q>>>7,61|q)^q;return((q^q>>>14)>>>0)/4294967296};

const noiseTex=(()=>{const r=rng(77),d=new Uint8Array(256*256*4);for(let i=0;i<d.length;i++)d[i]=r()*256;const t=new THREE.DataTexture(d,256,256,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t})();

export const U={uT:{value:0},uD:{value:0},uSun:{value:new V3(.669,-.03,-.743)},uSunC:{value:new V3(1,.5,.2)},uFl:{value:new V4(0,.1,-1,0)},uN:{value:noiseTex},uSky:{value:null},uFog:{value:.00066},uOff:{value:new V2()},uCloud:{value:1}};

const NOISE=`uniform sampler2D uN;
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uN,(i+f+.5)/256.,0.).r;}
float fbm5(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(.8,.6,-.6,.8)*p*2.03+vec2(17.1,9.7);a*=.5;}return s;}
float fbm3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(.8,.6,-.6,.8)*p*2.03+vec2(17.1,9.7);a*=.5;}return s;}
`;
const SKY=`uniform float uT,uD,uCloud;uniform vec3 uSun,uSunC;uniform vec4 uFl;
${NOISE}
vec3 skyBase(vec3 d){
 float y=max(d.y,0.);vec2 dh=normalize(d.xz+1e-5),sh=normalize(uSun.xz);float az=clamp(dot(dh,sh)*.5+.5,0.,1.);
 vec3 zen=mix(vec3(.004,.008,.018),vec3(.050,.082,.140),uD);
 vec3 hA=mix(vec3(.010,.016,.030),vec3(.135,.160,.200),uD);
 vec3 hS=mix(vec3(.115,.036,.016),vec3(1.05,.47,.18),uD);
 vec3 hM=mix(vec3(.030,.018,.030),vec3(.42,.24,.22),uD);
 vec3 hor=mix(mix(hA,hM,smoothstep(.45,.88,az)),hS,pow(az,14.));
 float k=mix(13.,8.,uD)*mix(1.6,.8,pow(az,6.));
 vec3 c=mix(zen,hor,exp(-y*k));
 float sd=max(dot(d,normalize(uSun)),0.);
 c+=uSunC*(pow(sd,900.)*2.2+pow(sd,90.)*.42+pow(sd,14.)*.12)*(.25+.75*uD);
 c+=uSunC*smoothstep(.99990,.99997,dot(d,normalize(uSun)))*46.*smoothstep(-.012,.02,uSun.y)*step(0.,d.y);
 return c;}
vec3 skyAll(vec3 d,int q){
 vec3 c=skyBase(d);if(d.y<.001)return c;
 float y=d.y;vec2 dh=normalize(d.xz+1e-5),sh=normalize(uSun.xz);float az=clamp(dot(dh,sh)*.5+.5,0.,1.);
 vec3 warm=mix(vec3(.34,.085,.030),vec3(1.65,.66,.24),uD),rose=mix(vec3(.050,.022,.034),vec3(.52,.26,.24),uD),slate=mix(vec3(.0040,.0064,.0115),vec3(.026,.036,.053),uD);
 vec2 ph=d.xz/(y+.20)*2.2+vec2(uT*.004,uT*.002);
 float hi=smoothstep(.46,.80,fbm3(ph*vec2(.7,1.6)+7.))*smoothstep(.03,.22,y);
 c=mix(c,mix(slate*1.7,mix(rose,warm*.75,pow(az,5.)),exp(-y*2.6)*(.35+.65*az)),hi*.42);
 vec2 p=d.xz/(y+.095)*1.55+vec2(uT*.012,uT*.005);
 float w=fbm3(p*.55+3.1);vec2 pw=p+vec2(w,-w)*.95;
 float n=q>0?fbm5(pw):fbm3(pw);
 float edge=smoothstep(.022,.115,y+(n-.5)*.16);
 float cov=smoothstep(.31,.55,n+.10*uCloud)*edge;
 float n2=fbm3(pw+sh*.42);
 float lit=clamp((n-n2)*3.4+.36,0.,1.);
 float fall=exp(-y*3.4);
 vec3 under=mix(rose*.55,warm,pow(az,4.))*lit*lit*fall*(.30+.95*pow(az,2.));
 vec3 cc=slate*(.55+1.5*lit*lit)*(1.-.45*smoothstep(.45,.75,n))+under;
 cc+=mix(rose,warm,az)*(1.-smoothstep(.0,.55,cov))*.35*fall*pow(az,3.);
 vec3 fd=normalize(vec3(uFl.x,.10,uFl.z));float fa=max(dot(d,fd),0.);
 cc+=vec3(.55,.68,1.)*uFl.w*(pow(fa,26.)*1.1+pow(fa,7.)*.16)*(.25+1.2*n*n);
 c=mix(c,cc,cov*.95);
 float a=atan(dh.x,-dh.y);
 float sf=smoothstep(.50,.78,vn(vec2(a*7.+3.,1.5))*.7+vn(vec2(a*23.,4.5))*.3)*(1.-smoothstep(.0,.16,y))*(1.-smoothstep(.45,.80,az));
 c=mix(c,slate*1.15,sf*.65);
 c+=vec3(.5,.62,1.)*uFl.w*pow(fa,60.)*.5*(1.-smoothstep(0.,.14,y));
 return c;}
`;
const LUTS=`uniform sampler2D uSky;
vec3 skyL(vec3 d,float lod){float y=clamp(d.y,0.,1.);return textureLod(uSky,vec2(atan(d.x,-d.z)*.15915494+.5,sqrt(y)*.98+.008),lod).rgb;}
`;
const fsG=new THREE.BufferGeometry();fsG.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));fsG.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2));
const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsMesh=new THREE.Mesh(fsG);fsMesh.frustumCulled=false;
const FV='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function pass(R,mat,rt){const p=R.getRenderTarget(),a=R.autoClear,s=R.shadowMap.autoUpdate;R.autoClear=false;R.shadowMap.autoUpdate=false;fsMesh.material=mat;R.setRenderTarget(rt);R.render(fsMesh,fsCam);R.setRenderTarget(p);R.autoClear=a;R.shadowMap.autoUpdate=s}
const fsMat=(fs,u,x={})=>new THREE.ShaderMaterial({vertexShader:FV,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...x});

const NW=48,TL=[262,59,13.7];
const waves=(()=>{const r=rng(4021),wd=new V2(-.86,.51),wa=Math.atan2(wd.y,wd.x),band=[[.075,.62],[.42,2.9],[1.6,13]],slope=[.0275,.0255,.0235];
 return TL.map((L,c)=>{const out=[],[k0,k1]=band[c],b=2*Math.PI/L;for(let i=0;i<NW;i++){const k=k0*Math.pow(k1/k0,(i+r())/NW);const sp=(r()+r()+r()-1.5)/1.5*(c===0?.85:1.35);let nx=Math.round(k*Math.cos(wa+sp)/b),nz=Math.round(k*Math.sin(wa+sp)/b);if(!nx&&!nz)nx=-1;const K=Math.hypot(nx,nz)*b,pk=Math.exp(-1.25*Math.pow(.125/K,2));out.push(new V4(nx*b,nz*b,slope[c]*pk/K,r()*6.2832))}return out})})();
export function waveY(x,z,t,amp=U.amp){const ox=x+U.uOff.value.x,oz=z+U.uOff.value.y;let h=0;for(const w of waves[0]){const k=Math.hypot(w.x,w.y);h+=w.z*Math.cos(w.x*ox+w.y*oz-Math.sqrt(G9*k)*t+w.w)}return h*amp}
U.amp=1;

const WAKE=`uniform vec4 uShip;uniform float uSpd;
vec2 shipL(vec2 p){return vec2(p.x*uShip.x-p.y*uShip.y,p.x*uShip.y+p.y*uShip.x);}
float sq(float x){return x*x;}
float wakeH(vec2 l){float s=46.-l.x,z=abs(l.y),q=uSpd/7.;if(s<-3.)return 0.;
 float hw=7.*smoothstep(-1.,26.,s);float arm=.5+hw*.9+max(s,0.)*.215;float sg=(z-arm);
 float a=.85*exp(-max(s,0.)/62.)*smoothstep(-3.,5.,s);
 float h=a*exp(-sg*sg/(2.2+s*.055))*(.75+.25*cos(s*.52));
 h+=.30*exp(-max(s-20.,0.)/120.)*exp(-sg*sg/(26.+s*.6))*cos((s*.36+z*.42))*smoothstep(4.,26.,s);
 h-=.45*exp(-sq((l.x+50.)/9.))*exp(-z*z/36.);h+=.42*exp(-sq((l.x+64.)/9.))*exp(-z*z/70.);
 return h*q;}
`;
const simFS=`precision highp float;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;in vec2 vUv;uniform vec4 uW[${NW}];uniform float uL,uTm,uA;
void main(){vec2 x=vUv*uL,D=vec2(0.),sl=vec2(0.);float h=0.;vec3 J=vec3(0.);
 for(int i=0;i<${NW};i++){vec4 w=uW[i];float k=length(w.xy),ph=dot(w.xy,x)-sqrt(${G9.toFixed(2)}*k)*uTm+w.w,c=cos(ph),s=sin(ph),a=w.z*uA;vec2 d=w.xy/k;h+=a*c;D-=d*a*s;sl-=w.xy*a*s;float q=a*k*c;J+=q*vec3(d.x*d.x,d.y*d.y,d.x*d.y);}
 J*=1.15;o0=vec4(h,D*1.15,(1.-J.x)*(1.-J.y)-J.z*J.z);o1=vec4(sl,J.xy);}`;
const foamFS=`precision highp float;varying vec2 vUv;uniform sampler2D uP,uA0,uA1;uniform float uDt,uPx;
void main(){vec2 a=vec2(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*uPx*1.6;a+=texture2D(uP,vUv+o).rg;}a*=.25;
 a=max(a-.004,0.)*exp(-uDt/vec2(3.6,1.7));vec2 j=vec2(texture2D(uA0,vUv).a,texture2D(uA1,vUv).a);
 gl_FragColor=vec4(max(a,smoothstep(vec2(.80,.76),vec2(.52,.50),j)),0.,1.);}`;

export class Ocean{
 constructor(R,scene){this.R=R;const n=this.n=MOBILE?256:512;
  this.rt=TL.map(()=>{const t=new THREE.WebGLRenderTarget(n,n,{count:2,type:HF,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});t.textures.forEach(x=>{x.generateMipmaps=true;x.minFilter=THREE.LinearMipmapLinearFilter;x.wrapS=x.wrapT=THREE.RepeatWrapping;x.anisotropy=MOBILE?2:8});return t});
  this.sim=TL.map((L,i)=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:simFS,uniforms:{uW:{value:waves[i]},uL:{value:L},uTm:{value:0},uA:{value:1}},depthTest:false,depthWrite:false}));
  this.ft=[0,1].map(()=>new THREE.WebGLRenderTarget(n,n,{depthBuffer:false,type:HF,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping}));
  this.fm=fsMat(foamFS,{uP:{value:null},uA0:{value:this.rt[0].textures[0]},uA1:{value:this.rt[1].textures[0]},uDt:{value:0},uPx:{value:1/n}});
  this.sky=new THREE.WebGLRenderTarget(1024,256,{type:HF,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrapS:THREE.RepeatWrapping});U.uSky.value=this.sky.texture;
  this.sm=fsMat(`varying vec2 vUv;${SKY}
void main(){float y=pow(max((vUv.y-.008)/.98,0.),2.),a=(vUv.x-.5)*6.2831853,r=sqrt(max(1.-y*y,0.));gl_FragColor=vec4(clamp(skyAll(vec3(sin(a)*r,y,-cos(a)*r),0),0.,30.),1.);}`,U);
  const rs=this.rs=MOBILE?.34:.5;this.refl=new THREE.WebGLRenderTarget(512,256,{type:HF,samples:MOBILE?0:2,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});this.vc=new THREE.PerspectiveCamera();
  const NA=MOBILE?200:380,NR=MOBILE?150:290,g=new THREE.BufferGeometry(),P=new Float32Array((NA+1)*(NR+1)*3),I=[];let o=0;
  for(let j=0;j<=NR;j++)for(let i=0;i<=NA;i++){P[o++]=i/NA*2-1;P[o++]=j/NR;P[o++]=0}
  for(let j=0;j<NR;j++)for(let i=0;i<NA;i++){const a=j*(NA+1)+i,b=a+1,c=a+NA+1,d=c+1;I.push(a,b,c,b,d,c)}
  g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(I);
  const u=this.u={...U,uA0:{value:this.rt[0].textures[0]},uA1:{value:this.rt[1].textures[0]},uS0:{value:this.rt[0].textures[1]},uS1:{value:this.rt[1].textures[1]},uS2:{value:this.rt[2].textures[1]},uFm:{value:null},uC:{value:new V4()},uG:{value:new V4()},uShip:{value:new V4(1,0,1,1)},uSpd:{value:7},uR:{value:this.refl.texture},uRM:{value:new THREE.Matrix4()},uPx:{value:.001},uAmp:{value:1},uRk:{value:1}};
  const TLG=`const float L0=${TL[0].toFixed(1)},L1=${TL[1].toFixed(1)},L2=${TL[2].toFixed(1)},NR_=${n.toFixed(1)};`;
  this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,vertexShader:`uniform vec4 uC,uG;uniform vec2 uOff;uniform sampler2D uA0,uA1;varying vec3 vW;varying vec2 vB;varying float vH;${TLG}
${WAKE}
void main(){float r=position.y<=0.?0.:uG.x*exp(position.y*uG.y),a=uC.w+position.x*uG.z;vec2 b=uC.xz+vec2(sin(a),-cos(a))*r;float sp=max(r*uG.y*uG.w,.05);
 vec2 p=b+uOff;vec4 d0=textureLod(uA0,p/L0,max(log2(sp*NR_/L0),0.)),d1=textureLod(uA1,p/L1,max(log2(sp*NR_/L1),0.));
 vec2 l=shipL(b);float hull=1.-.65*smoothstep(1.25,.8,length(l/vec2(47.,8.5)));
 vec3 w=vec3(b.x,0.,b.y)+vec3(d0.y+d1.y,d0.x+d1.x,d0.z+d1.z)*hull;w.y+=wakeH(l);vH=w.y;vB=b;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader:`varying vec3 vW;varying vec2 vB;varying float vH;uniform vec2 uOff;uniform sampler2D uS0,uS1,uS2,uFm,uR;uniform mat4 uRM;uniform float uPx,uFog,uT,uD,uRk;uniform vec3 uSun,uSunC;uniform vec4 uFl;${TLG}
${NOISE}${LUTS}${WAKE}
void main(){vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;vec2 p=vB+uOff,l=shipL(vB);
 float px=dist*uPx/sqrt(max(V.y,.02));vec3 lod=log2(max(px*NR_/vec3(L0,L1,L2),1.)),ls=smoothstep(vec3(1.),vec3(6.5),lod);
 float gust=.55+.9*fbm3(p*.011+uT*.02);
 vec4 a0=texture2D(uS0,p/L0),a1=texture2D(uS1,p/L1),a2=texture2D(uS2,p/L2)*gust;
 vec2 q3=mat2(.79,.61,-.61,.79)*p;vec4 a3=texture2D(uS2,q3/(L2*.27)+uT*vec2(.013,.02))*gust*.55;
 vec2 sl=a0.xy+a1.xy+a2.xy+a3.xy,J=1.-(a0.zw+a1.zw+a2.zw);
 if(dist<420.){float e=.35,h0=wakeH(l),hx=wakeH(l+vec2(e,0.)),hz=wakeH(l+vec2(0.,e));vec2 g=vec2(hx-h0,hz-h0)/e;sl+=vec2(g.x*uShip.x+g.y*uShip.y,-g.x*uShip.y+g.y*uShip.x);}
 vec3 N=normalize(vec3(-sl.x/max(J.x,.4),1.,-sl.y/max(J.y,.4)));
 float lost=dot(ls,vec3(.018,.016,.022))*.9+.006*gust,s2=.0010+lost,sg=sqrt(s2);
 float ct=clamp(dot(N,V),.004,1.);if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V)));
 float F=.02+.98*pow(1.-ct,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
 vec3 Rf=reflect(-V,N);Rf.y=abs(Rf.y)+sg*.42*(1.-Rf.y*.5);Rf=normalize(Rf);
 vec3 rl=skyL(Rf,clamp(1.+sg*11.,0.,5.));
 vec4 rq=uRM*vec4(vW.x,vW.y*.35,vW.z,1.);vec2 ru=rq.xy/rq.w;vec2 pr=vec2(N.x*.9+N.z*.1,(N.z*.35+N.x*.1))*clamp(22./dist,.012,.10)*1.6;
 vec4 r0=vec4(0.);for(int i=0;i<5;i++){float f=(float(i)-2.)*.5;r0+=clamp(textureLod(uR,ru+pr*(1.+.25*f)+vec2(0.,f*sg*.10),1.+sg*7.),0.,14.);}r0*=.2;
 float em=smoothstep(.5,.44,abs(ru.x-.5))*smoothstep(.5,.44,abs(ru.y-.5))*uRk;r0*=em;
 rl=rl*(1.-clamp(r0.a,0.,1.))+r0.rgb;
 vec3 sun=normalize(uSun),amb=skyL(vec3(0.,1.,-.001),6.)*.9+skyL(normalize(vec3(-sun.x,.35,-sun.z)),5.)*.35;
 float up=smoothstep(-.02,.05,uSun.y);
 float ss=pow(max(dot(-V,normalize(vec3(sun.x,.12,sun.z))),0.),3.)*smoothstep(-.6,2.6,vH)*(.35+.65*(1.-ct));
 vec3 body=vec3(.012,.052,.066)*amb*1.15+vec3(.020,.115,.095)*uSunC*ss*(.05+.55*uD)+vec3(.006,.022,.024)*uSunC*max(N.y*sun.y,0.);
 vec3 col=mix(body,rl,F);
 vec3 H=normalize(sun+V);float nh=clamp(dot(N,H),0.,1.),a=s2*1.6+.0006,dn=nh*nh*(a-1.)+1.,D=a/(3.14159*dn*dn),Fh=.02+.98*pow(1.-clamp(dot(V,H),0.,1.),5.);
 col+=(1.-clamp(r0.a*1.3,0.,1.))*uSunC*min(D*Fh*.55*max(dot(N,sun)+.04,0.)/max(ct*.8+.2,.2),26.)*up*(.35+.65*uD)*1.35;
 vec2 fr=texture2D(uFm,p/L0).rg*vec2(1.,0.);fr.g=texture2D(uFm,p/L1).g;
 float ptn=fbm3(p*.75+vec2(uT*.05,0.))*.62+fbm3(p*3.1)*.38,wc=max(fr.r*1.05,fr.g*.62*smoothstep(.35,.75,gust));
 float s=46.-l.x,z=abs(l.y),k=clamp(uSpd/7.,0.,1.3),fo=0.,tb=0.;
 float hw=7.2*smoothstep(-2.,24.,s)*(1.-.25*smoothstep(70.,93.,s)),arm=.4+hw*.95+max(s,0.)*.215;
 fo+=1.35*exp(-sq((z-arm)/(1.1+max(s,0.)*.030)))*exp(-max(s,0.)/58.)*smoothstep(-2.5,2.,s);
 fo+=.95*(1.-smoothstep(0.,2.4+max(s,0.)*.055,z-hw))*step(hw-1.6,z)*smoothstep(-2.,4.,s)*(1.-smoothstep(90.,100.,s))*(.55+.45*exp(-max(s,0.)/30.));
 float s3=-46.-l.x,ww=6.4+max(s3,0.)*.060;tb=smoothstep(-2.,6.,s3)*exp(-max(s3,0.)/210.)*(1.-smoothstep(ww*.55,ww*1.15,z));
 fo+=tb*(.62+.55*exp(-max(s3,0.)/40.))+.5*smoothstep(0.,8.,s3)*exp(-max(s3,0.)/150.)*exp(-sq((z-ww)/(1.2+max(s3,0.)*.012)));
 fo*=k;float fw=smoothstep(1.02-clamp(fo,0.,1.)*.74,1.34-clamp(fo,0.,1.)*.60,ptn+.30),fc=smoothstep(1.06-wc*.72,1.36-wc*.55,ptn+.24);
 float foam=clamp(max(fw*min(fo*1.6,1.),fc*min(wc*1.9,1.)),0.,1.)*(1.-.55*smoothstep(260.,1100.,dist));
 vec3 fcCol=(amb*1.9+uSunC*(max(dot(normalize(N+vec3(0.,.4,0.)),sun),0.)*.9*up+.05*uD))*.72;
 col=mix(col,col*.6+vec3(.03,.12,.13)*amb*2.2,clamp(tb*k*.5,0.,.6)*(1.-smoothstep(200.,500.,dist)));
 col=mix(col,fcCol,foam*.86);
 float e=length(l/vec2(46.5,7.4));col*=mix(.42,1.,smoothstep(.96,1.35,e));
 vec3 hz=skyL(normalize(vec3(-V.x,.012,-V.z)),2.5);
 col=mix(col,hz,1.-exp(-pow(dist*uFog,1.6)));
 gl_FragColor=vec4(col,1.);}`}));
  this.mesh.frustumCulled=false;this.mesh.renderOrder=-10;scene.add(this.mesh);
  this.dome=new THREE.Mesh(new THREE.SphereGeometry(4500,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:U,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 vD;${SKY}
void main(){vec3 d=normalize(vD);d.y=max(d.y,.0008);gl_FragColor=vec4(clamp(skyAll(normalize(d),1),0.,60.),1.);}`}));
  this.dome.frustumCulled=false;this.dome.renderOrder=-1000;scene.add(this.dome);this.fi=0;this.lt=null}
 setShip(psi,spd){this.u.uShip.value.set(Math.cos(psi),Math.sin(psi),0,0);this.u.uSpd.value=spd}
 resize(w,h){this.refl.setSize(Math.max(64,Math.round(w*this.rs)),Math.max(64,Math.round(h*this.rs)));this.h=h}
 update(cam,t){const R=this.R;for(let i=0;i<3;i++){const s=this.sim[i].uniforms;s.uTm.value=t;s.uA.value=U.amp;pass(R,this.sim[i],this.rt[i])}
  const dt=this.lt===null?.1:Math.min(Math.max(t-this.lt,0),.2);this.lt=t;this.fm.uniforms.uDt.value=dt;this.fm.uniforms.uP.value=this.ft[0].texture;pass(R,this.fm,this.ft[1]);this.ft.reverse();this.u.uFm.value=this.ft[0].texture;
  if(this.fi++%(MOBILE?4:2)===0||this.dirty){pass(R,this.sm,this.sky);this.dirty=0}
  const P=cam.position,d=cam.getWorldDirection(new V3()),fv=cam.fov*Math.PI/180,fh=2*Math.atan(Math.tan(fv/2)*cam.aspect),pit=Math.asin(d.y),hy=Math.max(P.y,.6),r0=Math.max(.35,hy*.45);
  const low=-pit+fv/2,half=low>1.0?Math.PI:Math.min(Math.PI,fh/2/Math.max(Math.cos(Math.max(low,0)),.35)+.28);
  this.u.uC.value.set(P.x,P.y,P.z,Math.atan2(d.x,-d.z));const lr=Math.log(4200/r0);this.u.uG.value.set(r0,lr,half,1/(MOBILE?150:290));
  this.u.uPx.value=2*Math.tan(fv/2)/(this.h||800);this.dome.position.copy(P)}
 reflect(scene,cam,hide){const R=this.R,v=this.vc;cam.updateMatrixWorld();const P=cam.position,d=cam.getWorldDirection(new V3()),up=new V3(0,1,0).applyQuaternion(cam.quaternion);
  v.position.set(P.x,-P.y,P.z);v.up.set(up.x,-up.y,up.z);v.lookAt(P.x+d.x,-P.y-d.y,P.z+d.z);v.near=cam.near;v.far=cam.far;v.updateMatrixWorld();v.projectionMatrix.copy(cam.projectionMatrix);
  this.u.uRM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
  const pl=new THREE.Plane(new V3(0,1,0),.05).applyMatrix4(v.matrixWorldInverse),c=new V4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant),m=v.projectionMatrix,q=new V4((Math.sign(c.x)+m.elements[8])/m.elements[0],(Math.sign(c.y)+m.elements[9])/m.elements[5],-1,(1+m.elements[10])/m.elements[14]);
  c.multiplyScalar(2/c.dot(q));m.elements[2]=c.x;m.elements[6]=c.y;m.elements[10]=c.z+1;m.elements[14]=c.w;v.projectionMatrixInverse.copy(m).invert();
  const s=R.shadowMap.autoUpdate,cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha(),pr=R.getRenderTarget(),vis=hide.map(o=>o.visible);
  hide.forEach(o=>o.visible=false);this.mesh.visible=this.dome.visible=false;R.shadowMap.autoUpdate=false;R.setClearColor(0,0);R.setRenderTarget(this.refl);R.clear();R.render(scene,v);R.setRenderTarget(pr);R.setClearColor(cc,ca);R.shadowMap.autoUpdate=s;this.mesh.visible=this.dome.visible=true;hide.forEach((o,i)=>o.visible=vis[i])}
}

export function makeEnv(R,D,sunY,sc){const od=U.uD.value,os=U.uSun.value.y,oc=U.uSunC.value.clone(),s=new THREE.Scene();U.uD.value=D;U.uSun.value.y=sunY;if(sc)U.uSunC.value.copy(sc);
 s.add(new THREE.Mesh(new THREE.SphereGeometry(100,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:U,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 vD;${SKY}
void main(){vec3 d=normalize(vD);vec3 c;if(d.y<0.){c=skyBase(normalize(vec3(d.x,.05,d.z)))*.35*exp(d.y*2.2)+vec3(.004,.010,.013)*(.2+uD);}else c=min(skyAll(d,0),vec3(9.));gl_FragColor=vec4(clamp(c,0.,60.),1.);}`})));
 const pm=new THREE.PMREMGenerator(R),t=pm.fromScene(s,.01,1,200).texture;U.uD.value=od;U.uSun.value.y=os;U.uSunC.value.copy(oc);return t}

const BL=MOBILE?5:6;
export class Post{
 constructor(R,KU={tDepth:{value:null}},KG='const float uMB=0.,uWet=0.;vec3 shot(sampler2D a,vec2 b,vec2 c,float d){return vec3(0.);}float bino(vec2 a,vec2 b){return 1.;}float skyK(vec2 a){return 1.;}'){this.R=R;const o={type:HF,depthBuffer:false};this.main=new THREE.WebGLRenderTarget(8,8,{type:HF,samples:ZQ<1?0:MOBILE?2:4});this.main.depthTexture=new THREE.DepthTexture(8,8,THREE.UnsignedIntType);
  this.b=[];for(let i=0;i<BL;i++)this.b.push(new THREE.WebGLRenderTarget(4,4,o));this.ub=[];for(let i=0;i<BL-1;i++)this.ub.push(new THREE.WebGLRenderTarget(4,4,o));this.dof=new THREE.WebGLRenderTarget(4,4,o);
  this.dn=fsMat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;
vec3 s(vec2 o){return min(max(texture2D(t,vUv+o*px).rgb,0.),vec3(24.));}
void main(){vec3 c=s(vec2(0.))*.125+(s(vec2(-2.,2.))+s(vec2(2.,2.))+s(vec2(-2.,-2.))+s(vec2(2.,-2.)))*.03125+(s(vec2(0.,2.))+s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.)))*.0625+(s(vec2(-1.,1.))+s(vec2(1.,1.))+s(vec2(-1.,-1.))+s(vec2(1.,-1.)))*.125;
 if(th>0.){float b=max(c.r,max(c.g,c.b));c*=max(b-th,0.)/max(b,1e-4);}gl_FragColor=vec4(c,1.);}`,{t:{value:null},px:{value:new V2()},th:{value:0}});
  this.up=fsMat(`varying vec2 vUv;uniform sampler2D t,t2;uniform vec2 px;uniform float k;
void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(float(x),float(y))*px).rgb*w;}gl_FragColor=vec4(c/16.*k+texture2D(t2,vUv).rgb,1.);}`,{t:{value:null},t2:{value:null},px:{value:new V2()},k:{value:.9}});
  this.df=fsMat(`varying vec2 vUv;uniform sampler2D t,d;uniform vec4 uF;uniform vec2 asp;uniform vec2 nf;
float Z(vec2 u){float z=texture2D(d,u).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}
float coc(float z){return clamp(abs(z-uF.x)/z*uF.y,0.,uF.z);}
void main(){float z0=Z(vUv),c0=coc(z0);vec3 a=min(texture2D(t,vUv).rgb,vec3(24.));float w=1.,m=c0;for(int i=1;i<${MOBILE?22:40};i++){float f=float(i),r=sqrt(f/${MOBILE?22:40}.),g=f*2.39996;vec2 u=vUv+vec2(cos(g),sin(g)*1.25)*r*uF.z*asp;float z=Z(u),c=coc(z);float k=smoothstep(r*uF.z-.0016,r*uF.z+.0004,z<z0?c:min(c,c0*1.4));a+=min(texture2D(t,u).rgb,vec3(30.))*k;w+=k;m=max(m,k*c);}gl_FragColor=vec4(a/w,smoothstep(.0006,.0026,m));}`,{t:{value:this.main.texture},d:{value:this.main.depthTexture},uF:{value:new V4(20,.02,.016,0)},asp:{value:new V2(1,1)},nf:{value:new V2(.3,6000)}});
  this.fin=fsMat(`varying vec2 vUv;uniform sampler2D t,b,b3,dm;uniform float uE,uB,uSt,uSat,uCon,uVig,uGr,uCA,uFade,uTm,uWh,uDo,uRay,uNV;uniform vec3 uLi,uGa,uGn,uBar;uniform vec2 uSP,uRes;uniform float uAsp;
${KG}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 aces(vec3 x){x=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 a=x*(x+.0245786)-.000090537,c=x*(.983729*x+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/c),0.,1.);}
vec3 S_(vec2 u){vec3 a=texture2D(t,u).rgb;if(uDo>0.){vec4 q=texture2D(dm,u);a=mix(a,q.rgb,q.a);}return a;}
void main(){vec2 u=vUv,c=u-.5;vec2 cq=c*vec2(1.,.67);float r2=dot(cq,cq);vec2 ca=c*r2*uCA;
 vec3 x;if(uMB>.5||uWet>.03)x=min(shot(t,u,uRes,uTm),vec3(90.));else x=vec3(S_(u-ca).r,S_(u).g,S_(u+ca).b);vec3 bl=texture2D(b,u).rgb;
 vec3 st=vec3(0.);for(int i=${-14/SK};i<=${14/SK};i++){float f=(float(i)+h(u*913.)-.5)*${SK}.;st+=min(texture2D(b3,u+vec2(f*.0135,0.)).rgb,vec3(12.))*exp(-f*f*.020)*${SK}.;}
 if(uRay>0.){vec2 dl=(uSP-u)/${22/SK}.;vec2 q=u;vec3 g=vec3(0.);float w=1.;for(int i=0;i<${22/SK};i++){q+=dl;g+=texture2D(b3,q).rgb*w*${SK}.;w*=${SK>1?".865":".93"};}x+=g*uRay*.05;}
 x+=(bl*uB+st*vec3(.75,.86,1.1)*uSt*.045)*skyK(u);x=min(max(x,0.),vec3(90.));x*=uE;x*=uGn;x=aces(x*1.35);
 x=pow(max(x,0.),vec3(1./2.2));x=x+uLi*(1.-x);x=pow(max(x,0.),uGa);x=(x-.5)*uCon+.5;float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,uSat);
 if(uNV>0.){float g=dot(x,vec3(.28,.58,.14));g=1.-exp(-(.03+pow(max(g,0.),1.12)*1.75)*uNV);vec2 q=floor(u*uRes/max(1.,uRes.y/900.));float s=h(q+fract(uTm*5.31)*311.),k=h(q.yx+fract(uTm*3.17)*173.);g=g*(.92+.16*s)+.022*s+step(.9990,k)*.16*(1.-g);x=mix(vec3(.004,.030,.010),vec3(.30,1.02,.34),g)+vec3(.55,.06,.45)*g*g*g*g*.7;}
 x*=1.-uVig*smoothstep(.10,.62,r2*1.25);
 float n=h(u*vec2(1920.,1080.)+fract(uTm*7.13)*311.)+h(u*vec2(1920.,1080.)*.5+fract(uTm*3.7)*97.)-1.;x+=n*uGr*(1.-.6*l);
 x=mix(x,vec3(1.,.96,.88),uWh);x*=(1.-uFade)*bino(u,uRes);gl_FragColor=vec4(clamp(x,0.,1.),1.);}`,{t:{value:this.main.texture},b:{value:null},b3:{value:null},dm:{value:this.dof.texture},uE:{value:1},uB:{value:.10},uSt:{value:.5},uSat:{value:1},uCon:{value:1.06},uVig:{value:.5},uGr:{value:.010},uCA:{value:.012},uFade:{value:0},uTm:{value:0},uWh:{value:0},uDo:{value:0},uRay:{value:0},uNV:{value:0},uLi:{value:new V3(0,0,0)},uGa:{value:new V3(1,1,1)},uGn:{value:new V3(1,1,1)},uBar:{value:new V3()},uSP:{value:new V2(.5,.5)},uAsp:{value:2.39},uRes:{value:new V2(1,1)},...KU});KU.tDepth.value=this.main.depthTexture}
 size(w,h){this.w=w;this.h=h;this.main.setSize(w,h);let a=w,b=h;this.b.forEach((r,i)=>{a=Math.max(2,a>>1);b=Math.max(2,b>>1);r.setSize(a,b);if(this.ub[i])this.ub[i].setSize(a,b)});this.dof.setSize(w>>1,h>>1);this.fin.uniforms.uAsp.value=w/h;this.fin.uniforms.uRes.value.set(w,h);this.df.uniforms.asp.value.set(h/w,1)}
 render(scene,cam){const R=this.R,f=this.fin.uniforms;R.setRenderTarget(this.main);R.clear();R.render(scene,cam);
  let s=this.main;this.b.forEach((r,i)=>{const u=this.dn.uniforms;u.t.value=s.texture;u.px.value.set(1/s.width,1/s.height);u.th.value=i?0:.85;pass(R,this.dn,r);s=r});
  for(let i=BL-2;i>=0;i--){const u=this.up.uniforms;u.t.value=s.texture;u.t2.value=this.b[i].texture;u.px.value.set(1/s.width,1/s.height);pass(R,this.up,this.ub[i]);s=this.ub[i]}
  f.b.value=this.ub[0].texture;f.b3.value=this.ub[Math.min(3,BL-2)].texture;
  if(f.uDo.value>0){this.df.uniforms.nf.value.set(cam.near,cam.far);pass(R,this.df,this.dof)}
  pass(R,this.fin,null);R.setRenderTarget(null)}
}

export async function loadMaya(R,base='maya/'){const tl=new THREE.TextureLoader(),T=async(n,srgb)=>{const t=await tl.loadAsync(base+n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=MOBILE?4:8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t};
 const [gl,a,n,m,wa,wn,wm,rl]=await Promise.all([new GLTFLoader().loadAsync(base+'maya.glb'),T('maya-a.jpg',1),T('maya-n.jpg'),T('maya-m.jpg'),T('wpn-a.jpg',1),T('wpn-n.jpg'),T('wpn-m.jpg'),T('rail.png',1)]);
 const mk=(a,n,m,k)=>new THREE.MeshStandardMaterial({map:a,normalMap:n,roughnessMap:m,metalnessMap:m,roughness:1,metalness:1,color:new THREE.Color(k*.97,k,k*1.05),side:THREE.DoubleSide,shadowSide:THREE.DoubleSide});
 const rr=m=>{m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\nroughnessFactor=.40+.60*roughnessFactor;")};return m};
 const mats={hull:rr(mk(a,n,m,1.4)),wpn:rr(mk(wa,wn,wm,1.25)),rail:new THREE.MeshStandardMaterial({map:rl,color:0x9aa2a6,transparent:true,alphaTest:.03,depthWrite:false,roughness:.55,metalness:.3,side:THREE.DoubleSide})};
 const root=gl.scene.getObjectByName('Maya')||gl.scene;root.traverse(o=>{if(!o.isMesh)return;const k=o.material.name;o.material=mats[k]||mats.hull;o.castShadow=k!=='rail';o.receiveShadow=true;if(k==='rail')o.renderOrder=2});
 const N=x=>root.getObjectByName(x),gun=N('Gun'),ci=N('Ciws');gun.removeFromParent();ci.removeFromParent();
 const ship=new THREE.Group(),body=new THREE.Group();body.scale.setScalar(S);body.add(root);ship.add(body);
 gun.position.copy(N('at_Cannon_3_01').position);root.add(gun);const gh=new THREE.Group();gun.add(gh);gh.add(gun.getObjectByName('Gun_house'),gun.getObjectByName('Gun_barrel'));const gb=gh.getObjectByName('Gun_barrel');
 const cw=[['at_AntiAir_8_08',1],['at_AntiAir_8_07',-1]].map(([k,rx])=>{const p=N(k).position,c=ci.clone(true),b=c.getObjectByName('Ciws_base'),y=c.getObjectByName('Ciws_yaw'),g=c.getObjectByName('Ciws_gun'),cy=new THREE.Group(),cp=new THREE.Group(),st=new THREE.Group();
  st.position.set(p.x*S,p.y*S,p.z*S);st.scale.setScalar(S);st.add(b);ship.add(st);cy.position.set(p.x*S,0,p.z*S);const yy=new THREE.Group();yy.position.y=p.y*S;yy.scale.setScalar(S);yy.rotation.y=rx>0?0:Math.PI;yy.add(y);cy.add(yy);
  cp.position.set(0,p.y*S+g.position.y*S,0);const gg=new THREE.Group();gg.scale.setScalar(S);gg.rotation.y=rx>0?0:Math.PI;g.position.set(0,0,0);gg.add(g);cp.add(gg);cy.add(cp);ship.add(cy);return{cy,cp,rx,ml:.41*S}});
 ship.position.y=-WL*S;
 return{ship,cw,gh,gb,mats,N,radars:['Radar_03','Radar_04','Radar_05'].map(N),hatches:Array.from({length:16},(_,i)=>N('Hatch_'+String(i+1).padStart(2,'0')))}}

const PV=`attribute vec4 iP,iS,iC;varying vec2 vU,vQ;varying vec4 vC;varying float vO,vE,vF;uniform float uFog;
void main(){vec4 mv=viewMatrix*vec4(iP.xyz,1.);float c=cos(iS.z),s=sin(iS.z);vec2 q=position.xy;vQ=2.*vec2(c*q.x-s*q.y,s*q.x+c*q.y);mv.xy+=vQ*.5*iS.xy;vU=uv;vC=iC;vO=iS.w;vE=iP.w;vF=exp(-pow(max(-mv.z,0.)*uFog*.55,1.6));gl_Position=projectionMatrix*mv;}`;
export function Pool(scene,n,tex,mode,order){const g=new THREE.InstancedBufferGeometry(),pl=new THREE.PlaneGeometry(1,1);g.index=pl.index;g.setAttribute('position',pl.attributes.position);g.setAttribute('uv',pl.attributes.uv);
 const A=['iP','iS','iC'].map(k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a});g.instanceCount=0;
 const m=new THREE.ShaderMaterial({uniforms:{...U,tx:{value:tex},uSV:Pool.sv,uAm:Pool.am},vertexShader:PV,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:mode==='add'?THREE.OneFactor:THREE.SrcAlphaFactor,blendDst:mode==='add'?THREE.OneFactor:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:mode==='add'?THREE.OneFactor:THREE.OneMinusSrcAlphaFactor,
  fragmentShader:mode==='add'?`uniform sampler2D tx;varying vec2 vU,vQ;varying vec4 vC;varying float vO,vE,vF;void main(){float a=texture2D(tx,vU).r;gl_FragColor=vec4(vC.rgb*a*vO*vF,a*vO*.6);}`
  :`uniform sampler2D tx,uSky;uniform vec3 uSV,uAm,uSunC;uniform float uD;varying vec2 vU,vQ;varying vec4 vC;varying float vO,vE,vF;void main(){float a=texture2D(tx,vec2((vU.x+vC.a)/3.,vU.y)).a*vO;if(a<.004)discard;float r=min(dot(vQ,vQ),1.);vec3 N=vec3(vQ,sqrt(1.-r));float l=clamp(dot(N,uSV)*.62+.38,0.,1.);float tk=pow(max(-uSV.z,0.),3.)*(1.-a)*1.2;vec3 c=vC.rgb*(uAm+uSunC*(l*l*.85+tk)*(.06+.94*uD));c=mix(uAm*.9,c,vF);c+=vec3(5.2,1.55,.34)*vE*(1.-r);gl_FragColor=vec4(c,a);}`});
 const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=order;scene.add(mesh);const[P,Sx,C]=A.map(a=>a.array);let k=0;
 return{mesh,begin(){k=0},add(x,y,z,e,sx,sy,r,o,cr,cg,cb,ti){if(k>=n)return;const i=k*4;P[i]=x;P[i+1]=y;P[i+2]=z;P[i+3]=e;Sx[i]=sx;Sx[i+1]=sy;Sx[i+2]=r;Sx[i+3]=o;C[i]=cr;C[i+1]=cg;C[i+2]=cb;C[i+3]=ti||0;k++},end(){g.instanceCount=k;mesh.visible=k>0;for(const a of A){a.clearUpdateRanges();a.addUpdateRange(0,k*4);a.needsUpdate=true}}}}
Pool.sv={value:new V3(0,0,1)};Pool.am={value:new V3(.1,.1,.1)};
