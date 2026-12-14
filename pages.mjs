import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
export function publish(core) {
  mkdirSync('pages', { recursive: true })
  for (const file of ['index.html', 'style.css', 'app.js', 'markdown.js'])
    copyFileSync('web/' + file, 'pages/' + file)
  copyFileSync('NovaLex.html', 'pages/demo.html')
  writeFileSync('pages/_worker.js', core + '\n' + readFileSync('src/pages.js', 'utf8'))
}
