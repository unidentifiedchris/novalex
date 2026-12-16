import { branding } from './branding.js'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
export function publish(core) {
  mkdirSync('pages', { recursive: true })
  for (const file of ['index.html', 'style.css', 'app.js', 'markdown.js'])
    copyFileSync('web/' + file, 'pages/' + file)
  for (const asset of branding) copyFileSync('web' + asset, 'pages' + asset)
  copyFileSync('NovaLex.html', 'pages/demo.html')
  writeFileSync('pages/_worker.js', core + '\n' + readFileSync('src/pages.js', 'utf8'))
}
