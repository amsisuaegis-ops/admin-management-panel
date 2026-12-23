export const dynamic = "force-dynamic";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { redirect } from "next/navigation";
import AdminShell from "@/components/layout/admin-shell";
import WorkspaceManager from "@/components/admin-workspace/workspace-manager";
import { workspaceModules,type WorkspaceModuleKey,type WorkspaceRecord } from "@/lib/admin-workspace";
import { createClient } from "@/lib/supabase/server";
export default async function OrdersPage(){
const moduleKey:WorkspaceModuleKey="orders";const config=workspaceModules[moduleKey];const supabase=await createClient();
const [read,create,update,remove,enabled,studentAccess,pricingAccess]=await Promise.all([supabase.rpc("has_permission",{required_permission:moduleKey+".read"}),supabase.rpc("has_permission",{required_permission:moduleKey+".create"}),supabase.rpc("has_permission",{required_permission:moduleKey+".update"}),supabase.rpc("has_permission",{required_permission:moduleKey+".delete"}),supabase.rpc("is_workspace_module_enabled",{p_module_key:moduleKey}),supabase.rpc("has_permission",{required_permission:"students.read"}),supabase.rpc("has_permission",{required_permission:"pricing.read"})]);
if(enabled.error||enabled.data!==true)redirect("/access-denied");
const canRead=!read.error&&read.data===true;const db=supabase as unknown as SupabaseClient;
const [records,students,pricing]=await Promise.all([
canRead?db.from("admin_workspace_records").select("*").eq("module_key",moduleKey).order("sort_order",{ascending:true}).order("created_at",{ascending:false}).limit(500):Promise.resolve({data:[],error:null}),
studentAccess.data===true?db.from("students").select("id,first_name,last_name,student_code,status").eq("status","active").order("last_name").limit(500):Promise.resolve({data:[],error:null}),
pricingAccess.data===true?db.from("admin_workspace_records").select("id,title,payload").eq("module_key","pricing").eq("status","active").order("title").limit(500):Promise.resolve({data:[],error:null})
]);
const fieldOptions={
student_id:(students.data??[]).map((s:{id:string;first_name:string;last_name:string;student_code:string})=>({value:s.id,label:s.first_name+" "+s.last_name+" · "+s.student_code})),
pricing_record_id:(pricing.data??[]).map((p:{id:string;title:string;payload:Record<string,unknown>})=>({value:p.id,label:p.title+" · "+new Intl.NumberFormat("fa-IR").format(Number(p.payload?.amount_toman??0))+" تومان"}))
};
return <AdminShell activeSection={config.title}><WorkspaceManager config={config} records={(records.data??[]) as WorkspaceRecord[]} fieldOptions={fieldOptions} fieldOptions={fieldOptions} canRead={canRead} canCreate={!create.error&&create.data===true} canUpdate={!update.error&&update.data===true} canDelete={config.allowDelete&&!remove.error&&remove.data===true} loadError={canRead&&records.error?"بارگذاری اطلاعات انجام نشد؛ Migration این بخش هنوز روی پایگاه داده اجرا نشده یا دسترسی خواندن وجود ندارد.":null}/></AdminShell>;
}
