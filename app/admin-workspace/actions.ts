"use server";
import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { WorkspaceModuleKey } from "@/lib/admin-workspace";
type Result={success?:string;error?:string};
const modules:WorkspaceModuleKey[]=["pricing","orders","projects","modules","banners"];
const statuses:Record<WorkspaceModuleKey,string[]>={pricing:["draft","active","archived"],orders:["pending","processing","completed","cancelled"],projects:["planning","active","on_hold","completed","archived"],modules:["active","inactive"],banners:["draft","scheduled","published","paused","archived"]};
const fields:Record<WorkspaceModuleKey,string[]>={pricing:["amount_toman","sport_style","class_type","session_count","validity_days","custom_basis"],orders:["order_code","customer_name","phone","amount_toman","payment_status","payment_method","due_date"],projects:["owner","priority","progress","start_date","due_date"],modules:["module_key","route","audience","version","owner"],banners:["image_url","alt_text","target_url","position","cta_label","starts_local","ends_local"]};
const uuid=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const val=(f:FormData,k:string)=>{const v=f.get(k);return typeof v==="string"?v.trim():""};
async function authFor(key:WorkspaceModuleKey,op:"create"|"update"|"delete"){
const supabase=await createClient();const {data,error}=await supabase.auth.getUser();if(error||!data.user)return {error:"نشست معتبر نیست؛ دوباره وارد شوید."} as const;
const {data:allowed,error:permissionError}=await supabase.rpc("has_permission",{required_permission:key+"."+op});if(permissionError||allowed!==true)return {error:"برای این عملیات مجوز لازم را ندارید."} as const;
return {supabase,user:data.user} as const;}
function payloadFrom(form:FormData,key:WorkspaceModuleKey){
const payload:Record<string,string|number>={};
for(const field of fields[key]){const raw=val(form,"field_"+field);if(!raw)continue;
if(field.endsWith("_url")){try{const parsed=new URL(raw);if(!["http:","https:"].includes(parsed.protocol))return {error:"نشانی لینک معتبر نیست."};}catch{return {error:"نشانی لینک معتبر نیست."};}}
if(["amount_toman","session_count","validity_days","progress"].includes(field)){const n=Number(raw);if(!Number.isSafeInteger(n)||n<0||n>999999999999)return {error:"یکی از مقادیر عددی معتبر نیست."};if(field==="progress"&&n>100)return {error:"درصد پیشرفت باید بین صفر تا ۱۰۰ باشد."};payload[field]=n;}
else{if(raw.length>500)return {error:"طول یکی از فیلدها بیش از حد مجاز است."};payload[field]=raw;}}
if(key==="pricing"&&!Number.isSafeInteger(payload.amount_toman))return {error:"مبلغ تعرفه الزامی است."};
if(key==="orders"&&(!payload.order_code||!payload.customer_name||!Number.isSafeInteger(payload.amount_toman)))return {error:"کد سفارش، نام مشتری و مبلغ الزامی هستند."};
if(key==="orders"&&typeof payload.phone==="string"&&payload.phone&&!/^[0-9+() -]{7,24}$/.test(payload.phone))return {error:"شماره تماس معتبر نیست."};
if(key==="modules"&&(typeof payload.module_key!=="string"||!/^[a-z][a-z0-9_]{1,63}$/.test(payload.module_key)))return {error:"شناسه فنی ماژول معتبر نیست."};
return {payload};}
export async function saveWorkspaceRecord(form:FormData):Promise<Result>{
const key=val(form,"module_key") as WorkspaceModuleKey;const id=val(form,"id");const title=val(form,"title");const description=val(form,"description");const status=val(form,"status");const sort=Number(val(form,"sort_order")||"0");
if(!modules.includes(key))return {error:"ماژول معتبر نیست."};if(id&&!uuid(id))return {error:"شناسه رکورد معتبر نیست."};
if(title.length<2||title.length>180)return {error:"عنوان باید بین ۲ تا ۱۸۰ نویسه باشد."};if(description.length>3000)return {error:"توضیحات بیش از حد مجاز است."};
if(!statuses[key].includes(status))return {error:"وضعیت انتخاب‌شده معتبر نیست."};if(!Number.isSafeInteger(sort)||sort<0||sort>100000)return {error:"ترتیب نمایش معتبر نیست."};
const parsed=payloadFrom(form,key);if("error" in parsed)return {error:parsed.error};
const auth=await authFor(key,id?"update":"create");if("error" in auth)return {error:auth.error};const db=auth.supabase as unknown as SupabaseClient;
const values={title,description:description||null,status,payload:parsed.payload,sort_order:sort};
if(id){const {data,error}=await db.from("admin_workspace_records").update(values).eq("id",id).eq("module_key",key).select("id").maybeSingle();if(error)return {error:"ذخیره تغییرات انجام نشد؛ Migration و مجوزها را بررسی کنید."};if(!data)return {error:"رکورد پیدا نشد یا مجوز ویرایش ندارید."};}
else{const {error}=await db.from("admin_workspace_records").insert({...values,module_key:key,created_by:auth.user.id});if(error)return {error:"ثبت اطلاعات انجام نشد؛ Migration و مجوزها را بررسی کنید."};}
revalidatePath("/"+key);revalidatePath("/");return {success:id?"اطلاعات به‌روزرسانی شد.":"رکورد جدید ثبت شد."};}
export async function deleteWorkspaceRecord(id:string,key:WorkspaceModuleKey):Promise<Result>{
if(!uuid(id)||!modules.includes(key))return {error:"شناسه یا ماژول معتبر نیست."};if(key==="orders")return {error:"سفارش‌ها حذف نمی‌شوند؛ وضعیت آن‌ها را لغو کنید تا سابقه حفظ شود."};
const auth=await authFor(key,"delete");if("error" in auth)return {error:auth.error};const db=auth.supabase as unknown as SupabaseClient;
const {data,error}=await db.from("admin_workspace_records").delete().eq("id",id).eq("module_key",key).select("id").maybeSingle();
if(error)return {error:"حذف رکورد انجام نشد."};if(!data)return {error:"رکورد پیدا نشد یا مجوز حذف ندارید."};revalidatePath("/"+key);revalidatePath("/");return {success:"رکورد حذف شد."};}
