"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock3, Menu } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";
import { RecorderWorkspace } from "@/components/recorder-workspace";

export default function RecorderPage() {
  const router=useRouter();
  const [session,setSession]=useState<Session|null>(null);
  const [loading,setLoading]=useState(true);
  const [mobileNav,setMobileNav]=useState(false);
  const [displayName,setDisplayName]=useState("there");
  useEffect(()=>{
    if(!supabase){setLoading(false);router.replace("/");return;}
    let live=true;
    supabase.auth.getSession().then(({data})=>{
      if(!live)return;
      setSession(data.session);
      if(!data.session)router.replace("/");
      else setDisplayName(data.session.user.user_metadata?.full_name?.split(" ")[0]||data.session.user.email?.split("@")[0]||"there");
      setLoading(false);
    });
    const {data}=supabase.auth.onAuthStateChange((_event,next)=>{
      if(!live)return;
      setSession(next);
      if(!next)router.replace("/");
    });
    return()=>{live=false;data.subscription.unsubscribe();};
  },[router]);
  if(loading||!session)return <main className="loading-screen"><div className="loader-mark"><Clock3 size={25}/></div><span>Preparing your recorder…</span></main>;
  return <main className="app-shell">
    <WorkspaceSidebar displayName={displayName} mobileOpen={mobileNav} onClose={()=>setMobileNav(false)} onSignOut={async()=>{await supabase?.auth.signOut();router.replace("/");}}/>
    <section className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>Recorder &amp; Meetings</strong></div><div className="topbar-actions"><span className="today-chip"><CalendarDays size={15}/>{new Intl.DateTimeFormat("en-NG",{day:"numeric",month:"short",year:"numeric"}).format(new Date())}</span></div></header>
      <div className="content-wrap"><RecorderWorkspace/></div>
    </section>
  </main>;
}
