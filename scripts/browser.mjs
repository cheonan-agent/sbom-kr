// Offline end-to-end suite for the release file. No development server required.
import {chromium} from 'playwright-core'
import {existsSync,mkdtempSync,readFileSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
import {isDeepStrictEqual} from 'node:util'
import {generatorFixtures} from './generator-fixtures.mjs'
const browserPath=[process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(x=>x&&existsSync(x))
const browser=await chromium.launch({executablePath:browserPath,headless:true})
const ctx=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1376,height:900}})
const attempts=[], errors=[]
ctx.on('request',req=>{if(!/^(file:|blob:|data:)/.test(req.url()))attempts.push(req.resourceType())})
await ctx.route(/^https?:/,route=>route.abort())
const page=await ctx.newPage()
page.setDefaultTimeout(6000)
page.on('pageerror',()=>errors.push('pageerror'))
page.on('console',m=>{if(m.type()==='error')errors.push('console')})
const report=page.locator('#report')
const choose=async (path)=>{
  await page.locator('#file').setInputFiles(path)
  await report.waitFor()
}
const download=async id=>{
  const [out]=await Promise.all([page.waitForEvent('download'),page.locator(id).click()])
  return readFileSync(await out.path(),'utf8')
}
const same=async(expected)=>{
  const got=JSON.parse(await download('#save-json'))
  assert(isDeepStrictEqual(got,expected),'web/CLI report mismatch')
  const meta=await page.locator('#meta').textContent()
  if(expected.excludedLockfileCount) assert(meta.includes('파일 항목 '+expected.excludedLockfileCount+'개 제외'))
  else assert(!meta.includes('파일 항목'))
}
const profiles=['base','skt-example','skai-2026','cisa-2026']
const fromCli=(...args)=>{
  const cli=spawnSync(process.execPath,['dist/cli.mjs',...args,'--json'],{encoding:'utf8',timeout:15000,windowsHide:true})
  assert.ifError(cli.error)
  assert(cli.status===0||cli.status===1,'CLI failed')
  const expected=JSON.parse(cli.stdout)
  assert.equal(cli.status,expected.exitCode)
  return expected
}
const compare=page.locator('#compare')
const verifyComparison=async (expected)=>{
  await compare.click()
  await page.locator('#comparison').waitFor()
  const got=JSON.parse(await download('#save-comparison'))
  assert(isDeepStrictEqual(got,expected),'web/CLI comparison mismatch')
  assert.deepEqual(got.reports.map(r=>r.profile),profiles)
  assert(await page.locator('#request').isHidden()&&await page.locator('#save-json').isHidden())
  assert(!/[@]|synthetic-user|PRIVATE_MARKER/.test(await report.innerText()))
  const matrix=await page.locator('#matrix tbody tr').evaluateAll(rows=>rows.map(row=>({
    id:row.dataset.rule,diff:row.dataset.diff,
    cells:[...row.querySelectorAll('td')].map(td=>({status:td.className,label:td.lastElementChild.textContent})),
  })))
  const ids=new Set(expected.reports.flatMap(r=>r.applied))
  assert.deepEqual(new Set(matrix.map(row=>row.id)),ids)
  const cards=await page.locator('#profile-cards button').evaluateAll(buttons=>buttons.map(b=>
    [...b.querySelectorAll('b')].map(n=>Number(n.textContent))))
  for(const [i,r] of expected.reports.entries()){
    const totals=[0,0]
    for(const {id,cells} of matrix){
      const findings=r.findings.filter(f=>f.id===id)
      const count=findings.reduce((n,f)=>n+f.count,0)
      const status=!r.applied.includes(id)?'na':findings.some(f=>f.level==='block')?'block':count?'warn':'clear'
      assert.equal(cells[i].status,status)
      if(count){
        const blocks=findings.reduce((n,f)=>n+(f.level==='block'?f.count:0),0)
        const parts=[]
        if(blocks)parts.push('필수 보완 '+blocks+'건')
        if(count>blocks)parts.push('검토 '+(count-blocks)+'건')
        assert.equal(cells[i].label,parts.join(' / '))
        totals[status==='block'?0:1]++
      }
    }
    assert.deepEqual(cards[i],totals)
  }
  const changed=matrix.filter(row=>new Set(row.cells.map(c=>c.status+c.label)).size>1)
  assert.deepEqual(matrix.filter(row=>row.diff==='true'),changed)
}
const compareProfiles=async file=>{
  await choose(file)
  const expected=fromCli('check',file,'--compare')
  await verifyComparison(expected)
  await page.locator('#profile-cards [data-profile=base]').click()
  for(const profile of profiles){
    await page.locator('[value="'+profile+'"]').check()
    await report.waitFor()
    const single=fromCli('check',file,'--profile',profile)
    assert(isDeepStrictEqual(single,expected.reports.find(r=>r.profile===profile)),'single/compared mismatch')
    await same(single)
    assert(!/[@]|synthetic-user/.test(await report.innerText()))
  }
  await page.locator('[value=base]').check()
  await report.waitFor()
}
const screen=async name=>{
  if(process.env.SBOM_KR_SCREENSHOTS)await page.screenshot({path:resolve(process.env.SBOM_KR_SCREENSHOTS,name+'.png'),fullPage:true})
}
try{
  await page.goto(pathToFileURL(resolve('dist/sbom-kr.html')).href)
  await report.waitFor()
  await same(JSON.parse(readFileSync('contracts/expected/supplier.skt-example.json','utf8').replace('"skt-example"','"base"')))
  await screen('initial')
  const demo=fromCli('demo','--compare')
  await verifyComparison(demo)
  await page.locator('#differences').check()
  assert.equal(await page.locator('#matrix tbody tr[data-diff=false]:visible').count(),0)
  await screen('comparison')
  await page.locator('#matrix tr[data-rule=CMP-04] td:nth-of-type(3) button').click()
  assert(await page.locator('[value=skai-2026]').isChecked())
  assert(await page.locator('#items details[data-rule=CMP-04][open]').first().isVisible())
  await report.waitFor()
  await same(JSON.parse(readFileSync('contracts/expected/supplier.skai-2026.json','utf8')))
  await page.locator('#request').click()
  await page.locator('#owner').selectOption('supplier')
  const letter=await download('#save-md')
  assert(letter.includes('CMP-04') && !letter.includes('SHR-02') && !letter.includes('synthetic-user'))
  await page.locator('#letter button').first().click()
  await compare.click()
  await page.locator('#profile-cards [data-profile=cisa-2026]').click()
  await same(demo.reports[3])
  await page.locator('#request').click()
  assert((await download('#save-md')).includes('CISA 2026'))
  await page.keyboard.press('Escape')
  await page.locator('[value=base]').check()
  await report.waitFor()
  await page.locator('#demo-spdx').click()
  await report.waitFor()
  await same(JSON.parse(readFileSync('contracts/expected/repo.base.json','utf8')))
  const files=['fixtures/express.redacted.spdx.json']
  await page.locator('#demo-express').click()
  await report.waitFor()
  await same(JSON.parse(execFileSync(process.execPath,['dist/cli.mjs','check',files[0],'--json'])))
  if(process.env.SBOM_KR_UI && process.env.SBOM_KR_API) files.push(process.env.SBOM_KR_UI,process.env.SBOM_KR_API)
  if(process.env.SBOM_KR_CDX)files.push(process.env.SBOM_KR_CDX)
  for(const file of files) await compareProfiles(file)
  const originals=generatorFixtures()
  // None of the originals is CycloneDX 1.5, which names a producer in a different field.
  const older={...JSON.parse(readFileSync('contracts/inputs/supplier.cdx.json','utf8')),specVersion:'1.5'}
  older.components[1].author='Example developers'
  const samples=[...originals,{name:'supplier-1.5.cdx.json',bytes:JSON.stringify(older)}]
  const dir=mkdtempSync(resolve(tmpdir(),'sbom-kr-web-'))
  try{
    for(const {name,bytes} of samples){
      const path=resolve(dir,name)
      writeFileSync(path,bytes,{flag:'wx'})
      try{await compareProfiles(path)}finally{unlinkSync(path)}
    }
  }finally{rmdirSync(dir)}
  await choose(files[1]||files[0])
  await screen('review')
  await page.locator('[data-category=privacy]').click()
  assert.equal(await page.locator('#items details').count(),1)
  await page.locator('#all').click()
  await page.locator('#request').click()
  await screen('request')
  await page.keyboard.press('Escape')
  for(const width of [320,390,740,810,960,1150]){
    await page.setViewportSize({width,height:850})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+width)
    if(width===390)await screen('mobile')
    await compare.click()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'comparison overflow at '+width)
    if(width===390)await screen('comparison-mobile')
    await compare.click()
  }
  await compare.click()
  await page.locator('#clear').click()
  assert(await report.isHidden())
  assert.equal(await page.locator('#matrix tbody tr').count(),0)
  assert.equal(await page.locator('#profile-cards button').count(),0)
  await page.locator('#demo-cdx').click()
  await report.waitFor()
  await compare.click()
  await page.locator('#file').setInputFiles({name:'secret-demo.json',mimeType:'application/json',buffer:Buffer.from('{"bad":"do-not-echo"')})
  await page.locator('#status.error').waitFor()
  assert(await report.isHidden())
  assert.equal(await page.locator('#matrix tbody tr').count(),0)
  assert(!/do-not-echo|secret-demo/.test(await page.locator('body').innerText()))
  const fixture=JSON.parse(readFileSync('contracts/inputs/supplier.cdx.json','utf8'))
  fixture.components[0].purl='invalid'
  delete fixture.components[1].purl
  fixture.components[0].name='<img src="https://example.invalid" onerror="alert(1)">'
  const payload=JSON.stringify(fixture)
  await page.locator('#drop').evaluate((box,body)=>{
    const dt=new DataTransfer()
    dt.items.add(new File([body],'example.json',{type:'application/json'}))
    box.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))
  },payload)
  await report.waitFor()
  assert.equal(await page.locator('img').count(),0)
  assert.equal(await page.locator('#origin').textContent(),'내 파일')
  assert(await page.locator('#single').isVisible())
  await compare.click()
  assert(!(await download('#save-comparison')).includes('example.invalid'))
  assert.equal(await page.locator('#matrix tr[data-rule=CMP-02] td:nth-of-type(2) button').textContent(),
    '필수 보완 1건 / 검토 1건')
  assert.equal(errors.length,0)
  assert.equal(attempts.length,0)
  console.log(JSON.stringify({browser:browser.version(),offline:true,externalRequests:0,errors:0,
    webCliPairs:(files.length+samples.length)*profiles.length,generatorPairs:originals.length*profiles.length,
    comparisons:files.length+samples.length+1,generatorComparisons:originals.length,drillDown:true,
    exampleChecks:4,profileSwitch:true,recipientDownload:true,dragAndDrop:true,viewportWidths:6,reset:true,malformedInput:true}))
} finally { await browser.close() }
