import { copyFile, mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import subsetFont from 'subset-font'
import { site } from '../src/config/site.js'
import { renderPage, escape } from './template.js'
import {readTheme} from './theme.js'

const read = path=>readFile(path,'utf8')
const emit = (file,data)=>writeFile(`dist/${file}`,data)
const fonts='node_modules/@fontsource/noto-sans-sc'
await mkdir('dist/fonts',{recursive:true})
await mkdir('.local/fonts',{recursive:true})
await mkdir('.local/cache',{recursive:true})

const url = new URL(site.url)
if(!url.pathname.endsWith('/')) throw new Error('site.url 需要以 / 结尾')
const theme=await readTheme()
const shell=(await read('index.html')).replace('{{themePaper}}',theme['--paper'])
const pages=await Promise.all(Object.keys(site.nav).map(async id=>{
  const home=id==='home'
  const layout=home?'{{body}}':await read('pages/content.html')
  const body=await read(`pages/${id}.html`)
  const html=renderPage(shell.replace('{{layout}}',layout.replace('{{body}}',body)).replaceAll('{{area}}',id),id)
  await emit(home?'index.html':id+'.html',html)
  return html
}))
const favicon=(await read('src/favicon.svg')).replaceAll('{{accent}}',theme['--accent'])
for(const name of await readdir('dist')){
  if(/^(?:((scene|chunk|interior)-[A-Z\d]+\.js)|(?:dots|grain|massif)\.png|shape-[012]\.webp|world\.css)$/.test(name))await unlink('dist/'+name)
}
await Promise.all([
  emit('robots.txt',`User-agent: *\nAllow: /\nSitemap: ${url}sitemap.xml\n`),
  emit('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(site.nav).map(id=>`<url><loc>${escape(url.href)}${id==='home'?'':id+'.html'}</loc></url>`).join('')}</urlset>`),
  emit('favicon.svg',favicon),
  readFile('src/heading.woff2.b64','utf8').then(t=>writeFile('dist/fonts/heading.woff2',Buffer.from(t.trim(),'base64'))),
  copyFile(`${fonts}/LICENSE`,'dist/fonts/OFL.txt'),
  ...['three','lucide'].map(lib=>copyFile(`node_modules/${lib}/LICENSE`,`dist/${lib}-license.txt`)),
  build({entryPoints:{app:'src/app.js',styles:'src/world.css'},outdir:'dist',bundle:true,minify:true,format:'esm',splitting:true,chunkNames:'[name]-[hash]',target:'es2020',external:['./fonts/*'],tsconfigRaw:{}}),
])

// Include dynamic messages and all printable ASCII, even when not in the initial DOM.
const ascii=Array.from({length:95},(_,i)=>String.fromCharCode(i+32)).join('')
const chars=[...new Set(pages.join('')+JSON.stringify(site)+ascii)].join('')
for (const weight of [400,600,800]) {
  const source=await readFile(`${fonts}/files/noto-sans-sc-chinese-simplified-${weight}-normal.woff`)
  const woff2=await subsetFont(source,chars,{targetFormat:'woff2'})
  await emit(`fonts/${weight}.woff2`,woff2)
  await writeFile(`.local/fonts/${weight}.ttf`,await subsetFont(source,chars,{targetFormat:'truetype'}))
}

// Keep the local artwork independent of system fonts.
process.env.FONTCONFIG_FILE=resolve('.local/fonts.conf')
await writeFile(process.env.FONTCONFIG_FILE,`<fontconfig><dir>${escape(resolve('.local/fonts'))}</dir><cachedir>${escape(resolve('.local/cache'))}</cachedir></fontconfig>`)
const {generateImages}=await import('./artwork.js')
await generateImages(theme)
console.log('Built dist/: HTML, CSS, JS, fonts, local illustrations, OG and crawler files.')
