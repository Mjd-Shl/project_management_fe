import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { expect, it } from 'vitest'
const execFileAsync = promisify(execFile)

it('excludes the worker, mock handlers and contract from production even when VITE_USE_MOCKS=true', async () => {
  const root = tmpdir()
  const output = await mkdtemp(join(root, 'tl105-production-'))
  try {
    await execFileAsync(process.execPath, [fileURLToPath(new URL('../../node_modules/vite/bin/vite.js', import.meta.url)), 'build', '--outDir', output], { env: { ...process.env, NODE_ENV: 'production', VITE_USE_MOCKS: 'true' } })
    expect(await readdir(output)).not.toContain('mockServiceWorker.js')
    const assets = await readdir(join(output, 'assets'))
    expect(assets.some(name => name.startsWith('browser-'))).toBe(false)
    const scripts = await Promise.all(assets.filter(name => name.endsWith('.js')).map(name => readFile(join(output, 'assets', name), 'utf8')))
    const bundle = scripts.join('\n')
    expect(bundle).not.toContain('atlas-access-token')
    expect(bundle).not.toContain('Website redesign')
    expect(bundle).not.toContain('Aforium provisional v1 contract')
  } finally {
    const child = relative(root, output)
    // Only remove output that is inside the temporary directory.
    if (child && !child.startsWith('..')) {
      await rm(output, { recursive: true, force: true })
    }
  }
}, 30000)
