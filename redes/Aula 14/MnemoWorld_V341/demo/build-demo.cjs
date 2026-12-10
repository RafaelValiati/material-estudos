// Gere novamente o demo standalone após `npm install` na raiz do projeto:
// node demo/build-demo.cjs
const path=require('path');
const fs=require('fs');
const ts=require('typescript');
const root=path.resolve(__dirname,'..');
let html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const parts=['forestRegions.ts','forestLogic.ts','forestArt.ts','forestEcology.ts','forestPainter.ts','forestEngine.ts'].map(name=>{
  let code=ts.transpileModule(fs.readFileSync(path.join(root,'src',name),'utf8'),{
    fileName:name,compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}
  }).outputText;
  code=code.replace(/^import\s[^\n]*$/gm,'').replace(/^export\s*\{[^\n]*$/gm,'').replace(/\bexport /g,'');
  return code;
});
const code=parts.join('\n')+'\n'+fs.readFileSync(path.join(__dirname,'harness.js'),'utf8');
html=html.replace('/* GAME_LIB */','').replace('/* GAME_APP */',code);
fs.writeFileSync(path.join(__dirname,'standalone.html'),html);
console.log('Demo offline criado: demo/standalone.html');
