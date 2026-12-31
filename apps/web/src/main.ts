import {action,basis,category,categoryNames,cisaScope,owners,positions,profileNames,reasons,requestMarkdown,titles,type Category} from '../../../packages/reports/src/index.ts'
import type {Comparison,Report,Profile,Owner,RuleId} from '../../../packages/core/src/types.ts'
import {comparisonPanel} from './comparison.ts'
import cdx from '../../../contracts/inputs/supplier.cdx.json' with {type:'json'}
import spdx from '../../../contracts/inputs/repo.spdx.json' with {type:'json'}
import express from '../../../fixtures/express.redacted.spdx.json' with {type:'json'}
declare const WORKER_SOURCE:string
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const tag=<K extends keyof HTMLElementTagNameMap>(type:K,cls:string,text?:string)=>{
  const node=document.createElement(type)
  node.className=cls
  if(text!==undefined)node.textContent=text
  return node
}
const profile=()=>document.querySelector<HTMLInputElement>('input[name=profile]:checked')!.value as Profile
const status=el('status'),file=el<HTMLInputElement>('file'),drop=el('drop')
const samples={cdx,spdx,express}
let source:File|keyof typeof samples|undefined='cdx'
let active:Worker|undefined, result:Report|undefined, filter:Category|undefined
let comparison:Comparison|undefined, comparing=false
const panel=comparisonPanel(selectProfile)
el('cisa-scope').textContent=cisaScope
const preview=el<HTMLTextAreaElement>('preview'), owner=el<HTMLSelectElement>('owner')
const categories=Object.keys(categoryNames) as Category[]
const json=(r:Report|Comparison)=>JSON.stringify(r,null,2)+'\n'
function displayItems() {
  const r=result!
  const items=el('items')
  items.replaceChildren()
  const grouped=categories.flatMap(c=>r.findings.filter(f=>category(f)===c))
  const rows=grouped.filter(f=>!filter||category(f)===filter)
  el('list-title').textContent=filter?categoryNames[filter]:'점검 항목'
  el('all').hidden=!filter
  for(const b of el('stats').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.category===filter))
  if(!rows.length)items.append(tag('p','placeholder','이 유형에 해당하는 항목이 없습니다.'))
  for(const [i,f] of rows.entries()){
    const details=tag('details',category(f))
    details.dataset.rule=f.id
    details.open=i===0
    const summary=tag('summary','')
    summary.append(tag('span','code',f.id),tag('strong','',titles[f.id]),tag('span','desc',reasons[f.reason]),tag('span','num',f.count+'건'))
    const inner=tag('div','detail')
    inner.append(tag('p','who',owners[f.owner]+' · '+action(f,r.profile)),tag('p','',categoryNames[category(f)]+'  /  '+basis(f,r.profile)),tag('code','',positions(f)))
    details.append(summary,inner)
    items.append(details)
  }
}
function display(){
  if(!comparison)return
  const r=comparison.reports.find(item=>item.profile===profile())!
  status.hidden=true
  el('report').hidden=false
  result=r
  filter=undefined
  el('single').hidden=comparing
  el('comparison').hidden=!comparing
  el('compare').setAttribute('aria-expanded',String(comparing))
  el('compare').querySelector('span')!.textContent=comparing?'개별 결과':'기준별 비교'
  el('result-title').textContent=comparing?'기준별 비교':'검사 결과'
  el('request').hidden=el('save-json').hidden=comparing
  el('save-comparison').hidden=!comparing
  el('origin').textContent=source instanceof File?'내 파일':source==='express'?'Express · 연락처 대체':'예제 파일'
  el('meta').textContent=(comparing?'전체 '+comparison.reports.length+'개 기준':profileNames[r.profile])+
    '  ·  '+r.format+'  ·  제품 후보 '+r.productCount+'개  ·  부품 '+r.componentCount+'개'+(comparing?'':'  ·  규칙 '+r.applied.length+'개')
  if(r.excludedLockfileCount) el('meta').textContent+='  ·  파일 항목 '+r.excludedLockfileCount+'개 제외'
  el('cisa-scope').hidden=!comparing&&r.profile!=='cisa-2026'
  el('empty').hidden=r.componentCount!==0
  if(comparing)return panel.show(comparison)
  const stats=el('stats')
  stats.replaceChildren()
  for(const c of categories) {
    const unique=new Set(r.findings.filter(f=>category(f)===c).map(f=>f.id)).size
    const b=tag('button',c)
    b.dataset.category=c
    b.append(tag('span','',categoryNames[c]),tag('b','',String(unique)))
    b.setAttribute('aria-label',categoryNames[c]+' 규칙 '+unique+'개')
    b.onclick=()=>{filter=filter===c?undefined:c;displayItems()}
    stats.append(b)
  }
  displayItems()
}
function selectProfile(selected:Profile,rule?:RuleId){
  el<HTMLInputElement>('profile-'+selected).checked=true
  comparing=false
  display()
  const rows=el('items').querySelectorAll<HTMLDetailsElement>('details')
  let target=el('result-title')
  if(rule)for(const row of rows){
    row.open=row.dataset.rule===rule
    if(row.open&&target.id==='result-title')target=row.querySelector('summary')!
  }
  target.focus()
  target.scrollIntoView({block:'nearest'})
}
function reset(){
  active?.terminate()
  active=undefined
  result=undefined
  comparison=undefined
  if(!source)comparing=false
  panel.clear()
  filter=undefined
  el<HTMLDialogElement>('letter').close()
  preview.value=''
  owner.replaceChildren()
  file.value=''
  el('items').replaceChildren()
  el('stats').replaceChildren()
  el('meta').textContent=''
  el('report').hidden=true
  status.hidden=false
  status.className=''
  status.textContent='파일을 선택하거나 예제를 눌러 검사하세요.'
  for(const key of Object.keys(samples))el('demo-'+key).setAttribute('aria-pressed',String(source===key))
}
function fail(message:string){
  source=undefined
  reset()
  status.className='error'
  status.textContent=message
}
function run(){
  reset()
  if(!source)return
  status.textContent='이 기기에서 검사 중…'
  const url=URL.createObjectURL(new Blob([WORKER_SOURCE],{type:'text/javascript'}))
  try{
    const w=new Worker(url)
    active=w
    w.onmessage=({data})=>{
      if(active!==w)return
      w.terminate()
      active=undefined
      if(data.error)fail(data.error)
      else {
        comparison=data.comparison
        display()
      }
    }
    w.onerror=e=>{e.preventDefault();if(active===w)fail('검사기를 시작할 수 없습니다. 오프라인 CLI를 이용하세요.')}
    const input=source instanceof File?source:JSON.stringify(samples[source])
    w.postMessage({input})
  } catch {fail('브라우저에서 로컬 검사를 사용할 수 없습니다. CLI를 이용하세요.')}
  finally{URL.revokeObjectURL(url)}
}
function openFiles(files:FileList|null){
  if(!files||files.length!==1)return fail('JSON 파일을 한 번에 하나씩 선택하세요.')
  source=files[0]
  run()
}
drop.onclick=()=>file.click()
file.onchange=()=>openFiles(file.files)
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>e.preventDefault()
drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')}
drop.ondragleave=()=>drop.classList.remove('drag')
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');openFiles(e.dataTransfer?.files??null)}
el('demo-cdx').onclick=()=>{source='cdx';run()}
el('demo-spdx').onclick=()=>{source='spdx';run()}
el('demo-express').onclick=()=>{source='express';run()}
el('clear').onclick=()=>{source=undefined;reset()}
for(const b of document.querySelectorAll<HTMLInputElement>('[name=profile]')){
  b.id='profile-'+b.value
  b.onclick=()=>{comparing=false;display()}
}
el('compare').onclick=()=>{
  comparing=!comparing
  display()
}
el('all').onclick=()=>{filter=undefined;displayItems()}
el('about').onclick=()=>el<HTMLDialogElement>('manual').showModal()
function download(name:string,content:string,mime:string){
  const link=tag('a','')
  link.href=URL.createObjectURL(new Blob([content],{type:mime+';charset=utf-8'}))
  link.download=name
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
el('save-json').onclick=()=>{if(result&&!comparing)download('report.json',json(result),'application/json')}
el('save-comparison').onclick=()=>{if(comparison&&comparing)download('comparison.json',json(comparison),'application/json')}
function letter(){
  preview.value=requestMarkdown(result!,owner.value as Owner||undefined)
  el('copied').textContent='원문 값은 제외됩니다.'
}
owner.onchange=letter
el('request').onclick=()=>{
  if(!result||comparing)return
  owner.replaceChildren(new Option('전체 담당자',''))
  for(const key of new Set(result.findings.map(f=>f.owner)))owner.add(new Option(owners[key],key))
  letter()
  el<HTMLDialogElement>('letter').showModal()
}
el('copy').onclick=async ()=>{
  try{await navigator.clipboard.writeText(preview.value);el('copied').textContent='복사했습니다.'}
  catch{preview.focus();preview.select();el('copied').textContent='선택된 문구를 복사하세요.'}
}
el('save-md').onclick=()=>download('request.md',preview.value,'text/markdown')
run()
