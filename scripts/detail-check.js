import assert from 'node:assert/strict'
import sharp from 'sharp'
import {writeFile} from 'node:fs/promises'
import {site} from '../src/config/site.js'

export const clean='body>:not(.world-stage),#world-fallback,.world-stage:after{visibility:hidden!important}'
export async function geometry(page){
  const rects=await page.evaluate(()=>[...document.querySelectorAll('.waypoint,.environment button,.origin,.back')].filter(e=>e.offsetWidth).map(el=>{
    const {left,right,top,bottom}=el.getBoundingClientRect()
    return {name:el.id||el.textContent.trim(),left,right,top,bottom,hit:el.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))}
  }))
  const {width,height}=page.viewportSize()
  for(const [i,a] of rects.entries()){
    assert(a.hit&&a.left>=0&&a.top>=0&&a.right<=width+1&&a.bottom<=height+1,JSON.stringify(a))
    assert(a.right-a.left>=44&&a.bottom-a.top>=44,JSON.stringify(a))
    for(const b of rects.slice(i+1))assert(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom,JSON.stringify([a,b]))
  }
}

export async function checkContent(page,id,capture,mobile){
  await page.waitForSelector('#'+id+'-title')
  assert.equal(await page.title(),site.nav[id]+' | '+site.name)
  assert.equal(await page.locator('.back').getAttribute('href'),'./#'+id)
  await page.waitForSelector('html[data-renderer=webgl2]:not(.crossing) main[data-room='+id+']')
  await geometry(page)
  await capture('inside-'+id,{clean:true})
  await page.evaluate(()=>Promise.all([...document.images].map(img=>{img.loading='eager';return img.decode()})))
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/scene-')).length),1)
  await capture('page-'+id,{content:page})
  if(id==='work'){
    assert.equal(await page.locator('.tide label').count(),site.projects.length)
    for(const [i,item] of site.projects.entries()){
      await page.locator('.tide label').nth(i).click()
      assert.equal(await page.locator('.tide article:visible').count(),1)
      assert(await page.locator('#subject-'+i).isChecked())
      assert(await page.locator('.tide label').nth(i).evaluate(el=>{
        const range=document.createRange()
        range.selectNodeContents(el)
        return range.getClientRects().length===1
      }),'wrapped project title: '+item.title)
      assert(await page.getByText(item.detail,{exact:true}).isVisible())
      await page.locator('.print-link:visible').click()
      assert.equal(await page.textContent('#print-title'),item.title)
      assert.equal(await page.getAttribute('dialog img','alt'),item.alt)
      if(!i)await capture('detail-project',{content:page,viewport:true})
      await page.keyboard.press('Escape')
      assert(!await page.isVisible('dialog'))
    }
    await page.locator('.tide input:checked').focus()
    await page.keyboard.press('ArrowRight')
    assert(await page.locator('#subject-0').isChecked())
  }else if(id==='about'){
    assert.deepEqual(await page.locator('.meadow p').allTextContents(),site.about)
  }else if(id==='journey'){
    assert.deepEqual(await page.locator('.strata h2').allTextContents(),site.experience.map(e=>e.title))
    assert.deepEqual(await page.locator('.strata p').allTextContents(),site.experience.map(e=>e.text))
  }else if(id==='notes'){
    assert.equal(await page.locator('details[open]').count(),1)
    await page.locator('summary').first().click()
    assert.equal(await page.locator('details[open]').count(),0)
    for(const summary of await page.locator('summary').all())await summary.click()
    assert.equal(await page.locator('details[open]').count(),site.notes.length)
    assert.deepEqual(await page.locator('details p:visible').allTextContents(),site.notes.flatMap(n=>n.body))
    await page.evaluate(()=>scrollTo(0,0))
    await capture('detail-notes',{content:page})
  }else{
    assert.equal(await page.locator('form,input,textarea').count(),0)
    for(const text of site.letter)assert(await page.getByText(text,{exact:true}).isVisible())
    assert.equal(await page.textContent('.signature'),site.name+site.signedAt)
    assert.deepEqual(await page.locator('.postscript a').evaluateAll(nodes=>nodes.map(a=>a.href)),site.social.map(s=>s.url))
    assert.equal(await page.locator('#email-link').getAttribute('href'),'mailto:'+site.email)
  }
  if(mobile){
    await page.tap('#settings');assert(await page.isVisible('#adjustments'))
    await page.keyboard.press('Escape');assert(!await page.isVisible('#adjustments'))
    assert(await page.locator('#settings').evaluate(e=>e===document.activeElement))
  }
}

export function gallery(page,dir,mobile,pass){
  const groups=new Map(),scenes=[],details={}
  async function capture(name,{content,viewport,clean:only}={}){
    const target=content||page
    assert(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+name)
    const path=`${dir}/${name}.png`
    const png=await target.screenshot({path,style:only?clean:undefined,fullPage:!!content&&!viewport,animations:'disabled'})
    if(/^(entry|page)-|^night$/.test(name))await writeFile(`${pass}/${mobile?'mobile-':''}${name}.png`,png)
    const probe=sharp(png).resize(192,128,{fit:'fill'}).removeAlpha()
    const data=await probe.clone().raw().toBuffer(),gray=await probe.greyscale().raw().toBuffer()
    let chroma=0,max=0,min=255,edges=0
    gray.forEach((v,k)=>{
      const i=k*3,r=data[i],g=data[i+1],b=data[i+2]
      chroma+=Math.max(r,g,b)-Math.min(r,g,b)
      min=Math.min(min,v);max=Math.max(max,v)
      if(Math.abs(v-gray[k-1])>10)edges++
    })
    chroma/=gray.length
    console.log(path,`range ${min}-${max}, chroma ${chroma.toFixed(1)}, edges ${edges}`)
    assert(max-min>55&&edges>110,'blank or blurred '+path)
    if(!content)assert(chroma<60,'oversaturated '+path)
    if(name.startsWith('scene-')){
      assert(chroma>3,'missing material tints')
      for(const prev of scenes)assert(gray.reduce((n,v,i)=>n+Number(Math.abs(v-prev[i])>12),0)>gray.length*.22,'duplicate view '+name)
      scenes.push(gray)
    }
    if(/^(inside|raking|near|scene)-/.test(name)){
      const {data:d,info:{width:w,height:h}}=await sharp(png).greyscale().raw().toBuffer({resolveWithObject:true})
      const cells=Array(9).fill(0)
      let sum=0,clipped=0
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const n=y*w+x,v=d[n],lap=4*v-d[n-1]-d[n+1]-d[n-w]-d[n+w]
        sum+=lap*lap
        if(v>249)clipped++
        if(Math.max(Math.abs(v-d[n-1]),Math.abs(v-d[n-w]))>12)cells[Math.floor(y*3/h)*3+Math.floor(x*3/w)]++
      }
      const rms=Math.sqrt(sum/(w*h))
      details[name]={width:w,height:h,laplacianRms:+rms.toFixed(2),edgePct:cells.map(v=>+(900*v/w/h).toFixed(2)),highlightsPct:+(100*clipped/w/h).toFixed(2)}
      assert(rms>2&&cells.filter(n=>n>w*h*.0002).length>=3,'missing full resolution detail '+path)
    }
    const group=name.startsWith('inside-')?'interiors':content?'pages':name.startsWith('entry-')?'entries':name.startsWith('scene-')?'stations':'world'
    if(!groups.has(group))groups.set(group,[])
    groups.get(group).push(path)
    return png
  }
  async function finish(){
    assert.equal(scenes.length,6)
    assert.equal(groups.get('interiors').length,5)
    await writeFile(`${dir}/metrics.json`,JSON.stringify(details,null,2))
    for(const [group,files] of groups){
      const cols=mobile?3:2,w=mobile?390:800,h=mobile?(group==='pages'?1080:844):(group==='pages'?650:500)
      const gap=10,background='#d8dfda'
      const items=await Promise.all(files.map(async(file,i)=>({input:await sharp(file).resize(w,h,{fit:'contain',background}).png().toBuffer(),left:gap+(i%cols)*(w+gap),top:gap+Math.floor(i/cols)*(h+gap)})))
      await sharp({create:{width:cols*(w+gap)+gap,height:Math.ceil(files.length/cols)*(h+gap)+gap,channels:3,background}}).composite(items).jpeg({quality:92}).toFile(`${dir}/${group}.jpg`)
    }
    console.log(dir,[...groups.values()].flat().length,'captures,',groups.size,'sheets')
  }
  return {capture,finish}
}
