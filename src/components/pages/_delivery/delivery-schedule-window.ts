import { z } from "zod";

/**
 * Weekly shift windows for one delivery driver.
 *
 * A shift whose end is earlier than its start is one shift that runs past
 * midnight (16:00 -> 04:00), not two shifts. The client only refuses an empty
 * window: whether an overnight window may be saved is the server's call, so the
 * form sends it as typed and shows whatever the API answers. That keeps the API
 * the final arbiter, including on a server that has not learned overnight
 * windows yet.
 */
export const timeSchema = z
  .object({
    openingTime: z.string().min(1, "وقت البداية مطلوب"),
    closingTime: z.string().min(1, "وقت النهاية مطلوب")
  })
  .refine(data => data.closingTime !== data.openingTime, {
    path: ["closingTime"],
    message: "وقت النهاية لازم يختلف عن وقت البداية"
  });

export type TimeFormValues = z.infer<typeof timeSchema>;

/** True when the closing time falls on the next day, so the shift runs past midnight. */
export const runsPastMidnight = (opening: string, closing: string) =>
  Boolean(opening && closing && closing < opening);

const LEGACY_OVERNIGHT_REFUSAL = /closing time must be after opening time/i;

/**
 * The server decides. A server that has not learned overnight windows yet
 * refuses one with its own English message; the form does not retry, coerce or
 * guess, it only says in Arabic what happened and that nothing was saved.
 * Returns null when the refusal is about something else, so the caller can show
 * the server's own message untouched.
 */
export function overnightRefusal(
  apiMessage: string | null | undefined,
  opening: string,
  closing: string
): string | null {
  if (!runsPastMidnight(opening, closing)) return null;
  if (!apiMessage || !LEGACY_OVERNIGHT_REFUSAL.test(apiMessage)) return null;
  return "السيرفر رفض الوردية اللي بتكمل بعد نص الليل، والوردية ما اتحفظتش. لازم السيرفر يتحدّث الأول عشان الورديات دي تتحفظ.";
}
