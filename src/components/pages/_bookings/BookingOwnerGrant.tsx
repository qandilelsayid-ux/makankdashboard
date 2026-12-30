import {useState} from "react";
import {apiClient} from "@/lib/axios";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogTitle} from "@/components/ui/dialog";
import {toast} from "sonner";

const options = {decisions:"قبول ورفض المواعيد",schedule:"إدارة التوفر والمواعيد",pricing:"تعديل الأسعار وطلب عروض",payments:"عرض المبالغ وحالة الدفع"};
const initial = {email:"",decisions:false,schedule:false,pricing:false,payments:false};
export function BookingOwnerGrant({placeId,name}:{placeId:number;name:string}) {
  const [open,setOpen]=useState(false);
  const [grant,setGrant]=useState(initial);
  const [record,setRecord]=useState<any>();
  const [busy,setBusy]=useState(false);
  const url="/api/booking-owner/admin/"+placeId;
  async function run(method:"get"|"post"|"delete"){
    if(busy) return;
    if(method==="delete" && !window.confirm("إلغاء الوصول لهذا المكان فورًا؟"))return;
    if(method==="post" && !record && !window.confirm("منح "+grant.email+" حق الاطلاع على حجوزات "+name+" الجديدة؟"))return;
    setBusy(true);
    try{
      const data=(await apiClient.request({method,url,data:method==="post"?grant:undefined,skipErrorToast:true} as any)).data.data;
      const r=method==="delete"?null:data;
      setRecord(r);
      setGrant(r?{email:r.User.email,decisions:r.decisions,schedule:r.schedule,pricing:r.pricing,payments:r.payments}:initial);
      setOpen(true);
      if(method!=="get") toast.success("تم تحديث الوصول");
    }catch(e){toast.error(e instanceof Error ? e.message : "تعذّر تحديث الوصول. راجع صلاحياتك والمدينة المختارة.")}
    finally{setBusy(false)}
  }
  return <><Button disabled={busy} size="sm" variant="outline" onClick={()=>run("get")}>إدارة الوصول</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent dir="rtl">
      <DialogTitle>صاحب النشاط · {name}</DialogTitle>
      <p className="text-sm text-muted-foreground">اربط بريد حساب عميل موثّق. يشاهد حجوزات المكان من تاريخ الربط فقط. إنشاء خدمة يتطلب صلاحيتَي المواعيد والأسعار.</p>
      <form className="grid gap-4" onSubmit={e=>{e.preventDefault();run("post")}}>
        {record && <strong>{record.User.name}</strong>}
        <input className="rounded-lg border bg-transparent p-3" type="email" dir="ltr" required readOnly={!!record} placeholder="owner@example.com" value={grant.email} onChange={e=>setGrant({...grant,email:e.target.value.trim().toLowerCase()})}/>
        {(Object.keys(options) as (keyof typeof options)[]).map(k=><label key={k} className="flex items-center gap-3"><input type="checkbox" checked={grant[k]} onChange={e=>setGrant({...grant,[k]:e.target.checked})}/>{options[k]}</label>)}
        {record?.offerRequest && <div className="rounded-lg border p-3 break-words">آخر طلب عرض · {record.offerRequest}</div>}
        <Button disabled={busy}>{record?"حفظ الصلاحيات":"ربط الحساب"}</Button>
        {record&&<Button disabled={busy} type="button" variant="destructive" onClick={()=>run("delete")}>إلغاء الوصول</Button>}
        <a href="/ar/booking-owner" target="_blank" rel="noreferrer" className="text-center underline">بوابة صاحب النشاط</a>
      </form>
    </DialogContent></Dialog></>
}
