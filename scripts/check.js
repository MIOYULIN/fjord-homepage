import assert from 'node:assert/strict'
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {withBrowser} from './browser.js'
import {readTheme} from './theme.js'
import {site} from '../src/config/site.js'
import {gallery,geometry,checkContent} from './detail-check.js'
import {travel,fallback} from './travel-check.js'
import {clearance} from './clearance.js'
import {views} from './views.js'

const root='screenshots/fjord',pass=root+'/pass5',ids=Object.keys(site.nav)
const {['--accent']:accent}=await readTheme()
const errors=[]
function watch(page){
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)})
}
for(const id of ids){
  const html=await readFile(`dist/${id==='home'?'index':id}.html`,'utf8')
  assert(!html.includes('{{')&&html.includes(site.name)&&html.includes('og:image'))
  assert(html.includes('world-canvas')&&html.includes('world-fallback'))
  assert(!/<(?:header|footer|form)\b|class="(?:hero|trail|dial|topbar|timeline|project-card|skill-list)\b|开始探索|PERSONAL ARCHIVE/.test(html),id)
  if(id!=='home')assert(html.includes(site.interiors[id]))
}
assert((await readFile('dist/favicon.svg','utf8')).includes(accent))
for(const name of ['robots.txt','sitemap.xml'])assert((await readFile('dist/'+name,'utf8')).includes(site.url))
const files=await readdir('dist',{recursive:true})
const allowed=['entrance.webp','entrance-narrow.webp','og-cover.png',...ids.slice(1).map(id=>'area-'+id+'.webp'),...site.projects.map(p=>p.cover+'.webp')]
const raster=/\.(png|webp|jpe?g|avif|gif|bmp|hdr|exr|ktx2?|dds|basis)$/i
assert.deepEqual(files.filter(n=>raster.test(n)).sort(),allowed.sort())
for(const file of files.filter(f=>/\.(js|css)$/.test(f))){
  const code=await readFile('dist/'+file,'utf8')
  assert(!/grain\.png|massif|["']grain["']|data:image\//.test(code),file)
}
const sources=await readdir('src',{recursive:true})
assert.deepEqual(sources.filter(n=>raster.test(n)),[])
for(const file of sources.filter(f=>f.endsWith('.js'))){
  const source=await readFile('src/'+file,'utf8')
  assert(!/CanvasTexture|DataTexture|ImageBitmapLoader|TextureLoader|new T\.Texture\(|alphaMap|alphaTest|\.getContext\(['"]2d/.test(source),file)
}
await clearance()
await mkdir(pass,{recursive:true})

async function tour(browser,url,mobile){
  const dir=root+(mobile?'/mobile':'/desktop')
  await mkdir(dir,{recursive:true})
  const viewport=mobile?{width:390,height:844}:{width:1440,height:900}
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,colorScheme:'light',reducedMotion:'reduce'})
  watch(page)
  const {capture,finish}=gallery(page,dir,mobile,pass)
  await page.addInitScript(()=>{
    // Run the audio graph without opening a device in headless Chromium.
    window.AudioContext=class extends AudioContext {
      constructor(){super({sinkId:{type:'none'}});window.wind=this}
    }
    window.progress=[]
    new MutationObserver(()=>{
      const el=document.querySelector('#world-loading')
      window.progress.push(Number(el.dataset.fraction))
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-fraction']})
  })
  await page.goto(url)
  await page.waitForSelector('html.world-ready .waypoint')
  const startup=await page.evaluate(async()=>{
    const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
    const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    return {renderer,tier:canvas.dataset.tier,lighting:canvas.dataset.lighting,viewport:[innerWidth,innerHeight],buffer:[canvas.width,canvas.height],
      marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)])),twoFrames:Math.round(performance.now())}
  })
  console.log('Startup ms',startup)
  await writeFile(dir+'/startup.json',JSON.stringify(startup,null,2))
  assert.equal(await page.getAttribute('#world-loading','data-fraction'),'1.000')
  const progress=await page.evaluate(()=>window.progress)
  assert(new Set(progress).size>=5&&progress.every((v,i)=>!i||v>=progress[i-1]),'startup progress')
  await page.evaluate(()=>document.fonts.ready)
  await geometry(page)
  assert.equal(await page.locator('.waypoint:visible').count(),5)
  assert.equal(await page.locator('.entry:visible').count(),0)
  await capture('entry-home')
  await capture('scene-home',{clean:true})
  for(let i=1;i<ids.length;i++){
    const id=ids[i]
    const link=page.locator(`[data-stop="${i}"]`)
    if(mobile)await link.tap()
    else if(i===1){await link.focus();await page.keyboard.press('Enter')}
    else await link.click()
    await page.waitForSelector(`html[data-stage="${i}"]:not(.crossing) .entry:visible`)
    await page.waitForURL('**/#'+id)
    await geometry(page)
    assert.equal(await page.locator('.waypoint:visible').count(),5)
    const entry=page.locator('.entry:visible')
    assert.equal(await entry.count(),1)
    assert.equal(await link.getAttribute('href'),`./${id}.html`)
    assert.equal(await link.getAttribute('aria-current'),'location')
    assert.equal(await link.locator('.place').textContent(),site.stations[i])
    assert.equal(await entry.textContent(),site.entries[id])
    if(!mobile&&i===1){
      assert(await link.evaluate(el=>el.matches(':focus-visible')))
      await page.screenshot({path:pass+'/keyboard.png'})
      await page.mouse.click(6,6)
    }
    await page.mouse.move(0,0)
    await capture('entry-'+id);await capture('scene-'+id,{clean:true})
    if(mobile)await entry.tap()
    else if(i===1){await link.focus();await page.keyboard.press('Enter')}
    else await entry.click()
    await page.waitForURL('**/'+id+'.html')
    await checkContent(page,id,capture,mobile)
    await page.click('.back')
    await page.waitForURL('**/#'+id)
    await page.waitForSelector(`html[data-stage="${i}"]:not(.crossing) .entry:visible`)
    assert.equal(await page.getAttribute('canvas','data-mist'),null,'reduced motion should skip mist')
  }
  await page.click('.origin')
  await page.waitForSelector('html[data-stage="0"] .byline')
  await page.click('#settings')
  await geometry(page)
  assert.equal(await page.getAttribute('#pause','aria-pressed'),'true')
  assert(await page.evaluate(()=>!window.wind))
  await page.click('#sound')
  assert.equal(await page.getAttribute('#sound','aria-pressed'),'true')
  await page.waitForFunction(()=>window.wind.state==='running')
  await page.click('#sound')
  assert.equal(await page.getAttribute('#sound','aria-pressed'),'false')
  await page.waitForFunction(()=>window.wind.state==='suspended')
  if(await page.evaluate(()=>document.fullscreenEnabled)){
    await page.click('#screen')
    await page.waitForSelector('#screen[aria-pressed=true]')
    await page.click('#screen')
    await page.waitForSelector('#screen[aria-pressed=false]')
  }
  await page.click('#theme-toggle')
  await page.waitForSelector('html[data-theme=dark]')
  await page.click('#settings')
  await page.mouse.move(0,0)
  await capture('night')
  if(mobile){
    for(const [width,height] of [[320,568],[568,320]]){
      await page.setViewportSize({width,height})
      await page.tap('#settings')
      assert.equal(await page.locator('.waypoint:visible').count(),5)
      assert.equal(await page.locator('#adjustments button:visible').count(),4)
      await geometry(page)
      await page.tap('#settings')
      assert(await page.isVisible('.byline'))
    }
  }
  await page.close();await finish()
}

for(const js of [true,false])await withBrowser((browser,url)=>fallback(browser,url,watch,root,js))
await withBrowser((browser,url)=>travel(browser,url,watch,root,pass))
for(const mobile of [false,true])await withBrowser((browser,url)=>tour(browser,url,mobile))
await withBrowser((browser,url)=>views(browser,url,pass,false,watch))
assert.deepEqual(errors,[])
console.log('Fjord checks passed')
