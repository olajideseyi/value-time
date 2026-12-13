"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {Menu,CalendarDays,CheckCircle2,AlarmClock,FileText,BriefcaseBusiness,GraduationCap,UserRound,Target,ArrowRight} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {WorkspaceSidebar} from "@/components/workspace-sidebar";
export default function WorkHub(){
 const router=useRouter();const [mobileNav,setMobileNav]=useState(false);const [name,setName]=useState("there");const [ready,setReady]=useState(false);
 useEffect(()=>{let live=true;(async()=>{const {data:{session}}=await supabase!.auth.getSession();if(!session){router.replace("/");return;}const {data}=await supabase!.from("profiles").select("display_name").eq("id",session.user.id).maybeSingle();if(live){setName(data?.display_name||session.user.email?.split("@")[0]||"there");setReady(true);}})();return()=>{live=false}},[router]);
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
 return <main className="app-shell section-app-shell"><WorkspaceSidebar displayName={name} mobileOpen={mobileNav} onClose={()=>setMobileNav(false)}/><section className="main-area"><header className="section-topbar"><button className="mobile-menu icon-button" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><button type="button" className="back-link" onClick={()=>{if(typeof window!=="undefined"&&window.history.length>1&&document.referrer.startsWith(window.location.origin))router.back();else router.push("/");}}>← Back</button><span className="section-brand">VALUETIME · WORKSPACES</span></header><div className="section-content"><div className="section-heading"><div><span className="eyebrow muted">BUSINESS & OPERATIONS</span><h1>Business workspace</h1><p>Your operational tools, organised into clear work areas.</p></div></div><section className="work-hub-intro"><span className="eyebrow">YOUR BUSINESS, IN ONE PLACE</span><h2>Run the work. See the progress.</h2><p>Manage delivery, client relationships, meetings, team responsibilities and performance from one connected workspace.</p></section><div className="work-hub-grid">{cards.map(card=><Link className="work-hub-card" href={card.href} key={card.title}><div className="work-hub-icon"><card.icon size={19}/></div><strong>{card.title}</strong><span>{card.desc}</span><em>{card.label} <ArrowRight size={12} style={{verticalAlign:"middle"}}/></em></Link>)}</div><div className="section-footer">VALUE TIME · Make every moment count.</div></div></section></main>;
}
