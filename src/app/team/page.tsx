"use client";
import {useCallback,useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {Menu,Users,UserPlus,Clock3,ShieldCheck,Trash2,RefreshCw,ArrowRight,Activity,Eye,EyeOff} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {WorkspaceSidebar} from "@/components/workspace-sidebar";

const maskTeamEmail=(value:string)=>{const [local,domain]=value.split("@");if(!local||!domain)return "Private";return local.length<3?local[0]+"•••@"+domain:local.slice(0,2)+"••••@"+domain;};

export default function TeamWorkspace(){
 const router=useRouter();
 const [mobileNav,setMobileNav]=useState(false),[uid,setUid]=useState(""),[email,setEmail]=useState(""),[name,setName]=useState("there");
 const [projects,setProjects]=useState<any[]>([]),[members,setMembers]=useState<any[]>([]),[sent,setSent]=useState<any[]>([]),[incoming,setIncoming]=useState<any[]>([]),[activity,setActivity]=useState<any[]>([]);
 const [projectId,setProjectId]=useState(""),[inviteEmail,setInviteEmail]=useState(""),[role,setRole]=useState("member"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[shareText,setShareText]=useState("");
 const [showPrivateEmails,setShowPrivateEmails]=useState(false);
 const refresh=useCallback(async()=>{
  if(!supabase)return;
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){router.replace("/");return;}const selected=session.user.user_metadata?.workspace_preferences;if(!Array.isArray(selected)||(!selected.includes("business")&&!selected.includes("professional"))){router.replace(selected?.includes("study")?"/":"/planner");return;}
  const userId=session.user.id,userEmail=(session.user.email||"").toLowerCase();
  setUid(userId);setEmail(userEmail);
  const [profile,projectResult,incomingResult,sentResult]=await Promise.all([
   supabase.from("profiles").select("display_name").eq("id",userId).maybeSingle(),
   supabase.from("projects").select("id,name,user_id,status,due_date").order("created_at",{ascending:false}),
   supabase.from("project_invitations").select("id,project_id,invited_email,role,status,expires_at,created_at").eq("invited_email",userEmail).eq("status","pending").order("created_at",{ascending:false}),
   supabase.from("project_invitations").select("id,project_id,invited_email,role,status,expires_at,created_at").eq("invited_by",userId).eq("status","pending").order("created_at",{ascending:false})
  ]);
  setName(profile.data?.display_name||session.user.email?.split("@")[0]||"there");
  const projectRows=projectResult.data||[];setProjects(projectRows);
  setIncoming(incomingResult.data||[]);setSent(sentResult.data||[]);
  const ids=projectRows.map(p=>p.id);
  if(ids.length){
   const [memberResult,activityResult]=await Promise.all([
    supabase.from("project_members").select("id,project_id,user_id,email,role,joined_at").in("project_id",ids).order("joined_at",{ascending:false}),
    supabase.from("project_activity").select("id,project_id,actor_email,event_type,message,created_at").in("project_id",ids).order("created_at",{ascending:false}).limit(30)
   ]);
   setMembers(memberResult.data||[]);setActivity(activityResult.data||[]);
  }else{setMembers([]);setActivity([]);}
 },[router]);
 useEffect(()=>{void refresh();},[refresh]);
 async function invite(e:FormEvent){
  e.preventDefault();if(!supabase)return;
  const target=inviteEmail.trim().toLowerCase();
  if(!projectId||!target){setError("Choose a project and enter an email address.");return;}
  if(target===email){setError("You cannot invite your own account.");return;}
  setBusy(true);setError("");setMessage("");
  const {data:createdInvitation,error:saveError}=await supabase.from("project_invitations").insert({project_id:projectId,invited_email:target,role,invited_by:uid}).select("id").single();
  if(saveError)setError(saveError.code==="23505"?"A pending invitation or existing membership already exists for this email on this project.":saveError.message);
  else{
   const projectLabel=projects.find(p=>p.id===projectId)?.name||"a Value Time project";
   const note="You have been invited to collaborate on "+projectLabel+" in Value Time. Sign in or create an account using "+target+", then open "+window.location.origin+"/team to review and accept the invitation. The invitation expires in 7 days.";
   setShareText(note);let emailSent=false,emailError="";
   try{
    const {data:{session}}=await supabase.auth.getSession();
    if(!session?.access_token)throw new Error("Your session expired. Please sign in again.");
    const workerUrl=process.env.NEXT_PUBLIC_REMINDER_WORKER_URL||"https://value-time-reminder-worker.olajideseyi7465.workers.dev";
    const response=await fetch(workerUrl+"/invite-email",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({invitationId:createdInvitation.id})});
    const result=await response.json() as {sent?:boolean;alreadySent?:boolean;error?:string};
    if(!response.ok||!result.sent)throw new Error(result.error||"The invitation email could not be sent.");
    emailSent=true;
   }catch(error){emailError=error instanceof Error?error.message:"The invitation email could not be sent.";}
   try{await navigator.clipboard.writeText(note);}catch{}
   if(emailSent)setMessage("Invitation created and email sent to "+target+". A backup invitation message has also been copied.");
   else setMessage("Invitation created, but the email was not sent: "+emailError+" You can still share the invitation message below.");
   setInviteEmail("");await refresh();
  }
  setBusy(false);
 }
 async function accept(id:string){
  if(!supabase)return;setBusy(true);setError("");setMessage("");
  const {error:acceptError}=await supabase.rpc("accept_project_invitation",{invitation_id:id});
  if(acceptError)setError(acceptError.message);else{setMessage("You have joined the project team.");await refresh();}
  setBusy(false);
 }
 async function revoke(id:string){
  if(!supabase||!window.confirm("Revoke this pending invitation?"))return;
  const {error:removeError}=await supabase.from("project_invitations").delete().eq("id",id);
  if(removeError)setError(removeError.message);else{setMessage("Invitation revoked.");await refresh();}
 }
 async function removeMember(member:any){
  if(!supabase||!window.confirm("Remove this collaborator from the project?"))return;
  const {error:removeError}=await supabase.from("project_members").delete().eq("id",member.id);
  if(removeError)setError(removeError.message);else{setMessage("Collaborator removed.");await refresh();}
 }
 const projectName=(id:string)=>projects.find(p=>p.id===id)?.name||"Project";
 const ownedProjects=projects.filter(p=>p.user_id===uid);
 const joinedProjects=projects.filter(p=>p.user_id!==uid&&members.some(member=>member.project_id===p.id&&member.user_id===uid));
 if(!uid)return <main className="loading-screen">Preparing your team workspace…</main>;
 return <main className="app-shell section-app-shell"><WorkspaceSidebar displayName={name} mobileOpen={mobileNav} onClose={()=>setMobileNav(false)}/><section className="main-area"><header className="section-topbar"><button className="mobile-menu icon-button" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><Link href="/work" className="back-link">Work hub</Link><span className="section-brand">VALUETIME · COLLABORATION</span></header><div className="section-content">
 <div className="section-heading"><div><span className="eyebrow muted">SHARED WORK</span><h1>Team workspace</h1><p>Invite collaborators to projects, manage access and follow shared work.</p></div><button type="button" className="secondary-button" onClick={()=>setShowPrivateEmails(value=>!value)}>{showPrivateEmails?<><EyeOff size={15}/> Hide private emails</>:<><Eye size={15}/> Reveal private emails</>}</button></div>
 {message&&<div className="section-message">{message}</div>}{error&&<div className="section-error">{error}</div>}{shareText&&<div className="team-share-note"><p>{shareText}</p><button className="secondary-button" onClick={async()=>{await navigator.clipboard.writeText(shareText);setMessage("Invitation message copied.");}}>Copy invitation message</button></div>}
 <div className="team-stat-grid"><div><span>MY PROJECTS</span><strong>{ownedProjects.length}</strong></div><div><span>JOINED PROJECTS</span><strong>{joinedProjects.length}</strong></div><div><span>TEAM MEMBERS</span><strong>{members.length}</strong></div><div><span>PENDING INVITES</span><strong>{sent.length}</strong></div></div>
 <section className="section-panel team-panel"><div className="team-panel-heading"><div><span className="eyebrow muted">PROJECT ACCESS</span><h2>Invite a collaborator</h2><p>Invite someone by the email address they use to sign in to Value Time.</p></div><UserPlus size={22}/></div>
 <form className="team-invite-form" onSubmit={invite}><label>Project<select required value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Choose a project</option>{ownedProjects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Collaborator email<input required type="email" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} placeholder="name@example.com"/></label><label>Access level<select value={role} onChange={e=>setRole(e.target.value)}><option value="member">Member · update assigned tasks</option><option value="viewer">Viewer · view project and tasks</option></select></label><button className="primary-button" disabled={busy||!ownedProjects.length}><UserPlus size={16}/>{busy?"Working…":"Create invitation"}</button></form>
 {!ownedProjects.length&&<p className="settings-help">Create a project first, then you can invite collaborators to it.</p>}
 </section>
 <div className="team-columns"><section className="section-panel team-panel"><div className="team-panel-heading"><div><span className="eyebrow muted">ACCESS MANAGEMENT</span><h2>Project collaborators</h2></div><Users size={21}/></div>
 {ownedProjects.map(project=><div className="team-project-block" key={project.id}><div className="team-project-title"><strong>{project.name}</strong><span>Owner</span></div>{members.filter(m=>m.project_id===project.id).length?members.filter(m=>m.project_id===project.id).map(member=><div className="team-member-row" key={member.id}><div className="team-avatar">{member.email.slice(0,1).toUpperCase()}</div><div><strong>{showPrivateEmails?member.email:maskTeamEmail(member.email)}</strong><small>{member.role==="viewer"?"Viewer":"Member"}</small></div><button className="icon-button" aria-label="Remove collaborator" onClick={()=>removeMember(member)}><Trash2 size={15}/></button></div>):<p className="team-empty">No collaborators yet.</p>}</div>)}
 {joinedProjects.length>0&&<div className="team-project-block"><strong>Projects shared with me</strong>{joinedProjects.map(p=><div className="team-member-row" key={p.id}><div className="team-avatar"><Users size={15}/></div><div><strong>{p.name}</strong><small>Shared project</small></div><Link href="/projects" className="team-open-link">Open <ArrowRight size={13}/></Link></div>)}</div>}
 </section>
 <section className="section-panel team-panel"><div className="team-panel-heading"><div><span className="eyebrow muted">INVITATION CENTRE</span><h2>Invitations</h2></div><Clock3 size={21}/></div>
 {incoming.length>0&&<><h3 className="team-subheading">Invitations for me</h3>{incoming.map(inv=><div className="team-invite-row" key={inv.id}><div><strong>{projectName(inv.project_id)}</strong><small>{showPrivateEmails?inv.invited_email:maskTeamEmail(inv.invited_email)} · {inv.role}</small><small>Expires {new Date(inv.expires_at).toLocaleDateString("en-NG")}</small></div><button className="primary-button" disabled={busy} onClick={()=>accept(inv.id)}>Accept</button></div>)}</>}
 <h3 className="team-subheading">Sent by me</h3>{sent.length?sent.map(inv=><div className="team-invite-row" key={inv.id}><div><strong>{projectName(inv.project_id)}</strong><small>{inv.invited_email} · {inv.role}</small><small>Expires {new Date(inv.expires_at).toLocaleDateString("en-NG")}</small></div><button className="secondary-button" onClick={()=>revoke(inv.id)}>Revoke</button></div>):<p className="team-empty">No pending invitations.</p>}
 {incoming.length===0&&<p className="team-empty">No invitations waiting for your account.</p>}
 </section></div>
 <section className="section-panel team-panel"><div className="team-panel-heading"><div><span className="eyebrow muted">RECENT CHANGES</span><h2>Project activity</h2></div><Activity size={21}/></div>
 {activity.length?activity.map(item=><div className="team-activity-row" key={item.id}><span className="team-activity-dot"/><div><strong>{item.message}</strong><small>{item.actor_email?(showPrivateEmails?item.actor_email:maskTeamEmail(item.actor_email)):"Team member"} · {projectName(item.project_id)} · {new Date(item.created_at).toLocaleString("en-NG")}</small></div></div>):<p className="team-empty">Project activity will appear here as work is updated.</p>}
 <button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={14}/> Refresh activity</button></section>
 <div className="section-footer">VALUE TIME · Work better, together.</div>
 </div></section></main>;
}
