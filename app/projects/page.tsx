export const dynamic = "force-dynamic";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import AdminShell from "@/components/layout/admin-shell";
import WorkspaceManager from "@/components/admin-workspace/workspace-manager";
import { workspaceModules,type WorkspaceModuleKey,type WorkspaceRecord } from "@/lib/admin-workspace";
import { createClient } from "@/lib/supabase/server";
export default async function ProjectsPage(){
const moduleKey:WorkspaceModuleKey="projects";const config=workspaceModules[moduleKey];const supabase=await createClient();
const [read,create,update,remove,enabled]=await Promise.all([supabase.rpc("has_permission",{required_permission:moduleKey+".read"}),supabase.rpc("has_permission",{required_permission:moduleKey+".create"}),supabase.rpc("has_permission",{required_permission:moduleKey+".update"}),supabase.rpc("has_permission",{required_permission:moduleKey+".delete"}),supabase.rpc("is_workspace_module_enabled",{p_module_key:moduleKey})]);
if(moduleKey!=="modules"&&(enabled.error||enabled.data!==true))redirect("/access-denied");
const canRead=!read.error&&read.data===true;const db=supabase as unknown as SupabaseClient;
const records=canRead?await db.from("admin_workspace_records").select("*").eq("module_key",moduleKey).order("sort_order",{ascending:true}).order("created_at",{ascending:false}).limit(500):{data:[],error:null};
return <AdminShell activeSection={config.title}><WorkspaceManager config={config} records={(records.data??[]) as WorkspaceRecord[]} canRead={canRead} canCreate={!create.error&&create.data===true} canUpdate={!update.error&&update.data===true} canDelete={config.allowDelete&&!remove.error&&remove.data===true} loadError={canRead&&records.error?"بارگذاری اطلاعات انجام نشد؛ Migration این بخش هنوز روی پایگاه داده اجرا نشده یا دسترسی خواندن وجود ندارد.":null}/></AdminShell>;
}
