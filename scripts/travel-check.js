import assert from 'node:assert/strict'
import {site} from '../src/config/site.js'
import {geometry} from './detail-check.js'

const ids=Object.keys(site.nav)
export async function fallback(browser,url,watch,root,js){
    const page=await browser.newPage({javaScriptEnabled:js,viewport:{width:js?1200:390,height:844}})
    watch(page)
    if(js)await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:get.call(this,type,...args)}
    })
    await page.goto(url)
    assert(await page.locator('#world-fallback img').evaluate(e=>e.naturalWidth>0))
    assert(!await page.isVisible('.entry'))
    assert.equal(await page.isVisible('#settings'),js)
    assert.equal(await page.locator('.waypoint:visible').count(),5)
    await geometry(page)
    if(js)assert.equal(await page.getAttribute('html','data-renderer'),'html')
    await page.screenshot({path:`${root}/${js?'fallback':'noscript'}.png`})
    for(let i=1;i<ids.length;i++){
      const id=ids[i]
      await page.click(`.waypoint[data-stop="${i}"]`)
      await page.waitForURL('**/'+id+'.html')
      assert(await page.isVisible('#'+id+'-title'))
      assert(!await page.isVisible('.entry'))
      if(!js&&id==='work'){
        for(const [index,item] of site.projects.entries()){
          await page.locator('.tide label').nth(index).click()
          assert(await page.getByText(item.detail,{exact:true}).isVisible())
          assert.equal(await page.locator('.print-link:visible').getAttribute('href'),'./'+item.cover+'.webp')
        }
      }
      if(!js&&id==='notes'){
        await page.locator('summary').last().click()
        assert(await page.getByText(site.notes.at(-1).body[0]).isVisible())
      }
      if(id==='contact'){
        assert(await page.isVisible('#email-link'))
        for(const width of [320,360,768,820,1024,1366]){
          await page.setViewportSize({width,height:740})
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width)
        }
      }
      await page.click('.back');await page.waitForURL('**/#'+id)
    }
    await page.close()
  console.log(js?'HTML fallback passed':'No-script navigation passed')
}

function checkPassage(samples,from,to){
  assert(samples.length>=10,'too few transition frames')
  assert.deepEqual(samples[0],[from,0])
  assert.deepEqual(samples.at(-1),[to,0])
  const peak=Math.max(...samples.map(([,fog])=>fog))
  assert(peak>=.98,'transition skipped dense fog')
  const middle=samples.findIndex(([,fog])=>fog===peak)
  for(let j=1;j<samples.length;j++){
    const [kind,fog]=samples[j],previous=samples[j-1][1]
    assert(j<=middle?fog>=previous:fog<=previous,'discontinuous fog')
    if(fog<.98)assert.equal(kind,j<middle?from:to,'landscape changed outside fog')
  }
}

export async function travel(browser,url,watch,root,pass){
  const page=await browser.newPage({viewport:{width:560,height:390}})
  watch(page)
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'gpu',{value:undefined})
    window.crossingFrames=[]
    new MutationObserver(()=>{
      const c=document.querySelector('canvas')
      if(c?.dataset.mist)window.crossingFrames.push([Number(c.dataset.landscape),Number(c.dataset.mist)])
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-mist']})
  })
  await page.goto(url+'#work')
  await page.waitForSelector('.world-ready .entry:visible')
  assert.equal(await page.getAttribute('canvas','data-lighting'),'webgl2')
  const a=await page.screenshot()
  await page.mouse.click(300,187)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))))
  assert(!a.equals(await page.screenshot()),'no motion')
  await page.click('.entry:visible')
  await page.waitForURL('**/work.html')
  await page.waitForSelector('html:not(.crossing) .back')
  checkPassage(await page.evaluate(()=>window.crossingFrames.splice(0)),0,1)
  await page.goBack();await page.waitForSelector('html:not(.crossing) .entry:visible')
  checkPassage(await page.evaluate(()=>window.crossingFrames),1,0)
  assert.equal(await page.getAttribute('html','data-stage'),'1')
  await page.click('#settings');await page.click('#pause')
  assert.equal(await page.getAttribute('#pause','aria-pressed'),'true')
  await page.click('#settings');await page.mouse.move(0,0)
  await page.screenshot({path:pass+'/history-return.png',animations:'disabled'})
  await page.keyboard.press('ArrowRight')
  await page.waitForSelector('html[data-stage="2"]:not(.travelling) .entry:visible')
  await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.waitForSelector('html[data-renderer=html] #world-fallback')
  assert(!await page.isVisible('.entry'))
  assert.equal(await page.locator('.waypoint:visible').count(),5)
  assert.equal(await page.locator('[aria-current]').count(),0)
  assert.equal(await page.getAttribute('.world-stage','aria-label'),site.sceneDescription)
  await page.screenshot({path:root+'/context-lost.png'})
  await page.click('[data-stop="4"]');await page.waitForURL('**/notes.html')
  await page.close()
  console.log('Motion, fog passage, reverse history, WebGL2 and context loss passed')
}
