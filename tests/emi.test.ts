import assert from 'node:assert/strict'
import test from 'node:test'
import {
  amountToSliderPos,
  calculateEmi,
  formatAmountInput,
  sanitizeNumericInput,
  sliderPosToAmount,
  validateEmiInputs,
} from '../src/utils/emi.ts'

test('calculateEmi computes standard monthly EMI and total interest accurately', () => {
  // $100,000 at 12% annual (1% monthly) for 12 months
  const result = calculateEmi(100000, 12, 12)
  assert.ok(Math.abs(result.monthlyEmi - 8884.88) < 0.01)
  assert.ok(Math.abs(result.totalPayment - 106618.55) < 0.05)
  assert.ok(Math.abs(result.totalInterest - 6618.55) < 0.05)
  assert.equal(result.principal, 100000)
  assert.equal(result.tenureMonths, 12)
})

test('calculateEmi handles 0% interest rate without division by zero', () => {
  const result = calculateEmi(12000, 0, 12)
  assert.equal(result.monthlyEmi, 1000)
  assert.equal(result.totalInterest, 0)
  assert.equal(result.totalPayment, 12000)
})

test('validateEmiInputs accepts valid inputs in years and fractional half-years', () => {
  const res = validateEmiInputs({
    amount: '50000',
    annualRate: '8.5',
    tenure: '1.5',
    tenureUnit: 'years',
  })
  assert.equal(res.isValid, true)
  assert.deepEqual(res.parsed, {
    principal: 50000,
    annualRate: 8.5,
    tenureMonths: 18,
  })
})

test('validateEmiInputs rejects empty, negative, non-numeric, and out-of-range inputs', () => {
  const emptyRes = validateEmiInputs({
    amount: '',
    annualRate: '',
    tenure: '',
    tenureUnit: 'months',
  })
  assert.equal(emptyRes.isValid, false)
  assert.ok(emptyRes.errors.amount)
  assert.ok(emptyRes.errors.annualRate)
  assert.ok(emptyRes.errors.tenure)

  const invalidRes = validateEmiInputs({
    amount: '-500',
    annualRate: '120',
    tenure: '12.5',
    tenureUnit: 'months',
  })
  assert.equal(invalidRes.isValid, false)
  assert.equal(invalidRes.errors.amount, 'Loan amount must be greater than 0.')
  assert.equal(
    invalidRes.errors.annualRate,
    'Interest rate cannot exceed 50%.',
  )
  assert.equal(
    invalidRes.errors.tenure,
    'Tenure in months must be a whole number.',
  )
})

test('validateEmiInputs rejects fractional years that do not map to whole months', () => {
  const res = validateEmiInputs({
    amount: '10000',
    annualRate: '7.5',
    tenure: '1.1',
    tenureUnit: 'years',
  })
  assert.equal(res.isValid, false)
  assert.ok(res.errors.tenure)
})

test('validateEmiInputs accepts comma-formatted loan amounts and rejects lone commas', () => {
  const valid = validateEmiInputs({
    amount: '1,50,000.50',
    annualRate: '8.5',
    tenure: '3',
    tenureUnit: 'years',
  })
  assert.equal(valid.isValid, true)
  assert.equal(valid.parsed?.principal, 150000.5)

  const loneComma = validateEmiInputs({
    amount: ',',
    annualRate: '8.5',
    tenure: '3',
    tenureUnit: 'years',
  })
  assert.equal(loneComma.isValid, false)
  assert.equal(
    loneComma.errors.amount,
    'Enter a valid numeric loan amount.',
  )
})

test('validateEmiInputs and calculateEmi support max limits of 100 crore, 50% rate, and 50 years', () => {
  const res = validateEmiInputs(
    {
      amount: '1,00,00,00,000',
      annualRate: '50',
      tenure: '50',
      tenureUnit: 'years',
    },
    'INR',
  )
  assert.equal(res.isValid, true)
  assert.deepEqual(res.parsed, {
    principal: 1_000_000_000,
    annualRate: 50,
    tenureMonths: 600,
  })

  const emi = calculateEmi(
    res.parsed.principal,
    res.parsed.annualRate,
    res.parsed.tenureMonths,
  )
  assert.ok(Number.isFinite(emi.monthlyEmi) && emi.monthlyEmi > 0)
  assert.ok(Number.isFinite(emi.totalInterest) && emi.totalInterest > 0)
})

test('formatAmountInput formats numbers with locale commas while preserving decimals', () => {
  assert.equal(formatAmountInput('100000', 'INR'), '1,00,000')
  assert.equal(formatAmountInput('100000', 'USD'), '100,000')
  assert.equal(formatAmountInput('150000.', 'INR'), '1,50,000.')
  assert.equal(formatAmountInput('150000.75', 'INR'), '1,50,000.75')
  assert.equal(formatAmountInput('-500', 'INR'), '-500')
})

test('sanitizeNumericInput strips text, e/E, and special characters', () => {
  assert.equal(sanitizeNumericInput('12e5abc!@#', true), '125')
  assert.equal(sanitizeNumericInput('8.5.2-+$', true), '8.52')
  assert.equal(sanitizeNumericInput('12.5e2', false), '1252')
  assert.equal(sanitizeNumericInput('50,000', true), '50000')
})

test('amountToSliderPos and sliderPosToAmount map logarithmic range across 1,000 to 100 crore', () => {
  assert.equal(amountToSliderPos(1_000), 0)
  assert.equal(amountToSliderPos(1_000_000_000), 1000)
  assert.equal(sliderPosToAmount(0), 1_000)
  assert.equal(sliderPosToAmount(1000), 1_000_000_000)
  // 10 lakh (1,000,000) is the geometric midpoint of 1,000 and 1,000,000,000
  assert.equal(amountToSliderPos(1_000_000), 500)
  assert.equal(sliderPosToAmount(500), 1_000_000)
})
