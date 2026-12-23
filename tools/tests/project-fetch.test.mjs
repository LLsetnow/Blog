import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

test('full catalog refresh uses public data, default branches and image URL fallbacks', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-project-full-'))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  fs.mkdirSync(path.join(temp, 'tools'))
  fs.copyFileSync(path.join(root, 'tools/fetch-projects.mjs'), path.join(temp, 'tools/fetch-projects.mjs'))
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(temp, 'node_modules'), 'dir')
  const preload = path.join(temp, 'mock-fetch.mjs')
  fs.writeFileSync(preload, `
    globalThis.fetch = async input => {
      const url = new URL(input)
      if (url.hostname === 'api.github.com') {
        const parts = url.pathname.split('/')
        const name = parts[3]
        const branch = name === 'OpenVoiceChat' ? 'staging' : 'main'
        if (parts.length === 4) return Response.json({ name, description: 'Public project', topics: [], private: name === 'GraphRag', default_branch: branch })
        if (parts[4] === 'readme') return Response.json({ content: Buffer.from('# Project\\n\\n![Preview](docs/preview.svg)').toString('base64') })
      }
      if (url.hostname === 'raw.githubusercontent.com') {
        if (url.pathname.includes('/OpenVoiceChat/')) throw new Error('mock unavailable image')
        return new Response('<svg xmlns="http://www.w3.org/2000/svg"/>')
      }
      throw new Error('unexpected network request')
    }
  `)
  const result = spawnSync(process.execPath, ['--import', preload, path.join(temp, 'tools/fetch-projects.mjs')], { encoding: 'utf8', cwd: temp, env: { ...process.env, GITHUB_TOKEN: '' } })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  const output = JSON.parse(fs.readFileSync(path.join(temp, 'public/projects-data/projects.json'), 'utf8'))
  assert.equal(output.length, 22)
  assert.equal(new Set(output.map((project) => project.id)).size, 22)
  assert.equal(output[0].id, 'bd2-mod-manager')
  const openVoice = output.find((project) => project.id === 'open-voice-chat')
  assert.match(openVoice.readme, /https:\/\/raw\.githubusercontent\.com\/LLsetnow\/OpenVoiceChat\/staging\/docs\/preview\.svg/)
  assert.doesNotMatch(openVoice.readme, /\/projects-data\/images\/open-voice-chat/)
  assert.deepEqual(openVoice.tech, [])
  const keyboard = output.find((project) => project.id === 'keystage')
  assert.match(keyboard.readme, /\/projects-data\/images\/keystage\/img-0\.svg/)
  assert(fs.existsSync(path.join(temp, 'public/projects-data/images/keystage/img-0.svg')))
  const manga = output.find((project) => project.id === 'manga-translator-ui')
  assert.match(manga.readme, /项目亮点/)
  assert.doesNotMatch(manga.readme, /!\[/)
  const privateProject = output.find((project) => project.id === 'graph-rag')
  assert.match(privateProject.readme, /Project data temporarily unavailable/)
})
