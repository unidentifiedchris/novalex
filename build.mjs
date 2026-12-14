import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const core=['workflow','trello','api'].map(k=>stripTypeScriptTypes(read('src/'+k+'.ts').replace(/^import .*$/gm,'').replaceAll('export ',' '))).join('\n')
const script=read('web/app.js').replace('await fetch(\'/api\',','await offline(').replace('Perfil de demostración','Modo local · Datos del navegador').replace('await navigator.clipboard','await navigator.clipboard')
const js='const offline=(()=>{'+core+'\n'+read('src/offline.js')+'\n})();\n'+script
writeFileSync('NovaStack.html',read('web/index.html').replace(/<link[^>]+>/,()=>'<style>'+read('web/style.css')+'</style>').replace(/<script.*<\/script>/,()=>'<script type="module">'+js+'</script>'))
