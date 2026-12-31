import {compare, errorMessage} from '../../../packages/core/src/index.ts'
import {InputError} from '../../../packages/core/src/types.ts'
import {MAX_BYTES} from '../../../packages/core/src/input.ts'

self.onmessage=async ({data}:{data:{input:File|string}})=>{
  try {
    if(typeof data.input!=='string' && data.input.size>MAX_BYTES) throw new InputError('SIZE')
    const bytes=typeof data.input==='string'?data.input:new Uint8Array(await data.input.arrayBuffer())
    self.postMessage({comparison:compare(bytes)})
  } catch (e) { self.postMessage({error:errorMessage(e)}) }
}
