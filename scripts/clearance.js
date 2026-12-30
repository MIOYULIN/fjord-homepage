import assert from 'node:assert/strict'
import * as T from 'three'
import {landscape,pose,stops} from '../src/basin.js'
import {mountains} from '../src/range.js'

function checkCameraPath(){
  const camera=new T.PerspectiveCamera(),steps=100
  const samples=Array.from({length:(stops.length-1)*steps+1},(_,i)=>{
    pose(camera,i/steps,0)
    return {x:camera.position.x,eye:camera.position.y,yaw:camera.rotation.y,pitch:camera.rotation.x}
  })
  for(const [i,stop] of stops.entries()){
    for(const key of ['x','eye','yaw','pitch']){
      assert(Math.abs(samples[i*steps][key]-stop[key])<1e-10,`${key} at stop ${i}`)
    }
  }
  // Keep the three-point window intact across stops; bounds are per station squared.
  for(const [key,limit] of Object.entries({eye:20,yaw:4,pitch:.05})){
    for(let i=1;i<samples.length-1;i++){
      const d2=(samples[i-1][key]-2*samples[i][key]+samples[i+1][key])*steps**2
      assert(Math.abs(d2)<limit,`${key} second difference at ${i/steps}: ${d2}`)
    }
  }
}

export async function clearance(){
  checkCameraPath()
  for(const small of [true,false]){
    const phases=[]
    const {geometry}=await mountains(small,()=>{})
    const {scene,plots,material,water}=await landscape(0,geometry,small,v=>phases.push(v))
    assert(phases.length>10&&phases.every((v,i)=>!i||v>=phases[i-1]))
    assert.equal(plots.length,stops.length)
    const grid=water.geometry.attributes.position
    assert(grid.count>5000)
    const cols=water.geometry.parameters.widthSegments+1
    assert(grid.getX(0)<-3000&&grid.getX(cols-1)>3000)
    for(let i=1;i<grid.count;i++){
      if(i%cols)assert(grid.getX(i)>grid.getX(i-1),'folded water grid')
      if(i>=cols)assert(grid.getZ(i)>grid.getZ(i-cols),'folded water grid')
    }
    const natural=new Set(['fir','tuft','rock'].map(material))
    let trees=0,rocks=0,blades=0
    scene.updateMatrixWorld(true)
    scene.traverse(o=>{
      if(!o.isMesh)return
      assert(!o.material.map&&!o.material.alphaMap&&!o.material.alphaTest)
      if(!o.isInstancedMesh)return
      assert(natural.has(o.material),'unexpected foreground instance')
      const n=o.geometry.attributes.position.count
      if(o.material===material('fir'))trees=Math.max(trees,n)
      if(o.material===material('tuft'))blades=Math.max(blades,n)
      if(o.material===material('rock'))rocks=Math.max(rocks,n)
    })
    assert(trees>10000&&rocks>(small?1500:8000)&&blades>(small?120:1000))
    for(const [i,plot] of plots.entries()){
      if(!i)continue
      assert.equal(plot.children.length,1,'only continuous terrain belongs in a lookout')
      const [terrain]=plot.children
      assert(terrain.geometry instanceof T.PlaneGeometry&&!terrain.children.length)
      assert.equal(terrain.material,material(i===5?'snow':i===3?'shale':'ground'))
      const camera=new T.PerspectiveCamera()
      for(let step=0;step<=10;step++){
        pose(camera,i,0,step/20)
        const forward=camera.getWorldDirection(new T.Vector3())
        for(const dx of [-.65,0,.65]){
          const eye=camera.localToWorld(new T.Vector3(dx,0,0))
          const ground=new T.Raycaster(eye,new T.Vector3(0,-1,0)).intersectObject(terrain)[0]
          assert(ground?.distance>1.1,`camera clearance at ${i}: ${step}, ${dx}`)
          const path=new T.Raycaster(eye,forward,0,3.2)
          assert(!path.intersectObject(plot).length,`blocked approach at ${i}: ${step}, ${dx}`)
        }
      }
      const destination=await landscape(i,i===1?null:geometry,small,()=>{})
      const land=destination.scene.children.filter(o=>o.material===destination.material('ground'))
      for(let step=10;step<=20;step++){
        pose(camera,i,i,step/20)
        const down=new T.Raycaster(camera.position,new T.Vector3(0,-1,0))
        const surface=down.intersectObjects(land)[0]
        assert(surface?.distance>camera.near,`buried camera on emergence: ${i}, ${step}`)
      }
    }
    console.log('Open sightlines, camera clearance and geometry',small?'compact':'full',{trees,rocks,blades})
  }
}
