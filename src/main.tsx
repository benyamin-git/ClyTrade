import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/vazirmatn'
import 'katex/dist/katex.min.css'
import '@/styles/global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppRoot } from '@/app/AppRoot'
import { initInstallPromptCapture } from '@/features/settings/logic/useInstallPrompt'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { lockZoom } from '@/lib/zoom'
import { ThemeProvider } from '@/theme/ThemeProvider'

lockZoom()
initInstallPromptCapture()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element not found')

createRoot(rootElement).render(
  <StrictMode>
    <ThemeProvider>
      <SettingsProvider>
        <AppRoot />
      </SettingsProvider>
    </ThemeProvider>
  </StrictMode>,
)
