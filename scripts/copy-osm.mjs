// Copies each district's osm.json into public/osm/<slug>.json so the Worker can fetch and parse it
// off the main thread. The bundle still carries the JSON modules as a fallback; this only gives the
// worker a URL it can fetch without asking the bundler for a chunk.
//
// The slug list is read out of src/game/districts/osmkit/all.ts, so a district added there is copied
// without anyone remembering to edit this file.
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const all = readFileSync(join(root, 'src/game/districts/osmkit/all.ts'), 'utf8')
const re = /(\w+): \(\) => import\('\.\.\/(\w+)\/osm\.json'\)/g
const outDir = join(root, 'public/osm')
mkdirSync(outDir, { recursive: true })

let copied = 0
let kept = 0
let m
while ((m = re.exec(all))) {
  const [, slug, dir] = m
  const src = join(root, 'src/game/districts', dir, 'osm.json')
  const dst = join(outDir, `${slug}.json`)
  if (!existsSync(src)) {
    console.error(`copy-osm: no ${src}`)
    process.exit(1)
  }
  if (existsSync(dst) && statSync(dst).size === statSync(src).size && statSync(dst).mtimeMs >= statSync(src).mtimeMs) {
    kept++
    continue
  }
  writeFileSync(dst, readFileSync(src))
  copied++
}
console.log(`copy-osm: ${copied} copied, ${kept} already current`)
