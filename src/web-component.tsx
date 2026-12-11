import { createRoot, type Root } from 'react-dom/client'
import {
  EmiCalculator,
  type EmiCalculatorProps,
} from './components/EmiCalculator'
import widgetStyles from './components/EmiCalculator.css?inline'
import type { CurrencyCode, TenureUnit } from './utils/emi'

const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'INR', 'EUR', 'GBP'])

function parsePositiveNumber(value: string | null): number | undefined {
  if (!value) return undefined
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : undefined
}

function parseNonNegativeNumber(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? num : undefined
}

export class EmiCalculatorElement extends HTMLElement {
  static observedAttributes = [
    'amount',
    'rate',
    'tenure',
    'tenure-unit',
    'currency',
    'title',
  ]

  private root: Root | null = null
  private mountPoint: HTMLDivElement | null = null

  connectedCallback() {
    if (!this.shadowRoot) {
      const shadow = this.attachShadow({ mode: 'open' })

      const styleEl = document.createElement('style')
      styleEl.textContent = widgetStyles
      shadow.appendChild(styleEl)

      this.mountPoint = document.createElement('div')
      shadow.appendChild(this.mountPoint)
    }

    if (!this.root && this.mountPoint) {
      this.root = createRoot(this.mountPoint)
    }

    this.renderComponent()
  }

  attributeChangedCallback() {
    this.renderComponent()
  }

  disconnectedCallback() {
    this.root?.unmount()
    this.root = null
  }

  private getPropsFromAttributes(): EmiCalculatorProps {
    const rawUnit = this.getAttribute('tenure-unit')
    const defaultTenureUnit: TenureUnit | undefined =
      rawUnit === 'years' || rawUnit === 'months' ? rawUnit : undefined

    const rawCurrency = this.getAttribute('currency')?.toUpperCase() as
      | CurrencyCode
      | undefined
    const defaultCurrency =
      rawCurrency && VALID_CURRENCIES.has(rawCurrency)
        ? rawCurrency
        : undefined

    const title = this.getAttribute('title') ?? undefined

    return {
      defaultAmount: parsePositiveNumber(this.getAttribute('amount')),
      defaultRate: parseNonNegativeNumber(this.getAttribute('rate')),
      defaultTenure: parsePositiveNumber(this.getAttribute('tenure')),
      defaultTenureUnit,
      defaultCurrency,
      title,
    }
  }

  private renderComponent() {
    if (!this.root) return
    const props = this.getPropsFromAttributes()
    const key = JSON.stringify(props)
    this.root.render(<EmiCalculator key={key} {...props} />)
  }
}

export function registerEmiCalculatorWebComponent(
  tagName = 'emi-calculator',
): void {
  if (typeof window !== 'undefined' && !customElements.get(tagName)) {
    customElements.define(tagName, EmiCalculatorElement)
  }
}
