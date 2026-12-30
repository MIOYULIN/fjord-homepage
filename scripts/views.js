import {mkdir,readdir,writeFile} from 'node:fs/promises'
import {withBrowser} from './browser.js'
import {site} from '../src/config/site.js'
import assert from 'node:assert/strict'
import {rim} from '../src/basin.js'
import sharp from 'sharp'

const names=Object.keys(site.nav)
// Keep time, seed and lens fixed so both sides of the fog bank can be compared.
export async function views(browser,url,dir,mobile,watch=()=>{},detailsOnly=false){
  await mkdir(dir,{recursive:true})
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900}})
  watch(page)
  await page.goto(url+'robots.txt')
  await page.setContent('<style>*{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>')
  const name=(await readdir('dist')).find(s=>s.startsWith('scene-'))
  await page.evaluate(async name=>{
    // Render targets allocate storage with null. Reject image, canvas and
    // pixel-array uploads, except the renderer's one-pixel empty bindings.
    window.imageUploads=[]
    const proto=WebGL2RenderingContext.prototype
    for(const method of ['texImage2D','texSubImage2D','compressedTexImage2D','compressedTexSubImage2D']){
      const original=proto[method]
      proto[method]=function(...args){
        const data=args.find(a=>a&&typeof a==='object')
        if(data&&!(ArrayBuffer.isView(data)&&data.byteLength<=4))window.imageUploads.push([method,data.constructor.name])
        return original.apply(this,args)
      }
    }
    const {createWorld}=await import('./'+name)
    window.world=await createWorld(document.querySelector('canvas'),{poster:true})
  },name)
  const signals=new Map()
  const shot=async (i,kind,travel,detail)=>{
    const [density,landscape,image]=await page.evaluate(([i,kind,travel,detail])=>{
      if(detail)world.detail(i,...detail)
      else if(i)world.frame(i,kind==='inside'?i:0,0,kind==='night-mist'?1:0,travel)
      const canvas=document.querySelector('canvas')
      return [Number(canvas.dataset.mist),Number(canvas.dataset.landscape),canvas.toDataURL().split(',')[1]]
    },[i,kind,travel,detail])
    if(travel!=null&&!detail)assert.equal(landscape,travel<.5?0:i)
    const path=`${dir}/${detail?kind:kind+'-'+names[i]}.png`
    const png=Buffer.from(image,'base64')
    const width=192,height=128
    const pixels=await sharp(png).resize(width,height,{fit:'fill'}).greyscale().raw().toBuffer()
    const low=Math.min(...pixels),high=Math.max(...pixels)
    if(kind.includes('mist')){
      assert.equal(density,1)
      assert(low>25&&high<248&&high-low>22,`clipped or flat fog: ${path} ${low}-${high}`)
    }else if(kind==='return'){
      assert.equal(density,0)
    }else{
      if(travel!=null&&!detail)assert(density>0&&density<1)
      assert(high-low>44,'low contrast: '+path)
      for(const [key,prev] of signals){
        const changes=pixels.reduce((n,p,j)=>n+(Math.abs(p-prev[j])>10),0)
        assert(changes>pixels.length*.09,`duplicate: ${key} ${path}`)
      }
      signals.set(path,pixels)
    }
    if(kind!=='before-mist'){
      await writeFile(path,png)
      console.log(path,low,high)
    }
    return pixels
  }
  if(!detailsOnly)await shot(0,'scene')
  if(!mobile){
    const y=rim(0,-1.69,-3.76)
    await shot(0,'rock',0,[[-.43,y+.76,-2.54],[-1.67,y+.2,-3.8],42,.8])
    await shot(0,'grass',0,[[.31,7.91,-2.26],[1.06,7.58,-3.56],36,1.3])
    await shot(0,'tree',0,[[5.17,9.21,-6.58],[6.7,9.56,-10],51,.67])
  }
  for(let i=1;i<names.length;i++){
    const station=!detailsOnly&&await shot(i,'scene')
    await page.evaluate(i=>world.prepare(i),i)
    if(i===1&&!mobile)await shot(i,'shore',0,[[.18,.82,-5.72],[.04,.07,-7.63],45,2.1])
    if(detailsOnly)break
    const entering=await shot(i,'approach',.28)
    const before=await shot(i,'before-mist',.4999)
    const mist=await shot(i,'mist',.5)
    const emerging=await shot(i,'emerge',.72)
    const world=await shot(i,'inside')
    const back=await shot(i,'return',0)
    const delta=(a,b)=>a.reduce((s,p,j)=>s+Math.abs(p-b[j]),0)/a.length
    const contrast=a=>Math.max(...a)-Math.min(...a)
    assert(delta(before,mist)<1,'visible scene cut in mist: '+names[i])
    assert(delta(station,back)<.2,'return camera drift: '+names[i])
    for(const [clear,hazy] of [[station,entering],[world,emerging]]){
      assert(contrast(hazy)<contrast(clear)&&delta(hazy,mist)>8,'missing partial visibility: '+names[i])
    }
    if(i===1){
      const night=await shot(i,'night-mist',.5)
      assert(delta(night,mist)>40,'mist must follow night lighting')
    }
  }
  assert.deepEqual(await page.evaluate(()=>window.imageUploads),[],'Unexpected material upload')
  await page.evaluate(()=>world.dispose())
  await page.close()
}

if(process.argv[1]?.endsWith('/views.js')){
  const output='screenshots/fjord/'+(process.argv[2]||'study')
  await withBrowser((browser,url)=>views(browser,url,output,false,undefined,process.argv.includes('--details')))
}
