import axios from "axios";
import { useState, useEffect, FormEvent } from "react";
import { useQuery, QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { getEnv } from "@/lib/env";
import { toast } from "sonner";
import { cairoToIso } from "./owner-time";
import { answerLabel, loc } from "./booking-utils";

const api=axios.create({baseURL:getEnv("VITE_API_URL"),headers:{Locale:"ar",isLocalized:"false"}});
const button="rounded-xl bg-orange-500 px-4 py-2 font-bold text-white disabled:opacity-50";
const field="rounded-xl border bg-white p-2 text-slate-900 min-w-0";
const panel="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3";
const time=(v:string)=>new Date(v).toLocaleString("ar-EG",{timeZone:"Africa/Cairo",dateStyle:"medium",timeStyle:"short"});
const states:Record<string,string>={PENDING:"انتظار التأكيد",CONFIRMED:"مؤكد",REJECTED:"مرفوض",COMPLETED:"مكتمل",CANCELLED:"ملغي",EXPIRED:"منتهي",PAID:"مدفوع",REFUNDED:"تم الرد",REFUND_DUE:"مطلوب رد المبلغ",AWAITING_VERIFICATION:"مراجعة الدفع"};
const auth=(token:string)=>({Authorization:"Bearer "+token});
const msg=(e:any)=>String(e.response?.data?.message||"تعذر تنفيذ الطلب. حاول مرة أخرى");
type Grant={placeId:number;cityId:number;decisions:boolean;pricing:boolean;schedule:boolean;payments:boolean;Place:{name:any;City:{name:any}}};
const read=async(token:string,path:string)=>(await api.get("/api/booking-owner/"+path,{headers:auth(token)})).data.data;

export default function BookingOwnerPortal(){
 const [session,setSession]=useState<{token:string;cache:QueryClient}|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 async function login(e:FormEvent<HTMLFormElement>){
   e.preventDefault();setBusy(true);setError("");
   const form=new FormData(e.currentTarget);
   try{
     const response=await api.post("/api/authentication/login/Customer",{email:String(form.get("email")).trim().toLowerCase(),password:form.get("password"),locale:"ar"});
     const token=response.data.data.AccessToken;
     if(!token)throw new Error();
     setSession({token,cache:new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}})});
   }catch(e){setError(msg(e))}finally{setBusy(false)}
 }
 function logout(){
   if(session){
     session.cache.clear();
     void api.post("/api/authentication/logout",{}, {headers:auth(session.token)}).catch(()=>{});
   }
   setSession(null);
 }
 return <main dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
   <header className="bg-slate-950 text-white"><div className="mx-auto flex max-w-5xl items-center justify-between p-6">
     <h1 className="text-xl font-bold"><span className="text-orange-400">مكانك</span> / صاحب النشاط</h1>
     {session&&<button onClick={logout}>تسجيل الخروج</button>}
   </div></header>
   <div className="mx-auto max-w-5xl p-4 sm:p-8">
    {session?<QueryClientProvider client={session.cache}><Places token={session.token}/></QueryClientProvider>:
      <form className={panel+" mx-auto mt-12 grid max-w-md"} onSubmit={login}>
       <h2 className="text-xl font-bold">إدارة حجوزات نشاطك</h2>
       <p className="text-slate-600">استخدم حساب مكانك الموثّق اللي الإدارة ربطته بالمكان.</p>
       <label>البريد الإلكتروني<input className={field+" mt-1 w-full"} name="email" type="email" dir="ltr" autoComplete="username" required/></label>
       <label>كلمة المرور<input className={field+" mt-1 w-full"} type="password" name="password" dir="ltr" autoComplete="current-password" required/></label>
       {error&&<p role="alert" className="text-red-700">{error}</p>}
       <button className={button} disabled={busy}>{busy?"جارٍ الدخول…":"دخول"}</button>
       <a className="text-center underline" href="/ar/signin">دخول إدارة مكانك</a>
      </form>}
   </div>
 </main>
}

function Places({token}:{token:string}){
 const query=useQuery<Grant[]>({queryKey:["places"],queryFn:()=>read(token,"places"),refetchInterval:15000});
 const [id,setId]=useState(0);
 if(query.isError)return <p>تعذر التحقق من صلاحياتك. سجّل الدخول مرة أخرى.</p>;
 if(!query.data)return <p>جارٍ تحميل الأماكن…</p>;
 const place=id?query.data.find(p=>p.placeId===id):query.data[0];
 if(!query.data.length)return <p className={panel}>مفيش مكان مفعّل مرتبط بالحساب. راجع إدارة مكانك.</p>;
 return <div className="space-y-5">
   <label className="block">المكان والمدينة
    <select className={field+" mt-2 w-full"} value={place?.placeId??""} onChange={e=>setId(Number(e.target.value))}>
      {!place&&<option value="">اختر مكانًا</option>}
      {query.data.map(p=><option key={p.placeId} value={p.placeId}>{loc(p.Place.name,"ar")} · {loc(p.Place.City.name,"ar")} / #{p.placeId}</option>)}
    </select>
   </label>
   {place&&<Workspace key={JSON.stringify(place)} grant={place} token={token}/>}
 </div>
}

function Workspace({grant:g,token}:{grant:Grant;token:string}){
 const [items,setItems]=useState(false),[page,setPage]=useState(1),[status,setStatus]=useState("");
 const [detail,setDetail]=useState(0),[busy,setBusy]=useState(false);
 const cache=useQueryClient();
 const path=g.placeId+"/";
 const scope=JSON.stringify(g);
 const query=useQuery({queryKey:["work",scope,items,page,status],queryFn:()=>read(token,path+(items?"items":"bookings?page="+page+(status?"&status="+status:""))),refetchInterval:20000});
 const selected=useQuery({queryKey:["work",scope,"detail",detail],enabled:!!detail,queryFn:()=>read(token,path+"bookings/"+detail),refetchInterval:20000});
 async function save(url:string,data:unknown,method="patch"){
   if(busy)return;
   setBusy(true);
   try{
     await api.request({method,url:"/api/booking-owner/"+path+url,data,headers:auth(token)});
     toast.success("تم الحفظ");setDetail(0);
   }catch(e){toast.error(msg(e))}
   finally{await cache.invalidateQueries();setBusy(false)}
 }
 function form(fn:(v:Record<string,string>)=>void){
   return (e:FormEvent<HTMLFormElement>)=>{e.preventDefault();fn(Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>)}
 }
 function slot(date:string){const [d,t]=date.split("T");return cairoToIso(d,t)}
 return <>
   <nav className="flex flex-wrap gap-2">{["الحجوزات","الخدمات والمواعيد"].map((v,i)=><button key={v} className={Boolean(i)===items?button:"rounded-xl border bg-white px-4"} onClick={()=>{setItems(Boolean(i));setDetail(0)}}>{v}</button>)}
   <button className="ms-auto underline" onClick={()=>cache.invalidateQueries()}>تحديث</button></nav>
   {query.isError?<p role="alert">تعذر عرض البيانات. راجع صلاحية الوصول.</p>:!query.data?<p>جارٍ التحميل…</p>:items?
    <fieldset disabled={busy} className="grid gap-4">
     {g.schedule&&g.pricing&&<details className={panel}><summary className="cursor-pointer font-bold">إضافة خدمة أو وحدة حجز</summary>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={form(v=>save("items",{name:v.name,mode:v.mode,price:+v.price,maxPeriods:+v.periods,guestLimit:+v.guests},"post"))}>
       <input required name="name" className={field} placeholder="اسم الخدمة أو الملعب" maxLength={100}/>
       <select className={field} name="mode"><option value="PERIOD">فترة محددة</option><option value="HOUR">بالساعة</option><option value="NIGHT">بالليلة</option></select>
       <label>السعر بالجنيه <input className={field} name="price" required min="0" step="0.01" type="number"/></label>
       <label>أقصى عدد أفراد <input className={field} name="guests" required min="1" max="1000" type="number"/></label>
       <label>أقصى عدد ساعات أو ليالٍ <input className={field} name="periods" type="number" defaultValue={1} required min="1" max="31"/></label>
       <button className={button}>إضافة</button>
      </form></details>}
     {g.pricing&&<form className={panel+" flex flex-wrap gap-2"} onSubmit={form(v=>save("offers",{message:v.message},"post"))}>
      <input className={field+" flex-1"} required maxLength={500} name="message" placeholder="اكتب تفاصيل العرض المطلوب واعتماده من الإدارة"/>
      <button className={button}>إرسال طلب عرض</button></form>}
     {!query.data.length&&<p>لا توجد خدمات.</p>}
     {query.data.map((item:any)=><section key={item.id} className={panel}>
       <h2 className="font-bold">{loc(item.name,"ar")} · {item.price} جنيه {item.isActive?"":"· متوقفة"}</h2>
       {g.pricing&&<form className="flex flex-wrap gap-2" onSubmit={form(v=>save("items/"+item.id,{price:+v.price}))}>
        <input key={item.price} aria-label="السعر" className={field} type="number" name="price" min="0" step="0.01" required defaultValue={item.price}/><button className={button}>حفظ السعر</button></form>}
       {g.schedule&&item.isActive&&<form className="flex flex-wrap gap-3 items-end" onSubmit={form(v=>save("items/"+item.id+"/slots",{startAt:slot(v.start),endAt:slot(v.end),capacity:+v.capacity},"post"))}>
         <label>بداية الموعد بتوقيت مصر<input className={field+" block"} type="datetime-local" name="start" required/></label>
         <label>النهاية<input className={field+" block"} type="datetime-local" name="end" required/></label>
         <label>السعة<input className={field+" block w-24"} name="capacity" type="number" required min={1} max={1000} defaultValue={1}/></label>
         <button className={button}>إضافة موعد</button>
       </form>}
       {item.Slots.map((s:any)=><div key={s.id} className="flex flex-wrap gap-3 border-t pt-3 text-sm">
        <span>{time(s.startAt)} – {time(s.endAt)}</span><span>محجوز {s.bookedCount} من {s.capacity}</span>
        {s.status==="CLOSED"&&<span>مغلق</span>}
        {g.schedule&&item.isActive&&!s.bookedCount&&["CLOSED","AVAILABLE"].includes(s.status)&&<button className="ms-auto underline" onClick={()=>save("slots/"+s.id,{open:s.status==="CLOSED"})}>{s.status==="CLOSED"?"فتح":"إغلاق"}</button>}
       </div>)}
     </section>)}
    </fieldset>:
    <fieldset disabled={busy} className="grid gap-4">
      <div className="flex items-center justify-between"><b>{query.data.total} حجز</b>
       <select className={field} aria-label="الحالة" value={status} onChange={e=>{setPage(1);setDetail(0);setStatus(e.target.value)}}>
        <option value="">كل الحالات</option>{Object.keys(states).slice(0,6).map(k=><option key={k} value={k}>{states[k]}</option>)}
       </select></div>
      {!query.data.rows.length&&<p className={panel}>لا توجد حجوزات مطابقة منذ ربط المكان بالحساب.</p>}
      {query.data.rows.map((r:any)=><article key={r.id} className={panel}>
        <div className="flex flex-wrap items-center gap-3"><b>{r.bookingNumber} · {loc(r.Item.name,"ar")}</b>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm">{r.status==="PENDING"&&r.ownerAcceptedAt?"تم قبول الموعد · مراجعة الإدارة":states[r.status]}</span>
        <button className="ms-auto underline" onClick={()=>setDetail(r.id===detail?0:r.id)}>التفاصيل</button></div>
        <p>{time(r.Slot.startAt)} – {time(r.endAt)} · {r.guestsCount??r.quantity} أفراد</p>
        {g.payments&&<p>{r.totalAmount} جنيه · {r.bookingNumber?.startsWith("DEMO-")?"تجريبي · بدون تحصيل":r.awaitingReceipt?"انتظار الإيصال":states[r.paymentStatus]}</p>}
        {detail===r.id&&!selected.isError&&selected.data?.rows.map((d:any)=><div key={d.id} className="grid gap-2 border-t pt-3">
          <b>{d.customerName} · {d.quantity} وحدة</b><p>{d.notes}</p>
          {Object.entries(d.fieldValues??{}).map(([k,v])=><p key={k}>{answerLabel(k,"ar")} · {String(v)}</p>)}
          {d.rejectReason&&<p>{d.rejectReason}</p>}
          {g.decisions&&d.status==="PENDING"&&!d.awaitingReceipt&&!d.ownerAcceptedAt&&new Date(d.Slot.startAt).getTime()>Date.now()&&<>
            <p>قبول الموعد يترك تأكيد التحويل لإدارة مكانك.</p>
            <button className={button} onClick={()=>save("bookings/"+r.id,{decision:"ACCEPT"})}>قبول الموعد</button>
            <form className="flex flex-wrap gap-3" onSubmit={form(v=>{if(window.confirm("رفض الحجز وتحرير الموعد؟"))save("bookings/"+r.id,{decision:"REJECT",reason:v.reason})})}>
              <input name="reason" className={field+" flex-1"} placeholder="سبب الرفض" maxLength={300} required/><button className="text-red-700">رفض الحجز</button>
            </form></>}
        </div>)}
      </article>)}
      <div className="flex justify-center gap-4"><button disabled={page===1} onClick={()=>{setPage(page-1);setDetail(0)}}>السابق</button>{page}<button disabled={page*20>=query.data.total} onClick={()=>{setPage(page+1);setDetail(0)}}>التالي</button></div>
    </fieldset>}
 </>
}
