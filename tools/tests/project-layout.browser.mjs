/**
 * Isolated browser regression test for the expanded project directory.
 * Run after npm ci and npx playwright install chromium:
 *   node --test tools/tests/project-layout.browser.mjs
 * To use an existing local Chrome: set PLAYWRIGHT_CHROMIUM_EXECUTABLE to its executable.
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../../', import.meta.url))
const baseProject = index => ({
  id: `project-${index}`,
  name: `Sample Project ${index}`,
  description: 'A local test-only description',
  tech: [`Tag ${index}`],
  url: `https://github.com/example/project-${index}`,
  readme: '# Sample project\n\nDetails for the isolated browser test.',
})
const projects = Array.from({ length: 22 }, (_, i) => baseProject(i))
Object.assign(projects[0], {
  id: 'alpha-voice', name: 'Alpha Project', description: 'Local voice assistant',
  tech: ['Python', 'AI', 'AIGC', 'TTS', 'ASR', 'ComfyUI', 'CLI'],
  website: 'https://example.com/demo', websiteLabel: '演示', videoUrl: 'https://example.com/video',
})
Object.assign(projects[1], {
  name: '漫画工具', description: '中文翻译', tech: ['Python', 'Vue 3'],
})
Object.assign(projects[2], { name: 'Standalone', description: '', tech: [] })
Object.assign(projects[3], { name: 'ReallyLongProjectTitleWithoutWordBreaks'.repeat(2) })

async function temporaryPort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()))
  return port
}

async function launchVite(t) {
  const port = await temporaryPort()
  const url = `http://127.0.0.1:${port}`
  const child = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' })
  t.after(() => child.kill())
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error(`Vite exited: ${child.exitCode}`)
    try {
      if ((await fetch(url)).ok) return url
    } catch { /* Vite has not started yet */ }
    await delay(100)
  }
  throw new Error('Vite did not start')
}

async function mockProjects(page, options = {}) {
  let requests = 0
  await page.route('**/projects-data/projects.json', route => {
    requests += 1
    return options.failOnce && requests === 1
      ? route.fulfill({ status: 503 })
      : route.fulfill({ json: projects })
  })
}

async function expectCount(page, count) {
  await page.waitForFunction(expected => document.querySelectorAll('.projects__card').length === expected, count)
  const result = await page.locator('.projects__results').innerText()
  assert.match(result, new RegExp(`显示 ${count} / 22 个项目`))
}

test('Expanded project list remains usable across viewports', async t => {
  const url = await launchVite(t)
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined
  const browser = await chromium.launch({ headless: true, executablePath })
  t.after(() => browser.close())

  await t.test('search, filters, links and empty state', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    try {
      await mockProjects(page)
      await page.goto(`${url}/#/projects`)
      await expectCount(page, 22)
      assert.match(await page.locator('.projects__stats').innerText(), /22\s*个项目/)
      assert.match(await page.locator('.projects__stats').innerText(), /1\s*个在线入口/)
      const alpha = page.locator('.projects__card').filter({ has: page.getByRole('heading', { name: 'Alpha Project' }) })
      assert.equal(await alpha.getByRole('link', { name: 'GitHub' }).getAttribute('href'), projects[0].url)
      assert.equal(await alpha.getByRole('link', { name: '演示' }).getAttribute('href'), projects[0].website)
      assert.equal(await alpha.getByRole('link', { name: '视频案例' }).getAttribute('href'), projects[0].videoUrl)
      assert.equal(await page.getByRole('heading', { name: 'Standalone' }).count(), 1)

      const search = page.getByRole('searchbox', { name: '搜索项目' })
      await search.fill('ＡＬＰＨＡ VOICE')
      await expectCount(page, 1)
      assert.equal(await page.getByRole('heading', { name: 'Alpha Project' }).count(), 1)
      await page.getByRole('button', { name: '清除搜索' }).click()
      await expectCount(page, 22)
      const filters = page.getByRole('group', { name: '按技术标签筛选' })
      await filters.getByRole('button', { name: /^Python 2$/ }).click()
      await expectCount(page, 2)
      await search.fill('中文翻译')
      await expectCount(page, 1)
      assert.equal(await page.getByRole('heading', { name: '漫画工具' }).count(), 1)
      await search.fill('no results possible')
      await expectCount(page, 0)
      await page.getByRole('button', { name: '查看全部项目' }).click()
      await expectCount(page, 22)

      // Selecting a less frequent tag then collapsing the list must retain that
      // tag as the visible selected filter, rather than silently hiding it.
      await filters.getByRole('button', { name: /^更多标签/ }).click()
      const lastTag = filters.locator('.projects__tag:not(.projects__tag--more)').last()
      await lastTag.click()
      await expectCount(page, 1)
      await filters.getByRole('button', { name: '收起标签' }).click()
      assert.equal(await filters.locator('button[aria-pressed=true]').count(), 1)
      assert.notEqual(await filters.locator('button[aria-pressed=true]').innerText(), '全部')
      await page.getByRole('button', { name: '清除筛选' }).click()
      await expectCount(page, 22)
      await alpha.getByRole('link', { name: 'Alpha Project' }).click()
      await page.waitForURL('**/#/projects/alpha-voice')
      assert.match(await page.locator('.project-post__title').innerText(), /Alpha Project/)
    } finally { await page.close() }
  })

  await t.test('card whitespace opens details and external link actions stay independent', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    // The fixture URLs are not real destinations. Intercept every outbound
    // popup in the isolated context; assert the navigation without networking.
    await context.route(/^https:\/\/(github\.com\/example\/|example\.com\/)/, route => route.fulfill({ body: 'test destination' }))
    const page = await context.newPage()
    try {
      await mockProjects(page)
      await page.goto(`${url}/#/projects`)
      await expectCount(page, 22)
      const alpha = page.locator('.projects__card').filter({ has: page.getByRole('heading', { name: 'Alpha Project' }) })
      const title = alpha.getByRole('link', { name: 'Alpha Project' })
      assert.equal(await title.locator('svg').count(), 0, 'no arrow on the title link')
      assert.equal(await alpha.locator('a a').count(), 0, 'no nested link elements')
      for (const [name, expectedUrl] of [
        ['GitHub', projects[0].url], ['演示', projects[0].website], ['视频案例', projects[0].videoUrl],
      ]) {
        const [popup] = await Promise.all([
          page.waitForEvent('popup'), alpha.getByRole('link', { name }).click(),
        ])
        await popup.waitForURL(expectedUrl)
        assert.equal(page.url(), `${url}/#/projects`)
        await popup.close()
      }
      const box = await alpha.boundingBox()
      assert.ok(box)
      // Blank top padding is outside the visible title and action buttons.
      await page.mouse.click(box.x + box.width / 2, box.y + 7)
      await page.waitForURL('**/#/projects/alpha-voice')
      assert.match(await page.locator('.project-post__title').innerText(), /Alpha Project/)

      await page.goto(`${url}/#/projects`)
      await expectCount(page, 22)
      await title.focus()
      assert.equal(await title.evaluate(el => document.activeElement === el), true)
      await title.press('Enter')
      await page.waitForURL('**/#/projects/alpha-voice')
      assert.match(await page.locator('.project-post__title').innerText(), /Alpha Project/)
    } finally { await context.close() }
  })

  await t.test('article navigation is hidden on home and route rails, while direct article routes survive', async () => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    // Home widgets perform public health probes, which this UI test does not
    // need. Keep the fixture offline and preserve the live site untouched.
    await context.route(/^https?:\/\/(?!127\.0\.0\.1:)/, route => route.abort())
    const page = await context.newPage()
    const post = { id: 'fixture-post', title: 'Fixture Post', date: '2026-12-24', excerpt: 'Test article', tags: [], content: '# Preserved article content' }
    try {
      await mockProjects(page)
      await page.route('**/api/blog/posts', route => route.fulfill({ json: [post] }))
      for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(`${url}/#/`)
        const homeNav = page.locator('.route-navigation .nav-menu')
        await homeNav.waitFor({ state: 'visible' })
        assert.equal(await homeNav.getByRole('link').count(), 4)
        assert.equal(await homeNav.locator('a[href="#/blog"]').count(), 0)
        const homeLinks = await homeNav.getByRole('link').allTextContents()
        assert.deepEqual(homeLinks.map(label => label.trim()), ['项目', '新闻', '关于', '收藏'])
        if (width < 768) {
          assert.equal(await homeNav.evaluate(el => getComputedStyle(el).flexDirection), 'row')
          const topPositions = await homeNav.getByRole('link').evaluateAll(links => new Set(links.map(el => Math.round(el.getBoundingClientRect().top))).size)
          assert.equal(topPositions, 1, 'mobile home menu must fit the single navigation row')
        }
        await page.goto(`${url}/#/projects`)
        await expectCount(page, 22)
        const rail = page.getByRole('navigation', { name: '主要导航' })
        await rail.waitFor({ state: 'visible' })
        assert.equal(await rail.getByRole('link').count(), 5)
        assert.equal(await rail.locator('a[href="#/blog"]').count(), 0)
        for (const name of ['首页', '项目', '新闻', '关于', '收藏']) {
          assert.equal(await rail.getByRole('link', { name, exact: true }).count(), 1)
        }
        if (width < 768) {
          const columns = await rail.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length)
          assert.equal(columns, 5, 'no empty mobile navigation slot')
        }
      }
      await page.goto(`${url}/#/blog`)
      await page.getByRole('heading', { name: '博客文章' }).waitFor()
      await page.getByRole('heading', { name: post.title }).waitFor()
      await page.getByRole('link', { name: post.title, exact: true }).click()
      await page.waitForURL(`**/#/blog/${post.id}`)
      await page.getByRole('heading', { name: post.title }).waitFor()
      assert.match(await page.locator('.blog-post__body').innerText(), /Preserved article content/)
    } finally { await context.close() }
  })

  await t.test('responsive directory has no horizontally clipped cards', async () => {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    try {
      await mockProjects(page)
      await page.goto(`${url}/#/projects`)
      await expectCount(page, 22)
      for (const [width, minColumns] of [[320, 1], [375, 1], [768, 1], [1024, 2], [1440, 3]]) {
        await page.setViewportSize({ width, height: 900 })
        const columns = await page.locator('.projects__grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length)
        assert.ok(columns >= minColumns, `${width}px: expected at least ${minColumns} columns, got ${columns}`)
        if (width <= 375) assert.equal(columns, 1)
        const overflow = await page.locator('.projects__card').evaluateAll(cards => cards.some(el => {
          const rect = el.getBoundingClientRect()
          return rect.left < 0 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1
        }))
        assert.equal(overflow, false, `${width}px: card overflow`)
      }
    } finally { await page.close() }
  })

  await t.test('failed project request can be retried', async () => {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    try {
      await mockProjects(page, { failOnce: true })
      await page.goto(`${url}/#/projects`)
      await page.getByRole('alert').waitFor()
      assert.match(await page.getByRole('alert').innerText(), /无法加载项目数据/)
      await page.getByRole('button', { name: '重新加载' }).click()
      await expectCount(page, 22)
    } finally { await page.close() }
  })
})
