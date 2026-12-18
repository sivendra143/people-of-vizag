#!/usr/bin/env node
/**
 * The rendered surfaces, in a real browser, against the built site.
 *
 * The panel and the cards are what a visitor actually reads, and until now they were only checked by
 * frames someone looked at. This runs the built output in headless Chrome, waits for the scene, and
 * asserts the text on screen: the dock's count, the panel's rows, the "listed only" label, a record
 * card opening with its own name, and the honest sentence where a link does not exist.
 *
 * It prints one PASS/FAIL line per test and exits non-zero on any failure, which is the shape
 * scripts/test.mjs reads.
 */
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'

const PORT = 31700 + Math.floor(Math.random() * 200)
const CDP = 32100 + Math.floor(Math.random() * 200)
const ROOT = 'out'
const lines = []
const check = (name, ok, detail = '') => {
  const line = `${ok ? 'PASS' : 'FAIL'}  dom :: ${name}${ok ? '' : ` - ${detail}`}`
  lines.push(line)
  process.stdout.write(line + '\n')
  return ok
}
const stage = (m) => process.stderr.write(`[${((Date.now() - T0) / 1000).toFixed(1)}s] ${m}\n`)
const T0 = Date.now()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

if (!existsSync(join(ROOT, 'index.html'))) {
  console.log('FAIL  dom :: the build is present - out/index.html missing, run the build first')
  process.exit(1)
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  let url = decodeURIComponent((req.url ?? '/').split('?')[0])
  // the export is built for GitHub Pages, so every asset path carries the repo base path
  if (url.startsWith('/people-of-vizag/')) url = url.slice('/people-of-vizag'.length)
  let p = normalize(join(ROOT, url))
  if (url.endsWith('/')) p = join(p, 'index.html')
  try {
    const body = readFileSync(p)
    res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end('not found')
  }
})
await new Promise((r) => server.listen(PORT, r))

const chrome = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${CDP}`, '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--disable-dev-shm-usage', '--window-size=390,844', 'about:blank', `--user-data-dir=/tmp/domprof-${CDP}`], { stdio: 'ignore' })

let ws
for (let i = 0; i < 100 && !ws; i++) {
  await sleep(200)
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json()
    const page = list.find((t) => t.type === 'page')
    if (page?.webSocketDebuggerUrl) ws = new WebSocket(page.webSocketDebuggerUrl)
  } catch {}
}
if (!ws) {
  console.log('FAIL  dom :: chrome started - no debugging target')
  chrome.kill()
  server.close()
  process.exit(1)
}
await new Promise((r) => (ws.onopen = r))
let id = 0
const pend = new Map()
ws.onmessage = (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pend.has(m.id)) {
    const { res, rej } = pend.get(m.id)
    pend.delete(m.id)
    m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)
  }
}
const send = (method, params = {}) => new Promise((res, rej) => {
  const mid = ++id
  pend.set(mid, { res, rej })
  ws.send(JSON.stringify({ id: mid, method, params }))
})
const ev = async (expr) => {
  try {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
    return r.result?.value
  } catch {
    return undefined
  }
}

await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
stage('chrome target up, navigating')
await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/people-of-vizag/?qa=1` })

let ready = false
for (let i = 0; i < 200; i++) {
  await sleep(250)
  if (await ev('!!window.__sceneReady')) {
    ready = true
    break
  }
}
stage(`ready=${ready}`)
check('the scene reaches ready', ready, 'window.__sceneReady never set within 50 s')

await ev(`(()=>{const b=document.querySelector('.intro-cta .btn-primary')||document.querySelector('.intro-cta button');if(b)b.click();return !!b})()`)
let placesState = null
for (let i = 0; i < 100; i++) {
  await sleep(300)
  placesState = await ev('window.__placesState||null')
  if (placesState === 'ok') break
}
stage(`placesState=${placesState}`)

const dock = await ev(`(document.querySelector('.hud-find')?.innerText||'').replace(/\\s+/g,' ')`)
check('the dock states the walkable count and the total', /PLACES \(\d+ OF \d+ WALKABLE\)/.test(dock), `dock read "${dock}"`)
const dockNumbers = dock.match(/(\d+) OF (\d+) WALKABLE/)
if (dockNumbers) check('the walkable count is not greater than the total', Number(dockNumbers[1]) <= Number(dockNumbers[2]), `${dockNumbers[1]} of ${dockNumbers[2]}`)

await ev(`(()=>{const b=document.querySelector('.hud-find');if(b)b.click();return true})()`)
await sleep(900)
const rowCount = await ev(`document.querySelectorAll('.places-row').length`)
check('the places panel lists rows', rowCount >= 70, `only ${rowCount} rows`)

const listed = await ev(`[...document.querySelectorAll('.places-row')].filter(r=>/listed only/i.test(r.innerText)).map(r=>r.innerText.split('\\n')[0])`)
check('a place with no published coordinate says LISTED ONLY', Array.isArray(listed) && listed.length > 0, 'no row carried the label')
check('no row is marked listed only and on the map at once', !(listed || []).some((n) => /not on the map/i.test(n)), String(listed))

// A row that is a record with no landmark entry: Panchmeru. It walks and its card must name it.
const clicked = await ev(`(()=>{const t=[...document.querySelectorAll('.places-row')].find(x=>x.innerText.toLowerCase().startsWith('panchmeru'));if(!t)return 'missing';t.click();return 'clicked'})()`)
check('a record row can be clicked', clicked === 'clicked', `row lookup said "${clicked}"`)
await sleep(4000)
const cardName = await ev(`(()=>{const a=document.querySelector('aside.pp');return a?((a.querySelector('.pp-name')||{}).innerText||'').trim():null})()`)
check('the card that opens names the place it walked to', /panchmeru/i.test(cardName ?? ''), `card said "${cardName}"`)

// Ramyun: the shop whose menu URL was dead. Its card must say there is no menu, not offer one.
let ramyunRows = await ev(`document.querySelectorAll('.places-row').length`)
if (!ramyunRows) {
  await ev(`(()=>{const b=document.querySelector('.hud-find');if(b)b.click();return true})()`)
  await sleep(900)
  ramyunRows = await ev(`document.querySelectorAll('.places-row').length`)
}
const ramyunClick = await ev(`(()=>{const t=[...document.querySelectorAll('.places-row')].find(x=>x.innerText.toLowerCase().startsWith('ramyun'));if(!t)return 'missing';t.click();return 'clicked'})()`)
stage(`ramyun rows=${ramyunRows} click=${ramyunClick}`)
await sleep(4000)
// A branded signage row can expose its own ABOUT action instead of a generic shop action.
const opened = await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>/^Read about Ramyun/i.test(x.getAttribute('aria-label')||''));if(!b)return 'missing named Ramyun action';b.click();return 'opened'})()`)
stage('ramyun action: ' + opened)
await sleep(1300)
const ramyun = await ev(`(()=>{const cards=[...document.querySelectorAll('aside.pp')]; const c=cards.find(x=>/^ramyun/i.test(x.querySelector('.pp-name')?.textContent?.trim()||'')); return c?{name:c.querySelector('.pp-name').textContent.trim(),text:c.innerText,links:[...c.querySelectorAll('a')].map(a=>a.getAttribute('href'))}:null})()`)
stage('ramyun card ' + JSON.stringify(ramyun).slice(0, 420))
check('the named Ramyun card opens', !!ramyun, opened)
check('Ramyun says its menu is not published', /No menu or ordering page is published/i.test(ramyun?.text ?? ''), ramyun?.name ?? 'no card')
check('Ramyun offers no menu link', Array.isArray(ramyun?.links) && !ramyun.links.some((href) => /menu/i.test(href ?? '')), String(ramyun?.links))

ws.close()
chrome.kill()
server.close()
process.exit(lines.some((l) => l.startsWith('FAIL')) ? 1 : 0)
