# Super Admin usage analytics

The owner control centre is available at `/super-admin`.

## Authorization

- The UI only displays the navigation entry for `olajideseyi7465@gmail.com`.
- The `admin-analytics` Supabase Edge Function verifies the bearer token with Supabase Auth and independently checks the authenticated email against the owner address.
- The Edge Function uses the server-side service role key only inside the Supabase Edge Function. It is never sent to the browser.
- The `user_activity_events` table has RLS enabled. Members can insert events only for their own authenticated user ID. Read access is restricted to the owner email. Events cannot be updated or deleted by browser clients.

## Tracked information

The app records route/page views when a signed-in member navigates between workspace pages. It also records successful create, update, and delete actions in the generic workspace sections. It does not collect task contents, assignment text, client notes, passwords, message contents, or keystrokes.

The dashboard reports:
- Total registered accounts and registrations today, in the last 7 days, and in the last 30 days.
- Daily, weekly, and monthly active members based on recorded page visits.
- Daily active member trend for the last 30 days.
- Most visited routes, successful create/update/delete actions in supported sections, and recent member activity.
- Member email, registration date, last sign-in, email confirmation state, and selected workspace preferences.

## Important metric definitions

- "Active" means at least one recorded page view in the selected period. It does not mean the person is currently online.
- "Last activity" uses the most recent tracked page view or successful action within the 30-day analytics window, falling back to Supabase Auth last sign-in when no recent event exists.
- The dashboard displays up to 500 newest accounts and the analytics function currently reads up to 10,000 page-view and feature-action events in the last 30 days.
- Feature adoption separates page visits from successful create/update/delete actions in the generic section manager. This is an initial usage signal, not a full funnel, conversion, or feature reliability report.

## Deployment

The database migration is `supabase/migrations/20261213000100_super_admin_usage_analytics.sql`.
The deployed Supabase Edge Function is `admin-analytics` with JWT verification enabled. Its source is in `supabase/functions/admin-analytics/index.ts`.
