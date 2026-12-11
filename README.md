# EMI Calculator

A responsive, accessible **Loan EMI Calculator** built with **React + TypeScript** and also exposed as a Shadow DOM **Web Component** (`<emi-calculator>`).

## Features

- **Inputs**: Loan Amount, Annual Interest Rate (`% p.a.`), and Loan Tenure (with `Years` / `Months` toggle and synchronized sliders).
- **Input Validation**: Real-time inline validation for empty, non-numeric, negative, zero, and out-of-range inputs (`aria-invalid` and `role="alert"`).
- **Outputs**: Monthly EMI, Total Interest Payable, Total Payment (`Principal + Total Interest`), and a Principal vs. Interest breakdown bar.
- **0% Interest Support**: Gracefully handles `0%` interest loans (`EMI = Principal / Months`) without division-by-zero errors.
- **Web Component Support**: Registers `<emi-calculator>` via `customElements.define` using Shadow DOM for encapsulated styles.

## EMI Formula

For principal $P$, monthly interest rate $r = \frac{R}{12 \times 100}$, and tenure in months $n$:

$$\text{EMI} = \frac{P \cdot r \cdot (1 + r)^n}{(1 + r)^n - 1}$$

- When $R = 0$: $\text{EMI} = \frac{P}{n}$ and $\text{Total Interest} = 0$.
- $\text{Total Payment} = \text{EMI} \times n$
- $\text{Total Interest} = \text{Total Payment} - P$

## Validation Rules

| Field | Rule |
| --- | --- |
| **Loan Amount** | Required, numeric, `> 0` and `<= 1,00,00,00,000` (100 crore) |
| **Interest Rate** | Required, numeric, `0` to `50` (`% p.a.`) |
| **Loan Tenure** | Required, numeric, `1` month to `50` years (`600` months); must resolve to a whole number of months |

## Usage

### As a React Component

```tsx
import { EmiCalculator } from './components/EmiCalculator'

export function App() {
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

After `registerEmiCalculatorWebComponent()` runs (automatically called in `src/main.tsx`):

```html
<emi-calculator
  amount="50000"
  rate="8.5"
  tenure="3"
  tenure-unit="years"
  currency="INR"
></emi-calculator>
```

## Getting Started

```bash
npm install
npm run dev
```

### Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Type-check (`tsc -b`) and build for production
- `npm run lint` — Run ESLint
- `npm test` — Run unit tests (`tests/emi.test.ts`)
