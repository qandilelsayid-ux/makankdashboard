import { useState, type FormEvent } from "react";
import { CheckCircle2, ChevronDown, Trophy } from "lucide-react";
import { cupRequest, formats, groupOptions } from "./cupForm";
import { useLocale } from "@/lib/i18n";

type Props = {
  venue: string;
  busy: boolean;
  hasCups: boolean;
  paidReady: boolean;
  refreshPayment: () => void;
  submit: (request: ReturnType<typeof cupRequest>) => Promise<unknown>;
};

const input = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 font-normal focus-visible:outline-orange-500";
const label = "grid min-w-0 content-start gap-2 text-sm font-semibold";
const section = "space-y-4 border-t p-4 md:p-5";

export function CreateCupForm({ venue, submit, busy, hasCups, paidReady, refreshPayment }: Props) {
  const locale = useLocale();
  const [open, setOpen] = useState(!hasCups);
  const [format, setFormat] = useState("MANUAL");
  const [limit, setLimit] = useState("8");
  const [paid, setPaid] = useState(false);
  const [problem, setProblem] = useState("");
  const [created, setCreated] = useState("");
  const options = groupOptions(limit);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (paid && !paidReady)) return;
    const form = event.currentTarget;
    setCreated("");
    setProblem("");
    let request: ReturnType<typeof cupRequest>;
    try {
      request = cupRequest(new FormData(form), format);
      if (paid && request.feeCents === 0) throw new Error("اكتب قيمة الاشتراك أو اختر بطولة مجانية");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "راجع بيانات البطولة");
      return;
    }
    try {
      await submit(request);
      form.reset();
      setFormat("MANUAL");
      setPaid(false);
      setLimit("8");
      setCreated(request.title);
      setOpen(false);
    } catch (e: any) {
      setProblem(String(e.response?.data?.message || e.response?.data?.result?.message || e.message ||
        "تعذّر تأكيد الحفظ. راجع قائمة البطولات قبل المحاولة مرة أخرى."));
    }
  }

  return (
    <div className="space-y-3">
      {created && <p role="status" className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-4 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="shrink-0" size={19} />
        تم فتح التسجيل في «{created}». تظهر البطولة في أول صفحة الحجوزات لعملاء هذه المدينة.
      </p>}
      <div className="min-w-0 overflow-hidden rounded-xl border">
        <button type="button" aria-expanded={open}
          onClick={() => { setOpen(!open); setCreated(""); }}
          className="flex w-full items-center gap-3 bg-slate-900 p-4 text-start text-white">
          <Trophy className="shrink-0 text-amber-400" size={24} />
          <span className="min-w-0 flex-1">
            <span className="block font-bold">إنشاء بطولة جديدة</span>
            <span className="mt-1 block break-words text-sm text-slate-300">{venue}</span>
          </span>
          <ChevronDown className={open ? "rotate-180" : ""} size={20} />
        </button>
        <form noValidate hidden={!open} onSubmit={save} onChange={() => setProblem("")}>
          <section className={section}>
            <h3 className="font-bold">١. بيانات البطولة</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>اسم البطولة
                <input className={input} required maxLength={90} placeholder="مثال، دورة رمضان" name="title" />
              </label>
              <label className={label}>الجوائز (اختياري)
                <input className={input} maxLength={90} placeholder="بدون جوائز" name="prize" />
              </label>
            </div>
          </section>
          <section className={section}>
            <h3 className="font-bold">٢. نظام المباريات وعدد الفرق</h3>
            <div className="grid gap-2 lg:grid-cols-3" role="group" aria-label="نظام البطولة">
              {formats.map(f => (
                <button key={f.value} type="button" aria-pressed={format === f.value}
                  onClick={() => { setProblem(""); setFormat(f.value); }}
                  className={"rounded-xl border p-3 text-start text-sm " +
                    (format === f.value ? "border-orange-500 bg-orange-500/5" : "hover:bg-muted")}>
                  <span className="flex items-center justify-between gap-2 font-bold">
                    {f.title}
                    {format === f.value && <CheckCircle2 className="shrink-0 text-orange-500" size={17} />}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-muted-foreground">{f.hint}</span>
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>عدد الفرق (٢ إلى ١٢٨)
                <input inputMode="numeric" name="limit" className={input}
                  value={limit} onChange={e => setLimit(e.target.value)} required />
              </label>
              {format === "GROUPS" && <label className={label}>تقسيم المجموعات
                <select name="groups" className={input} disabled={!options.length}>
                  {!options.length && <option>التقسيم غير متاح لهذا العدد</option>}
                  {options.map(o => <option key={o.groups} value={o.groups}>
                    {o.groups === 2 ? "مجموعتان" : o.groups + (o.groups <= 10 ? " مجموعات" : " مجموعة")} · {o.perGroup} فرق لكل مجموعة
                  </option>)}
                </select>
                {!options.length && <span className="font-normal text-destructive">اختر عددًا يقبل التقسيم بالتساوي مثل ٨ أو ١٦، من ٣ إلى ٨ فرق بالمجموعة.</span>}
              </label>}
            </div>
            {format === "GROUPS" && <p className="text-sm text-muted-foreground">
              ترتيب المجموعة بالنقاط ثم فارق الأهداف ثم الأهداف المسجلة ثم أسبقية التسجيل.
            </p>}
          </section>
          <section className={section}>
            <h3 className="font-bold">٣. الاشتراك وفتح التسجيل</h3>
            <div className="flex flex-wrap gap-3">
              {["مجانية", "مدفوعة عبر إنستا باي"].map((title, i) =>
                <label key={title} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-sm">
                  <input name="payment" type="radio" className="accent-orange-600" checked={paid === Boolean(i)}
                    onChange={() => { setPaid(Boolean(i)); setProblem(""); }} />{title}
                </label>)}
            </div>
            {paid ? <label className={label + " max-w-md"}>اشتراك الفريق بالجنيه
              <input key="paid" inputMode="decimal" name="fee" required className={input} placeholder="مثال، ١٥٠" />
            </label> : <input key="free" type="hidden" name="fee" value="0" />}
            {paid && !paidReady && (
              <div role="alert" className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <p>قبل فتح التسجيل المدفوع، فعّل حساب إنستا باي لمدينة الملعب وأضف رقم التحويل. تقدر تنشئ بطولة مجانية بدون حساب.</p>
                <div className="flex flex-wrap gap-4 font-bold text-primary">
                  <a target="_blank" rel="noopener noreferrer" href={`/${locale}/booking-payment-settings`}>إعدادات دفع الحجز</a>
                  <button type="button" onClick={() => refreshPayment()}>إعادة التحقق بعد التفعيل</button>
                </div>
              </div>
            )}
            <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-muted/60 p-3 text-sm">
              <input className="size-4 shrink-0 accent-orange-600" name="contract" type="checkbox" required />
              أؤكد التعاقد مع الملعب المحدد لهذه البطولة
            </label>
            {problem && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm font-semibold text-destructive">{problem}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">بعد الحفظ تظهر البطولة في أول صفحة الحجوزات في هذه المدينة.</p>
              <button type="submit" disabled={busy || (paid && !paidReady)} className="rounded-lg bg-orange-600 px-5 py-3 font-bold text-white hover:bg-orange-700 disabled:opacity-50">
                {busy ? "جارٍ الحفظ…" : "إنشاء البطولة وفتح التسجيل"}
              </button>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
}
