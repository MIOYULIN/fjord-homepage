import {site} from './config/site.js'

const $=selector=>document.querySelector(selector)
const root=document.documentElement
const {labels}=site

function environment(){
  const toggle=$('#settings'),panel=$('#adjustments'),theme=$('#theme-toggle')
  function reflectTheme(){
    const dark=root.dataset.theme==='dark'
    theme.setAttribute('aria-label',dark?labels.lightTheme:labels.darkTheme)
    $('meta[name=theme-color]').content=getComputedStyle(root).getPropertyValue('--paper').trim()
  }
  theme.addEventListener('click',()=>{
    root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
    try {localStorage.theme=root.dataset.theme} catch {}
    reflectTheme()
    window.dispatchEvent(new Event('light-change'))
  })
  reflectTheme()
  function expand(open){
    toggle.setAttribute('aria-expanded',String(open))
    toggle.setAttribute('aria-label',open?labels.closeSettings:labels.settings)
    panel.hidden=!open
  }
  toggle.addEventListener('click',()=>expand(panel.hidden))
  const outside=e=>{if(!panel.hidden&&!e.target.closest('.environment'))expand(false)}
  document.addEventListener('click',outside)
  document.addEventListener('focusin',outside)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden){e.preventDefault();expand(false);toggle.focus()}
  })
  $('.environment').hidden=false
}

// The small prints remain plain image links when scripting is unavailable.
document.addEventListener('click',e=>{
  const link=e.target.closest('.print-link'),dialog=$('#print')
  if(!dialog)return
  if(dialog.open&&(e.target===dialog||e.target.closest('#print button')))dialog.close()
  if(!link||e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
  e.preventDefault()
  const figure=dialog.querySelector('figure')
  figure.querySelector('img')?.remove()
  figure.prepend(link.querySelector('img').cloneNode())
  $('#print-title').textContent=document.getElementById(link.closest('article').getAttribute('aria-labelledby')).textContent
  dialog.showModal()
})

async function start(){
  root.dataset.renderer='html'
  if(!$('#world-canvas').getContext('webgl2',{antialias:true,alpha:true}))return

  // A first tap on the static view during construction still selects a lookout.
  let pending
  function queue(e){
    const link=e.target.closest('.waypoint')
    if(!link||e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
    e.preventDefault()
    pending=link
  }
  document.addEventListener('click',queue)
  try{
    const scene=await import('./scene.js')
    await scene.start()
  }catch(error){console.warn('3D unavailable',error)}
  finally{
    document.removeEventListener('click',queue)
    pending?.click()
  }
}

environment()
start()
