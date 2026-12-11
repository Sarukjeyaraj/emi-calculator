# Loan EMI Calculator

A small, responsive loan EMI calculator built with React and TypeScript. You can use it either as a standard React component (`<EmiCalculator />`) or drop it into any page as a native `<emi-calculator>` web component.

## What it does

- **Loan Amount, Interest Rate, and Tenure inputs:** Type values directly or drag the sliders underneath. The loan amount box formats numbers with commas as you type (Indian numbering like `1,00,000` for INR, or standard grouping for USD/EUR/GBP), and the inputs only allow numbers—no letters, `e`, or special characters.
- **Years or Months:** Switch the tenure between years and months at any time and the value converts automatically.
- **Live validation:** Catches missing, zero, or out-of-range numbers right away and shows clear error messages under the input instead of breaking the calculation.
- **Clear breakdown:** Shows your **Monthly EMI**, **Total Interest**, **Principal**, and **Total Payment**, along with a simple visual bar comparing principal vs. interest.
- **0% interest support:** Works cleanly even if the interest rate is set to `0%` (`EMI = Principal / Months`).
- **Responsive layout:** Adapts smoothly from desktop screens down to mobile phones.

## Limits & Validation

- **Loan Amount:** Between `1` and `1,00,00,00,000` (100 crore), defaulting to INR (`₹`)
- **Interest Rate:** `0%` to `50%` per year
- **Loan Tenure:** `1` month up to `50` years (`600` months), resolving to whole months

## How EMI is calculated

Using the standard reducing-balance formula:

```text
EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
```

Where `P` is the loan amount, `r` is the monthly interest rate (`annualRate / 12 / 100`), and `n` is the number of monthly installments. When the rate is `0%`, it simply divides `P / n`.

## Using it in your code

### In React

```tsx
import { EmiCalculator } from './components/EmiCalculator'

function App() {
  return (
    <EmiCalculator
      defaultAmount={50000}
      defaultRate={8.5}
      defaultTenure={3}
      defaultTenureUnit="years"
      defaultCurrency="INR"
    />
  )
}
```

### As a Web Component

`src/main.tsx` registers `<emi-calculator>` automatically via `registerEmiCalculatorWebComponent()`, so you can also embed it in HTML with attributes:

```html
<emi-calculator
  amount="50000"
  rate="8.5"
  tenure="3"
  tenure-unit="years"
  currency="INR"
></emi-calculator>
```

## Running locally

```bash
npm install
npm run dev
```

Other helpful commands:

- `npm run build` — Run TypeScript checks and build for production
- `npm run lint` — Check code with ESLint
- `npm test` — Run the unit tests in `tests/emi.test.ts`
