export type TenureUnit = 'years' | 'months'

export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP'

export interface EmiInputValues {
  amount: string
  annualRate: string
  tenure: string
  tenureUnit: TenureUnit
}

export interface ValidationErrors {
  amount?: string
  annualRate?: string
  tenure?: string
}

export interface ParsedEmiInputs {
  principal: number
  annualRate: number
  tenureMonths: number
}

export interface ValidationResult {
  isValid: boolean
  errors: ValidationErrors
  parsed?: ParsedEmiInputs
}

export interface EmiResult {
  principal: number
  monthlyEmi: number
  totalInterest: number
  totalPayment: number
  tenureMonths: number
}

export const MAX_LOAN_AMOUNT = 1_000_000_000
export const MIN_SLIDER_AMOUNT = 1_000
export const SLIDER_STEPS = 1000
export const MAX_INTEREST_RATE = 50
export const MAX_TENURE_MONTHS = 600
export const MAX_TENURE_YEARS = 50

export function sanitizeNumericInput(
  raw: string,
  allowDecimal: boolean,
): string {
  let result = ''
  let hasDecimal = false

  for (const ch of raw) {
    if (ch >= '0' && ch <= '9') {
      result += ch
    } else if (allowDecimal && ch === '.' && !hasDecimal) {
      hasDecimal = true
      result += ch
    }
  }

  return result
}

export function amountToSliderPos(amount: number): number {
  if (!Number.isFinite(amount) || amount <= MIN_SLIDER_AMOUNT) return 0
  if (amount >= MAX_LOAN_AMOUNT) return SLIDER_STEPS
  const ratio =
    Math.log(amount / MIN_SLIDER_AMOUNT) /
    Math.log(MAX_LOAN_AMOUNT / MIN_SLIDER_AMOUNT)
  return Math.round(ratio * SLIDER_STEPS)
}

export function sliderPosToAmount(pos: number): number {
  if (pos <= 0) return MIN_SLIDER_AMOUNT
  if (pos >= SLIDER_STEPS) return MAX_LOAN_AMOUNT

  const raw =
    MIN_SLIDER_AMOUNT *
    Math.pow(MAX_LOAN_AMOUNT / MIN_SLIDER_AMOUNT, pos / SLIDER_STEPS)

  let step = 500
  if (raw >= 100_000_000) step = 10_000_000
  else if (raw >= 10_000_000) step = 1_000_000
  else if (raw >= 1_000_000) step = 100_000
  else if (raw >= 100_000) step = 10_000
  else if (raw >= 10_000) step = 1_000

  const rounded = Math.round(raw / step) * step
  return Math.min(Math.max(rounded, MIN_SLIDER_AMOUNT), MAX_LOAN_AMOUNT)
}

export const CURRENCY_OPTIONS: Record<
  CurrencyCode,
  { symbol: string; locale: string; label: string }
> = {
  INR: { symbol: '₹', locale: 'en-IN', label: 'INR (₹)' },
  USD: { symbol: '$', locale: 'en-US', label: 'USD ($)' },
  EUR: { symbol: '€', locale: 'en-IE', label: 'EUR (€)' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'GBP (£)' },
}

function parseStrictNumber(raw: string, allowCommas = false): number | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  const normalized = allowCommas ? trimmed.replace(/,/g, '') : trimmed
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(normalized)) return null
  const num = Number(normalized)
  if (!Number.isFinite(num)) return null
  return num
}

export function formatAmountInput(
  raw: string,
  currency: CurrencyCode,
): string {
  const stripped = raw.replace(/,/g, '').trim()
  if (!stripped || !/^\d*(\.\d*)?$/.test(stripped) || !/\d/.test(stripped)) {
    return raw
  }

  const hasDecimal = stripped.includes('.')
  const [intPart, decPart = ''] = stripped.split('.')
  if (intPart === '') {
    return stripped
  }

  if (intPart.length > 15) {
    return hasDecimal ? `${intPart}.${decPart}` : intPart
  }

  const { locale } = CURRENCY_OPTIONS[currency]
  const formattedInt = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(Number(intPart))

  return hasDecimal ? `${formattedInt}.${decPart}` : formattedInt
}

export function validateEmiInputs(
  values: EmiInputValues,
  currency: CurrencyCode = 'INR',
): ValidationResult {
  const errors: ValidationErrors = {}

  const amount = parseStrictNumber(values.amount, true)
  if (values.amount.trim() === '') {
    errors.amount = 'Loan amount is required.'
  } else if (amount === null) {
    errors.amount = 'Enter a valid numeric loan amount.'
  } else if (amount <= 0) {
    errors.amount = 'Loan amount must be greater than 0.'
  } else if (amount > MAX_LOAN_AMOUNT) {
    const { locale } = CURRENCY_OPTIONS[currency]
    errors.amount = `Loan amount cannot exceed ${MAX_LOAN_AMOUNT.toLocaleString(locale)}.`
  }

  const annualRate = parseStrictNumber(values.annualRate)
  if (values.annualRate.trim() === '') {
    errors.annualRate = 'Interest rate is required.'
  } else if (annualRate === null) {
    errors.annualRate = 'Enter a valid numeric interest rate.'
  } else if (annualRate < 0) {
    errors.annualRate = 'Interest rate cannot be negative.'
  } else if (annualRate > MAX_INTEREST_RATE) {
    errors.annualRate = `Interest rate cannot exceed ${MAX_INTEREST_RATE}%.`
  }

  const rawTenure = parseStrictNumber(values.tenure)
  let tenureMonths = 0

  if (values.tenure.trim() === '') {
    errors.tenure = 'Loan tenure is required.'
  } else if (rawTenure === null) {
    errors.tenure = 'Enter a valid numeric tenure.'
  } else if (rawTenure <= 0) {
    errors.tenure = 'Tenure must be greater than 0.'
  } else if (values.tenureUnit === 'months') {
    if (!Number.isInteger(rawTenure)) {
      errors.tenure = 'Tenure in months must be a whole number.'
    } else if (rawTenure < 1 || rawTenure > MAX_TENURE_MONTHS) {
      errors.tenure = `Tenure must be between 1 and ${MAX_TENURE_MONTHS} months.`
    } else {
      tenureMonths = rawTenure
    }
  } else {
    const computedMonths = Math.round(rawTenure * 12)
    // Allow fractional years only when they map cleanly to whole months (e.g., 1.5 years = 18 months)
    if (Math.abs(rawTenure * 12 - computedMonths) > 1e-6) {
      errors.tenure =
        'Tenure in years must map to a whole number of months (e.g. 1, 1.5, 2).'
    } else if (computedMonths < 1 || rawTenure > MAX_TENURE_YEARS) {
      errors.tenure = `Tenure must be between 1 month and ${MAX_TENURE_YEARS} years.`
    } else {
      tenureMonths = computedMonths
    }
  }

  const isValid =
    !errors.amount &&
    !errors.annualRate &&
    !errors.tenure &&
    amount !== null &&
    annualRate !== null &&
    tenureMonths >= 1

  if (!isValid || amount === null || annualRate === null) {
    return { isValid: false, errors }
  }

  return {
    isValid: true,
    errors,
    parsed: {
      principal: amount,
      annualRate,
      tenureMonths,
    },
  }
}

export function calculateEmi(
  principal: number,
  annualRate: number,
  tenureMonths: number,
): EmiResult {
  if (principal <= 0 || annualRate < 0 || tenureMonths < 1) {
    throw new Error('Invalid inputs passed to calculateEmi.')
  }

  if (annualRate === 0) {
    const monthlyEmi = principal / tenureMonths
    return {
      principal,
      monthlyEmi,
      totalInterest: 0,
      totalPayment: principal,
      tenureMonths,
    }
  }

  const monthlyRate = annualRate / (12 * 100)
  const factor = Math.pow(1 + monthlyRate, tenureMonths)
  const monthlyEmi = (principal * monthlyRate * factor) / (factor - 1)
  const totalPayment = monthlyEmi * tenureMonths
  const totalInterest = Math.max(0, totalPayment - principal)

  return {
    principal,
    monthlyEmi,
    totalInterest,
    totalPayment,
    tenureMonths,
  }
}

export function formatCurrency(
  value: number,
  currency: CurrencyCode,
  fractionDigits = 2,
): string {
  const { locale } = CURRENCY_OPTIONS[currency]
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}
