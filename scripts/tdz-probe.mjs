// Why did 9f89816 break district entry? Build it with production source maps and read the real stack.
// Prints every pageerror (with stack) and console error, and writes the same to $GITHUB_STEP_SUMMARY.
import { createServer } from 'node:http'
import { readFile, appendFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = resolve(process.argv[2] || 'out')
const PREFIX = (process.argv[3] || '/people-of-vizag').replace(/\/$/, '')
const PORT = 4173
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.map': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

const lines = []
const say = (s) => { lines.push(s); console.log(s) }
const summary = async () => {
  if (!process.env.GITHUB_STEP_SUMMARY) return
  await appendFile(process.env.GITHUB_STEP_SUMMARY, ['## tdz probe', '', '```', ...lines, '```', ''].join('\n')).catch(() => {})
}

const server = createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0]
  if (!url.startsWith(PREFIX)) return res.writeHead(404).end('outside')
  let rel = normalize(url.slice(PREFIX.length)).replace(/^(\.\.[/\\])+/, '')
  if (rel === '' || rel === '/' || rel.endsWith('/')) rel = join(rel, 'index.html')
  try {
    const body = await readFile(join(ROOT, rel))
    res.writeHead(200, { 'content-type': TYPES[extname(rel).toLowerCase()] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end('missing ' + rel)
  }
})
await new Promise((r) => server.listen(PORT, '127.0.0.1', r))
say('serving ' + ROOT)


// The browser does not apply source maps to Error.stack, so map the failing position by hand.
async function mapPosition() {
  try {
    const { readdir } = await import('node:fs/promises')
    const { SourceMapConsumer } = await import('source-map')
    const dir = join(ROOT, '_next/static/chunks')
    const files = (await readdir(dir)).filter((f) => f.endsWith('.js.map'))
    say('maps found: ' + files.length)
    for (const f of files) {
      const raw = JSON.parse(await readFile(join(dir, f), 'utf8'))
      const c = await new SourceMapConsumer(raw)
      for (const [line, column] of [[1619, 63996], [1619, 63986]]) {
        const pos = c.originalPositionFor({ line, column })
        if (pos && pos.source) say(`map ${f} ${line}:${column} -> ${pos.source}:${pos.line}:${pos.column} ${pos.name || ''}`)
      }
      if (c.destroy) c.destroy()
    }
  } catch (e) {
    say('mapping failed: ' + (e && e.message ? e.message : String(e)))
  }
}

try {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox', '--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => say('PAGEERROR: ' + (e && e.message) + '\nSTACK:\n' + (e && e.stack ? e.stack : '(no stack)')))
  page.on('console', (m) => { if (m.type() === 'error') say('CONSOLE ERROR: ' + m.text().slice(0, 600)) })

  await page.goto(`http://127.0.0.1:${PORT}${PREFIX}/?cb=${Date.now()}`, { waitUntil: 'load', timeout: 60_000 })
  await page.waitForSelector('canvas', { timeout: 60_000 })
  await page.waitForTimeout(3500)
  await page.keyboard.press('Enter')
  const up = await page.waitForFunction(() => /PLACES ·/.test(document.body.innerText), null, { timeout: 60_000 }).then(() => true).catch(() => false)
  say('city loaded: ' + up)

  const opened = await page.evaluate(() => { const el = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Districts of Vizag')); if (!el) return false; el.click(); return true })
  say('city list opened: ' + opened)
  await page.waitForTimeout(2500)
  const clicked = await page.evaluate(() => { const rows = [...document.querySelectorAll('button')].filter((x) => /JODUGULLAPALEM/i.test(x.innerText || '')); if (!rows.length) return false; rows[0].click(); return true })
  say('district clicked: ' + clicked)
  await page.waitForTimeout(20_000)
  say('after district entry, page says: ' + (await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 220))))
  await page.screenshot({ path: 'tdz-probe.png' }).catch(() => {})
  await browser.close()
} catch (e) {
  say('PROBE THREW: ' + (e && e.message ? e.message : String(e)))
} finally {
  server.close()
  await mapPosition()
  await summary()
}
