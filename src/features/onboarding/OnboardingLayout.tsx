import { Check } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { Button } from '@/ui/components/Button'
import { useFocusTrap } from '@/ui/components/useFocusTrap'
import { useSheetBack } from '@/ui/components/useSheetBack'

export interface OnboardingLayoutProps {
  step: number
  steps: readonly string[]
  onSkip: () => void
  onBack?: () => void
  onNext?: () => void
  nextLabel: string
  nextDisabled?: boolean
  busy?: boolean
  overlay?: boolean
  notice?: ReactNode
  children: ReactNode
}

export function OnboardingLayout({
  step,
  steps,
  onSkip,
  onBack,
  onNext,
  nextLabel,
  nextDisabled = false,
  busy = false,
  overlay = false,
  notice,
  children,
}: OnboardingLayoutProps) {
  const { t } = useI18n()
  const total = steps.length
  const containerRef = useRef<HTMLDivElement>(null)
  const isTop = useFocusTrap(overlay, containerRef, busy || !overlay ? undefined : onSkip)
  useSheetBack(overlay, () => {
    if (!busy) onSkip()
  })
  useLayoutEffect(() => {
    if (containerRef.current) containerRef.current.scrollTop = 0
  }, [step])

  const content = (
    <div
      ref={containerRef}
      data-testid="onboarding-flow"
      data-step={step}
      role={overlay ? 'dialog' : undefined}
      aria-modal={overlay && isTop ? true : undefined}
      aria-hidden={overlay && !isTop ? true : undefined}
      aria-label={overlay ? t('onboarding.title') : undefined}
      inert={overlay && !isTop}
      className={cn(
        'isolate flex h-dvh flex-col overflow-x-hidden overflow-y-auto overscroll-none bg-background text-on-surface',
        overlay ? 'fixed inset-0 z-[45]' : 'relative',
      )}
    >
      <div className="mx-auto flex w-full max-w-[896px] flex-1 flex-col gap-6 px-4 pt-[calc(var(--spacing-safe-top)+1rem)] pb-[calc(var(--spacing-safe-bottom)+1rem)] sm:px-6 sm:pt-[calc(var(--spacing-safe-top)+1.5rem)] sm:pb-[calc(var(--spacing-safe-bottom)+1.5rem)]">
        <header className="flex min-h-control items-center gap-3">
          <span className="flex items-center gap-2">
            <img
              src={`${import.meta.env.BASE_URL}logo.svg`}
              alt=""
              aria-hidden="true"
              className="size-8 rounded-app-xs"
            />
            <span className="text-base font-semibold">ClyTrade</span>
          </span>
          <Button
            size="sm"
            variant="text"
            className="ms-auto"
            onClick={onSkip}
            disabled={busy}
            data-testid="onboarding-skip"
          >
            {t('onboarding.skip')}
          </Button>
        </header>

        <nav aria-label={t('onboarding.stepperLabel')} className="hidden sm:block">
          <ol className="flex items-center gap-2">
            {steps.map((label, index) => {
              const status = index < step ? 'completed' : index === step ? 'current' : 'upcoming'
              return (
                <li
                  key={label}
                  data-status={status}
                  aria-current={status === 'current' ? 'step' : undefined}
                  className="flex min-w-0 flex-1 items-center gap-2"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-app-full border text-xs font-semibold',
                      status === 'current' && 'border-primary bg-primary text-on-primary',
                      status === 'completed' &&
                        'border-primary-line bg-primary-surface text-primary',
                      status === 'upcoming' && 'border-outline-variant text-on-surface-variant',
                    )}
                  >
                    {status === 'completed' ? <Check className="size-3.5" /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      'truncate text-xs font-medium',
                      status === 'upcoming' ? 'text-on-surface-variant' : 'text-on-surface',
                    )}
                  >
                    {label}
                  </span>
                </li>
              )
            })}
          </ol>
        </nav>

        <div className="flex flex-col gap-1 sm:hidden">
          <p className="text-xs font-medium text-on-surface-variant">
            {t('onboarding.stepProgress', { current: step + 1, total })}
          </p>
          <div
            role="progressbar"
            aria-label={t('onboarding.stepProgress', { current: step + 1, total })}
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={step + 1}
            className="h-1 overflow-hidden rounded-app-full bg-surface-container-high"
          >
            <div
              className="h-full rounded-app-full bg-primary"
              style={{ width: `${((step + 1) / total) * 100}%` }}
            />
          </div>
        </div>

        <section className="flex min-h-0 flex-1 flex-col gap-4">{children}</section>

        <footer className="sticky bottom-0 z-10 flex flex-col gap-2 border-t border-outline-soft bg-background/95 pt-3 pb-[calc(var(--spacing-safe-bottom)+0.75rem)] backdrop-blur-sm">
          {notice}
          <div className="flex items-center justify-end gap-2">
            {onBack ? (
              <Button variant="text" onClick={onBack} disabled={busy} data-testid="onboarding-back">
                {t('onboarding.back')}
              </Button>
            ) : null}
            {onNext ? (
              <Button
                onClick={onNext}
                disabled={nextDisabled || busy}
                data-testid="onboarding-next"
              >
                {nextLabel}
              </Button>
            ) : null}
          </div>
        </footer>
      </div>
    </div>
  )

  return overlay ? createPortal(content, document.body) : content
}
