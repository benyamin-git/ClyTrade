import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BACKUP_APP_ID, BACKUP_SCHEMA_VERSION } from '@/data/backup'
import { PREFERENCES_KEY } from '@/data/models/settings'
import { clearSettings, getSetting, setSetting } from '@/data/repositories/settings.repo'
import { I18nProvider } from '@/i18n/I18nProvider'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { DataControlsPage } from './DataControlsPage'

const { clearAllDataMock } = vi.hoisted(() => ({ clearAllDataMock: vi.fn() }))

vi.mock('@/data/backup', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/backup')>()
  return { ...actual, clearAllData: clearAllDataMock }
})

function renderPage() {
  render(
    <ThemeProvider>
      <I18nProvider>
        <DataControlsPage />
      </I18nProvider>
    </ThemeProvider>,
  )
}

function backupWithUi(ui: { theme: string; accent: string; font?: string; glass?: string }): File {
  return new File(
    [
      JSON.stringify({
        app: BACKUP_APP_ID,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-01-01T00:00:00.000Z',
        data: { trades: [], assets: [], settings: [], ui },
      }),
    ],
    'backup.json',
    { type: 'application/json' },
  )
}

describe('DataControlsPage', () => {
  beforeEach(async () => {
    clearAllDataMock.mockReset()
    await clearSettings()
  })

  it('names the import mode control', () => {
    renderPage()

    expect(screen.getByRole('radiogroup', { name: 'Import mode' })).toBeInTheDocument()
  })

  it('shows merge and replace as radio cards with descriptions and roving tabindex', () => {
    renderPage()

    const group = screen.getByRole('radiogroup', { name: 'Import mode' })
    const merge = within(group).getByRole('radio', { name: 'Merge' })
    const replace = within(group).getByRole('radio', { name: 'Replace' })

    expect(merge).toHaveAttribute('aria-checked', 'true')
    expect(merge).toHaveAttribute('tabindex', '0')
    expect(replace).toHaveAttribute('aria-checked', 'false')
    expect(replace).toHaveAttribute('tabindex', '-1')
    expect(
      within(group).getByText('Keep existing records and overwrite matching ids.'),
    ).toBeInTheDocument()
    expect(within(group).getByText('Clear the database first, then import.')).toBeInTheDocument()

    const descriptionId = merge.getAttribute('aria-describedby')
    expect(descriptionId).toBeTruthy()
    expect(document.getElementById(descriptionId as string)).toHaveTextContent(
      'Keep existing records and overwrite matching ids.',
    )
  })

  it('moves the import mode with arrow keys, Home and End', async () => {
    const user = userEvent.setup()
    renderPage()

    const merge = screen.getByRole('radio', { name: 'Merge' })
    const replace = screen.getByRole('radio', { name: 'Replace' })

    merge.focus()
    await user.keyboard('{ArrowRight}')
    expect(replace).toHaveAttribute('aria-checked', 'true')
    expect(replace).toHaveAttribute('tabindex', '0')
    expect(replace).toHaveFocus()

    await user.keyboard('{Home}')
    expect(merge).toHaveAttribute('aria-checked', 'true')
    expect(merge).toHaveFocus()

    await user.keyboard('{End}')
    expect(replace).toHaveAttribute('aria-checked', 'true')
    expect(replace).toHaveFocus()

    await user.keyboard('{ArrowUp}')
    expect(merge).toHaveAttribute('aria-checked', 'true')
    expect(merge).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    expect(replace).toHaveAttribute('aria-checked', 'true')
  })

  it('shows the local-first note and keeps reset in the danger zone', () => {
    renderPage()

    expect(
      screen.getByText('All data is stored on this device. Export a backup before resetting.'),
    ).toBeInTheDocument()

    const dangerZone = screen.getByText('Danger zone').closest('section')
    expect(dangerZone).not.toBeNull()
    expect(
      within(dangerZone as HTMLElement).getByRole('button', { name: 'Reset all data' }),
    ).toBeInTheDocument()
  })

  it('imports with the selected replace mode', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('radio', { name: 'Replace' }))
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await user.upload(input, backupWithUi({ theme: 'light', accent: 'rose' }))

    expect(
      await screen.findByText('Imported 0 trades, 0 assets and 0 alerts (Replace).'),
    ).toBeInTheDocument()
  })

  it('clears all data and shows a confirmation', async () => {
    const actual = await vi.importActual<typeof import('@/data/backup')>('@/data/backup')
    clearAllDataMock.mockImplementation(actual.clearAllData)
    await setSetting(PREFERENCES_KEY, { currency: 'EUR' })
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Reset all data' }))
    await user.click(screen.getByRole('button', { name: 'Delete everything' }))

    expect(await screen.findByText('All data cleared.')).toBeInTheDocument()
    await waitFor(async () => {
      expect(await getSetting(PREFERENCES_KEY)).toBeUndefined()
    })
  })

  it('shows an error and closes the confirmation when the reset fails', async () => {
    clearAllDataMock.mockRejectedValue(new Error('reset failed'))
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Reset all data' }))
    await user.click(screen.getByRole('button', { name: 'Delete everything' }))

    expect(await screen.findByText('Could not clear all data.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete everything' })).not.toBeInTheDocument()
  })

  it('applies the theme, accent, font and glass preference from a backup', async () => {
    const user = userEvent.setup()
    renderPage()
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await user.upload(
      input,
      backupWithUi({ theme: 'light', accent: 'rose', font: 'system', glass: 'off' }),
    )

    expect(
      await screen.findByText('Imported 0 trades, 0 assets and 0 alerts (Merge).'),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('light')
      expect(document.documentElement.dataset.accent).toBe('rose')
      expect(document.documentElement.dataset.font).toBe('system')
      expect(document.documentElement.dataset.glass).toBe('off')
    })
  })

  it('disables the confirmation while the reset is running', async () => {
    let resolveReset: () => void = () => undefined
    clearAllDataMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveReset = resolve
        }),
    )
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Reset all data' }))
    const confirm = screen.getByRole('button', { name: 'Delete everything' })
    await user.click(confirm)

    expect(confirm).toBeDisabled()

    await act(async () => {
      resolveReset()
    })
    expect(await screen.findByText('All data cleared.')).toBeInTheDocument()
  })
})
