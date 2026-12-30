import sharp from 'sharp'
import {site} from '../src/config/site.js'
import {escape} from './template.js'

const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const grade=v=>`rgb(${v},${v},${v})`
const ramp=(id,values,angle=90)=>`<linearGradient id="${id}" gradientTransform="rotate(${angle} .5 .5)">
  ${values.map((v,i)=>`<stop offset="${i/(values.length-1)}" stop-color="${grade(v)}"/>`).join('')}
</linearGradient>`

function journal(){
  return `${ramp('wall',[252,189,135],55)}${ramp('flap',[85,37,14,45])}
    <rect width="1000" height="750" fill="url(#wall)"/>
    <path d="M0 0H548L0 440ZM1000 750H30L1000 145Z" opacity=".32"/>
    <g transform="rotate(-9 500 375)">
      <path d="M128 502L860 183L1350 706V900H481Z" opacity=".53"/>
      ${series(7,i=>`<rect x="${105+i*3}" y="${162+i*7}" width="789" height="394" rx="28" fill="${grade(95-i*12)}" stroke="${grade(19)}" stroke-width="4"/>`)}
      <rect x="105" y="152" width="789" height="394" rx="28" stroke="${grade(175)}" stroke-width="5"/>
      ${series(2,i=>`<g transform="translate(${125+395*i} 172)">
        <rect width="355" height="351" rx="16" fill="url(#flap)"/>
        <text x="178" y="268" text-anchor="middle" font-size="265" font-weight="800" fill="white">${escape(site.clock[i])}</text>
        <path d="M0 177H355" stroke="black" stroke-width="8"/><path d="M0 182H355" stroke="white" opacity=".4" stroke-width="2"/>
        ${series(2,j=>`<rect x="${j*329+4}" y="155" width="18" height="42" rx="6" stroke="gray" stroke-width="3"/>`)}
      </g>`)}
      ${series(42,i=>`<rect x="${142+i*17.3}" y="568" width="6" height="${i%7?10:22}" fill="white"/>`)}
    </g>`
}

function postcard(){
  return `${ramp('sky',[49,201,248])}${ramp('stone',[255,211,168],34)}${ramp('metal',[33,234,68,15],0)}
    <rect width="1000" height="750" fill="url(#sky)"/>
    <path d="M0 340L246 223L541 354V750H0Z" fill="${grade(61)}"/>
    <path d="M0 340L246 223V750H0Z" fill="${grade(199)}"/>
    <path d="M234 338L677 41L1100 236V750H234Z" fill="url(#stone)"/>
    <path d="M677 41L1100 236V750H677Z" fill="${grade(43)}"/>
    ${series(8,i=>`<path d="M${696+i*49} ${80+i*23}v710" stroke="${grade(13)}" stroke-width="28"/>
      <path d="M234 ${350+i*72}L677 ${72+i*108}" stroke="gray" stroke-width="2"/>`)}
    ${series(6,i=>`<path d="M${239+i*87} ${335-i*58.3}V750" stroke="gray" opacity=".5" stroke-width="2"/>`)}
    <path d="M0 364L511 750H0ZM234 353L677 59V133L234 398Z" fill="${grade(28)}"/>
    <path d="M234 398L677 133V224L234 453Z" opacity=".35"/>
    <rect x="591" y="450" width="27" height="300" fill="url(#metal)"/>
    <circle cx="601" cy="423" r="142" stroke="url(#metal)" stroke-width="12"/>
    <circle cx="593" cy="418" r="138" fill="white"/>
    <circle cx="593" cy="418" r="113" stroke="${grade(23)}" stroke-width="38" fill="none"/>`
}

function recording(){
  return `${ramp('night',[4,47,5])}<rect width="1000" height="750" fill="url(#night)"/>
    <g stroke="white" opacity=".38">${series(19,i=>`<path d="M${50+i*50} 66V686" stroke-dasharray="3 10"/>`)}
    ${series(91,i=>`<path d="M${50+i*10} 65v${i%10?10:32}M${50+i*10} 686v-${i%10?10:32}" stroke-width="3"/>`)}</g>
    ${series(57,i=>{
      const z=i/56
      const points=series(201,j=>{
        const u=j/200,t=u*13-z*4
        const envelope=Math.sin(u*Math.PI)**2
        const y=272+z*233+envelope*(139*Math.sin(t)+70*Math.cos(2*t+3*z)+28*Math.sin(4*t))
        return `${j?'L':'M'}${j*5} ${y.toFixed(1)}`
      })
      return `<path d="${points}V750H0Z" fill="${grade(7+Math.round(16*z))}" stroke="${grade(Math.round(155+99*Math.sin(6*z)))}" stroke-width="${i%7?3:5}"/>`
    })}`
}

// Render a luminance plate first; map its entire tonal range through the site palette.
export async function printCover(name,theme){
  const art=({journal,postcard,particles:recording}[name]??postcard)()
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1800" viewBox="0 0 1000 750" font-family="Noto Sans SC">${art}</svg>`
  const plate=await sharp(Buffer.from(svg)).resize(1600,1200).greyscale().raw().toBuffer()
  const rgb=key=>theme[key].slice(1).match(/../g).map(v=>parseInt(v,16))
  const low=rgb('--accent'),high=rgb('--paper'),pixels=Buffer.alloc(plate.length*3)
  for(let i=0;i<plate.length;i++){
    const t=plate[i]/255
    for(let c=0;c<3;c++)pixels[i*3+c]=Math.round(low[c]+(high[c]-low[c])*t)
  }
  await sharp(pixels,{raw:{width:1600,height:1200,channels:3}}).webp({lossless:true}).toFile(`dist/${name}.webp`)
}
