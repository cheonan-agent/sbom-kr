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
  if(expected.excludedLockfileCount) assert(meta.includes('잠금 파일 '+expected.excludedLockfileCount+'개 제외'))
  else assert(!meta.includes('잠금 파일'))
}
const profiles=['base','skt-example','skai-2026']
const compareProfiles=async file=>{
  await choose(file)
  for(const profile of profiles){
    await page.locator('[value="'+profile+'"]').check()
    await report.waitFor()
    const cli=spawnSync(process.execPath,['dist/cli.mjs','check',file,'--json','--profile',profile],
      {encoding:'utf8',timeout:15000,windowsHide:true})
    assert.ifError(cli.error)
    assert(cli.status===0||cli.status===1,'CLI failed')
    const expected=JSON.parse(cli.stdout)
    assert.equal(cli.status,expected.exitCode)
    await same(expected)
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
  await page.locator('[value=skai-2026]').check()
  await report.waitFor()
  await same(JSON.parse(readFileSync('contracts/expected/supplier.skai-2026.json','utf8')))
  await page.locator('#request').click()
  await page.locator('#owner').selectOption('supplier')
  const letter=await download('#save-md')
  assert(letter.includes('CMP-04') && !letter.includes('SHR-02') && !letter.includes('synthetic-user'))
  await page.locator('#letter button').first().click()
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
  const dir=mkdtempSync(resolve(tmpdir(),'sbom-kr-web-'))
  try{
    for(const {name,bytes} of originals){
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
  }
  await page.locator('#clear').click()
  assert(await report.isHidden())
  await page.locator('#file').setInputFiles({name:'secret-demo.json',mimeType:'application/json',buffer:Buffer.from('{"bad":"do-not-echo"')})
  await page.locator('#status.error').waitFor()
  assert(!/do-not-echo|secret-demo/.test(await page.locator('body').innerText()))
  const fixture=JSON.parse(readFileSync('contracts/inputs/supplier.cdx.json','utf8'))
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
  assert.equal(errors.length,0)
  assert.equal(attempts.length,0)
  console.log(JSON.stringify({browser:browser.version(),offline:true,externalRequests:0,errors:0,
    webCliPairs:(files.length+originals.length)*profiles.length,generatorPairs:originals.length*profiles.length,
    exampleChecks:4,profileSwitch:true,recipientDownload:true,dragAndDrop:true,viewportWidths:6,reset:true,malformedInput:true}))
} finally { await browser.close() }
