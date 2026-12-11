import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import {
  CURRENCY_OPTIONS,
  MAX_INTEREST_RATE,
  MAX_LOAN_AMOUNT,
  MAX_TENURE_MONTHS,
  MAX_TENURE_YEARS,
  MIN_SLIDER_AMOUNT,
  SLIDER_STEPS,
  amountToSliderPos,
  calculateEmi,
  formatAmountInput,
  formatCurrency,
  sanitizeNumericInput,
  sliderPosToAmount,
  validateEmiInputs,
  type CurrencyCode,
  type EmiInputValues,
  type TenureUnit,
} from '../utils/emi'
import './EmiCalculator.css'

export interface EmiCalculatorProps {
  defaultAmount?: number
  defaultRate?: number
  defaultTenure?: number
  defaultTenureUnit?: TenureUnit
  defaultCurrency?: CurrencyCode
  title?: string
}

const SLIDER_MAX_AMOUNT = MAX_LOAN_AMOUNT
const SLIDER_MIN_AMOUNT = MIN_SLIDER_AMOUNT
const SLIDER_MAX_RATE = MAX_INTEREST_RATE
const SLIDER_MAX_YEARS = MAX_TENURE_YEARS
const SLIDER_MAX_MONTHS = MAX_TENURE_MONTHS

const ALLOWED_CONTROL_KEYS = new Set([
  'Backspace',
  'Delete',
  'Tab',
  'Enter',
  'Escape',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
])

function blockNonNumericKeyDown(
  e: KeyboardEvent<HTMLInputElement>,
  allowDecimal: boolean,
) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (ALLOWED_CONTROL_KEYS.has(e.key)) return
  if (e.key >= '0' && e.key <= '9') return

  if (allowDecimal && e.key === '.') {
    const el = e.currentTarget
    const start = el.selectionStart ?? 0
    const end = el.selectionEnd ?? 0
    const selectedText = el.value.slice(start, end)
    if (!el.value.includes('.') || selectedText.includes('.')) {
      return
    }
  }

  e.preventDefault()
}

function findCursorForNonCommaCount(
  formatted: string,
  nonCommaCount: number,
): number {
  if (nonCommaCount <= 0) return 0
  let seen = 0
  for (let i = 0; i < formatted.length; i += 1) {
    if (formatted[i] !== ',') {
      seen += 1
    }
    if (seen === nonCommaCount) {
      return i + 1
    }
  }
  return formatted.length
}

export function EmiCalculator({
  defaultAmount = 50000,
  defaultRate = 8.5,
  defaultTenure = 3,
  defaultTenureUnit = 'years',
  defaultCurrency = 'INR',
  title = 'Loan EMI Calculator',
}: EmiCalculatorProps) {
  const baseId = useId()
  const amountInputRef = useRef<HTMLInputElement>(null)
  const pendingCursorRef = useRef<number | null>(null)

  const [inputs, setInputs] = useState<EmiInputValues>({
    amount: formatAmountInput(String(defaultAmount), defaultCurrency),
    annualRate: String(defaultRate),
    tenure: String(defaultTenure),
    tenureUnit: defaultTenureUnit,
  })
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency)

  useLayoutEffect(() => {
    if (pendingCursorRef.current !== null && amountInputRef.current) {
      const pos = pendingCursorRef.current
      pendingCursorRef.current = null
      amountInputRef.current.setSelectionRange(pos, pos)
    }
  }, [inputs.amount])

  const validation = useMemo(
    () => validateEmiInputs(inputs, currency),
    [inputs, currency],
  )

  const result = useMemo(() => {
    if (!validation.isValid || !validation.parsed) return null
    const { principal, annualRate, tenureMonths } = validation.parsed
    return calculateEmi(principal, annualRate, tenureMonths)
  }, [validation])

  const handleFieldChange = (
    field: 'amount' | 'annualRate' | 'tenure',
    value: string,
  ) => {
    if (field === 'amount') {
      setInputs((prev) => ({ ...prev, amount: value }))
      return
    }
    const allowDecimal =
      field === 'annualRate' || inputs.tenureUnit === 'years'
    const sanitized = sanitizeNumericInput(value, allowDecimal)
    setInputs((prev) => ({ ...prev, [field]: sanitized }))
  }

  const handleAmountInputChange = (
    rawValue: string,
    cursorPos: number | null,
  ) => {
    const sanitized = sanitizeNumericInput(rawValue, true)
    const formatted = formatAmountInput(sanitized, currency)
    if (cursorPos !== null) {
      const validCharsBefore = sanitizeNumericInput(
        rawValue.slice(0, cursorPos),
        true,
      ).length
      pendingCursorRef.current = findCursorForNonCommaCount(
        formatted,
        validCharsBefore,
      )
    }
    setInputs((prev) => ({ ...prev, amount: formatted }))
  }

  const handleAmountKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      const el = e.currentTarget
      const start = el.selectionStart
      const end = el.selectionEnd
      if (
        start !== null &&
        end !== null &&
        start === end &&
        start > 1 &&
        el.value[start - 1] === ','
      ) {
        e.preventDefault()
        const nextRaw =
          el.value.slice(0, start - 2) + el.value.slice(start - 1)
        handleAmountInputChange(nextRaw, start - 2)
      }
      return
    }

    blockNonNumericKeyDown(e, true)
  }

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    setCurrency(nextCurrency)
    setInputs((prev) => ({
      ...prev,
      amount: formatAmountInput(prev.amount, nextCurrency),
    }))
  }

  const handleTenureUnitChange = (nextUnit: TenureUnit) => {
    setInputs((prev) => {
      if (prev.tenureUnit === nextUnit) return prev
      const numericTenure = Number(prev.tenure.trim())
      if (!Number.isFinite(numericTenure) || numericTenure <= 0) {
        return { ...prev, tenureUnit: nextUnit }
      }

      const converted =
        nextUnit === 'months'
          ? Math.round(numericTenure * 12)
          : Number((numericTenure / 12).toFixed(2))

      return {
        ...prev,
        tenureUnit: nextUnit,
        tenure: String(converted),
      }
    })
  }

  const handleReset = () => {
    setInputs({
      amount: formatAmountInput(String(defaultAmount), defaultCurrency),
      annualRate: String(defaultRate),
      tenure: String(defaultTenure),
      tenureUnit: defaultTenureUnit,
    })
    setCurrency(defaultCurrency)
  }

  const currencySymbol = CURRENCY_OPTIONS[currency].symbol

  const parsedAmount = Number(inputs.amount.replace(/,/g, ''))
  const sliderAmountPos =
    inputs.amount.trim() !== '' && Number.isFinite(parsedAmount)
      ? amountToSliderPos(parsedAmount)
      : 0
  const amountProgress = (sliderAmountPos / SLIDER_STEPS) * 100

  const parsedRate = Number(inputs.annualRate)
  const sliderRate =
    inputs.annualRate.trim() !== '' && Number.isFinite(parsedRate)
      ? Math.min(Math.max(parsedRate, 0), SLIDER_MAX_RATE)
      : 0
  const rateProgress = (sliderRate / SLIDER_MAX_RATE) * 100

  const parsedTenure = Number(inputs.tenure)
  const maxSliderTenure =
    inputs.tenureUnit === 'years' ? SLIDER_MAX_YEARS : SLIDER_MAX_MONTHS
  const sliderTenure =
    inputs.tenure.trim() !== '' && Number.isFinite(parsedTenure)
      ? Math.min(Math.max(parsedTenure, 1), maxSliderTenure)
      : 1
  const tenureProgress =
    ((sliderTenure - 1) / Math.max(1, maxSliderTenure - 1)) * 100

  const principalShare =
    result && result.totalPayment > 0
      ? (result.principal / result.totalPayment) * 100
      : 100
  const interestShare = 100 - principalShare

  const amountId = `${baseId}-amount`
  const amountErrId = `${baseId}-amount-error`
  const rateId = `${baseId}-rate`
  const rateErrId = `${baseId}-rate-error`
  const tenureId = `${baseId}-tenure`
  const tenureErrId = `${baseId}-tenure-error`
  const currencyId = `${baseId}-currency`

  return (
    <section className="emi-widget" aria-label={title}>
      <header className="emi-header">
        <div>
          <h1 className="emi-title">{title}</h1>
          <p className="emi-subtitle">
            Calculate your monthly installment and total interest payable
          </p>
        </div>
        <div className="emi-header-actions">
          <label className="emi-sr-only" htmlFor={currencyId}>
            Currency
          </label>
          <select
            id={currencyId}
            className="emi-select"
            value={currency}
            onChange={(e) =>
              handleCurrencyChange(e.target.value as CurrencyCode)
            }
          >
            {(Object.keys(CURRENCY_OPTIONS) as CurrencyCode[]).map((code) => (
              <option key={code} value={code}>
                {CURRENCY_OPTIONS[code].label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="emi-reset-btn"
            onClick={handleReset}
          >
            Reset
          </button>
        </div>
      </header>

      <div className="emi-body">
        <form
          className="emi-form"
          onSubmit={(e) => e.preventDefault()}
          noValidate
        >
          {/* Loan Amount */}
          <div className="emi-field">
            <div className="emi-label-row">
              <label className="emi-label" htmlFor={amountId}>
                Loan Amount
              </label>
              <div
                className={`emi-input-wrap ${validation.errors.amount ? 'is-invalid' : ''}`}
              >
                <span className="emi-affix" aria-hidden="true">
                  {currencySymbol}
                </span>
                <input
                  ref={amountInputRef}
                  id={amountId}
                  type="text"
                  inputMode="decimal"
                  className="emi-input"
                  value={inputs.amount}
                  onChange={(e) =>
                    handleAmountInputChange(
                      e.target.value,
                      e.target.selectionStart,
                    )
                  }
                  onKeyDown={handleAmountKeyDown}
                  aria-invalid={Boolean(validation.errors.amount)}
                  aria-describedby={
                    validation.errors.amount ? amountErrId : undefined
                  }
                  placeholder="e.g. 50,000"
                />
              </div>
            </div>
            <input
              type="range"
              className="emi-slider"
              aria-label="Loan amount slider"
              min={0}
              max={SLIDER_STEPS}
              step={1}
              value={sliderAmountPos}
              style={
                { '--slider-progress': `${amountProgress}%` } as CSSProperties
              }
              onChange={(e) => {
                const nextAmount = sliderPosToAmount(Number(e.target.value))
                handleFieldChange(
                  'amount',
                  formatAmountInput(String(nextAmount), currency),
                )
              }}
            />
            <div className="emi-range-hints" aria-hidden="true">
              <span>{formatCurrency(SLIDER_MIN_AMOUNT, currency, 0)}</span>
              <span>{formatCurrency(SLIDER_MAX_AMOUNT, currency, 0)}</span>
            </div>
            {validation.errors.amount && (
              <p id={amountErrId} className="emi-error" role="alert">
                {validation.errors.amount}
              </p>
            )}
          </div>

          {/* Interest Rate */}
          <div className="emi-field">
            <div className="emi-label-row">
              <label className="emi-label" htmlFor={rateId}>
                Interest Rate (p.a.)
              </label>
              <div
                className={`emi-input-wrap ${validation.errors.annualRate ? 'is-invalid' : ''}`}
              >
                <input
                  id={rateId}
                  type="text"
                  inputMode="decimal"
                  className="emi-input"
                  value={inputs.annualRate}
                  onChange={(e) =>
                    handleFieldChange('annualRate', e.target.value)
                  }
                  onKeyDown={(e) => blockNonNumericKeyDown(e, true)}
                  aria-invalid={Boolean(validation.errors.annualRate)}
                  aria-describedby={
                    validation.errors.annualRate ? rateErrId : undefined
                  }
                  placeholder="e.g. 8.5"
                />
                <span className="emi-affix emi-affix-right" aria-hidden="true">
                  %
                </span>
              </div>
            </div>
            <input
              type="range"
              className="emi-slider"
              aria-label="Interest rate slider"
              min={0}
              max={SLIDER_MAX_RATE}
              step={0.1}
              value={sliderRate}
              style={
                { '--slider-progress': `${rateProgress}%` } as CSSProperties
              }
              onChange={(e) => handleFieldChange('annualRate', e.target.value)}
            />
            <div className="emi-range-hints" aria-hidden="true">
              <span>0%</span>
              <span>{SLIDER_MAX_RATE}%</span>
            </div>
            {validation.errors.annualRate && (
              <p id={rateErrId} className="emi-error" role="alert">
                {validation.errors.annualRate}
              </p>
            )}
          </div>

          {/* Loan Tenure */}
          <div className="emi-field">
            <div className="emi-label-row">
              <label className="emi-label" htmlFor={tenureId}>
                Loan Tenure
              </label>
              <div className="emi-tenure-controls">
                <div
                  className={`emi-input-wrap emi-tenure-input ${validation.errors.tenure ? 'is-invalid' : ''}`}
                >
                  <input
                    id={tenureId}
                    type="text"
                    inputMode={
                      inputs.tenureUnit === 'months' ? 'numeric' : 'decimal'
                    }
                    className="emi-input"
                    value={inputs.tenure}
                    onChange={(e) =>
                      handleFieldChange('tenure', e.target.value)
                    }
                    onKeyDown={(e) =>
                      blockNonNumericKeyDown(e, inputs.tenureUnit === 'years')
                    }
                    aria-invalid={Boolean(validation.errors.tenure)}
                    aria-describedby={
                      validation.errors.tenure ? tenureErrId : undefined
                    }
                    placeholder={inputs.tenureUnit === 'years' ? '3' : '36'}
                  />
                </div>
                <div
                  className="emi-unit-toggle"
                  role="group"
                  aria-label="Tenure unit"
                >
                  <button
                    type="button"
                    className={`emi-unit-btn ${inputs.tenureUnit === 'years' ? 'is-active' : ''}`}
                    aria-pressed={inputs.tenureUnit === 'years'}
                    onClick={() => handleTenureUnitChange('years')}
                  >
                    Yr
                  </button>
                  <button
                    type="button"
                    className={`emi-unit-btn ${inputs.tenureUnit === 'months' ? 'is-active' : ''}`}
                    aria-pressed={inputs.tenureUnit === 'months'}
                    onClick={() => handleTenureUnitChange('months')}
                  >
                    Mo
                  </button>
                </div>
              </div>
            </div>
            <input
              type="range"
              className="emi-slider"
              aria-label="Loan tenure slider"
              min={1}
              max={maxSliderTenure}
              step={1}
              value={sliderTenure}
              style={
                { '--slider-progress': `${tenureProgress}%` } as CSSProperties
              }
              onChange={(e) => handleFieldChange('tenure', e.target.value)}
            />
            <div className="emi-range-hints" aria-hidden="true">
              <span>1 {inputs.tenureUnit === 'years' ? 'Yr' : 'Mo'}</span>
              <span>
                {maxSliderTenure}{' '}
                {inputs.tenureUnit === 'years' ? 'Yrs' : 'Mos'}
              </span>
            </div>
            {validation.errors.tenure && (
              <p id={tenureErrId} className="emi-error" role="alert">
                {validation.errors.tenure}
              </p>
            )}
          </div>
        </form>

        <aside className="emi-results" aria-live="polite">
          {result ? (
            <>
              <div className="emi-hero-metric">
                <span className="emi-metric-label">Monthly EMI</span>
                <strong className="emi-hero-value">
                  {formatCurrency(result.monthlyEmi, currency)}
                </strong>
                <span className="emi-hero-caption">
                  for {result.tenureMonths}{' '}
                  {result.tenureMonths === 1 ? 'month' : 'months'}
                </span>
              </div>

              <div className="emi-breakdown-grid">
                <div className="emi-stat-card">
                  <span className="emi-stat-label">
                    <span className="emi-dot emi-dot-principal" />
                    Principal Amount
                  </span>
                  <strong className="emi-stat-value">
                    {formatCurrency(result.principal, currency)}
                  </strong>
                </div>

                <div className="emi-stat-card">
                  <span className="emi-stat-label">
                    <span className="emi-dot emi-dot-interest" />
                    Total Interest
                  </span>
                  <strong className="emi-stat-value emi-stat-interest">
                    {formatCurrency(result.totalInterest, currency)}
                  </strong>
                </div>
              </div>

              <div className="emi-total-row">
                <span>Total Payment (Principal + Interest)</span>
                <strong>{formatCurrency(result.totalPayment, currency)}</strong>
              </div>

              <div className="emi-bar-section">
                <div
                  className="emi-bar-track"
                  role="img"
                  aria-label={`Principal ${principalShare.toFixed(1)} percent, Interest ${interestShare.toFixed(1)} percent`}
                >
                  <div
                    className="emi-bar-principal"
                    style={{ width: `${principalShare}%` }}
                  />
                  <div
                    className="emi-bar-interest"
                    style={{ width: `${interestShare}%` }}
                  />
                </div>
                <div className="emi-bar-legend">
                  <span>Principal ({principalShare.toFixed(1)}%)</span>
                  <span>Interest ({interestShare.toFixed(1)}%)</span>
                </div>
              </div>
            </>
          ) : (
            <div className="emi-empty-state">
              <p className="emi-empty-title">Invalid Input</p>
              <p className="emi-empty-text">
                Correct the highlighted loan fields to calculate your monthly
                EMI and total interest.
              </p>
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}

export default EmiCalculator
