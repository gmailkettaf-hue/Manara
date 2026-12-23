# ADR-002: OTP Provider Boundary

- Status: Accepted for MVP development; production provider remains a release gate.
- Date: 2026-12-20
- Context: The production SMS provider must support delivery in Algeria, sender identity, delivery reporting, cost controls, and data-processing requirements. Those facts require vendor validation and cannot be assumed.
- Decision: Accounts depends on an OtpSender interface. Development and automated tests use a deterministic fixed OTP behind an explicit APP_ENV=dev|test guard; it must be rejected in staging and production. No production SMS vendor is selected in this ADR.
- Required before production: Select and verify an Algeria-capable provider, document credentials/secret bindings, delivery callbacks, retry policy, per-phone/IP limits, pricing, and failure handling in a superseding ADR.
- Consequences: Accounts can be implemented and tested without coupling domain logic to an SMS vendor. Production release remains blocked until the provider decision is recorded and implemented.
