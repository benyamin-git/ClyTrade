import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const androidDir = path.join(root, 'src-tauri/gen/android')
const settings = path.join(androidDir, 'tauri.settings.gradle')
const buildFile = path.join(androidDir, 'app/tauri.build.gradle.kts')

function run(command, args, cwd = root, env = process.env) {
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

if (!existsSync(settings) || !existsSync(buildFile)) {
  run(
    'cargo',
    ['check', '--manifest-path', 'src-tauri/Cargo.toml', '--target', 'aarch64-linux-android'],
    root,
    {
      ...process.env,
      TAURI_ANDROID_PROJECT_PATH: androidDir,
      TAURI_ANDROID_PACKAGE_UNESCAPED: 'com.clytrade.app',
      WRY_ANDROID_PACKAGE: 'com.clytrade.app',
      WRY_ANDROID_LIBRARY: 'clytrade_lib',
    },
  )
}

const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew'
run(gradlew, ['testDebugUnitTest'], androidDir)
