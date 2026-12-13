"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {Menu,CalendarDays,CheckCircle2,FileText,BriefcaseBusiness,UserRound,Target,ArrowRight,Users,AlertTriangle,Clock3,Plus,TrendingUp} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {WorkspaceSidebar} from "@/components/workspace-sidebar";
export default function WorkHub(){
 const router=useRouter();const [mobileNav,setMobileNav]=useState(false);const [name,setName]=useState("there");const [ready,setReady]=useState(false);const [projects,setProjects]=useState<any[]>([]);const [tasks,setTasks]=useState<any[]>([]);const [clients,setClients]=useState<any[]>([]);const [meetings,setMeetings]=useState<any[]>([]);const [loadError,setLoadError]=useState("");
 useEffect(()=>{let live=true;(async()=>{const {data:{session}}=await supabase!.auth.getSession();if(!session){router.replace("/");return;}const [profile,p,t,c,m]=await Promise.all([supabase!.from("profiles").select("display_name").eq("id",session.user.id).maybeSingle(),supabase!.from("projects").select("id,name,status,priority,due_date,client_id,user_id").order("created_at",{ascending:false}),supabase!.from("tasks").select("id,title,status,priority,due_at,project_id,assigned_to,user_id").order("due_at",{ascending:true,nullsFirst:false}),supabase!.from("clients").select("id,name,company").eq("user_id",session.user.id),supabase!.from("meetings").select("id,title,status,starts_at,location").eq("user_id",session.user.id).order("starts_at",{ascending:true})]);if(live){const issue=p.error||t.error||c.error||m.error;if(issue)setLoadError(issue.message);setName(profile.data?.display_name||session.user.email?.split("@")[0]||"there");setProjects(p.data||[]);setTasks(t.data||[]);setClients(c.data||[]);setMeetings(m.data||[]);setReady(true);}})();return()=>{live=false}},[router]);
 if(!ready)return <main className="loading-screen">Preparing your workspace…</main>;
 const cards=[
  {title:"Projects",desc:"Plan delivery, track milestones, manage priorities and keep every project moving.",icon:BriefcaseBusiness,href:"/projects",label:"Open projects"},
  {title:"Clients & CRM",desc:"Keep client contacts, company details and relationship notes organised.",icon:UserRound,href:"/clients",label:"Manage clients"},
  {title:"Meetings & follow-ups",desc:"Schedule conversations, prepare agendas and keep follow-up actions visible.",icon:CalendarDays,href:"/meetings",label:"View meetings"},
  {title:"Tasks & assignments",desc:"Manage work items, deadlines, priorities and ownership in one place.",icon:CheckCircle2,href:"/tasks",label:"Manage tasks"},
  {title:"Team workspace",desc:"Invite collaborators, manage project access and coordinate shared work.",icon:Users,href:"/team",label:"Open team"},
  {title:"Workload planning",desc:"Review team capacity estimates, overdue work and upcoming commitments.",icon:Target,href:"/workload",label:"Review workload"},
  {title:"Reports & insights",desc:"Understand project progress, delivery status and operational performance.",icon:FileText,href:"/reports",label:"View reports"},
  {title:"Workspace settings",desc:"Manage your account, notification preferences and connected services.",icon:Target,href:"/settings",label:"Open settings"}
 ];
 return <main className="app-shell section-app-shell"><WorkspaceSidebar displayName={name} mobileOpen={mobileNav} onClose={()=>setMobileNav(false)}/><section className="main-area"><header className="section-topbar"><button className="mobile-menu icon-button" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><button type="button" className="back-link" onClick={()=>{if(typeof window!=="undefined"&&window.history.length>1&&document.referrer.startsWith(window.location.origin))router.back();else router.push("/");}}>← Back</button><span className="section-brand">VALUETIME · WORKSPACES</span></header><div className="section-content"><div className="section-heading"><div><span className="eyebrow muted">BUSINESS & OPERATIONS</span><h1>Business workspace</h1><p>Your operational tools, organised into clear work areas.</p></div></div><section className="business-welcome"><div><span className="eyebrow">BUSINESS OPERATIONS</span><h2>Good to see you, {name}.</h2><p>Here is what is happening across your workspace today.</p></div><Link href="/projects" className="primary-button"><Plus size={16}/> New project</Link></section>
 {loadError&&<div className="section-error">{loadError}</div>}
 <section className="business-kpi-grid">
  <Link href="/projects" className="business-kpi"><span><BriefcaseBusiness size={16}/> PROJECTS</span><strong>{projects.length}</strong><small>{projects.filter(x=>x.status==="active").length} active · {projects.filter(x=>x.status==="completed").length} completed</small></Link>
  <Link href="/tasks" className="business-kpi"><span><CheckCircle2 size={16}/> OPEN TASKS</span><strong>{tasks.filter(x=>!["completed","cancelled"].includes(x.status)).length}</strong><small>{tasks.filter(x=>x.status==="completed").length} completed</small></Link>
  <Link href="/clients" className="business-kpi"><span><Users size={16}/> CLIENTS</span><strong>{clients.length}</strong><small>Client relationships</small></Link>
  <Link href="/tasks" className="business-kpi"><span><AlertTriangle size={16}/> OVERDUE</span><strong>{tasks.filter(x=>!["completed","cancelled"].includes(x.status)&&x.due_at&&new Date(x.due_at)<new Date()).length}</strong><small>Tasks past their due date</small></Link>
 </section>
 <section className="business-dashboard-grid">
  <div className="section-panel business-dashboard-panel"><div className="team-panel-heading"><div><span className="eyebrow muted">DELIVERY</span><h2>Active projects</h2></div><Link href="/projects">View all <ArrowRight size={13}/></Link></div>
   {projects.filter(x=>!["completed","cancelled"].includes(x.status)).slice(0,5).map(project=><Link className="business-project-row" href="/projects" key={project.id}><span className="business-project-mark"><BriefcaseBusiness size={16}/></span><span><strong>{project.name}</strong><small>{(project.status||"planning").replaceAll("_"," ")} · {(project.priority||"medium")} priority</small></span><ArrowRight size={15}/></Link>)}
   {!projects.some(x=>!["completed","cancelled"].includes(x.status))&&<p className="team-empty">No active projects yet. Create a project to start tracking delivery.</p>}
  </div>
  <div className="section-panel business-dashboard-panel"><div className="team-panel-heading"><div><span className="eyebrow muted">UP NEXT</span><h2>Upcoming meetings</h2></div><Link href="/meetings">View calendar <ArrowRight size={13}/></Link></div>
   {meetings.filter(x=>x.status==="scheduled"&&new Date(x.starts_at)>=new Date()).slice(0,5).map(meeting=><div className="business-meeting-row" key={meeting.id}><span className="business-meeting-date"><strong>{new Date(meeting.starts_at).toLocaleDateString("en-NG",{day:"2-digit"})}</strong><small>{new Date(meeting.starts_at).toLocaleDateString("en-NG",{month:"short"})}</small></span><span><strong>{meeting.title}</strong><small><Clock3 size={12}/> {new Date(meeting.starts_at).toLocaleTimeString("en-NG",{hour:"2-digit",minute:"2-digit"})}{meeting.location?" · "+meeting.location:""}</small></span></div>)}
   {!meetings.some(x=>x.status==="scheduled"&&new Date(x.starts_at)>=new Date())&&<p className="team-empty">No upcoming meetings. Schedule your next client or team meeting.</p>}
  </div>
 </section>
 <section className="business-quick-links"><div><span className="eyebrow muted">WORK AREAS</span><h2>Manage your operations</h2></div><div className="work-hub-grid">{cards.map(card=><Link className="work-hub-card" href={card.href} key={card.title}><div className="work-hub-icon"><card.icon size={19}/></div><strong>{card.title}</strong><span>{card.desc}</span><em>{card.label} <ArrowRight size={12} style={{verticalAlign:"middle"}}/></em></Link>)}</div></section><div className="section-footer">VALUE TIME · Make every moment count.</div></div></section></main>;
}
