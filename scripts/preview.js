import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { once } from 'node:events'

export const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.woff2':'font/woff2',
  '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml',
  '.txt':'text/plain; charset=utf-8', '.xml':'application/xml; charset=utf-8'
}

export async function preview(port=0) {
  const server=createServer(async (req,res)=>{
    const path=req.url.split('?')[0]
    const file=path==='/' ? '/index.html' : path
    const mime=types[extname(file)]
    if(!mime || !/^\/(fonts\/)?[\w-]+\.\w+$/.test(file)) {
      res.writeHead(404).end('Not found')
      return
    }
    try {
      const content=await readFile(`dist${file}`)
      res.writeHead(200,{'Content-Type':mime, 'Cache-Control':'no-store'}).end(content)
    } catch {
      res.writeHead(404).end('Not found')
    }
  })
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  return {server, url:`http://127.0.0.1:${server.address().port}/`}
}

if (process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const { url }=await preview(Number(process.env.PORT??4173))
  console.log('Preview:',url)
}
