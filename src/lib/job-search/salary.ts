import type { FoundPosting, SearchQuery } from "./search";

/** Explicit provider amounts only: never guess a currency or period from free text. */
export function salaryData(minimum: number | null | undefined, currency: string | null | undefined, period: string | null | undefined, estimated: boolean | null = null, maximum?: number | null): NonNullable<FoundPosting["salaryData"]> {
  // Full-time equivalents, not a promise of actual hours worked.
  const multiplier: Record<string, number> = { YEAR: 1, ANNUAL: 1, ANNUALLY: 1, YEARLY: 1, MONTH: 12, MONTHLY: 12, WEEK: 52, WEEKLY: 52, DAY: 260, DAILY: 260, HOUR: 2080, HOURLY: 2080 };
  const factor = multiplier[period?.trim().toUpperCase() ?? ""];
  const annualize = (amount: number | null | undefined) => {
    const annual = amount && amount > 0 && factor ? amount * factor : null;
    return annual && Number.isFinite(annual) ? annual : null;
  };
  return { minimumAnnual: annualize(minimum), maximumAnnual: annualize(maximum), currency: currency?.trim().toUpperCase() ?? "", estimated };
}

export function matchesSalary(posting: FoundPosting, query: SearchQuery): boolean {
  const data = posting.salaryData;
  if (query.excludeEstimatedSalary && (data?.estimated === true || /\bestimated\b/i.test(posting.salary))) return false;
  const ceiling = data?.maximumAnnual ?? data?.minimumAnnual;
  if (ceiling == null) {
    const disclosed = Boolean(posting.salary.trim());
    return disclosed ? !query.minimumSalary : !query.requireSalary;
  }
  if (!query.minimumSalary) return true;
  return data?.currency === (query.salaryCurrency ?? "USD") && ceiling >= query.minimumSalary;
}
