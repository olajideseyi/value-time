# Value Time workspaces: collaboration and reporting

## Project collaboration

- Project owners can invite a collaborator by the email address used by that person's Value Time account.
- Invitations expire after seven days and can be revoked by the project owner.
- The invitation is visible to the invited person after they sign in with the matching email address and open **Team workspace**.
- The Team workspace creates the invitation and requests automatic email delivery through the reminder Worker. If delivery is unavailable, it keeps a copyable invitation note as a fallback.
- The Worker verifies the signed-in user's Supabase session, confirms project ownership and invitation validity, and sends through the existing Resend configuration. Sent invitation emails are recorded in the project activity feed.
- Members can view shared project work, create tasks assigned to themselves, and update tasks assigned to them.
- Viewers have read-only access to shared projects and tasks.
- Project owners can assign tasks to eligible collaborators, update project status, and remove collaborators.
- When a project owner assigns a task to another member, Value Time queues an in-app notification and, where configured and enabled, an email and background push notification. The reminder Worker validates the task, project owner and membership before queueing the notification. Repeated requests for the same assignment are deduplicated.
- Project activity records project and task creation and updates.

## Workload planning

The Workload Planning page aggregates open tasks visible to the signed-in user across accessible projects. It groups work by assignee, shows overdue counts and estimated hours due in the next seven days, and provides project and assignee filters. Estimates are user-entered planning data, not measured time or a fixed capacity target.

## Reports

The Reports & Insights page summarizes project status, task completion, overdue work, task priorities, client records, and meetings scheduled in the next seven days. The CSV export includes the current summary and project progress rows.

## Data access

Collaboration tables use Row Level Security. Project membership is scoped to individual projects. The invitation acceptance function runs with invoker permissions and validates the signed-in account email against the invitation. Private helper functions used by RLS live in the non-exposed `private` schema.

## Current scope

Teams are currently project-based. Organisation-wide teams, Organisation-wide teams and advanced financial reporting remain future enhancements. The Workload Planning page provides a cross-project view of open tasks, assignees, overdue work and estimated effort due in the next seven days. It uses project-level access and the task estimates entered by users; it does not assume a fixed capacity limit. Assignment notifications depend on deploying the updated reminder Worker; email and push delivery also depend on the user's preferences and the corresponding Worker configuration. Invitation email delivery depends on deploying the updated reminder Worker and configuring its existing Resend secrets.
