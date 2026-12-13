import { supabase } from "@/lib/supabase";

const ROUTE_LABELS: Record<string,string> = {
  "/": "Overview", "/work": "Business overview", "/projects": "Projects", "/clients": "Clients",
  "/meetings": "Meetings", "/team": "Team workspace", "/reports": "Reports", "/workload": "Workload",
  "/tasks": "Tasks", "/timetable": "Calendar & schedule", "/planner": "Daily planner",
  "/focus": "Focus & insights", "/reminders": "Alarms & reminders", "/courses": "Courses",
  "/assignments": "Assignments", "/exams": "Exams", "/notes": "Notes", "/settings": "Settings",
};

export async function trackPageView(route: string) {
  if (!supabase || route === "/super-admin" || route.startsWith("/super-admin/")) return;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("user_activity_events").insert({
      user_id: user.id,
      event_name: "page_view",
      route,
      metadata: { section: ROUTE_LABELS[route] || "Other" },
    });
  } catch {
    // Analytics must never interrupt a user's normal workflow.
  }
}

export async function trackFeatureAction(route: string, action: string) {
  if (!supabase) return;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("user_activity_events").insert({
      user_id: user.id,
      event_name: "feature_action",
      route,
      metadata: { action },
    });
  } catch {
    // Analytics must never interrupt a user's normal workflow.
  }
}
