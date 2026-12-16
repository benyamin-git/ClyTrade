import { useEffect, useMemo, type KeyboardEvent, type ReactNode } from 'react'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import { currencySymbol } from '@/lib/currency'
import { formatCurrency, formatNumber, formatPercent, formatPrice } from '@/lib/format'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { Chip } from '@/ui/components/Chip'
import { HelpButton } from '@/ui/components/HelpButton'
import { NumberField } from '@/ui/components/NumberField'
import { Stat } from '@/ui/components/Stat'
import { ViewportPage } from '@/ui/layout/ViewportPage'
import {
  applyCalculatorDefaults,
  resetCalculatorInputs,
  setCalculatorInput,
  useCalculatorInputs,
} from '../logic/calculatorInputs'
import { calculatePosition } from '../logic/positionCalculator'
import type { CalculatorPageProps } from '../registry'

function GroupCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card title={title}>
      <div className="glass-tiles grid grid-cols-2 gap-2 p-3 [&>div]:rounded-app-sm [&>div]:p-3">
        {' '}
        {children}
      </div>
    </Card>
  )
}

function distanceValue(distance: number, percent: number): string {
  return `${formatPrice(distance)} · ${formatPercent(percent)}`
}

export function CalculatorPage({ docSlug }: CalculatorPageProps) {
  const { preferences, ready } = usePreferences()
  const { t } = useI18n()
  const inputs = useCalculatorInputs()
  const result = useMemo(
    () =>
      calculatePosition({
        ...inputs,
        accountSize: preferences.accountSize,
        riskPercent: preferences.riskPercent,
      }),
    [inputs, preferences.accountSize, preferences.riskPercent],
  )
  const hasResults =
    result !== null &&
    [
      result.rr,
      result.requiredMargin,
      result.notional,
      result.unitSize,
      result.stopDistance,
      result.targetDistance,
      result.liquidationDistance,
      result.liquidationPrice,
      result.pnl,
      result.breakEvenWinRatePercent,
      result.expectancyR,
      result.recommendedRiskPercent,
    ].some((value) => value !== null)
  const hasHero = result !== null && (result.rr !== null || result.requiredMargin !== null)
  const currency = preferences.currency
  const symbol = currencySymbol(currency)
  const maximumLeverage = result?.maximumLeverage ?? null
  const liquidationWarning =
    result !== null && inputs.leverage !== null && result.liquidationBeforeStop

  useEffect(() => {
    if (!ready) return
    applyCalculatorDefaults({
      feePercent: preferences.feePercent,
      maintenanceMarginPercent: preferences.maintenanceMarginPercent,
    })
  }, [ready, preferences.feePercent, preferences.maintenanceMarginPercent])

  function pnlTone(value: number) {
    return value > 0 ? 'profit' : value < 0 ? 'loss' : 'default'
  }

  function focusNextInput(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    if (!(event.target instanceof HTMLInputElement)) return
    const fields = Array.from(event.currentTarget.querySelectorAll('input'))
    const next = fields[fields.indexOf(event.target) + 1]
    if (!next) return
    event.preventDefault()
    next.focus()
  }

  return (
    <ViewportPage className="mx-auto w-full max-w-[1120px] gap-6 overflow-y-auto">
      <header className="flex shrink-0 items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="type-heading truncate">{t('calc.title')}</h1>
          <p className="text-sm text-on-surface-variant">{t('calc.subtitle')}</p>
        </div>
        <HelpButton docSlug={docSlug} />
      </header>

      {result && hasResults && hasHero ? (
        <section className="glass-panel shrink-0 p-4">
          <div role="status" aria-live="polite" className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <h2 className="type-label text-on-surface-variant">{t('calc.results')}</h2>
              {result.direction === null ? null : (
                <Chip tone="primary" className="ms-auto">
                  {result.direction === 'long' ? t('direction.long') : t('direction.short')}
                </Chip>
              )}
            </div>
            <div className="grid grid-cols-2 items-end gap-3">
              {result.rr !== null ? (
                <Stat
                  label={t('calc.rr')}
                  value={`${formatNumber(result.rr, { maximumFractionDigits: 2 })}R`}
                  tone="primary"
                  size="lg"
                />
              ) : null}
              {result.requiredMargin !== null ? (
                <Stat
                  label={t('calc.requiredMargin')}
                  value={formatCurrency(result.requiredMargin, currency)}
                  hint={
                    result.requiredMarginPercent !== null
                      ? t('calc.requiredMarginOfAccount', {
                          percent: formatPercent(result.requiredMarginPercent),
                        })
                      : undefined
                  }
                  size="lg"
                  className="items-end text-end"
                />
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <Card title={t('calc.inputs')} className="shrink-0">
        <div className="grid grid-cols-2 gap-4 p-4 lg:grid-cols-4" onKeyDown={focusNextInput}>
          <NumberField
            label={t('fields.risk')}
            unit={symbol}
            value={inputs.risk}
            onChange={(value) => setCalculatorInput('risk', value)}
            placeholder={
              inputs.risk === null &&
              result?.riskAmount != null &&
              (result.riskSource === 'preference' || result.riskSource === 'kelly')
                ? formatNumber(result.riskAmount, { maximumFractionDigits: 2 })
                : undefined
            }
            hint={
              inputs.risk === null
                ? result?.riskSource === 'preference' && preferences.riskPercent !== null
                  ? t('calc.riskFromPreference', {
                      percent: formatPercent(preferences.riskPercent),
                    })
                  : result?.riskSource === 'kelly' && result.recommendedRiskPercent != null
                    ? t('calc.riskFromRecommended', {
                        percent: formatPercent(result.recommendedRiskPercent),
                      })
                    : undefined
                : undefined
            }
            min={0}
          />
          <NumberField
            label={t('fields.entryPrice')}
            value={inputs.entryPrice}
            onChange={(value) => setCalculatorInput('entryPrice', value)}
            min={0}
          />
          <NumberField
            label={t('fields.targetPrice')}
            value={inputs.targetPrice}
            onChange={(value) => setCalculatorInput('targetPrice', value)}
            min={0}
          />
          <NumberField
            label={t('fields.stopPrice')}
            value={inputs.stopPrice}
            onChange={(value) => setCalculatorInput('stopPrice', value)}
            min={0}
          />
          <NumberField
            label={t('fields.feePerSide')}
            unit="%"
            value={inputs.feePercent}
            onChange={(value) => setCalculatorInput('feePercent', value)}
            hint={inputs.feePercent === null ? t('calc.feeUnknownHint') : undefined}
            min={0}
          />
          <NumberField
            label={t('fields.leverage')}
            unit="×"
            value={inputs.leverage}
            onChange={(value) => setCalculatorInput('leverage', value)}
            placeholder={maximumLeverage === null ? undefined : String(maximumLeverage)}
            hint={
              inputs.leverage === null && maximumLeverage !== null
                ? t('calc.maximumLeverageHint', { leverage: maximumLeverage })
                : undefined
            }
            min={1}
          />
          <NumberField
            label={t('fields.maintenanceMargin')}
            unit="%"
            value={inputs.maintenanceMarginPercent}
            onChange={(value) => setCalculatorInput('maintenanceMarginPercent', value)}
            min={0}
            max={100}
          />
          <NumberField
            label={t('calc.winRate')}
            unit="%"
            value={inputs.winRatePercent}
            onChange={(value) => setCalculatorInput('winRatePercent', value)}
            min={0}
            max={100}
          />
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-outline-soft px-4 py-3">
          <Button
            variant="text"
            onClick={() =>
              resetCalculatorInputs({
                feePercent: preferences.feePercent,
                maintenanceMarginPercent: preferences.maintenanceMarginPercent,
              })
            }
          >
            {t('calc.clear')}
          </Button>
        </div>
      </Card>

      {liquidationWarning ? (
        <div
          role="alert"
          className="shrink-0 rounded-app-md border border-error/40 bg-error-container/10 p-3 text-sm text-error"
        >
          {maximumLeverage !== null
            ? t('calc.liquidationWarning', {
                leverage: formatNumber(inputs.leverage ?? 0, { maximumFractionDigits: 2 }),
                maximum: formatNumber(maximumLeverage),
              })
            : t('calc.liquidationWarningNoMaximum', {
                leverage: formatNumber(inputs.leverage ?? 0, { maximumFractionDigits: 2 }),
              })}
        </div>
      ) : null}

      {result && hasResults ? (
        <div className="grid shrink-0 grid-cols-1 gap-3 lg:grid-cols-3">
          {result.notional !== null || result.unitSize !== null ? (
            <GroupCard title={t('calc.groups.position')}>
              {result.notional !== null ? (
                <Stat
                  label={t('calc.notional')}
                  value={formatCurrency(result.notional, currency)}
                />
              ) : null}
              {result.unitSize !== null ? (
                <Stat
                  label={t('calc.unitSize')}
                  value={formatNumber(result.unitSize, { maximumFractionDigits: 6 })}
                  hint={t('calc.units')}
                />
              ) : null}
            </GroupCard>
          ) : null}

          {result.stopDistance !== null ||
          result.targetDistance !== null ||
          result.liquidationDistance !== null ||
          result.liquidationPrice !== null ? (
            <GroupCard title={t('calc.groups.levels')}>
              {result.stopDistance !== null && result.stopDistancePercent !== null ? (
                <Stat
                  label={t('calc.stopDistance')}
                  value={distanceValue(result.stopDistance, result.stopDistancePercent)}
                  wrap
                />
              ) : null}
              {result.targetDistance !== null && result.targetDistancePercent !== null ? (
                <Stat
                  label={t('calc.targetDistance')}
                  value={distanceValue(result.targetDistance, result.targetDistancePercent)}
                  wrap
                />
              ) : null}
              {result.liquidationDistance !== null && result.liquidationDistancePercent !== null ? (
                <Stat
                  label={t('calc.liquidationDistance')}
                  value={distanceValue(
                    result.liquidationDistance,
                    result.liquidationDistancePercent,
                  )}
                  wrap
                />
              ) : null}
              {result.liquidationPrice !== null ? (
                <Stat
                  label={t('calc.liquidationPrice')}
                  value={formatPrice(result.liquidationPrice)}
                />
              ) : null}
            </GroupCard>
          ) : null}

          {result.pnl !== null ||
          result.breakEvenWinRatePercent !== null ||
          result.expectancyR !== null ||
          result.recommendedRiskPercent !== null ? (
            <GroupCard title={t('calc.groups.edge')}>
              {result.pnl !== null ? (
                <Stat
                  label={t('calc.pnl')}
                  value={formatCurrency(result.pnl, currency)}
                  hint={t('calc.netOfFees')}
                  tone={pnlTone(result.pnl)}
                />
              ) : null}
              {result.breakEvenWinRatePercent !== null ? (
                <Stat
                  label={t('calc.breakEvenWinRate')}
                  value={formatPercent(result.breakEvenWinRatePercent)}
                />
              ) : null}
              {result.expectancyR !== null ? (
                <Stat
                  label={t('calc.expectancy')}
                  value={`${formatNumber(result.expectancyR, { maximumFractionDigits: 2 })}R`}
                  tone={pnlTone(result.expectancyR)}
                />
              ) : null}
              {result.recommendedRiskPercent !== null ? (
                <Stat
                  label={t('calc.recommendedRisk')}
                  value={formatPercent(result.recommendedRiskPercent)}
                  hint={t('calc.recommendedRiskHint')}
                />
              ) : null}
            </GroupCard>
          ) : null}
        </div>
      ) : (
        <Card variant="glass-sub" title={t('calc.results')} className="shrink-0">
          <div className="flex flex-col gap-1 p-4">
            <p className="text-sm font-medium">{t('calc.emptyTitle')}</p>
            <p className="text-xs text-on-surface-variant">{t('calc.emptyDescription')}</p>
          </div>
        </Card>
      )}
    </ViewportPage>
  )
}
