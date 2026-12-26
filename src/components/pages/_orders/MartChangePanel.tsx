import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Line = { id: number; name: string | { ar?: string; en?: string }; serviceId?: number };
type ChangeView = {
  version: number;
  pending: boolean;
  unresolved: boolean;
  canPropose: boolean;
  preference: string;
  items: Line[];
  products: Line[];
  change?: { state: string; originalName: Line["name"]; replacementName?: Line["name"]; newTotal: number; difference: number };
};
const nameOf = (item: Line["name"] | undefined) =>
  typeof item === "string" ? item : item?.ar ?? item?.en ?? "—";
const changeLabels: Record<string, string> = {
  PENDING: "بانتظار رد العميل",
  APPLIED: "تم تعديل الطلب",
  REJECTED: "العميل طلب اقتراح تاني",
  WITHDRAWN: "تم سحب الاقتراح",
};

export default function MartChangePanel({ orderId }: { orderId: number }) {
  const endPoint = ["orders", orderId, "orderMartChange"] as const;
  const [itemId, setItemId] = useState("");
  const [replacementId, setReplacementId] = useState("");
  const [recommendedLabel, setRecommendedLabel] = useState("");
  const [alternatives, setAlternatives] = useState<Line[]>([]);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const query = useQuery({
    queryKey: ["martOrderChange", orderId, term],
    queryFn: () => fetchHelper<ChangeView>({ endPoint: [...endPoint], params: { search: term || undefined } }),
    refetchInterval: (q) => q.state.data?.data?.unresolved ? 8000 : false,
  });
  const view = query.data?.data;
  const previousVersion = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!view) return;
    if (previousVersion.current !== undefined && previousVersion.current !== view.version &&
        view.change?.state === "APPLIED") {
      window.location.reload();
    }
    previousVersion.current = view.version;
  }, [view]);

  const save = useMutation({
    mutationFn: (withdraw: boolean) => fetchHelper({
      endPoint: [...endPoint],
      method: withdraw ? "PATCH" : "POST",
      body: withdraw ? { action: "WITHDRAW", version: view?.version } : {
        itemId: Number(itemId), replacementId: replacementId === "REMOVE" ? null : Number(replacementId),
        alternativeIds: alternatives.map((item) => item.id),
        version: view?.version,
      },
    }),
    onSuccess: (res) => {
      if (res.success === false) toast.error(res.message || "تعذر تحديث الاقتراح");
      else {
        toast.success("تم تحديث تعديل الطلب");
        if (res.data?.state === "APPLIED") window.location.reload();
        setReplacementId("");
        setAlternatives([]);
      }
      void query.refetch();
    },
  });
  if (!view || (!view.canPropose && !view.change)) return null;

  return (
    <Card>
      <CardContent className="pt-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">بدائل طلب المارت</h2>
          <Button size="sm" variant="ghost" onClick={() => query.refetch()}>تحديث</Button>
        </div>
        {view.change && (
          <div className="rounded-md bg-muted p-3 text-sm space-y-1">
            <strong>{changeLabels[view.change.state]}</strong>
            <div>{nameOf(view.change.originalName)} ← {view.change.replacementName ? nameOf(view.change.replacementName) : "حذف الصنف"}</div>
            <div>فرق السعر {view.change.difference.toFixed(2)} ج.م · الإجمالي {view.change.newTotal.toFixed(2)} ج.م</div>
            {view.unresolved && view.canPropose && <Button size="sm" variant="outline" disabled={save.isPending} onClick={() => save.mutate(true)}>سحب الاقتراح</Button>}
          </div>
        )}
        {view.canPropose && (
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label="الصنف الناقص" className="h-10 rounded border bg-background p-2 text-sm" value={itemId} onChange={(e) => { setItemId(e.target.value); setReplacementId(""); setAlternatives([]); }}>
              <option value="">اختار الصنف الناقص</option>
              {view.items.map((line) => <option key={line.id} value={line.id}>{nameOf(line.name)}</option>)}
            </select>
            {view.preference !== "REMOVE" && (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setTerm(search.trim()); }}>
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن بديل بالاسم أو الباركود" />
                <Button type="submit" variant="outline">بحث</Button>
              </form>
            )}
            <select aria-label="التعديل المطلوب" className="h-10 rounded border bg-background p-2 text-sm" value={replacementId} onChange={(e) => {
              setReplacementId(e.target.value);
              setRecommendedLabel(e.target.selectedOptions[0]?.text ?? "");
              setAlternatives(current => e.target.value === "REMOVE" ? [] : current.filter(item => item.id !== Number(e.target.value)));
            }}>
              <option value="">اختار التعديل</option>
              <option value="REMOVE">حذف الصنف</option>
              {replacementId && replacementId !== "REMOVE" &&
                !view.products.some(product => String(product.id) === replacementId) &&
                <option value={replacementId}>{recommendedLabel}</option>}
              {view.products.filter((product) => product.id !== view.items.find((line) => String(line.id) === itemId)?.serviceId)
                .map((product) => <option key={product.id} value={product.id}>{nameOf(product.name)}</option>)}
            </select>
            {replacementId && replacementId !== "REMOVE" && (
              <div className="space-y-1">
                <select aria-label="إضافة بديل آخر" className="h-10 w-full rounded border bg-background p-2 text-sm" value="" disabled={alternatives.length >= 2} onChange={e => {
                  const product = view.products.find(item => item.id === Number(e.target.value));
                  if (product) setAlternatives(current => [...current, product]);
                }}>
                  <option value="">إضافة بديل آخر (اختياري)</option>
                  {view.products.filter(product => String(product.id) !== replacementId &&
                    product.id !== view.items.find(line => String(line.id) === itemId)?.serviceId &&
                    !alternatives.some(item => item.id === product.id))
                    .map(product => <option key={product.id} value={product.id}>{nameOf(product.name)}</option>)}
                </select>
                {alternatives.map(item => <Button key={item.id} size="sm" variant="outline" onClick={() => setAlternatives(current => current.filter(product => product.id !== item.id))}>{nameOf(item.name)} ×</Button>)}
              </div>
            )}
            <Button disabled={!itemId || !replacementId || save.isPending} onClick={() => save.mutate(false)}>
              {view.unresolved ? "تحديث الاقتراح" : "إرسال التعديل"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
