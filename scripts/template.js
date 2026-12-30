import * as icons from 'lucide'
import {site} from '../src/config/site.js'

const escapeMap = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }
export const escape = text => String(text).replace(/[&<>"']/g, char=>escapeMap[char])
const list=(items,view)=>items.map(view).join('')
const paragraphs=items=>list(items,p=>`<p>${escape(p)}</p>`)
const ids=Object.keys(site.nav)

function icon(name) {
  const attrs=props=>Object.entries(props).map(([key,value])=>`${key}="${escape(value)}"`).join(' ')
  const [tag,props,children] = icons[name]
  const inner=list(children,([type,attr])=>`<${type} ${attrs(attr)}/>`)
  return `<${tag} ${attrs(props)} class="icon-${name}" aria-hidden="true">${inner}</${tag}>`
}

function waypoint(id,index){
  const station=escape(site.stations[index+1])
  return `<a class="waypoint" data-stop="${index+1}" href="./${id}.html">
    <span class="place">${station}</span><span class="subject">${escape(site.nav[id])}</span>
    <span class="entry">${escape(site.entries[id])}${icon('ArrowUpRight')}</span>
  </a>`
}

function project(p,i){
  const cover=`./${escape(p.cover)}.webp`,title=escape(p.title)
  return `<input class="sr-only" type="radio" name="project" id="subject-${i}" aria-controls="project-${i}" ${i?'':'checked'}>
    <label for="subject-${i}" id="title-${i}">${title}</label>
    <article id="project-${i}" aria-labelledby="title-${i}">
      <div><p class="medium"><time>${escape(p.year)}</time> ${escape(p.type)}</p>
      <h2>${escape(p.desc)}</h2><p>${escape(p.detail)}</p></div>
      <a class="print-link" href="${cover}" aria-label="${escape(site.labels.enlarge+p.title)}">
        <img src="${cover}" width="1000" height="750" alt="${escape(p.alt)}" decoding="async">
      </a>
    </article>`
}

function note(n,i){
  return `<details ${i?'':'open'}><summary>
    <time datetime="${escape(n.date.replace('.','-'))}">${escape(n.date)}</time>
    <strong>${escape(n.title)}</strong>${icon('ChevronDown')}</summary>
    ${paragraphs(n.body)}</details>`
}

function social(s,i){
  const join=i===0?'':i===site.social.length-1?site.conjunction:'、'
  return `${escape(join)}<a href="${escape(s.url)}" rel="noreferrer" target="_blank">${escape(s.name)}</a>`
}

export function renderPage(html,id) {
  const home=id==='home',roomName=site.interiors[id]
  const strings=Object.entries({...site,...site.labels}).filter(([,v])=>typeof v==='string')
  const slots=Object.fromEntries(strings.map(([k,v])=>[k,escape(v)]))
  Object.assign(slots, {
    canonical:escape(site.url+(home?'':id+'.html')),
    pageTitle:escape(home?site.name+' | '+site.stations[0]:site.nav[id]+' | '+site.name),
    kind:home?'atlas':'record', returnLink:'./#'+id,
    entries:list(ids.slice(1),waypoint), firstStation:escape(site.stations[0]),
    station:escape(site.stations[ids.indexOf(id)]),roomName:escape(roomName),roomTitle:escape(site.nav[id]),
    image:home?'entrance':'area-'+id,
    portrait:home?'<source media="(orientation:portrait)" srcset="./entrance-narrow.webp">':'',
    sceneLabel:escape(roomName||site.sceneDescription),
    projects:list(site.projects,project),aboutText:paragraphs(site.about),
    experience:list(site.experience,e=>`<section><span>${escape(e.date)}</span>
      <h2>${escape(e.title)}</h2><p>${escape(e.text)}</p></section>`),
    notes:list(site.notes,note),letterText:paragraphs(site.letter),social:list(site.social,social),
  })
  return html.replace(/{{(\w+)}}/g,(_,key)=>slots[key]??icon(key))
}
