import sharp from 'sharp'
import {readdir} from 'node:fs/promises'
import {site} from '../src/config/site.js'
import {escape} from './template.js'
import {withBrowser} from './browser.js'
import {printCover} from './prints.js'

async function poster(){
  const module=(await readdir('dist')).find(name=>name.startsWith('scene-'))
  await withBrowser(async(browser,url)=>{
    const page=await browser.newPage({viewport:{width:1200,height:1200}})
    const errors=[]
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(url+'robots.txt')
    await page.setContent('<style>*{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>')
    const areas=Object.keys(site.nav).slice(1).map((id,i)=>['area-'+id,1440,900,i+1])
    for(const [name,width,height,initial=0] of [['entrance',1440,900],['entrance-narrow',660,1360],...areas]){
    await page.setViewportSize({width,height})
    const image=await page.evaluate(async ([module,initial])=>{
      const {createWorld}=await import('./'+module)
      const canvas=document.querySelector('canvas')
      const shot=await createWorld(canvas,{poster:true,initial})
      const data=canvas.toDataURL().split(',')[1]
      shot.dispose()
      return data
    },[module,initial])
    if(errors.length)throw new Error(errors.join('\n'))
    // Preserve subtle material tones through the subsequent OG resize.
    await sharp(Buffer.from(image,'base64')).webp({quality:91}).toFile(`dist/${name}.webp`)
    }
  })
}

export async function generateImages(theme){
  const accent=theme['--accent']
  await poster()
  const share=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" fill="white" font-family="Noto Sans SC">
    <text x="68" y="551" font-size="32" font-weight="600" stroke="${accent}" stroke-width="2" paint-order="stroke">${escape(site.greeting+site.name+site.homeLine)}</text></svg>`)
  await sharp('dist/entrance.webp').resize(1200,630).composite([{input:share}]).png().toFile('dist/og-cover.png')
  for(const {cover} of site.projects)await printCover(cover,theme)
}
