import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { loadSampleData } from '@/data/sampleData'
import { en } from '@/i18n/en'
import { I18nProvider } from '@/i18n/I18nProvider'
import { createTranslator } from '@/i18n/translate'
import { dismissSampleUndoNotice, showSampleUndoNotice } from '@/features/onboarding/sampleNotice'
import { SampleUndoBanner } from './SampleUndoBanner'

const t = createTranslator(en)

describe('SampleUndoBanner', () => {
  it('removes samples with Undo and dismisses the notice', async () => {
    await loadSampleData(t, Date.UTC(2026, 8, 23, 12))
    showSampleUndoNotice()
    const user = userEvent.setup()
    render(
      <I18nProvider>
        <SampleUndoBanner />
      </I18nProvider>,
    )
    expect(screen.getByText(/Sample data loaded/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })

  it('dismisses without deleting records', async () => {
    await loadSampleData(t, Date.UTC(2026, 8, 23, 12))
    showSampleUndoNotice()
    const user = userEvent.setup()
    render(
      <I18nProvider>
        <SampleUndoBanner />
      </I18nProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Dismiss sample data notice' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    dismissSampleUndoNotice()
  })
})
