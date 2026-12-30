export const clamp = v => Math.min(1, Math.max(0, v))
export const mix = (a,b,t) => a + (b-a)*t
export function ramp(a,b,v) {
  const t = clamp((v-a)/(b-a))
  return t*t*(3-2*t)
}

export function random(seed) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}

const rand = random(48791)
const table = Float32Array.from({length: 65536}, () => 2*rand()-1)
export function noise(x,z,mask=255) {
  const a=Math.floor(x), b=Math.floor(z)
  const l=a&mask, r=(a+1)&mask, t=(b&mask)<<8, u=((b+1)&mask)<<8
  x-=a; z-=b
  x*=x*(3-2*x); z*=z*(3-2*z)
  return mix(mix(table[t+l],table[t+r],x),mix(table[u+l],table[u+r],x),z)
}
export function rough(x,z,n=5) {
  let sum=0, w=.58
  for(let i=0; i<n; i++) {
    sum+=noise(x,z)*w
    const nx=1.72*x+1.13*z+38
    z=1.72*z-1.13*x+12; x=nx; w*=.51
  }
  return sum
}

export const nextSlice=()=>new Promise(resolve=>{
  if(globalThis.scheduler?.yield)scheduler.yield().then(resolve)
  else setTimeout(resolve,0)
})

export async function buildSlices(steps,progress){
  let start=performance.now()
  for(const step of steps){
    if(step!=null)progress(step)
    if(performance.now()-start>6){await nextSlice();start=performance.now()}
  }
}
