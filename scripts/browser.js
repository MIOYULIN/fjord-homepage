import {chromium} from 'playwright-core'
import {access,mkdir,chmod,readFile} from 'node:fs/promises'
import {createReadStream,createWriteStream} from 'node:fs'
import {createBrotliDecompress} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {resolve} from 'node:path'
import {extract} from 'tar-fs'
import {types} from './preview.js'
import {extname} from 'node:path'

async function binary(){
  const override=process.env.CHROMIUM_PATH||process.env.CHROME_PATH
  if(override)return override
  const dir=resolve('.local/chrome-'+(process.getuid?.()??'local')),path=dir+'/chromium'
  await mkdir(dir,{recursive:true})
  try{await access(path);await access(dir+'/libvk_swiftshader.so')}
  catch{
    const expand=(file,to)=>pipeline(createReadStream('node_modules/@sparticuz/chromium/bin/'+file+'.br'),createBrotliDecompress(),to)
    await expand('chromium',createWriteStream(path))
    await chmod(path,0o755)
    await expand('swiftshader.tar',extract(dir,{chown:false}))
  }
  return path
}

export async function withBrowser(run){
  const env={...process.env,FONTCONFIG_FILE:resolve('.local/fonts.conf')}
  // This offline workspace supplies an optional IPC compatibility library.
  // Keep it confined to the bundled headless browser, not the build or site.
  if(!process.env.CHROMIUM_PATH&&!process.env.CHROME_PATH&&!env.LD_PRELOAD){
    const ipc=resolve('.local/offline.so')
    try{await access(ipc);env.LD_PRELOAD=ipc}catch{}
  }
  const browser=await chromium.launch({executablePath:await binary(),headless:true,
    env,
    args:['--no-sandbox','--no-zygote','--single-process','--disable-gpu-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--ignore-gpu-blocklist']})
  const url='http://127.0.0.1:4173/'
  // Route the static site in-process so the build does not need a TCP port.
  async function newPage(options){
    const page=await browser.newPage(options)
    await page.context().route('**/*',async route=>{
      const req=new URL(route.request().url())
      const file=req.pathname==='/'?'/index.html':req.pathname
      if(req.origin+'/'!==url||!/^\/(fonts\/)?[\w.-]+$/.test(file))return route.abort()
      try {
        const body=await readFile('dist'+file)
        await route.fulfill({body,contentType:types[extname(file)]})
      }catch {await route.fulfill({status:404})}
    })
    return page
  }
  try{await run({newPage},url)}finally{await browser.close()}
}
