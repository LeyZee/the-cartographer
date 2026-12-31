// rendu.js - the live view : the game's camera, models, ground textures and light, tuned by eye on pictures of the game.
// Every object reads the height of the ground on the graphics card, so sculpting only sends the few pixels that moved.
import { borne, lisse, nappe, filDeRoute, solDuJeu } from "./noyau.js";
import { enRuine, regionEn, teintes } from "./regions.js";
import { feuxDe } from "./objets.js";
import { DU_JEU, lumiereEn } from "./ciels.js";
import { cerne, perle, semblant, vie } from "./vie.js";
import { estMarque } from "./marques.js";
import { ligneDeNeige, voile } from "./rules.js";
export const FOV = 1.2,
  SOLEIL = [-0.7203, 0.682, 0.127];
// a light : what the sun and the sky make of a colour (three rows each : red, green, blue seen) ; the mist (colour, strength), where it starts, how long it takes, then the brightness of shallow water ;
// what is added everywhere, and how much blue grey stone keeps ; the colour of deep water, and how lively the ground and the leaves are ; the clear sky
export const LUMIERES = {
  // the whole kingdom and the pictures of the library, on their parchment
  chart: {
    soleil: [
      [1.7507, 0, 0],
      [0, 1.5231, 0],
      [0, 0, 1.1905],
    ],
    ciel: [
      [0.468, 0, 0],
      [0, 0.414, 0],
      [0, 0, 0.378],
    ],
    brume: [0.42, 0.6, 0.7, 1],
    loin: [28, 142, 1],
    leve: [0, 0, 0, 1],
    ton: [0.018, 0.04, 0.05, 0.8],
    fond: [0.682, 0.797, 0.854],
  },
  // white light, thin mist : to judge a colour for what it is
  neutral: {
    soleil: [
      [1.52, 0, 0],
      [0, 1.52, 0],
      [0, 0, 1.52],
    ],
    ciel: [
      [0.44, 0, 0],
      [0, 0.44, 0],
      [0, 0, 0.47],
    ],
    brume: [0.5, 0.6, 0.68, 1],
    loin: [28, 142, 1],
    leve: [0, 0, 0, 1],
    ton: [0.018, 0.04, 0.05, 0.8],
    fond: [0.725, 0.798, 0.845],
  },
  // measured on five photos of the game, 22.12.2026 : three to fit, two to check. A cold sun, a blue sky, mist from 15 u ; grey stone takes less of the blue
  game: DU_JEU,
};
const COMMUN = `
const vec3 SOLEIL=vec3(-.7203,.682,.127);
layout(std140) uniform Lumiere{vec4 uJ0,uJ1,uJ2,uC0,uC1,uC2,uBru,uLoin,uLeve,uTon,uFin,uEclat;};
vec3 soleil(vec3 a){return vec3(dot(a,uJ0.rgb),dot(a,uJ1.rgb),dot(a,uJ2.rgb));}
vec3 ciel(vec3 a){return vec3(dot(a,uC0.rgb),dot(a,uC1.rgb),dot(a,uC2.rgb));}
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 ecran(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
uniform highp sampler2DShadow uOmbre; uniform mat4 uSol; uniform vec3 uOeil; uniform float uBrume;
float ombre(vec3 p,float ndl){vec4 q=uSol*vec4(p,1.);vec3 s=q.xyz*.5+.5;s.z-=.0009+.0016*(1.-ndl);if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;float t=0.;vec2 e=vec2(1./4096.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)t+=texture(uOmbre,vec3(s.xy+vec2(i,j)*e*1.1,s.z));return t/9.;}
// seen on pictures of the game : the game's ground is lighter and less saturated than its textures
vec3 jour(vec3 a,float g){return max(mix(vec3(dot(a,vec3(.2126,.7152,.0722))),a,uTon.a),0.)*g;}
vec3 eclaire(vec3 a,vec3 n,vec3 p){a=mix(a,vec3(.70,.73,.78),uFin.y*smoothstep(.45,.9,n.y)*.9);a.b*=mix(uLeve.a,1.,smoothstep(1.7,2.2,a.g/max(a.b,1e-4)));float l=max(dot(n,SOLEIL),0.);return max(soleil(a)*l*(l>0.?ombre(p,l):0.)+ciel(a)+uLeve.rgb,0.);}
vec3 voile(vec3 c,vec3 p){float t=clamp((distance(p,uOeil)-uLoin.x)/uLoin.y,0.,1.);c=mix(c,uBru.rgb,t*t*(3.-2.*t)*uBrume*uBru.a);c=mix(c,uBru.rgb,uFin.z*(1.-smoothstep(uFin.w-1.5,uFin.w,p.y))*uBrume);c=max((c*uEclat.rgb-.18)*uFin.x+.18,0.);return mix(c,uBru.rgb,smoothstep(62.,118.,distance(p,uOeil))*uLoin.w*uBrume);}
`;
const TETE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;precision highp usampler2D;precision highp sampler2DShadow;
uniform vec2 uL;
`;
const HAUT = `uniform sampler2D uH,uH0; float hauteur(vec2 p){return textureLod(uH,vec2(p.x/uL.x,1.-p.y/uL.y),0.).r;} float hauteur0(vec2 p){return textureLod(uH0,vec2(p.x/uL.x,1.-p.y/uL.y),0.).r;}
`;
const EAU = `float eg(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float eb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(eg(i),eg(i+vec2(1,0)),f.x),mix(eg(i+vec2(0,1)),eg(i+vec2(1,1)),f.x),f.y);}
vec3 eau(vec3 p,vec3 n,float pr){vec2 q=p.xz;float t=uTemps*.35,px=max(length(dFdx(q)),length(dFdy(q))),net=1.-smoothstep(.05,.3,px);vec2 a1=q*2.3+vec2(t*.5,t*.32),a2=q*5.7-vec2(t*.4,-t*.7);float b0=eb(a1)+.5*eb(a2);vec2 g=vec2(eb(a1+vec2(.25,0.))+.5*eb(a2+vec2(.25,0.))-b0,eb(a1+vec2(0.,.25))+.5*eb(a2+vec2(0.,.25))-b0);n=normalize(n+vec3(g.x,0.,g.y)*.34*net);vec3 v=normalize(uOeil-p);float f=.04+.96*pow(1.-max(dot(n,v),0.),5.);vec3 h=normalize(v+SOLEIL);float s=ombre(p,1.);float fo=smoothstep(.0,.42,pr);vec3 c=mix(vec3(.105,.100,.060)*uLoin.z,uTon.rgb,fo)*(.85+.3*eb(q*.45+t*.05));c=max(soleil(c)*n.y*.682*s+ciel(c)+uLeve.rgb,0.);c=mix(c,vec3(.36,.47,.52),f*.75);if(uLoin.w>0.){vec2 w=q+.55*vec2(eb(q*.8+t*.10),eb(q.yx*.8-t*.08));float vo=smoothstep(.30,.85,eb(w*vec2(2.1,1.5)+t*.16)*.34+eb(w.yx*vec2(6.2,3.1)-t*.22)*.36+eb(w*vec2(9.,17.)+t*.3)*.30);c*=mix(1.,.84+.20*vo,1.-smoothstep(.10,.40,px));c+=vec3(.012,.016,.019)*vo*fo;}float ec=(1.-smoothstep(.015,.075,pr))*smoothstep(.42,.75,eb(q*7.+t)*.6+eb(q*15.-t*1.3)*.4)*net*(1.-smoothstep(.12,.34,fwidth(pr)/max(px,1e-4)));c+=vec3(.30,.29,.25)*ec*s;return c+vec3(1.,.87,.68)*pow(max(dot(n,h),0.),260.)*1.6*s*(1.-smoothstep(18.,46.,distance(uOeil,p)));}`;
const PAPIER = `uniform vec4 uTravail;vec3 papier(vec3 c,vec3 p){if(uTravail.z<=0.)return c;vec2 q=max(uTravail.xy-p.xz,p.xz-uTravail.zw);float d=max(q.x,q.y)+34.*(eb(p.xz*.035)-.5)+12.*(eb(p.xz*.13)-.5);return mix(c,vec3(.72,.605,.385)*(.90+.16*eb(p.xz*.09)),smoothstep(-26.,14.,d)*.80*smoothstep(90.,240.,distance(uOeil,p)));}      /* what nobody has shaped yet lies under the paper, until one comes close */
`;
const SOL_VS =
  TETE +
  HAUT +
  `uniform mat4 uVP;uniform ivec2 uN;out vec3 vP;
void main(){int i=gl_VertexID%uN.x,j=gl_VertexID/uN.x;vec2 p=vec2(i,j)/vec2(uN-1)*uL;vP=vec3(p.x,hauteur(p),p.y);gl_Position=uVP*vec4(vP,1.);}`;
const SOL_FS =
  TETE +
  HAUT +
  COMMUN +
  `in vec3 vP;out vec4 o;uniform usampler2D uP;uniform sampler2D uPT;uniform float uReg;uniform uvec2 uRegS;uniform sampler2D uMega,uRuban,uTeinte,uBlanc,uVoile;uniform float uNg,uVq;uniform float uRub;uniform usampler2D uT,uR;uniform float uJeu,uTemps;uniform vec4 uPinceau,uPinceau2,uRase;uniform vec3 uPinceauC;uniform uvec4 uClos,uClos2,uBois;uniform uint uGue,uFleuve;uniform float uRelief,uPente,uPas,uRoy;uniform uint uEther;
/* the region under a place : the nearest hex among the columns around, the grid square on the whole kingdom */
ivec2 hexa(vec2 p){ivec2 z=textureSize(uP,0);vec2 u=uL/vec2(z);int q=int(floor(p.x/u.x));float h=(uL.y-p.y)/u.y;if(uRoy>0.){return clamp(ivec2(q,int(floor(h))),ivec2(0),z-1);}float m=1e9;ivec2 b=ivec2(0);for(int i=-1;i<=1;i++){int a=q+i;float d=(a&1)==1?0.:.5;int l=int(round(h-d));vec2 e=vec2(p.x-(float(a)+.5)*u.x,(h-d-float(l))*u.y);float w=dot(e,e);if(w<m){m=w;b=ivec2(a,l);}}return clamp(b,ivec2(0),z-1);}uint pays(vec2 p){return texelFetch(uP,hexa(p),0).r;}
float gr(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gr(i),gr(i+vec2(1,0)),f.x),mix(gr(i+vec2(0,1)),gr(i+vec2(1,1)),f.x),f.y);}
${EAU}${PAPIER}
vec3 couvert(vec2 uv){vec2 z=vec2(textureSize(uT,0)),q=uv*z-.5;ivec2 b=ivec2(floor(q));vec2 f=fract(q);vec3 o=vec3(0.);f=f*f*(3.-2.*f);for(int j=0;j<2;j++)for(int i=0;i<2;i++){uint c=texelFetch(uT,clamp(b+ivec2(i,j),ivec2(0),ivec2(z)-1),0).r;float w=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y);o+=w*vec3(c==uClos2.y||c==uClos2.z,c==uBois.x||c==uBois.y||c==uBois.z||c==uBois.w,c==uEther);}return o;}
/* how far the middle of the road is, whatever the width it is stored with : the game draws every road as one narrow track */
float piste(vec2 uv){vec2 z=vec2(textureSize(uR,0)),q=uv*z-.5,c=vec2(0.);ivec2 b=ivec2(round(q));float s=0.,w=0.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ivec2 k=b+ivec2(i,j);vec2 d=vec2(k)-q;float g=exp(-dot(d,d)*.42);w+=g;if(texelFetch(uR,clamp(k,ivec2(0),ivec2(z)-1),0).r>(uRoy>0.?0u:1u)){s+=g;c+=g*d;}}return s<=0.?0.:clamp(1.-length(c)/s*.62,0.,1.)*smoothstep(uRoy>0.?.10:.04,uRoy>0.?.34:.14,s/w);}
float cime(vec2 p){vec2 i=floor(p);float m=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=i+vec2(x,y),c=k+.5+.38*(vec2(gr(k),gr(k+7.7))-.5)*2.;vec2 d=p-c;m=min(m,dot(d,d)*(1.1+.7*gr(k+3.1)));}return 1.-m;}
void main(){vec2 e=vec2(uPas,0.);vec3 n=normalize(vec3(hauteur(vP.xz-e.xy)-hauteur(vP.xz+e.xy),2.*uPas,hauteur(vP.xz-e.yx)-hauteur(vP.xz+e.yx)));
 vec2 uv=vec2(vP.x/uL.x,1.-vP.z/uL.y);vec3 a=lin(texture(uMega,uv).rgb);float mer=0.,eth=0.;
 if(uRoy==0.){float gx=max(length(dFdx(vP.xz)),length(dFdy(vP.xz))),pr=1.-smoothstep(.012,.045,gx);if(pr>0.){vec2 gu=mat2(.80,.60,-.60,.80)*vP.xz,gw=mat2(.39,-.92,.92,.39)*vP.xz;gu+=.05*vec2(br(vP.zx*7.),br(vP.xz*7.+9.));float q=br(gu*21.)*.42+br(gw*34.)*.33+br(gu.yx*57.+gw)*.25;a*=1.+(q-.5)*.95*pr;}
  /* a wall has no room for the picture of the ground seen from above, it would be drawn out into stripes : its mean colour is kept, and the grain of the rock is laid on the face itself */
  float mur=smoothstep(.30,.50,1.-n.y);if(mur>0.){vec2 fa=abs(n.x)>abs(n.z)?vP.zy:vP.xy;float st=br(vec2(vP.y*4.2+br(vP.xz*.9)*2.2,(vP.x+vP.z)*.55)),fi=br(fa*vec2(5.5,2.1)),gr2=br(fa*17.),px=max(length(dFdx(vP)),length(dFdy(vP))),net=1.-smoothstep(.03,.12,px);a=mix(a,lin(textureLod(uMega,uv,3.6).rgb)*(.62+.42*st+.30*fi)*mix(1.,.80+.40*gr2,net),mur);vec2 g=vec2(br(fa*vec2(5.5,2.1)+vec2(.22,0.))-fi,br(fa*vec2(5.5,2.1)+vec2(0.,.22))-fi);vec3 t1=abs(n.x)>abs(n.z)?vec3(0.,0.,1.):vec3(1.,0.,0.);n=normalize(n-(t1*g.x+vec3(0.,1.,0.)*g.y)*1.1*mur);}
  float s=piste(uv);
  /* where the compiled road is known and still there, it is the one shown ; a road painted since is drawn by the tool */
  if(uRub>0.&&textureLod(uRuban,uv,4.).r>.035){float r=texture(uRuban,uv).r*smoothstep(.0,.05,s);if(r>.02){float g=br(vP.xz*3.1),m=smoothstep(.38,.80,r+.14*(br(vP.xz*11.)-.5)),c=smoothstep(.42,.66,textureLod(uRuban,uv,2.).r);vec3 k=vec3(.196,.155,.094)*(.74+.34*br(vP.xz*vec2(9.,13.))+.18*g);a=mix(a*(1.-.30*smoothstep(.04,.4,r)),k,m*.80);a*=1.-.34*c*smoothstep(.12,.5,br(vP.xz*4.));}}
  else if(s>0.){float g=br(vP.xz*3.1),m=smoothstep(.63,.84,s+.20*(g-.5)+.12*(br(vP.xz*9.)-.5));vec3 k=vec3(.178,.146,.098)*(.76+.30*br(vP.xz*vec2(9.,13.))+.16*g);a=mix(a*(1.-.16*smoothstep(.12,.5,s)),k,m*.82);a*=1.-.22*smoothstep(.80,.97,s)*smoothstep(.25,.7,br(vP.xz*6.));}}
 if(uRoy>0.){vec3 q=couvert(uv);eth=q.z;float px=max(length(dFdx(vP.xz)),length(dFdy(vP.xz))),loin=smoothstep(.12,.45,px);mer=smoothstep(.35,.65,q.x);
  a*=mix(1.,.90+.20*br(vP.xz*1.9)*.6+.08*br(vP.xz*6.3),1.-loin);
  float ro=smoothstep(.72,.93,1.-n.y+.45);if(ro>0.){float st=br(vec2(vP.y*3.1+br(vP.xz*.7)*2.4,vP.x*.35+vP.z*.3)),gg=br(vP.xz*2.6),pg=br(vP.xz*8.);a*=mix(1.,(.62+.5*st)*(.78+.34*gg)*mix(.86+.28*pg,1.,loin),ro);vec2 g=vec2(br(vP.xz*2.6+vec2(.2,0.))-gg,br(vP.xz*2.6+vec2(0.,.2))-gg);n=normalize(n-vec3(g.x,0.,g.y)*1.7*ro*(1.-loin*.8));}
  float bo=smoothstep(.38,.62,q.y+.24*(br(vP.xz*1.4)-.5));if(bo>0.){vec2 p=vP.xz*2.1,h=vec2(.16,0.);float c0=cime(p);vec2 g=vec2(cime(p-h.xy)-cime(p+h.xy),cime(p-h.yx)-cime(p+h.yx));vec3 nb=normalize(n+vec3(g.x,0.,g.y)*1.35*(1.-loin));float v=br(vP.xz*.22)*.6+br(vP.xz*.9)*.4;vec3 f=mix(vec3(.034,.058,.018),vec3(.085,.105,.030),v);{vec3 m0=lin(texture(uMega,uv).rgb);f=mix(f,m0,.38);f=mix(f,m0*vec3(.62,.50,.66)*(.75+.5*v),smoothstep(1.,1.25,min(m0.r,m0.b)/max(m0.g,.001)));}      /* the mirror wood keeps the colour of its ground */f*=mix(mix(.34,1.25,c0),.92,loin);a=mix(a,f,bo);n=normalize(mix(n,nb,bo));}
  float s=piste(uv);if(s>0.&&mer<.5){float lo=mix(.74,.42,loin);a=mix(a,vec3(.335,.205,.098),smoothstep(lo,lo+.2,s)*.9);}}      // seen from afar, a road is a thin warm thread
 a*=texture(uTeinte,uv).rgb+.498;      /* the tint : the compiler keeps half of it over the grey, and the ground is taken at twice the result (a supposition, not seen in game yet) */
 /* the snow : what the height lays by itself, more or less what the hand painted. It leaves the steep faces, and its edge is ragged */
 {float t=(texture(uBlanc,uv).r*255.-128.)/127.,q=clamp((uNg<90.?clamp((vP.y-uNg+.8)/2.2,0.,1.):0.)+(abs(t)<.006?0.:t),0.,1.);if(q>0.){float g=br(vP.xz*2.3)*.6+br(vP.xz*9.)*.4,k=smoothstep(.10,.62,q*1.12-.34*(g-.3)-.55*smoothstep(.22,.62,1.-n.y));a=mix(a,vec3(.36,.39,.435)*(.86+.24*g),k*.95);}}
 if(uJeu>0.){ivec2 t=ivec2(uv*vec2(textureSize(uT,0)));uint c=texelFetch(uT,t,0).r,r=texelFetch(uR,t,0).r;vec3 k=a;float m=0.;
  if(r>0u){k=vec3(1.,.62,.04);m=.9;}else if(c==uClos.x||c==uClos.y){k=vec3(.45,.02,.01);m=.62;}else if(c==uClos.z||c==uClos.w){k=vec3(.62,.17,.01);m=.62;}else if(c==uClos2.x||c==uClos2.y||c==uClos2.z){k=vec3(.03,.10,.35);m=.6;}else if(c==uGue){k=vec3(.10,.55,.42);m=.6;}else if(c==uClos2.w){k=vec3(.55,.42,.08);m=.4;}
  a=mix(a,k,m*uJeu);}
 vec3 c=eclaire(jour(a,uRoy>0.?1.2:1.42),n,vP);if(mer>0.)c=mix(c,mix(eau(vP,vec3(0.,1.,0.),1.),lin(texture(uMega,uv).rgb)*.42,.42),mer);
 if(eth>0.){float k=br(vP.xz*.05+uTemps*.012)*.55+br(vP.xz*.16-uTemps*.02)*.3+br(vP.xz*.5)*.15;c=mix(c,mix(vec3(.60,.50,.33),vec3(.757,.638,.400),smoothstep(.15,.70,k)),smoothstep(.1,.9,eth));}      // beyond the veil, only mist
 c=papier(c,vP);
 if(uPente>0.){float s=uL.x/float(textureSize(uT,0).x)*2.;vec2 g=vec2(0.);for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 p=vP.xz+vec2(i,j)*s;float w=exp(-.5*float(i*i+j*j))/6.1689;g+=w*vec2(hauteur(p+vec2(s,0.))-hauteur(p-vec2(s,0.)),hauteur(p+vec2(0.,s))-hauteur(p-vec2(0.,s)));}float d=degrees(atan(length(g)/(2.*s))),f=max(fwidth(d),.6);vec3 k=mix(mix(vec3(.96,.80,.22),vec3(.93,.47,.10),smoothstep(27.-f,27.+f,d)),vec3(.74,.10,.07),smoothstep(40.-f,40.+f,d));c=mix(c,k,.62*smoothstep(17.-f,17.+f,d)*uPente);}
 if(uReg>0.){uint r=pays(vP.xz);float px=max(length(dFdx(vP.xz)),length(dFdy(vP.xz)));vec3 k=texelFetch(uPT,ivec2(int(r&255u),int(r>>8)),0).rgb;float w=max(px*mix(1.6,.7,smoothstep(.5,1.6,px)),.07),b=0.,pr=0.;vec2 D[8]=vec2[8](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1),vec2(.7,.7),vec2(-.7,.7),vec2(.7,-.7),vec2(-.7,-.7));vec4 t0=texelFetch(uPT,ivec2(int(r&255u),int(r>>8)),0);for(int i=0;i<8;i++){uint s=pays(vP.xz+D[i]*w);if(s!=r&&s>0u&&r>0u)b=1.;uint s2=pays(vP.xz+D[i]*w*1.9);if(s2!=r&&s2>0u&&r>0u&&abs(texelFetch(uPT,ivec2(int(s2&255u),int(s2>>8)),0).a-t0.a)>.001)pr=1.;}
  bool trait=uReg<.5,tenu=r==uRegS.x&&r>0u;if(r>0u&&!trait)c=mix(c,k*(.55+.75*dot(c,vec3(.33))/.4),.40*uReg);if(tenu&&!trait)c=mix(c,vec3(1.,.93,.72),.22);if(b>0.)c=trait&&tenu?mix(c,vec3(1.,.78,.30),.85):mix(c,vec3(.20,.10,.05),trait?.3:.62*uReg);if(pr>0.&&!trait)c=mix(c,vec3(.36,.05,.04),.9*uReg);}
 if(uVq>0.){vec4 k;float b=0.;if(uVq>1.5){ivec2 h=hexa(vP.xz);k=texelFetch(uVoile,h,0);float px=max(length(dFdx(vP.xz)),length(dFdy(vP.xz))),w=max(px*.9,.05);for(int i=0;i<6;i++){float t=float(i)*1.0472+.5236;ivec2 q=hexa(vP.xz+w*vec2(cos(t),sin(t)));if(q!=h){vec4 e=texelFetch(uVoile,q,0);if(distance(e.rgb,k.rgb)>.01)b=max(b,.8);else if(k.a>.6||e.a>.6)b=max(b,.22);}}}else k=texture(uVoile,uv);c=mix(c,k.rgb*(.55+.75*dot(c,vec3(.33))/.4),k.a*.78);if(b>0.&&k.a+b>.3)c=mix(c,vec3(.12,.07,.03),b*.7);}
 if(uRelief>0.){float h=vP.y*2.;float f=abs(fract(h-.5)-.5)/fwidth(h);c=mix(c,vec3(.10,.05,.02),(1.-min(f,1.))*.55*uRelief);}
 if(uRase.z>0.&&distance(vP.xz,uRase.xy)<uRase.z){int k=int(uRase.w+.5);vec2 g=uv*vec2(textureSize(uT,0))-.5;ivec2 b=ivec2(floor(g));vec2 f=fract(g);float s=0.;for(int j=0;j<2;j++)for(int i=0;i<2;i++){ivec2 t=clamp(b+ivec2(i,j),ivec2(0),textureSize(uT,0)-1);uint q=texelFetch(uT,t,0).r;bool rt=(k&2)!=0&&texelFetch(uR,t,0).r>0u,ea=(k&4)!=0&&(q==uClos2.x||q==uClos2.y||q==uClos2.z||q==uGue||q==uFleuve),bo=(k&1)!=0&&uRoy>0.&&(q==uBois.x||q==uBois.y||q==uBois.z||q==uBois.w);if(rt||ea||bo)s+=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y);}c=mix(c,vec3(.80,.045,.025)*(.4+1.2*dot(c,vec3(.33))),smoothstep(.25,.75,s)*.72);}
 if(uPinceau.z>0.){float R=uPinceau.z,d=distance(vP.xz,uPinceau.xy),w=max(fwidth(d)*1.4,.012),pl=min(uPinceau2.x,.97)*R,F=1.-smoothstep(pl,R,d);
  if(uPinceau2.z>0.){float h=vP.y*2.,f=abs(fract(h-.5)-.5)/fwidth(h);c=mix(c,vec3(1.,.93,.72),(1.-min(f,1.))*.30*(1.-smoothstep(R*.9,R*1.7,d)));}
  if(uPinceau2.w>0.){float e=vP.y-uPinceau2.y,l=1.-smoothstep(0.,1.6,abs(e)/max(fwidth(vP.y),.004));c=mix(c,e>0.?vec3(.78,.24,.12):vec3(.16,.42,.78),smoothstep(.03,.6,abs(e))*.42*F);c=mix(c,vec3(1.,.97,.86),l*.6*step(d,R)*smoothstep(.02,.10,fwidth(vP.y)/max(fwidth(d),1e-4)));}
  c+=uPinceauC*F*(.045+.075*uPinceau.w);float b=1.-smoothstep(0.,w,abs(d-R)-w*.55),o2=1.-smoothstep(0.,w*1.3,abs(d-R)-w*1.7),q=pl>R*.12?1.-smoothstep(0.,w,abs(d-pl)-w*.1):0.;c=mix(c,vec3(.10,.05,.02),o2*.4);c=mix(c,uPinceauC,max(b*.96,q*.4));}
 o=vec4(ecran(voile(c,vP)),1.);}`;
const MOD_VS =
  TETE +
  HAUT +
  `uniform int uM0;layout(location=0)in vec3 aP;layout(location=1)in vec2 aU;layout(location=2)in vec4 aN;layout(location=3)in vec3 i0;layout(location=4)in vec3 i1;layout(location=5)in vec3 i2;layout(location=6)in vec3 iP;layout(location=7)in float iF;layout(location=8)in uint aM;layout(location=9)in vec4 aT;out vec4 vT;
uniform mat4 uVP;uniform float uTemps;uniform vec4 uRase;out vec3 vP,vN;out vec2 vU;flat out int vM,vF;flat out float vS;
void main(){vec3 w=aP.x*i0+aP.y*i1+aP.z*i2+iP;int f=int(iF+.5);int m=f&7;vF=m;
 if(m==2){vec3 pi=vec3(iP.x,0.,iP.z);w.y-=iP.y;float k=1.,a=uTemps-iP.y;if(iP.y>0.&&a>-.5&&a<.55){float q=clamp(a/.55,0.,1.)-1.;k=1.+2.4*q*q*q+1.4*q*q;}w=pi+(w-pi)*k;}      // a young tree springs out of the ground : iP.y is the moment it was planted
 if(m==0)w.y+=hauteur(iP.xz)-hauteur0(iP.xz);else if(m==1)w.y+=hauteur(w.xz);else if(m==2)w.y+=hauteur(iP.xz);
 vP=w;vN=aN.x*i0/dot(i0,i0)+aN.y*i1/dot(i1,i1)+aN.z*i2/dot(i2,i2);if(m==1){vec2 e=vec2(.25,0.);vN=normalize(vN);vN+=vN.y*vec3(hauteur(w.xz-e.xy)-hauteur(w.xz+e.xy),0.,hauteur(w.xz-e.yx)-hauteur(w.xz+e.yx))*2.*.8;}
 vU=aU;vT=aT;vM=int(aM)+uM0;vS=float(f>>3);if(m==2&&uRase.z>0.&&(int(uRase.w+.5)&1)!=0&&distance(iP.xz,uRase.xy)<uRase.z)vS=2.;gl_Position=uVP*vec4(w,1.);}`;
const MAT = `const float uRocS=1.;uniform sampler2D uMat;uniform sampler2DArray uTex;in vec3 vP,vN;in vec4 vT;in vec2 vU;flat in int vM;flat in float vS;`;
const MOD_FS =
  TETE +
  COMMUN +
  MAT +
  `uniform sampler2DArray uRoc;uniform float uPlante;uniform sampler2D uMega,uBlanc;uniform float uTemps,uNeige,uA2C;uniform vec4 uPinceau,uFantome;uniform vec3 uPinceauC;flat in int vF;out vec4 o;` +
  EAU +
  `
void main(){vec4 m0=texelFetch(uMat,ivec2(vM,0),0),m1=texelFetch(uMat,ivec2(vM,1),0),m2=texelFetch(uMat,ivec2(vM,2),0);vec3 n=normalize(vN);vec3 v=normalize(uOeil-vP);if(dot(n,v)<-.15&&m0.y>0.)n=-n;int fl=int(m0.w+.5);
 if((fl&4)!=0){o=vec4(ecran(voile(eau(vP,vec3(0.,1.,0.),1.),vP)),1.);return;}
 vec4 t=m0.x<0.?vec4(.545,.518,.49,1.):texture(uTex,vec3(vU,m0.x));float al=1.;
 if(m0.y>0.){vec2 z=vU*512.;float l=.5*log2(max(dot(dFdx(z),dFdx(z)),dot(dFdy(z),dFdy(z)))+1e-6);if((fl&16)!=0){al=t.a;if(al<.02)discard;}else{al=t.a*(1.+max(l,0.)*.28);al=uA2C>0.?(al-.4)/max(fwidth(al),1e-3)+.5:al;if(al<(uA2C>0.?.06:.4))discard;}}
  /* the rock of a mountain (the gain further down : 166 patches of rock laid over six photos of the game, 22.12.2026) : its colour in full, and the relief carved in it. The frame comes from the slope of the picture on the screen */
 if((fl&2)!=0){float k=texelFetch(uMat,ivec2(vM,3),0).x;if(k<-.5){vec3 g=pow(abs(n),vec3(5.)),p=vP/3.4;g/=g.x+g.y+g.z;t.rgb=texture(uTex,vec3(p.zy*vec2(1.,-1.),m0.x)).rgb*g.x+texture(uTex,vec3(p.xz,m0.x)).rgb*g.y+texture(uTex,vec3(p.xy*vec2(1.,-1.),m0.x)).rgb*g.z;}else if(k>.5){t.rgb=texture(uRoc,vec3(vU,k*2.-2.)).rgb;vec2 q=texture(uRoc,vec3(vU,k*2.-1.)).rg*2.-1.;vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 px=cross(dy,n),py=cross(n,dx),T=px*ux.x+py*uy.x,B=px*ux.y+py*uy.y;float s=max(dot(T,T),dot(B,B)),g=dot(cross(dx,dy),n)<0.?-1.:1.;if(s>0.){float e=g/sqrt(s);n=normalize(n*sqrt(max(1.-dot(q,q),.05))+(T*q.x+B*q.y*uRocS)*e);}}}
 vec3 a=lin(t.rgb);if((fl&2)!=0)a*=mix(vec3(1.),vec3(1.50,1.48,1.33),uLoin.w);float mx=max(a.r,max(a.g,a.b));
 /* the game tints a plant three times over, vertex by vertex : the gold of the crown, the dark hollow, the green below */
 if(m2.w<.5){vec4 q2=texelFetch(uMat,ivec2(vM,3),0),q3=texelFetch(uMat,ivec2(vM,4),0);a=(max(mx-(mx-a)*m1.w,0.)*m1.rgb*vT.r+max(mx-(mx-a)*q2.w,0.)*q2.rgb*vT.g+max(mx-(mx-a)*q3.w,0.)*q3.rgb*vT.b+a*clamp(1.-vT.r-vT.g-vT.b,0.,1.))*m2.rgb;if(m0.y>0.&&m2.r>1.5){float cl=max(a.r,max(a.g,a.b));a=mix(a,vec3(cl),.36);}if(m0.y>0.)a*=m2.r>2.&&m1.r>m1.g?mix(vec3(.20,.22,.26),vec3(1.70,1.55,1.15),smoothstep(.12,1.,vT.a)):m2.r>1.5?mix(vec3(.22,.27,.30),vec3(1.20,1.20,1.22),vT.a):vec3(mix(.75,1.45,vT.a));}
 else{a=mx-(mx-a)*m1.w;a=max(a,0.)*m1.rgb*m2.rgb;}
 if((fl&1)!=0){float k=m0.y>0.?mix(1.05,2.1,vT.a):1.25;a=mix(a,lin(texture(uMega,vec2(vP.x/uL.x,1.-vP.z/uL.y)).rgb)*k,.8);}
 if((fl&8)!=0){vec3 g=vec3(.33),l=lin(textureLod(uTex,vec3(vU,m0.x),8.).rgb);a=lin(textureLod(uMega,vec2(vP.x/uL.x,1.-vP.z/uL.y),1.).rgb)*clamp(dot(lin(t.rgb),g)/max(dot(l,g),.01),.45,1.7);}
 if((fl&2)!=0&&uNeige<90.)a=mix(a,vec3(.72,.77,.84),smoothstep(uNeige,uNeige+2.6,vP.y)*smoothstep(.30,.62,n.y));
 {float t=(texture(uBlanc,vec2(vP.x/uL.x,1.-vP.z/uL.y)).r*255.-128.)/127.;if(t>.02&&uPlante<.5)a=mix(a,vec3(.58,.62,.68),smoothstep(.1,.8,t)*.92*(m0.z>0.?.62*smoothstep(-.1,.6,n.y):smoothstep(.25,.75,n.y)));}
 if(m0.z>0.)n=normalize(n*.45+vec3(0.,.8,0.));
 vec3 c=eclaire(m0.y>0.?jour(a,1.12):a,n,vP);if(vS>1.5)c=mix(c,vec3(.85,.05,.03)*(.45+1.3*dot(c,vec3(.33))),.74);else if(vS>0.)c=mix(c,vec3(1.,.72,.22),.25+.12*sin(uTemps*4.));if(vF==1&&uPinceau.z>0.){float d=distance(vP.xz,uPinceau.xy),w=max(fwidth(d)*1.4,.012);c=mix(c,uPinceauC,(1.-smoothstep(0.,w,abs(d-uPinceau.z)-w*.5))*.8);}
 if(uFantome.a>0.){c=mix(c,uFantome.rgb*(.35+1.1*dot(c,vec3(.33))),uFantome.a);al*=.72;}o=vec4(ecran(voile(c,vP)),clamp(al,0.,1.));}`;
const OMB_FS =
  TETE +
  MAT +
  `out vec4 o;void main(){vec4 m0=texelFetch(uMat,ivec2(vM,0),0);if(m0.y>0.&&texture(uTex,vec3(vU,m0.x)).a<.4)discard;o=vec4(1.);}`;
/** a waterfall. Whiter than the one of the game (photographs of 22 December), as cascades.py means to make it, not seen in game yet : the curtain leaves the lip, bends over and drops ; the foam lies on the pool. Each corner carries across, along, half width, 1 curtain or 2 foam */
function cascade(E, q) {
  const h = q.y - q.bas,
    N = 9,
    l = q.demi * 1.12,
    jet = Math.min(0.5, 0.12 + 0.16 * h),
    pt = (u, i) => {
      const t = i / N,
        s = t < 0.22 ? -0.22 + t : 0,
        a = t < 0.22 ? 0 : (t - 0.22) / 0.78,
        av = t < 0.22 ? s * 1.2 : jet * Math.sqrt(a),
        w = l * (1 + 0.18 * a) * u;
      return [
        q.x + q.dx * av - q.dz * w,
        q.y + 0.03 - h * a,
        q.z + q.dz * av + q.dx * w,
        w,
        h * a + av,
        l * (1 + 0.18 * a),
        1,
      ];
    };
  for (let i = 0; i < N; i++)
    for (let k = -2; k < 2; k++) {
      const a = pt(k / 2, i),
        b = pt(k / 2 + 0.5, i),
        c = pt(k / 2, i + 1),
        d = pt(k / 2 + 0.5, i + 1);
      E.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  const R = l * 1.25 + 0.1 * h,
    X = q.x + q.dx * (jet + R * 0.35),
    Z = q.z + q.dz * (jet + R * 0.35),
    c = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([u, v]) => [X + u * R, q.bas + 0.05, Z + v * R, u, v, 1, 2]);
  E.push(...c[0], ...c[1], ...c[2], ...c[1], ...c[3], ...c[2]);
}
const RIV_VS =
  TETE +
  `layout(location=0)in vec3 aP;layout(location=1)in vec4 aF;uniform mat4 uVP;out vec3 vP;out vec4 vF;void main(){vP=aP;vF=aF;gl_Position=uVP*vec4(aP,1.);}`;
const RIV_FS =
  TETE +
  HAUT +
  COMMUN +
  `in vec3 vP;in vec4 vF;out vec4 o;uniform float uTemps,uRoy;uniform vec4 uRase;` +
  EAU +
  PAPIER +
  `void main(){if(vF.w>.5){float a;vec3 b;if(vF.w<1.5){float s=eb(vec2(vF.x*7.+3.,vF.y*2.-uTemps*2.6))*.6+eb(vec2(vF.x*17.,vF.y*4.-uTemps*4.1))*.4,m=abs(vF.x/vF.z);b=mix(vec3(.12,.24,.29),vec3(.36,.46,.49),smoothstep(.30,.80,s+.12*smoothstep(.4,1.8,vF.y)));a=(1.-smoothstep(.72,1.,m+.35*(s-.5)))*.88;}else{float d=length(vF.xy),s=eb(vF.xy*3.4+vec2(uTemps*.7,-uTemps*.5))*.65+eb(vF.xy*8.-uTemps*1.1)*.35;b=vec3(.34,.44,.48);a=(1.-smoothstep(.15,1.,d+.55*(s-.4)))*.55;}if(uRoy>0.&&a<.5)discard;o=vec4(ecran(voile(papier(b,vP),vP)),a);return;}float pr=max(vP.y-hauteur(vP.xz),0.);vec3 c=eau(vP,vec3(0.,1.,0.),pr);if(uRoy>0.)c=mix(c,vec3(.060,.205,.330),.45+.4*smoothstep(30.,110.,distance(uOeil,vP)));c=papier(c,vP);if(uRase.z>0.&&(int(uRase.w+.5)&4)!=0&&distance(vP.xz,uRase.xy)<uRase.z)c=mix(c,vec3(.80,.045,.025)*(.4+1.2*dot(c,vec3(.33))),.72);o=vec4(ecran(voile(c,vP)),smoothstep(.0,.035,pr));}`;
const MEGA_VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const MEGA_FS =
  TETE +
  `uniform usampler2D uS,uRang;uniform sampler2D uCouleur;uniform float uRoy;uniform sampler2DArray uTex;uniform vec2 uTaille,uOrigine;out vec4 o;
vec3 sol(vec4 c){if(uRoy>0.)return c.rgb;return mix(vec3(.285,.265,.225),c.rgb,smoothstep(.10,.85,c.a));}
/* against 220 000 places of the game photographs of 22 December : the stones and the floors of the woods are darker, bluer, their stains weaker ; the grass keeps its picture */
vec3 juste(vec3 c,vec3 m){if(uRoy>0.)return c;float g=smoothstep(1.55,2.1,m.g/max(m.b,.01));return mix(m,c,mix(.6,1.,g))*mix(vec3(.94,.94,.99),vec3(1.04,1.04,.97),g);}
void main(){vec2 uv=gl_FragCoord.xy/uTaille,q=uv*vec2(textureSize(uS,0))-.5;ivec2 b=ivec2(floor(q)),mx=textureSize(uS,0)-1;vec2 x=vec2(uv.x*uL.x+uOrigine.x,(1.-uv.y)*uL.y+uOrigine.y);vec2 t=vec2(x.x/8.,-x.y/8.);
 vec3 s=vec3(0.);float w=0.;uint av=999u;vec3 ca=vec3(0.);for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){ivec2 k=b+ivec2(i,j);vec2 d=vec2(k)-q;float g=exp(-dot(d,d)*.52);uint v=texelFetch(uS,clamp(k,ivec2(0),mx),0).r;if(v!=av){av=v;uint r=texelFetch(uRang,ivec2(int(v),0),0).r;ca=r==255u?(uRoy>0.?texture(uCouleur,uv).rgb:vec3(-1.)):juste(sol(textureLod(uTex,vec3(t,float(r)),1.)),sol(textureLod(uTex,vec3(t,float(r)),8.)));}if(ca.r<0.)continue;s+=ca*g;w+=g;}
 o=vec4(s/max(w,1e-4),1.);}`;
// the towns of a kingdom seen from afar : a small castle, or a keep, with the roofs of its dukedom, as tall on the screen at any distance
const REP_VS =
  TETE +
  `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 iP;layout(location=3)in vec3 iC;uniform mat4 uVP;uniform float uGrand,uAspect;out vec3 vN,vC;out float vA;
void main(){vec4 b=uVP*vec4(iP.xyz,1.);float k=iP.w*uGrand*(1.-.70*smoothstep(200.,700.,b.w));vec2 r=vec2(aP.x*.866-aP.z*.5,aP.x*.5+aP.z*.866);vN=aN.xyz;vA=aP.y;vC=aN.w<.5?vec3(.93,.87,.72):aN.w<1.5?iC:aN.w<2.5?vec3(.07,.05,.04):aN.w<3.5?vec3(.30,.29,.28):aN.w<4.5?vec3(.115,.235,.060):vec3(.26,.15,.075);gl_Position=vec4(b.xy+vec2(r.x/uAspect,aP.y*.86-r.y*.5)*k*b.w,b.z-(.006-(r.y*.86-aP.y*.5)*.0012)*b.w,b.w);}`;
const REP_FS =
  TETE +
  COMMUN +
  `in vec3 vN,vC;in float vA;out vec4 o;void main(){vec3 n=normalize(vN);float l=max(dot(n,SOLEIL),0.);o=vec4(ecran((soleil(vC)*l*.62+ciel(vC)*1.05)*(.60+.40*smoothstep(0.,.35,vA))),1.);}`;
/** [x, y, z, nx, ny, nz, what] : walls 0, roofs 1, openings 2 */
function chateauLoin(grand, peuple) {
  const F = [],
    q = (a, b, c, d, k) => {
      const u = b.map((v, i) => v - a[i]),
        w = d.map((v, i) => v - a[i]),
        n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
        l = Math.hypot(...n) || 1;
      for (const p of [a, b, c, a, c, d]) F.push(...p, ...n.map((v) => v / l), k);
    };
  const mur = (x0, z0, x1, z1, h, k = 0) => {
    const P = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ];
    P.forEach((p, i) => {
      const r = P[(i + 1) % 4];
      q([p[0], 0, p[1]], [p[0], h, p[1]], [r[0], h, r[1]], [r[0], 0, r[1]], k);
    });
    q([x0, h, z0], [x0, h, z1], [x1, h, z1], [x1, h, z0], k);
  };
  const tour = (x, z, r, h, t, n = 10) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI,
        b = ((i + 1) / n) * 2 * Math.PI,
        p = (r, y, a) => [x + r * Math.cos(a), y, z + r * Math.sin(a)];
      q(p(r, 0, a), p(r, h, a), p(r, h, b), p(r, 0, b), 0);
      q(p(r * 1.28, h, a), p(0, h + t, a), p(0, h + t, b), p(r * 1.28, h, b), 1);
      q(p(r, h, a), p(r * 1.28, h, a), p(r * 1.28, h, b), p(r, h, b), 0);
    }
  };
  const cone = (x, y, z, r, t, k, n = 8, R = 0) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI,
          b = ((i + 1) / n) * 2 * Math.PI,
          p = (r, y, a) => [x + r * Math.cos(a), y, z + r * Math.sin(a)];
        q(p(r, y, a), p(R, y + t, a), p(R, y + t, b), p(r, y, b), k);
      }
    },
    e = grand ? 1 : 0.72;
  const devant = (P, z, k) => {
    for (let i = 1; i + 1 < P.length; i++)
      q([P[0][0], P[0][1], z], [P[i][0], P[i][1], z], [P[i + 1][0], P[i + 1][1], z], [P[i + 1][0], P[i + 1][1], z], k);
  };
  if (peuple === "dwarfs") {
    cone(-0.12, 0, 0.3, 0.62 * e, 0.98 * e, 3, 7);
    cone(0.34, 0, 0.26, 0.44 * e, 0.66 * e, 3, 6);
    mur(-0.4 * e, -0.3, 0.4 * e, 0.1, 0.56 * e);
    mur(-0.52 * e, -0.36, -0.3 * e, -0.14, 0.74 * e);
    mur(0.3 * e, -0.36, 0.52 * e, -0.14, 0.74 * e);
    devant(
      [
        [-0.17 * e, 0],
        [-0.17 * e, 0.26 * e],
        [0, 0.42 * e],
        [0.17 * e, 0.26 * e],
        [0.17 * e, 0],
      ],
      -0.375,
      2,
    );
  } // a gate in the rock
  else if (peuple === "woodelves") {
    cone(0, 0, 0, 0.11 * e, 0.5 * e, 5, 7, 0.07 * e);
    for (const [x, z, y, r, t] of [
      [-0.26, 0.05, 0.34, 0.3, 0.42],
      [0.26, 0.02, 0.38, 0.3, 0.42],
      [0, -0.1, 0.5, 0.38, 0.62],
    ]) {
      cone(x * e, y * e, z * e, r * e, t * e, 4, 9);
      cone(x * e, y * e, z * e, r * e, -0.12 * e, 4, 9, r * 0.5 * e);
    }
  } // a great tree
  else if (peuple === "greenskins") {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * Math.PI;
      cone(0.44 * e * Math.cos(a), 0, 0.34 * e * Math.sin(a), 0.065, 0.34 * e, 5, 5);
    }
    cone(0, 0, 0, 0.055, 0.98 * e, 5, 6, 0.045);
    const b = 0.72 * e;
    cone(0, b, 0, 0.17 * e, 0.2 * e, 0, 7, 0.13 * e);
    cone(0, b, 0, 0.17 * e, -0.1 * e, 0, 7, 0.08 * e);
    for (const s of [-1, 1])
      (q(
        [s * 0.14 * e, b + 0.1 * e, 0],
        [s * 0.4 * e, b + 0.2 * e, 0],
        [s * 0.44 * e, b + 0.46 * e, 0],
        [s * 0.26 * e, b + 0.2 * e, 0],
        0,
      ),
        q(
          [s * 0.26 * e, b + 0.2 * e, 0],
          [s * 0.44 * e, b + 0.46 * e, 0],
          [s * 0.4 * e, b + 0.2 * e, 0],
          [s * 0.14 * e, b + 0.1 * e, 0],
          0,
        ));
    devant(
      [
        [-0.12 * e, 0.12 * e],
        [-0.15 * e, 0.56 * e],
        [0.15 * e, 0.56 * e],
        [0.12 * e, 0.12 * e],
      ],
      -0.1,
      1,
    );
  } // a horned totem in its stakes
  else if (peuple === "highelves") {
    for (const [x, z, h] of [
      [-0.3, 0.05, 0.62],
      [0.3, 0.05, 0.62],
      [0, 0, 1],
    ])
      tour(x * e, z * e, 0.1 * e, h * e, 0.44 * e, 9);
    mur(-0.38 * e, -0.1, 0.38 * e, 0.14, 0.2 * e);
  } else if (peuple === "empire") {
    mur(-0.46 * e, -0.26, 0.1 * e, 0.26, 0.34 * e);
    q([-0.5 * e, 0.34 * e, -0.3], [-0.5 * e, 0.66 * e, 0], [0.1 * e, 0.66 * e, 0], [0.1 * e, 0.34 * e, -0.3], 1);
    q([0.1 * e, 0.34 * e, 0.3], [0.1 * e, 0.66 * e, 0], [-0.5 * e, 0.66 * e, 0], [-0.5 * e, 0.34 * e, 0.3], 1);
    mur(0.1 * e, -0.22, 0.46 * e, 0.16, 0.74 * e);
    cone(0.28 * e, 0.74 * e, -0.03, 0.3 * e, 0.46 * e, 1, 4);
  } // a gabled hall and its square tower
  else if (grand) {
    mur(-0.52, -0.36, 0.52, 0.36, 0.34);
    for (const x of [-0.52, 0.52]) for (const z of [-0.36, 0.36]) tour(x, z, 0.155, 0.52, 0.34);
    tour(0, 0.04, 0.235, 0.8, 0.52);
    mur(-0.1, -0.375, 0.1, -0.36, 0.22, 2);
  } else {
    tour(0, 0, 0.2, 0.56, 0.4);
    mur(-0.36, -0.2, 0.36, 0.2, 0.22);
  }
  return new Float32Array(F);
}
const LIG_VS =
  TETE +
  `layout(location=0)in vec4 aP;uniform mat4 uVP;out float vT;void main(){vT=aP.w;gl_Position=uVP*vec4(aP.xyz,1.);}`;
const LIG_FS =
  TETE +
  `in float vT;uniform vec4 uC;uniform float uTemps,uTirets;out vec4 o;void main(){if(uTirets>0.&&fract(vT*1.6-uTemps*.6)>.62)discard;o=uC;}`;

// a flame, its glow, a smoke : small pictures that always face the eye. Only a likeness of the game's own effects, at their place and size
const FEU_VS =
  TETE +
  `layout(location=0)in vec4 aP;layout(location=1)in float aK;layout(location=2)in vec3 aC;uniform mat4 uVP;uniform vec3 uD,uH;out vec2 vC;flat out vec3 vT;flat out float vK,vG;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vC=q*2.-1.;vK=aK;vT=aC;vG=fract(aP.x*7.31+aP.z*3.77)*20.;float s=aP.w;vec3 w=aP.xyz;if(aK>1.5&&aK<2.5)w+=uD*vC.x*s*.85+uH*vC.y*s*.85+vec3(0.,s*.45,0.);else if(aK>7.5)w+=uD*vC.x*s+uH*vC.y*s;else if(aK>7.1)w+=uD*vC.x*s*.085+uH*vC.y*s*.085;else if(aK>6.5)w+=uD*vC.x*s*.2+uH*vC.y*s*.2+vec3(0.,.23*s,0.);else if(aK>3.5){vec2 k=aK<4.5?vec2(1.5,.7):aK<5.5?vec2(.8,1.1):vec2(1.1,1.);w+=uD*vC.x*s*k.x+vec3(0.,(q.y-.06)*s*k.y,0.);}else{float l=aK>.5&&aK<1.5?.42:.2,h=aK>.5&&aK<1.5?1.7:.62;w+=uD*vC.x*s*l+vec3(0.,(q.y-.12)*s*h,0.);}gl_Position=uVP*vec4(w,1.);}`;
const FEU_FS =
  TETE +
  `in vec2 vC;flat in float vK,vG;flat in vec3 vT;uniform float uTemps;out vec4 o;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float nb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
void main(){float y=vC.y*.5+.5,t=uTemps;if(vK>1.5&&vK<2.5){float d=length(vC),g=max(0.,1.-d);g*=g*(.8+.2*nb(vec2(t*7.+vG,vG)));o=vec4(vT*g*.34,0.);return;}
 if(vK>7.5){float d=length(vC),w=fwidth(d)*1.5,a=smoothstep(.93+w,.93,d)*smoothstep(.86-w,.86,d);o=vec4(vT*a,a);return;}
 if(vK>7.1){float d=length(vC),w=fwidth(d)*1.3,a=smoothstep(1.,1.-w,d);vec3 f=mix(vec3(.12,.09,.07),mix(vT,vec3(1.),.25+.5*smoothstep(.5,0.,length(vC-vec2(-.25,.25)))),smoothstep(.7,.7-w,d));o=vec4(f*a,a);return;}
 if(vK>6.5){float d=length(vC),w=fwidth(d)*1.3,a=smoothstep(1.,1.-w,d),b=smoothstep(.86-w,.86,d);vec2 q=vC+vec2(.38,0.);float r=length(q),c=smoothstep(.17+w,.17,r);if(q.x>abs(q.y)*.8)for(int i=1;i<4;i++){float e=.12+.24*float(i);c=max(c,smoothstep(.055+w,.055,abs(r-e))*(.45+.55*smoothstep(-.2,.8,sin(t*3.-float(i)*1.3))));}vec3 f=mix(vec3(.12,.09,.07),vT,max(b*.85,c*(1.-b)));o=vec4(f*a,a)*.94;return;}
 if(vK>5.5){float a=0.;for(int i=0;i<13;i++){float h=float(i)*7.13+vG,u=fract(h2(vec2(h,1.))+t*(.07+.07*h2(vec2(h,2.)))),v=h2(vec2(h,3.));vec2 p=vec2(u*2.-1.,(v*1.5-.55)+.2*sin(t*1.3+h)-.5*(u-.5));vec2 e=(vC-p)*mat2(cos(h+t),-sin(h+t),sin(h+t),cos(h+t));a=max(a,smoothstep(1.,.55,length(e/vec2(.075,.042)))*smoothstep(0.,.18,u)*smoothstep(1.,.82,u));}o=vec4(vT*a,a);return;}
 if(vK>4.5){float a=0.;for(int i=0;i<11;i++){float h=float(i)*5.31+vG;vec2 p=vec2(.78*sin(t*(.3+.3*h2(vec2(h,1.)))+h*3.),.78*sin(t*(.25+.3*h2(vec2(h,2.)))+h*5.));float d=length((vC-p)*vec2(.8,1.1)),k=.5+.5*sin(t*(1.5+2.*h2(vec2(h,4.)))+h);a=max(a,(smoothstep(.055,.02,d)+.35*smoothstep(.16,0.,d))*(.35+.65*k));}o=vec4(vT*min(a,1.),min(a,1.)*.75);return;}
 if(vK>3.5){float n=nb(vC*vec2(2.1,1.5)+vec2(t*.16+vG,vG))*.65+nb(vC*vec2(4.6,3.1)+vec2(-t*.11,vG+t*.04))*.35,a=(1.-smoothstep(.1,1.,length(vC*vec2(1.,1.02))))*smoothstep(.1,.72,n+.18)*.78;o=vec4(vT*a,a);return;}
 if(vK>.5&&vK<1.5){float x=vC.x+(nb(vec2(y*2.-t*.45+vG,vG))-.5)*y*1.5,r=.16+.62*y,a=smoothstep(r,0.,abs(x))*smoothstep(0.,.12,y)*(1.-smoothstep(.45,1.,y));a*=.35+.65*nb(vec2(x*3.+vG,y*5.-t*.9));o=vec4(vT*a*.5,a*.5);return;}
 float x=vC.x+(nb(vec2(y*2.6-t*2.6+vG,vG))-.5)*y*1.3,n=nb(vec2(x*2.6+vG,y*3.4-t*3.4)),r=.62*sqrt(max(0.,y+.02))*(1.-y)*2.1,f=smoothstep(r+.001,r*.25,abs(x))*smoothstep(1.,.35,y+.42*(n-.35));bool z=distance(vT,vec3(1.,.55,.16))>.06;vec3 a=z?vT*.78:vec3(.9,.2,.03),b=z?mix(vT,vec3(1.),.42):vec3(1.,.62,.14);vec3 c=mix(a,b,smoothstep(.15,.75,f*(1.1-y*.6)));c=mix(c,z?mix(vT,vec3(1.),.8):vec3(1.,.93,.7),smoothstep(.72,1.,f*(1.05-y)));o=vec4(c*f,f*.55);}`;

export class Rendu {
  constructor(toile, opt = {}) {
    this.toile = toile;
    const gl = (this.gl = toile.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: !!opt.garde,
    }));
    if (!gl) throw Error("This window needs WebGL 2");
    if (!gl.getExtension("OES_texture_float_linear")) throw Error("This graphics card cannot smooth height maps");
    gl.getExtension("EXT_color_buffer_float");
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    const d = gl.getExtension("WEBGL_debug_renderer_info");
    this.carte = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : "?";
    const P = (v, f) => {
      const p = gl.createProgram();
      for (const [t, s] of [
        [gl.VERTEX_SHADER, v],
        [gl.FRAGMENT_SHADER, f],
      ]) {
        const o = gl.createShader(t);
        gl.shaderSource(o, s);
        gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
        gl.attachShader(p, o);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name;
        u[n] = gl.getUniformLocation(p, n);
      }
      const b = gl.getUniformBlockIndex(p, "Lumiere");
      if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
      return { p, u };
    };
    this.bLum = gl.createBuffer();
    this.eclaire("chart");
    this.p = {
      sol: P(SOL_VS, SOL_FS),
      solO: P(SOL_VS, TETE + `out vec4 o;void main(){o=vec4(1.);}`),
      mod: P(MOD_VS, MOD_FS),
      modO: P(MOD_VS, OMB_FS),
      riv: P(RIV_VS, RIV_FS),
      mega: P(MEGA_VS, MEGA_FS),
      lig: P(LIG_VS, LIG_FS),
      rep: P(REP_VS, REP_FS),
      feu: P(FEU_VS, FEU_FS),
    };
    this.vide = gl.createVertexArray();
    this.temps = 0;
    this.choisi = new Set();
    this.condamnes = new Set();
  }
  tex(cible, f) {
    const gl = this.gl,
      t = gl.createTexture();
    gl.bindTexture(cible, t);
    f(gl);
    return t;
  }
  /** the pictures of the models, with room for a few more : an object that joins the map fills one of those */
  imagesM(b) {
    const gl = this.gl,
      n = this.sc.couches,
      T = 512,
      avant = this.nPos || 0;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (this.tTex && n <= this.nTex) {
      if (n > avant) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tTex);
        for (let i = avant; i < n; i++)
          gl.texSubImage3D(
            gl.TEXTURE_2D_ARRAY,
            0,
            0,
            0,
            i,
            T,
            T,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            b.textures,
            i * T * T * 4,
          );
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      }
      this.nPos = n;
    } else {
      if (this.tTex) gl.deleteTexture(this.tTex);
      this.nTex = Math.min(n + (avant ? 16 : 4), gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS));
      this.nPos = n;
      this.tTex = this.tex(gl.TEXTURE_2D_ARRAY, (g) => {
        g.texStorage3D(g.TEXTURE_2D_ARRAY, 10, g.RGBA8, T, T, this.nTex);
        for (let i = 0; i < n; i++)
          g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, T, T, 1, g.RGBA, g.UNSIGNED_BYTE, b.textures, i * T * T * 4);
        g.generateMipmap(g.TEXTURE_2D_ARRAY);
        g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
        if (this.aniso) g.texParameterf(g.TEXTURE_2D_ARRAY, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      });
    }
    if (this.nRoc !== b.roches?.length) {
      if (this.tRoc) gl.deleteTexture(this.tRoc);
      this.nRoc = b.roches?.length;
      this.tRoc =
        b.roches &&
        this.tex(gl.TEXTURE_2D_ARRAY, (g) => {
          const G = b.roches[0].width;
          g.texStorage3D(g.TEXTURE_2D_ARRAY, Math.log2(G) + 1, g.RGBA8, G, G, b.roches.length);
          b.roches.forEach((q, i) =>
            g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, G, G, 1, g.RGBA, g.UNSIGNED_BYTE, q),
          );
          g.generateMipmap(g.TEXTURE_2D_ARRAY);
          g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
          if (this.aniso) g.texParameterf(g.TEXTURE_2D_ARRAY, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        });
    }
  }
  /** what each material is made of. The crops get their own, after the others : done again from the start each time objects join the map */
  matieresM(b) {
    const gl = this.gl,
      sc = this.sc;
    for (const [v, m] of this.semis || []) b.sommets[v] = m;
    this.semis = [];
    if (this.tMat) gl.deleteTexture(this.tMat);
    const MA = [...sc.matieres],
      fait = new Map(),
      la = MA.length;
    this.base = new Map();
    for (const [k, q] of Object.entries(sc.modeles))
      if (/farm_/.test(k)) {
        this.base.set(k, la);
        const vues = new Set(),
          m0 = q.m0 || 0;
        const w = /wheat/.test(k),
          g = w ? [2.4, 1.95, 1] : [1.5, 1.7, 1.3];
        for (let i = q.d; i < q.d + q.n; i++) {
          const v = b.indices[i] * 20 + 19;
          if (vues.has(v)) continue;
          vues.add(v);
          const m = b.sommets[v] + m0,
            c = m + (w ? "w" : "c");
          if (!fait.has(c)) fait.set(c, MA.push({ ...MA[m], gain: MA[m].gain.map((x, j) => x * g[j]) }) - 1);
          this.semis.push([v, m - m0]);
          b.sommets[v] = fait.get(c) - la;
        }
      } // the crops share one picture in the game, which lights them more than its trees : ripe wheat is golden
    /* the invented mountains (exemple.mjs) hold their rock by one slanting projection, which draws it out into hairs on every wall that faces another way. They are known by that very projection : their rock is laid along the three axes in the shader. A mountain of the game keeps the coordinates CA gave it */
    const biais = new Set();
    {
      const S = b.sommets,
        I = b.indices,
        dv = S && new DataView(S.buffer, S.byteOffset, S.byteLength),
        demiF = (h) => {
          const e = (h >> 10) & 31,
            m = h & 1023;
          return (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24);
        };
      if (dv)
        for (const q of Object.values(sc.modeles))
          if (q.sorte === "mont") {
            const L = [];
            let bon = true;
            for (let k = 0; k < q.n && bon; k += Math.max(1, q.n >> 6)) {
              const v = I[q.d + k] * 20,
                [x, y, z] = [0, 4, 8].map((o) => dv.getFloat32(v + o, true));
              bon =
                Math.abs(demiF(dv.getUint16(v + 12, true)) - (x + y * 0.5) / 3.4) < 0.01 &&
                Math.abs(demiF(dv.getUint16(v + 14, true)) - (z * 0.75 - y * 0.85) / 3.4) < 0.01;
            }
            if (bon) for (let k = 0; k < q.n; k++) biais.add(S[I[q.d + k] * 20 + 19] + (q.m0 || 0));
          }
    }
    const m = new Float32Array(MA.length * 20),
      N = MA.length;
    MA.forEach((q, i) => {
      m.set(
        q.eau
          ? [-1, 0, 0, 4]
          : [q.tex, q.alpha, q.feuille, q.sous + 2 * q.mont + (q.butte ? 8 : 0) + (q.plat ? 16 : 0)],
        i * 4,
      );
      m.set(q.eau ? [1, 1, 1, 1] : q.trois ? q.trois[0] : [...q.teinte, q.sat], (N + i) * 4);
      m.set(q.eau ? [1, 1, 1, 1] : [...q.gain, q.trois ? 0 : 1], (2 * N + i) * 4);
      if (this.tRoc && q.roche != null) m[(3 * N + i) * 4] = q.roche + 1;
      else if (biais.has(i)) m[(3 * N + i) * 4] = -1;
      if (q.trois) {
        m.set(q.trois[1], (3 * N + i) * 4);
        m.set(q.trois[2], (4 * N + i) * 4);
      }
    });
    this.tMat = this.tex(gl.TEXTURE_2D, (g) => {
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, N, 5, 0, g.RGBA, g.FLOAT, m);
      this.net(g.TEXTURE_2D, g.NEAREST);
    });
  }
  /** objects joined the map : same buffers, longer. Everything that is drawn already keeps its place */
  grandit(b) {
    const gl = this.gl;
    this.imagesM(b);
    this.matieresM(b);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bV);
    gl.bufferData(gl.ARRAY_BUFFER, b.sommets, gl.STATIC_DRAW);
    if (this.bT) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bT);
      gl.bufferData(gl.ARRAY_BUFFER, b.teintes, gl.STATIC_DRAW);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bI);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.indices, gl.STATIC_DRAW);
  }
  charge(sc, b) {
    const gl = this.gl;
    this.sc = sc;
    this.L = sc.u;
    const n = sc.couches,
      T = 512;
    this.portee = Math.max(700, 4 * Math.max(...this.L));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const net = (c, l = gl.LINEAR, m = l) => {
      gl.texParameteri(c, gl.TEXTURE_MIN_FILTER, l);
      gl.texParameteri(c, gl.TEXTURE_MAG_FILTER, m);
      gl.texParameteri(c, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(c, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    this.net = net;
    this.imagesM(b);
    this.matieresM(b);
    const rg = new Uint8Array(256).fill(255);
    for (const k in sc.sols) rg[k] = sc.sols[k];
    this.tRang = this.tex(gl.TEXTURE_2D, (g) => {
      g.texImage2D(g.TEXTURE_2D, 0, g.R8UI, 256, 1, 0, g.RED_INTEGER, g.UNSIGNED_BYTE, rg);
      net(g.TEXTURE_2D, g.NEAREST);
    });
    const [w, h] = sc.relief;
    this.tH0 = this.tex(gl.TEXTURE_2D, (g) => {
      g.texImage2D(g.TEXTURE_2D, 0, g.R32F, w, h, 0, g.RED, g.FLOAT, b.relief);
      net(g.TEXTURE_2D);
    });
    this.tCoul =
      b.couleur &&
      this.tex(gl.TEXTURE_2D, (g) => {
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, b.couleur);
        net(g.TEXTURE_2D);
      });
    this.tRub =
      b.ruban &&
      this.tex(gl.TEXTURE_2D, (g) => {
        g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, b.ruban);
        g.generateMipmap(g.TEXTURE_2D);
        net(g.TEXTURE_2D);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
      });
    this.cime = 14;
    if (sc.royaume) for (const y of b.relief) if (y > this.cime) this.cime = y + 1;
    this.bV = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bV);
    gl.bufferData(gl.ARRAY_BUFFER, b.sommets, gl.STATIC_DRAW);
    this.bT = b.teintes && gl.createBuffer();
    if (this.bT) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bT);
      gl.bufferData(gl.ARRAY_BUFFER, b.teintes, gl.STATIC_DRAW);
    }
    gl.vertexAttrib4f(9, 1, 0, 0, 0);
    this.bI = gl.createBuffer();
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bI);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.indices, gl.STATIC_DRAW);
    const me = sc.maille || 4,
      nx = (this.nx = Math.round(this.L[0] * me) + 1),
      nz = (this.nz = Math.round(this.L[1] * me) + 1),
      id = new Uint32Array((nx - 1) * (nz - 1) * 6);
    let k = 0;
    for (let j = 0; j < nz - 1; j += 16)
      for (let i = 0; i < nx - 1; i += 16)
        for (let v = j; v < Math.min(j + 16, nz - 1); v++)
          for (let u = i; u < Math.min(i + 16, nx - 1); u++) {
            const a = v * nx + u;
            id[k++] = a;
            id[k++] = a + 1;
            id[k++] = a + nx + 1;
            id[k++] = a;
            id[k++] = a + nx + 1;
            id[k++] = a + nx;
          }
    this.vSol = gl.createVertexArray();
    gl.bindVertexArray(this.vSol);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW);
    this.nSol = k;
    gl.bindVertexArray(null);
    this.bL = gl.createBuffer();
    this.vL = gl.createVertexArray();
    gl.bindVertexArray(this.vL);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bL);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.K = Math.min(sc.mega || 32, Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE) / Math.max(...this.L)));
  }
  /** the card-side copy of one map (the current one, or the one before) */
  vue(carte) {
    const gl = this.gl,
      v = { carte, dates: 0 },
      E = (c, f, t) =>
        this.tex(gl.TEXTURE_2D, (g) => {
          g.texStorage2D(g.TEXTURE_2D, 1, f, c.w, c.h);
          this.net(g.TEXTURE_2D, t);
        });
    v.H = E(carte.C.H, gl.R32F, gl.LINEAR);
    v.S = E(carte.C.S, gl.R8UI, gl.NEAREST);
    v.T = E(carte.C.T, gl.R8UI, gl.NEAREST);
    v.R = E(carte.C.R, gl.R8UI, gl.NEAREST);
    v.P = E(carte.C.P, gl.R16UI, gl.NEAREST);
    v.PT = this.tex(gl.TEXTURE_2D, (g) => {
      g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, 256, 256);
      this.net(g.TEXTURE_2D, g.NEAREST);
    });
    v.mw = Math.floor(this.L[0] * this.K);
    v.mh = Math.floor(this.L[1] * this.K);
    v.mega = this.tex(gl.TEXTURE_2D, (g) => {
      g.texStorage2D(g.TEXTURE_2D, 11, g.RGBA8, v.mw, v.mh);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      if (this.aniso) g.texParameterf(g.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    });
    v.fMega = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.fMega);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, v.mega, 0);
    v.O = this.tex(gl.TEXTURE_2D, (g) => {
      g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, 4096, 4096);
      this.net(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE);
    });
    v.fO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.fO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, v.O, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    v.lots = {
      inst: { b: gl.createBuffer(), b2: gl.createBuffer(), l: [] },
      arb: { b: gl.createBuffer(), b2: gl.createBuffer(), l: [] },
    };
    v.bE = gl.createBuffer();
    v.vE = gl.createVertexArray();
    gl.bindVertexArray(v.vE);
    gl.bindBuffer(gl.ARRAY_BUFFER, v.bE);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
    v.sale = {
      H: [0, 0, 1e9, 1e9],
      S: [0, 0, 1e9, 1e9],
      T: [0, 0, 1e9, 1e9],
      R: [0, 0, 1e9, 1e9],
      P: [0, 0, 1e9, 1e9],
      inst: true,
      arb: true,
      eau: true,
    };
    v.ombre = true;
    return v;
  }
  lache(v) {
    const gl = this.gl;
    for (const k of ["H", "S", "T", "R", "P", "PT", "K", "N", "voile", "mega", "O"]) if (v[k]) gl.deleteTexture(v[k]);
    gl.deleteFramebuffer(v.fMega);
    gl.deleteFramebuffer(v.fO);
    for (const q of Object.values(v.lots)) {
      for (const l of q.l) {
        gl.deleteVertexArray(l.v);
        gl.deleteVertexArray(l.w);
      }
      gl.deleteBuffer(q.b);
      gl.deleteBuffer(q.b2);
    }
    gl.deleteBuffer(v.bE);
    gl.deleteVertexArray(v.vE);
    if (v.bF) {
      gl.deleteBuffer(v.bF);
      gl.deleteVertexArray(v.vF);
    }
  }
  lot(v, q, par) {
    // [model, [[13 numbers]...]]
    const gl = this.gl,
      L = v.lots[q];
    for (const l of L.l) {
      gl.deleteVertexArray(l.v);
      gl.deleteVertexArray(l.w);
    }
    L.l = [];
    let n = 0;
    for (const [, a] of par) n += a.length;
    const F = new Float32Array(n * 13),
      S = new Float32Array(n * 4);
    let o = 0;
    for (const [m, a] of par) {
      const M = this.sc.modeles[m],
        gros = Math.hypot(...[0, 1, 2].map((k) => Math.max(-M.lo[k], M.hi[k]))),
        o0 = o,
        fait = (tampon) => {
          const va = gl.createVertexArray();
          gl.bindVertexArray(va);
          gl.bindBuffer(gl.ARRAY_BUFFER, this.bV);
          const at = (i, s, t, no, d, ent) => {
            gl.enableVertexAttribArray(i);
            ent ? gl.vertexAttribIPointer(i, s, t, 20, d) : gl.vertexAttribPointer(i, s, t, no, 20, d);
          };
          at(0, 3, gl.FLOAT, false, 0);
          at(1, 2, gl.HALF_FLOAT, false, 12);
          at(2, 3, gl.BYTE, true, 16);
          at(8, 1, gl.UNSIGNED_BYTE, false, 19, true);
          if (this.bT) {
            gl.bindBuffer(gl.ARRAY_BUFFER, this.bT);
            gl.enableVertexAttribArray(9);
            gl.vertexAttribPointer(9, 4, gl.UNSIGNED_BYTE, true, 4, 0);
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
          for (let i = 0; i < 5; i++) {
            gl.enableVertexAttribArray(3 + i);
            gl.vertexAttribPointer(3 + i, i < 4 ? 3 : 1, gl.FLOAT, false, 52, o * 52 + i * 12);
            gl.vertexAttribDivisor(3 + i, 1);
          }
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bI);
          return va;
        };
      L.l.push({
        v: fait(L.b),
        w: fait(L.b2),
        d: M.d * 4,
        n: M.n,
        i: a.length,
        o: o0,
        vus: 0,
        m0: this.base.get(m) ?? M.m0 ?? 0,
        eau: M.sorte === "eau",
        plat: estMarque(m),
      });
      if (!Array.isArray(a)) {
        o += a.length;
        continue;
      }
      for (const r of a) {
        F.set(r, o * 13);
        const f = r[12] & 7,
          h = f === 1 || f === 2 ? v.carte?.haut(r[9], r[11]) || 0 : 0;
        S.set(
          [
            r[9],
            r[10] + h + (f || !v.carte ? 0 : v.carte.haut(r[9], r[11]) - v.carte.lire(v.carte.H0, r[9], r[11])),
            r[11],
            gros *
              Math.sqrt(
                Math.max(
                  r[0] ** 2 + r[1] ** 2 + r[2] ** 2,
                  r[3] ** 2 + r[4] ** 2 + r[5] ** 2,
                  r[6] ** 2 + r[7] ** 2 + r[8] ** 2,
                ),
              ) +
              (f === 3 ? 0 : 1.5),
          ],
          o * 4,
        );
        o++;
      }
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, L.b);
    gl.bufferData(gl.ARRAY_BUFFER, F, gl.DYNAMIC_DRAW);
    L.F = F;
    L.S = S;
    L.F2 = new Float32Array(F.length);
    L.vp = null;
  }
  /** the trees : each kind keeps some room to grow, so that a brush only rewrites numbers */
  bois(v) {
    const c = v.carte,
      L = v.lots.arb,
      G = ["", ...new Set(c.villes.map((q) => q.arbres).filter(Boolean))],
      mod = (e, g) => c.sc.arbres[e].par?.[g] || c.sc.arbres[e].m,
      noms = [...new Set(c.essences.flatMap((e) => G.map((g) => mod(e, g))))],
      tab = c.essences.map((e) => G.map((g) => noms.indexOf(mod(e, g)))),
      nb = new Int32Array(noms.length),
      t = this.temps; // each tree takes the look of the nearest town's people, as the game does with the region
    const V = c.villes.map((q) => [q.x, q.z, Math.max(0, G.indexOf(q.arbres))]),
      sv = V.join(),
      mele = V.some((q) => q[2] !== V[0][2]);
    if (v.pays !== sv) {
      v.pays = sv;
      for (const a of c.arb) a.q = undefined;
    }
    const pays =
      mele && c.regions.length
        ? new Map(
            c.regions
              .map((r) => [r.id, c.villes.find((w) => w.nom === r.town || w.en === r.town)])
              .filter((r) => r[1])
              .map(([i, w]) => [i, Math.max(0, G.indexOf(w.arbres))]),
          )
        : null;
    const qui = (a) => {
      if (a.q === undefined) {
        let m = 1e9,
          g = V[0]?.[2] || 0;
        const r = pays?.get(regionEn(c, a.x, a.z)?.id);
        if (r !== undefined) g = r;
        else if (mele)
          for (const q of V) {
            const d = (q[0] - a.x) ** 2 + (q[1] - a.z) ** 2;
            if (d < m) {
              m = d;
              g = q[2];
            }
          }
        a.q = tab[a.e][g];
      }
      return a.q;
    };
    for (const a of c.arb)
      if (!a.mort) {
        nb[qui(a)]++;
        if (a.b === undefined) {
          a.b = v.boise ? t + 0.001 + Math.random() * 0.16 : 0;
          if (a.b) this.pousse = performance.now() + 900;
        }
      }
    v.boise = true;
    if (!L.cap || L.noms !== noms.join() || noms.some((m, i) => nb[i] > L.cap[i])) {
      L.noms = noms.join();
      L.cap = Int32Array.from(nb, (n) => (n ? Math.ceil(n * 1.3) + 400 : 400));
      this.lot(v, "arb", new Map(noms.map((m, i) => [m, { length: L.cap[i] }])));
      L.gros = L.l.map((l, i) => {
        const M = this.sc.modeles[noms[i]];
        return Math.hypot(...[0, 1, 2].map((k) => Math.max(-M.lo[k], M.hi[k])));
      });
    }
    const F = L.F,
      S = L.S,
      o = L.l.map((l) => l.o);
    for (const a of c.arb)
      if (!a.mort) {
        const m = qui(a),
          i = o[m]++,
          k = Math.cos(a.l) * a.t,
          n = Math.sin(a.l) * a.t,
          q = i * 13;
        F[q] = k;
        F[q + 1] = 0;
        F[q + 2] = -n;
        F[q + 3] = 0;
        F[q + 4] = a.t;
        F[q + 5] = 0;
        F[q + 6] = n;
        F[q + 7] = 0;
        F[q + 8] = k;
        F[q + 9] = a.x;
        F[q + 10] = a.b;
        F[q + 11] = a.z;
        F[q + 12] = 2;
        if (a.y === undefined) a.y = c.haut(a.x, a.z);
        const s = i * 4;
        S[s] = a.x;
        S[s + 1] = a.y;
        S[s + 2] = a.z;
        S[s + 3] = L.gros[m] * a.t + 1.5;
      }
    L.l.forEach((l, i) => {
      l.i = nb[i];
    });
    L.vp = null;
    const gl = this.gl;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, L.b);
    gl.bufferData(gl.ARRAY_BUFFER, F, gl.DYNAMIC_DRAW);
  }
  /** the ground moved : what stands there is seen at its new height */
  releve(v, [a, b, d, e]) {
    const c = v.carte,
      kx = c.LX / c.C.H.w,
      kz = c.LZ / c.C.H.h,
      x0 = a * kx,
      x1 = d * kx,
      z1 = c.LZ - b * kz,
      z0 = c.LZ - e * kz;
    for (const L of Object.values(v.lots))
      if (L.F)
        for (const l of L.l)
          for (let i = l.o; i < l.o + l.i; i++) {
            const x = L.S[i * 4],
              z = L.S[i * 4 + 2],
              f = L.F[i * 13 + 12] & 7;
            if (f === 3 || x < x0 || x > x1 || z < z0 || z > z1) continue;
            const y = c.haut(x, z);
            L.S[i * 4 + 1] = f === 2 ? y : f === 1 ? y + L.F[i * 13 + 10] : L.F[i * 13 + 10] + y - c.lire(c.H0, x, z);
          }
    for (const q of c.arb) if (q.x >= x0 && q.x <= x1 && q.z >= z0 && q.z <= z1) q.y = undefined;
    for (const L of Object.values(v.lots)) L.vp = null;
  }
  /** the ghost of what is about to be placed : {m, M, p, f, c} */
  fantome(v, cam, g) {
    if (g.m && vie(g.m)) {
      const q = (this.vfV ||= {}),
        a = [g.m, g.M, ...g.p];
      this.poseFeux(q, [semblant(...a), cerne(...a, g.c)]);
      return this.flammes(q, cam);
    }
    const gl = this.gl,
      q = (this.vf ||= { lots: { inst: { b: gl.createBuffer(), b2: gl.createBuffer(), l: [] }, arb: { l: [] } } }),
      L = g.L || [g],
      cle = JSON.stringify(L.map((i) => [i.m, i.M, i.p]));
    q.H = v.H;
    q.O = v.O;
    q.mega = v.mega;
    q.carte = v.carte;
    if (cle !== q.cle) {
      q.cle = cle;
      const m = new Map();
      for (const i of L) m.set(i.m, [...(m.get(i.m) || []), [...i.M, ...i.p, i.f]]);
      this.lot(q, "inst", m);
    }
    this.modeles(q, this.p.mod, cam.VP, cam, { sansArbres: true, brume: 0, fantome: [...g.c, 0.55] });
  }
  /** keeps only what the camera can see : half the triangles or less, most of the time */
  trie(v, c) {
    const gl = this.gl,
      { oeil: e, f, r, u, t } = c,
      th = t * c.aspect,
      kh = Math.hypot(1, th),
      kv = Math.hypot(1, t);
    for (const L of Object.values(v.lots)) {
      if (!L.F || (L.vp && L.vp.every((q, i) => q === c.VP[i]))) continue;
      L.vp = c.VP;
      const { F, S, F2 } = L;
      for (const l of L.l) {
        let n = l.o;
        for (let i = l.o; i < l.o + l.i; i++) {
          const a = S[i * 4] - e[0],
            b = S[i * 4 + 1] - e[1],
            d = S[i * 4 + 2] - e[2],
            R = S[i * 4 + 3],
            z = a * f[0] + b * f[1] + d * f[2];
          if (
            z < -R ||
            Math.abs(a * r[0] + b * r[1] + d * r[2]) > z * th + R * kh ||
            Math.abs(a * u[0] + b * u[1] + d * u[2]) > z * t + R * kv
          )
            continue;
          const k = i * 13,
            q = n++ * 13;
          for (let j = 0; j < 13; j++) F2[q + j] = F[k + j];
        }
        l.vus = n - l.o;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, L.b2);
      gl.bufferData(gl.ARRAY_BUFFER, F2.byteLength, gl.STREAM_DRAW);
      for (const l of L.l) if (l.vus) gl.bufferSubData(gl.ARRAY_BUFFER, l.o * 52, F2, l.o * 13, l.vus * 13);
    }
  }
  /** sends what changed to the card */
  synchro(v, sale = v.carte.sale) {
    const gl = this.gl,
      c = v.carte,
      s = v.sale;
    if (sale.V || sale.D || sale.U || sale.G || sale.N || sale.T || sale.P || sale.R || sale.noms || sale.inst)
      v.nV = (v.nV || 0) + 1;
    for (const k of ["H", "S", "T", "R", "P", "K", "N"])
      if (sale[k]) {
        const [a, b, d, e] = sale[k],
          q = s[k];
        s[k] = q ? [Math.min(q[0], a), Math.min(q[1], b), Math.max(q[2], d), Math.max(q[3], e)] : sale[k];
      }
    for (const k of ["inst", "arb", "eau"]) if (sale[k]) s[k] = true;
    for (const k in sale) if (k !== "noms") delete sale[k];
    if (v.tenues !== c.regions) {
      v.tenues = c.regions;
      const L = [...enRuine(c)],
        q = L.join("|");
      if (q !== (v.ruines || "")) s.inst = true;
      v.ruines = q;
      v.enRuine = new Set(L);
    }
    if (!Object.keys(s).length) return false;
    if (!this.sc.royaume && (s.R || s.S || s.H)) {
      {
        const Q = c.C.H,
          S = c.C.S,
          h = s.H;
        if (h) {
          const b = [
              Math.floor((h[0] * S.w) / Q.w) - 3,
              Math.floor((h[1] * S.h) / Q.h) - 3,
              Math.ceil((h[2] * S.w) / Q.w) + 3,
              Math.ceil((h[3] * S.h) / Q.h) + 3,
            ],
            q = s.S;
          s.S = q ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : b;
        }
      }
      const f = c.C.S.w / c.C.R.w,
        g = c.C.S.h / c.C.R.h,
        r = s.R && [
          Math.floor(s.R[0] * f) - 14,
          Math.floor(s.R[1] * g) - 14,
          Math.ceil(s.R[2] * f) + 14,
          Math.ceil(s.R[3] * g) + 14,
        ],
        q = s.S;
      s.S = r && q ? [Math.min(r[0], q[0]), Math.min(r[1], q[1]), Math.max(r[2], q[2]), Math.max(r[3], q[3])] : r || q;
    }
    for (const k of ["H", "S", "T", "R", "P"])
      if (s[k]) {
        const { a, w, h } = c.C[k],
          x = Math.max(0, s[k][0]),
          y = Math.max(0, s[k][1]),
          X = Math.min(w, s[k][2]),
          Y = Math.min(h, s[k][3]);
        gl.bindTexture(gl.TEXTURE_2D, v[k]);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        if (k === "S" && !this.sc.royaume) {
          if (X > x && Y > y)
            gl.texSubImage2D(
              gl.TEXTURE_2D,
              0,
              x,
              y,
              X - x,
              Y - y,
              gl.RED_INTEGER,
              gl.UNSIGNED_BYTE,
              solDuJeu(c, [x, y, X, Y]),
            );
          this.peint(v, x / w, y / h, X / w, Y / h);
          continue;
        } // the ground under the roads is shown as the game will receive it
        if (k === "R" && !this.sc.royaume) {
          const g = [Math.max(0, x - 24), Math.max(0, y - 24), Math.min(w, X + 24), Math.min(h, Y + 24)];
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            g[0],
            g[1],
            g[2] - g[0],
            g[3] - g[1],
            gl.RED_INTEGER,
            gl.UNSIGNED_BYTE,
            filDeRoute(c, g),
          );
          continue;
        }
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, w);
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          x,
          y,
          X - x,
          Y - y,
          k === "H" ? gl.RED : gl.RED_INTEGER,
          k === "H" ? gl.FLOAT : k === "P" ? gl.UNSIGNED_SHORT : gl.UNSIGNED_BYTE,
          a,
          y * w + x,
        );
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
        if (k === "S") this.peint(v, x / w, y / h, X / w, Y / h);
      }
    if (s.K && c.C.K) {
      const { a, w, h } = c.C.K;
      if (!v.K)
        v.K = this.tex(gl.TEXTURE_2D, (g) => {
          g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, w, h);
          this.net(g.TEXTURE_2D, g.LINEAR);
        });
      const x = Math.max(0, s.K[0]),
        y = Math.max(0, s.K[1]),
        X = Math.min(w, s.K[2]),
        Y = Math.min(h, s.K[3]);
      gl.bindTexture(gl.TEXTURE_2D, v.K);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, w);
      if (X > x && Y > y)
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          x,
          y,
          X - x,
          Y - y,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array(a.buffer, a.byteOffset + (y * w + x) * 4),
        );
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    }
    if (s.N && c.C.N) {
      const { a, w, h } = c.C.N;
      if (!v.N) {
        v.N = this.tex(gl.TEXTURE_2D, (g) => {
          g.texStorage2D(g.TEXTURE_2D, 1, g.R8, w, h);
          this.net(g.TEXTURE_2D, g.LINEAR);
        });
        s.N = [0, 0, w, h];
      }
      const x = Math.max(0, s.N[0]),
        y = Math.max(0, s.N[1]),
        X = Math.min(w, s.N[2]),
        Y = Math.min(h, s.N[3]);
      gl.bindTexture(gl.TEXTURE_2D, v.N);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, w);
      if (X > x && Y > y)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, X - x, Y - y, gl.RED, gl.UNSIGNED_BYTE, a, y * w + x);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    }
    if (s.H && !s.inst) {
      const kx = c.LX / c.C.H.w,
        kz = c.LZ / c.C.H.h,
        [a, b, d, e] = s.H;
      for (const i of c.inst.values())
        if (
          i.t &&
          (i.t.lean || i.t.hold === "on") &&
          i.p[0] > a * kx - 4 &&
          i.p[0] < d * kx + 4 &&
          i.p[2] > c.LZ - e * kz - 4 &&
          i.p[2] < c.LZ - b * kz + 4
        ) {
          s.inst = true;
          break;
        }
    } // what leans on a slope, or stands on something, is set again when the ground under it moves
    if (s.inst) {
      const par = new Map();
      for (const i of c.inst.values()) {
        if (vie(i.m)) continue;
        const haut = i.t && i.t.hold !== "ground",
          f =
            (i.fixe || haut ? 3 : i.s === "mont" || estMarque(i.m) ? 1 : 0) +
            (this.condamnes.has(i.id) ? 16 : this.choisi.has(i.id) ? 8 : 0),
          RU = "ville:human_settlement_ruin",
          m = i.ville && v.enRuine?.has(i.ville) && this.sc.modeles[RU] ? RU : i.m;
        if (!par.has(m)) par.set(m, []);
        par.get(m).push([...c.mDe(i), i.p[0], haut ? c.yDe(i) : estMarque(i.m) ? 0.035 : i.p[1], i.p[2], f]);
      }
      this.lot(v, "inst", par);
      if (this.sc.royaume) {
        const autre = new Set([...c.inst.values()].filter((i) => i.s !== "ville").map((i) => i.m));
        [...par.keys()].forEach((m, i) => {
          v.lots.inst.l[i].ville = !autre.has(m);
        });
      }
    }
    if (s.inst || s.H) {
      const q = [],
        fin = [];
      for (const i of c.inst.values()) {
        if (i.t?.fire) q.push(...feuxDe(i.m, c.mDe(i), i.p[0], c.yDe(i), i.p[2]));
        const V = vie(i.m);
        if (!V) continue;
        const a = [i.m, c.mDe(i), i.p[0], c.yDe(i), i.p[2]];
        (V.t === "s" ? fin : q).push(semblant(...a));
        const P = perle(...a);
        if (P) fin.push(P);
        if (this.condamnes.has(i.id)) fin.push(cerne(...a, [1, 0.16, 0.06]));
        else if (this.choisi.has(i.id)) fin.push(cerne(...a, [1, 0.78, 0.28]));
      }
      this.poseFeux(v, q, fin);
    }
    if (s.arb) this.bois(v);
    if (s.H && !s.arb) this.releve(v, s.H);
    if (s.eau || (s.H && c.lacs.length && c.W * c.H < 25e3)) {
      const F = [];
      for (const r of c.eau) {
        const n = r.x.length,
          B = [];
        for (let i = 0; i < n; i++) {
          const a = Math.max(i - 1, 0),
            b = Math.min(i + 1, n - 1),
            tx = r.x[b] - r.x[a],
            tz = r.z[b] - r.z[a],
            l = Math.hypot(tx, tz) || 1,
            d = r.demi[i] * 1.35;
          B.push([
            r.x[i] - (tz / l) * d,
            r.y[i],
            r.z[i] + (tx / l) * d,
            r.x[i] + (tz / l) * d,
            r.y[i],
            r.z[i] - (tx / l) * d,
          ]);
        }
        for (let i = 0; i + 1 < n; i++) {
          const a = B[i],
            b = B[i + 1],
            hors = (j) => r.x[j] < 0 || r.z[j] < 0 || r.x[j] > c.LX || r.z[j] > c.LZ;
          if (hors(i) || hors(i + 1)) continue;
          F.push(...a, ...b.slice(0, 3), ...a.slice(3), ...b);
        }
      }
      {
        const kx = c.LX / c.C.T.w,
          kz = c.LZ / c.C.T.h;
        for (const l of c.lacs)
          for (const [j, i0, i1] of nappe(c, l)) {
            const x0 = Math.max(0, (i0 - 1) * kx),
              x1 = Math.min(c.LX, (i1 + 2) * kx),
              z1 = Math.min(c.LZ, c.LZ - (j - 1) * kz),
              z0 = Math.max(0, c.LZ - (j + 2) * kz);
            F.push(x0, l.y, z0, x1, l.y, z0, x0, l.y, z1, x1, l.y, z0, x1, l.y, z1, x0, l.y, z1);
          }
      }
      const E = [];
      for (const r of c.eau) for (const q of r.chutes || []) cascade(E, q);
      const n = F.length / 3,
        G = new Float32Array(n * 7 + E.length);
      for (let i = 0; i < n; i++) {
        G[i * 7] = F[i * 3];
        G[i * 7 + 1] = F[i * 3 + 1];
        G[i * 7 + 2] = F[i * 3 + 2];
      }
      G.set(E, n * 7);
      gl.bindBuffer(gl.ARRAY_BUFFER, v.bE);
      gl.bufferData(gl.ARRAY_BUFFER, G, gl.DYNAMIC_DRAW);
      v.nE = G.length / 7;
    }
    v.sale = {};
    v.ombre = v.ombre || !!(s.H || s.inst || s.arb);
    return true;
  }
  peint(v, x0, y0, x1, y1) {
    const gl = this.gl,
      { p, u } = this.p.mega,
      m = 12,
      a = Math.max(0, Math.floor(x0 * v.mw) - m),
      b = Math.max(0, Math.floor(y0 * v.mh) - m),
      w = Math.min(v.mw, Math.ceil(x1 * v.mw) + m) - a,
      h = Math.min(v.mh, Math.ceil(y1 * v.mh) + m) - b;
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.fMega);
    gl.viewport(0, 0, v.mw, v.mh);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(a, b, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(p);
    this.lie(0, gl.TEXTURE_2D, v.S, u.uS);
    this.lie(1, gl.TEXTURE_2D, this.tRang, u.uRang);
    this.lie(2, gl.TEXTURE_2D_ARRAY, this.tTex, u.uTex);
    this.lie(3, gl.TEXTURE_2D, this.tCoul || null, u.uCouleur);
    gl.uniform1f(u.uRoy, this.tCoul ? 1 : 0);
    gl.uniform2f(u.uTaille, v.mw, v.mh);
    gl.uniform2f(u.uL, ...this.L);
    gl.uniform2f(u.uOrigine, ...this.sc.origine);
    gl.bindVertexArray(this.vide);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindTexture(gl.TEXTURE_2D, v.mega);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  lie(i, c, t, u) {
    if (u === undefined) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(c, t);
    gl.uniform1i(u, i);
    gl.activeTexture(gl.TEXTURE0);
  }
  /** camera : {x, z, d, h, cap} : d u behind the point looked at, h u above its ground, heading in degrees */
  camera(cam, aspect, sol) {
    const A = ((cam.cap || 0) * Math.PI) / 180,
      y = Math.max(sol, 0),
      oeil = [cam.x - cam.d * Math.sin(A), y + cam.h, cam.z - cam.d * Math.cos(A)],
      l = Math.hypot(cam.d, cam.h),
      f = [(cam.d * Math.sin(A)) / l, -cam.h / l, (cam.d * Math.cos(A)) / l],
      r = [Math.cos(A), 0, -Math.sin(A)],
      c = cam.d / l,
      u = [(Math.sin(A) * cam.h) / l, c, (Math.cos(A) * cam.h) / l],
      t = Math.tan(FOV / 2),
      n = Math.max(0.15, l * 0.012),
      F = Math.max(420, l * 6),
      fy = 1 / t,
      fx = fy / aspect,
      a = (F + n) / (F - n),
      b = (-2 * F * n) / (F - n),
      P = (q) => -(q[0] * oeil[0] + q[1] * oeil[1] + q[2] * oeil[2]);
    return {
      oeil,
      f,
      r,
      u,
      t,
      aspect,
      VP: new Float32Array(
        [0, 1, 2]
          .flatMap((i) => [r[i] * fx, u[i] * fy, f[i] * a, f[i]])
          .concat([P(r) * fx, P(u) * fy, P(f) * a + b, P(f)]),
      ),
    };
  }
  vpSoleil() {
    if (this._s) return this._s;
    const [X, Z] = this.L,
      n = SOLEIL,
      l = Math.hypot(n[0], n[2]),
      a = [n[2] / l, 0, -n[0] / l],
      b = [n[1] * a[2] - 0, n[2] * a[0] - n[0] * a[2], -n[1] * a[0]],
      C = [];
    for (const x of [0, X]) for (const y of [-1, this.cime]) for (const z of [0, Z]) C.push([x, y, z]);
    const m = [a, b, n].map((q) => {
        const v = C.map((p) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]);
        return [Math.min(...v), Math.max(...v)];
      }),
      E = m.map(([p, q]) => [2 / (q - p), -(p + q) / (q - p)]);
    E[2] = [-E[2][0], -E[2][1]];
    return (this._s = new Float32Array(
      [0, 1, 2]
        .flatMap((i) => [a[i] * E[0][0], b[i] * E[1][0], n[i] * E[2][0], 0])
        .concat([E[0][1], E[1][1], E[2][1], 1]),
    ));
  }
  modeles(v, pr, VP, cam, o) {
    const gl = this.gl,
      { p, u } = pr;
    if (cam) this.trie(v, cam);
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform2f(u.uL, ...this.L);
    this.lie(0, gl.TEXTURE_2D, v.H, u.uH);
    this.lie(1, gl.TEXTURE_2D, this.tH0, u.uH0);
    this.lie(2, gl.TEXTURE_2D, this.tMat, u.uMat);
    this.lie(3, gl.TEXTURE_2D_ARRAY, this.tTex, u.uTex);
    gl.uniform1f(u.uTemps, this.temps);
    if (cam) {
      this.lie(6, gl.TEXTURE_2D_ARRAY, this.tRoc || this.tTex, u.uRoc);
      const b = o.pinceau;
      gl.uniform4f(u.uPinceau, b ? b.x : 0, b ? b.z : 0, b ? b.r : 0, 0);
      gl.uniform3f(u.uPinceauC, ...(b?.c || [1, 0.78, 0.32]));
      gl.uniform4f(u.uFantome, ...(o.fantome || [0, 0, 0, 0]));
      gl.uniform4f(u.uRase, ...(o.rase || [0, 0, 0, 0]));
      this.lie(4, gl.TEXTURE_2D, v.O, u.uOmbre);
      this.lie(5, gl.TEXTURE_2D, v.mega, u.uMega);
      this.lie(10, gl.TEXTURE_2D, this.blanc(v), u.uBlanc);
      gl.uniformMatrix4fv(u.uSol, false, this.vpSoleil());
      gl.uniform3f(u.uOeil, ...cam.oeil);
      gl.uniform1f(u.uBrume, o.brume ?? 1);
      gl.uniform1f(u.uNeige, this.sc.royaume ? this.sc.neige : 99);
      gl.uniform1f(u.uA2C, 1);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }
    const plats = cam ? v.lots.inst.l.filter((l) => l.plat && l.vus) : [];
    for (const q of ["inst", "arb"])
      if (q === "inst" || !o.sansArbres) {
        if (cam) gl.uniform1f(u.uPlante, q === "arb" ? 1 : 0);
        for (const l of v.lots[q].l) {
          if (l.plat || (cam && o.loin > 0.5 && l.ville) || (!cam && (l.eau || !l.i)) || (cam && !l.vus)) continue;
          gl.uniform1i(u.uM0, l.m0);
          gl.bindVertexArray(cam ? l.w : l.v);
          gl.drawElementsInstanced(gl.TRIANGLES, l.n, gl.UNSIGNED_INT, l.d, cam ? l.vus : l.i);
        }
      }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (plats.length) {
      gl.uniform1f(u.uPlante, 0);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -4);
      for (const l of plats) {
        gl.uniform1i(u.uM0, l.m0);
        gl.bindVertexArray(l.w);
        gl.drawElementsInstanced(gl.TRIANGLES, l.n, gl.UNSIGNED_INT, l.d, l.vus);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    } // the marks lie on the ground like paint
  }
  terrain(v, pr, VP) {
    const gl = this.gl,
      { p, u } = pr;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform2f(u.uL, ...this.L);
    gl.uniform2i(u.uN, this.nx, this.nz);
    this.lie(0, gl.TEXTURE_2D, v.H, u.uH);
    return u;
  }
  ombres(v) {
    const gl = this.gl,
      VP = this.vpSoleil();
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.fO);
    gl.viewport(0, 0, 4096, 4096);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    this.terrain(v, this.p.solO, VP);
    gl.bindVertexArray(this.vSol);
    gl.drawElements(gl.TRIANGLES, this.nSol, gl.UNSIGNED_INT, 0);
    this.modeles(v, this.p.modO, VP, null, {});
    gl.disable(gl.POLYGON_OFFSET_FILL);
    v.ombre = false;
    v.dOmbre = performance.now();
  }
  /** the light everything is seen in : a name of LUMIERES, or a light of one's own */
  eclaire(n) {
    const q = LUMIERES[n] || n;
    if (this.lum === q) return;
    this.lum = q;
    const gl = this.gl;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.bLum);
    gl.bufferData(
      gl.UNIFORM_BUFFER,
      new Float32Array(
        [
          ...q.soleil,
          ...q.ciel,
          q.brume,
          q.loin,
          q.leve,
          q.ton || [0.018, 0.04, 0.05, 0.8],
          q.fin || [1, 0, 0, 1.4],
          q.eclat || [1, 1, 1],
        ].flatMap((l) => [...l, 0, 0].slice(0, 4)),
      ),
      gl.DYNAMIC_DRAW,
    );
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.bLum);
  }
  /** draws one map into the current target ; o : {jeu, relief, brume, sansArbres, pinceau, lignes, ciseaux} */
  dessine(v, cam, L, H, cible = null, o = {}) {
    const gl = this.gl;
    this.synchro(v);
    if (this.pousse > performance.now()) v.ombre = true;
    if (v.ombre && (!o.vite || performance.now() - (v.dOmbre || 0) > 90)) this.ombres(v);
    const c = this.camera(cam, L / H, cam.y ?? v.carte.haut(borne(cam.x, 0, v.carte.LX), borne(cam.z, 0, v.carte.LZ)));
    v.cam = c;
    gl.bindFramebuffer(gl.FRAMEBUFFER, cible);
    gl.viewport(0, 0, L, H);
    if (o.ciseaux) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(...o.ciseaux);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    {
      let l = o.lumiere || "game";
      if (l === "game") l = lumiereEn(v.carte, cam.x, cam.z);
      this.eclaire(this.sc.royaume && typeof l === "string" ? "chart" : l);
    }
    gl.clearColor(...(o.fond || this.lum.fond), 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const u = this.terrain(v, this.p.sol, c.VP),
      e = v.carte.cl;
    this.lie(2, gl.TEXTURE_2D, v.T, u.uT);
    this.lie(3, gl.TEXTURE_2D, v.R, u.uR);
    this.lie(4, gl.TEXTURE_2D, v.O, u.uOmbre);
    this.lie(5, gl.TEXTURE_2D, v.mega, u.uMega);
    this.lie(8, gl.TEXTURE_2D, this.tRub || null, u.uRuban);
    this.lie(
      9,
      gl.TEXTURE_2D,
      v.K ||
        (this.tGris ||= this.tex(gl.TEXTURE_2D, (g) => {
          g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, 1, 1);
          g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
          this.net(g.TEXTURE_2D, g.LINEAR);
        })),
      u.uTeinte,
    );
    this.lie(10, gl.TEXTURE_2D, this.blanc(v), u.uBlanc);
    gl.uniform1f(u.uNg, ligneDeNeige(v.carte));
    this.voile(v, o.voile, u);
    gl.uniform1f(u.uRub, this.tRub ? 1 : 0);
    gl.uniformMatrix4fv(u.uSol, false, this.vpSoleil());
    gl.uniform3f(u.uOeil, ...c.oeil);
    gl.uniform1f(u.uBrume, o.brume ?? 1);
    gl.uniform1f(u.uJeu, o.jeu || 0);
    gl.uniform1f(u.uRelief, o.relief || 0);
    gl.uniform1f(u.uPente, o.pente || 0);
    gl.uniform1f(u.uReg, o.regions || 0);
    gl.uniform2ui(u.uRegS, o.region || 0, 0);
    this.lie(6, gl.TEXTURE_2D, v.P, u.uP);
    if (o.regions && v.regions !== v.carte.regions) {
      v.regions = v.carte.regions;
      const t = new Uint8Array(262144);
      const P = [...new Set(v.regions.map((r) => r.province || r.id))];
      for (const [id, q] of teintes(v.carte))
        t.set(
          [
            ...q.map((x) => (x * 255) | 0),
            1 + (P.indexOf(((r) => r.province || r.id)(v.regions.find((r) => r.id === id))) % 254),
          ],
          id * 4,
        );
      gl.bindTexture(gl.TEXTURE_2D, v.PT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, t);
    }
    this.lie(0, gl.TEXTURE_2D, v.H, u.uH);
    /* making a texture above takes the place of the heights */ this.lie(7, gl.TEXTURE_2D, v.PT, u.uPT);
    gl.uniform4ui(u.uClos, e.infranchissable, e.montagne, e.foret_infranchissable, e.bois_infranchissable);
    gl.uniform4ui(u.uClos2, e.riviere_infranchissable, e.lac, e.mer, e.vallee_ou_passe);
    gl.uniform1ui(u.uGue, e.riviere);
    gl.uniform1ui(u.uFleuve, e.fleuve_navigable ?? 255);
    gl.uniform4f(u.uRase, ...(o.rase || [0, 0, 0, 0]));
    gl.uniform1ui(u.uEther, e.ether ?? 255);
    const tr = this.sc.travail,
      [tW, tH] = this.sc.hex,
      travail = tr
        ? [
            tr[0] <= 0 ? -999 : tr[0] * this.sc.UX,
            tr[3] >= tH ? -999 : (tH - tr[3]) * this.sc.UZ,
            tr[1] >= tW ? 9e3 : tr[1] * this.sc.UX,
            tr[2] <= 0 ? 9e3 : (tH - tr[2]) * this.sc.UZ,
          ]
        : [0, 0, 0, 0];
    gl.uniform4f(u.uTravail, ...travail);
    gl.uniform4ui(u.uBois, e.bois, e.foret_dense, e.foret_infranchissable, e.bois_infranchissable);
    gl.uniform1f(u.uPas, this.sc.royaume ? this.L[0] / this.sc.relief[0] : 0.125);
    gl.uniform1f(u.uRoy, this.sc.royaume ? 1 : 0);
    gl.uniform1f(u.uTemps, this.temps);
    const b = o.pinceau;
    gl.uniform4f(u.uPinceau, b ? b.x : 0, b ? b.z : 0, b ? b.r : 0, b?.actif ? 1 : 0);
    gl.uniform3f(u.uPinceauC, ...(b?.c || [1, 0.78, 0.32]));
    gl.uniform4f(u.uPinceau2, ...(b?.p2 || [0, 0, 0, 0]));
    gl.bindVertexArray(this.vSol);
    gl.drawElements(gl.TRIANGLES, this.nSol, gl.UNSIGNED_INT, 0);
    if (v.nE) {
      const { p, u } = this.p.riv;
      gl.useProgram(p);
      gl.uniform4f(u.uRase, ...(o.rase || [0, 0, 0, 0]));
      gl.uniformMatrix4fv(u.uVP, false, c.VP);
      gl.uniform2f(u.uL, ...this.L);
      this.lie(0, gl.TEXTURE_2D, v.H, u.uH);
      if (!this.sc.royaume) {
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      }
      gl.uniform1f(u.uTemps, this.temps);
      this.lie(4, gl.TEXTURE_2D, v.O, u.uOmbre);
      gl.uniformMatrix4fv(u.uSol, false, this.vpSoleil());
      gl.uniform3f(u.uOeil, ...c.oeil);
      gl.uniform1f(u.uBrume, o.brume ?? 1);
      gl.uniform1f(u.uRoy, this.sc.royaume ? 1 : 0);
      gl.uniform4f(u.uTravail, ...travail);
      gl.bindVertexArray(v.vE);
      if (this.sc.royaume) {
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(-3, -900);
      }
      gl.drawArrays(gl.TRIANGLES, 0, v.nE);
      gl.disable(gl.BLEND);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    this.modeles(v, this.p.mod, c.VP, c, o);
    this.flammes(v, c, o.jeu || o.propre);
    if (o.loin > 0) this.reperes(v, c, o.loin);
    if (o.apercu) this.fantome(v, c, o.apercu);
    for (const l of o.lignes || []) this.ligne(v.carte, c, l);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
  }
  /** the painted snow, or a single point that says "as the height" */
  blanc(v) {
    return (
      v?.N ||
      (this.tSans ||= this.tex(this.gl.TEXTURE_2D, (g) => {
        g.texStorage2D(g.TEXTURE_2D, 1, g.R8, 1, 1);
        g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
        g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 1, 1, g.RED, g.UNSIGNED_BYTE, new Uint8Array([128]));
        this.net(g.TEXTURE_2D, g.LINEAR);
      }))
    );
  }
  /** the colours of a rule of the land over the ground. Worked out again when the map has changed ; on a very large map, four times a second at most */
  voile(v, what, u) {
    const gl = this.gl;
    if (
      what &&
      (v.quel !== what || v.vuV !== (v.nV || 0)) &&
      !(
        v.quel === what &&
        v.carte.W * v.carte.H > 2e5 &&
        performance.now() - v.leV < 250 &&
        (this.pousse = performance.now() + 260)
      )
    ) {
      const q = voile(v.carte, what);
      if (!v.voile || v.tV !== q.w * 8 + q.hex) {
        if (v.voile) gl.deleteTexture(v.voile);
        v.voile = this.tex(gl.TEXTURE_2D, (g) => {
          g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, q.w, q.h);
          this.net(g.TEXTURE_2D, q.hex ? g.NEAREST : g.LINEAR);
        });
        v.tV = q.w * 8 + q.hex;
      }
      gl.bindTexture(gl.TEXTURE_2D, v.voile);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, q.w, q.h, gl.RGBA, gl.UNSIGNED_BYTE, q.a);
      v.quel = what;
      v.vuV = v.nV || 0;
      v.leV = performance.now();
      v.hexV = q.hex;
    }
    this.lie(11, gl.TEXTURE_2D, what ? v.voile : this.blanc(v), u.uVoile);
    gl.uniform1f(u.uVq, what ? 1 + v.hexV : 0);
  }
  /** the small castles of a kingdom seen from afar */
  reperes(v, c, k) {
    const gl = this.gl,
      V = v.carte.villes,
      qui = (w) =>
        ({
          DWARFS: "dwarfs",
          WOODELVES: "woodelves",
          GREENSKINS: "greenskins",
          HIGH_ELVES: "highelves",
          EMPIRE: "empire",
        })[w.peuple ? "" : w.arbres] ||
        w.peuple ||
        "bretonnia",
      TOIT = { greenskins: [0.42, 0.05, 0.03], highelves: [0.05, 0.16, 0.42], empire: [0.36, 0.09, 0.05] },
      r = (this.vR ||= ["bretonnia", "dwarfs", "woodelves", "greenskins", "highelves", "empire"]
        .flatMap((k) => [false, true].map((g) => [k, g]))
        .map(([k, g]) => {
          const F = chateauLoin(g, k),
            a = gl.createVertexArray(),
            b = gl.createBuffer(),
            i = gl.createBuffer();
          gl.bindVertexArray(a);
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, F, gl.STATIC_DRAW);
          [
            [0, 3, 0],
            [1, 4, 12],
          ].forEach(([q, n, d]) => {
            gl.enableVertexAttribArray(q);
            gl.vertexAttribPointer(q, n, gl.FLOAT, false, 28, d);
          });
          gl.bindBuffer(gl.ARRAY_BUFFER, i);
          [
            [2, 4, 0],
            [3, 3, 16],
          ].forEach(([q, n, d]) => {
            gl.enableVertexAttribArray(q);
            gl.vertexAttribPointer(q, n, gl.FLOAT, false, 28, d);
            gl.vertexAttribDivisor(q, 1);
          });
          gl.bindVertexArray(null);
          return { a, i, n: F.length / 7, k, g };
        }));
    const { p, u } = this.p.rep;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, c.VP);
    gl.uniform1f(u.uAspect, c.aspect);
    gl.uniform1f(u.uGrand, k);
    r.forEach((q) => {
      const g = q.g,
        F = V.filter((w) => (w.rang === "majeure") === g && qui(w) === q.k).flatMap((w) => [
          w.x,
          v.carte.haut(w.x, w.z),
          w.z,
          g ? 0.074 : 0.056,
          ...(TOIT[q.k] || this.toits?.[w.pays] || [0.36, 0.115, 0.06]),
        ]);
      if (!F.length) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, q.i);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(F), gl.STREAM_DRAW);
      gl.bindVertexArray(q.a);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, q.n, F.length / 7);
    });
    gl.bindVertexArray(null);
  }
  /** a ribbon laid on the ground : {P, large, c, tirets} */
  ligne(carte, c, l) {
    if (l.P.length < 2) return;
    const gl = this.gl,
      F = [],
      n = l.P.length,
      bon = {};
    let s = 0;
    for (let i = 0; i < n; i++) {
      const a = l.P[Math.max(i - 1, 0)],
        b = l.P[Math.min(i + 1, n - 1)],
        p = l.P[i],
        tx = b[0] - a[0],
        tz = b[1] - a[1],
        k = Math.hypot(tx, tz) || 1,
        w = l.large / 2;
      if (i) s += Math.hypot(p[0] - l.P[i - 1][0], p[1] - l.P[i - 1][1]);
      for (const g of [1, -1]) {
        let x = p[0] - ((g * tz) / k) * w,
          z = p[1] + ((g * tx) / k) * w;
        if (w > 1 && bon[g] && l.P.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < w * w * 0.96)) [x, z] = bon[g];
        else bon[g] = [x, z];
        /* the inside of a tight bend never folds over */ F.push(
          x,
          Math.max(carte.haut(borne(x, 0, carte.LX), borne(z, 0, carte.LZ)), 0.3) + 0.1,
          z,
          s,
        );
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bL);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(F), gl.STREAM_DRAW);
    const { p, u } = this.p.lig;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, c.VP);
    gl.uniform4f(u.uC, ...l.c);
    gl.uniform1f(u.uTemps, l.marche ? this.temps : 0);
    gl.uniform1f(u.uTirets, l.tirets ? 1 : 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.vL);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, F.length / 4);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
  }
  /** what burns, smokes, shines or sounds : L in the picture of the game, fin the marks that only the window shows */
  poseFeux(v, L, fin = []) {
    const gl = this.gl,
      T = new Float32Array((L.length + fin.length) * 8);
    [...L, ...fin].forEach((f, i) => T.set([...f.p, f.s, f.k, ...f.c], i * 8));
    v.nF = L.length;
    v.nM = fin.length;
    if (!T.length) return;
    if (!v.bF) {
      v.bF = gl.createBuffer();
      v.vF = gl.createVertexArray();
      gl.bindVertexArray(v.vF);
      gl.bindBuffer(gl.ARRAY_BUFFER, v.bF);
      for (const [k, n, d] of [
        [0, 4, 0],
        [1, 1, 16],
        [2, 3, 20],
      ]) {
        gl.enableVertexAttribArray(k);
        gl.vertexAttribPointer(k, n, gl.FLOAT, false, 32, d);
        gl.vertexAttribDivisor(k, 1);
      }
      gl.bindVertexArray(null);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, v.bF);
    gl.bufferData(gl.ARRAY_BUFFER, T, gl.DYNAMIC_DRAW);
  }
  flammes(v, c, sans) {
    const n = v.nF + (sans ? 0 : v.nM),
      gl = this.gl;
    if (!n) return;
    const { p, u } = this.p.feu;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, c.VP);
    gl.uniform3f(u.uD, ...c.r);
    gl.uniform3f(u.uH, ...c.u);
    gl.uniform1f(u.uTemps, this.temps);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    gl.bindVertexArray(v.vF);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  /** one model alone, on a clear ground : the pictures of the library */
  vignette(m, T = 144) {
    const gl = this.gl,
      M = this.sc.modeles[m];
    if (!this.vv) {
      const E = (f, a, b, d) =>
        this.tex(gl.TEXTURE_2D, (g) => {
          g.texImage2D(g.TEXTURE_2D, 0, f, 1, 1, 0, a, b, d);
          this.net(g.TEXTURE_2D, g.NEAREST);
        });
      this.vv = {
        H: E(gl.R32F, gl.RED, gl.FLOAT, new Float32Array(1)),
        mega: E(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([118, 112, 74, 255])),
        O: E(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, new Uint32Array([4294967295])),
        lots: { inst: { b: gl.createBuffer(), b2: gl.createBuffer(), l: [] }, arb: { l: [] } },
      };
      gl.bindTexture(gl.TEXTURE_2D, this.vv.O);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    }
    const e = 4 / Math.max(M.hi[0] - M.lo[0], (M.hi[1] - M.lo[1]) * 1.25, M.hi[2] - M.lo[2]),
      c = [0, 1, 2].map((k) => (-(M.lo[k] + M.hi[k]) / 2) * e);
    this.lot(this.vv, "inst", new Map([[m, [[e, 0, 0, 0, e, 0, 0, 0, e, ...c, 3]]]]));
    const V = vie(m);
    if (V)
      this.poseFeux(
        this.vv,
        [semblant(m, [e, 0, 0, 0, e, 0, 0, 0, e], ...c)].map((f) =>
          V.t === "s"
            ? { ...f, p: [0, -1.1, 0], s: 5 }
            : V.sorte === 2
              ? { ...f, p: [0, -0.7, 0], s: 1.9 }
              : { ...f, s: f.s * 1.35, p: [0, f.p[1] * 1.35, 0] },
        ),
      );
    const n = this.sc.neige;
    this.sc.neige = 99;
    const cv = this.image(this.vv, { x: 0, z: 0, d: 3.2, h: 2, cap: 32 }, T, T, {
      seul: true,
      brume: 0,
      nuit: V && (Math.max(...V.c) < 0.45 ? "day" : "night"),
    });
    this.sc.neige = n;
    return cv;
  }
  /** a picture out of the window's own camera, 4 samples per pixel */
  image(v, cam, L, H, o = {}) {
    if (!o.seul) {
      this.synchro(v);
      if (!o.mur) {
        const t = this.temps;
        this.temps = (t || 0) + 2;
        v.ombre = true;
        try {
          return this.image(v, cam, L, H, { ...o, mur: true });
        } finally {
          this.temps = t;
          v.ombre = true;
        }
      }
    } // a still picture shows the trees grown, even when its window has no clock
    const gl = this.gl,
      f = gl.createFramebuffer(),
      c = gl.createRenderbuffer(),
      d = gl.createRenderbuffer(),
      t = gl.createTexture(),
      g = gl.createFramebuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, c);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, L, H);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, L, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    if (o.seul) {
      this.eclaire("chart");
      const q = this.camera(cam, 1, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.viewport(0, 0, L, H);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.clearColor(...(o.nuit === "night" ? [0.17, 0.15, 0.14, 1] : [0.905, 0.848, 0.712, 1]));
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (o.nuit) {
        const t = this.temps;
        this.temps = 7.3;
        this.flammes(v, q);
        this.temps = t;
      } else this.modeles(v, this.p.mod, q.VP, q, o);
      gl.bindVertexArray(null);
    } else this.dessine(v, cam, L, H, f, o);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, L, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, g);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, g);
    gl.blitFramebuffer(0, 0, L, H, 0, 0, L, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, g);
    const px = new Uint8Array(L * H * 4);
    gl.readPixels(0, 0, L, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(f);
    gl.deleteFramebuffer(g);
    gl.deleteRenderbuffer(c);
    gl.deleteRenderbuffer(d);
    gl.deleteTexture(t);
    const cv = document.createElement("canvas");
    cv.width = L;
    cv.height = H;
    const x = cv.getContext("2d"),
      im = x.createImageData(L, H);
    for (let j = 0; j < H; j++) im.data.set(px.subarray((H - 1 - j) * L * 4, (H - j) * L * 4), j * L * 4);
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    x.putImageData(im, 0, 0);
    return cv;
  }
  projette(c, x, y, z) {
    const m = c.VP,
      w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return w <= 0.05
      ? null
      : [
          ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5,
          0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5,
          w,
        ];
  }
  rayon(c, u, v) {
    const a = (2 * u - 1) * c.t * c.aspect,
      b = (1 - 2 * v) * c.t,
      d = [0, 1, 2].map((i) => c.f[i] + c.r[i] * a + c.u[i] * b),
      l = Math.hypot(...d);
    return d.map((q) => q / l);
  }
  /** where the pointer touches the ground */
  touche(v, u, w) {
    const c = v.cam;
    if (!c) return null;
    const d = this.rayon(c, u, w),
      o = c.oeil,
      K = v.carte;
    let t = 0,
      pas;
    for (let i = 0; i < 900; i++) {
      const x = o[0] + d[0] * t,
        y = o[1] + d[1] * t,
        z = o[2] + d[2] * t,
        in_ = x >= 0 && z >= 0 && x <= K.LX && z <= K.LZ,
        h = in_ ? K.haut(x, z) : 0,
        e = y - h;
      if (e < 0.01 && t > 0) {
        let a = t - pas,
          b = t;
        for (let k = 0; k < 14; k++) {
          const m = (a + b) / 2,
            X = o[0] + d[0] * m,
            Z = o[2] + d[2] * m;
          o[1] + d[1] * m - (X >= 0 && Z >= 0 && X <= K.LX && Z <= K.LZ ? K.haut(X, Z) : 0) < 0 ? (b = m) : (a = m);
        }
        const X = o[0] + d[0] * b,
          Z = o[2] + d[2] * b;
        return X >= 0 && Z >= 0 && X <= K.LX && Z <= K.LZ ? [X, Z] : null;
      }
      pas = Math.max(e * 0.35, 0.06);
      t += pas;
      if (t > this.portee) return null;
    }
    return null;
  }
  /** the object under the pointer : boxes first, nearest wins */
  objet(v, u, w) {
    const c = v.cam,
      d = this.rayon(c, u, w),
      o = c.oeil,
      K = v.carte,
      sol = this.touche(v, u, w),
      tS = sol ? Math.hypot(sol[0] - o[0], K.haut(...sol) - o[1], sol[1] - o[2]) : 1e9;
    let m = null,
      mt = tS + 1.2;
    for (const i of K.inst.values()) {
      if (i.fixe) continue;
      const b = K.sc.modeles[i.m],
        M = K.mDe(i),
        y = K.yDe(i),
        q = [o[0] - i.p[0], o[1] - y, o[2] - i.p[2]],
        pr = (a) =>
          [0, 3, 6].map((k) => {
            const l = M[k] ** 2 + M[k + 1] ** 2 + M[k + 2] ** 2;
            return (a[0] * M[k] + a[1] * M[k + 1] + a[2] * M[k + 2]) / l;
          }),
        O = pr(q),
        D = pr(d);
      let t0 = 0,
        t1 = 1e9;
      for (let k = 0; k < 3; k++) {
        const e = i.s === "mont" ? 0.22 * (b.hi[k] - b.lo[k]) * (k !== 1) : 0,
          A = (b.lo[k] + e - O[k]) / D[k],
          B = (b.hi[k] - e - O[k]) / D[k];
        t0 = Math.max(t0, Math.min(A, B));
        t1 = Math.min(t1, Math.max(A, B));
      }
      if (t0 < t1 && t0 < mt) {
        mt = t0;
        m = i;
      }
    }
    return m;
  }
}
