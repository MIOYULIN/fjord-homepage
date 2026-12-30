import {site} from './config/site.js'

// Shared loading indicator for chunked scene construction. The element
// never intercepts input: navigation stays usable while the world builds.
export function loadingIndicator(root=document){
  const el=root.querySelector('#world-loading')
  if(!el)return{update(){},done(){}}
  const stage=el.querySelector('.loading-stage'),bar=el.querySelector('.loading-track i'),pct=el.querySelector('.loading-pct')
  let shown=0
  return {
    update(fraction,key){
      el.hidden=false
      if(el.classList.contains('done')&&fraction<1){el.classList.remove('done');shown=0}
      shown=Math.max(shown,Math.min(1,fraction))
      const label=site.loadingStages[key?.replace(/-\d+$/,'')]||site.loadingStages.start
      if(stage.textContent!==label)stage.textContent=label
      bar.style.transform=`scaleX(${shown})`
      pct.textContent=Math.round(shown*100)+'%'
      el.dataset.fraction=shown.toFixed(3)
    },
    done(){
      this.update(1,'ready')
      el.classList.add('done')
    }
  }
}
