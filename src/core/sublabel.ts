import type { Sublabel } from '../types/entity'

/** The text of a sublabel, whichever form it was written in. */
export function sublabelText(sublabel: string | Sublabel): string {
  return typeof sublabel === 'string' ? sublabel : sublabel.text
}

/** A sublabel in its object form, so renderers need not branch on the type. */
export function toSublabel(sublabel: string | Sublabel): Sublabel {
  return typeof sublabel === 'string' ? { text: sublabel } : sublabel
}
