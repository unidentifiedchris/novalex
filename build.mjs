import { branding } from './branding.js'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const read = (p) => readFileSync(p, 'utf8')
const core = ['workflow', 'board', 'assignments', 'sync', 'hooks', 'trello', 'findings', 'api']
  .map((k) =>
    stripTypeScriptTypes(
      read('src/' + k + '.ts')
        .replace(/^import .*$/gm, '')
        .replaceAll('export ', ' '),
    ).replace(/[ \t]+$/gm, ''),
  )
  .join('\n')
const profiles = read('src/profiles.js').replace(/^export .*$/gm, '')
const vendor =
  '/*! markdown-it\n' +
  read('node_modules/markdown-it/LICENSE') +
  '*/\n' +
  read('node_modules/markdown-it/dist/browser/markdown-it.umd.min.js').replace(/^\/\/# sourceMappingURL=.*$/gm, '')
writeFileSync('web/markdown.js', vendor)
const script =
  stripTypeScriptTypes(read('src/trello.ts').replace('export ', '')) +
  '\n' +
  [
    'common',
    'trello',
    'tasks',
    'menu',
    'sidebar',
    'navigation',
    'home',
    'study',
    'research',
    'review',
    'report',
    'forms',
    'actions',
  ]
    .map((k) => read('ui/' + k + '.js'))
    .join('\n')
writeFileSync('web/app.js', script)
const js = 'const offline=(()=>{' + core + '\n' + read('src/offline.js') + '\n})();\n' + profiles + '\n' + script
const standalone = read('web/index.html')
  .replace('<link rel="stylesheet" href="/style.css">', () => '<style>' + read('web/style.css') + '</style>')
  .replace(
    '<script src="/markdown.js"></script>',
    () => '<script>' + vendor.replaceAll('</script', '<\\/script') + '\n</script>',
  )
  .replace('<script type="module" src="/app.js"></script>', () => '<script type="module">' + js + '</script>')
const embedded = branding.reduce((html, asset) => {
  const uri = 'data:image/png;base64,' + readFileSync('web' + asset).toString('base64')
  return html.replaceAll('"' + asset + '"', '"' + uri + '"')
}, standalone)
writeFileSync('NovaLex.html', embedded)
const { publish } = await import('./pages.mjs')
publish(core + '\n' + profiles)
