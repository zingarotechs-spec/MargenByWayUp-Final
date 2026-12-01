import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'

await rm('dist', { recursive: true, force: true })
await mkdir('dist/server', { recursive: true })
await mkdir('dist/.openai', { recursive: true })
const html = await readFile('web/index.html', 'utf8')
const worker = await readFile('worker/index.mjs', 'utf8')
await writeFile('dist/server/index.js', worker.replace("import html from './app.mjs'", () => 'const html = ' + JSON.stringify(html)))
await copyFile('.openai/hosting.json', 'dist/.openai/hosting.json')
