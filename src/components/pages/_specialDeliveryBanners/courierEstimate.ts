export type DeliveryEstimate = { minMinutes: number; maxMinutes: number };

function parseMinutes(input: string) {
  const digits = input.trim().replace(/[٠-٩۰-۹]/g, (ch) => String(ch.charCodeAt(0) % 16));
  return /^[0-9]+$/.test(digits) ? Number(digits) : NaN;
}

export function courierEstimate(from: string, to: string): DeliveryEstimate | null {
  const minMinutes = parseMinutes(from);
  const maxMinutes = to.trim() ? parseMinutes(to) : minMinutes;
  return minMinutes >= 1 && maxMinutes >= minMinutes && maxMinutes <= 1440
    ? { minMinutes, maxMinutes }
    : null;
}
