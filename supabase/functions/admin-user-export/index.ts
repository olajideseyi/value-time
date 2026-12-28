import { createClient } from "npm:@supabase/supabase-js@2";

const OWNER_EMAIL = "olajideseyi7465@gmail.com";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store, private",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return reply({ error: "Authentication required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") ||
    JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !serviceKey) return reply({ error: "Secure export is not configured" }, 503);

  const auth = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await auth.auth.getUser(token);
  if (authError || !authData.user) return reply({ error: "Invalid session" }, 401);
  if ((authData.user.email || "").toLowerCase() !== OWNER_EMAIL) {
    return reply({ error: "Super Admin access required" }, 403);
  }

  let body: { user_ids?: unknown };
  try { body = await req.json(); } catch { return reply({ error: "Invalid export request" }, 400); }
  if (!Array.isArray(body.user_ids) || body.user_ids.length > 500 ||
      body.user_ids.some((id) => typeof id !== "string" || id.length > 64)) {
    return reply({ error: "Choose up to 500 valid member records to export" }, 400);
  }
  const requested = new Set(body.user_ids as string[]);
  if (!requested.size) return reply({ users: [] });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const users: any[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 500 });
      if (error) throw error;
      users.push(...data.users);
      if (data.users.length < 500) break;
    }
    const selected = users.filter((user) => requested.has(user.id));
    if (selected.length !== requested.size) return reply({ error: "Some selected accounts could not be found. Refresh the member list and try again." }, 409);
    return reply({
      exported_at: new Date().toISOString(),
      users: selected.map((user) => ({
        id: user.id,
        email: user.email || "",
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at,
        confirmed_at: user.email_confirmed_at,
        workspaces: Array.isArray(user.user_metadata?.workspace_preferences) ? user.user_metadata.workspace_preferences : [],
        status: user.banned_until && new Date(user.banned_until).getTime() > Date.now() ? "suspended" : "active",
      })),
    });
  } catch (error) {
    console.error("admin-user-export failed", error);
    return reply({ error: "Unable to prepare the private account export" }, 500);
  }
});
