# External dependencies and restoration boundary
Status: preliminary; reconcile against all source configuration before production restoration.

Source code alone cannot restore:
- Cloudflare account ownership, Workers, Pages projects, D1 databases, R2 buckets, DNS zones, routes, access policies, and account-level settings.
- Worker environment secrets and API tokens. Record secret names and purpose only, never values.
- SMS/OTP provider account, sender registration, delivery balance, and credentials.
- Email delivery/domain authentication and provider account.
- Video/media storage, processing/transcoding, CDN configuration, and provider credentials.
- Production customer, artisan, advertising, and other live records.
- Domain registrations, certificates, DNS records, and production routing.
- GitHub repository permissions, Actions secrets/variables, deploy environments, and protection rules.

For each dependency, create an entry with: owner, service, purpose, required resource names, local substitute, restore procedure, authorization gate, and validation check.

Never copy production data or secrets into Manara. Production restoration is a separately approved operation, not part of source reconstruction.
