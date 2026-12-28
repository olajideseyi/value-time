"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
import {trackPageView} from "@/lib/usage-analytics";
import {AlarmClock,BookOpen,BriefcaseBusiness,CalendarDays,CheckCircle2,ClipboardList,FileText,LayoutDashboard,LogOut,Settings2,Target,X,Clock3,Users,Handshake,FolderKanban,ChartNoAxesCombined,UserPlus,SlidersHorizontal,Video} from "lucide-react";

type Props={displayName?:string;mobileOpen:boolean;onClose:()=>void;onSignOut?:()=>void};
const groups=[
  {label:"WORK & BUSINESS",items:[
  {href:"/work",label:"Business & work hub",icon:BriefcaseBusiness},
  {href:"/projects",label:"Projects",icon:FolderKanban},
  {href:"/clients",label:"Clients & contacts",icon:Users},
  {href:"/meetings",label:"Meetings & follow-ups",icon:Handshake},
  {href:"/team",label:"Team workspace",icon:UserPlus},
  {href:"/reports",label:"Reports & insights",icon:ChartNoAxesCombined},
  {href:"/workload",label:"Workload planning",icon:Clock3}
 ]},
 {label:"PLAN & ORGANISE",items:[
  {href:"/timetable",label:"Calendar & schedule",icon:CalendarDays},
  {href:"/tasks",label:"Tasks & to-dos",icon:CheckCircle2},
  {href:"/focus",label:"Focus & insights",icon:Target},
  {href:"/planner",label:"Daily planner",icon:CalendarDays},
  {href:"/reminders",label:"Alarms & reminders",icon:AlarmClock}
 ]},
 {label:"RECORD & REVIEW",items:[
  {href:"/recorder",label:"Recorder & meetings",icon:Video}
 ]},
 {label:"STUDY & LEARNING",items:[
  {href:"/exam-prep",label:"Exam Preparation Centre",icon:Target},
  {href:"/courses",label:"Courses & learning",icon:BookOpen},
  {href:"/assignments",label:"Assignments",icon:ClipboardList},
  {href:"/exams",label:"Exams & assessments",icon:CalendarDays},
  {href:"/notes",label:"Notes & resources",icon:FileText},
 ]},

];
export function WorkspaceSidebar({displayName="there",mobileOpen,onClose,onSignOut}:Props){
 const pathname=usePathname();
 const [workspacePreferences,setWorkspacePreferences]=useState<string[]>([]);
 const [isSuperAdmin,setIsSuperAdmin]=useState(false);
 useEffect(()=>{let live=true;supabase?.auth.getUser().then(({data})=>{if(!live)return;const value=data.user?.user_metadata?.workspace_preferences;setWorkspacePreferences(Array.isArray(value)?value:[]);setIsSuperAdmin((data.user?.email||"").toLowerCase()==="olajideseyi7465@gmail.com");});return()=>{live=false}},[]);
 const showStudy=workspacePreferences.includes("study");
 const showWork=workspacePreferences.includes("business")||workspacePreferences.includes("professional");
 const workspaceLabel=workspacePreferences.includes("business")?"Business workspace":workspacePreferences.includes("professional")?"Professional workspace":workspacePreferences.includes("study")?"Study workspace":"Personal workspace";
 const active=(href:string)=>href==="/" ? pathname==="/" : pathname===href || pathname.startsWith(href+"/");
 useEffect(()=>{void trackPageView(pathname)},[pathname]);
 return <>
  <aside className={mobileOpen?"sidebar open":"sidebar"} aria-label="Workspace navigation">
   <div className="brand sidebar-brand"><div className="brand-icon"><Clock3 size={21}/></div><span>value<span className="brand-light">time</span></span><button className="mobile-close" onClick={onClose} aria-label="Close navigation"><X size={18}/></button></div>
   <div className="workspace-label">YOUR WORKSPACE</div>
   <nav className="side-nav" aria-label="Main navigation">
    <Link className={"nav-link"+(active("/")?" active":"")} href="/" onClick={onClose}><LayoutDashboard size={18}/> Overview</Link>
    {isSuperAdmin&&<Link className={"nav-link"+(active("/super-admin")?" active":"")} href="/super-admin" onClick={onClose}><ChartNoAxesCombined size={18}/> Super Admin</Link>}
    {groups.filter(group=>(group.label==="PLAN & ORGANISE"&&workspacePreferences.length>0)||(group.label==="RECORD & REVIEW"&&(showWork||showStudy))||(group.label==="STUDY & LEARNING"&&showStudy)||(group.label==="WORK & BUSINESS"&&showWork)).map(group=><div className="nav-group" key={group.label}><span className="nav-group-label">{group.label}</span>{group.items.map(item=><Link key={item.href} className={"nav-link"+(active(item.href)?" active":"")} href={item.href} onClick={onClose}><item.icon size={18}/>{item.label}</Link>)}</div>)}
   </nav>
   <div className="sidebar-bottom">
    <Link className={"nav-link"+(active("/workspace-settings")?" active":"")} href="/workspace-settings" onClick={onClose}><SlidersHorizontal size={18}/> My workspaces</Link><a className={"nav-link settings-link"+(active("/settings")?" active":"")} href="/settings" onClick={onClose}><Settings2 size={18}/> Settings</a>
    <div className="sidebar-user"><div className="avatar">{displayName.slice(0,1).toUpperCase()}</div><div className="user-meta"><strong>{displayName}</strong><span>{workspaceLabel}</span></div>{onSignOut&&<button className="icon-button" onClick={onSignOut} aria-label="Sign out"><LogOut size={17}/></button>}</div>
   </div>
  </aside>
  {mobileOpen&&<button className="nav-backdrop" aria-label="Close navigation" onClick={onClose}/>}
 </>;
}
