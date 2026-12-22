/**
 * shaders.js — GPU programlarının (GLSL) kaynak kodları.
 *
 * Aydınlatma yaklaşımı: Sokak lambası, neon gibi SABİT ışıklar yükleme sırasında 3B bir
 * "ışık hacmine" pişirilir (bkz. lightvolume.js). Her piksel yalnızca iki 3B doku okuyarak
 * onlarca ışığı neredeyse bedavaya alır. Yalnızca fener ve en fazla 3 nokta ışık dinamiktir.
 */
(function (SS) {
  'use strict';

  /** Tüm sahne shader'larının paylaştığı tanımlar ve ışık fonksiyonları. */
  const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler3D uVolL; uniform sampler3D uVolD; uniform vec3 uVolMin; uniform vec3 uVolInv;
uniform vec3 uAmbient; uniform float uTime; uniform float uPower;
uniform vec3 uFlashPos; uniform vec3 uFlashDir; uniform vec3 uFlashCol; uniform mat4 uFlashMat; uniform float uShadowOn;
uniform vec4 uPL[3]; uniform vec3 uPLC[3];
#define VOL_RANGE 8.0
// Dünya konumundaki pişmiş ışık (rgb) ve gökyüzü görünürlüğü (a).
vec4 volLight(vec3 p){ vec4 v=texture(uVolL,(p-uVolMin)*uVolInv); return vec4(v.rgb*v.rgb*VOL_RANGE, v.a); }
// Fener konisi: parlak çekirdek + hafif halka, uzaklıkla zayıflama. Gölge hariç.
float flashCone(vec3 p, out vec3 toL){
  vec3 d=uFlashPos-p; float l2=dot(d,d); float l=sqrt(l2); toL=d/max(l,1e-3);
  float c=dot(-toL,uFlashDir);
  float core=smoothstep(0.885,0.985,c), spill=smoothstep(0.78,0.94,c)*0.24;
  return (core+spill)*(1.0/(2.5+0.034*l2))*smoothstep(42.0,18.0,l);
}
`;

  /** Parça shader'larında kullanılan yüzey aydınlatması. */
  const LIGHTING = /* glsl */`
#ifdef SHADOWS
uniform sampler2DShadow uShadowMap;
float flashShadow(vec3 p){
  if(uShadowOn<0.5) return 1.0;
  vec4 c=uFlashMat*vec4(p,1.0); if(c.w<=0.0) return 1.0;
  vec3 s=c.xyz/c.w*0.5+0.5; s.z-=0.0006;
  if(s.x<0.0||s.x>1.0||s.y<0.0||s.y>1.0) return 1.0;
  float o=0.9/SHADOW_SIZE;
  return 0.25*(texture(uShadowMap,s+vec3(-o,-o,0))+texture(uShadowMap,s+vec3(o,-o,0))+texture(uShadowMap,s+vec3(-o,o,0))+texture(uShadowMap,s+vec3(o,o,0)));
}
#else
float flashShadow(vec3 p){ return 1.0; }
#endif
// Işık çözümü: P konum, N pürüzlü normal, Ng düz normal, V göze yön, alb renk, gl parlaklık, met metaliklik.
vec3 shade(vec3 P, vec3 N, vec3 Ng, vec3 V, vec3 alb, float gl, float met, float ao, out float sky){
  vec3 lp=P+Ng*0.55;
  vec4 vl=volLight(lp); sky=vl.a;
  vec4 vd=texture(uVolD,(lp-uVolMin)*uVolInv); vec3 D=vd.xyz*2.0-1.0; float dl=length(D); D/=max(dl,1e-3); float dirness=clamp(dl*vd.a,0.0,1.0);
  float shin=exp2(gl*8.0+1.5), norm=(shin+2.0)*0.06;
  vec3 spc=mix(vec3(0.045),alb,met); vec3 dif=alb*(1.0-met*0.85);
  float ndv=max(dot(N,V),0.0); float fr=pow(1.0-ndv,4.0); spc+= (1.0-spc)*fr*gl*0.35;
  float nd=max(dot(N,D),0.0);
  vec3 col=dif*vl.rgb*mix(0.55,nd*1.5+0.08,dirness)*ao;
  col+=spc*vl.rgb*dirness*pow(max(dot(N,normalize(D+V)),0.0),shin)*norm*step(0.0,dot(Ng,D)+0.1);
  col+=spc*(vl.rgb*0.55+uFlashCol*0.006)*met*(0.35+0.65*smoothstep(-0.6,1.0,N.y+N.x*0.3)); // metalin çevreyi yansıtması
  // Gökyüzü ortam ışığı (şimşek de buraya eklenir)
  vec3 amb=uAmbient*(0.35+0.65*(N.y*0.5+0.5))*sky; col+=dif*amb*ao+spc*amb*gl*1.4;
  // Fener
  vec3 L; float f=flashCone(P,L);
  if(f>0.003 && dot(uFlashCol,vec3(1.0))>0.0){
    float n=max(dot(N,L),0.0);
    if(n>0.0){ f*=flashShadow(P+Ng*0.02); vec3 lc=uFlashCol*f; col+=lc*n*(dif+spc*pow(max(dot(N,normalize(L+V)),0.0),shin)*norm); }
    col+=dif*uFlashCol*f*0.05; // sahte sıçrama ışığı
  }
  // Fener ışığının odada sekmesi: açık havada çok az, kapalı mekânda belirgin (sky=0 → kapalı).
  { vec3 d=uFlashPos-P; float l2=dot(d,d); col+=dif*uFlashCol*ao*(0.0025+0.017*(1.0-sky))/(1.0+l2*0.045)*(0.65+0.35*dot(N,d*inversesqrt(l2+1e-4))); }
  // Anlık nokta ışıklar: namlu alevi, yangın/siren, patlama
  for(int i=0;i<3;i++){
    if(uPL[i].w<=0.0) continue;
    vec3 d=uPL[i].xyz-P; float l2=dot(d,d), r=uPL[i].w; if(l2>r*r) continue;
    float a=1.0-l2/(r*r); a=a*a/(1.5+l2*0.35); vec3 l=d*inversesqrt(l2+1e-4);
    col+=uPLC[i]*a*(dif*(max(dot(N,l),0.0)*0.85+0.15)+spc*pow(max(dot(N,normalize(l+V)),0.0),shin)*norm*0.6);
  }
  return col;
}
// Teğet uzayı ekran türevlerinden kurulur; geometriye ek veri koymak gerekmez.
vec3 perturb(vec3 N, vec3 P, vec2 uv, vec2 nxy){
  vec3 q1=dFdx(P), q2=dFdy(P); vec2 s1=dFdx(uv), s2=dFdy(uv);
  vec3 a=cross(q2,N), b=cross(N,q1); vec3 T=a*s1.x+b*s2.x, B=a*s1.y+b*s2.y;
  float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12));
  return normalize(T*im*nxy.x+B*im*nxy.y+N);
}
`;

  /** Şehir, eşyalar, silahlar (VIEWMODEL) ve zombiler (SKINNED) için ortak köşe shader'ı. */
  const UBER_VS = COMMON + /* glsl */`
in vec3 position; in vec3 normal; in vec2 uv; in vec4 color; in vec4 mat;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
#ifdef INSTANCED
in mat4 instanceMatrix;
#endif
#ifdef VIEWMODEL
uniform mat4 uVMProj;
#endif
#ifdef SKINNED
in vec4 skinI; in vec4 skinW; in vec4 iA; in vec4 iB; uniform highp sampler2D uBones;
out vec3 vBind; out vec3 vBindN; out vec3 vK; flat out vec4 vTint; flat out vec4 vFx;
mat4 bone(float b){ int x=int(b+0.5)*3, y=int(iA.x+0.5); vec4 r0=texelFetch(uBones,ivec2(x,y),0), r1=texelFetch(uBones,ivec2(x+1,y),0), r2=texelFetch(uBones,ivec2(x+2,y),0);
  return mat4(r0.x,r1.x,r2.x,0.0, r0.y,r1.y,r2.y,0.0, r0.z,r1.z,r2.z,0.0, r0.w,r1.w,r2.w,1.0); }
#endif
out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vC; flat out vec4 vM;
void main(){
  vec4 p=vec4(position,1.0); vec3 n=normal;
#ifdef SKINNED
  mat4 m=bone(skinI.x)*skinW.x+bone(skinI.y)*skinW.y+bone(skinI.z)*skinW.z;
  vBind=position; vBindN=normal; vK=vec3(mix(step(mat.x,16.0),uv.y-1.0,step(0.5,uv.y)),max(1.0-step(0.5,abs(mat.w-1.0)),uv.x),step(7.5,mat.w)); vTint=vec4(iA.yzw,0.0); vFx=iB; p=m*p; n=mat3(m)*n;
#else
 #ifdef INSTANCED
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
 #endif
  p=modelMatrix*p; n=mat3(modelMatrix)*n;
#endif
  vP=p.xyz; vN=n; vUv=uv; vC=color; vM=mat;
#ifdef VIEWMODEL
  // Silah kendi görüş açısıyla çizilir; derinliği öne sıkıştırılır ki duvarlara girmesin.
  gl_Position=uVMProj*viewMatrix*p; gl_Position.z=gl_Position.z*0.02-gl_Position.w*0.98;
#else
  gl_Position=projectionMatrix*viewMatrix*p;
#endif
}`;

  /**
   * Ortak yüzey shader'ı. mat özniteliği: x = doku katmanı, y = ışıma gücü (x/16), z = parlaklık çarpanı (x/128), w = özel tür:
   * 1 yol (su birikintili), 2 yol çizgisi, 3 elektriğe bağlı ışıma, 4 kırmızı çakar, 5 mavi çakar, 6 titreyen ışıma, 7 metal, 8 zombi gözü.
   */
  const UBER_FS = COMMON + LIGHTING + /* glsl */`
uniform sampler2DArray uAlb, uNrm; uniform vec3 cameraPosition; uniform float uSimple; uniform vec4 uFogC;
uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn; uniform vec3 uSkyRefl;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vC; flat in vec4 vM;
#ifdef SKINNED
in vec3 vBind; in vec3 vBindN; in vec3 vK; flat in vec4 vTint; flat in vec4 vFx;
#endif
out vec4 outC;
#ifdef RIPPLES
// Su birikintisine düşen damlaların halka dalgaları (yüzey eğimi döndürür).
vec2 ripple(vec2 p, float t){
  vec2 c=floor(p), f=fract(p)-0.5; float h=fract(sin(dot(c,vec2(127.1,311.7)))*43758.5453);
  float k=fract(t*0.9+h); vec2 o=(vec2(fract(h*17.3),fract(h*91.7))-0.5)*0.5; vec2 d=f-o; float r=length(d);
  float w=sin((r-k*0.45)*48.0)*smoothstep(0.09,0.0,abs(r-k*0.45))*(1.0-k); return d/max(r,1e-3)*w;
}
#endif
void main(){
  float layer=floor(vM.x+0.5), kind=floor(vM.w+0.5);
  vec3 Ng=normalize(vN); vec3 toCam=cameraPosition-vP; float dist=length(toCam); vec3 V=toCam/dist;
#ifndef VIEWMODEL
  if(dot(Ng,V)<-0.2) Ng=-Ng; // ince düzlemlerin arka yüzü
#endif
  vec4 a; vec4 nt; vec3 N=Ng;
#ifdef SKINNED
  // Kumaş-ten sınırı üçgen kenarlarını izlemesin diye iki doku yumuşak ağırlıkla karıştırılır.
  vec3 w=abs(vBindN); vec2 uv=(w.x>w.z?vBind.zy:vBind.xy)*2.7; float cl=smoothstep(0.38,0.62,vK.x), live=step(vFx.z,-0.5), ed=vBind.z>0.045?length(vec2(abs(vBind.x)-0.030,(vBind.y-1.655)*(1.0+live*0.8))):1.0, eye=1.0-smoothstep(0.0085,0.0115,ed);
  a=mix(texture(uAlb,vec3(uv,17.0)),texture(uAlb,vec3(uv,15.0)),cl); nt=texture(uNrm,vec3(uv,cl>0.5?15.0:17.0));
  if(uSimple<0.5) N=perturb(Ng,vP,uv,(nt.xy*2.0-1.0)*mix(1.3,0.25,live*(1.0-cl)));
  a.rgb=mix(a.rgb,vec3(0.86+0.14*a.g),live*(1.0-cl)*0.92); // yaşayan tende damar ve morluk dokusu yok
  a.rgb*=mix(vec3(1.0),vTint.rgb*1.35,smoothstep(0.38,0.62,vK.y));
  // Aldığı yaralar arttıkça kan lekeleri yayılır (vFx.x)
  float bl=smoothstep(0.0,0.12,vFx.x-1.0+texture(uNrm,vec3(vBind.xy*0.9+vFx.yy,17.0)).a);
#else
  a=texture(uAlb,vec3(vUv,layer)); nt=texture(uNrm,vec3(vUv,layer));
  if(uSimple<0.5) N=perturb(Ng,vP,vUv,(nt.xy*2.0-1.0));
#endif
  #ifdef SKINNED
  // Göz çevresi çukur ve koyu; gözün kendisi donuk. Konumdan hesaplanır, üçgen sıklığından etkilenmez.
  // Yaşayan insanda (live=1) göz çevresi doğal, gözün ortasında koyu iris vardır.
  vec3 base=mix(vC.rgb*mix(mix(0.32,0.66,live),1.0,smoothstep(0.011,0.026-live*0.008,ed)),mix(vec3(0.62,0.58,0.50),mix(vec3(0.17,0.11,0.08),vec3(0.56,0.54,0.51),smoothstep(0.0048,0.0062,ed)),live),eye); vec3 alb=a.rgb*base;
#else
  vec3 alb=a.rgb*vC.rgb;
#endif
   alb*=alb; float gl=a.a*vM.z/128.0, met=0.0, ao=1.0, em=vM.y/16.0; if(em>0.0) ao=1.0;
#ifdef SKINNED
  alb=mix(alb,vec3(0.030,0.0018,0.0014),bl); gl=mix(gl,0.8,bl); ao=vC.a;
#endif
  if(kind>6.5&&kind<7.5) met=0.85;
  float pud=0.0; float sky;
#ifndef VIEWMODEL
 #ifndef SKINNED
  // Dış yüzeyler yağmurla ıslanır: renk koyulaşır, parlaklık artar.
  sky=texture(uVolL,(vP+Ng*0.7-uVolMin)*uVolInv).a; float wet=smoothstep(0.25,0.6,sky);
  alb*=mix(1.0,0.62,wet*(0.4+0.6*max(Ng.y,0.0))); gl=mix(gl,max(gl,0.55)*1.1,wet*(0.45+0.55*max(Ng.y,0.0)));
  if(abs(Ng.y)<0.5) ao=0.55+0.45*smoothstep(0.0,1.1,vP.y);
  if(kind>0.5&&kind<2.5){
    float big=texture(uNrm,vec3(vP.xz*0.037,0.0)).a, sm=texture(uNrm,vec3(vP.xz*0.21,0.0)).a;
    if(kind>1.5) alb=mix(vec3(0.035),alb,smoothstep(0.35,0.55,sm*0.6+nt.z*0.4));
    pud=smoothstep(0.50,0.60,big*0.75+sm*0.32-nt.z*0.10)*wet;
    N=normalize(mix(N,vec3(0.0,1.0,0.0),pud*0.96)); alb*=mix(1.0,0.45,pud); gl=mix(gl,1.0,pud);
  #ifdef RIPPLES
    if(pud>0.05&&dist<16.0&&uSimple<0.5){ vec2 r=ripple(vP.xz*2.6,uTime)+ripple(vP.xz*3.7+7.3,uTime*1.13); N=normalize(N+vec3(r.x,0.0,r.y)*0.16*pud*(1.0-dist/16.0)); }
  #endif
  }
 #endif
#endif
  vec3 col=shade(vP,N,Ng,V,alb,clamp(gl,0.0,1.0),met,ao,sky);
#ifndef VIEWMODEL
 #ifndef SKINNED
  if(kind>0.5&&kind<2.5){ // Islak yolun yansıması: gerçek (düzlemsel) yansıma veya gökyüzü rengi
    float ndv=max(dot(N,V),0.0); float fr=0.03+0.97*pow(1.0-ndv,5.0); float k=mix(0.42*fr+0.012,fr*0.95+0.03,pud)*smoothstep(0.2,0.5,sky);
    vec3 rc=uSkyRefl;
    if(uReflOn>0.5){ vec4 rp=uReflMat*vec4(vP,1.0); vec2 ruv=rp.xy/rp.w+N.xz*vec2(0.10,0.16)*(1.0+4.0/dist); rc=textureLod(uRefl,ruv,mix(3.0,0.4,pud)).rgb; }
    col=mix(col,rc,k);
  }
 #endif
#endif
  if(em>0.0){
    float p=1.0;
    if(kind>2.5&&kind<3.5) p=uPower;
    else if(kind>3.5&&kind<4.5) p=0.45*pow(max(sin(uTime*4.4),0.0),1.5);
    else if(kind>4.5&&kind<5.5) p=0.45*pow(max(-sin(uTime*4.4),0.0),1.5);
    else if(kind>5.5&&kind<6.5) p=uPower*(0.35+0.65*step(0.35,fract(sin(floor(uTime*11.0))*43.7)));
    col+=a.rgb*a.rgb*vC.rgb*vC.rgb*em*p;
  }
#ifdef SKINNED
  col=mix(col,col*mix(0.45,0.85,live)+max(vFx.z,0.0)*vec3(1.0,0.62,0.26)*0.22,eye); // gözler
  // Yanan zombi: ten kömürleşir, çatlaklarda titreyen kor görünür.
  if(vFx.w>0.0){ float e=texture(uNrm,vec3(vBind.xy*1.7+vec2(0.0,-uTime*0.12),17.0)).a; col=col*0.55+vec3(1.0,0.26,0.05)*smoothstep(0.52,0.80,e)*vFx.w*1.5; }
#endif
  if(uFogC.w>0.0) col=mix(uFogC.rgb,col,exp(-dist*uFogC.w));
  outC=vec4(min(col,vec3(24.0)),1.0);
}`;

  /** Fenerin gölge haritasını dolduran, yalnızca derinlik yazan shader'lar. */
  const DEPTH_FS = /* glsl */`precision mediump float; void main(){}`;

  /** Gökyüzü: fırtına bulutları, bulut arkasında ay, ufukta şehir sisi; şimşekte aydınlanır. */
  const SKY_VS = COMMON + /* glsl */`
in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vD;
void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }`;
  const SKY_FS = COMMON + /* glsl */`
uniform sampler2DArray uNrm; uniform vec3 uMoonDir; uniform float uBolt; uniform vec3 uFogSky; in vec3 vD; out vec4 outC;
void main(){
  vec3 d=normalize(vD); float h=max(d.y,0.0); vec2 p=d.xz/(h+0.16);
  float c1=texture(uNrm,vec3(p*0.045+uTime*0.0016,0.0)).a, c2=texture(uNrm,vec3(p*0.13-uTime*0.0022,0.0)).a;
  float c=smoothstep(0.30,0.85,c1*0.68+c2*0.38);
  float m=max(dot(d,uMoonDir),0.0);
  vec3 col=mix(vec3(0.004,0.007,0.012),vec3(0.013,0.018,0.026),c);
  col+=vec3(0.55,0.68,0.85)*(pow(m,60.0)*0.16*(1.0-c*0.55)+smoothstep(0.9993,0.9996,m)*1.6*(1.0-c)*(1.0-c));
  col+=vec3(0.6,0.7,1.0)*uBolt*(0.12+0.9*c*c1)*(0.4+0.6*smoothstep(0.0,0.5,h));
  col=mix(uFogSky,col,smoothstep(0.0,0.30,d.y)); outC=vec4(col,1.0);
}`;

  /** Yağmur: köşe shader'ında hareket eder; çatı altında gizlenir, lamba yakınında parlar. */
  const RAIN_VS = COMMON + /* glsl */`
in vec3 position; in vec4 seed; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform sampler2D uRoof; uniform float uBolt;
out vec4 vCol; out vec2 vQ;
void main(){
  vec3 box=vec3(24.0,14.0,24.0); vec3 vel=vec3(1.6,-17.0-seed.w*5.0,0.7);
  vec3 p=seed.xyz*box+vel*uTime; p=mod(p-cameraPosition+box*0.5,box)-box*0.5+cameraPosition;
  float roof=texture(uRoof,(p.xz-uVolMin.xz)*uVolInv.xz).r*32.0;
  vec3 up=-normalize(vel); vec3 side=normalize(cross(up,cameraPosition-p));
  float d=length(cameraPosition-p); float len=0.55;
  vec3 w=p+side*position.x*(0.0035+d*0.0009)+up*position.y*len;
  vec4 l=volLight(p); vec3 tl; float f=flashCone(p,tl);
  vec3 c=l.rgb*0.55+uAmbient*0.9+uFlashCol*f*0.35+vec3(0.5,0.6,0.8)*uBolt*0.3;
  for(int i=0;i<3;i++){ vec3 q=uPL[i].xyz-p; float r=max(uPL[i].w,0.01); float a=max(1.0-dot(q,q)/(r*r),0.0); c+=uPLC[i]*a*a*0.16; }
  float vis=step(roof,p.y)*smoothstep(0.35,1.3,d)*smoothstep(12.0,8.0,d);
  vCol=vec4(c,0.30*vis); vQ=vec2(position.x,position.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); if(vis<=0.0) gl_Position=vec4(2.0,2.0,2.0,1.0);
}`;
  const RAIN_FS = /* glsl */`precision mediump float; in vec4 vCol; in vec2 vQ; out vec4 outC;
void main(){ float a=vCol.a*(1.0-abs(vQ.x))*smoothstep(0.0,0.3,vQ.y)*smoothstep(1.0,0.7,vQ.y); outC=vec4(vCol.rgb*a,a*0.25); }`;

  /** Yere çarpan damlaların küçük sıçramaları. */
  const SPLASH_VS = COMMON + /* glsl */`
in vec3 position; in vec4 seed; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform sampler2D uRoof; out vec4 vCol; out vec2 vQ;
void main(){
  float t=uTime*2.6+seed.w*31.0; float k=fract(t), n=floor(t);
  vec2 r=fract(sin(vec2(dot(seed.xy,vec2(12.9,78.2))+n*1.7,dot(seed.xy,vec2(39.3,11.1))+n*2.3))*43758.5);
  vec3 p=vec3(cameraPosition.x+(r.x-0.5)*18.0,0.02,cameraPosition.z+(r.y-0.5)*18.0);
  vec4 rf=texture(uRoof,(p.xz-uVolMin.xz)*uVolInv.xz); p.y+=rf.r*32.0;
  vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); float s=0.010+0.026*k;
  vec3 w=p+rt*position.x*s+vec3(0.0,1.0,0.0)*position.y*s*1.3; vec4 l=volLight(p+vec3(0.0,0.6,0.0)); vec3 tl; float f=flashCone(p,tl);
  vCol=vec4(l.rgb*0.6+uAmbient+uFlashCol*f*0.4,(1.0-k)*0.5*step(p.y,cameraPosition.y)); vQ=vec2(position.x,position.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0);
}`;
  const SPLASH_FS = /* glsl */`precision mediump float; in vec4 vCol; in vec2 vQ; out vec4 outC;
void main(){ float r=length(vec2(vQ.x,vQ.y*0.9)); float a=smoothstep(1.0,0.75,r)*smoothstep(0.35,0.8,r)*vCol.a; outC=vec4(vCol.rgb*a,a*0.2); }`;

  /**
   * Parçacıklar (kan, duman, kıvılcım, alev, hale). Tek çizim çağrısı; önceden çarpılmış
   * saydamlık sayesinde hem ışıyan hem örten parçacıklar aynı kümede olabilir.
   * tür: 0 yumuşak duman, 1 kan damlası, 2 kıvılcım, 3 alev, 4 hale, 5 namlu alevi
   */
  const PART_VS = COMMON + /* glsl */`
in vec3 position; in vec4 pA; in vec4 pB; in vec4 pC; uniform mat4 viewMatrix, projectionMatrix; out vec2 vQ; out vec4 vCol; flat out float vT; flat out float vSeed;
void main(){
  float t=floor(pC.x+0.5); vec3 c=pA.xyz; float s=pA.w, cs=cos(pC.y), sn=sin(pC.y);
  vec2 q=vec2(position.x*cs-position.y*sn,position.x*sn+position.y*cs)*s;
  vec4 v=viewMatrix*vec4(c,1.0); v.xy+=q; if(t>3.5) v.z+=0.25; gl_Position=projectionMatrix*v;
  vec3 lit=pB.rgb;
  if(t<1.5){ vec4 l=volLight(c); vec3 tl; float f=flashCone(c,tl); vec3 L=l.rgb+uAmbient*2.0+uFlashCol*f*0.55;
    for(int i=0;i<3;i++){ vec3 d=uPL[i].xyz-c; float r=max(uPL[i].w,0.01); float a=max(1.0-dot(d,d)/(r*r),0.0); L+=uPLC[i]*a*a*0.35; } if(t<0.5) L=L/(1.0+0.75*max(L.r,max(L.g,L.b))); lit*=L; }
  vCol=vec4(lit,pB.a); vQ=position.xy; vT=t; vSeed=pC.z;
}`;
  const PART_FS = COMMON + /* glsl */`
uniform sampler2DArray uNrm; in vec2 vQ; in vec4 vCol; flat in float vT; flat in float vSeed; out vec4 outC;
void main(){
  float r=length(vQ); if(r>1.0) discard; float n=texture(uNrm,vec3(vQ*0.16+vSeed,0.0)).a; float a; vec3 c=vCol.rgb;
  if(vT<0.5){ a=smoothstep(1.0,0.1,r+(n-0.5)*0.9)*smoothstep(1.0,0.45,r)*vCol.a; outC=vec4(c*a,a); }
  else if(vT<1.5){ a=smoothstep(0.62,0.45,r+(n-0.5)*1.5)*vCol.a; outC=vec4(c*a,a); }
  else if(vT<2.5){ a=smoothstep(1.0,0.0,r); outC=vec4(c*a*a*vCol.a,0.0); }
  else if(vT<3.5){ float k=smoothstep(0.95,0.15,r+(n-0.5)*1.3)*smoothstep(1.0,0.6,r); a=k*vCol.a; outC=vec4(mix(vec3(1.0,0.16,0.02),vec3(1.0,0.72,0.28),k*k)*c*a,a*0.25); }
  else if(vT<4.5){ a=pow(max(1.0-r,0.0),2.6); outC=vec4(c*a*vCol.a,0.0); }
  else { float an=atan(vQ.y,vQ.x); float st=0.55+0.45*sin(an*5.0+vSeed*20.0)*sin(an*3.0+vSeed*7.0); a=smoothstep(st,0.0,r); outC=vec4(c*a*vCol.a*(1.0+3.0*smoothstep(0.35,0.0,r)),0.0); }
}`;

  /** Mermi deliği ve kan lekeleri (yüzeye yapışan kareler). */
  const DECAL_VS = COMMON + /* glsl */`
in vec3 position; in vec4 dP; in vec4 dN; in vec4 dC; uniform mat4 viewMatrix, projectionMatrix; out vec2 vQ; out vec3 vP; out vec3 vN; flat out vec4 vI;
void main(){
  vec3 n=dN.xyz, t=normalize(abs(n.y)>0.9?vec3(1,0,0):cross(vec3(0,1,0),n)), b=cross(n,t); float c=cos(dN.w), s=sin(dN.w); vec3 T=t*c+b*s, B=b*c-t*s;
  vP=dP.xyz+n*0.012+(T*position.x+B*position.y)*dP.w; vN=n; vQ=position.xy; vI=dC; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); gl_Position.z-=0.0004*gl_Position.w;
}`;
  const DECAL_FS = COMMON + LIGHTING + /* glsl */`
uniform sampler2DArray uNrm; uniform vec3 cameraPosition; in vec2 vQ; in vec3 vP; in vec3 vN; flat in vec4 vI; out vec4 outC;
void main(){
  float r=length(vQ); if(r>1.0) discard; float n=texture(uNrm,vec3(vQ*0.22+vI.y,0.0)).a, m=texture(uNrm,vec3(vQ*0.7+vI.y*3.0,0.0)).a; float a; vec3 alb; float gl;
  if(vI.x<0.5){ float h=smoothstep(0.34,0.24,r+(m-0.5)*0.12), ring=smoothstep(1.0,0.25,r+(m-0.5)*0.9); a=max(h,ring*0.55); alb=mix(vec3(0.16),vec3(0.004),h); gl=0.15; }
  else { a=smoothstep(0.62,0.5,r*0.75+(n-0.5)*0.95+(m-0.5)*0.35); alb=vec3(0.070,0.0035,0.0025); gl=0.85; }
  a*=vI.z; if(a<0.02) discard; float sky; vec3 c=shade(vP,vN,vN,normalize(cameraPosition-vP),alb,gl,0.0,1.0,sky); outC=vec4(c*a,a);
}`;

  // --- Tam ekran geçişleri ----------------------------------------------------------------
  const FS_VS = /* glsl */`in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }`;

  /**
   * Hacimsel sis: çeyrek çözünürlükte, ışık hacminin içinde ışın yürütür. Lambaların ve
   * fenerin havada görünen huzmeleri, zombilerin sis içindeki gölgeleri buradan gelir.
   */
  const VOLUME_FS = COMMON + /* glsl */`
uniform sampler2D uDepth; uniform mat4 uInvVP; uniform vec3 uCam; uniform float uDensity; uniform float uBolt; uniform vec3 uFogAmb; uniform float uGlow; uniform sampler2DArray uNrm;
#ifdef SHADOWS
uniform sampler2DShadow uShadowMap;
#endif
in vec2 vUv; out vec4 outC;
void main(){
  float z=texture(uDepth,vUv).r; vec4 h=uInvVP*vec4(vUv*2.0-1.0,z*2.0-1.0,1.0); vec3 e=h.xyz/h.w-uCam; float D=length(e); vec3 d=e/D; D=min(D,46.0);
  float j=fract(52.9829189*fract(dot(floor(mod(gl_FragCoord.xy,4.0)),vec2(0.06711056,0.00583715))*17.0)+0.25*mod(gl_FragCoord.x,4.0)+0.0625*mod(gl_FragCoord.y,4.0));
  vec3 acc=vec3(0.0); float prev=0.0;
  for(int i=0;i<STEPS;i++){
    float k=(float(i)+j)/float(STEPS); float t=D*k*k*0.55+D*k*0.45; float dt=t-prev; prev=t; vec3 p=uCam+d*t;
    float n=texture(uNrm,vec3(p.xz*0.03+vec2(uTime*0.012,p.y*0.05),0.0)).a; float dens=uDensity*(0.35+1.5*n)*(0.45+0.9*exp(-max(p.y,0.0)*0.42));
    vec4 l=volLight(p); vec3 L=l.rgb*0.066*(0.35+0.65*uGlow)+uFogAmb*l.a*(1.0+uBolt*14.0);
    vec3 tl; float f=flashCone(p,tl);
    if(f>0.002){
#ifdef SHADOWS
      if(uShadowOn>0.5){ vec4 c=uFlashMat*vec4(p,1.0); vec3 s=c.xyz/c.w*0.5+0.5; if(c.w>0.0) f*=texture(uShadowMap,s-vec3(0.0,0.0,0.001)); }
#endif
      L+=uFlashCol*f*0.075;
    }
    for(int q=0;q<3;q++){ if(uPL[q].w<=0.0) continue; vec3 v=uPL[q].xyz-p; float r=uPL[q].w; float a=max(1.0-dot(v,v)/(r*r),0.0); L+=uPLC[q]*a*a*0.030; }
    acc+=L*dens*dt*exp(-uDensity*0.8*t);
  }
  outC=vec4(acc,1.0);
}`;

  /** Hacimsel sisin 4x4 titreşim desenini tam olarak yok eden kutu bulanıklığı. */
  const BLUR4_FS = /* glsl */`precision highp float; precision highp sampler2D; uniform sampler2D uTex; uniform vec2 uPx; in vec2 vUv; out vec4 outC;
void main(){ vec3 c=vec3(0.0); for(int y=0;y<2;y++) for(int x=0;x<2;x++) c+=texture(uTex,vUv+(vec2(float(x),float(y))*2.0-0.5)*uPx).rgb; outC=vec4(c*0.25,1.0); }`;

  /** Parlama (bloom) için küçültme/büyütme süzgeçleri. */
  const DOWN_FS = /* glsl */`precision highp float; precision highp sampler2D; uniform sampler2D uTex; uniform vec2 uPx; uniform float uThr; in vec2 vUv; out vec4 outC;
void main(){ vec3 c=texture(uTex,vUv).rgb*4.0+texture(uTex,vUv+uPx).rgb+texture(uTex,vUv-uPx).rgb+texture(uTex,vUv+vec2(uPx.x,-uPx.y)).rgb+texture(uTex,vUv+vec2(-uPx.x,uPx.y)).rgb; c*=0.125;
 if(uThr>0.0){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uThr*0.4,uThr*2.0,l); c=min(c,vec3(8.0)); } outC=vec4(c,1.0); }`;
  const UP_FS = /* glsl */`precision highp float; precision highp sampler2D; uniform sampler2D uTex; uniform vec2 uPx; uniform float uGain; in vec2 vUv; out vec4 outC;
void main(){ vec3 c=(texture(uTex,vUv+uPx).rgb+texture(uTex,vUv-uPx).rgb+texture(uTex,vUv+vec2(uPx.x,-uPx.y)).rgb+texture(uTex,vUv+vec2(-uPx.x,uPx.y)).rgb)*2.0
 +texture(uTex,vUv+vec2(uPx.x*2.0,0.0)).rgb+texture(uTex,vUv-vec2(uPx.x*2.0,0.0)).rgb+texture(uTex,vUv+vec2(0.0,uPx.y*2.0)).rgb+texture(uTex,vUv-vec2(0.0,uPx.y*2.0)).rgb; outC=vec4(c/12.0*uGain,1.0); }`;

  /** Son birleştirme: sis, parlama, kenar yumuşatma, film tonu, vinyet, hasar efektleri. */
  const FINAL_FS = /* glsl */`precision highp float; precision highp sampler2D;
uniform sampler2D uScene, uDepth, uVol, uBloom; uniform mat4 uInvVP; uniform vec3 uCam; uniform float uDensity, uTime, uHurt, uLow, uFlashBang, uSharp, uGlow; uniform vec2 uRes; in vec2 vUv; out vec4 outC;
vec3 T(vec2 u){ vec3 c=texture(uScene,u).rgb; return c/(1.0+max(c.r,max(c.g,c.b))); }
float lu(vec3 c){ return dot(c,vec3(0.299,0.587,0.114)); }
void main(){
  vec2 px=1.0/uRes, u=vUv; vec2 q=u-0.5; u+=q*dot(q,q)*uHurt*0.05;
  // FXAA benzeri ucuz kenar yumuşatma
  vec3 m=T(u), a=T(u+vec2(-px.x,-px.y)*0.5), b=T(u+vec2(px.x,-px.y)*0.5), c=T(u+vec2(-px.x,px.y)*0.5), d=T(u+vec2(px.x,px.y)*0.5);
  float la=sqrt(lu(a)),lb=sqrt(lu(b)),lc=sqrt(lu(c)),ld=sqrt(lu(d)),lm=sqrt(lu(m)); float lo=min(lm,min(min(la,lb),min(lc,ld))), hi=max(lm,max(max(la,lb),max(lc,ld)));
  vec3 col=m;
  if(hi-lo>max(0.03,hi*0.12)){ vec2 dir=vec2(-((la+lb)-(lc+ld)),(la+lc)-(lb+ld)); float rd=1.0/(min(abs(dir.x),abs(dir.y))+0.03); dir=clamp(dir*rd,-5.0,5.0)*px;
    vec3 A=0.5*(T(u+dir*(1.0/3.0-0.5))+T(u+dir*(2.0/3.0-0.5))), B=A*0.5+0.25*(T(u-dir*0.5)+T(u+dir*0.5)); float lB=sqrt(lu(B)); col=(lB<lo||lB>hi)?A:B; }
  else col=max(m+(m-(a+b+c+d)*0.25)*uSharp,0.0);
  col=col/max(1.0-max(col.r,max(col.g,col.b)),0.02);
  float z=texture(uDepth,u).r; vec4 h=uInvVP*vec4(u*2.0-1.0,z*2.0-1.0,1.0); float D=z>=1.0?14.0:length(h.xyz/h.w-uCam);
  col=col*exp(-uDensity*0.95*D)+texture(uVol,u).rgb; vec3 bl=texture(uBloom,u).rgb; col+=bl*0.42*uGlow;
  // Göz yormayan parlaklık: koyu tonlara dokunmadan yalnızca en parlak yerleri bastırır.
  float pk=max(col.r,max(col.g,col.b)); col*=1.0/(1.0+max(pk-0.22,0.0)*0.62);
  // Film tonu eğrisi (ACES yaklaşımı) ve soğuk gölge / sıcak ışık renklendirmesi
  col*=1.35; col=(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14); col=pow(clamp(col,0.0,1.0),vec3(1.0/2.2));
  float l=lu(col); col=mix(col,col*mix(vec3(0.86,1.0,1.10),vec3(1.05,1.0,0.93),smoothstep(0.05,0.65,l)),0.75); col=mix(vec3(l),col,0.94-uLow*0.75);
  float v=dot(q*vec2(1.0,0.92),q*vec2(1.0,0.92)); col*=1.0-v*(1.15+uLow*0.9);
  col=mix(col,vec3(0.42,0.0,0.0)*(0.35+l),clamp(uHurt*smoothstep(0.06,0.42,v)*1.5,0.0,0.85)); col+=uFlashBang;
  float g=fract(sin(dot(floor(gl_FragCoord.xy)+fract(uTime)*61.0,vec2(12.9898,78.233)))*43758.5453); col+=(g-0.5)*0.045*(1.0-l*0.6);
  outC=vec4(col,1.0);
}`;

  SS.shaders = { UBER_VS, UBER_FS, DEPTH_FS, SKY_VS, SKY_FS, RAIN_VS, RAIN_FS, SPLASH_VS, SPLASH_FS, PART_VS, PART_FS, DECAL_VS, DECAL_FS, FS_VS, VOLUME_FS, BLUR4_FS, DOWN_FS, UP_FS, FINAL_FS };
})(window.SS);
