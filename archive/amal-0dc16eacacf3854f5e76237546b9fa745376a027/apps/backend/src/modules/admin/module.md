# Admin
1. Purpose: moderation queue, auditable reports and case decisions.
2. Owned tables: admin_actions_log, moderation_queue, feature_flags.
3. Public API: registerAdminRoutes.
4. Commands/queries: create report, list moderation cases, assign/review/resolve/dismiss cases.
5. Events: Admin.ModerationReported, Admin.ModerationUpdated.
6. Dependencies: Accounts; other domain tables remain module-owned.
7. DoD: admin role, permission guards, bounded list and audit trail.
