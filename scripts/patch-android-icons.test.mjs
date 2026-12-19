import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { patchAndroidIcons } from './patch-android-icons.mjs'

const roots = []

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'clytrade-icons-'))
  roots.push(root)
  for (const tree of ['src-tauri/gen/android/app/src/main/res', 'src-tauri/icons/android']) {
    mkdirSync(join(root, tree, 'mipmap-anydpi-v26'), { recursive: true })
    mkdirSync(join(root, tree, 'values'), { recursive: true })
  }
  const genRes = join(root, 'src-tauri/gen/android/app/src/main/res')
  mkdirSync(join(genRes, 'drawable'), { recursive: true })
  mkdirSync(join(genRes, 'drawable-v24'), { recursive: true })
  writeFileSync(join(genRes, 'drawable', 'ic_launcher_background.xml'), '<vector/>')
  writeFileSync(join(genRes, 'drawable-v24', 'ic_launcher_foreground.xml'), '<vector/>')
  writeFileSync(join(genRes, 'values', 'colors.xml'), '<resources/>')
  writeFileSync(
    join(root, 'src-tauri/icons/android/mipmap-anydpi-v26/ic_launcher.xml'),
    '<adaptive-icon/>',
  )
  return { root, genRes, sourceIcons: join(root, 'src-tauri/icons/android') }
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('patch-android-icons', () => {
  it('patches both the generated Android resources and the tauri icon source tree', () => {
    const { root, genRes, sourceIcons } = fixture()
    patchAndroidIcons({ projectRoot: root })

    const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <foreground android:drawable="@drawable/ic_launcher_foreground_inset"/>
  <background android:drawable="@color/ic_launcher_background"/>
</adaptive-icon>
`
    const inset = `<?xml version="1.0" encoding="utf-8"?>
<inset xmlns:android="http://schemas.android.com/apk/res/android"
    android:drawable="@mipmap/ic_launcher_foreground"
    android:inset="18dp" />
`
    const background = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <color name="ic_launcher_background">#000000</color>
</resources>
`
    for (const tree of [genRes, sourceIcons]) {
      expect(readFileSync(join(tree, 'mipmap-anydpi-v26/ic_launcher.xml'), 'utf8')).toBe(adaptive)
      expect(readFileSync(join(tree, 'drawable/ic_launcher_foreground_inset.xml'), 'utf8')).toBe(
        inset,
      )
      expect(readFileSync(join(tree, 'values/ic_launcher_background.xml'), 'utf8')).toBe(background)
    }
  })

  it('removes unused template drawables and colors from the generated Android tree', () => {
    const { root, genRes } = fixture()
    patchAndroidIcons({ projectRoot: root })

    expect(existsSync(join(genRes, 'drawable/ic_launcher_background.xml'))).toBe(false)
    expect(existsSync(join(genRes, 'drawable-v24/ic_launcher_foreground.xml'))).toBe(false)
    expect(existsSync(join(genRes, 'values/colors.xml'))).toBe(false)
    expect(existsSync(join(genRes, 'mipmap-anydpi-v26/ic_launcher.xml'))).toBe(true)
  })
})
