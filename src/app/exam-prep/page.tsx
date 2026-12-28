"use client";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {Bell,BookOpen,CalendarCheck,CalendarDays,Check,CheckCircle2,Clock3,Download,Flame,Menu,Pencil,RefreshCw,RotateCcw,Save,Sparkles,Target} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {WorkspaceSidebar} from "@/components/workspace-sidebar";

const written=[
 ["ACCT 311","Public Sector Accounting I","2027-02-19T09:00:00+01:00"],
 ["ACCT 317","Intermediate Financial Accounting and Reporting I","2027-02-22T13:30:00+01:00"],
 ["ACCT 319","Management Accounting I","2027-02-20T09:00:00+01:00"],
 ["ACCT 321","Cost Accounting","2027-02-23T13:30:00+01:00"],
 ["ACCT 323","Public Finance","2027-02-24T09:00:00+01:00"],
 ["ACCT 325","Forensic Accounting & Fraud Management I","2027-02-21T15:30:00+01:00"],
 ["ACCT 327","Research Methodology","2027-02-25T09:00:00+01:00"],
 ["ACCT 329","Corporate Management Information System","2027-02-26T15:30:00+01:00"]
] as const;
const cbt=[
 ["CBT 01","Computer-based examination — course details to be added"],
 ["CBT 02","Computer-based examination — course details to be added"],
 ["CBT 03","Computer-based examination — course details to be added"]
] as const;
const register=[...written.map(x=>({course_code:x[0],course_title:x[1],exam_date:x[2],kind:"Written"})),...cbt.map(x=>({course_code:x[0],course_title:x[1],exam_date:"",kind:"CBT"}))];
const days=[["Sun",0],["Mon",1],["Tue",2],["Wed",3],["Thu",4],["Fri",5],["Sat",6]] as const;
const defaultPreferences=()=>register.map((course,i)=>({course_code:course.course_code,course_title:course.course_title,enabled:true,preferred_start_time:["15:00","16:00","17:00","18:00","19:00"][i%5],duration_minutes:50,study_days:[i%7,(i+1)%7],session_type:"study"}));
const dateKey=(d:Date)=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const fmt=(v:string)=>new Date(v).toLocaleString("en-NG",{weekday:"short",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
const localTime=(v:string)=>new Date(v).toLocaleTimeString("en-NG",{hour:"2-digit",minute:"2-digit"});
const icsEscape=(v:string)=>v.replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");
const icsDate=(v:string)=>new Date(v).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
const VAPID_PUBLIC_KEY="BGaE34rSjkHec2lx_Xewd7ZDNalvLzRPtj_59t8-8uxoFII4yApwZH15muyBazGqN9sUtEUkQg-DPfDdlbs5SoQ";
function vapidBytes(value:string){const pad="=".repeat((4-value.length%4)%4);const raw=atob((value+pad).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(raw,c=>c.charCodeAt(0));}

export default function ExamPrepPage(){
 const router=useRouter();
 const [mobile,setMobile]=useState(false);const [name,setName]=useState("Student");const [uid,setUid]=useState("");const [loading,setLoading]=useState(true);const [isOwner,setIsOwner]=useState(false);
 const [saving,setSaving]=useState(false);const [notice,setNotice]=useState("");const [error,setError]=useState("");
 const [studyEndDate,setStudyEndDate]=useState("2027-02-26");const [coursePrefs,setCoursePrefs]=useState<any[]>(defaultPreferences());
 const [email,setEmail]=useState(true);const [reschedule,setReschedule]=useState(true);const [reminderMinutes,setReminderMinutes]=useState<number[]>([30,10]);
 const [sessions,setSessions]=useState<any[]>([]);const [view,setView]=useState<"week"|"all">("week");const [weekOffset,setWeekOffset]=useState(0);
 const [editing,setEditing]=useState<any|null>(null);const [editorOpen,setEditorOpen]=useState(false);
 const [draft,setDraft]=useState({course_code:"ACCT 311",course_title:"Public Sector Accounting I",scheduled_start:"",duration_minutes:50,session_type:"study"});
 const [courseProgress,setCourseProgress]=useState<Record<string,number>>({});const [emailDelivery,setEmailDelivery]=useState<any[]>([]);
 const [pushDeviceCount,setPushDeviceCount]=useState(0);const [deviceEnabled,setDeviceEnabled]=useState(false);const [pushBusy,setPushBusy]=useState(false);
 const [calendarConnected,setCalendarConnected]=useState(false);const [calendarBusy,setCalendarBusy]=useState(false);

 const load=useCallback(async()=>{
  if(!supabase)return;
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){router.replace("/");return;}
  const owner=(user.email||"").toLowerCase()==="olajideseyi7465@gmail.com";
  setIsOwner(owner);if(!owner){setLoading(false);return;}
  setUid(user.id);setName(user.user_metadata?.full_name||user.email?.split("@")[0]||"Student");
  const [plan,rows,mail,prefs,push,calendarStatus]=await Promise.all([
   supabase.from("exam_study_plans").select("*").eq("user_id",user.id).maybeSingle(),
   supabase.from("exam_study_sessions").select("*").eq("user_id",user.id).order("scheduled_start",{ascending:true}).limit(1000),
   supabase.from("exam_reminder_outbox").select("id,session_id,reminder_kind,scheduled_for,delivery_state,last_error,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(8),
   supabase.from("exam_course_preferences").select("*").eq("user_id",user.id),
   supabase.from("push_subscriptions").select("id,endpoint,user_agent,last_success_at").eq("user_id",user.id),
   supabase.functions.invoke("google-calendar",{body:{action:"status"}})
  ]);
  if(plan.data){setStudyEndDate(plan.data.study_end_date||"2027-02-26");setEmail(plan.data.email_enabled!==false);setReschedule(plan.data.smart_reschedule_enabled!==false);setReminderMinutes(plan.data.reminder_minutes||[30,10]);}
  const savedByCode=new Map((prefs.data||[]).map((x:any)=>[x.course_code,x]));
  setCoursePrefs(defaultPreferences().map(x=>{const saved:any=savedByCode.get(x.course_code);return saved?{...x,...saved,preferred_start_time:String(saved.preferred_start_time||x.preferred_start_time).slice(0,5)}:x;}));
  setSessions(rows.data||[]);setEmailDelivery(mail.data||[]);setPushDeviceCount(push.data?.length||0);setCalendarConnected(Boolean(calendarStatus.data?.connected));
  const {data:progress}=await supabase.from("exam_course_progress").select("course_code,readiness_score").eq("user_id",user.id);
  setCourseProgress(Object.fromEntries((progress||[]).map((x:any)=>[x.course_code,x.readiness_score])));
  if(typeof navigator!=="undefined"&&"serviceWorker"in navigator){try{const registration=await navigator.serviceWorker.ready;const current=await registration.pushManager.getSubscription();setDeviceEnabled(Boolean(current&&(push.data||[]).some((x:any)=>x.endpoint===current.endpoint)));}catch{setDeviceEnabled(false);}}
  setLoading(false);
 },[router]);
 useEffect(()=>{void load()},[load]);

 const completed=sessions.filter(x=>x.status==="completed").length;const total=sessions.length;const pct=total?Math.round(completed/total*100):0;
 const weekStart=useMemo(()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay()+weekOffset*7);return d;},[weekOffset]);
 const weekDates=useMemo(()=>Array.from({length:7},(_,i)=>{const d=new Date(weekStart);d.setDate(d.getDate()+i);return d;}),[weekStart]);
 const weekEnd=new Date(weekStart);weekEnd.setDate(weekEnd.getDate()+7);
 const weekSessions=sessions.filter(x=>new Date(x.scheduled_start)>=weekStart&&new Date(x.scheduled_start)<weekEnd);
 const examEndLabel=new Date(studyEndDate+"T12:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"long",year:"numeric"});

 function updateCoursePref(code:string,patch:any){setCoursePrefs(current=>current.map(x=>x.course_code===code?{...x,...patch}:x));}
 async function save(){
  if(!supabase||!uid)return;
  setError("");setNotice("");
  const enabled=coursePrefs.filter(x=>x.enabled);
  if(!enabled.length){setError("Enable at least one course before generating your study plan.");return;}
  if(!studyEndDate||studyEndDate<dateKey(new Date())){setError("Choose an end date that is today or later.");return;}
  if(coursePrefs.some(x=>x.enabled&&(!x.study_days?.length||!x.preferred_start_time||Number(x.duration_minutes)<15||Number(x.duration_minutes)>180))){setError("Each enabled course needs at least one study day, a start time and a duration between 15 and 180 minutes.");return;}
  const generated:any[]=[];const now=Date.now();const cursor=new Date(dateKey(new Date())+"T12:00:00");const finalDay=new Date(studyEndDate+"T12:00:00");
  for(const day=new Date(cursor);day<=finalDay;day.setDate(day.getDate()+1)){
   const key=dateKey(day);const weekday=day.getDay();
   for(const pref of enabled){
    if(!pref.study_days.includes(weekday))continue;
    const at=new Date(key+"T"+pref.preferred_start_time+":00+01:00");
    if(at.getTime()<=now+5*60000)continue;
    generated.push({user_id:uid,course_code:pref.course_code,course_title:pref.course_title,scheduled_start:at.toISOString(),duration_minutes:Number(pref.duration_minutes),session_type:pref.session_type,status:"planned",is_generated:true});
   }
  }
  if(!generated.length){setError("No upcoming sessions match the selected course days and end date. Extend the end date or choose more study days.");return;}
  generated.sort((a,b)=>new Date(a.scheduled_start).getTime()-new Date(b.scheduled_start).getTime());
  const latestEndByDay=new Map<string,number>();
  for(const item of generated){const day=new Date(item.scheduled_start).toLocaleDateString("en-CA",{timeZone:"Africa/Lagos"});const startAt=new Date(item.scheduled_start).getTime();if(startAt<(latestEndByDay.get(day)||0)){setError("Two course sessions overlap on "+day+". Adjust the course times before generating the plan.");return;}latestEndByDay.set(day,startAt+item.duration_minutes*60000);}
  setSaving(true);
  const planResult=await supabase.from("exam_study_plans").upsert({user_id:uid,daily_target_minutes:120,session_start_time:(enabled[0].preferred_start_time||"18:00")+":00",timezone:"Africa/Lagos",preferred_window:"flexible",study_days:[0,1,2,3,4,5,6],study_end_date:studyEndDate,email_enabled:email,smart_reschedule_enabled:reschedule,session_one_minutes:50,session_two_minutes:50,review_minutes:20,reminder_minutes:reminderMinutes},{onConflict:"user_id"});
  if(planResult.error){setSaving(false);setError(planResult.error.message);return;}
  const preferenceRows=coursePrefs.map(x=>({user_id:uid,course_code:x.course_code,course_title:x.course_title,enabled:x.enabled,preferred_start_time:x.preferred_start_time+":00",duration_minutes:Number(x.duration_minutes),study_days:x.study_days,session_type:x.session_type,updated_at:new Date().toISOString()}));
  const preferenceResult=await supabase.from("exam_course_preferences").upsert(preferenceRows,{onConflict:"user_id,course_code"});
  if(preferenceResult.error){setSaving(false);setError("Your plan settings could not be saved: "+preferenceResult.error.message);return;}
  const oldGenerated=await supabase.from("exam_study_sessions").select("id").eq("user_id",uid).eq("status","planned").eq("is_generated",true).gte("scheduled_start",new Date().toISOString());
  if(oldGenerated.error){setSaving(false);setError("Could not inspect the previous generated sessions: "+oldGenerated.error.message);return;}
  const oldIds=(oldGenerated.data||[]).map((x:any)=>x.id);
  if(oldIds.length){
   const [cancelled,disabled]=await Promise.all([
    supabase.from("reminders").update({status:"cancelled"}).eq("user_id",uid).eq("target_type","exam_study_session").in("target_id",oldIds).in("status",["pending","processing"]),
    supabase.from("schedule_entries").update({is_active:false,google_calendar_delete_pending:true}).eq("user_id",uid).in("exam_study_session_id",oldIds)
   ]);
   if(cancelled.error||disabled.error){setSaving(false);setError("Could not safely retire the previous study reminders or calendar events: "+(cancelled.error?.message||disabled.error?.message));return;}
  }
  const cleanup=await supabase.from("exam_study_sessions").delete().eq("user_id",uid).eq("status","planned").eq("is_generated",true).gte("scheduled_start",new Date().toISOString());
  if(cleanup.error){setSaving(false);setError("Your preferences were saved, but future generated sessions could not be refreshed: "+cleanup.error.message);return;}
  const inserted=generated.length?await supabase.from("exam_study_sessions").insert(generated).select("id,user_id,course_code,course_title,scheduled_start,duration_minutes,session_type,status"): {data:[],error:null};
  if(inserted.error){setSaving(false);setError("Your preferences were saved, but the study sessions could not be generated: "+inserted.error.message);return;}
  const mirrors=(inserted.data||[]).map((x:any)=>({user_id:uid,exam_study_session_id:x.id,title:"Study · "+x.course_code+" — "+x.course_title,description:"Exam Preparation Centre · "+x.session_type+" session",activity_type:"personal",starts_at:x.scheduled_start,ends_at:new Date(new Date(x.scheduled_start).getTime()+x.duration_minutes*60000).toISOString(),timezone:"Africa/Lagos",reminder_minutes:reminderMinutes,is_active:true}));
  if(mirrors.length){const mirrorResult=await supabase.from("schedule_entries").insert(mirrors);if(mirrorResult.error){setSaving(false);setError("Your study plan was generated, but its timetable links could not be created: "+mirrorResult.error.message);await load();return;}}
  setSaving(false);setNotice("Generated "+(inserted.data||[]).length+" study sessions through "+examEndLabel+". Completed sessions and your manually added sessions were preserved.");await load();
 }
 async function syncSessionMirror(row:any){
  if(!supabase)return;
  const payload={user_id:uid,exam_study_session_id:row.id,title:"Study · "+row.course_code+" — "+row.course_title,description:"Exam Preparation Centre · "+row.session_type+" session",activity_type:"personal",starts_at:row.scheduled_start,ends_at:new Date(new Date(row.scheduled_start).getTime()+Number(row.duration_minutes)*60000).toISOString(),timezone:"Africa/Lagos",reminder_minutes:reminderMinutes,is_active:true,google_calendar_delete_pending:false};
  const {data:existing}=await supabase.from("schedule_entries").select("id").eq("exam_study_session_id",row.id).maybeSingle();
  const result=existing?await supabase.from("schedule_entries").update(payload).eq("id",existing.id):await supabase.from("schedule_entries").insert(payload);
  if(result.error)setError("Study session saved, but its timetable link could not be updated: "+result.error.message);
 }
 async function saveSession(){
  if(!supabase||!uid||!draft.scheduled_start)return;
  setError("");
  const payload={user_id:uid,course_code:draft.course_code,course_title:draft.course_title,scheduled_start:new Date(draft.scheduled_start).toISOString(),duration_minutes:Number(draft.duration_minutes),session_type:draft.session_type,status:"planned",is_generated:false};
  const result=editing?await supabase.from("exam_study_sessions").update(payload).eq("id",editing.id).eq("user_id",uid).select("*").single():await supabase.from("exam_study_sessions").insert(payload).select("*").single();
  if(result.error){setError(result.error.message);return;}
  await syncSessionMirror(result.data);setEditing(null);setEditorOpen(false);await load();
 }
 async function removeSession(row:any){
  if(!supabase||!confirm("Delete this study session? Its linked timetable event will be retired on the next Google Calendar sync."))return;
  await supabase.from("reminders").update({status:"cancelled"}).eq("user_id",uid).eq("target_type","exam_study_session").eq("target_id",row.id).in("status",["pending","processing"]);
  await supabase.from("schedule_entries").update({is_active:false,google_calendar_delete_pending:true}).eq("user_id",uid).eq("exam_study_session_id",row.id);
  const {error:e}=await supabase.from("exam_study_sessions").delete().eq("id",row.id).eq("user_id",uid);
  if(e)setError(e.message);else{window.dispatchEvent(new Event("valuetime:reminders-changed"));await load();}
 }
 async function markDone(row:any){if(!supabase)return;const {error:e}=await supabase.from("exam_study_sessions").update({status:"completed",completed_minutes:row.duration_minutes,updated_at:new Date().toISOString()}).eq("id",row.id).eq("user_id",uid);if(e)setError(e.message);else{await supabase.from("reminders").update({status:"cancelled"}).eq("user_id",uid).eq("target_type","exam_study_session").eq("target_id",row.id).in("status",["pending","processing"]);window.dispatchEvent(new Event("valuetime:reminders-changed"));await load();}}
 async function undoDone(row:any){if(!supabase)return;const {error:e}=await supabase.from("exam_study_sessions").update({status:"planned",completed_minutes:0,updated_at:new Date().toISOString()}).eq("id",row.id).eq("user_id",uid);if(e)setError(e.message);else{setNotice("Completion undone. This session is back in your planned study list.");await load();}}
 async function markMissed(row:any){if(!supabase)return;const {error:e}=await supabase.from("exam_study_sessions").update({status:"missed",updated_at:new Date().toISOString()}).eq("id",row.id).eq("user_id",uid);if(e)setError(e.message);else{await supabase.from("reminders").update({status:"cancelled"}).eq("user_id",uid).eq("target_type","exam_study_session").eq("target_id",row.id).in("status",["pending","processing"]);window.dispatchEvent(new Event("valuetime:reminders-changed"));await load();}}
 async function restoreSession(row:any){if(!supabase)return;const {error:e}=await supabase.from("exam_study_sessions").update({status:"planned",completed_minutes:0,updated_at:new Date().toISOString()}).eq("id",row.id).eq("user_id",uid);if(e)setError(e.message);else{setNotice("Session restored to your planned study list.");await load();}}
 async function setReadiness(code:string,score:number){if(!supabase)return;const {error:e}=await supabase.from("exam_course_progress").upsert({user_id:uid,course_code:code,readiness_score:score,updated_at:new Date().toISOString()},{onConflict:"user_id,course_code"});if(e)setError(e.message);else setCourseProgress(old=>({...old,[code]:score}));}
 function editSession(row:any){setEditing(row);setEditorOpen(true);setDraft({course_code:row.course_code,course_title:row.course_title,scheduled_start:new Date(row.scheduled_start).toISOString().slice(0,16),duration_minutes:row.duration_minutes,session_type:row.session_type});}
 function exportCalendar(){
  const upcoming=sessions.filter(x=>x.status==="planned"&&new Date(x.scheduled_start)>new Date());
  if(!upcoming.length){setError("There are no upcoming planned study sessions to export.");return;}
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Value Time//Exam Study Plan//EN","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
  for(const row of upcoming){const end=new Date(new Date(row.scheduled_start).getTime()+Number(row.duration_minutes)*60000).toISOString();lines.push("BEGIN:VEVENT","UID:"+row.id+"@value-time","DTSTAMP:"+icsDate(new Date().toISOString()),"DTSTART:"+icsDate(row.scheduled_start),"DTEND:"+icsDate(end),"SUMMARY:"+icsEscape(row.course_code+" · "+row.course_title),"DESCRIPTION:"+icsEscape("Value Time · "+row.session_type+" · "+row.duration_minutes+" minutes"),"END:VEVENT");}
  lines.push("END:VCALENDAR");const blob=new Blob([lines.join("\r\n")+"\r\n"],{type:"text/calendar;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="value-time-exam-study-plan.ics";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);setNotice("Calendar file exported with "+upcoming.length+" upcoming study sessions.");
 }
 async function syncGoogleCalendar(){
  if(!supabase)return;
  if(!calendarConnected){setError("Connect Google Calendar from Settings before syncing your study sessions.");return;}
  setCalendarBusy(true);setError("");const {data,error:e}=await supabase.functions.invoke("google-calendar",{body:{action:"sync"}});
  if(e||data?.error)setError(e?.message||data.error);else setNotice("Google Calendar sync complete. "+(data?.exported||0)+" new events exported and "+(data?.updated||0)+" updated.");
  setCalendarBusy(false);
 }
 async function enableDeviceNotifications(){
  if(!supabase||!uid)return;
  if(!("serviceWorker"in navigator)||!("PushManager"in window)||!("Notification"in window)){setError("This browser does not support background notifications. On iPhone, install Value Time to your Home Screen and open the installed app first.");return;}
  if(Notification.permission==="denied"){setError("Notifications are blocked by this browser. Allow notifications for Value Time in your browser or device settings, then try again.");return;}
  setPushBusy(true);setError("");
  try{
   const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
   if(permission!=="granted")throw new Error("Notification permission was not granted.");
   await navigator.serviceWorker.register("/sw.js");const registration=await navigator.serviceWorker.ready;
   const current=await registration.pushManager.getSubscription();
   const subscription=current||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:vapidBytes(VAPID_PUBLIC_KEY)});
   const keys=subscription.toJSON().keys;
   if(!keys?.p256dh||!keys?.auth)throw new Error("The browser did not provide the required push encryption keys.");
   const {error:saveError}=await supabase.from("push_subscriptions").upsert({user_id:uid,endpoint:subscription.endpoint,p256dh:keys.p256dh,auth_secret:keys.auth,user_agent:navigator.userAgent,updated_at:new Date().toISOString()},{onConflict:"endpoint"});
   if(saveError)throw saveError;
   setDeviceEnabled(true);const {count}=await supabase.from("push_subscriptions").select("id",{count:"exact",head:true}).eq("user_id",uid);setPushDeviceCount(count||1);setNotice("Notifications are enabled on this device. Value Time will send study alerts to every device registered to your account.");
  }catch(e){setError(e instanceof Error?e.message:"This device could not be registered for notifications.");}
  setPushBusy(false);
 }
 const sessionActions=(row:any)=><div className="exam-session-actions">{row.status==="planned"?<><button onClick={()=>void markDone(row)}><Check size={13}/> Done</button><button onClick={()=>void markMissed(row)}>Missed</button></>:row.status==="completed"?<button className="undo" onClick={()=>void undoDone(row)}><RotateCcw size={13}/> Undo done</button>:<button className="undo" onClick={()=>void restoreSession(row)}><RotateCcw size={13}/> Restore</button>}<Link href={"/focus?title="+encodeURIComponent(row.course_title)+"&courseCode="+encodeURIComponent(row.course_code)}>Focus</Link><button onClick={()=>editSession(row)}><Pencil size={13}/> Edit</button><button className="remove" onClick={()=>void removeSession(row)}>Delete</button></div>;

 const exams=useMemo(()=>register,[ ]);
 if(loading)return <main className="loading-screen">Preparing your examination centre…</main>;
 if(!isOwner)return <main className="loading-screen"><section style={{maxWidth:420,padding:32,textAlign:"center",background:"#fff",border:"1px solid #e7edf5",borderRadius:16}}><Target size={28}/><h1 style={{fontSize:22}}>Private study workspace</h1><p style={{color:"#7e899a",lineHeight:1.7}}>This examination timetable is reserved for its owner account. Your own Value Time workspace remains separate.</p><button className="exam-save" onClick={()=>router.replace("/")}>Return to my workspace</button></section></main>;

 return <main className="app-shell"><WorkspaceSidebar displayName={name} mobileOpen={mobile} onClose={()=>setMobile(false)}/><section className="main-area exam-centre">
  <header className="topbar"><div className="breadcrumb"><button className="mobile-menu" onClick={()=>setMobile(true)}><Menu size={18}/></button> Value Time <span>/</span><strong>Exam Preparation Centre</strong></div><span className="exam-owner"><Target size={14}/> PERSONAL STUDY WORKSPACE</span></header>
  <div className="exam-wrap">
   <div className="exam-hero"><div><span className="exam-kicker"><Sparkles size={14}/> YOUR EXAM SEASON, UNDER CONTROL</span><h1>Prepare with purpose.<br/><em>Walk in ready.</em></h1><p>Build a study rhythm around each course, see the full course names and keep every session in your calendar.</p><div className="exam-hero-meta"><span><CalendarDays size={15}/> 19–26 February 2027 · ABU DLC</span><span><Clock3 size={15}/> Individual course schedules</span></div></div><div className="exam-hero-art"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="hero-clock"><BookOpen size={27}/><strong>11</strong><small>COURSES</small></div><div className="hero-float float-one"><CheckCircle2 size={16}/> Your own pace</div><div className="hero-float float-two"><Flame size={16}/> Steady progress</div></div></div>
   <div className="exam-stat-grid"><article><span>STUDY THROUGH</span><strong>{new Date(studyEndDate+"T12:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short"})}</strong><small>{examEndLabel}</small></article><article><span>COURSE REGISTER</span><strong>11</strong><small>8 written · 3 CBT</small></article><article><span>SESSIONS COMPLETED</span><strong>{completed}</strong><small>{total} sessions currently tracked</small></article><article><span>PREPARATION SCORE</span><strong>{pct}%</strong><small>Based on tracked sessions</small></article></div>
   <div className="exam-layout">
    <section className="exam-main-card">
     <div className="exam-section-heading"><div><span className="exam-label">YOUR STUDY PLAN</span><h2>Set a schedule for every course.</h2><p>Choose the days, start time, duration and session type separately for each course. The plan runs through your selected end date.</p></div><span className="exam-chip"><Clock3 size={13}/> Fully flexible</span></div>
     <div className="exam-plan-end"><label>Generate sessions through<input type="date" min={dateKey(new Date())} value={studyEndDate} onChange={e=>setStudyEndDate(e.target.value)}/></label><p>Your current exam register ends on 26 February 2027. You can extend this date whenever you need more study time.</p></div>
     <div className="exam-course-pref-grid">{coursePrefs.map(course=>{const exam=exams.find(x=>x.course_code===course.course_code);return <article className={"exam-course-pref-card"+(!course.enabled?" disabled":"")} key={course.course_code}>
      <div className="exam-course-pref-head"><div><span className="exam-course-code">{course.course_code}</span><strong>{course.course_title}</strong><small>{exam?.exam_date? "Exam · "+fmt(exam.exam_date):"CBT date to be confirmed"}</small></div><label className="exam-course-enabled"><input type="checkbox" checked={course.enabled} onChange={e=>updateCoursePref(course.course_code,{enabled:e.target.checked})}/> Include</label></div>
      <div className="exam-course-pref-fields"><label>Start time<input type="time" value={course.preferred_start_time} disabled={!course.enabled} onChange={e=>updateCoursePref(course.course_code,{preferred_start_time:e.target.value})}/></label><label>Duration (min)<input type="number" min="15" max="180" step="5" value={course.duration_minutes} disabled={!course.enabled} onChange={e=>updateCoursePref(course.course_code,{duration_minutes:Number(e.target.value)})}/></label><label>Session type<select value={course.session_type} disabled={!course.enabled} onChange={e=>updateCoursePref(course.course_code,{session_type:e.target.value})}><option value="study">Focused study</option><option value="practice">Practice</option><option value="revision">Revision</option><option value="mock_test">Mock test</option></select></label></div>
      <div className="exam-course-pref-days"><span>Study days</span><div>{days.map(([label,n])=><button type="button" key={n} disabled={!course.enabled} className={course.study_days.includes(n)?"selected":""} onClick={()=>updateCoursePref(course.course_code,{study_days:course.study_days.includes(n)?course.study_days.filter((x:number)=>x!==n):[...course.study_days,n]})}>{label}</button>)}</div></div>
     </article>})}</div>
     <div className="exam-toggle-row"><div><strong>Email study reminders</strong><small>Receive reminders at your selected intervals before each study session.</small></div><button className={email?"toggle on":"toggle"} onClick={()=>setEmail(!email)} aria-pressed={email}/></div>
     <div className="exam-toggle-row"><div><strong>Smart missed-session recovery</strong><small>Keep missed sessions visible so you can restore or reschedule them.</small></div><button className={reschedule?"toggle on":"toggle"} onClick={()=>setReschedule(!reschedule)} aria-pressed={reschedule}/></div>
     <div className="exam-reminder-offsets"><span>Remind me before each session</span>{[30,15,10,5].map(n=><button type="button" key={n} className={reminderMinutes.includes(n)?"selected":""} onClick={()=>setReminderMinutes(old=>old.includes(n)?old.filter(x=>x!==n):[...old,n].sort((a,b)=>b-a))}>{n} min</button>)}</div>
     {error&&<p className="exam-error">{error}</p>}{notice&&<p className="exam-success">{notice}</p>}
     <button className="exam-save" onClick={()=>void save()} disabled={saving||!coursePrefs.some(x=>x.enabled)}><Save size={16}/>{saving?"Saving your course plan…":"Save preferences & generate study plan"}</button>
    </section>
    <aside className="exam-side-card"><span className="exam-label">EXAM REGISTER</span><h2>Know every course by name.</h2><p>Your written examination dates are recorded from your ABU exam slip. CBT details can be updated when confirmed.</p><div className="exam-course-list">{exams.map((x,i)=><div className="exam-course" key={x.course_code}><span className={x.kind==="CBT"?"course-index cbt":"course-index"}>{String(i+1).padStart(2,"0")}</span><div><strong>{x.course_code}</strong><small>{x.course_title}</small>{x.exam_date&&<small className="exam-course-date">{fmt(x.exam_date)}</small>}</div><span className="exam-kind">{x.kind}</span></div>)}</div></aside>
   </div>
   <section className="exam-progress-card exam-notification-card"><div><span className="exam-label">DEVICE NOTIFICATIONS</span><h2>Get study alerts on your devices.</h2><p>{pushDeviceCount} device{pushDeviceCount===1?"":"s"} currently registered. Enable notifications once on each phone, tablet or computer you want to receive alerts on. Value Time will send to all registered devices.</p><small>On iPhone, add Value Time to your Home Screen and open the installed app before enabling notifications.</small></div><div className="exam-notification-action"><span>{deviceEnabled?"This device is enabled":"This device is not enabled"}</span><button className="exam-add" disabled={pushBusy||deviceEnabled} onClick={()=>void enableDeviceNotifications()}><Bell size={14}/>{pushBusy?"Enabling…":deviceEnabled?"Enabled on this device":"Enable on this device"}</button></div></section>
   <section className="exam-progress-card">
    <div className="exam-section-heading"><div><span className="exam-label">ACCOUNTABILITY</span><h2>Your preparation activity</h2><p>Scan your upcoming sessions, undo accidental completions and focus on a course directly.</p></div><div className="exam-actions"><button className="exam-refresh" onClick={()=>void load()}><RefreshCw size={15}/> Refresh</button><button className="exam-refresh" onClick={exportCalendar}><Download size={14}/> Export .ics</button>{calendarConnected?<button className="exam-add" disabled={calendarBusy} onClick={()=>void syncGoogleCalendar()}><CalendarCheck size={14}/>{calendarBusy?"Syncing…":"Sync Google Calendar"}</button>:<Link className="exam-add" href="/settings">Connect Google Calendar</Link>}</div></div>
    {editorOpen&&<div className="exam-editor"><label>Course<select value={draft.course_code} onChange={e=>{const course=exams.find(x=>x.course_code===e.target.value);setDraft({...draft,course_code:e.target.value,course_title:course?.course_title||e.target.value});}}>{exams.map(x=><option key={x.course_code} value={x.course_code}>{x.course_code} · {x.course_title}</option>)}</select></label><label>Course title<input value={draft.course_title} onChange={e=>setDraft({...draft,course_title:e.target.value})}/></label><label>Start date & time<input type="datetime-local" value={draft.scheduled_start} onChange={e=>setDraft({...draft,scheduled_start:e.target.value})}/></label><label>Duration (minutes)<input type="number" min="5" max="180" value={draft.duration_minutes} onChange={e=>setDraft({...draft,duration_minutes:Number(e.target.value)})}/></label><label>Session type<select value={draft.session_type} onChange={e=>setDraft({...draft,session_type:e.target.value})}><option value="study">Focused study</option><option value="practice">Practice</option><option value="revision">Revision</option><option value="mock_test">Mock test</option></select></label><button className="exam-add" onClick={()=>void saveSession()}>Save session</button><button className="exam-refresh" onClick={()=>setEditorOpen(false)}>Cancel</button></div>}
    <div className="exam-email-log"><div><strong>Email reminder activity</strong><small>Scheduled reminder delivery and retry status</small></div>{emailDelivery.length?emailDelivery.slice(0,4).map(item=><div className="exam-email-item" key={item.id}><span>{item.reminder_kind.replace("study_session_","")} min before</span><strong className={"mail-"+item.delivery_state}>{item.delivery_state}</strong>{item.last_error&&<small>{item.last_error}</small>}</div>):<span className="exam-email-none">No study reminder emails queued yet. Upcoming sessions are checked automatically by the reminder service.</span>}</div>
    <div className="exam-view-switch"><button className={view==="week"?"active":""} onClick={()=>setView("week")}>Week overview</button><button className={view==="all"?"active":""} onClick={()=>setView("all")}>All sessions ({sessions.length})</button><button className="exam-add" onClick={()=>{setEditing(null);setEditorOpen(true);setDraft({course_code:"ACCT 311",course_title:"Public Sector Accounting I",scheduled_start:new Date(Date.now()+3600000).toISOString().slice(0,16),duration_minutes:50,session_type:"study"});}}>+ Add session</button></div>
    {view==="week"?<><div className="exam-week-toolbar"><button className="exam-refresh" onClick={()=>setWeekOffset(x=>x-1)}>← Previous</button><strong>{weekStart.toLocaleDateString("en-NG",{day:"numeric",month:"short"})} – {new Date(weekStart.getTime()+6*86400000).toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"})}</strong><button className="exam-refresh" onClick={()=>setWeekOffset(x=>x+1)}>Next →</button><button className="exam-refresh" onClick={()=>setWeekOffset(0)}>Today</button></div><div className="exam-agenda-grid">{weekDates.map((day,i)=>{const items=weekSessions.filter(x=>new Date(x.scheduled_start).toDateString()===day.toDateString());return <section className={"exam-agenda-day"+(day.toDateString()===new Date().toDateString()?" today":"")} key={day.toISOString()}><header><span>{["SUNDAY","MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"][i]}</span><strong>{day.toLocaleDateString("en-NG",{day:"numeric",month:"short"})}</strong></header><div className="exam-agenda-items">{items.length?items.map(row=><article className={"exam-session-card "+row.status} key={row.id}><div className="exam-session-time"><strong>{localTime(row.scheduled_start)}</strong><span>{row.duration_minutes} min</span></div><div className="exam-session-info"><span>{row.course_code} · {row.session_type.replace("_"," ")}</span><strong>{row.course_title}</strong></div>{sessionActions(row)}</article>):<span className="exam-week-empty">Nothing scheduled</span>}</div></section>})}</div><div className="exam-week-summary"><strong>{weekSessions.length} sessions this week</strong><span>{weekSessions.filter(x=>x.status==="completed").length} completed · {weekSessions.filter(x=>x.status==="missed").length} missed</span></div></>:sessions.length?<div className="exam-all-sessions">{sessions.map(row=><article className={"exam-session-card "+row.status} key={row.id}><div className="exam-session-time"><strong>{localTime(row.scheduled_start)}</strong><span>{row.duration_minutes} min</span></div><div className="exam-session-info"><span>{row.course_code} · {fmt(row.scheduled_start)} · {row.session_type.replace("_"," ")}</span><strong>{row.course_title}</strong></div>{sessionActions(row)}</article>)}</div>:<div className="exam-empty"><Target size={23}/><strong>Your study history will appear here.</strong><span>Save your course preferences to generate the study plan.</span></div>}
   </section>
   <section className="exam-progress-card"><div className="exam-section-heading"><div><span className="exam-label">COURSE READINESS</span><h2>Know where to focus next.</h2><p>Rate your confidence in each course and update it as you study.</p></div></div><div className="exam-readiness-grid">{exams.map(course=><label key={course.course_code}><span><strong>{course.course_code}</strong><small>{course.course_title}</small></span><select value={courseProgress[course.course_code]??0} onChange={e=>void setReadiness(course.course_code,Number(e.target.value))}><option value={0}>Not rated</option><option value={1}>1 · Needs work</option><option value={2}>2 · Developing</option><option value={3}>3 · Fair</option><option value={4}>4 · Good</option><option value={5}>5 · Exam ready</option></select></label>)}</div></section>
   <footer className="exam-footer">VALUE TIME · EXAM PREPARATION CENTRE <span>Designed around your courses, not a fixed timetable.</span></footer>
  </div>
 </section></main>;
}
