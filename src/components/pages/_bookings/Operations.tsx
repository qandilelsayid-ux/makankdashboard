import { cupRequest } from "./cupForm";
import { ImageCell } from "@/components/common/table/columns/img-cell";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import { useIsMainAdmin } from "@/hooks/useIsMainAdmin";
import { toast } from "sonner";
const day = (d = new Date()) =>
  d.toLocaleDateString("sv-SE", { timeZone: "Africa/Cairo" });
const time = (v: string) =>
  new Date(v).toLocaleString("ar-EG", {
    timeZone: "Africa/Cairo",
    dateStyle: "short",
    timeStyle: "short",
  });
const field = "rounded-lg border bg-background p-2 min-w-0 max-w-full";
const btn =
  "rounded-lg bg-orange-600 text-white px-3 py-2 font-bold disabled:opacity-50";
const box = "rounded-xl border p-4 space-y-3";
const row = "flex flex-wrap gap-2 items-center";
const name = (v: any) => v?.ar || v?.en || (typeof v === "string" ? v : "—");
const cash = (v: number) => (v / 100).toFixed(2) + " ج";
const get = async (path: string) =>
  (await apiClient.get(path, { headers: { isLocalized: "false" } })).data.data;
function useBoard(path: string) {
  const query = useQuery({
    queryKey: ["reservationOps", path],
    queryFn: () => get(path),
    retry: false,
    refetchInterval: 30000,
  });
  const save = useMutation({
    mutationFn: (data: any) => apiClient.post(path.split("?")[0], data),
    onSuccess: async () => {
      toast.success("تم الحفظ");
      await query.refetch();
    },
    onError: (e: any) =>
      toast.error(String(e.response?.data?.message || "تعذر الحفظ")),
  });
  return {
    data: query.data,
    run: save.mutate,
    busy: save.isPending,
    error: query.isError,
  };
}
export default function Operations({ city }: { city: number | null }) {
  const root = useIsMainAdmin();
  const [tab, set] = useState("");
  if (!root) return null;
  const base = "/api/booking-operations/" + city;
  return (
    <div dir="rtl" className="space-y-3">
      <div className={row}>
        {[
          "المنافسات والبطولات",
          "التقارير والتسويات",
          "سجل التعديلات",
          "شكاوى الحجوزات",
        ].map((t) => (
          <button
            key={t}
            className={tab === t ? btn : field}
            onClick={() => set(tab === t ? "" : t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab &&
        (!city ? (
          <p>اختر المدينة أولًا</p>
        ) : tab === "سجل التعديلات" || tab === "شكاوى الحجوزات" ? (
          <Records
            key={base + tab}
            base={base}
            issues={tab === "شكاوى الحجوزات"}
          />
        ) : tab.startsWith("التقارير") ? (
          <Finance key={base} base={base} />
        ) : (
          <Sports key={base} base={base} />
        ))}
    </div>
  );
}
function Records({ base, issues }: { base: string; issues: boolean }) {
  const [before, set] = useState(0);
  const path =
    base + (issues ? "/issues" : "/history?before=" + (before || ""));
  const q = useQuery({
    queryKey: ["bookingRecords", path],
    queryFn: () => get(path),
  });
  const send = useMutation({
    mutationFn: ({ id, reply }: { id: number; reply: string }) =>
      apiClient.post(path + "/" + id, { reply }),
    onSuccess: () => {
      toast.success("تم إرسال الرد");
      q.refetch();
    },
    onError: () => toast.error("تعذر تسجيل الرد"),
  });
  if (!q.data) return <p>{q.isError ? "تعذر التحميل" : "جار التحميل"}</p>;
  const labels: Record<string, string> = {
    booking_slots: "موعد",
    booking_places: "مكان",
    booking_items: "وحدة",
    booking_offer_sets: "عروض",
    bookings: "حجز",
    table_reservations: "حجز طاولة",
  };
  return (
    <div className="space-y-2">
      {!q.data.length && <p>لا توجد سجلات</p>}
      {q.data.map((r: any) =>
        issues ? (
          <div className={box} key={r.id}>
            <b>
              {r.kind === "table" ? "طاولة" : "حجز"} #{r.reference} ·{" "}
              {time(r.createdAt)}
            </b>
            <p>{r.message}</p>
            {r.reply ? (
              <p>الرد — {r.reply}</p>
            ) : (
              <form
                className={row}
                onSubmit={(e) => {
                  e.preventDefault();
                  send.mutate({
                    id: r.id,
                    reply: String(new FormData(e.currentTarget).get("reply")),
                  });
                }}
              >
                <input
                  required
                  maxLength={1000}
                  className={field}
                  name="reply"
                  placeholder="رد الإدارة"
                />
                <button disabled={send.isPending} className={btn}>
                  إرسال الرد
                </button>
              </form>
            )}
          </div>
        ) : (
          <details key={r.id} className={box}>
            <summary className="cursor-pointer">
              {labels[r.resource]} #{r.recordId} ·{" "}
              {r.operation === "INSERT"
                ? "إضافة"
                : r.operation === "UPDATE"
                  ? "تعديل"
                  : "حذف"}{" "}
              · {time(r.createdAt)}
            </summary>
            {Object.keys(r.current || r.previous || {})
              .filter(
                (k) =>
                  JSON.stringify(r.previous?.[k]) !==
                  JSON.stringify(r.current?.[k]),
              )
              .map((k) => (
                <div className="break-all" key={k}>
                  <b>{k}</b>
                  <div>قبل — {JSON.stringify(r.previous?.[k]) ?? "—"}</div>
                  <div>بعد — {JSON.stringify(r.current?.[k]) ?? "—"}</div>
                </div>
              ))}
          </details>
        ),
      )}
      {!!before && (
        <button className={field} onClick={() => set(0)}>
          الأحدث
        </button>
      )}
      {!issues && q.data.length === 50 && (
        <button className={field} onClick={() => set(q.data[49].id)}>
          الأقدم
        </button>
      )}
    </div>
  );
}
function Sports({ base }: { base: string }) {
  const [id, set] = useState("");
  const pitches = useQuery({
    queryKey: ["pitches", base],
    queryFn: () => get(base + "/pitches"),
  });
  return (
    <div className={box}>
      <select
        aria-label="الملعب المتعاقد معه"
        className={field}
        value={id}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">اختر الملعب المتعاقد معه</option>
        {pitches.data?.map((p: any) => (
          <option key={p.id} value={p.id}>
            {name(p.Place.name)} · {name(p.name)}
          </option>
        ))}
      </select>
      {pitches.isError
        ? "تعذر تحميل الملاعب"
        : pitches.data?.length === 0
          ? "لا توجد ملاعب مفعّلة بالحجز بالساعة"
          : null}
      {id && <Cups path={base + "/pitch/" + id} key={id} />}
    </div>
  );
}
function EntryReview({
  cup,
  send,
}: {
  cup: any;
  send: (op: string, d: any) => void;
}) {
  const states: Record<string, string> = {
    WAITING: "انتظار الإيصال",
    EXPIRED: "انتهت المهلة",
    CANCELLED: "ملغي",
    REVIEW: "مراجعة الدفع",
    REJECTED: "إيصال مرفوض",
    PAID: "مدفوع ومعتمد",
    REFUND_DUE: "مطلوب رد الاشتراك",
    REFUNDED: "تم الرد",
    LATE: "إيصال متأخر — راجع التحويل للرد فقط",
  };
  const sum = (state: string) =>
    cash(
      cup.teams.filter((t: any) => t.paymentState === state).length *
        cup.feeCents,
    );
  return (
    <div className={box}>
      <p>
        إنستا باي · معتمد {sum("PAID")} · مطلوب رده {sum("REFUND_DUE")} · مردود{" "}
        {sum("REFUNDED")}
      </p>
      {cup.teams.map((t: any) => {
        const s = t.paymentState;
        const ref = (op: string, msg: string) => {
          const reference = prompt(msg)?.trim();
          if (reference) send(op, { teamId: t.id, reference });
        };
        return (
          <div key={t.id} className="space-y-2 border-t py-2">
            <div className={row}>
              <b>{t.name}</b>
              <span>{states[s] || s}</span>
              {t.receiptImage && <ImageCell cell={t.receiptImage} />}
              {t.submittedAt && time(t.submittedAt)}
              {t.paymentSnapshot && (
                <span dir="ltr">
                  {t.paymentSnapshot.walletNumber} ·{" "}
                  {cash(t.paymentSnapshot.feeCents)}
                </span>
              )}
              {t.transferRef && <span>مرجع التحويل {t.transferRef}</span>}
              {t.refundRef && <span>مرجع الرد {t.refundRef}</span>}
              {t.reviewNote && <span>{t.reviewNote}</span>}
            </div>
            <div className={row}>
              {s === "REVIEW" && (
                <button
                  className={btn}
                  onClick={() =>
                    ref(
                      "approve",
                      "بعد التأكد من وصول المبلغ كاملًا، أدخل رقم عملية إنستا باي لاعتماد الفريق",
                    )
                  }
                >
                  اعتماد الدفع والفريق
                </button>
              )}
              {["REVIEW", "LATE"].includes(s) && (
                <>
                  <button
                    className={field}
                    onClick={() =>
                      ref("reject", "سبب رفض الإيصال عند عدم وصول التحويل")
                    }
                  >
                    رفض الإيصال
                  </button>
                  <button
                    className={field}
                    onClick={() =>
                      ref(
                        "returnPayment",
                        "تأكد من وصول المبلغ وأدخل رقم العملية لإدراجها ضمن المبالغ المطلوب ردها",
                      )
                    }
                  >
                    تحويل وارد للرد
                  </button>
                </>
              )}
              {s === "PAID" && !cup.closed && (
                <button
                  className={field}
                  onClick={() =>
                    confirm("إلغاء المشاركة وتسجيل كامل المبلغ للرد؟") &&
                    send("remove", { teamId: t.id })
                  }
                >
                  إلغاء وطلب رد المبلغ
                </button>
              )}
              {s === "REFUND_DUE" && (
                <button
                  className={btn}
                  onClick={() =>
                    ref("refund", "أدخل مرجع تحويل رد المبلغ المنفذ فعليًا")
                  }
                >
                  تسجيل رد المبلغ
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
function Cups({ path }: { path: string }) {
  const [problem, setProblem] = useState("");
  const [created, setCreated] = useState("");
  const [format, setFormat] = useState("MANUAL");
  const { data, run, busy, error } = useBoard(path);
  if (!data) return <p>{error ? "تعذر تحميل البطولات" : "جار التحميل"}</p>;
  return (
    <fieldset className="space-y-3" disabled={busy}>
      <form
        noValidate
        className="grid gap-3 rounded-xl border bg-muted/20 p-4 sm:grid-cols-2 [&_label]:grid [&_label]:gap-1.5"
        onChange={() => { setProblem(""); setCreated(""); }}
        onSubmit={(event) => {
          event.preventDefault();
          if (busy) return;
          const form = event.currentTarget;
          setCreated("");
          try {
            const request = cupRequest(new FormData(form), format);
            setProblem("");
            run(request, {
              onSuccess: () => {
                form.reset();
                setFormat("MANUAL");
                setCreated(request.title);
              },
              onError: (e: any) => setProblem(String(e.response?.data?.message || "تعذّر إنشاء البطولة، راجع الاتصال وحاول مرة أخرى")),
            });
          } catch (e) {
            setProblem(e instanceof Error ? e.message : "راجع بيانات البطولة");
          }
        }}
      >
        <label>اسم البطولة *
          <input className={field} required maxLength={90} placeholder="مثال، دورة رمضان" name="title" />
        </label>
        <label>الجوائز (اختياري)
          <input className={field} maxLength={90} placeholder="بدون جوائز" name="prize" />
        </label>
        <label>نظام البطولة
        <select
          aria-label="نظام البطولة"
          className={field}
          value={format}
          onChange={(e) => setFormat(e.target.value)}
        >
          <option value="MANUAL">جدول يدوي</option>
          <option value="GROUPS">مجموعات ثم خروج المغلوب</option>
          <option value="KNOCKOUT">خروج المغلوب مباشرة</option>
        </select>
        </label>
        {format === "GROUPS" && (
          <label>
            عدد المجموعات{" "}
            <select className={field} name="groups" defaultValue="2">
              {[2, 4, 8, 16, 32].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>{" "}
            من ٣ إلى ٨ فرق بالتساوي، يتأهل أول فريقين. الترتيب بالنقاط ثم فارق
            الأهداف ثم الأهداف المسجلة ثم أسبقية التسجيل.
          </label>
        )}
        <label>
          عدد الفرق *
          <input
            inputMode="numeric"
            name="limit"
            className={field}
            defaultValue="8"
            required
          />
        </label>
        <label>
          اشتراك الفريق بالجنيه{" "}
          <input
            inputMode="decimal"
            name="fee"
            defaultValue="0"
            required
            className={field}
          />
        </label>
        <p className="self-center text-xs text-muted-foreground">
          اترك الاشتراك صفرًا للبطولات المجانية. للبطولة المدفوعة فعّل إنستا باي في إعدادات حجز المدينة.
        </p>
        <label className="sm:col-span-2 grid-cols-[auto_1fr] items-center">
          <input name="contract" type="checkbox" required /> أؤكد التعاقد مع الملعب *
        </label>
        {problem && <p role="alert" className="sm:col-span-2 text-sm font-semibold text-destructive">{problem}</p>}
        {created && <p role="status" className="sm:col-span-2 text-sm font-semibold text-emerald-600">
          تم إنشاء «{created}». هتلاقيها في التطبيق داخل الملعب في تبويب بطولات مكانك.
        </p>}
        <button type="submit" disabled={busy} className={btn + " sm:col-span-2"}>{busy ? "جاري الحفظ…" : "إنشاء بطولة وفتح التسجيل"}</button>
      </form>
      <p>طلبات المنافسة على الحجوزات المؤكدة ({data.challenges.length})</p>
      {data.challenges.map((c: any) => (
        <p key={c.id}>
          {time(c.startAt)} · {c.host} — {c.rival || "بانتظار منافس"}
        </p>
      ))}
      {data.cups.map((c: any) => {
        const send = (op: string, d = {}) => run({ cupId: c.id, op, ...d });
        const team = (id: number) =>
          c.teams.find((t: any) => t.id === id)?.name;
        return (
          <section className={box} key={c.id}>
            <b>
              {c.title} · {c.closed ? "منتهية" : c.full ? "اكتمل العدد" : "تم الإنشاء"} · {c.prize} · {cash(c.feeCents)} · {c.standings.length}{" "}
              من {c.teamLimit} فرق
            </b>
            <p>
              {c.format === "GROUPS"
                ? "مجموعات ثم خروج المغلوب"
                : c.format === "KNOCKOUT"
                  ? "خروج المغلوب"
                  : "جدول يدوي"}
            </p>
            {c.champion && (
              <strong className="text-emerald-600">
                بطل البطولة — {team(c.champion)}
              </strong>
            )}
            {c.teams.some((t: any) => t.players?.length > 0) && (
              <details>
                <summary>قوائم اللاعبين</summary>
                {c.teams.map((t: any) => (
                  <p key={t.id}>
                    {t.name} — {t.players?.join("، ")}
                  </p>
                ))}
              </details>
            )}
            {c.groups?.map((g: any) => (
              <div className={box} key={g.number}>
                <b>المجموعة {g.number}</b>
                {g.rows.map((t: any, i: number) => (
                  <p key={t.id}>
                    {i + 1}. {t.name} · لعب {t.played} · فارق {t.difference} ·{" "}
                    {t.points} نقطة
                  </p>
                ))}
              </div>
            ))}
            {!c.closed &&
              c.format !== "MANUAL" &&
              !c.champion &&
              (c.standings.length !== c.teamLimit ? (
                <p>اعتمد كل الفرق قبل توليد الجدول</p>
              ) : c.nextGames ? (
                <form
                  className={row}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const slotId = Number(
                      new FormData(e.currentTarget).get("first"),
                    );
                    if (
                      confirm(
                        "حجز " +
                          c.nextGames +
                          " موعدًا متاحًا بالتتابع من الموعد المختار؟",
                      )
                    )
                      send("generate", { slotId });
                  }}
                >
                  <select name="first" className={field} required>
                    <option value="">بداية الدور</option>
                    {data.slots.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {time(s.startAt)}
                      </option>
                    ))}
                  </select>
                  <button className={btn}>
                    توليد جدول الدور وحجز {c.nextGames} مباراة
                  </button>
                </form>
              ) : (
                <p>سجل نتائج الدور الحالي أولًا</p>
              ))}
            {c.feeCents > 0 && <EntryReview cup={c} send={send} />}
            {c.closed ? (
              <p>انتهت البطولة</p>
            ) : (
              <>
                {c.feeCents === 0 &&
                  c.teams.map((t: any) => (
                    <div key={t.id} className={row}>
                      {t.name}{" "}
                      {t.approved ? (
                        "✓"
                      ) : (
                        <button
                          className={btn}
                          onClick={() => send("approve", { teamId: t.id })}
                        >
                          اعتماد
                        </button>
                      )}
                      <button
                        className={field}
                        onClick={() =>
                          confirm("إزالة الفريق؟") &&
                          send("remove", { teamId: t.id })
                        }
                      >
                        إزالة
                      </button>
                    </div>
                  ))}
                {c.format === "MANUAL" && c.standings.length >= 2 && (
                  <form
                    className={row}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      send("schedule", {
                        slotId: Number(f.get("slot")),
                        home: Number(f.get("home")),
                        away: Number(f.get("away")),
                      });
                    }}
                  >
                    {["home", "away"].map((n, i) => (
                      <select key={n} required name={n} className={field}>
                        <option value="">
                          {i ? "المنافس" : "الفريق الأول"}
                        </option>
                        {c.standings.map((t: any) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    ))}
                    <select required className={field} name="slot">
                      <option value="">موعد شاغر بسعة واحدة</option>
                      {data.slots.map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {time(s.startAt)} — {time(s.endAt)}
                        </option>
                      ))}
                    </select>
                    <button className={btn}>حجز المباراة</button>
                  </form>
                )}
                <button
                  className={field}
                  onClick={() =>
                    confirm("إنهاء البطولة وقفل النتائج؟") && send("close")
                  }
                >
                  إنهاء البطولة
                </button>
              </>
            )}
            {c.matches.map((m: any) => (
              <form
                key={m.slotId}
                className={row}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (
                    m.round > 0 &&
                    f.get("a") === f.get("b") &&
                    !Number(f.get("penalty"))
                  ) {
                    toast.error("اختر الفريق الفائز بركلات الترجيح");
                    return;
                  }
                  send("score", {
                    slotId: m.slotId,
                    goalsHome: Number(f.get("a")),
                    goalsAway: Number(f.get("b")),
                    shootoutWinner: Number(f.get("penalty")),
                  });
                }}
              >
                {m.groupNo
                  ? "المجموعة " + m.groupNo
                  : m.round
                    ? "دور خروج المغلوب " + m.round
                    : ""}{" "}
                {m.shootoutWinner
                  ? " · فاز بالترجيح " + team(m.shootoutWinner)
                  : ""}
                {time(m.Slot.startAt)} · {team(m.home)} ضد {team(m.away)}
                {c.closed || c.matches.some((x: any) => x.round > m.round) ? (
                  <span>
                    {m.goalsHome} — {m.goalsAway}
                  </span>
                ) : (
                  <>
                    {new Date(m.Slot.startAt) <= new Date() && (
                      <>
                        <input
                          name="a"
                          aria-label={team(m.home)}
                          type="number"
                          min="0"
                          max="999"
                          required
                          className={field}
                          defaultValue={m.goalsHome}
                        />
                        <input
                          name="b"
                          aria-label={team(m.away)}
                          type="number"
                          min="0"
                          max="999"
                          required
                          className={field}
                          defaultValue={m.goalsAway}
                        />
                        {m.round > 0 && (
                          <select
                            className={field}
                            name="penalty"
                            defaultValue={m.shootoutWinner || ""}
                          >
                            <option value="">
                              عند التعادل اختر الفائز بالترجيح
                            </option>
                            {[m.home, m.away].map((id) => (
                              <option key={id} value={id}>
                                {team(id)}
                              </option>
                            ))}
                          </select>
                        )}
                        <button className={btn}>حفظ النتيجة</button>
                      </>
                    )}
                    {c.format === "MANUAL" && m.goalsHome == null && (
                      <button
                        type="button"
                        className={field}
                        onClick={() =>
                          confirm("تحرير موعد المباراة؟") &&
                          send("unschedule", { slotId: m.slotId })
                        }
                      >
                        إلغاء المباراة
                      </button>
                    )}
                  </>
                )}
              </form>
            ))}
            {c.format === "MANUAL" &&
              c.standings.map((t: any, i: number) => (
                <p key={t.id}>
                  {i + 1}. {t.name} · لعب {t.played} · فارق {t.difference} ·{" "}
                  {t.points} نقطة
                </p>
              ))}
          </section>
        );
      })}
    </fieldset>
  );
}
const labels: Record<string, string> = {
  total: "إيراد الحجوزات",
  discount: "الخصم",
  ownerDiscount: "دعم النشاط",
  platform: "دعم مكانك",
  fee: "رسوم الخدمة",
  commission: "العمولة",
  management: "صافي مكانك",
  owner: "مستحق النشاط",
  paid: "دفع مسبق",
  arrival: "في المكان",
  net: "فرق التسوية",
};
const states: Record<string, string> = {
  CANCELLED: "ملغي",
  EXPIRED: "انتهى",
  REJECTED: "مرفوض",
  PENDING: "انتظار",
  CONFIRMED: "مؤكد",
  COMPLETED: "مكتمل",
  COLLECTED: "محصل",
  PAID: "مدفوع",
  REFUND_DUE: "رد مستحق",
  REFUNDED: "تم الرد",
  TRANSFER_PAID: "تحويل",
  WALLET_PAID: "محفظة",
  DUE_ON_ARRIVAL: "عند الوصول",
  DEPOSIT_PAID: "عربون",
  NO_REFUND: "بدون رد",
  AWAITING_VERIFICATION: "مراجعة الدفع",
  AWAITING_RECEIPT: "انتظار الإيصال",
  REVIEW: "مراجعة",
};
function Analysis({ data }: { data: any }) {
  const [daily, toggle] = useState(true);
  const groups = new Map<
    string,
    {
      title: string;
      count: number;
      completed: number;
      cancelled: number;
      total: number;
      management: number;
      owner: number;
    }
  >();
  const place = (id: number) =>
    name(data.places.find((p: any) => p.id === id)?.name);
  for (const r of data.rows) {
    const key = daily ? day(new Date(r.startAt)) : String(r.placeId);
    const group = groups.get(key) ?? {
      title: daily ? key : place(r.placeId) + " #" + key,
      count: 0,
      completed: 0,
      cancelled: 0,
      total: 0,
      management: 0,
      owner: 0,
    };
    group.count++;
    if (r.status === "CANCELLED") group.cancelled++;
    if (r.values) {
      group.completed++;
      group.total += r.values.total;
      group.management += r.values.management;
      group.owner += r.values.owner;
    }
    groups.set(key, group);
  }
  const download = async () => {
    const x = await import("xlsx");
    const sheet = x.utils.aoa_to_sheet([
      [
        "الحجز",
        "المكان",
        "تاريخ الموعد",
        "الحالة",
        "الدفع",
        "الرد",
        ...Object.values(labels),
        "مرجع السداد",
      ],
      ...data.rows.map((r: any) => [
        r.number,
        place(r.placeId),
        day(new Date(r.startAt)),
        states[r.status] || r.status,
        states[r.payment] || r.payment,
        r.refund / 100,
        ...Object.keys(labels).map((k) =>
          r.values ? r.values[k] / 100 : null,
        ),
        r.settlement?.reference ?? "",
      ]),
    ]);
    const book = x.utils.book_new();
    x.utils.book_append_sheet(book, sheet, "الحجوزات");
    x.writeFile(book, "booking-report.xlsx");
  };
  return (
    <div className={box}>
      <div className={row}>
        <button className={daily ? btn : field} onClick={() => toggle(true)}>
          يوم بيوم
        </button>
        <button className={!daily ? btn : field} onClick={() => toggle(false)}>
          حسب النشاط
        </button>
        <button
          disabled={!data.rows.length}
          className={field}
          onClick={download}
        >
          تصدير Excel
        </button>
      </div>
      <div className="overflow-auto max-h-56">
        <table className="w-full text-center whitespace-nowrap">
          <thead>
            <tr>
              {[
                daily ? "اليوم" : "النشاط",
                "الحجوزات",
                "مكتمل محصّل",
                "ملغي",
                "الإيراد",
                "صافي مكانك",
                "للنشاط",
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from(groups.entries()).map(([k, g]) => (
              <tr key={k} className="border-t">
                <td>{g.title}</td>
                <td>{g.count}</td>
                <td>{g.completed}</td>
                <td>{g.cancelled}</td>
                <td>{cash(g.total)}</td>
                <td>{cash(g.management)}</td>
                <td>{cash(g.owner)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function Finance({ base }: { base: string }) {
  const [from, start] = useState(day()),
    [to, end] = useState(day()),
    [place, pick] = useState("");
  const { data, run, busy, error } = useBoard(
    base + "/finance?from=" + from + "&to=" + to + "&place=" + place,
  );
  const selected = data?.places.find((p: any) => String(p.id) === place);
  return (
    <fieldset disabled={busy} className={box}>
      <div className={row}>
        من{" "}
        <input
          className={field}
          type="date"
          value={from}
          onChange={(e) => start(e.target.value)}
        />
        إلى{" "}
        <input
          className={field}
          type="date"
          value={to}
          onChange={(e) => end(e.target.value)}
        />
        <select
          className={field}
          value={place}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">كل الأنشطة</option>
          {data?.places.map((p: any) => (
            <option value={p.id} key={p.id}>
              {name(p.name)}
            </option>
          ))}
        </select>
      </div>
      {selected && (
        <form
          key={place + ":" + selected.commissionBps}
          className={row}
          onSubmit={(e) => {
            e.preventDefault();
            run({
              op: "rate",
              placeId: selected.id,
              bps: Math.round(
                Number(new FormData(e.currentTarget).get("rate")) * 100,
              ),
            });
          }}
        >
          عمولة الحجوزات الجديدة بعد الخصم %{" "}
          <input
            className={field}
            name="rate"
            required
            type="number"
            step=".01"
            min="0"
            max="100"
            defaultValue={selected.commissionBps / 100}
          />
          <button className={btn}>حفظ النسبة</button>
        </form>
      )}
      {error ? (
        "تعذر التحميل، راجع الفترة (حتى ٩٣ يومًا)"
      ) : !data ? (
        "جار التحميل"
      ) : (
        <>
          <p>
            حسب موعد الحجز بتوقيت مصر · الإيراد للمكتمل المحصّل فقط · الأكل خارج
            الحساب، والدفع المسبق موزع بنسبة رسوم الترابيزة من الإجمالي.
          </p>
          <b>
            الحجوزات {data.rows.length} · مكتمل محصّل {data.completed} · ملغي{" "}
            {data.rows.filter((r: any) => r.status === "CANCELLED").length} ·
            رصيد مفتوح {cash(data.outstanding)}
          </b>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {Object.entries(labels).map(([k, title]) => (
              <div key={k} className={box}>
                {title}
                <div className="font-bold">{cash(data.totals[k])}</div>
              </div>
            ))}
          </div>
          <Analysis data={data} />
          <p>
            فرق التسوية الموجب لصالح النشاط والسالب لصالح مكانك. التسجيل لتوثيق
            تحويل تم بالفعل.
          </p>
          <div className="overflow-auto max-h-96">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr>
                  {[
                    "الحجز",
                    "المكان",
                    "الموعد",
                    "الحالة",
                    "الرد",
                    ...Object.values(labels),
                    "التسوية",
                  ].map((t) => (
                    <th key={t} className="p-2">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r: any) => (
                  <tr key={r.source + r.id} className="border-t text-center">
                    <td>{r.number}</td>
                    <td>
                      {name(
                        data.places.find((p: any) => p.id === r.placeId)?.name,
                      )}
                    </td>
                    <td>{time(r.startAt)}</td>
                    <td>
                      {states[r.status] || r.status} ·{" "}
                      {states[r.payment] || r.payment}
                    </td>
                    <td>{cash(r.refund)}</td>
                    {Object.keys(labels).map((k) => (
                      <td className="p-2" key={k}>
                        {r.values ? cash(r.values[k]) : "—"}
                      </td>
                    ))}
                    <td>
                      {r.settlement ? (
                        r.settlement.reference
                      ) : r.values?.net ? (
                        <button
                          className={btn}
                          onClick={() => {
                            const reference = prompt(
                              "أدخل مرجع التحويل المنفّذ للحجز " +
                                r.number +
                                " بمبلغ " +
                                cash(Math.abs(r.values.net)) +
                                (r.values.net > 0 ? " للنشاط" : " لمكانك"),
                            );
                            if (reference?.trim())
                              run({
                                op: "settle",
                                source: r.source,
                                id: r.id,
                                day: day(new Date(r.startAt)),
                                placeId: r.placeId,
                                netCents: r.values.net,
                                reference,
                              });
                          }}
                        >
                          تسجيل السداد
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </fieldset>
  );
}
