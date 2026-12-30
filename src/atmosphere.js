import * as T from 'three'

const airHash = `
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}`

// Colours below are authored in display space. All passes share the same
// aerial perspective, including the reflected view.
const air = `
uniform float time, evening, biome, mirrorPass;
uniform vec3 mist;
uniform vec3 sun,keyLight;
${airHash}
float field(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){
  mat2 m=mat2(1.7,1.2,-1.2,1.7);
  p=p*4.1+vec2(9.72,6.31);
  float n=field(p)*.56;
  p=m*p; n+=field(p)*.27;
  p=m*p; return n+field(p)*.17;
}
float glow(vec3 d){return exp(-3.8*length(d-sun));}
vec3 haze(vec3 d){
  return mix(vec3(.71,.80,.82),vec3(1.09,.94,.72),glow(d));
}
vec3 aerial(vec3 c,vec3 world){
  vec3 v=world-cameraPosition;
  float dist=length(v);
  vec3 d=v/dist;
  float humid=exp(-max(0.,world.y)*.019);
  float mist=.38+.52*field(world.xz*.0023+time*.002);
  float depth=dist*(.00022 + .00128*humid*mist);
  depth+=.095*mist*smoothstep(40.,260.,dist);
  if(biome==4.)depth+=dist*.009;
  vec3 fog=mix(vec3(.62,.705,.75),haze(d),.43);
  c=mix(c,fog,1.-exp(-depth));
  c+=vec3(.20,.142,.08)*pow(glow(d),1.9)*smoothstep(30.,820.,dist);
  return c;
}
vec3 finish(vec3 c){
  c=(c-.36)*1.08+.345;
  vec3 highlight=max(c-.75,vec3(0.));
  c=min(c,vec3(.75))+.255*(1.-exp(-highlight*3.92));
  vec3 night=c*vec3(.30,.42,.54)+vec3(.016,.03,.045);
  night+=vec3(.10,.07,.045)*pow(max(0.,c.r),4.);
  return mix(c,night,evening)+(hash(gl_FragCoord.xy)-.5)*.007;
}
float vapour(vec3 p){
  float z=floor(p.z);
  vec2 offset=vec2(17.,43.);
  return mix(field(p.xy+offset*z),field(p.xy+offset*(z+1.)),smoothstep(0.,1.,fract(p.z)));
}
// Integrate a moving fog bank in camera space. Both landscapes see the
// same illuminated volume at the crossover, regardless of their yaw or sun.
vec3 throughMist(vec3 scene){
  if(mist.x<=0.||mirrorPass!=0.)return scene;
  vec3 v=mat3(viewMatrix)*(world-cameraPosition);
  float distanceToEye=length(v);
  vec3 ray=v/distanceToEye;
  vec3 wind=vec3(mist.z*4.7-mist.y*.57,.08*mist.y,-1.37*mist.y);
  vec3 stepRay=ray*vec3(.27,.51,.23);
  float nearBank=vapour(wind+stepRay*2.4);
  float middle=vapour(wind+stepRay*5.6+nearBank*.62);
  float farBank=vapour(wind+stepRay*10.5+middle*.84);
  vec3 curl=vec3(middle,nearBank,farBank);
  float wisps=vapour(1.7*wind+stepRay*21.+curl*2.4)-.5;
  wisps+=.45*(vapour(2.1*wind+stepRay*49.+curl*3.7+wisps)-.5);
  float billow=.42*nearBank+.34*middle+.24*farBank+.4*wisps;
  float path=1.-exp(-distanceToEye*.115);
  float depth=mist.x*mist.x*(.38+3.8*path)*(.48+billow);
  float immersed=smoothstep(.76,.98,mist.x);
  float transmission=exp(-depth)*(1.-immersed);
  float light=exp(-2.7*length(ray-vec3(-.29,.26,-.92)));
  vec3 scatter=mix(vec3(.43,.53,.56),vec3(.78,.84,.85),.42+ray.y*.54+billow*.31);
  scatter+=vec3(.19,.135,.07)*light+.12*(middle-farBank)+.052*wisps;
  return mix(finish(scatter),scene,transmission);
}`

const waves=`
uniform vec2 impact;
uniform float hitTime;
// Advect irregular wind fields. Return height and the analytic world-space
// gradient, so the mesh and the specular response share the same crests.
vec3 windSea(vec2 p,vec2 drift,vec2 along,vec2 across){
  vec2 q=vec2(dot(p,along),dot(p,across))+drift;
  vec2 i=floor(q),f=fract(q),s=f*f*(3.-2.*f),ds=6.*f*(1.-f);
  float a=hash(i),b=hash(i+vec2(1.,0.)),c=hash(i+vec2(0.,1.)),d=hash(i+1.);
  vec2 slope=ds*vec2(mix(b-a,d-c,s.y),mix(c-a,d-b,s.x));
  return vec3(mix(mix(a,b,s.x),mix(c,d,s.x),s.y)-.5,along*slope.x+across*slope.y);
}
vec3 swell(vec2 p,float t){
  vec3 w=.068*windSea(p,vec2(.068,-.61)*t,vec2(.27,-.064),vec2(.19,.87))
        +.031*windSea(p,vec2(-.13,-.79)*t,vec2(.64,.17),vec2(-.51,1.68));
  vec2 v=p-impact;
  float age=t-hitTime,r=length(v)-age*2.35;
  if(age>=0.&&age<5.)w+=vec3(sin(15.*r),v/max(.01,length(v))*15.*cos(15.*r))*.054*exp(-abs(r)*1.9-age*1.32);
  return w;
}`

const vertex = `
varying vec3 world, norm;
varying vec3 tint;
uniform float time;
#ifdef ALPINE
  attribute float exposure;
#endif
#ifdef LIQUID
    ${airHash}
  ${waves}
#endif
void main(){
  vec3 p=position;
  vec3 n=normal;
  tint=vec3(1.);
  #ifdef USE_COLOR
    tint=color;
  #endif
  #ifdef ALPINE
    tint=vec3(exposure);
  #endif
  #ifdef USE_INSTANCING
    p=(instanceMatrix*vec4(p,1.)).xyz;
    n=mat3(instanceMatrix)*(n/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
  #endif
  #ifdef USE_INSTANCING_COLOR
    tint*=instanceColor;
  #endif
  world=(modelMatrix*vec4(p,1.)).xyz;
  norm=normalize(mat3(modelMatrix)*n);
  #ifdef LIQUID
    vec3 w=swell(world.xz,time);
    world.y+=w.x;
    norm=vec3(-w.y,1.,-w.z);
  #endif
  #ifdef SWAY
    world.x+=max(0.,position.y)*(.023*sin(time*1.6+world.z*.4)+.014*sin(world.x*1.8+time*3.));
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

const sky = `
void main(){
  vec3 d=normalize(world-cameraPosition);
  float light=glow(d);
  float h=max(d.y,0.);
  vec3 blue=mix(haze(d),vec3(.16,.36,.49),1.-exp(-h*4.25));
  blue+=vec3(.26,.165,.063)*light;
  vec2 p=d.xz/(.065+h)*.079;
  p.x+=time*.00067;
  vec2 warp=vec2(cloud(p*.83),cloud(p.yx+1.2));
  p+=warp*.049;
  float mass=.62*cloud(p)+.24*cloud(3.4*p)+.1*cloud(12.*p)+.04*cloud(39.*p);
  float back=cloud(p+vec2(-.009,.007));
  float cover=smoothstep(.435,.677,mass)*smoothstep(.014,.18,h);
  vec3 cloudLight=mix(vec3(1.,.99,.96),vec3(.52,.61,.66),smoothstep(.45,.93,.4*mass+.6*back));
  cloudLight+=light*vec3(.34,.23,.102);
  vec3 c=mix(blue,cloudLight,cover);
  c+=vec3(1.,.83,.56)*(.27*pow(light,8.)+1.2*smoothstep(.941,.954,light));
  gl_FragColor=vec4(throughMist(finish(c)),1.);
}`

const glacier = `
void main(){
  vec2 p=world.xz+vec2(.33,1.46)*world.y;
  float gullies=cloud(p*.006);
  float facets=field(p*.24)-.5;
  vec3 n=normalize(norm+.31*vec3(facets,gullies-.5,field(p*.11)-.5));
  float l=.11+.78*tint.x*max(0.,dot(n,keyLight));
  vec3 shade=vec3(.105,.141,.177);
  vec3 stone=shade+vec3(.61,.54,.446)*l;
  vec3 snow=vec3(.455,.537,.613)+vec3(.71,.605,.466)*l;
  float altitude=world.y+(biome==5.?180.:0.);
  float line=n.y+(altitude-405.)*.00148+(gullies-.5)*.32;
  vec3 c=mix(stone,snow,smoothstep(.65,.82,line)*smoothstep(228.,380.,altitude));
  gl_FragColor=vec4(throughMist(finish(aerial(c,world))),1.);
}`

const surface = `
uniform sampler2D shadowField;
uniform mat4 shadowTransform;
float shadow(vec3 p){
  vec3 s=(shadowTransform*vec4(p,1.)).xyz*.5+.5;
  float edge=max(abs(s.x-.5),abs(s.y-.5));
  if(edge>=.495||s.z>1.||s.z<0.)return 1.;
  vec2 px=1./vec2(textureSize(shadowField,0));
  float light=0.;
  for(int x=0;x<2;x++)for(int y=0;y<2;y++){
    light+=step(s.z-.00038,texture2D(shadowField,s.xy+(vec2(x,y)-.5)*px).r)*.25;
  }
  return mix(light,1.,smoothstep(.43,.495,edge));
}
// Differentiate a metric height, not a screen-space colour. Fade the
// finest relief before it becomes smaller than the pixel footprint.
vec3 perturb(vec3 n,float height){
  vec3 x=dFdx(world),y=dFdy(world),a=cross(y,n),b=cross(n,x);
  float det=dot(x,a);
  vec3 slope=(a*dFdx(height)+b*dFdy(height))*sign(det)/max(1e-10,abs(det));
  return normalize(n-slope/(1.+length(slope)));
}
float glint(vec3 n,vec3 v,float roughness){
  vec3 h=normalize(keyLight+v);
  float a=roughness*roughness,b=max(0.,dot(h,n));
  float d=1.+b*b*(a*a-1.);
  return min(1.,a*a*.036/(d*d))*max(0.,dot(n,keyLight));
}
void main(){
  if(mirrorPass>.5&&world.y<-.005)discard;
  if(mirrorPass<-.5&&world.y>.038)discard;
  vec3 n=normalize(norm);
  vec3 v=normalize(cameraPosition-world);
  float occ=shadow(world+n*.012);
  vec3 c;
  #ifdef NEEDLES
    float facing=abs(dot(n,keyLight));
    float scatter=pow(max(0.,dot(-keyLight,v)),3.);
    c=tint*(vec3(.59,.68,.73)+vec3(1.04,.95,.73)*(.14+facing*.84+scatter*.32)*occ);
    c+=.064*pow(1.-abs(dot(n,v)),4.)*occ*vec3(.87,.92,.78);
  #else
    vec2 p=world.xz+world.y*vec2(.61,-.84);
    float patchiness=cloud(p*.19);
    float bed=world.y+.13*world.x-.11*world.z+.1*patchiness;
    float layers=field(vec2(p.x*.86,bed*17.));
    float chip=field(p*29.+world.y*13.);
    float grit=field((world.xy-world.z*vec2(.81,.24))*153.);
    float footprint=max(length(dFdx(world)),length(dFdy(world)));
    float fine=1.-smoothstep(.003,.019,footprint);
    float coarse=1.-smoothstep(.031,.18,footprint);
    float relief=layers*.009+chip*.007*coarse+grit*.0017*fine;
    float dry=smoothstep(.01,.59,world.y+.19*(layers-.5));
    float green=smoothstep(.55,.92,n.y+.52*(field(world.xz*.58)-.48))*dry;
    #ifdef BLOCK
      green*=.12;
    #elif defined(SHALE)
      green*=.23;
    #endif
    if(biome==1.||biome==3.)green*=.14;
    float variation=1.+.28*(layers-.5)+.45*(patchiness-.5)+.23*(chip-.5)*coarse+.24*(grit-.5)*fine;
    vec3 moss=mix(vec3(.172,.202,.155),vec3(.354,.377,.281),patchiness);
    vec3 albedo=mix(vec3(.397,.404,.398),moss,green)*variation*tint;
    #ifdef HEADLAND
      float ledge=cloud(vec2(world.x*.002+world.z*.001,world.y*.009));
      float soil=smoothstep(.46,.94,n.y)*dry*(1.-smoothstep(32.,148.,world.y));
      albedo=mix(vec3(.313,.327,.337),vec3(.223,.256,.208),soil)*(.83+.32*ledge);
      relief*=coarse;
    #endif
    float roughness=mix(.19,.56+.26*chip,dry);
    float snowy=0.;
    #ifdef ICE
      albedo=vec3(.55,.76,.79)*(.8+.32*layers)*tint;
      roughness=.31;
    #endif
    #ifdef SNOW
      snowy=1.;
    #endif
    if(biome==5.)snowy=smoothstep(.42,.76,n.y+(layers-.5)*.33)*dry;
    albedo=mix(albedo,vec3(.965,.983,1.)*(.93+.1*chip),snowy);
    if(biome==3.)albedo*=vec3(1.12,1.02,.89)*(.82+.27*field(vec2(p.x*.06,bed*1.8)));
    n=perturb(n,relief*mix(1.,.23,snowy));
    float f=max(0.,dot(n,keyLight));
    float shade=.8+.2*field(world.xz*.048);
    vec3 ambient=vec3(.47,.55,.64)*(.79+.21*n.y)*(.83+.17*occ);
    if(biome==3.)ambient+=vec3(.154,.129,.106)*(1.-f);
    if(biome==4.)ambient+=vec3(.098,.133,.122);
    c=albedo*(ambient+vec3(1.25,1.16,.94)*f*occ*shade*(1.-.33*snowy))*(.59+.41*dry);
    float fresnel=.04+.44*pow(1.-abs(dot(n,v)),4.);
    c+=glint(n,v,roughness)*occ*(.64-.41*dry)+vec3(.59,.73,.79)*fresnel*(1.-roughness);
  #endif
  gl_FragColor=vec4(throughMist(finish(aerial(c,world))),mirrorPass<-.5?clamp(1.+world.y*.31,0.,1.):1.);
}`

const lake = `
uniform sampler2D reflected,refracted;
uniform vec2 resolution;
${waves}
void main(){
  vec3 v=world-cameraPosition;
  vec3 d=normalize(v);
  vec2 p=world.xz;
  float breeze=cloud(p*.021+time*.002);
  float fade=1.-smoothstep(13.,166.,length(v));
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  vec2 q=p+.31*vec2(field(p*.38+time*.044),field(p*.17-time*.069));
  vec2 chop=windSea(q,vec2(.24,-1.82)*time,vec2(1.21,-.28),vec2(1.63,5.7)).yz;
  vec2 capillary=windSea(q,vec2(-.63,-2.67)*time,vec2(3.86,1.93),vec2(-4.8,13.1)).yz;
  vec2 slope=norm.xz*(1.-smoothstep(.16,1.2,footprint));
  slope-=.016*chop*(1.-smoothstep(.054,.32,footprint));
  slope-=.006*capillary*(1.-smoothstep(.018,.112,footprint));
  slope*=.37+.98*breeze;
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 ray=reflect(d,n);
  vec3 through=refract(d,n,1./1.333);
  vec2 shift=slope*vec2(.127,.36)*(.48+breeze)*smoothstep(0.,.17,-d.y);
  vec2 uv=gl_FragCoord.xy/resolution;
  vec3 reflectedSky=texture2D(reflected,vec2(uv.x,1.-uv.y)+shift).rgb;
  float slant=clamp(dot(-d,n),0.,1.);
  float fresnel=.058+.91*pow(1.-slant,4.65);
  vec3 deep=mix(vec3(.064,.197,.214),vec3(.165,.354,.343),breeze);
  if(biome==5.)deep+=vec3(.05,.09,.125);
  float shallow=texture2D(refracted,uv).a;
  vec4 bed=texture2D(refracted,uv-.027*(1.-shallow)*(through.xz-d.xz*.75));
  float path=(1.-bed.a)*3.23/max(.25,-through.y);
  vec3 clearWater=mix(deep,vec3(.213,.374,.346),smoothstep(.25,.97,bed.a));
  vec3 subsurface=mix(finish(clearWater),bed.rgb*vec3(.96,1.,1.),bed.a*exp(-path*vec3(1.15,.57,.43)));
  vec3 c=mix(subsurface,reflectedSky*vec3(.95,.99,1.),fresnel);
  float spec=max(0.,dot(ray,sun));
  c+=vec3(1.,.88,.68)*(pow(spec,3100.)*1.28+pow(spec,150.)*.11)*(1.-evening*.88);
  if(biome==1.)c+=vec3(.46,.485,.47)*smoothstep(.84,1.,bed.a)*smoothstep(.39,.65,field(p*vec2(9,4)+time))*fade;
  gl_FragColor=vec4(throughMist(c),1.);
}`

function waterGrid(small){
  const grid=new T.PlaneGeometry(2,2,small?100:234,small?72:172)
  const p=grid.attributes.position
  // Dense around the near shore. Only the last strips reach the horizon.
  // An odd, monotone span keeps the left half from folding over the lake.
  const span=t=>9*t+32*t**3+3600*t**23
  for(let i=0;i<p.count;i++)p.setXYZ(i,span(p.getX(i)),0,3-span((p.getY(i)+1)*.5))
  return grid
}

export function palette(kind, geometry, small) {
  const u={time:0,biome:kind,mirrorPass:0,evening:0,mist:new T.Vector3(),
    keyLight:new T.Vector3(-.94,.65,-.44).normalize(),
    sun:new T.Vector3(.085,.184,-1).normalize(), reflected:null,refracted:null,resolution:new T.Vector2(),
    impact:new T.Vector2(),hitTime:-10,shadowField:null,shadowTransform:new T.Matrix4()}
  const uniforms=Object.fromEntries(Object.entries(u).map(([key,value])=>[key,{value}]))
  const programs=new Map()
  function material(key) {
    if(programs.has(key))return programs.get(key)
    const fragment={sky,glacier,lake}[key]||surface
    const defs={}
    if(key==='fir'||key==='tuft')defs.NEEDLES=1
    if(key==='tuft')defs.SWAY=1
    if(key==='rock')defs.BLOCK=1
    if(key==='headland')defs.HEADLAND=1
    if(key==='ice')defs.ICE=1
    if(key==='snow')defs.SNOW=1
    if(key==='shale')defs.SHALE=1
    if(key==='glacier')defs.ALPINE=1
    if(key==='lake')defs.LIQUID=1
    const mat=new T.ShaderMaterial({uniforms,defines:defs,vertexShader:vertex,
      fragmentShader:'varying vec3 world,norm,tint;\n'+air+fragment,
      vertexColors:!!defs.NEEDLES, side:key==='sky'?T.BackSide:T.DoubleSide,depthWrite:key!=='sky'})
    programs.set(key,mat)
    return mat
  }
  const skybox=new T.Mesh(new T.BoxGeometry(9600,4600,9000),material('sky'))
  skybox.renderOrder=-1
  const water=new T.Mesh(waterGrid(small),material('lake'))
  water.renderOrder=2
  const ridge=geometry?new T.Mesh(geometry,material('glacier')):null
  return {material,uniforms,skybox,water,ridge}
}
