import * as T from 'three'
import {rough, random, ramp, noise} from './relief.js'

function sprays() {
  const vertices=[], colours=[]
  const triangle=(a,b,c,r,g,bv)=>{
    vertices.push(...a,...b,...c)
    colours.push(r*.79,g*.79,bv*.79,r,g,bv,r*1.12,g*1.12,bv*1.12)
  }
  function build(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colours,3))
    geo.computeVertexNormals()
    return geo
  }
  return {triangle,build}
}

function* spruce(detail,seed) {
  const {triangle,build}=sprays(), r=random(seed)
  const lean=(r()-.5)*.092, inset=.07+r()*.24
  const sides=[4,7,28][detail], scale=[1.1,1,.93][detail]
  function at(x,y,z){return [x+lean*y,y,z]}
  const rings=[1,3,18][detail]
  function bark(i,j){
    const y=j/rings,angle=i*Math.PI*2/sides+.11*y
    const radius=(.016+.008*Math.exp(-18*y))*(1-.95*y)*(1+.18*noise(i% sides,y*4))
    return at(Math.cos(angle)*radius,1.08*y-.08,Math.sin(angle)*radius)
  }
  for(let i=0;i<sides;i++)for(let j=0;j<rings;j++){
    const a=bark(i,j),b=bark(i+1,j),c=bark(i,j+1),d=bark(i+1,j+1)
    const f=.86+.29*noise(i,j*.58)
    triangle(a,c,b,.31*f,.264*f,.204*f);triangle(b,c,d,.31*f,.264*f,.204*f)
  }
  const count=[32,82,154][detail]
  for(let i=0;i<count;i++){
    const t=i/count,h=inset+(1-inset)*t,angle=i*2.4+r()*.6
    const radius=(.14+.077*r())*(1-t)**.72*scale*(.7+.3*Math.sin(t*47))+.009
    const dx=Math.cos(angle)*radius, dz=Math.sin(angle)*radius, droop=radius*(r()*.56+.08)
    const val=(.56+r()*.69)*(.8+t*.3)
    function twig(u,w,k){return at(u*dx+w*dz,h-droop*u+k,u*dz-w*dx)}
    const shoot=(a,b,c,v)=>triangle(a,b,c,.156*v,.212*v,.179*v)
    if(detail===0){
      shoot(twig(0,-.36,-.03),twig(0,.36,.095),twig(1,0,-.02),val)
      continue
    }
    if(detail===2){
      const root=twig(0,0,0),end=twig(1,0,0)
      for(const sign of [-1,1]){
        const joint=twig(.48,sign*.018,-.003)
        triangle(root,joint,twig(.5,0,.004),.25,.205,.15)
        triangle(joint,twig(.5,0,.004),end,.26,.204,.141)
      }
    }else shoot(twig(0,-.1,0),twig(0,.09,.018),twig(1,0,.007),val*.74)
    const n=detail===1?6:16
    for(let j=0;j<n;j++){
      const u=j/n, w=(j%2?1:-1)*(.12+r()*.28)*(1.2-u*.8)
      const lift=(r()-.3)*(.06-.032*t)
      const spread=detail===1?.19:.031
      shoot(twig(u,0,0),twig(u+spread,0,detail===1?.024:.004),twig(u+.24,w,lift),val)
      if(detail===2)for(let k=0;k<8;k++){
        const a=k*.114,tip=u+.24*a,up=.006+r()*.013
        const side=(k%2?1:-1)*(.05+r()*.105)*(1-a*.38)
        const b=twig(tip,w*a,lift*a),c=twig(tip+.026,w*a,lift*a+.0027)
        const peak=twig(tip+.089,w*a+side,lift*a+up)
        shoot(b,c,peak,val*(.78+.51*r()))
        if(k%3===0)shoot(b,twig(tip-.015,w*a+.013,lift*a+.002),peak,val*.86)
      }
    }
    if(detail===2&&i%35===0)yield
  }
  return build()
}

function tussock(seed,detail){
  const {triangle,build}=sprays(), r=random(seed)
  for(let j=0;j<(detail?42:19);j++){
    const a=r()*6.28,dx=Math.cos(a),dz=Math.sin(a),len=r()*.67+.3
    const x=dx*r()*.52,z=dz*r()*.52,s=r()*.48+.54
    const w=.014+r()*.023
    const p=[x,-.16,z],q=[x+w*dz,-.16,z-w*dx]
    const mid=[x+.19*dx,len*.64,z+.19*dz],m=[mid[0]+w*dz,mid[1],mid[2]-w*dx]
    const colour=j%11?[.282*s,.354*s,.246*s]:[.402*s,.394*s,.286*s]
    if(detail){
      const bend=.29+r()*.49,twist=(r()-.5)*1.5
      function edge(t,side){
        const u=x+dx*bend*t*t,v=z+dz*bend*t*t,off=w*(1-t*t)*side
        return [u+off*Math.sin(a+twist*t),-.16+len*(1.81*t-.61*t*t)+(side?0:w*.49),v-off*Math.cos(a+twist*t)]
      }
      for(const side of [-1,1])for(let k=0;k<3;k++){
        const t=k/3,l=(k+1)/3,f=.53+.59*l+(side>0?.04:0),shade=colour.map(c=>c*f)
        triangle(edge(t,side),edge(t,0),edge(l,0),...shade)
        if(k<2)triangle(edge(t,side),edge(l,side),edge(l,0),...shade)
      }
      continue
    }
    triangle(p,q,mid,...colour);triangle(q,m,mid,...colour)
    triangle(mid,m,[x+dx*.62,len,z+dz*.62],...colour)
  }
  return build()
}

function* boulder(n,seed){
  // Shared grid edges keep the stratified shell watertight. Cut two joint
  // planes across the beds so the grooves wrap over the crest and sides.
  const geometry=new T.BufferGeometry(),vertices=[],indices=[],edges=new Map()
  const r=random(4217*seed),power=2.35+r()*1.68,slant=(r()-.5)*.57
  const breaks=[-.54+r()*.31,.15+r()*.48]
  function point(i,j,k){
    const key=(i*(n+1)+j)*(n+1)+k
    if(edges.has(key))return edges.get(key)
    const id=vertices.length/3
    edges.set(key,id)
    let x=i*2/n-1,y=j*2/n-1,z=k*2/n-1
    const block=(Math.abs(x)**power+Math.abs(y)**power+Math.abs(z)**power)**(-1/power)
    x*=block;y*=block;z*=block
    const dip=.17*x+.11*z+.058*rough(x*3+seed,z*2,3)
    const bed=y+dip,fold=bed*4.6+.16*noise(1.9*x+z,y*5)
    const joint=x+.33*z+.18*y+.07*rough(y*4,z*3,3)
    const fault=Math.min(...breaks.map(b=>Math.abs(joint-b)))
    const slit=1-ramp(0,.072,fault)
    const seam=1-ramp(0,.22,Math.abs(fold-Math.round(fold)))
    const chips=rough(x*7+z*4,bed*9,4)
    const f=.94+.18*rough(seed+1.7*x-z,bed*1.34+z)+.052*chips-.083*seam-.134*slit
    const ledge=Math.min(y*f,.76+.15*x-.07*z+.08*chips-.11*slit)
    vertices.push(x*f+y*.132,ledge+slant*x+.13*z+.03*noise(fold,seed),z*f+y*.09)
    return id
  }
  for(const face of [0,n])for(const place of [(x,y)=>point(face,x,y),(x,y)=>point(y,face,x),(x,y)=>point(x,y,face)]){
    for(let y=0;y<n;y++){
      for(let x=0;x<n;x++){
        const a=place(x,y),b=place(x+1,y),c=place(x+1,y+1),d=place(x,y+1)
        if(face)indices.push(a,b,c,a,c,d)
        else indices.push(a,c,b,a,d,c)
      }
      if(y%8===7)yield
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Bin instances spatially as well as by detail so the other lookouts do
// not submit their trees and ground cover while they are off camera.
export function nursery(material, parent, small) {
  const batches=new Map(), types=new Map(), matrix=new T.Object3D()
  function add(key,level,x,y,z,w,h,d,yaw,value){
    const variation=level===2||key==='tuft'&&level?Math.abs(Math.round(x*7+z*19))%3:0
    const k=`${key}:${level}:${variation}:${Math.floor((x+19)/38)}:${Math.floor(z/90)}`
    if(!batches.has(k))batches.set(k,{key,level,variation,items:[]})
    matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.y=yaw;matrix.updateMatrix()
    batches.get(k).items.push([matrix.matrix.clone(),value])
  }
  function* plant(){
    let completed=0
    for(const {key,level,variation,items} of batches.values()){
      const id=key+level+':'+variation
      if(!types.has(id)){
        const geometry=key==='rock'||key==='ice'?yield* boulder([2,small?5:9,small?17:39][level],level+52+variation*7):
          key==='fir'?yield* spruce(level,812+level+variation*24):tussock(27+variation,level)
        types.set(id,geometry)
        yield
      }
      const group=new T.InstancedMesh(types.get(id),material(key),items.length)
      const c=new T.Color()
      for(const [i,[m,v]] of items.entries()){
        group.setMatrixAt(i,m)
        group.setColorAt(i,c.setRGB(v,v,v))
        if(i%350===349)yield
      }
      group.computeBoundingSphere()
      group.layers.enable(1)
      if(key==='rock'||key==='ice')group.layers.enable(2)
      parent.add(group)
      yield .78+.08*(++completed/batches.size)
    }
    batches.clear()
  }
  return {plant,add}
}
