"use server";
import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { WorkspaceModuleKey } from "@/lib/admin-workspace";
type Result={success?:string;error?:string};
const modules:WorkspaceModuleKey[]=["pricing","orders","projects","modules","banners"];
const statuses:Record<WorkspaceModuleKey,string[]>={pricing:["draft","active","archived"],orders:["pending","processing","completed","cancelled"],projects:["planning","active","on_hold","completed","archived"],modules:["active","inactive"],banners:["draft","scheduled","published","paused","archived"]};
const fields:Record<WorkspaceModuleKey,string[]>={pricing:["amount_toman","sport_style","class_type","session_count","validity_days","custom_basis"],orders:["order_code","customer_name","phone","student_id","pricing_record_id","amount_toman","payment_status","payment_method","due_date"],projects:["owner","priority","progress","start_date","due_date"],modules:["module_key","route","audience","version","owner"],banners:["image_url","alt_text","target_url","position","cta_label","starts_local","ends_local"]};
const uuid=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const val=(f:FormData,k:string)=>{const v=f.get(k);return typeof v==="string"?v.trim():""};
const normalizeDigits=(v:string)=>v.replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const validDate=(v:string)=>{if(!v)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00.000Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
async function authFor(key:WorkspaceModuleKey,op:"create"|"update"|"delete"){
const supabase=await createClient();const {data,error}=await supabase.auth.getUser();if(error||!data.user)return {error:"نشست معتبر نیست؛ دوباره وارد شوید."} as const;
const db=supabase as unknown as SupabaseClient;
const {data:enabled,error:moduleError}=await db.rpc("is_workspace_module_enabled",{p_module_key:key});if(moduleError||enabled!==true)return {error:"این ماژول غیرفعال است یا دسترسی مشاهده آن را ندارید."} as const;
const {data:allowed,error:permissionError}=await supabase.rpc("has_permission",{required_permission:key+"."+op});if(permissionError||allowed!==true)return {error:"برای این عملیات مجوز لازم را ندارید."} as const;
return {supabase,user:data.user} as const;}
function payloadFrom(form:FormData,key:WorkspaceModuleKey){
const payload:Record<string,string|number>={};
for(const field of fields[key]){const raw=val(form,"field_"+field);if(!raw)continue;
if(field.endsWith("_url")){try{const parsed=new URL(raw);if(!["http:","https:"].includes(parsed.protocol))return {error:"نشانی لینک معتبر نیست."};}catch{return {error:"نشانی لینک معتبر نیست."};}}
if(["amount_toman","session_count","validity_days","progress"].includes(field)){const n=Number(normalizeDigits(raw));const min=field==="session_count"||field==="validity_days"?1:0;const max=field==="session_count"?1000:field==="validity_days"?3650:field==="progress"?100:999999999999;if(!Number.isSafeInteger(n)||n<min||n>max)return {error:"یکی از مقادیر عددی خارج از محدوده مجاز است."};payload[field]=n;}
else{if(raw.length>500)return {error:"طول یکی از فیلدها بیش از حد مجاز است."};payload[field]=raw;}}
if(key==="pricing"&&!Number.isSafeInteger(payload.amount_toman))return {error:"مبلغ تعرفه الزامی است."};
if(key==="orders"&&(!payload.order_code||String(payload.order_code).length<2||String(payload.order_code).length>60))return {error:"کد سفارش باید بین ۲ تا ۶۰ نویسه باشد."};
if(key==="orders"&&!payload.payment_status)payload.payment_status="unpaid";
if(key==="banners"&&!payload.position)return {error:"محل نمایش بنر را انتخاب کنید."};
if(key==="orders"&&payload.student_id&&!uuid(String(payload.student_id)))return {error:"پرونده هنرجوی انتخاب‌شده معتبر نیست."};
if(key==="orders"&&payload.pricing_record_id&&!uuid(String(payload.pricing_record_id)))return {error:"تعرفه انتخاب‌شده معتبر نیست."};
if(key==="orders"&&typeof payload.phone==="string"&&payload.phone){payload.phone=normalizeDigits(payload.phone);if(!/^[0-9+() -]{7,24}$/.test(payload.phone))return {error:"شماره تماس معتبر نیست."};}
if(key==="modules"&&(typeof payload.module_key!=="string"||!["students","terms","classes","sports","pricing","enrollment_requests","exercises","learning_paths","announcements","reminders","banners","telegram","finance","reports","settings","users","roles","projects","orders","audit"].includes(payload.module_key)))return {error:"شناسه فنی ماژول معتبر نیست."};
if(key==="orders"&&payload.payment_status&&!["unpaid","pending","paid","refunded"].includes(String(payload.payment_status)))return {error:"وضعیت پرداخت معتبر نیست."};
if(key==="orders"&&payload.payment_method&&!["cash","card","bank_transfer","other"].includes(String(payload.payment_method)))return {error:"روش پرداخت معتبر نیست."};
if(key==="pricing"&&payload.class_type&&!["group","private","online","custom"].includes(String(payload.class_type)))return {error:"نوع کلاس معتبر نیست."};
if(key==="projects"&&payload.priority&&!["low","normal","high","urgent"].includes(String(payload.priority)))return {error:"اولویت پروژه معتبر نیست."};
if(key==="modules"&&payload.audience&&!["admin","student","both"].includes(String(payload.audience)))return {error:"مخاطب ماژول معتبر نیست."};
if(key==="banners"&&payload.position&&!["home_top","home_middle","student_portal"].includes(String(payload.position)))return {error:"محل نمایش بنر معتبر نیست."};
for(const field of ["due_date","start_date","starts_local","ends_local"]){if(typeof payload[field]==="string"&&!validDate(String(payload[field])))return {error:"یکی از تاریخ‌ها معتبر نیست."};}
if(key==="banners"&&payload.starts_local&&payload.ends_local&&String(payload.ends_local)<String(payload.starts_local))return {error:"تاریخ پایان نمایش نمی‌تواند قبل از تاریخ شروع باشد."};
if(key==="projects"&&payload.start_date&&payload.due_date&&String(payload.due_date)<String(payload.start_date))return {error:"مهلت تکمیل نمی‌تواند قبل از تاریخ شروع باشد."};
if(key==="pricing"&&payload.session_count!==undefined&&Number(payload.session_count)<1)return {error:"تعداد جلسات باید حداقل یک باشد."};
if(key==="pricing"&&payload.validity_days!==undefined&&Number(payload.validity_days)<1)return {error:"مدت اعتبار باید حداقل یک روز باشد."};
return {payload};}
export async function saveWorkspaceRecord(form:FormData):Promise<Result>{
const key=val(form,"module_key") as WorkspaceModuleKey;const id=val(form,"id");const title=val(form,"title");const description=val(form,"description");const status=val(form,"status");const sort=Number(normalizeDigits(val(form,"sort_order")||"0"));
if(!modules.includes(key))return {error:"ماژول معتبر نیست."};if(id&&!uuid(id))return {error:"شناسه رکورد معتبر نیست."};
if(title.length<2||title.length>180)return {error:"عنوان باید بین ۲ تا ۱۸۰ نویسه باشد."};if(description.length>3000)return {error:"توضیحات بیش از حد مجاز است."};
if(!statuses[key].includes(status))return {error:"وضعیت انتخاب‌شده معتبر نیست."};if(!Number.isSafeInteger(sort)||sort<0||sort>100000)return {error:"ترتیب نمایش معتبر نیست."};
const parsed=payloadFrom(form,key);if("error" in parsed)return {error:parsed.error};
const auth=await authFor(key,id?"update":"create");if("error" in auth)return {error:auth.error};const db=auth.supabase as unknown as SupabaseClient;
let studentId:string|null=null;let pricingRecordId:string|null=null;
if(key==="orders"){
  studentId=typeof parsed.payload.student_id==="string"&&parsed.payload.student_id?parsed.payload.student_id:null;
  pricingRecordId=typeof parsed.payload.pricing_record_id==="string"&&parsed.payload.pricing_record_id?parsed.payload.pricing_record_id:null;
  if(studentId){
    const {data:student,error:studentError}=await auth.supabase.from("students").select("id,first_name,last_name,status").eq("id",studentId).maybeSingle();
    if(studentError||!student||student.status!=="active")return {error:"هنرجوی انتخاب‌شده پیدا نشد یا فعال نیست."};
    parsed.payload.customer_name=student.first_name+" "+student.last_name;
    parsed.payload.student_name=student.first_name+" "+student.last_name;
  } else if(!parsed.payload.customer_name) return {error:"نام مشتری یا پرونده هنرجو را انتخاب کنید."};
  if(pricingRecordId){
    const {data:pricing,error:pricingError}=await db.from("admin_workspace_records").select("id,title,payload").eq("id",pricingRecordId).eq("module_key","pricing").eq("status","active").maybeSingle();
    const amount=pricing?.payload&&typeof pricing.payload==="object"?(pricing.payload as Record<string,unknown>).amount_toman:null;
    if(pricingError||!pricing||typeof amount!=="number"||!Number.isSafeInteger(amount))return {error:"تعرفه فعال انتخاب‌شده پیدا نشد."};
    parsed.payload.amount_toman=amount;
    parsed.payload.pricing_title=pricing.title;
  } else if(!Number.isSafeInteger(parsed.payload.amount_toman)) return {error:"مبلغ سفارش را وارد کنید یا یک تعرفه فعال انتخاب کنید."};
}
const startsAt=key==="banners"&&typeof parsed.payload.starts_local==="string"&&parsed.payload.starts_local?String(parsed.payload.starts_local)+"T00:00:00.000Z":null;
const endsAt=key==="banners"&&typeof parsed.payload.ends_local==="string"&&parsed.payload.ends_local?String(parsed.payload.ends_local)+"T23:59:59.999Z":null;
const values={title,description:description||null,status,payload:parsed.payload,sort_order:sort,starts_at:startsAt,ends_at:endsAt,student_id:studentId,pricing_record_id:pricingRecordId};
if(id){const {data,error}=await db.from("admin_workspace_records").update(values).eq("id",id).eq("module_key",key).select("id").maybeSingle();if(error)return {error:error.code==="23505"?"کد سفارش تکراری است؛ کد دیگری وارد کنید.":"ذخیره تغییرات انجام نشد؛ Migration و مجوزها را بررسی کنید."};if(!data)return {error:"رکورد پیدا نشد یا مجوز ویرایش ندارید."};}
else{const {error}=await db.from("admin_workspace_records").insert({...values,module_key:key,created_by:auth.user.id});if(error)return {error:error.code==="23505"?"کد سفارش تکراری است؛ کد دیگری وارد کنید.":"ثبت اطلاعات انجام نشد؛ Migration و مجوزها را بررسی کنید."};}
revalidatePath("/"+key);revalidatePath("/");return {success:id?"اطلاعات به‌روزرسانی شد.":"رکورد جدید ثبت شد."};}
export async function deleteWorkspaceRecord(id:string,key:WorkspaceModuleKey):Promise<Result>{
if(!uuid(id)||!modules.includes(key))return {error:"شناسه یا ماژول معتبر نیست."};if(key==="orders")return {error:"سفارش‌ها حذف نمی‌شوند؛ وضعیت آن‌ها را لغو کنید تا سابقه حفظ شود."};
const auth=await authFor(key,"delete");if("error" in auth)return {error:auth.error};const db=auth.supabase as unknown as SupabaseClient;
const {data,error}=await db.from("admin_workspace_records").delete().eq("id",id).eq("module_key",key).select("id").maybeSingle();
if(error)return {error:"حذف رکورد انجام نشد."};if(!data)return {error:"رکورد پیدا نشد یا مجوز حذف ندارید."};revalidatePath("/"+key);revalidatePath("/");return {success:"رکورد حذف شد."};}
