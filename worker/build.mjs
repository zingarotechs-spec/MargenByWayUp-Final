import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'

await rm('dist', { recursive: true, force: true })
await mkdir('dist/server', { recursive: true })
await mkdir('dist/.openai', { recursive: true })
const [editorHtml, studioCss, welcome, wayupLogo, worker] = await Promise.all([
  readFile('web/index.html', 'utf8'),
  readFile('web/studio.css', 'utf8'),
  readFile('web/welcome.html', 'utf8'),
  readFile('web/wayup.svg', 'utf8'),
  readFile('worker/index.mjs', 'utf8'),
])
const editor = editorHtml.replace('</head>', () => '<style>\n' + studioCss + '</style></head>')
const pages = 'const { editor, welcome, wayupLogo } = ' + JSON.stringify({ editor, welcome, wayupLogo })
const entry = worker.replace("import { editor, welcome, wayupLogo } from './app.mjs'", () => pages)
await writeFile('dist/server/index.js', entry)
await copyFile('.openai/hosting.json', 'dist/.openai/hosting.json')
