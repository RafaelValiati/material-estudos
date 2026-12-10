const fs=require('fs');const path=require('path');
const ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript');
const root=path.join(__dirname,'..');
const engine=fs.readFileSync(path.join(root,'src/duelEngine.ts'),'utf8');
const compiled=ts.transpileModule(engine,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},fileName:'duelEngine.ts',reportDiagnostics:true});
if(compiled.diagnostics?.length)throw new Error('Engine TS syntax errors');
const draftSource=fs.readFileSync(path.join(root,'src/arenaDraft.ts'),'utf8');
const draftCompiled=ts.transpileModule(draftSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},fileName:'arenaDraft.ts',reportDiagnostics:true});
if(draftCompiled.diagnostics?.length)throw new Error('Arena draft syntax errors');
const style=fs.readFileSync(path.join(root,'src/memoryDuel.css'),'utf8');
const harness=fs.readFileSync(path.join(__dirname,'app.js'),'utf8');
const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MnemoDuel V2.2 Arena · Monte suas cartas</title><style>
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top,#24283a,#0d121d 80%);color:white;font-family:system-ui,Arial,sans-serif}button,input,select{font:inherit}#app{max-width:1380px;width:calc(100% - 28px);margin:22px auto 50px}p{line-height:1.55}
${style}</style></head><body><div id="app" class="md-page"></div><script>window.DuelEngine=(()=>{const module={exports:{}};const exports=module.exports;${compiled.outputText};return module.exports;})();</script><script>window.ArenaDraft=(()=>{const module={exports:{}};const exports=module.exports;${draftCompiled.outputText};return module.exports;})();</script><script>${harness}</script></body></html>`;
fs.writeFileSync(path.join(root,'MnemoDuel_Arena_Legacy_Demo.html'),html);
console.log('BUILT_DEMO',fs.statSync(path.join(root,'MnemoDuel_Arena_Legacy_Demo.html')).size);
