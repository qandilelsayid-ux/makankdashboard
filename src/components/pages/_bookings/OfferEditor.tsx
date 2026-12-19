import { useLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const blank = {name:"", active:true, kind:"PERCENT", value:10, from:"", until:"", days:[] as number[], start:"", end:"", first:false, minGuests:1, code:"", platformPercent:0};
type Rule = typeof blank;
export function OfferEditor({rules,change}:{rules:Rule[];change:(next:Rule[])=>void}){
  const ar=useLocale()==="ar";
  const t=(a:string,e:string)=>ar?a:e;
  const days = ar?["أحد","إثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"]:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  return <div className="space-y-3">
    <p className="text-xs text-muted-foreground">{t("يتطبق أكبر خصم واحد على الخدمة أو رسوم الطاولة فقط. التاريخ والوقت لبداية الموعد بتوقيت مصر. اترك المواعيد فارغة لكل الأوقات.","One best discount on the service or table fee. Conditions use the Cairo start of the appointment. Empty means unrestricted.")}</p>
    {rules.map((rule,i)=>{
      const set=(patch:Partial<Rule>)=>change(rules.map((r,j)=>i===j?{...r,...patch}:r));
      return <fieldset key={i} className="space-y-3 rounded-xl border p-3">
        <div className="flex items-center gap-2">
          <Input value={rule.name} maxLength={80} onChange={e=>set({name:e.target.value})} placeholder={t("اسم العرض","Offer name")} />
          <label className="flex items-center gap-1"><input type="checkbox" checked={rule.active} onChange={e=>set({active:e.target.checked})}/>{t("نشط","Active")}</label>
          <Button type="button" variant="ghost" onClick={()=>change(rules.filter((_,j)=>i!==j))}>{t("حذف","Remove")}</Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label>{t("نوع العرض","Type")}
            <select className="block h-10 w-full rounded-md border bg-background" value={rule.kind} onChange={e=>set({kind:e.target.value})}>
              <option value="PERCENT">{t("نسبة خصم ٪","Percentage")}</option>
              <option value="FIXED">{t("خصم ثابت بالجنيه","Fixed discount")}</option>
              <option value="FINAL">{t("سعر الحجز بعد الخصم","Final booking price")}</option>
            </select>
          </label>
          <label>{t("القيمة","Value")}<Input type="number" step="0.01" min={0} value={rule.value} onChange={e=>set({value:Number(e.target.value)})}/></label>
          {(["from","until","start","end"] as const).map((key,n)=><label key={key}>{[t("من تاريخ","From date"),t("حتى تاريخ","Through date"),t("من الساعة","Start time"),t("قبل الساعة","Before")][n]}<Input type={n<2?"date":"time"} value={rule[key]} onChange={e=>set({[key]:e.target.value})}/></label>)}
          <label>{t("أقل عدد أفراد","Minimum guests")}<Input type="number" min={1} value={rule.minGuests} onChange={e=>set({minGuests:Number(e.target.value)})}/></label>
          <label>{t("كود اختياري بالإنجليزية","Optional code")}<Input dir="ltr" maxLength={32} value={rule.code} onChange={e=>set({code:e.target.value.trim().toUpperCase()})}/></label>
          <label>{t("نسبة مكانك من تكلفة الخصم ٪","Platform share of discount %")}<Input type="number" min={0} max={100} value={rule.platformPercent} onChange={e=>set({platformPercent:Number(e.target.value)})}/></label>
          <div className="self-end pb-2">{t("نصيب النشاط","Business share")} {100-rule.platformPercent}%</div>
        </div>
        <div className="flex flex-wrap gap-1">{days.map((d,n)=><Button key={d} size="sm" type="button" aria-pressed={rule.days.includes(n)} variant={rule.days.includes(n)?"default":"outline"} onClick={()=>set({days:rule.days.includes(n)?rule.days.filter(x=>x!==n):[...rule.days,n]})}>{d}</Button>)}</div>
        <label className="flex gap-2"><input type="checkbox" checked={rule.first} onChange={e=>set({first:e.target.checked})}/>{t("أول حجز للعميل في المدينة فقط","First booking in this city only")}</label>
      </fieldset>
    })}
    <Button type="button" variant="outline" disabled={rules.length>=25} onClick={()=>change([...rules,{...blank}])}>+ {t("إضافة عرض","Add offer")}</Button>
  </div>
}
