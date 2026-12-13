"use client";

import {useState} from "react";
import {BriefcaseBusiness,UserRound,GraduationCap,Target,ArrowRight,Check} from "lucide-react";
import {supabase} from "@/lib/supabase";

const workspaceOrder=["business","professional","personal","study"];
const choices=[
 {id:"business",title:"Business",description:"Run operations, manage clients, projects, teams and reporting.",icon:BriefcaseBusiness},
 {id:"professional",title:"Work & professional",description:"Organise responsibilities, projects, meetings and deliverables.",icon:UserRound},
 {id:"study",title:"Study & learning",description:"Manage classes, courses, assignments, exams and resources.",icon:GraduationCap},
 {id:"personal",title:"Personal productivity",description:"Plan your days, tasks, routines, reminders and goals.",icon:Target}
];

export function WorkspaceOnboarding({onComplete}:{onComplete:()=>void}){
 const [selected,setSelected]=useState<string[]>([]);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 function toggle(id:string){setSelected(current=>current.includes(id)?current.filter(item=>item!==id):[...current,id]);}
 async function save(){
  if(!supabase||!selected.length)return;
  setSaving(true);setError("");
  const {data:{user},error:readError}=await supabase.auth.getUser();
  if(readError||!user){setError(readError?.message||"Please sign in again.");setSaving(false);return;}
  const {error:updateError}=await supabase.auth.updateUser({data:{...user.user_metadata,workspace_preferences:selected.slice().sort((a,b)=>workspaceOrder.indexOf(a)-workspaceOrder.indexOf(b)),workspace_setup_complete:true}});
  if(updateError){setError(updateError.message);setSaving(false);return;}
  onComplete();setSaving(false);
 }
 return <main className="workspace-onboarding"><section className="workspace-onboarding-panel">
  <span className="eyebrow muted">LET'S SET UP YOUR SPACE</span>
  <h1>What will you use Value Time for?</h1>
  <p>Choose the areas that matter to you. We'll organise your dashboard and navigation around your choices. You can change them later.</p>
  <div className="workspace-choice-grid">{choices.map(choice=>{const Icon=choice.icon;const active=selected.includes(choice.id);return <button type="button" key={choice.id} className={"workspace-choice"+(active?" selected":"")} aria-pressed={active} onClick={()=>toggle(choice.id)}><span className="workspace-choice-icon"><Icon size={21}/></span><span className="workspace-choice-copy"><strong>{choice.title}</strong><small>{choice.description}</small></span><span className="workspace-choice-check">{active?<Check size={16}/>:null}</span></button>})}</div>
  {error&&<p className="form-error">{error}</p>}
  <button type="button" className="primary-button full-button" disabled={!selected.length||saving} onClick={save}>{saving?"Setting up your workspace…":"Continue to my workspace"}<ArrowRight size={17}/></button>
  <small className="workspace-onboarding-note">Select more than one if you use Value Time for different parts of your life.</small>
 </section></main>;
}
