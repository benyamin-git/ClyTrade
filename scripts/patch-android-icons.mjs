import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const ADAPTIVE_ICON = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <foreground android:drawable="@drawable/ic_launcher_foreground_inset"/>
  <background android:drawable="@color/ic_launcher_background"/>
</adaptive-icon>
`

const INSET_FOREGROUND = `<?xml version="1.0" encoding="utf-8"?>
<inset xmlns:android="http://schemas.android.com/apk/res/android"
    android:drawable="@mipmap/ic_launcher_foreground"
    android:inset="18dp" />
`

const BACKGROUND_COLOR = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <color name="ic_launcher_background">#000000</color>
</resources>
`

const TEMPLATE_LEFTOVERS = [
  'drawable/ic_launcher_background.xml',
  'drawable-v24/ic_launcher_foreground.xml',
  'values/colors.xml',
]

export function patchAndroidIcons({ projectRoot = root } = {}) {
  const genRes = join(projectRoot, 'src-tauri', 'gen', 'android', 'app', 'src', 'main', 'res')
  const sourceIcons = join(projectRoot, 'src-tauri', 'icons', 'android')
  for (const tree of [genRes, sourceIcons]) {
    mkdirSync(join(tree, 'mipmap-anydpi-v26'), { recursive: true })
    mkdirSync(join(tree, 'drawable'), { recursive: true })
    mkdirSync(join(tree, 'values'), { recursive: true })
    writeFileSync(join(tree, 'mipmap-anydpi-v26', 'ic_launcher.xml'), ADAPTIVE_ICON)
    writeFileSync(join(tree, 'drawable', 'ic_launcher_foreground_inset.xml'), INSET_FOREGROUND)
    writeFileSync(join(tree, 'values', 'ic_launcher_background.xml'), BACKGROUND_COLOR)
  }
  for (const leftover of TEMPLATE_LEFTOVERS) {
    rmSync(join(genRes, leftover), { force: true })
    rmSync(join(sourceIcons, leftover), { force: true })
  }
  return { genRes, sourceIcons }
}

function main() {
  patchAndroidIcons()
  console.log('patched Android launcher icons in generated resources and tauri icon tree')
}

const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url

if (isMain) {
  try {
    main()
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
