import { build } from 'esbuild'
import { readFile, writeFile, mkdir, chmod } from 'node:fs/promises'
import { createHash } from 'node:crypto'

await mkdir('dist',{recursive:true})
const normalized=async file=>(await readFile(file,'utf8')).replaceAll('\r\n','\n')
const notice=await normalized('node_modules/packageurl-js/LICENSE')
const acknowledgment='/*! packageurl-js (MIT)\n'+notice+'\n*/'
const common={bundle:true,charset:'utf8',legalComments:'none',logLevel:'warning'}
await build({...common,entryPoints:['apps/cli/src/main.ts'],platform:'node',target:'node22',format:'esm',outfile:'dist/cli.mjs',banner:{js:'#!/usr/bin/env node\n'+acknowledgment}})
await chmod('dist/cli.mjs',0o755)
const bundle=async (entry,define={})=>(await build({...common,entryPoints:['apps/web/src/'+entry+'.ts'],platform:'browser',format:'iife',target:'es2022',define,minify:true,write:false})).outputFiles[0].text
const worker=await bundle('worker')
const code=await bundle('main',{WORKER_SOURCE:JSON.stringify(worker)})
const hash=createHash('sha256').update(code).digest('base64')
if(/<\/script/i.test(code))throw new Error('Unexpected end tag')
const style=await normalized('apps/web/src/style.css')
const html=(await normalized('apps/web/src/index.html')).replace('__HASH__',hash).replace('__CSS__',()=>style).replace('__SCRIPT__',()=>code)
await writeFile('dist/sbom-kr.html',html+'\n<!-- packageurl-js\n'+notice+'-->\n')
await writeFile('dist/THIRD-PARTY-NOTICES.txt','packageurl-js 2.0.1 (MIT)\n'+notice)
await import('./artifacts.mjs')
