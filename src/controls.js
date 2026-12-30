import {site} from './config/site.js'
import {loadingIndicator} from './loading.js'
import {mix,ramp} from './relief.js'

const ids=Object.keys(site.nav)
const $=selector=>document.querySelector(selector)
const root=document.documentElement
const frame=()=>new Promise(requestAnimationFrame)
const currentRoom=()=>Math.max(0,ids.findIndex(id=>location.pathname.endsWith('/'+id+'.html')))
const currentStop=()=>Math.max(0,ids.indexOf(location.hash.slice(1)))
const urlFor=(room,stop)=>room?'./'+ids[room]+'.html':'./#'+ids[stop]

function button(el,on,offLabel,onLabel){
  el.hidden=false
  el.setAttribute('aria-pressed',String(on))
  el.title=on?onLabel:offLabel
  el.setAttribute('aria-label',el.title)
}

// Filtered air noise only. Nothing is started until the sound button is pressed.
function wind(){
  const ctx=new AudioContext(),source=ctx.createBufferSource()
  const data=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),wave=data.getChannelData(0)
  for(let k=0;k<wave.length;k++)wave[k]=Math.random()*2-1
  source.buffer=data;source.loop=true
  const filter=ctx.createBiquadFilter(),level=ctx.createGain(),gust=ctx.createOscillator(),depth=ctx.createGain()
  filter.frequency.value=470;level.gain.value=.086
  gust.frequency.value=.13;depth.gain.value=190
  gust.connect(depth).connect(filter.frequency);gust.start()
  source.connect(filter).connect(level).connect(ctx.destination);source.start()
  return ctx
}

// Load the same static document a direct visit or modified click would open.
async function fetchPage(url){
  const response=await fetch(url)
  if(!response.ok)throw Error(response.statusText)
  const page=new DOMParser().parseFromString(await response.text(),'text/html')
  if(!page.querySelector('#panel main'))throw Error('Missing main')
  return page
}

function install(page){
  $('#panel').replaceChildren(...page.querySelector('#panel').childNodes)
  document.title=page.title
  for(const key of ['link[rel=canonical]','meta[property="og:title"]','meta[property="og:url"]','meta[name="twitter:title"]','#world-fallback']){
    $(key).replaceWith(page.querySelector(key))
  }
  $('.world-stage').setAttribute('aria-label',page.querySelector('.world-stage').getAttribute('aria-label'))
  document.body.className=page.body.className
  window.scrollTo({top:0,behavior:'instant'})
  $('main').focus({preventScroll:true})
}

export async function controls(createWorld){
  const canvas=$('#world-canvas'),loading=loadingIndicator(),labels=site.labels
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const controller=new AbortController()
  const listen=(target,type,fn,options)=>target.addEventListener(type,fn,{...options,signal:controller.signal})
  let room=currentRoom(),stop=room||currentStop(),busy=false,world,audio
  let paused=reduced.matches,clock=0,night=Number(root.dataset.theme==='dark'),last=0,raf=0
  let swipe=null
  const lost=()=>controller.signal.aborted
  function fallback(error){
    if(lost())return
    controller.abort();cancelAnimationFrame(raf)
    root.dataset.renderer='html'
    root.classList.remove('world-ready','travelling','crossing')
    delete root.dataset.stage
    $('.world-stage').setAttribute('aria-label',room?site.interiors[ids[room]]:site.sceneDescription)
    document.querySelectorAll('.origin,#pause,#screen,#sound,#world-loading').forEach(el=>el.hidden=true)
    for(const link of document.querySelectorAll('.waypoint')){
      link.removeAttribute('aria-current');link.removeAttribute('aria-label')
    }
    if($('#here'))$('#here').textContent=''
    world?.dispose();audio?.close()
    if(error)console.warn('Scene unavailable',error)
    if(currentRoom()!==room)location.reload()
  }
  listen(canvas,'webglcontextlost',()=>fallback())
  try{
    world=await createWorld(canvas,{initial:room,station:stop,night,update:loading.update})
    if(lost()){world.dispose();return}
  }catch(error){fallback(error);return}

  function pauseButton(){
    button($('#pause'),paused,labels.pause,labels.playLabel)
  }
  function showStop(arrived=false){
    root.dataset.stage=stop
    if(room)return
    $('.origin').hidden=!stop
    for(const link of document.querySelectorAll('.waypoint')){
      const i=Number(link.dataset.stop),id=ids[i]
      if(i===stop){
        link.setAttribute('aria-current','location')
        link.setAttribute('aria-label',`${site.stations[i]}，${labels.enter}${site.interiors[id]}，${site.entries[id]}`)
      }else{
        link.removeAttribute('aria-current')
        link.setAttribute('aria-label',`${labels.visit}${site.stations[i]}，${site.nav[id]}`)
      }
    }
    $('.world-stage').setAttribute('aria-label',stop?site.stations[stop]:site.sceneDescription)
    $('#here').textContent=site.stations[stop]
    if(arrived)(stop?$('.waypoint[aria-current]'):$('main')).focus({preventScroll:true})
  }
  function draw(position=stop,passage){
    world.frame(position,room,clock,night,passage)
  }
  function tick(now){
    raf=0
    if(busy||lost()||document.hidden)return
    const end=Number(root.dataset.theme==='dark')
    if(!paused||night!==end){
      if(!world.software||now-last>112||night!==end){
        const dt=Math.min((now-last)/1000,.25)
        last=now
        if(!paused)clock+=dt
        night=reduced.matches?end:night+Math.sign(end-night)*Math.min(Math.abs(end-night),dt*1.4)
        draw()
      }
      raf=requestAnimationFrame(tick)
    }
  }
  function resume(){if(!raf&&!lost())raf=requestAnimationFrame(tick)}
  async function animate(ms,paint,maxStep=1){
    if(reduced.matches){paint(1);return}
    let previous=await frame(),t=0
    while(!lost()){
      paint(t)
      if(t===1)break
      const now=await frame()
      t=Math.min(1,t+Math.min(maxStep,(now-previous)/ms))
      previous=now
    }
  }
  async function travel(to){
    if(stop===to)return
    root.classList.add('travelling')
    const from=stop
    if(!reduced.matches)await animate(1320,t=>{if(t<1)draw(mix(from,to,ramp(0,1,t)))})
    stop=to
    root.classList.remove('travelling')
  }

  async function cross(to){
    const reverse=!!room,place=room||to
    loading.update(.04,'start')
    const [page]=await Promise.all([fetchPage(urlFor(to,place)),world.prepare(place)])
    if(lost())return
    loading.done()
    if(reverse)window.scrollTo({top:0,behavior:'instant'})
    if(!reduced.matches){
      root.classList.add('crossing')
      // Slow frames must still pass through the fully obscured part of the bank.
      await animate(1720,t=>draw(place,reverse?1-t:t),.09)
    }
    if(lost())return
    room=to;stop=place
    install(page)
    if(!reverse){draw();await frame()}
    root.classList.remove('crossing')
  }

  async function navigate(to,place,pop=false){
    if(busy){if(pop)location.reload();return}
    if(room===to&&stop===place)return
    busy=true
    const url=urlFor(to,place)
    try{
      if(room)await cross(0)
      if(!lost())await travel(place)
      if(!lost()&&to)await cross(to)
      if(lost())return
      if(!pop){
        if(to)history.pushState(null,'',url)
        else history.replaceState(null,'',url)
      }
      showStop(true)
      if(!room)draw()
      busy=false;resume()
    }catch(error){fallback(error);location.assign(url)}
  }
  function step(delta){navigate(0,(stop+delta+ids.length)%ids.length)}
  listen(window,'popstate',()=>{
    const target=currentRoom()
    if(target!==room||!target)navigate(target,target||currentStop(),true)
  })
  listen(document,'click',e=>{
    if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
    const el=e.target.closest('a,button')
    if(!el)return
    if(el.matches('.waypoint,.back,.origin')){
      e.preventDefault()
      const target=Number(el.dataset.stop)||room||0
      navigate(!room&&target===stop?stop:0,target)
    }else if(el.id==='pause'){paused=!paused;pauseButton();resume()}
    else if(el.id==='screen'){
      const request=document.fullscreenElement?document.exitFullscreen():root.requestFullscreen()
      request.catch(()=>{el.hidden=true})
    }else if(el.id==='sound'){
      audio??=wind()
      const enabled=el.getAttribute('aria-pressed')==='false'
      if(enabled)audio.resume();else audio.suspend()
      button(el,enabled,labels.sound,labels.mute)
    }
  })
  listen(document,'keydown',e=>{
    if(room||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||!$('#adjustments').hidden)return
    if(e.key==='ArrowRight'||e.key==='ArrowDown')step(1)
    else if(e.key==='ArrowLeft'||e.key==='ArrowUp')step(-1)
    else if(e.key==='Home'||e.key==='Escape')navigate(0,0)
    else return
    e.preventDefault()
  })
  listen(window,'wheel',e=>{
    if(room||busy||e.ctrlKey||Math.abs(e.deltaY)<25||!$('#adjustments').hidden)return
    step(Math.sign(e.deltaY))
  },{passive:true})
  listen(document,'pointerdown',e=>{
    swipe=!room&&!busy&&e.target.closest('main')&&!e.target.closest('a,button')?e:null
  })
  listen(document,'pointerup',e=>{
    if(!swipe||e.pointerId!==swipe.pointerId||busy)return
    const dx=swipe.clientX-e.clientX,dy=swipe.clientY-e.clientY
    swipe=null
    if(Math.max(Math.abs(dx),Math.abs(dy))>46)step(Math.sign(Math.abs(dx)>Math.abs(dy)?dx:dy))
    else if(!paused)world.ripple(e.clientX/innerWidth,e.clientY/innerHeight,room,clock)
  })
  listen(window,'resize',()=>{world.size();if(!busy)draw()})
  listen(window,'light-change',resume)
  listen(document,'visibilitychange',resume)
  listen(reduced,'change',()=>{paused=reduced.matches;pauseButton();resume()})
  const fullscreen=()=>button($('#screen'),!!document.fullscreenElement,labels.expandWorld,labels.collapseWorld)
  if(document.fullscreenEnabled){fullscreen();listen(document,'fullscreenchange',fullscreen)}
  if(window.AudioContext)$('#sound').hidden=false
  pauseButton();showStop();draw()
  await frame()
  if(lost())return
  root.dataset.renderer='webgl2';root.classList.add('world-ready')
  loading.done();performance.mark('fjord-ready');resume()
}
