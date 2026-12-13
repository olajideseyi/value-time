import { createClient } from "npm:@supabase/supabase-js@2";
const OWNER_EMAIL = "olajideseyi7465@gmail.com";
const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const reply = (body: unknown, status=200) => new Response(JSON.stringify(body), { status, headers });
Deno.serve(async (req: Request) => {
 if (req.method==="OPTIONS") return new Response("ok",{headers});
 if (req.method!=="POST") return reply({error:"Method not allowed"},405);
 const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/,"");
 if(!token) return reply({error:"Authentication required"},401);
 const url=Deno.env.get("SUPABASE_URL");
 const key=Deno.env.get("SUPABASE_ANON_KEY")||JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}").default;
 const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key||!service) return reply({error:"Account management is not configured"},503);
 const auth=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await auth.auth.getUser(token);
 if(authError||!authData.user) return reply({error:"Invalid session"},401);
 if((authData.user.email||"").toLowerCase()!==OWNER_EMAIL) return reply({error:"Super Admin access required"},403);
 let body:any;
 try { body=await req.json(); } catch { return reply({error:"Invalid request"},400); }
 const action=body?.action, targetId=body?.user_id, reason=typeof body?.reason==="string"?body.reason.trim().slice(0,500):"";
 if(!["suspend","restore"].includes(action)||typeof targetId!=="string") return reply({error:"Invalid account action"},400);
 if(targetId===authData.user.id) return reply({error:"You cannot suspend or change your own Super Admin account"},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 try {
  const {data:target,error:targetError}=await admin.auth.admin.getUserById(targetId);
  if(targetError||!target.user) return reply({error:"Member account not found"},404);
  if((target.user.email||"").toLowerCase()===OWNER_EMAIL) return reply({error:"The primary Super Admin account is protected"},403);
  const {data:changed,error:changeError}=await admin.auth.admin.updateUserById(targetId,{ban_duration:action==="suspend"?"876000h":"none"});
  if(changeError) throw changeError;
  const {error:auditError}=await admin.from("admin_audit_logs").insert({
   actor_user_id:authData.user.id,target_user_id:targetId,
   action:action==="suspend"?"suspend_user":"restore_user",reason
  });
  if(auditError) {
   console.error("admin audit insert failed",auditError);
   return reply({error:"Account status changed, but the audit record could not be saved. Contact platform support."},500);
  }
  return reply({success:true,user:{id:changed.user.id,email:changed.user.email,status:action==="suspend"?"suspended":"active"}});
 } catch(error) {
  console.error("admin-user-management failed",error);
  return reply({error:"Unable to update this member account"},500);
 }
});