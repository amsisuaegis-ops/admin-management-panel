import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
type Banner={id:string;title:string;description:string|null;image_url:string|null;alt_text:string|null;target_url:string|null;position:string|null;cta_label:string|null};
export default async function PublishedBanners({position}:{position:string}){
  const supabase=await createClient();
  const db=supabase as unknown as SupabaseClient;
  const {data,error}=await db.rpc("get_published_workspace_banners",{p_position:position});
  if(error||!Array.isArray(data)||!data.length)return null;
  const banners=data as Banner[];
  return <section className="published-banners" aria-label="بنرهای منتشرشده">
    {banners.map((item)=><article className="published-banner" key={item.id}>
      {item.image_url&&<img src={item.image_url} alt={item.alt_text||item.title} loading="lazy"/>}
      <div className="published-banner-copy"><strong>{item.title}</strong>{item.description&&<p>{item.description}</p>}
      {item.target_url&&<a href={item.target_url} target="_blank" rel="noopener noreferrer">{item.cta_label||"مشاهده"}</a>}</div>
    </article>)}
  </section>;
}
