export type Direction = 'long' | 'short'

export interface PositionCalculatorInput {
  risk: number | null
  accountSize: number | null
  riskPercent?: number | null
  entryPrice: number | null
  targetPrice: number | null
  stopPrice: number | null
  feePercent: number | null
  leverage: number | null
  maintenanceMarginPercent: number | null
  winRatePercent: number | null
}

export interface PositionCalculatorResult {
  direction: Direction | null
  requiredMargin: number | null
  requiredMarginPercent: number | null
  maximumLeverage: number | null
  recommendedRiskAmount: number | null
  riskAmount: number | null
  riskSource: 'input' | 'preference' | 'kelly' | null
  rr: number | null
  pnl: number | null
  notional: number | null
  unitSize: number | null
  stopDistance: number | null
  stopDistancePercent: number | null
  targetDistance: number | null
  targetDistancePercent: number | null
  liquidationDistance: number | null
  liquidationDistancePercent: number | null
  liquidationPrice: number | null
  liquidationBeforeStop: boolean
  breakEvenWinRatePercent: number | null
  expectancyR: number | null
  recommendedRiskPercent: number | null
}

const KELLY_FRACTION = 1 / 8
const LIQUIDATION_ROOM = 0.2

function isPositive(value: number | null): boolean {
  return value === null || (Number.isFinite(value) && value > 0)
}

function inferDirection(
  entryPrice: number,
  stopPrice: number | null,
  targetPrice: number | null,
): Direction | null {
  if (stopPrice !== null && stopPrice !== entryPrice) {
    return stopPrice < entryPrice ? 'long' : 'short'
  }
  if (targetPrice !== null && targetPrice !== entryPrice) {
    return targetPrice > entryPrice ? 'long' : 'short'
  }
  return null
}

function maximumSafeLeverage(stopPercent: number, maintenancePercent: number): number | null {
  const maxSafe = 100 / (stopPercent * (1 + LIQUIDATION_ROOM) + maintenancePercent)
  if (!Number.isFinite(maxSafe) || maxSafe < 1) return null
  return Math.max(1, Math.floor(maxSafe / 5 + 1e-9) * 5)
}

function finite(value: number | null): number | null {
  return value !== null && Number.isFinite(value) ? value : null
}

export function calculatePosition(input: PositionCalculatorInput): PositionCalculatorResult | null {
  const {
    risk,
    accountSize,
    riskPercent = null,
    entryPrice,
    targetPrice,
    stopPrice,
    feePercent,
    leverage,
    maintenanceMarginPercent,
    winRatePercent,
  } = input

  if (entryPrice === null || !Number.isFinite(entryPrice) || entryPrice <= 0) return null
  if (![targetPrice, stopPrice].every(isPositive)) return null
  if (risk !== null && (!Number.isFinite(risk) || risk < 0)) return null
  if (accountSize !== null && (!Number.isFinite(accountSize) || accountSize < 0)) return null
  if (riskPercent !== null && (!Number.isFinite(riskPercent) || riskPercent < 0)) return null
  if (feePercent !== null && (!Number.isFinite(feePercent) || feePercent < 0 || feePercent > 100)) {
    return null
  }
  if (leverage !== null && (!Number.isFinite(leverage) || leverage < 1)) return null
  if (
    maintenanceMarginPercent !== null &&
    (!Number.isFinite(maintenanceMarginPercent) || maintenanceMarginPercent < 0)
  ) {
    return null
  }
  if (
    winRatePercent !== null &&
    (!Number.isFinite(winRatePercent) || winRatePercent < 0 || winRatePercent > 100)
  ) {
    return null
  }

  const direction = inferDirection(entryPrice, stopPrice, targetPrice)
  const accountAvailable = accountSize !== null && accountSize > 0
  const feeKnown = feePercent !== null
  const feePerSide = feeKnown ? feePercent / 100 : null
  const stopSide =
    stopPrice !== null && direction !== null
      ? direction === 'long'
        ? entryPrice - stopPrice
        : stopPrice - entryPrice
      : null
  const targetSide =
    targetPrice !== null && direction !== null
      ? direction === 'long'
        ? targetPrice - entryPrice
        : entryPrice - targetPrice
      : null

  const stopDistance = stopSide !== null && stopSide > 0 ? stopSide : null
  const stopDistancePercent = stopDistance !== null ? (stopDistance / entryPrice) * 100 : null
  const targetDistance = targetSide !== null && targetSide > 0 ? targetSide : null
  const targetDistancePercent = targetDistance !== null ? (targetDistance / entryPrice) * 100 : null

  const lossPerUnit =
    feeKnown && feePerSide !== null && stopSide !== null && stopSide > 0 && stopPrice !== null
      ? stopSide + (entryPrice + stopPrice) * feePerSide
      : null
  const netRewardPerUnit =
    feeKnown && feePerSide !== null && targetSide !== null && targetSide > 0 && targetPrice !== null
      ? targetSide - (entryPrice + targetPrice) * feePerSide
      : null
  const rawRr =
    netRewardPerUnit !== null && lossPerUnit !== null && lossPerUnit > 0 && netRewardPerUnit >= 0
      ? netRewardPerUnit / lossPerUnit
      : null
  const rr = finite(rawRr)

  let recommendedRiskPercent: number | null = null
  if (feeKnown && rr !== null && rr > 0 && winRatePercent !== null) {
    const kellyFraction = winRatePercent / 100 - (1 - winRatePercent / 100) / rr
    recommendedRiskPercent = Math.max(0, kellyFraction) * KELLY_FRACTION * 100
  }

  const recommendedRiskAmount =
    recommendedRiskPercent !== null && accountAvailable && accountSize !== null
      ? (accountSize * recommendedRiskPercent) / 100
      : null

  let riskAmount: number | null = null
  let riskSource: PositionCalculatorResult['riskSource'] = null
  if (risk !== null) {
    riskAmount = risk
    riskSource = 'input'
  } else if (accountAvailable && accountSize !== null && riskPercent !== null && riskPercent > 0) {
    riskAmount = (accountSize * riskPercent) / 100
    riskSource = 'preference'
  } else if (accountAvailable && accountSize !== null && recommendedRiskPercent !== null) {
    riskAmount = (accountSize * recommendedRiskPercent) / 100
    riskSource = 'kelly'
  }

  const unitSize =
    feeKnown && riskAmount !== null && riskAmount > 0 && lossPerUnit !== null && lossPerUnit > 0
      ? riskAmount / lossPerUnit
      : null
  const notional = unitSize === null ? null : unitSize * entryPrice
  const maximumLeverage =
    stopDistancePercent !== null && stopDistancePercent > 0 && maintenanceMarginPercent !== null
      ? maximumSafeLeverage(stopDistancePercent, maintenanceMarginPercent)
      : null
  const effectiveLeverage = leverage ?? maximumLeverage
  const requiredMargin =
    feeKnown && notional !== null && effectiveLeverage !== null
      ? notional / effectiveLeverage
      : null
  const requiredMarginPercent =
    requiredMargin !== null && accountAvailable && accountSize !== null
      ? (requiredMargin / accountSize) * 100
      : null

  const pnl =
    feeKnown && netRewardPerUnit !== null && unitSize !== null ? netRewardPerUnit * unitSize : null

  const liquidationDistancePercent =
    effectiveLeverage !== null && maintenanceMarginPercent !== null
      ? 100 / effectiveLeverage - maintenanceMarginPercent
      : null
  const validLiquidationDistance =
    liquidationDistancePercent !== null && liquidationDistancePercent > 0
      ? liquidationDistancePercent
      : null
  const liquidationDistance =
    validLiquidationDistance === null ? null : (entryPrice * validLiquidationDistance) / 100
  const liquidationPrice =
    validLiquidationDistance !== null && direction !== null
      ? direction === 'long'
        ? entryPrice * (1 - validLiquidationDistance / 100)
        : entryPrice * (1 + validLiquidationDistance / 100)
      : null
  const liquidationBeforeStop =
    liquidationDistancePercent !== null &&
    stopDistancePercent !== null &&
    stopDistancePercent > 0 &&
    liquidationDistancePercent <= stopDistancePercent

  const breakEvenWinRatePercent =
    feeKnown && rr !== null && 1 + rr > 0 ? (1 / (1 + rr)) * 100 : null
  const expectancyR =
    feeKnown && rr !== null && winRatePercent !== null
      ? (winRatePercent / 100) * rr - (1 - winRatePercent / 100)
      : null

  return {
    direction,
    requiredMargin: finite(requiredMargin),
    requiredMarginPercent: finite(requiredMarginPercent),
    maximumLeverage: finite(maximumLeverage),
    recommendedRiskAmount: finite(recommendedRiskAmount),
    riskAmount: finite(riskAmount),
    riskSource,
    rr,
    pnl: finite(pnl),
    notional: finite(notional),
    unitSize: finite(unitSize),
    stopDistance: finite(stopDistance),
    stopDistancePercent: finite(stopDistancePercent),
    targetDistance: finite(targetDistance),
    targetDistancePercent: finite(targetDistancePercent),
    liquidationDistance: finite(liquidationDistance),
    liquidationDistancePercent: finite(validLiquidationDistance),
    liquidationPrice:
      liquidationPrice !== null && Number.isFinite(liquidationPrice) && liquidationPrice >= 0
        ? liquidationPrice
        : null,
    liquidationBeforeStop,
    breakEvenWinRatePercent: finite(breakEvenWinRatePercent),
    expectancyR: finite(expectancyR),
    recommendedRiskPercent: finite(recommendedRiskPercent),
  }
}
