// Create a runtime dependency inventory from the lockfile. Keep development
// tools out of this profile and do not infer suppliers or release evidence.
import {readFile,writeFile,copyFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const lock=JSON.parse(await readFile('package-lock.json','utf8'))
const root=lock.packages['']
const libs=Object.entries(lock.packages).filter(([key,value])=>key&&!value.dev)
if(libs.length!==1||libs[0][0]!=='node_modules/packageurl-js') {
  throw new Error('Review the runtime inventory and notices before shipping new dependencies')
}
const library=libs[0][1]
if(!library.integrity.startsWith('sha512-')) throw new Error('Check the package integrity algorithm')
const ref='pkg:npm/packageurl-js@'+library.version
// Whole seconds, so that CI can rebuild the same bytes from the recorded time.
const seconds=process.env.SOURCE_DATE_EPOCH||Math.floor(Date.now()/1000)
const stamp=new Date(Math.round(seconds*1000))
const bom={
  bomFormat:'CycloneDX',specVersion:'1.6',version:1,
  metadata:{timestamp:stamp.toISOString(),component:{type:'application','bom-ref':'sbom-kr',name:root.name,version:root.version,licenses:[{license:{id:root.license}}]},
    tools:{components:[{type:'application',name:'sbom-kr lockfile inventory',version:root.version}]}},
  components:[{type:'library','bom-ref':ref,name:'packageurl-js',version:library.version,purl:ref,
    licenses:[{license:{id:library.license}}],externalReferences:[{type:'distribution',url:library.resolved}],
    hashes:[{alg:'SHA-512',content:Buffer.from(library.integrity.slice(7),'base64').toString('hex')}]}],
  dependencies:[{ref:'sbom-kr',dependsOn:[ref]},{ref,dependsOn:[]}]
}
await writeFile('dist/runtime.cdx.json',JSON.stringify(bom,null,2)+'\n')
await copyFile('LICENSE','dist/LICENSE')
const files=['sbom-kr.html','cli.mjs','runtime.cdx.json','THIRD-PARTY-NOTICES.txt','LICENSE']
const sums=[]
for(const f of files){
  sums.push(createHash('sha256').update(await readFile('dist/'+f)).digest('hex')+'  '+f)
}
await writeFile('dist/SHA256SUMS',sums.join('\n')+'\n')
