import * as T from 'three'
import {landscape,pose,stops} from './basin.js'
import {ramp,nextSlice} from './relief.js'
import {mountains} from './range.js'
import {controls} from './controls.js'

function release(env){
  const resources=new Set()
  env.scene.traverse(obj=>{
    if(obj.geometry&&obj!==env.ridge)resources.add(obj.geometry)
    if(obj.material)resources.add(obj.material)
    if(obj.isInstancedMesh)resources.add(obj)
  })
  resources.forEach(resource=>resource.dispose())
  env.shadow?.dispose()
}

function shadows(renderer,env,x){
  const size=env.small?1024:2048
  const w=22
  const sun=new T.OrthographicCamera(-w,w,w,-w,.1,110)
  sun.layers.set(1)
  const at=new T.Vector3(x,3,-10)
  sun.position.copy(at).addScaledVector(env.uniforms.keyLight.value,54)
  sun.lookAt(at);sun.updateMatrixWorld()
  env.shadow??=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)})
  const pass=new T.MeshDepthMaterial({side:T.DoubleSide})
  env.scene.overrideMaterial=pass
  renderer.setRenderTarget(env.shadow)
  renderer.render(env.scene,sun)
  renderer.setRenderTarget(null)
  env.scene.overrideMaterial=null
  pass.dispose()
  env.uniforms.shadowField.value=env.shadow.depthTexture
  env.uniforms.shadowTransform.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
  env.bakedAt=x
}

export async function createWorld(canvas,{poster=false,initial=0,station=0,update=()=>{},night=0}={}){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:poster})
  const gl=renderer.getContext(), debug=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!debug&&/swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const compact=canvas.clientWidth<740
  const small=compact||(!poster&&(software||navigator.deviceMemory<=3||navigator.hardwareConcurrency<=3))
  canvas.dataset.tier=small?'compact':'full'
  const camera=new T.PerspectiveCamera(53,1,.065,7000),mirror=camera.clone()
  const lake=new T.WebGLRenderTarget(1,1)
  const bottom=new T.WebGLRenderTarget(1,1)
  let width,height,disposed=false,lastPose='',range
  update(.04,'start')
  const views=new Map()
  const report=(fraction,key)=>{
    update(fraction,key)
    if(!poster&&key!==canvas.dataset.phase){
      canvas.dataset.phase=key
      performance.mark('fjord-'+key)
    }
  }
  async function load(kind,place=0){
    if(!views.has(kind)){
      if(kind)for(const [k,view] of views)if(k){release(view);views.delete(k)}
      if(kind!==1&&!range)range=await mountains(small,p=>report(.04+p*.22,'terrain'))
      canvas.dataset.lighting=range?.lighting||'webgl2'
      const model=await landscape(kind,kind===1?null:range.geometry,small,report)
      if(disposed){release(model);throw Error('Scene disposed')}
      views.set(kind,model)
      shadows(renderer,model,kind?0:stops[place].x)
      report(.91,'reflection')
      await nextSlice()
      await renderer.compileAsync(model.scene,camera)
      report(.96,'render')
      await nextSlice()
    }
    return views.get(kind)
  }
  function size(scale=1){
    width=canvas.clientWidth;height=canvas.clientHeight
    const dpr=poster?1:Math.min(1.55,devicePixelRatio,Math.sqrt((software?655360:3400000)/(width*height)))*scale
    renderer.setDrawingBufferSize(width,height,dpr)
    camera.aspect=width/height
    camera.fov=width<height?64:Math.min(53,2*Math.atan(1.25/camera.aspect)*180/Math.PI)
    camera.updateProjectionMatrix()
    const res=small?.45:.65
    lake.setSize(Math.round(canvas.width*res),Math.round(canvas.height*res))
    bottom.setSize(Math.round(canvas.width*res),Math.round(canvas.height*res))
    lastPose=''
  }
  function draw(model,clock=0,night=0,refresh=true){
    const {scene,uniforms:u,water}=model
    u.time.value=clock;u.evening.value=night
    u.resolution.value.set(canvas.width,canvas.height)
    // At zero transmission the sky shader alone covers every ray.
    if(u.mist.value.x>=.98){
      renderer.render(model.skybox,camera)
      return
    }
    if(refresh){
      mirror.copy(camera)
      mirror.position.y*=-1;mirror.rotation.x*=-1
      water.visible=false;u.mirrorPass.value=1
      renderer.setRenderTarget(lake)
      renderer.render(scene,mirror)
      // Only the littoral geometry writes to this camera-space pass. Alpha
      // carries the height below the actual waterline, zero in open water.
      camera.layers.set(2);u.mirrorPass.value=-1
      renderer.setRenderTarget(bottom)
      renderer.render(scene,camera)
      camera.layers.set(0);water.visible=true;u.mirrorPass.value=0
      u.refracted.value=bottom.texture
      u.reflected.value=lake.texture
    }
    water.position.x=camera.position.x
    water.position.z=camera.position.z
    water.rotation.y=camera.rotation.y
    renderer.setRenderTarget(null)
    renderer.render(scene,camera)
  }
  size()
  await load(initial,station)
  const ray=new T.Raycaster()
  function frame(i,kind,time,dusk,travel){
    const density=travel==null?0:ramp(.035,.48,Math.min(travel,1-travel))
    if(travel!=null)kind=travel<.5?0:i
    const model=views.get(kind)
    pose(camera,i,kind,travel)
    model.uniforms.mist.value.set(density,travel??0,i)
    if(travel!=null){
      canvas.dataset.landscape=kind
      canvas.dataset.mist=density.toFixed(3)
    }
    if(!kind&&Number.isInteger(i)&&model.bakedAt!==stops[i].x)shadows(renderer,model,stops[i].x)
    const key=[i,kind,dusk.toFixed(3),canvas.width,canvas.height,travel].join(':')
    draw(model,time,dusk,key!==lastPose)
    lastPose=key
  }
  if(poster)frame(station,initial,0,night)
  async function prepare(i){
    await load(0,i)
    await load(i)
  }
  function ripple(x,y,kind,time){
    const model=views.get(kind)
    ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),camera)
    const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
    if(!hit||hit.distanceTo(camera.position)>190)return
    model.uniforms.impact.value.set(hit.x,hit.z)
    model.uniforms.hitTime.value=time
  }
  function detail(kind,eye,aim,fov,time){
    camera.position.fromArray(eye);camera.lookAt(...aim)
    camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
    const model=views.get(kind)
    shadows(renderer,model,eye[0])
    model.uniforms.mist.value.set(0,0,0)
    draw(model,time,0)
    size()
  }
  return {frame,prepare,ripple,software,size,detail:poster?detail:undefined,dispose(){
    disposed=true
    views.forEach(release)
    range?.geometry.dispose()
    lake.dispose();bottom.dispose();renderer.dispose()
  }}
}

export function start(){return controls(createWorld)}
