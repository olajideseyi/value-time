# Value Time product UX audit — December 2026

## Executive assessment

The current authenticated home page is designed around a student-first dashboard, while the Work hub attempts to serve four audiences by stacking large audience cards and dense inline shortcut links. This creates competing navigation models, exposes irrelevant tools to users, and makes the business experience feel like a link directory rather than a professional operations workspace.

## Findings confirmed in the current code

1. `src/app/page.tsx` loads timetable, assignments and examinations for every signed-in account and presents those as the primary overview. This is not an appropriate default for business-only or personal-productivity users.
2. Sign-up currently asks only for name, email and password. It does not capture intended workspace(s) or configure the product around them.
3. `src/app/work/page.tsx` renders Business owners, Employees & professionals, Students & learners and Personal productivity cards together for every user. Each card contains several small inline links, reproducing the clutter visible in the supplied mobile screenshot.
4. `src/components/workspace-sidebar.tsx` always displays PLAN & ORGANISE, STUDY & LEARNING and WORK & BUSINESS together. It does not use user-selected workspace preferences.
5. The business hub has dedicated destination routes (projects, clients, meetings, team, reports, workload and tasks), but the hub does not present them as a coherent business information architecture.
6. The shared sidebar has a direct Overview link. A proper back action should use browser history when there is a previous in-app page, with a safe fallback only when history is unavailable. A fixed redirect to Overview is not equivalent to Back.

## Target information architecture

- **Business workspace:** Business overview; Projects; Clients & CRM; Meetings; Tasks; Team & departments; Workload; Reports; Business settings.
- **Professional workspace:** My work; Projects; Meetings; Tasks; Focus; Workload; Reports; Team (where invited).
- **Study workspace:** Timetable; Courses; Assignments; Exams; Notes & resources; Study planner.
- **Personal workspace:** Today; Calendar; Tasks; Daily planner; Focus; Reminders; Notes.

Users may select more than one workspace. Their selected workspaces determine the default dashboard and primary navigation. Other workspaces remain discoverable through an explicit “Add a workspace” action; they are not forced into the main navigation.

## Registration and migration plan

1. Add a short workspace-intent step after account creation (and after email confirmation where applicable).
2. Store selected workspace identifiers and onboarding completion as user-owned preferences. These preferences are for product personalisation only and must never be used as an authorization boundary.
3. Existing accounts without preferences must retain access to their existing features and receive a workspace-selection prompt instead of being silently locked out.
4. Keep account roles and organisation membership separate from workspace choices.

## Super Admin product analytics

The owner-only control centre should include registration and verification trends, daily/weekly/monthly active accounts, retention, workspace adoption, feature events, notification delivery, errors and service health. Track event names, route/feature identifiers, timestamps and coarse metadata only. Do not collect private task titles, notes, assignment content, client records, message bodies or keystrokes. Super Admin access must be checked server-side against a verified account identity; hiding a navigation item is not access control.

## Navigation and accessibility requirements

- Browser Back should return to the prior route when an in-app history entry exists; otherwise use a safe workspace fallback.
- Preserve query parameters and meaningful filters when navigating back.
- Use semantic buttons for actions and links for navigation.
- On mobile, provide a clear page title, one primary action, a compact breadcrumb/back affordance and predictable sidebar dismissal.
- Avoid horizontal rows of tiny shortcut links. Use dedicated destination cards or a clearly grouped vertical navigation.
- Keep empty states, loading states and error feedback contextual rather than full-screen.

## Release gates

- Verify first-time registration, email confirmation, sign-in and returning-user flows.
- Verify each workspace selection produces the correct home and sidebar.
- Verify users can add another workspace without losing existing data.
- Verify business-only accounts do not see study navigation by default.
- Verify browser Back on direct links, nested routes, mobile navigation and refresh.
- Verify all Super Admin data endpoints reject non-owner accounts server-side.
- Run type checks, Worker checks and a production build before release.
- A successful GitHub build is not proof that the Cloudflare production deployment has been updated.
