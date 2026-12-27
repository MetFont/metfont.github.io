#!/usr/bin/env node

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync, spawnSync } from 'node:child_process'

const ROOT_DIR = process.cwd()
const SITE_DIR = path.join(ROOT_DIR, 'site')

function resolveDistDir() {
  const astroDist = path.join(SITE_DIR, 'dist')
  if (fs.existsSync(astroDist)) return astroDist
  return path.join(SITE_DIR, '.vitepress', 'dist')
}

let DIST_DIR = resolveDistDir()

const args = new Set(process.argv.slice(2))
const skipBuild = args.has('--no-build') || process.env.SKIP_BUILD === '1'

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.pdf': 'application/pdf',
}

const ROUTES = [
  {
    path: '/',
    markers: [
      'Open Source Symbols For Accurate Weather',
      'Meteorological symbols from WMO, ICAO, OGC',
      'Browse Symbols',
      'Download Font',
    ],
  },
]

let passed = 0
let failed = 0

function recordPass(label, detail = '') {
  passed += 1
  console.log(`PASS  ${label}${detail ? ` — ${detail}` : ''}`)
}

function recordFail(label, detail = '') {
  failed += 1
  console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
}

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&minus;/g, '−')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return match ? htmlToText(match[1]) : ''
}

function walkFiles(dir, extFilter = null) {
  if (!fs.existsSync(dir)) return []
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extFilter))
    } else if (!extFilter || full.endsWith(extFilter)) {
      results.push(full)
    }
  }
  return results
}

function resolveDistFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split('?')[0])
  const rel = cleanPath.replace(/^\/+/, '')

  const candidates = []
  if (rel === '') {
    candidates.push(path.join(DIST_DIR, 'index.html'))
  } else {
    candidates.push(path.join(DIST_DIR, rel))
    candidates.push(path.join(DIST_DIR, `${rel}.html`))
    candidates.push(path.join(DIST_DIR, rel, 'index.html'))
  }

  for (const candidate of candidates) {
    const resolved = path.resolve(candidate)
    if (!resolved.startsWith(DIST_DIR)) continue
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return { filePath: resolved, status: 200 }
    }
  }

  const notFoundPath = path.join(DIST_DIR, '404.html')
  if (fs.existsSync(notFoundPath) && fs.statSync(notFoundPath).isFile()) {
    return { filePath: notFoundPath, status: 404 }
  }

  return { filePath: null, status: 404 }
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const { filePath, status } = resolveDistFile(req.url || '/')
      if (!filePath) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Not Found')
        return
      }
      const ext = path.extname(filePath).toLowerCase()
      const contentType = MIME_TYPES[ext] || 'application/octet-stream'
      res.writeHead(status, { 'Content-Type': contentType })
      fs.createReadStream(filePath).pipe(res)
    })

    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      resolve({ server, baseUrl: `http://127.0.0.1:${address.port}` })
    })
  })
}

async function runBuildCheck() {
  if (skipBuild) {
    DIST_DIR = resolveDistDir()
    if (!fs.existsSync(DIST_DIR)) {
      recordFail('build', 'skipped build requested, but neither site/dist nor site/.vitepress/dist exists')
      return false
    }
    if (!fs.existsSync(path.join(DIST_DIR, 'news-data', 'newsml.xml'))) {
      recordFail('build', `missing emitted ${path.relative(ROOT_DIR, path.join(DIST_DIR, 'news-data', 'newsml.xml'))}`)
      return false
    }
    recordPass(
      'build',
      `skipped (--no-build / SKIP_BUILD=1), reusing ${path.relative(ROOT_DIR, DIST_DIR)}`
    )
    return true
  }

  const result = spawnSync('npm', ['run', 'build'], {
    cwd: SITE_DIR,
    stdio: 'pipe',
    encoding: 'utf8',
    shell: process.platform === 'win32',
  })

  DIST_DIR = resolveDistDir()

  if (result.status === 0 && fs.existsSync(DIST_DIR)) {
    if (!fs.existsSync(path.join(DIST_DIR, 'news-data', 'newsml.xml'))) {
      recordFail('build', `npm run build succeeded but ${path.relative(ROOT_DIR, path.join(DIST_DIR, 'news-data', 'newsml.xml'))} is missing`)
      return false
    }
    recordPass('build', `npm run build succeeded (${path.relative(ROOT_DIR, DIST_DIR)})`)
    return true
  }

  const stderr = (result.stderr || result.stdout || '').trim().split('\n').slice(-10).join('\n')
  recordFail('build', `npm run build exited with ${result.status}\n${stderr}`)
  return false
}

async function runRouteChecks(baseUrl) {
  for (const route of ROUTES) {
    const url = `${baseUrl}${route.path}`
    try {
      const res = await fetch(url)
      if (res.status !== 200) {
        recordFail(`route ${route.path}`, `expected HTTP 200, got ${res.status}`)
        continue
      }
      const html = await res.text()
      const title = extractTitle(html)
      if (!title) {
        recordFail(`route ${route.path}`, 'missing or empty <title>')
        continue
      }
      const text = htmlToText(html)
      const missingMarkers = route.markers.filter((m) => !text.includes(m))
      if (missingMarkers.length > 0) {
        recordFail(
          `route ${route.path}`,
          `missing content markers: ${missingMarkers.map((m) => JSON.stringify(m)).join(', ')}`
        )
        continue
      }
      recordPass(`route ${route.path}`, `200, title="${title}"`)
    } catch (err) {
      recordFail(`route ${route.path}`, err.message)
    }
  }

  // Unknown path must yield 404 + 404.html content
  try {
    const unknownPath = '/this-route-does-not-exist-acceptance-check'
    const res = await fetch(`${baseUrl}${unknownPath}`)
    const body = await res.text()
    const notFoundFile = path.join(DIST_DIR, '404.html')
    const has404File = fs.existsSync(notFoundFile)
    const expected404 = has404File ? fs.readFileSync(notFoundFile, 'utf8') : ''

    if (res.status !== 404) {
      recordFail(`route ${unknownPath} (404)`, `expected HTTP 404, got ${res.status}`)
    } else if (!has404File || body !== expected404) {
      recordFail(
        `route ${unknownPath} (404)`,
        `response did not serve ${path.relative(ROOT_DIR, notFoundFile)}`
      )
    } else {
      recordPass(
        `route ${unknownPath} (404)`,
        `404 status with ${path.relative(ROOT_DIR, notFoundFile)} fallback`
      )
    }
  } catch (err) {
    recordFail('route 404 fallback', err.message)
  }
}

async function runThemeChecks(baseUrl) {
  // 1. Theme toggle control in header
  try {
    const res = await fetch(`${baseUrl}/`)
    const html = await res.text()
    const headerMatch = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/i)
    const headerHtml = headerMatch ? headerMatch[0] : ''
    const hasToggle =
      Boolean(headerHtml) &&
      (/theme-toggle/i.test(headerHtml) ||
        /aria-label=["'][^"']*(?:dark|light|theme)[^"']*["']/i.test(headerHtml))

    if (hasToggle) {
      recordPass('theme: toggle in header', 'theme toggle control found in <header>')
    } else {
      recordFail('theme: toggle in header', 'no theme toggle control found in <header>')
    }
  } catch (err) {
    recordFail('theme: toggle in header', err.message)
  }

  // 2. Theme CSS selectors (:root.light, .light, .dark, or [data-theme="dark"]) and --bg-base
  try {
    const cssFiles = walkFiles(DIST_DIR, '.css')
    const htmlFiles = walkFiles(DIST_DIR, '.html')
    const themeSelectorRe = /(:root\.light\b|\.light\b|\.dark\b|\[data-theme\s*=\s*["']?dark["']?\])/
    const bgBaseRe = /--bg-base\b/

    let selectorSource = null
    let bgBaseSource = null

    for (const file of cssFiles) {
      const content = fs.readFileSync(file, 'utf8')
      if (!selectorSource && themeSelectorRe.test(content)) {
        selectorSource = path.relative(ROOT_DIR, file)
      }
      if (!bgBaseSource && bgBaseRe.test(content)) {
        bgBaseSource = path.relative(ROOT_DIR, file)
      }
      if (selectorSource && bgBaseSource) break
    }

    if (!selectorSource || !bgBaseSource) {
      for (const file of htmlFiles) {
        const content = fs.readFileSync(file, 'utf8')
        const styles = [...content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
        for (const m of styles) {
          if (!selectorSource && themeSelectorRe.test(m[1])) {
            selectorSource = `${path.relative(ROOT_DIR, file)} (<style>)`
          }
          if (!bgBaseSource && bgBaseRe.test(m[1])) {
            bgBaseSource = `${path.relative(ROOT_DIR, file)} (<style>)`
          }
        }
        if (selectorSource && bgBaseSource) break
      }
    }

    if (selectorSource && bgBaseSource) {
      recordPass(
        'theme: CSS tokens & selectors',
        `selector in ${selectorSource}, --bg-base in ${bgBaseSource}`
      )
    } else {
      const missing = []
      if (!selectorSource) missing.push('theme selector (:root.light/.light/.dark/[data-theme="dark"])')
      if (!bgBaseSource) missing.push('--bg-base')
      recordFail('theme: CSS tokens & selectors', `missing ${missing.join(' and ')} in built CSS`)
    }
  } catch (err) {
    recordFail('theme: CSS tokens & selectors', err.message)
  }
}

function runGitTrackedBuildCheck() {
  try {
    const tracked = execFileSync('git', ['ls-files'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    })
      .split(/\r?\n/)
      .filter(Boolean)

    const forbidden = tracked.filter((f) =>
      /^(dist|\.astro|node_modules|site\/dist|site\/\.astro|site\/node_modules|site\/\.vitepress\/dist|site\/\.vitepress\/cache)(\/|$)/.test(
        f
      )
    )

    if (forbidden.length === 0) {
      recordPass(
        'git: no committed build output',
        '0 tracked files under dist/, .astro/, node_modules/, site/dist/, site/.astro/, site/node_modules/, site/.vitepress/dist/, site/.vitepress/cache/'
      )
    } else {
      recordFail(
        'git: no committed build output',
        `found tracked build files: ${forbidden.slice(0, 10).join(', ')}`
      )
    }
  } catch (err) {
    recordFail('git: no committed build output', err.message)
  }
}

async function runNewsmlChecks(baseUrl) {
  const postsDir = path.join(SITE_DIR, 'src', 'pages', 'blog')
  const newsDataDir = path.join(DIST_DIR, 'news-data')
  const baseOrigin = 'https://www.metfont.org'
  const datedPostRe = /^(\d{4}-\d{2}-\d{2})-(.+)\.(md|adoc)$/

  try {
    const newsmlg2Entry = path.join(SITE_DIR, 'node_modules', 'newsmlg2', 'dist', 'index.js')
    const { validateOutput } = await import(pathToFileURL(newsmlg2Entry).href)

    // 1. validateOutput returns []
    const errors = validateOutput(newsDataDir)
    if (errors.length === 0) {
      recordPass('newsml: validateOutput', '0 errors')
    } else {
      recordFail('newsml: validateOutput', errors.join('; '))
    }

    // 2. At least one dated post exists, with one article package and one <newsItem> per post
    const posts = fs.existsSync(postsDir)
      ? fs
          .readdirSync(postsDir)
          .filter((name) => datedPostRe.test(name))
          .sort()
          .map((name) => {
            const [, date, slug] = name.match(datedPostRe)
            return { name, id: `${date}-${slug}` }
          })
      : []

    if (posts.length === 0) {
      recordFail('newsml: dated posts', 'expected at least one dated post in site/src/pages/blog')
      return
    }

    const articlesDir = path.join(newsDataDir, 'articles')
    const emittedPackages = fs.existsSync(articlesDir) ? fs.readdirSync(articlesDir).sort() : []
    const expectedIds = posts.map((p) => p.id)
    const missingFiles = []
    for (const post of posts) {
      if (!fs.existsSync(path.join(articlesDir, post.id, 'newsml.xml'))) {
        missingFiles.push(`articles/${post.id}/newsml.xml`)
      }
      if (!fs.existsSync(path.join(articlesDir, post.id, 'body.md'))) {
        missingFiles.push(`articles/${post.id}/body.md`)
      }
    }

    const feedXml = fs.readFileSync(path.join(newsDataDir, 'newsml.xml'), 'utf8')
    const newsItems = feedXml.match(/<newsItem\b/g) ?? []

    if (
      JSON.stringify(emittedPackages) === JSON.stringify(expectedIds) &&
      missingFiles.length === 0 &&
      newsItems.length === posts.length
    ) {
      recordPass('newsml: packages and items', `${posts.length} post(s), ${newsItems.length} <newsItem>`)
    } else {
      recordFail(
        'newsml: packages and items',
        `packages=${JSON.stringify(emittedPackages)} expected=${JSON.stringify(expectedIds)} missing=${missingFiles.join(',')} newsItems=${newsItems.length}`
      )
    }

    // 3. Every canonical equals https://www.metfont.org/blog/<date>-<slug>/ (the
    //    page's final URL, no redirect) and matching page exists
    const canonicals = [...feedXml.matchAll(/<link\s+rel="irel:canonical"\s+href="([^"]+)"/g)].map(
      (m) => m[1]
    )
    const expectedCanonicals = posts.map((p) => `${baseOrigin}/blog/${p.id}/`)
    const missingPages = posts
      .map((p) => path.join(DIST_DIR, 'blog', p.id, 'index.html'))
      .filter((p) => !fs.existsSync(p))

    if (
      JSON.stringify(canonicals.slice().sort()) === JSON.stringify(expectedCanonicals.slice().sort()) &&
      missingPages.length === 0
    ) {
      recordPass('newsml: canonicals and built pages', `${canonicals.length} canonical(s) matched`)
    } else {
      recordFail(
        'newsml: canonicals and built pages',
        `canonicals=${JSON.stringify(canonicals)} missingPages=${missingPages.map((p) => path.relative(ROOT_DIR, p)).join(',')}`
      )
    }

    // 4. Listing page /blog/ is built and links every post, and /news-data/newsml.xml returns 200
    const feedRes = await fetch(`${baseUrl}/news-data/newsml.xml`)
    const blogRes = await fetch(`${baseUrl}/blog/`)
    const blogHtml = await blogRes.text()
    const unlinkedPosts = posts.filter((p) => !blogHtml.includes(`/blog/${p.id}`))

    if (feedRes.status === 200 && blogRes.status === 200 && unlinkedPosts.length === 0) {
      recordPass('newsml: /blog/ listing & /news-data/newsml.xml', `200 OK, links ${posts.length} post(s)`)
    } else {
      recordFail(
        'newsml: /blog/ listing & /news-data/newsml.xml',
        `feed=${feedRes.status} blog=${blogRes.status} unlinked=${unlinkedPosts.map((p) => p.id).join(',')}`
      )
    }

    // 5. Re-emitting produces byte-identical output
    const beforeFiles = walkFiles(newsDataDir).sort()
    const beforeBytes = new Map(beforeFiles.map((f) => [f, fs.readFileSync(f)]))

    execFileSync('node', ['scripts/emit-newsml.mjs'], { cwd: SITE_DIR, stdio: 'pipe' })

    const afterFiles = walkFiles(newsDataDir).sort()
    const changed = afterFiles.filter(
      (f) => !beforeBytes.has(f) || Buffer.compare(beforeBytes.get(f), fs.readFileSync(f)) !== 0
    )

    if (JSON.stringify(beforeFiles) === JSON.stringify(afterFiles) && changed.length === 0) {
      recordPass('newsml: deterministic re-emit', `${afterFiles.length} file(s) byte-identical`)
    } else {
      recordFail(
        'newsml: deterministic re-emit',
        `diff in: ${changed.map((f) => path.relative(ROOT_DIR, f)).join(', ')}`
      )
    }
  } catch (err) {
    recordFail('newsml: checks', err.message)
  }
}

async function runLaunchPostPolicyChecks(baseUrl) {
  const postsDir = path.join(SITE_DIR, 'src', 'pages', 'blog')
  const builtBlogDir = path.join(DIST_DIR, 'blog')
  const feedPath = path.join(DIST_DIR, 'news-data', 'newsml.xml')
  const launchPostSlug = '2026-12-09-introducing-metfont'
  const launchPostTitle =
    'MetFont: the WMO and ICAO meteorological symbols as an open-source font'
  const forbiddenNetworkRe =
    /\b(?:joins|publishes|launches)\b[^.<\n]*\bNewsML-G2\s+feed\b|\bjoins\s+the\s+(?:Ribose\s+)?news\s+network\b/i
  const forbiddenToolchainRe = /toolchain\s+for\s+building\s+and\s+maintaining\s+fonts/i

  // a. Internal network-membership post is gone from source, built pages, and feed
  try {
    const violations = []

    const sourceFiles = fs.existsSync(postsDir) ? walkFiles(postsDir) : []
    for (const file of sourceFiles) {
      const rel = path.relative(ROOT_DIR, file)
      if (/newsmlg2-feed/i.test(path.basename(file))) {
        violations.push(`forbidden source file ${rel}`)
      }
      const content = fs.readFileSync(file, 'utf8')
      if (forbiddenNetworkRe.test(content)) {
        violations.push(`network-membership text in ${rel}`)
      }
    }

    const builtFiles = fs.existsSync(builtBlogDir) ? walkFiles(builtBlogDir, '.html') : []
    for (const file of builtFiles) {
      const rel = path.relative(ROOT_DIR, file)
      if (/newsmlg2-feed/i.test(rel)) {
        violations.push(`forbidden built page ${rel}`)
      }
      const text = htmlToText(fs.readFileSync(file, 'utf8'))
      if (forbiddenNetworkRe.test(text)) {
        violations.push(`network-membership text in ${rel}`)
      }
    }

    const feedXml = fs.existsSync(feedPath) ? fs.readFileSync(feedPath, 'utf8') : ''
    if (/newsmlg2-feed/i.test(feedXml) || forbiddenNetworkRe.test(feedXml)) {
      violations.push(`network-membership item in ${path.relative(ROOT_DIR, feedPath)}`)
    }

    if (violations.length === 0) {
      recordPass(
        'policy: no internal network-membership post',
        'absent from site/src/pages/blog, built blog pages, and dist/news-data/newsml.xml'
      )
    } else {
      recordFail('policy: no internal network-membership post', violations.join('; '))
    }
  } catch (err) {
    recordFail('policy: no internal network-membership post', err.message)
  }

  // b. Feed's headline item is the product launch post
  try {
    const feedRes = await fetch(`${baseUrl}/news-data/newsml.xml`)
    const feedXml = await feedRes.text()
    const firstItemMatch = feedXml.match(/<newsItem\b[\s\S]*?<\/newsItem>/)
    const firstItem = firstItemMatch ? firstItemMatch[0] : ''
    const headlineMatch = firstItem.match(/<headline>([\s\S]*?)<\/headline>/)
    const canonicalMatch = firstItem.match(/<link\s+rel="irel:canonical"\s+href="([^"]+)"/)
    const headline = headlineMatch ? headlineMatch[1].trim() : ''
    const canonical = canonicalMatch ? canonicalMatch[1].trim() : ''

    if (
      feedRes.status === 200 &&
      headline === launchPostTitle &&
      canonical.endsWith(`/blog/${launchPostSlug}/`)
    ) {
      recordPass('policy: feed headline item is product launch post', `"${headline}"`)
    } else {
      recordFail(
        'policy: feed headline item is product launch post',
        `status=${feedRes.status} headline=${JSON.stringify(headline)} canonical=${JSON.stringify(canonical)}`
      )
    }
  } catch (err) {
    recordFail('policy: feed headline item is product launch post', err.message)
  }

  // c. /blog listing shows real content (launch post renders)
  try {
    const blogRes = await fetch(`${baseUrl}/blog/`)
    const blogHtml = await blogRes.text()
    const blogText = htmlToText(blogHtml)

    if (
      blogRes.status === 200 &&
      blogText.includes(launchPostTitle) &&
      blogText.includes('2026-12-09') &&
      blogText.includes('541 WMO and ICAO meteorological symbols')
    ) {
      recordPass('policy: /blog/ renders product launch post', `200, "${launchPostTitle}"`)
    } else {
      recordFail(
        'policy: /blog/ renders product launch post',
        `status=${blogRes.status} missing launch post summary on /blog/`
      )
    }
  } catch (err) {
    recordFail('policy: /blog/ renders product launch post', err.message)
  }

  // d. Launch post carries corrected facts and omits wrong toolchain description
  try {
    const postRes = await fetch(`${baseUrl}/blog/${launchPostSlug}/`)
    const postHtml = await postRes.text()
    const postText = htmlToText(postHtml)
    const postSource = fs.readFileSync(path.join(postsDir, `${launchPostSlug}.md`), 'utf8')
    const feedXml = fs.existsSync(feedPath) ? fs.readFileSync(feedPath, 'utf8') : ''

    const requiredFacts = [
      '541 WMO and ICAO meteorological symbols',
      'SYNOP',
      'METAR',
      'TAF',
      'SIGWX',
      'marine weather reporting',
      'OGC MetOcean Domain Working Group',
      'CC BY 3.0',
    ]

    const missingInPage = requiredFacts.filter((fact) => !postText.includes(fact))
    const missingInSource = requiredFacts.filter((fact) => !postSource.includes(fact))
    const hasWrongDesc =
      forbiddenToolchainRe.test(postText) ||
      forbiddenToolchainRe.test(postSource) ||
      forbiddenToolchainRe.test(feedXml)

    if (
      postRes.status === 200 &&
      missingInPage.length === 0 &&
      missingInSource.length === 0 &&
      !hasWrongDesc
    ) {
      recordPass(
        'policy: launch post carries corrected product facts',
        `${requiredFacts.length}/${requiredFacts.length} facts present, wrong description absent`
      )
    } else {
      const reasons = []
      if (postRes.status !== 200) reasons.push(`status=${postRes.status}`)
      if (missingInPage.length > 0) reasons.push(`missing in rendered page: ${missingInPage.join(', ')}`)
      if (missingInSource.length > 0) reasons.push(`missing in source: ${missingInSource.join(', ')}`)
      if (hasWrongDesc) reasons.push('found forbidden "toolchain for building and maintaining fonts" text')
      recordFail('policy: launch post carries corrected product facts', reasons.join('; '))
    }
  } catch (err) {
    recordFail('policy: launch post carries corrected product facts', err.message)
  }
}

async function main() {
  console.log('Running acceptance tests...\n')

  const buildOk = await runBuildCheck()

  if (buildOk) {
    const { server, baseUrl } = await startStaticServer()
    try {
      await runRouteChecks(baseUrl)
      await runThemeChecks(baseUrl)
      await runNewsmlChecks(baseUrl)
      await runLaunchPostPolicyChecks(baseUrl)
    } finally {
      await new Promise((resolve) => server.close(resolve))
    }
  }

  runGitTrackedBuildCheck()

  const total = passed + failed
  console.log(`\nSummary: ${passed}/${total} passed, ${failed} failed`)
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
