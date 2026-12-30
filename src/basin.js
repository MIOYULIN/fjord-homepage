import * as T from 'three'
import {mix,rough,random,ramp,noise,nextSlice,buildSlices} from './relief.js'
import {nursery} from './grove.js'
import {palette} from './atmosphere.js'
import {hinterland} from './worlds.js'

export const stops=[
  {x:0,eye:9.2,yaw:0,pitch:-.025},
  {x:38,eye:3.2,yaw:-.33,pitch:-.038,bend:-1.26},
  {x:76,eye:4.6,yaw:.27,pitch:-.04,bend:1.15},
  {x:114,eye:6.2,yaw:-.13,pitch:-.03,bend:-.68},
  {x:152,eye:3.85,yaw:.38,pitch:-.025,bend:.98},
  {x:190,eye:8.2,yaw:-.24,pitch:-.04,bend:-.84},
]
export const visits=[null,[3.05,-.105,.14],[3.6,-.082,0],[3.8,.045,.04],[2.3,.018,-.03],[4.65,-.025,.015]]

// Uniform knots keep each station one unit apart regardless of height or angle.
const views=new T.CatmullRomCurve3(stops.map(({eye,pitch,yaw})=>new T.Vector3(eye,pitch,yaw)),false,'catmullrom')
const view=new T.Vector3()

// The camera and the less densely vegetated part of the bank follow the same bend.
function trailX(i,z){
  return i?stops[i].bend*Math.sin(-z*.32):0
}

export function pose(camera,pos,kind,travel){
  const i=Math.floor(pos),a=stops[i],b=stops[i+1]||a,f=pos-i
  const [y,p,angle]=visits[kind]||views.getPoint(pos/(stops.length-1),view)
  camera.position.set(kind?0:mix(a.x,b.x,f),y,0)
  camera.rotation.set(p,angle,0,'YXZ')
  if(travel!=null){
    const advance=2*ramp(0,1,kind?1-travel:travel)
    if(kind){
      camera.translateZ(1.45*advance)
      // Follow the steep snow bank behind the glacial lake's low resting camera.
      if(kind===5)camera.position.y+=.72*advance
    }else{
      const z=-4.8*advance
      camera.translateZ(z)
      camera.translateX(trailX(i,z))
      camera.rotation.y-=a.bend*.08*advance
      camera.rotation.x-=.034*advance
    }
  }
  camera.updateMatrixWorld()
}

function *patch(scene,mat,x0,x1,z0,z1,w,h,height,shadow=false){
  const geo=new T.PlaneGeometry(x1-x0,z1-z0,w,h)
  geo.rotateX(-Math.PI/2);geo.translate((x0+x1)/2,0,(z0+z1)/2)
  const p=geo.attributes.position
  for(let k=0;k<p.count;k++){
    p.setY(k,height(p.getX(k),p.getZ(k)))
    if(k%750===0)yield
  }
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,mat)
  if(shadow)mesh.layers.enable(1)
  if(shadow||mat.defines.HEADLAND)mesh.layers.enable(2)
  scene.add(mesh)
  yield
}

// Stagger the spurs so the silhouette opens onto a long, misty channel.
function shelf(side,j,kind){
  const depth=[118,286,540,850][j]
  const point=(side<0?[58,59,197,61]:[67,118,92,243])[j]
  const offset=side>0&&kind===0?179:0
  const center=depth*(side<0?1:1.17), width=depth*.57
  const base=(x,z)=>{
    const t=-z-center
    const edge=point+1.3*t*t/width+width*.29*rough(x*.016,z*.019)
    const d=side*(x-offset)-edge
    const h=Math.max(0,d), k=rough(x*.006,z*.006,6)
    const ledge=(.5+.36*k+.19*noise(z*.024,x*.006))*h
    const rock=Math.min(ledge+Math.min(h,45)*rough(x*.039,z*.035)*.52,depth*.35*(1.06+k))
    // Taper the exposed ends down into the lake before the mesh runs out.
    const margin=width-Math.abs(t)
    const spur=rock*ramp(0,width*(.36+.25*k),margin)-4
    const shoal=.17*(d-7)+rough(x*.092,z*.11,3)*1.28
    return mix(Math.min(shoal,margin*.24-3),spur,ramp(4,17,d))
  }
  return {base,center,width,offset,depth}
}

function *banks(env) {
  const {kind,scene,material,small,add,r}=env
  if(kind===4)return
  for(let j=3;j>=0;j--)for(const s of [-1,1]){
    if(kind===1 && (s<0 || j>1))continue
    if(kind===3)continue
    if(kind===5 && j<2)continue
    const {base,center,width,offset,depth}=shelf(s,j,kind)
    const left=s<0?-depth*2:offset,right=s<0?0:offset+depth*2
    yield* patch(scene,material('headland'),left,right,-center-width,-center+width,small?70:127,small?55:91,base)
    if(j>1||kind===5)continue
    for(let i=0;i<(small?850:2200);i++){
      const x=mix(left,right,r()),z=-center+width*(r()*2-1),y=base(x,z)
      const h=(3+r()*9)*(1-.38*ramp(33,90,y))
      if(y>.1&&y<88&&rough(x*.04,z*.04)>-.44)add('fir',0,x,y-1.2,z,h,h,h,r()*6,.62+r()*.61)
      if(i%220===0)yield
    }
  }
}

export function rim(i,x,z) {
  const d=Math.abs(x),side=x-trailX(i,z)
  let edge=i===0?3.15+d*1.14+rough(x*.14,z*.14)*1.15:11.2+rough(x*.23+i,z*.17)*1.65
  if(i===1)edge=6.6-x*.53+rough(x*.18,z*.15)*2.2
  const k=rough(x*.29+21*i,z*.28)
  const slope=i===0?1:.24+.76*ramp(.25,3.6,Math.abs(side))
  let shore=stops[i].eye-1.96+slope*(k*.85+.16*rough(x*1.7,z*2)+.042*rough(x*6,z*6)+d*.038)
  if(i===2)shore+=.19*side+.065*z
  if(i===3)shore+=ramp(1.25,3.8,side+k)*ramp(0,6,-z)*(2.5+k)
  if(i===5)shore+=ramp(.8,4.8,Math.abs(side)+k)*(1.15+.7*Math.sin(z*.57))
  const drop=shore-Math.max(0,-z-edge)*(i===0?2.1:1.36)
  const bank=mix(drop,-5,ramp(13.3,18.9,d))
  const shingle=.22*bank+.23*rough(x*.86,z*.71)+.07*rough(x*3.6,z*4.1)
  return mix(shingle,bank,ramp(.12,1.2,bank))
}

function* strand(put,ground,i,small){
  const r=random(3814+i)
  for(let j=0;j<(small?190:490);j++){
    if(j%80===0)yield
    const x=(r()-.5)*30,z=-6-r()*17,y=ground(x,z)
    if(y<-.62||y>.46)continue
    const size=.07+.58*r()**2
    put('rock',size>.35?1:0,x,z,size,size*(.31+.5*r()),size*.72,r()*6,.68+.39*r())
  }
}

function *lookouts(env){
  const {small,material,scene,add}=env
  for(const [i,stop] of stops.entries()){
    const r=random(37933+i)
    const group=new T.Group()
    group.position.x=stop.x;group.rotation.y=stop.yaw
    const ground=(x,z)=>rim(i,x,z)
    const clearing=(x,z)=>i&&Math.abs(x-trailX(i,z))<.56+.43*noise(x*1.3,z*.84)
    yield* patch(group,material(i===5?'snow':i===3?'shale':'ground'),-19,19,-25,3,small?104:204,small?82:144,ground,true)
    scene.add(group)
    const put=(key,level,x,z,w,h,d,yaw,v)=>{
      const pt=group.localToWorld(new T.Vector3(x,ground(x,z),z))
      add(key,level,pt.x,pt.y,pt.z,w,h,d,yaw,v)
    }
    yield* strand(put,ground,i,small)
    for(let j=0;j<(small?610:1590);j++){
      const x=(r()-.5)*31,z=-r()*17
      if(j%160===0)yield
      if(ground(x,z)<-.25||clearing(x,z))continue
      const rock=j%4===0||i===5
      const a=rock?.04+.68*r()**4:.06+.25*r()**2
      if(rock)put('rock',a>.42?1:0,x,z,a,a*(.4+r()*.46),a*.83,r()*6,.55+r()*.65)
      else if(rough(x*.4,z*.41)>(i===3?.19:-.18))put('tuft',0,x,z,a,a,a,r()*6,.67+r()*.51)
    }
    if(i!==5)for(let j=0;j<(small?380:1180);j++){
      if(j%100===0)yield
      const x=(r()-.5)*16,z=-1-r()*9
      if(clearing(x,z)||ground(x,z)<.1)continue
      const patch=rough(x*.61,z*.55)
      if(patch<(i===3?.29:i===2?-.42:-.16))continue
      const h=.07+.26*r()*(.71+patch*.53)
      put('tuft',!small&&z>-6?1:0,x,z,h*1.67,h,h*1.45,r()*6,.79+r()*.35)
    }
    const stand=i===0?[[6.7,-10,6.25],[8.7,-11.6,5.45],[9,-13,4.4],[-9.5,-12,5.2],[-8.8,-13,4.15]]:
      [[],[[-8,-10,6]],[[5.8,-10,7],[-7,-10,7.4]],[[7,-11,5]],[[3.6,-8,8],[-3.1,-9.5,9],[-4.1,-6.7,6.4]],[]][i]
    for(const [x,z,h] of stand)put('fir',2,x,z,h,h,h,r()*6,1.09)
    for(let j=0;j<(i===4?175:27);j++){
      const x=(j%2?1:-1)*(5+r()*11), z=-6-r()*9
      if(ground(x,z)<0||i===5||i===1)continue
      const h=1.25+r()*(i===4?10:3.1)
      put('fir',1,x,z,h,h,h,r()*6,.66+r()*.41)
    }
    for(const s of [-1,1]){
      for(let j=0;j<12;j++){
        const a=(.36+r()**1.3)*(i===3?1.58:i===2?.52:1)
        const x=s*(i===0?3.1+r()*3:2.95+r()*4.5), z=-3-r()*7
        if(ground(x,z)<0)continue
        put('rock',a>.76&&z>-9?2:1,x,z,a,a*(.42+r()*.4),a*.81,r()*6,.69+r()*.44)
      }
    }
    if(!i)for(const [x,z,a] of [[-1.69,-3.76,.85],[1.99,-4.38,1.04],[2.91,-4.96,.56],[-2.71,-4.13,.42]]){
      put('rock',2,x,z,a,.62*a,.86*a,r()*6,.91)
    }
    env.plots.push(group)
    yield .49+.27*env.plots.length/stops.length
  }
}

function *build(env){
  yield* banks(env)
  yield 'station'
  if(!env.kind)yield* lookouts(env)
  else yield* hinterland(env,patch)
  yield 'vegetation'
  yield* env.plant()
}

export async function landscape(kind,geometry,small,update){
  const scene=new T.Scene()
  const env={scene,kind,plots:[],small,r:random(3179+kind),...palette(kind,geometry,small)}
  const {skybox,water,ridge,material}=env
  scene.add(skybox,water)
  if(ridge)scene.add(ridge)
  Object.assign(env,nursery(material,scene,small))
  update(.26,'terrain')
  await buildSlices(build(env),phase=>{
    if(typeof phase==='number')update(phase,phase>.78?'vegetation':'station')
    else update(phase==='station'?.49:.78,phase)
  })
  update(.86,'shadow')
  await nextSlice()
  return env
}
