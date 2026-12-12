# Value Time workspaces: collaboration and reporting

## Project collaboration

- Project owners can invite a collaborator by the email address used by that person's Value Time account.
- Invitations expire after seven days and can be revoked by the project owner.
- The invitation is visible to the invited person after they sign in with the matching email address and open **Team workspace**.
- The invite creator can copy the generated invitation note and share it manually. Automated invitation email delivery is not connected yet.
- Members can view shared project work, create tasks assigned to themselves, and update tasks assigned to them.
- Viewers have read-only access to shared projects and tasks.
- Project owners can assign tasks to eligible collaborators, update project status, and remove collaborators.
- Project activity records project and task creation and updates.

## Reports

The Reports & Insights page summarizes project status, task completion, overdue work, task priorities, client records, and meetings scheduled in the next seven days. The CSV export includes the current summary and project progress rows.

## Data access

Collaboration tables use Row Level Security. Project membership is scoped to individual projects. The invitation acceptance function runs with invoker permissions and validates the signed-in account email against the invitation. Private helper functions used by RLS live in the non-exposed `private` schema.

## Current scope

Teams are currently project-based. Organisation-wide teams, automated invitation emails, task assignment notifications, advanced financial reporting, and cross-project workload planning remain future enhancements.
