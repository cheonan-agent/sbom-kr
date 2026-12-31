import type {Comparison,Profile,RuleId} from '../../../packages/core/src/types.ts'
import {cellText,comparisonRows,profileNames,titles} from '../../../packages/reports/src/index.ts'

const labels={block:'필수 보완',warn:'검토',clear:'지적 없음',na:'미적용'}
const short:Record<Profile,string>={
  base:'기본 점검','skt-example':'SKT 공급사','skai-2026':'의료기기 입찰','cisa-2026':'CISA 2026',
}

function element<K extends keyof HTMLElementTagNameMap>(tag:K,text:string,cls=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  return node
}

export function comparisonPanel(select:(profile:Profile,rule?:RuleId)=>void){
  const cards=document.getElementById('profile-cards')!
  const header=document.querySelector<HTMLTableSectionElement>('#matrix thead')!
  const body=document.querySelector<HTMLTableSectionElement>('#matrix tbody')!
  const differences=document.querySelector<HTMLInputElement>('#differences')!
  const empty=document.getElementById('no-differences')!

  function filter(){
    let visible=0
    for(const row of body.rows){
      row.hidden=differences.checked&&row.dataset.diff==='false'
      if(!row.hidden)visible++
    }
    empty.hidden=visible>0
  }
  differences.onchange=filter

  function clear(){
    cards.replaceChildren()
    header.replaceChildren()
    body.replaceChildren()
    differences.checked=false
    empty.hidden=true
  }

  // Cards count a rule once by its highest severity. Cells also show
  // warning counts separately when the same rule has blockers.
  function show(comparison:Comparison){
    const rows=comparisonRows(comparison)
    const {reports}=comparison
    const head=element('tr','')
    head.append(element('th','점검 항목'))
    cards.replaceChildren()
    for(const [i,{profile}] of reports.entries()){
      const name=profileNames[profile]
      const th=element('th',short[profile])
      th.scope='col'
      head.append(th)
      const card=element('button','')
      card.dataset.profile=profile
      card.append(element('strong',name))
      for(const status of ['block','warn'] as const){
        const n=rows.filter(row=>row.cells[i].status===status).length
        const stat=element('span',labels[status],status+(n?'':' zero'))
        stat.append(element('b',String(n)))
        card.append(stat)
      }
      card.onclick=()=>select(profile)
      cards.append(card)
    }
    header.replaceChildren(head)
    body.replaceChildren()
    for(const {id,cells} of rows){
      const row=element('tr','')
      row.dataset.rule=id
      row.dataset.diff=String(cells.some(c=>cellText(c)!==cellText(cells[0])))
      const name=element('th','')
      name.scope='row'
      name.append(element('code',id),element('span',titles[id]))
      row.append(name)
      for(const [i,result] of cells.entries()){
        const {status}=result
        const {profile}=reports[i]
        const cell=element('td','',status)
        const caption=element('span',short[profile],'column-name')
        caption.setAttribute('aria-hidden','true')
        cell.append(caption)
        if(status==='block'||status==='warn'){
          const label=cellText(result,labels.block)
          const button=element('button',label)
          button.setAttribute('aria-label',profileNames[profile]+' · '+titles[id]+' · '+label+' 보기')
          button.onclick=()=>select(profile,id)
          cell.append(button)
        } else cell.append(element('span',labels[status]))
        row.append(cell)
      }
      body.append(row)
    }
    filter()
  }
  return {show,clear}
}
