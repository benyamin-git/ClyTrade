import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { DataControlsPage } from './DataControlsPage'

const { resetMock } = vi.hoisted(() => ({ resetMock: vi.fn() }))
vi.mock('@/data/factoryReset', () => ({ factoryReset: resetMock }))

describe('DataControlsPage pending reset', () => {
  it('shows reset failures inside the open confirmation and disables cancel while busy', async () => {
    let rejectReset: (reason: unknown) => void = () => undefined
    resetMock.mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectReset = reject
        }),
    )
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <I18nProvider>
          <DataControlsPage />
        </I18nProvider>
      </ThemeProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Reset all data' }))
    const dialog = screen.getByRole('dialog', { name: 'Reset' })
    const confirm = within(dialog).getByRole('button', { name: 'Delete everything' })
    await user.click(confirm)
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await act(async () => {
      rejectReset(new Error('reset failed'))
    })
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Could not clear all data.')
    expect(screen.getByRole('dialog', { name: 'Reset' })).toBeInTheDocument()
  })

  it('disables the confirmation while the reset is running', async () => {
    let resolveReset: () => void = () => undefined
    resetMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveReset = resolve
        }),
    )
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <I18nProvider>
          <DataControlsPage />
        </I18nProvider>
      </ThemeProvider>,
    )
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
