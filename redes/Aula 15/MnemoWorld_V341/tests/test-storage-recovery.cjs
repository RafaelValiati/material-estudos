const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const vm = require('node:vm');
const path = require('node:path');

const values = new Map();
const localStorage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key,value) => values.set(key,value),
  removeItem: key => values.delete(key)
};
let saved, failWrite = false;
const indexedDB = {open() {
  const db = {close(){},transaction() {
    const tx = {objectStore: () => ({
      get() {
        const req = {result:saved};
        queueMicrotask(() => {req.onsuccess();tx.oncomplete();});
        return req;
      },
      put(data) {
        queueMicrotask(() => {
          if(failWrite){tx.error=Error('quota');tx.onerror();return;}
          saved = structuredClone(data);
          tx.oncomplete();
        });
      }
    })};
    return tx;
  }};
  const req = {result:db};
  queueMicrotask(()=>req.onsuccess());
  return req;
}};
const moduleObject={exports:{}};
const built=buildSync({entryPoints:[path.join(__dirname,'../src/storage.ts')],write:false,bundle:true,format:'cjs',platform:'node'});
vm.runInNewContext(built.outputFiles[0].text,{module:moduleObject,exports:moduleObject.exports,window:{indexedDB},indexedDB,localStorage,crypto:require('node:crypto').webcrypto,console,Date});
(async()=>{
  const {save,load,isValidBackup}=moduleObject.exports;
  const initial=await load();
  await save({...initial,leaves:101});
  failWrite=true;
  await save({...initial,leaves:120});
  assert.equal((await load()).leaves,120,'newer fallback beats stale IndexedDB');
  failWrite=false;
  await Promise.all([save({...initial,leaves:130}),save({...initial,leaves:140})]);
  assert.equal((await load()).leaves,140);
  assert.equal(values.size,0,'confirmed save clears fallback');
  assert(isValidBackup(initial));
  assert(!isValidBackup({...initial,arenaJourney:{xp:'15'}}));
  assert(!isValidBackup({...initial,cards:[{front:'Missing schedule'}]}));
  console.log('OK · recuperação, ordem de gravação e validação de backup');
})().catch(error=>{console.error(error);process.exitCode=1});
