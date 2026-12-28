"use client";

import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowRight,BriefcaseBusiness,Check,GraduationCap,Target,UserRound,Menu} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {WorkspaceSidebar} from "@/components/workspace-sidebar";

const workspaceOrder=["business","professional","personal","study"];
const choices=[
 {id:"business",title:"Business",description:"Clients, projects, teams, meetings and business reporting.",icon:BriefcaseBusiness},
 {id:"professional",title:"Work & professional",description:"Responsibilities, projects, meetings and deliverables.",icon:UserRound},
 {id:"personal",title:"Personal productivity",description:"Daily plans, tasks, routines, reminders and goals.",icon:Target},
 {id:"study",title:"Study & learning",description:"Classes, courses, assignments, exams and learning resources.",icon:GraduationCap}
];

export default function WorkspaceSettingsPage(){
 const router=useRouter();
 const [selected,setSelected]=useState<string[]>([]);
 const [name,setName]=useState("there");
 const [ready,setReady]=useState(false);
 const [mobileNav,setMobileNav]=useState(false);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [saved,setSaved]=useState(false);
 useEffect(()=>{let live=true;(async()=>{const {data:{user}}=await supabase!.auth.getUser();if(!live)return;if(!user){router.replace("/");return;}const prefs=user.user_metadata?.workspace_preferences;setSelected(Array.isArray(prefs)?prefs:[]);setName(user.user_metadata?.full_name||user.email?.split("@")[0]||"there");setReady(true);})();return()=>{live=false}},[router]);
 function toggle(id:string){setSaved(false);setSelected(current=>current.includes(id)?current.filter(item=>item!==id):[...current,id]);}
 async function save(){if(!supabase||!selected.length)return;setSaving(true);setError("");const {data:{user},error:readError}=await supabase.auth.getUser();if(readError||!user){setError(readError?.message||"Please sign in again.");setSaving(false);return;}const {error:updateError}=await supabase.auth.updateUser({data:{...user.user_metadata,workspace_preferences:selected.slice().sort((a,b)=>workspaceOrder.indexOf(a)-workspaceOrder.indexOf(b)),workspace_setup_complete:true}});if(updateError){setError(updateError.message);setSaving(false);return;}setSaved(true);setSaving(false);const primary=selected[0];router.push(primary==="business"||primary==="professional"?"/work":primary==="personal"?"/planner":"/");router.refresh();}
 if(!ready)return <main className="loading-screen">Loading workspace preferences…</main>;
 return <main className="app-shell section-app-shell"><WorkspaceSidebar displayName={name} mobileOpen={mobileNav} onClose={()=>setMobileNav(false)}/><section className="main-area"><header className="section-topbar"><button className="mobile-menu icon-button" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><button type="button" className="back-link" onClick={()=>router.back()}>← Back</button><span className="section-brand">VALUETIME · PREFERENCES</span></header><div className="section-content"><section className="workspace-onboarding-panel"><span className="eyebrow muted">YOUR VALUE TIME EXPERIENCE</span><h1>Choose the workspaces you need.</h1><p>Your choices control which areas appear in your navigation. You can change them whenever your needs change — including turning Study & Learning off without losing access to your other workspaces.</p><div className="workspace-choice-grid">{choices.map(choice=>{const Icon=choice.icon;const active=selected.includes(choice.id);return <button type="button" key={choice.id} className={"workspace-choice"+(active?" selected":"")} aria-pressed={active} onClick={()=>toggle(choice.id)}><span className="workspace-choice-icon"><Icon size={21}/></span><span className="workspace-choice-copy"><strong>{choice.title}</strong><small>{choice.description}</small></span><span className="workspace-choice-check">{active?<Check size={16}/>:null}</span></button>})}</div>{error&&<p className="form-error">{error}</p>}{saved&&<p className="form-success">Your workspace preferences have been saved.</p>}<button type="button" className="primary-button full-button" disabled={!selected.length||saving} onClick={()=>void save()}>{saving?"Saving preferences…":"Save and open my workspace"}<ArrowRight size={17}/></button><small className="workspace-onboarding-note">Choose one or several. Business and professional tools are listed first; Study & Learning is optional.</small></section><div className="section-footer">VALUE TIME · Your workspace can evolve with you.</div></div></section></main>;
}
