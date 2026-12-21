"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, Circle, Clock3, Minus, Plus, Target } from "lucide-react";
import { setLearningPathProgress } from "@/app/my-learning/actions";
import styles from "./student-learning.module.css";

type Node = {
  id: string; parent_id: string | null; title: string; description: string | null;
  node_type: string; completion_mode: "checkbox" | "count" | null; target_count: number | null;
  unit_label: string | null; estimated_minutes: number | null; position: number;
  learning_path_progress?: { is_completed: boolean; completed_count: number; student_id: string }[];
};
type Path = { id: string; title: string; description: string | null; category: string; starts_on: string | null; ends_on: string | null; learning_path_nodes: Node[] };
type Progress = { is_completed: boolean; completed_count: number };

const groups = ["chapter", "section"];
const labels: Record<string,string> = {chapter:"فصل",section:"بخش",video:"ویدئو",lesson:"درس",task:"فعالیت",practice:"تمرین",reading:"مطالعه",project:"پروژه",milestone:"مرحله"};
const fa = (n:number) => n.toLocaleString("fa-IR");

function dateLabel(value: string) {
  const [y,m,d] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("fa-IR",{year:"numeric",month:"short",day:"numeric"}).format(new Date(y,m-1,d));
}

function buildInitial(nodes: Node[]) {
  const state: Record<string,Progress> = {};
  for (const node of nodes) {
    const row = node.learning_path_progress?.[0];
    state[node.id] = { is_completed: Boolean(row?.is_completed), completed_count: row?.completed_count ?? 0 };
  }
  return state;
}

export default function StudentLearning({ paths, readOnly = false }: { paths: Path[]; readOnly?: boolean }) {
  const router = useRouter();
  const [progressByPath,setProgressByPath] = useState<Record<string,Record<string,Progress>>>(() =>
    Object.fromEntries(paths.map(path=>[path.id,buildInitial(path.learning_path_nodes ?? [])]))
  );
  const [pendingId,setPendingId] = useState("");
  const [error,setError] = useState("");
  const [pending,startTransition] = useTransition();

  function update(pathId:string,node:Node,next:Progress) {
    setError("");
    setPendingId(node.id);
    startTransition(async()=>{
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const result=await setLearningPathProgress({nodeId:node.id,completed:next.is_completed,completedCount:next.completed_count,timezone});
      setPendingId("");
      if(!result.success){setError(result.error ?? "ذخیره پیشرفت انجام نشد.");return;}
      setProgressByPath(current=>({...current,[pathId]:{...current[pathId],[node.id]:next}}));
      router.refresh();
    });
  }

  function renderNode(path:Path,parentId:string|null,depth=0):ReactNode {
    const children=(path.learning_path_nodes ?? []).filter(node=>node.parent_id===parentId).sort((a,b)=>a.position-b.position);
    if(!children.length)return null;
    return children.map((node,nodeIndex)=>{
      const descendants=(path.learning_path_nodes ?? []).filter(item=>item.parent_id===node.id);
      const state=progressByPath[path.id]?.[node.id] ?? {is_completed:false,completed_count:0};
      const isGroup=groups.includes(node.node_type) || descendants.length>0;
      if(isGroup){
        const childIds=new Set<string>();
        const collect=(id:string)=>{for(const item of path.learning_path_nodes ?? [])if(item.parent_id===id){childIds.add(item.id);collect(item.id);}};
        collect(node.id);
        const leafNodes=(path.learning_path_nodes ?? []).filter(item=>childIds.has(item.id)&&!groups.includes(item.node_type)&&!(path.learning_path_nodes ?? []).some(child=>child.parent_id===item.id));
        const finished=leafNodes.reduce((sum,item)=>sum+(progressByPath[path.id]?.[item.id]?.is_completed?1:0),0);
        return <div className={styles.treeNode} key={node.id}>
          <details className={styles.group} open={depth===0}>
            <summary className={styles.groupSummary} style={{paddingInlineStart:depth*14}}>
              <span className={styles.groupNumber}>{fa(nodeIndex + 1)}</span>
              <span className={styles.groupGlyph}><BookOpen size={15}/></span>
              <span className={styles.groupTitle}>{node.title}</span>
              <span className={styles.groupCount}>{fa(finished)} / {fa(leafNodes.length)}</span>
              <ChevronDown size={15} className={styles.chevron}/>
            </summary>
            <div className={styles.children}>{renderNode(path,node.id,depth+1)}</div>
          </details>
        </div>;
      }

      const isCount=node.completion_mode==="count";
      const busy=pending && pendingId===node.id;
      return <div className={styles.treeNode} key={node.id}>
        <article className={`${styles.activity} ${state.is_completed?styles.completed:""}`}>
          <span className={styles.activityNumber}>{fa(nodeIndex + 1)}</span>
          <div className={styles.activityIcon}>{state.is_completed?<Check size={15}/>:<Circle size={14}/>}</div>
          <div className={styles.activityMain}>
            <div className={styles.activityHeading}><span className={styles.typeLabel}>{labels[node.node_type] ?? "فعالیت"}</span><strong>{node.title}</strong></div>
            {node.description && <p>{node.description}</p>}
            <div className={styles.activityMeta}>{node.estimated_minutes ? <span><Clock3 size={11}/>{fa(node.estimated_minutes)} دقیقه</span>:null}{isCount?<span>{fa(state.completed_count)} از {fa(node.target_count ?? 0)} {node.unit_label}</span>:null}</div>
            {isCount && <div className={styles.countTrack}><i style={{width:`${Math.min(100,(state.completed_count/(node.target_count||1))*100)}%`}}/></div>}
          </div>
          {readOnly ? <span className={styles.previewState}>{isCount ? (state.completed_count >= (node.target_count ?? 0) ? "تکمیل‌شده" : state.completed_count > 0 ? "در حال انجام" : "شروع‌نشده") : state.is_completed ? "تکمیل‌شده" : "شروع‌نشده"}</span> : isCount ? <div className={styles.countControls}>
            <button type="button" disabled={busy||state.completed_count<=0} onClick={()=>update(path.id,node,{completed_count:Math.max(0,state.completed_count-1),is_completed:false})} aria-label="کاهش پیشرفت"><Minus size={14}/></button>
            <span>{fa(state.completed_count)}</span>
            <button type="button" disabled={busy||state.completed_count>=(node.target_count??0)} onClick={()=>update(path.id,node,{completed_count:Math.min(node.target_count??0,state.completed_count+1),is_completed:state.completed_count+1>=(node.target_count??0)})} aria-label="افزایش پیشرفت"><Plus size={14}/></button>
          </div> : <button type="button" className={styles.checkButton} aria-pressed={state.is_completed} disabled={busy} onClick={()=>update(path.id,node,{is_completed:!state.is_completed,completed_count:state.is_completed?0:1})}>{busy?"...":state.is_completed?"تکمیل شد":"انجام شد"}</button>}
        </article>
      </div>;
    });
  }

  const pathStats=useMemo(()=>Object.fromEntries(paths.map(path=>{
    const leaves=(path.learning_path_nodes??[]).filter(node=>!groups.includes(node.node_type)&&!(path.learning_path_nodes??[]).some(child=>child.parent_id===node.id));
    let total=0,done=0;
    for(const node of leaves){const state=progressByPath[path.id]?.[node.id]??{is_completed:false,completed_count:0};if(node.completion_mode==="count"){total+=node.target_count??0;done+=Math.min(state.completed_count,node.target_count??0);}else{total++;done+=state.is_completed?1:0;}}
    return [path.id,{total,done,percent:total?Math.round(done/total*100):0,activities:leaves.length}];
  })),[paths,progressByPath]);

  return <div className={styles.page}>
    <div className={styles.roadmapHeading}>
      <div><span>LEARNING PLAN</span><h2>Course Roadmap</h2><p>مسیر دوره‌ها و زمان‌بندی پیشرفت شما</p></div>
      <BookOpen size={21}/>
    </div>
    {error && <div className={styles.error} role="alert">{error}</div>}
    {paths.length ? paths.map((path,index)=>{
      const stats=pathStats[path.id]??{total:0,done:0,percent:0,activities:0};
      return <section className={styles.pathCard} key={path.id} data-path-index={index}>
        <div className={styles.pathHeader}>
          <div className={styles.pathIcon}><Target size={18}/></div>
          <div className={styles.pathTitle}><span>{({academic:"هدف درسی",skill:"کسب مهارت",professional:"مهارت شغلی",personal:"هدف شخصی"} as Record<string,string>)[path.category]??"مسیر یادگیری"}</span><h2>{path.title}</h2>{path.description&&<p>{path.description}</p>}</div>
        </div>
        <div className={styles.stats}>
          <div><strong>{fa(stats.percent)}٪</strong><span>پیشرفت کل</span></div>
          <div><strong>{fa(stats.done)} / {fa(stats.total)}</strong><span>واحد تکمیل‌شده</span></div>
          <div><strong>{fa(stats.activities)}</strong><span>فعالیت</span></div>
        </div>
        <div className={styles.progressTrack} role="progressbar" aria-label={`پیشرفت ${path.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={stats.percent}><i style={{width:`${stats.percent}%`}}/></div>
        {(path.starts_on||path.ends_on)&&<div className={styles.dates}>{path.starts_on&&<span>شروع: {dateLabel(path.starts_on)}</span>}{path.ends_on&&<span className={styles.deadline}>پایان دوره: <strong>{dateLabel(path.ends_on)}</strong></span>}</div>}
        <div className={styles.treeHeading}><div><span className={styles.treeKicker}>ROADMAP STRUCTURE</span><h3>نقشه درختی مسیر</h3></div><span>{readOnly ? "پیش‌نمایش مدیریتی · فقط مشاهده" : "هر گره، یک فعالیت مستقل"}</span></div>
        <div className={styles.tree}>
          <div className={styles.treeRoot}>
            <span className={styles.rootIcon}><Target size={17}/></span>
            <div className={styles.rootCopy}>
              <span>LEARNING ROUTE / مسیر اصلی</span>
              <strong>{path.title}</strong>
              <small>{fa(stats.activities)} گام آموزشی در این مسیر</small>
            </div>
            <div className={styles.rootProgress}>
              <strong>{fa(stats.percent)}٪</strong>
              <span>تکمیل مسیر</span>
            </div>
          </div>
          <div className={styles.treeBranches}>{renderNode(path,null)}</div>
        </div>
      </section>;
    }):<section className={styles.empty}><BookOpen size={30}/><h2>هنوز هدفی برای شما تعریف نشده است</h2><p>پس از اختصاص و انتشار هدف توسط مدیریت، مسیر یادگیری شما در این صفحه نمایش داده می‌شود.</p></section>}
  </div>;
}
