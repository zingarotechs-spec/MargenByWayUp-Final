import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'

await rm('dist', { recursive: true, force: true })
await mkdir('dist/server', { recursive: true })
await mkdir('dist/.openai', { recursive: true })
const [editorHtml, studioCss, welcome, wayupLogo, subscriptionPage, subscriptionCode, trialCode, accountTemplate, accountCode, worker] = await Promise.all([
  readFile('web/index.html', 'utf8'),
  readFile('web/studio.css', 'utf8'),
  readFile('web/welcome.html', 'utf8'),
  readFile('web/wayup.svg', 'utf8'),
  readFile('web/subscriptions.html', 'utf8'),
  readFile('worker/subscriptions.mjs', 'utf8'),
  readFile('worker/trial.mjs', 'utf8'),
  readFile('web/account.html', 'utf8'),
  readFile('worker/accounts.mjs', 'utf8'),
  readFile('worker/index.mjs', 'utf8'),
])
const editor = editorHtml.replace('</head>', () => '<style>\n' + studioCss + '</style></head>')
const pages = 'const { editor, welcome, wayupLogo, subscriptionPage, accountTemplate } = ' + JSON.stringify({ editor, welcome, wayupLogo, subscriptionPage, accountTemplate })
const entry = worker.replace("import { editor, welcome, wayupLogo, subscriptionPage, accountTemplate } from './app.mjs'", () => pages)
  .replace("import { renderSubscriptionPreview } from './subscriptions.mjs'", () => subscriptionCode)
  .replace("import { getAiTrialState, reserveAiTrial, finishAiTrial } from './trial.mjs'", () => trialCode)
  .replace("import { findMargenAccount, handleMargenAccount } from './accounts.mjs'", () => accountCode)
await writeFile('dist/server/index.js', entry)
await copyFile('.openai/hosting.json', 'dist/.openai/hosting.json')
