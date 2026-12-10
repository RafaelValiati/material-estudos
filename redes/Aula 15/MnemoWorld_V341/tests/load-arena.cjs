// Bundle the same TypeScript modules used by Vite, including their shared catalog.
const {buildSync}=require('esbuild');
const vm=require('node:vm');
const path=require('node:path');
module.exports=function(moduleName,storage){
 const built=buildSync({entryPoints:[path.join(__dirname,'../src',moduleName+'.ts')],write:false,bundle:true,format:'cjs',platform:'node'});
 const module={exports:{}};
 vm.runInNewContext(built.outputFiles[0].text,{module,exports:module.exports,localStorage:storage,Math,Date,console});
 return module.exports;
};
