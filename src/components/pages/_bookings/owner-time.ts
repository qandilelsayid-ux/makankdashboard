export function cairoToIso(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm, 0);
  const offsetOf = (ms: number) => {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", timeZoneName: "shortOffset" })
      .formatToParts(new Date(ms))
      .find(p => p.type === "timeZoneName")?.value; // e.g. "GMT+3"
    const h = Number(/GMT([+-]\d+)/.exec(part ?? "")?.[1] ?? 2);
    return h * 3600_000;
  };
  let instant = wall - offsetOf(wall - 3 * 3600_000);
  instant = wall - offsetOf(instant);
  return new Date(instant).toISOString();
}
