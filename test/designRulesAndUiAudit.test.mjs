import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'

const ROOT = resolve('.')

function walkTsxFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkTsxFiles(full, out)
    } else if (entry.endsWith('.tsx')) {
      out.push(full)
    }
  }
  return out
}

test('Selah 2.0 Design System, Custom Controls & Branding Audit', async (t) => {
  await t.test('Zero native <select>, type="time", or type="date" controls exist in renderer TSX files', () => {
    const files = walkTsxFiles(join(ROOT, 'src/renderer/src'))
    const violations = []
    for (const file of files) {
      const content = readFileSync(file, 'utf8')
      if (/<select\b/.test(content) || /type="(time|date)"/.test(content)) {
        violations.push(file)
      }
    }
    assert.deepEqual(violations, [], `Found native browser controls in: ${violations.join(', ')}`)
  })

  await t.test('CSS strictly enforces rules.md (no gradients, no negative letter-spacing, no Instrument Serif)', () => {
    const css = readFileSync(join(ROOT, 'src/renderer/src/styles.css'), 'utf8')
    assert.equal(/(linear|radial|conic)-gradient\(/i.test(css), false, 'styles.css must not contain gradient backgrounds')
    assert.equal(/letter-spacing:\s*-/i.test(css), false, 'styles.css must not contain negative letter-spacing')
    assert.equal(/Instrument Serif/i.test(css), false, 'styles.css must not reference Instrument Serif')
  })

  await t.test('Required Selah 2.0 documentation, PWA, Capacitor, and multi-size logo assets exist', () => {
    const requiredFiles = [
      'rules.md',
      'AUDIT_REPORT.md',
      'CROSS_PLATFORM.md',
      'capacitor.config.ts',
      'src/platform/adapters.ts',
      'src/shared/recurrence.ts',
      'src/shared/taskDomain.ts',
      'src/shared/backgroundLibrary.ts',
      'src/renderer/public/manifest.webmanifest',
      'src/renderer/public/icon.svg',
      'src/renderer/public/icon.png',
      'src/renderer/public/icon.ico',
      'src/renderer/public/favicon.png',
      'build/icon.png',
      'build/icon.ico',
      'build/icons/16x16.png',
      'build/icons/32x32.png',
      'build/icons/256x256.png',
      'build/icons/512x512.png',
      'build/icons/1024x1024.png'
    ]
    for (const rel of requiredFiles) {
      const full = join(ROOT, rel)
      assert.ok(existsSync(full), `Missing required asset/file: ${rel}`)
      assert.ok(statSync(full).size > 0, `File is empty: ${rel}`)
    }
  })

  await t.test('Global background stacking keeps dashboard and compact content strictly above background & scrim', () => {
    const css = readFileSync(join(ROOT, 'src/renderer/src/styles.css'), 'utf8')
    assert.match(css, /\.selah-bg-layer\s*\{[^}]*position:\s*absolute;[^}]*z-index:\s*0;/s)
    assert.match(css, /\.selah-bg-scrim\s*\{[^}]*position:\s*absolute;[^}]*z-index:\s*1;/s)
    assert.match(css, /\.dashboard-layout\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*2;/s)
    assert.match(css, /\.widget-body-compact\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*2;/s)
  })

  await t.test('Selah Moments has zero undefined CSS classes and zero window.confirm calls', () => {
    const css = readFileSync(join(ROOT, 'src/renderer/src/styles.css'), 'utf8')
    const momentFiles = walkTsxFiles(join(ROOT, 'src/renderer/src/components/moments'))
    const missing = []
    for (const file of momentFiles) {
      const src = readFileSync(file, 'utf8')
      assert.equal(/window\.confirm\(/.test(src), false, `Found window.confirm in ${file}`)
      const matches = [...src.matchAll(/className=["']([^"'{}]+)["']/g)]
      for (const m of matches) {
        for (const cls of m[1].split(/\s+/).filter(Boolean)) {
          const re = new RegExp('\\.' + cls.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '(?![a-zA-Z0-9_-])')
          if (!re.test(css)) missing.push(`${cls} (${file})`)
        }
      }
    }
    assert.deepEqual(missing, [], `Undefined CSS classes in Selah Moments: ${missing.join(', ')}`)
  })
})
