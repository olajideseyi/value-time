"use client";

import {useCallback,useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {Activity,ArrowDownToLine,ArrowUpRight,BarChart3,CalendarDays,Clock3,Menu,RefreshCw,Search,ShieldCheck,Users,UserPlus,ChartNoAxesCombined,ShieldAlert,ShieldCheck as ShieldCheckIcon} from "lucide-react";
import {WorkspaceSidebar} from "@/components/workspace-sidebar";
import {supabase} from "@/lib/supabase";

type AdminData={
 generated_at:string;
 stats:{total_users:number;registered_today:number;registered_7d:number;registered_30d:number;active_today:number;active_7d:number;active_30d:number;tracked_events_30d:number};
 daily_active:{date:string;active_users:number}[];
 top_features:{route:string;views:number;actions:number}[];
 users:{id:string;masked_email:string;created_at:string;last_sign_in_at:string|null;last_activity_at:string|null;confirmed_at:string|null;workspaces:string[];setup_complete:boolean;status:string}[];
 recent_activity:{id:string;user_id:string;route:string;event_name:string;created_at:string}[];
 audit_logs:{id:string;action:string;reason:string;created_at:string;actor_label:string;target_label:string}[];
};
const number=(value:number)=>new Intl.NumberFormat("en-NG").format(value||0);
const date=(value:string|null)=>value?new Date(value).toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"}):"Never";
const time=(value:string)=>new Date(value).toLocaleString("en-NG",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const labels:Record<string,string>={"/":"Overview","/work":"Business overview","/projects":"Projects","/clients":"Clients","/meetings":"Meetings","/team":"Team workspace","/reports":"Reports","/workload":"Workload","/tasks":"Tasks","/timetable":"Calendar & schedule","/planner":"Daily planner","/focus":"Focus & insights","/reminders":"Alarms & reminders","/courses":"Courses","/assignments":"Assignments","/exams":"Exams","/notes":"Notes","/settings":"Settings"};

export default function SuperAdminPage(){
 const router=useRouter();
 const [mobileNav,setMobileNav]=useState(false);
 const [data,setData]=useState<AdminData|null>(null);
 const [loading,setLoading]=useState(true);
 const [refreshing,setRefreshing]=useState(false);
 const [error,setError]=useState("");
 const [query,setQuery]=useState("");
 const [range,setRange]=useState<"7"|"30">("30");
 const [accountAction,setAccountAction]=useState<string|null>(null);
 const [exporting,setExporting]=useState(false);
 const [actionError,setActionError]=useState("");
 const load=useCallback(async()=>{
  if(!supabase){setError("Platform connection is unavailable.");setLoading(false);return;}
  setRefreshing(true);setError("");
  const {data:result,error:invokeError}=await supabase.functions.invoke("admin-analytics",{body:{}});
  if(invokeError){setError(invokeError.message||"Unable to load Super Admin analytics.");setData(null);}
  else if(result?.error){setError(result.error);setData(null);}
  else setData(result as AdminData);
  setLoading(false);setRefreshing(false);
 },[]);
 useEffect(()=>{
  let live=true;
  (async()=>{const {data:{user}}=await supabase!.auth.getUser();if(!live)return;if((user?.email||"").toLowerCase()!=="olajideseyi7465@gmail.com"){router.replace("/");return;}await load();})();
  return()=>{live=false};
 },[load,router]);
 const filteredUsers=useMemo(()=>data?.users.filter(user=>user.masked_email.toLowerCase().includes(query.toLowerCase()))||[],[data,query]);
 const maxActive=Math.max(1,...(data?.daily_active.slice(range==="7"?-7:-30).map(item=>item.active_users)||[0]));
 const manageAccount=async(user:{id:string;masked_email:string;status:string},action:"suspend"|"restore")=>{
  const reason=window.prompt(action==="suspend"?"Why are you suspending this account?":"Reason for restoring this account?","");
  if(reason===null)return;
  if(action==="suspend"&&!window.confirm("Suspend "+user.masked_email+"? They will no longer be able to sign in."))return;
  setAccountAction(user.id);setActionError("");
  const {data:result,error:invokeError}=await supabase!.functions.invoke("admin-user-management",{body:{action,user_id:user.id,reason}});
  setAccountAction(null);
  if(invokeError||result?.error){setActionError(result?.error||invokeError?.message||"Account action failed.");return;}
  await load();
 };
 const exportUsers=async()=>{
  if(!data)return;
  setExporting(true);setActionError("");
  const {data:result,error:invokeError}=await supabase!.functions.invoke("admin-user-export",{body:{user_ids:filteredUsers.map(user=>user.id)}});
  setExporting(false);
  if(invokeError||result?.error){setActionError(result?.error||invokeError?.message||"Unable to prepare the account export.");return;}
  const exported=result?.users;
  if(!Array.isArray(exported)){setActionError("The account export returned an invalid response.");return;}
  const rows=[["Email","Registered","Last sign in","Confirmed","Workspaces","Status"],...exported.map((user:any)=>[user.email,user.created_at,user.last_sign_in_at||"",user.confirmed_at?"Yes":"No",(user.workspaces||[]).join("; "),user.status])];
  const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(",")).join(String.fromCharCode(10));
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const anchor=document.createElement("a");anchor.href=url;anchor.download="valuetime-users-private-export.csv";anchor.click();URL.revokeObjectURL(url);
 };
 const cards=data?[{label:"TOTAL MEMBERS",value:data.stats.total_users,detail:"All registered accounts",icon:Users},{label:"ACTIVE TODAY",value:data.stats.active_today,detail:"Recorded platform visits",icon:Activity},{label:"NEW THIS WEEK",value:data.stats.registered_7d,detail:"Registrations in 7 days",icon:UserPlus},{label:"ACTIVE THIS MONTH",value:data.stats.active_30d,detail:"Active in last 30 days",icon:ChartNoAxesCombined},{label:"NEW TODAY",value:data.stats.registered_today,detail:"Registrations today",icon:CalendarDays},{label:"NEW THIS MONTH",value:data.stats.registered_30d,detail:"Registrations in 30 days",icon:BarChart3},{label:"ACTIVE THIS WEEK",value:data.stats.active_7d,detail:"Recorded visits in 7 days",icon:Clock3},{label:"FEATURE EVENTS",value:data.stats.tracked_events_30d,detail:"Tracked page views in 30 days",icon:ArrowUpRight}]:[];
 return <div className="app-shell"><WorkspaceSidebar displayName="Super Admin" mobileOpen={mobileNav} onClose={()=>setMobileNav(false)}/><main className="main-area"><header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><div className="breadcrumb">Value Time <span>/</span><strong>Super Admin</strong></div></div><div className="topbar-actions"><span className="admin-secure-label"><ShieldCheck size={14}/> OWNER ACCESS</span><button className="icon-button admin-refresh" onClick={()=>void load()} disabled={refreshing} aria-label="Refresh analytics"><RefreshCw size={16} className={refreshing?"spin":""}/></button></div></header>
 <div className="content-wrap admin-content">
  <div className="admin-heading"><div><span className="eyebrow muted">PLATFORM CONTROL CENTRE</span><h1>Super Admin</h1><p>Monitor growth, member engagement and how Value Time is being used.</p></div><button className="secondary-button" onClick={()=>void exportUsers()} disabled={!data}><ArrowDownToLine size={15}/> Download private member export</button></div>
  {error&&<div className="admin-error">{error}<button onClick={()=>void load()}>Try again</button></div>}
  {loading?<div className="section-panel admin-loading">Loading secure platform analytics…</div>:data&&<>
   <div className="admin-meta-row"><span><span className="admin-live-dot"/> Analytics connected</span><small>Updated {time(data.generated_at)}</small></div>
   <section className="admin-stat-grid">{cards.map(card=><article className="admin-stat-card" key={card.label}><div className="admin-stat-top"><span>{card.label}</span><card.icon size={17}/></div><strong>{number(card.value)}</strong><small>{card.detail}</small></article>)}</section>
   <div className="admin-analytics-grid">
    <section className="section-panel admin-chart-panel"><div className="admin-panel-heading"><div><span className="eyebrow muted">ENGAGEMENT</span><h2>Daily active members</h2><p>Unique accounts with a recorded page visit.</p></div><div className="admin-range-toggle"><button className={range==="7"?"active":""} onClick={()=>setRange("7")}>7 days</button><button className={range==="30"?"active":""} onClick={()=>setRange("30")}>30 days</button></div></div>
     <div className="admin-bars">{data.daily_active.slice(range==="7"?-7:-30).map(item=><div className="admin-bar-column" key={item.date} title={item.date+": "+item.active_users+" active members"}><div className="admin-bar-track"><div className="admin-bar" style={{height:Math.max(item.active_users?5:2,(item.active_users/maxActive)*100)+"%"}}/></div><small>{new Date(item.date+"T12:00:00").toLocaleDateString("en-NG",{day:"numeric",month:range==="7"?"short":undefined})}</small></div>)}</div>
    </section>
    <section className="section-panel admin-features-panel"><div className="admin-panel-heading"><div><span className="eyebrow muted">PRODUCT ADOPTION</span><h2>Most visited areas</h2><p>Page views recorded over the last 30 days.</p></div></div>
     {data.top_features.length?data.top_features.map((feature,index)=><div className="admin-feature-row" key={feature.route}><span className="admin-feature-rank">{index+1}</span><span className="admin-feature-name">{labels[feature.route]||feature.route}</span><strong>{number(feature.views)} visits · {number(feature.actions)} actions</strong></div>):<div className="admin-empty">No feature visits recorded yet. Usage will appear as members navigate the app.</div>}
    </section>
   </div>
   <section className="section-panel admin-members-panel"><div className="admin-panel-heading admin-members-heading"><div><span className="eyebrow muted">MEMBER MANAGEMENT</span><h2>Registered members</h2><p>Account registration, sign-in activity and selected workspaces.</p></div><label className="admin-search"><Search size={15}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search masked email"/></label></div>
    {actionError&&<div className="admin-error">{actionError}<button onClick={()=>setActionError("")}>Dismiss</button></div>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>MEMBER</th><th>REGISTERED</th><th>LAST ACTIVITY</th><th>EMAIL STATUS</th><th>WORKSPACES</th><th>STATUS</th><th>ACCOUNT ACTION</th></tr></thead><tbody>{filteredUsers.map(user=><tr key={user.id}><td><strong>{user.masked_email}</strong><small>Member ID · {user.id.slice(0,8)}…</small></td><td>{date(user.created_at)}</td><td>{date(user.last_activity_at)}</td><td><span className={user.confirmed_at?"admin-confirmed":"admin-unconfirmed"}>{user.confirmed_at?"Confirmed":"Pending"}</span></td><td><div className="admin-workspace-tags">{user.workspaces.length?user.workspaces.map(workspace=><span key={workspace}>{workspace}</span>):<span>Not selected</span>}</div></td><td><span className={"admin-status "+user.status}>{user.status}</span></td><td>{user.status==="suspended"?<button className="admin-account-action restore" disabled={accountAction===user.id} onClick={()=>void manageAccount(user,"restore")}><ShieldCheckIcon size={13}/> Restore</button>:<button className="admin-account-action suspend" disabled={accountAction===user.id} onClick={()=>void manageAccount(user,"suspend")}><ShieldAlert size={13}/> Suspend</button>}</td></tr>)}</tbody></table>{!filteredUsers.length&&<div className="admin-empty">No members match your search.</div>}</div><div className="admin-table-footer">Showing {filteredUsers.length} of {data.users.length} accounts. Last activity uses tracked page visits, falling back to last sign-in when no recent visit is recorded. Member list currently displays up to 500 newest accounts.</div>
   </section>
   <section className="section-panel admin-activity-panel"><div className="admin-panel-heading"><div><span className="eyebrow muted">LIVE PRODUCT SIGNALS</span><h2>Recent member activity</h2><p>Recent pages visited by signed-in members.</p></div></div>{data.recent_activity.length?data.recent_activity.slice(0,12).map(item=><div className="admin-activity-row" key={item.id}><span className="admin-activity-icon"><Activity size={15}/></span><span><strong>Member · {item.user_id.slice(0,8)}…</strong><small>{item.event_name==="feature_action"?"Successful action · ":"Visited · "}{labels[item.route]||item.route}</small></span><time>{time(item.created_at)}</time></div>):<div className="admin-empty">No member activity has been recorded yet.</div>}</section>
   <section className="section-panel admin-activity-panel"><div className="admin-panel-heading"><div><span className="eyebrow muted">ADMINISTRATIVE AUDIT</span><h2>Account management history</h2><p>Records of member suspensions and restorations.</p></div></div>{data.audit_logs.length?data.audit_logs.map(item=><div className="admin-activity-row" key={item.id}><span className="admin-activity-icon"><ShieldCheck size={15}/></span><span><strong>{item.action==="suspend_user"?"Account suspended":"Account restored"}</strong><small>Target · {item.target_label} · By {item.actor_label}{item.reason?" · "+item.reason:""}</small></span><time>{time(item.created_at)}</time></div>):<div className="admin-empty">No account-management actions have been recorded.</div>}</section>
  </>}
 </div></main></div>;
}
