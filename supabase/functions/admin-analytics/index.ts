import { createClient } from "npm:@supabase/supabase-js@2";

const OWNER_EMAIL = "olajideseyi7465@gmail.com";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function maskEmail(value: string) { const [local, domain] = value.split("@"); if (!local || !domain) return "Private account"; return local.length < 3 ? local[0] + "•••@" + domain : local.slice(0, 2) + "••••@" + domain; }
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return json({ error: "Authentication required" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") || JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !serviceKey) return json({ error: "Admin analytics is not configured" }, 503);
  const authClient = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Your session is invalid. Please sign in again." }, 401);
  if ((authData.user.email || "").toLowerCase() !== OWNER_EMAIL) return json({ error: "Super Admin access required" }, 403);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const users: any[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 500 });
      if (error) throw error;
      users.push(...data.users);
      if (data.users.length < 500) break;
    }
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: events, error: eventError } = await admin.from("user_activity_events").select("id,user_id,event_name,route,created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(10000);
    if (eventError) throw eventError;
    const now = Date.now(), day = 86400000;
    const localDay = (value: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
    const todayLocal = localDay(new Date());
    const registeredToday = users.filter((u) => localDay(u.created_at) === todayLocal).length;
    const registeredWeek = users.filter((u) => now - new Date(u.created_at).getTime() < 7 * day).length;
    const registeredMonth = users.filter((u) => now - new Date(u.created_at).getTime() < 30 * day).length;
    const activeToday = new Set((events || []).filter((e) => localDay(e.created_at) === todayLocal).map((e) => e.user_id)).size;
    const activeWeek = new Set((events || []).filter((e) => now - new Date(e.created_at).getTime() < 7 * day).map((e) => e.user_id)).size;
    const activeMonth = new Set((events || []).map((e) => e.user_id)).size;
    const routeCounts = new Map<string, number>(), actionCounts = new Map<string, number>(), dailyCounts = new Map<string, Set<string>>();
    for (const event of events || []) {
      if (event.event_name === "page_view") routeCounts.set(event.route, (routeCounts.get(event.route) || 0) + 1);
      if (event.event_name === "feature_action") actionCounts.set(event.route, (actionCounts.get(event.route) || 0) + 1);
      const date = localDay(event.created_at);
      if (!dailyCounts.has(date)) dailyCounts.set(date, new Set());
      dailyCounts.get(date)!.add(event.user_id);
    }
    const dailyActive = Array.from({ length: 30 }, (_, index) => {
      const date = localDay(new Date(Date.now() - (29 - index) * day));
      return { date, active_users: dailyCounts.get(date)?.size || 0 };
    });
    const topFeatures = Array.from(new Set([...routeCounts.keys(), ...actionCounts.keys()])).map((route) => ({ route, views: routeCounts.get(route) || 0, actions: actionCounts.get(route) || 0 })).sort((a, b) => b.views + b.actions - (a.views + a.actions)).slice(0, 10);
    const lastSeen = new Map<string, string>();
    for (const event of events || []) if (!lastSeen.has(event.user_id)) lastSeen.set(event.user_id, event.created_at);
    const userRows = users.map((u) => ({
      id: u.id, masked_email: maskEmail(u.email || ""), created_at: u.created_at, last_sign_in_at: u.last_sign_in_at, last_activity_at: lastSeen.get(u.id) || u.last_sign_in_at,
      confirmed_at: u.email_confirmed_at,
      workspaces: Array.isArray(u.user_metadata?.workspace_preferences) ? u.user_metadata.workspace_preferences : [],
      setup_complete: u.user_metadata?.workspace_setup_complete === true,
      status: u.banned_until && new Date(u.banned_until).getTime() > now ? "suspended" : "active",
    })).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const { data: auditRows, error: auditError } = await admin.from("admin_audit_logs").select("id,actor_user_id,target_user_id,action,reason,created_at").order("created_at",{ascending:false}).limit(20);
    if (auditError) throw auditError;
    const recentActivity = (events || []).slice(0, 30).map((e) => ({
      id: e.id, user_id: e.user_id, route: e.route, event_name: e.event_name, created_at: e.created_at,
    }));
    return json({
      generated_at: new Date().toISOString(),
      stats: { total_users: users.length, registered_today: registeredToday, registered_7d: registeredWeek, registered_30d: registeredMonth, active_today: activeToday, active_7d: activeWeek, active_30d: activeMonth, tracked_events_30d: (events || []).length },
      daily_active: dailyActive, top_features: topFeatures, users: userRows.slice(0, 500), recent_activity: recentActivity, audit_logs: (auditRows || []).map((row) => ({ ...row, actor_label: "Super Admin", target_label: "Member · " + row.target_user_id.slice(0, 8) })),
    });
  } catch (error) {
    console.error("admin-analytics failed", error);
    return json({ error: "Unable to load platform analytics right now" }, 500);
  }
});