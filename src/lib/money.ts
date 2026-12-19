export type MoneyParse = { ok: true; cents: number | null } | { ok: false }

/**
 * Parses what a person types into a money field ("25", "$25.50", "1,200.5")
 * into integer cents. Empty input is valid and means "not set" (null).
 * Done with string handling, not floats, so cents are always exact.
 */
export function parseMoney(input: string): MoneyParse {
  const cleaned = input.replace(/[\s$,]/g, '')
  if (cleaned === '') return { ok: true, cents: null }
  const m = /^(\d{1,7})(?:\.(\d{0,2}))?$/.exec(cleaned)
  if (!m) return { ok: false }
  const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'))
  return cents > 0 ? { ok: true, cents } : { ok: false }
}

/** Cents as a plain editable amount, e.g. 2550 -> "25.50". */
export function centsToInput(cents: number | null): string {
  return cents === null ? '' : (cents / 100).toFixed(2)
}

/** Pay for a number of minutes at an hourly rate, rounded once to the nearest cent. */
export function earningsCents(minutes: number, hourlyRateCents: number): number {
  return Math.round((minutes * hourlyRateCents) / 60)
}

/**
 * Total pay for several sessions, rounding each session to the cent first.
 * This is how an invoice adds up its lines, so estimates match invoices exactly.
 */
export function billedCents(sessionMinutes: number[], hourlyRateCents: number): number {
  return sessionMinutes.reduce((sum, m) => sum + earningsCents(m, hourlyRateCents), 0)
}
