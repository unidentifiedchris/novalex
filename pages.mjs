import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const core=['workflow','trello','api'].map(k=>stripTypeScriptTypes(read('src/'+k+'.ts').replace(/^import .*$/gm,'').replaceAll('export ',' '))).join('\n')
mkdirSync('pages',{recursive:true})
for(const file of ['index.html','style.css','app.js'])copyFileSync('web/'+file,'pages/'+file)
writeFileSync('pages/index.html',read('pages/index.html').replace('<div id="root"></div>','<div id="root"><main><section><h2>NovaStack</h2>Abriendo estudio…</section></main></div>'))
writeFileSync('pages/demo.html',read('NovaStack.html').replace('Modo local · Datos del navegador','Demo local · Sin conexión a D1'))
writeFileSync('pages/_worker.js',core+'\n'+read('src/pages.js'))
