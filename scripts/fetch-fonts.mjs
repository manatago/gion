#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const OUT_DIR = join(ROOT, 'src/renderer/public/fonts')

const RAW_BASE = 'https://raw.githubusercontent.com/google/fonts/main/ofl'

const FONTS = [
  // 太い/ディスプレイ系
  { slug: 'rocknrollone', family: 'RocknRoll One', file: 'RocknRollOne-Regular.ttf' },
  { slug: 'reggaeone', family: 'Reggae One', file: 'ReggaeOne-Regular.ttf' },
  { slug: 'trainone', family: 'Train One', file: 'TrainOne-Regular.ttf' },
  { slug: 'delagothicone', family: 'Dela Gothic One', file: 'DelaGothicOne-Regular.ttf' },
  { slug: 'pottaone', family: 'Potta One', file: 'PottaOne-Regular.ttf' },
  { slug: 'mochiypopone', family: 'Mochiy Pop One', file: 'MochiyPopOne-Regular.ttf' },
  { slug: 'mochiypoppone', family: 'Mochiy Pop P One', file: 'MochiyPopPOne-Regular.ttf' },
  { slug: 'hachimarupop', family: 'Hachi Maru Pop', file: 'HachiMaruPop-Regular.ttf' },
  // 手書き系
  { slug: 'yuseimagic', family: 'Yusei Magic', file: 'YuseiMagic-Regular.ttf' },
  { slug: 'kleeone', family: 'Klee One', file: 'KleeOne-Regular.ttf' },
  { slug: 'yomogi', family: 'Yomogi', file: 'Yomogi-Regular.ttf' },
  { slug: 'zenkurenaido', family: 'Zen Kurenaido', file: 'ZenKurenaido-Regular.ttf' },
  // 明朝・筆
  { slug: 'kaiseidecol', family: 'Kaisei Decol', file: 'KaiseiDecol-Regular.ttf' },
  { slug: 'kaiseitokumin', family: 'Kaisei Tokumin', file: 'KaiseiTokumin-Regular.ttf' },
  { slug: 'kaiseiopti', family: 'Kaisei Opti', file: 'KaiseiOpti-Regular.ttf' },
  { slug: 'kaiseiharunoumi', family: 'Kaisei HarunoUmi', file: 'KaiseiHarunoUmi-Regular.ttf' },
  { slug: 'newtegomin', family: 'New Tegomin', file: 'NewTegomin-Regular.ttf' },
  { slug: 'hinamincho', family: 'Hina Mincho', file: 'HinaMincho-Regular.ttf' },
  { slug: 'zenoldmincho', family: 'Zen Old Mincho', file: 'ZenOldMincho-Regular.ttf' },
  { slug: 'zenantique', family: 'Zen Antique', file: 'ZenAntique-Regular.ttf' },
  { slug: 'shipporiantique', family: 'Shippori Antique', file: 'ShipporiAntique-Regular.ttf' },
  // 変わり種
  { slug: 'dotgothic16', family: 'DotGothic16', file: 'DotGothic16-Regular.ttf' },
  { slug: 'stick', family: 'Stick', file: 'Stick-Regular.ttf' },
]

async function fetchBinary(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return Buffer.from(await res.arrayBuffer())
}

async function fetchText(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.text()
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true })
  const manifest = []
  const failures = []

  for (const font of FONTS) {
    const ttfUrl = `${RAW_BASE}/${font.slug}/${font.file}`
    const licenseUrl = `${RAW_BASE}/${font.slug}/OFL.txt`
    const fontDir = join(OUT_DIR, font.slug)

    process.stdout.write(`fetching ${font.family}... `)
    try {
      await mkdir(fontDir, { recursive: true })
      const [ttf, license] = await Promise.all([
        fetchBinary(ttfUrl),
        fetchText(licenseUrl).catch(() => '(license fetch failed)'),
      ])
      await writeFile(join(fontDir, font.file), ttf)
      await writeFile(join(fontDir, 'OFL.txt'), license)
      console.log(`${(ttf.length / 1024).toFixed(0)} KB`)

      manifest.push({
        slug: font.slug,
        family: font.family,
        url: `/fonts/${font.slug}/${font.file}`,
        license: 'SIL OFL 1.1',
        source: 'Google Fonts (google/fonts)',
      })
    } catch (e) {
      console.log(`FAILED: ${e.message}`)
      failures.push({ font: font.family, error: e.message, url: ttfUrl })
    }
  }

  await writeFile(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  console.log(`\nwrote manifest with ${manifest.length} fonts`)
  if (failures.length) {
    console.log(`${failures.length} failed:`)
    for (const f of failures) console.log(`  - ${f.font}: ${f.error}`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
