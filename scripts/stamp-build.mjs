#!/usr/bin/env node
/**
 * Stamp the build so a test report can be tied to the artefact it describes.
 *
 * build.txt carries the release id AND the commit, on one line: `vizag-<version> <sha>`. It used to
 * carry the id alone, because a report has to name a build a config can also name, and a sha changes
 * every commit. That reasoning still holds for the id, and it cost us the thing a regression sweep
 * needs most: a sweep that reads build.txt could only ever say "something changed", never "this is
 * not the build we shipped". The id stays first so anything that reads the version still finds it; the
 * sha follows so the sweep can compare it against the commit it expects.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const id = `vizag-${pkg.version}`
const sha = process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev'
if (!existsSync('out')) mkdirSync('out')
writeFileSync('out/build.txt', `${id} ${sha}\n`)
// build-id.txt carries the commit, and it is the file a person reads to check what is live. It has to
// be written by the build, because the deploy copies out/ with --delete: a file that only ever existed
// in the gh-pages branch was removed by the next deploy (it went on 15 Dec and nobody noticed).
writeFileSync('out/build-id.txt', `${sha}\n`)
console.log(`stamped out/build.txt ${id} ${sha} and out/build-id.txt ${sha}`)
