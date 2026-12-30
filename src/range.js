import * as T from 'three'
import {buildSlices,clamp,noise,rough,ramp} from './relief.js'

// Cirques and branching gullies, in metres. The same vertices supply the
// silhouette, the normals, the horizon test and the reflected mountains.
const crests=[
  [-2170,1820,850],[-1480,1620,670],[-1070,1420,510],[-680,1850,628],
  [-428,1710,508],[-120,2140,390],[110,2250,322],[307,1920,438],
  [454,1810,552],[582,1640,650],[720,1840,686],[825,1670,548],
  [1170,1370,576],[1590,1710,830],[2300,1790,785],
]
function relief(x,z){
  const dx=x+78*rough(x*.003,z*.003),dz=z+105*rough(x*.002+54,z*.003)
  let altitude=-500
  for(const [cx,cz,h] of crests){
    const a=dx-cx+.27*(dz-cz),b=dz-cz
    altitude=Math.max(altitude,h-Math.sqrt(a*a*.88+b*b*.43))
  }
  let w=160,cuts=0,factor=1,u=dx*.004,v=dz*.0027
  for(let j=0;j<9;j++){
    const edge=1-Math.abs(noise(u,v))
    cuts+=w*(edge*edge-.6)*factor
    factor=clamp(.42+edge)
    const nu=u*1.83+v*.88+13.712
    v=v*1.83-u*.88+5.672;u=nu;w*=.52
  }
  return Math.max(0,(altitude+cuts+rough(.019*x,.013*z,6)*21)*ramp(725,1150,z))-4
}

// Optional compute pass, never a dependency of the WebGL renderer. Outputs
// one visibility scalar per vertex, not a sampled light or height image.
async function horizon(positions,cols,step){
  const adapter=await navigator.gpu?.requestAdapter()
  if(!adapter)return
  const device=await adapter.requestDevice()
  try{
    const count=positions.length/3
    const input=device.createBuffer({size:positions.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})
    device.queue.writeBuffer(input,0,positions)
    const out=device.createBuffer({size:count*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC})
    const read=device.createBuffer({size:count*4,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
    const module=device.createShaderModule({code:`
      @group(0) @binding(0) var<storage,read> xyz:array<f32>;
      @group(0) @binding(1) var<storage,read_write> visible:array<f32>;
      @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){
        let i=id.x;
        if(i>=${count}u){return;}
        var slope=0.;
        for(var l=1u;l<${Math.ceil(520/step)}u;l+=1u+l/9u){
          let other=i-l+u32(round(f32(l)*.47))*${cols}u;
          if(i%${cols}u<l || other>=${count}u){break;}
          slope=max(slope,(xyz[other*3u+1u]-xyz[i*3u+1u])/(f32(l)*${step}));
        }
        visible[i]=1.-smoothstep(.49,.79,slope);
      }`})
    const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
    const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[input,out].map((buffer,binding)=>({binding,resource:{buffer}}))})
    const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass()
    pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(count/64));pass.end()
    encoder.copyBufferToBuffer(out,0,read,0,count*4)
    device.queue.submit([encoder.finish()]);await read.mapAsync(GPUMapMode.READ)
    return new Float32Array(read.getMappedRange().slice(0))
  }finally{device.destroy()}
}

export async function mountains(small,progress){
  const cols=small?385:913,rows=small?151:357,step=5400/(cols-1),count=cols*rows
  const xyz=new Float32Array(count*3),normals=new Float32Array(count*3)
  const indices=new Uint32Array((cols-1)*(rows-1)*6)
  function* heights(){
    let k=0
    for(let j=0;j<rows;j++){
      for(let i=0;i<cols;i++){
        const x=step*i-2700,z=720+step*j,p=i+j*cols
        xyz[3*p]=x;xyz[3*p+1]=relief(x,z);xyz[3*p+2]=-z
        if(i&&j){
          indices[k++]=p-cols-1;indices[k++]=p-cols;indices[k++]=p
          indices[k++]=p-cols-1;indices[k++]=p;indices[k++]=p-1
        }
      }
      if(j%2===0)yield .75*j/rows
    }
  }
  await buildSlices(heights(),progress)
  let timer
  const lit=await Promise.race([horizon(xyz,cols,step).catch(()=>null),
    new Promise(resolve=>{timer=setTimeout(resolve,550)})])
  clearTimeout(timer)
  const exposure=lit||new Float32Array(count)
  function* slopes(){
    for(let i=0;i<count;i++){
      const k=3*i+1,x=i%cols
      const a=(xyz[k+(x? -3:0)]-xyz[k+(x<cols-1?3:0)])/(2*step)
      const b=(xyz[k+(i<count-cols?3*cols:0)]-xyz[k-(i>=cols?3*cols:0)])/(2*step)
      const up=1/Math.sqrt(1+a*a+b*b)
      normals[k-1]=a*up;normals[k]=up;normals[k+1]=b*up
      if(!lit){
        let slope=0
        for(let l=1;l<520/step&&l<=x;l+=1+Math.floor(l/9)){
          const j=i-l+Math.round(l*.47)*cols
          if(j>=count)break
          slope=Math.max(slope,(xyz[3*j+1]-xyz[k])/(l*step))
        }
        exposure[i]=1-ramp(.49,.79,slope)
      }
      if(i%2048===0)yield .75+.25*i/count
    }
  }
  await buildSlices(slopes(),progress)
  const geometry=new T.BufferGeometry()
  geometry.setIndex(new T.BufferAttribute(indices,1))
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3))
  geometry.setAttribute('exposure',new T.BufferAttribute(exposure,1))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,400,-1770),3100)
  return {geometry,lighting:lit?'webgpu':'webgl2'}
}
