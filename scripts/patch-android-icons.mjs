import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const res = join(root, 'src-tauri', 'gen', 'android', 'app', 'src', 'main', 'res')

const logo = readFileSync(join(root, 'public', 'logo.svg'), 'utf8')

rmSync(join(res, 'drawable', 'ic_launcher_foreground_inset.xml'), { force: true })

writeFileSync(
  join(res, 'mipmap-anydpi-v26', 'ic_launcher.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
  <background android:drawable="@color/ic_launcher_background"/>
  <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`,
)

writeFileSync(
  join(res, 'values', 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <color name="ic_launcher_background">#000000</color>
</resources>
`,
)

const densities = {
  mdpi: 108,
  hdpi: 162,
  xhdpi: 216,
  xxhdpi: 324,
  xxxhdpi: 432,
}

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })

for (const [density, size] of Object.entries(densities)) {
  const mark = Math.round((size * 72) / 108)
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<style>html,body{margin:0;height:100%;background:transparent;display:flex;align-items:center;justify-content:center}svg{display:block;width:${mark}px;height:${mark}px}svg rect{display:none}</style>${logo}`,
  )
  writeFileSync(
    join(res, `mipmap-${density}`, 'ic_launcher_foreground.png'),
    await page.screenshot({ omitBackground: true }),
  )
}

await browser.close()
