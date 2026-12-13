const { app, BrowserWindow } = require('electron')
const { readFileSync, writeFileSync, mkdirSync, copyFileSync } = require('node:fs')
const { resolve, join } = require('node:path')

const ROOT = resolve('.')
const svgPath = join(ROOT, 'src/renderer/public/icon.svg')
const svgContent = readFileSync(svgPath, 'utf8')
const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svgContent).toString('base64')}`

const SIZES = [16, 32, 48, 64, 128, 256, 512, 1024]

function buildIcoBuffer(entries) {
  const count = entries.length
  const headerSize = 6
  const dirEntrySize = 16
  let offset = headerSize + count * dirEntrySize

  const header = Buffer.alloc(headerSize)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(count, 4)

  const dirBuffers = []
  const dataBuffers = []

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(dirEntrySize)
    dir.writeUInt8(size >= 256 ? 0 : size, 0)
    dir.writeUInt8(size >= 256 ? 0 : size, 1)
    dir.writeUInt8(0, 2)
    dir.writeUInt8(0, 3)
    dir.writeUInt16LE(1, 4)
    dir.writeUInt16LE(32, 6)
    dir.writeUInt32LE(png.length, 8)
    dir.writeUInt32LE(offset, 12)
    offset += png.length
    dirBuffers.push(dir)
    dataBuffers.push(png)
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers])
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1024,
    height: 1024,
    show: false,
    webPreferences: { offscreen: true }
  })

  await win.loadURL('about:blank')

  const iconsDir = join(ROOT, 'build/icons')
  mkdirSync(iconsDir, { recursive: true })
  mkdirSync(join(ROOT, 'build'), { recursive: true })

  const pngBySize = new Map()

  for (const size of SIZES) {
    const base64Png = await win.webContents.executeJavaScript(`
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = ${size};
          canvas.height = ${size};
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, ${size}, ${size});
          ctx.drawImage(img, 0, 0, ${size}, ${size});
          resolve(canvas.toDataURL('image/png').replace(/^data:image\\/png;base64,/, ''));
        };
        img.onerror = reject;
        img.src = ${JSON.stringify(svgDataUrl)};
      })
    `)
    const buf = Buffer.from(base64Png, 'base64')
    pngBySize.set(size, buf)
    writeFileSync(join(iconsDir, `${size}x${size}.png`), buf)
  }

  const icoBuf = buildIcoBuffer([16, 32, 48, 256].map(s => ({ size: s, png: pngBySize.get(s) })))

  writeFileSync(join(ROOT, 'build/icon.png'), pngBySize.get(512))
  writeFileSync(join(ROOT, 'build/icon.ico'), icoBuf)
  writeFileSync(join(ROOT, 'src/renderer/public/icon.png'), pngBySize.get(512))
  writeFileSync(join(ROOT, 'src/renderer/public/icon.ico'), icoBuf)
  writeFileSync(join(ROOT, 'src/renderer/public/favicon.png'), pngBySize.get(32))
  writeFileSync(join(ROOT, 'src/renderer/src/assets/icon.png'), pngBySize.get(256))

  const websiteIcon = resolve(ROOT, '../website/public/icon.png')
  try {
    copyFileSync(join(ROOT, 'build/icon.png'), websiteIcon)
  } catch {}

  console.log('Generated all Selah 2.0 icons successfully:', SIZES.join(', '))
  app.quit()
})
