import {readFile} from 'node:fs/promises'

export async function readTheme(){
  const css=await readFile('src/styles.css','utf8')
  const block=css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1]
  if(!block)throw new Error('Theme variable block not found in src/styles.css')
  const values=Object.fromEntries([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([,key,value])=>[key.trim(),value.trim()]))
  for(const key of ['--accent','--white','--paper','--ink','--muted','--rule','--surface']){
    if(!/^#[a-f0-9]{6}$/i.test(values[key]))throw new Error(`Expected six-digit theme color: ${key}`)
  }
  return values
}
