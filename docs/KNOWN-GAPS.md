# Known gaps in the pinned AMAL snapshot

**Snapshot:** `0dc16eacacf3854f5e76237546b9fa745376a027`  
**Source date:** 2026-12-23  
**Rule:** this register prevents a reconstruction from confusing approved scope with delivered behavior. Re-check the live source and providers before acting on any item.

## Verified repository gaps at snapshot

| Area | Snapshot evidence | Status |
|---|---|---|
| Jobs & Recruitment backend | No `apps/backend/src/modules/jobs` directory; 13 modules found against 14 target domains in Constitution §4.1 | Planned / not implemented |
| Core tests | No app-level test script in `apps/core/package.json` | Test parity gap |
| Reels tests | No app-level test script in `apps/reels/package.json` | Test parity gap |
| Advertising tests | No app-level test script in `apps/advertising/package.json` | Test parity gap |
| PWA update coverage | Manifest/service worker found only in Core; Core worker was documented as fixed-cache with unconditional `skipWaiting` | ADR-009 not complete across all apps |
| PWA app parity | No verified manifest/service worker for Customer, Artisan, Reels, Advertising, or Admin in the inspected tree | Not verified / incomplete |
| OTP/SMS | Real Algeria-capable provider and abuse controls not selected/integrated | Production registration must fail closed |
| Media | Paid storage/transcoding provider deferred pending approved decision and cost approval | No claim of production media processing |
| Operational alerts | External log/error sink and alert delivery documented as unconfigured | Operational readiness gap |
| Edge rate limits | Edge limits for OTP/login flows documented as pending | Security/operational gap |
| Acceptance testing | Real-user acceptance and full production journeys not proven by source presence alone | Not verified |

## Important contradictions to resolve in AMAL before using it as a production release

- The current Constitution and Project State are the primary product/architecture references; historical decision-log entries may contain superseded assumptions (for example, an earlier Customer+Artisan unified frontend direction). Read the latest Constitution and state ledger, not isolated old notes.
- Release-readiness includes historical deployment statements. Its own reconciliation note says old deployment claims must be re-verified against live provider state.
- A successful CI run or source build does not prove remote Worker code, CORS behavior, Pages deployments, SMS delivery, backups, or production availability.
- The repository's architecture validator enforces selected boundaries; it is not a complete security audit or proof of all business invariants.

## Required treatment by a new maintainer

1. Re-check the pinned commit and current AMAL HEAD separately.
2. Preserve all approved product decisions and ADRs; record conflicts rather than silently rewriting history.
3. Do not invent credentials or production configuration.
4. Keep all database experiments isolated from production.
5. Do not claim any row above is resolved without new source/test/provider evidence.
6. Update this file whenever the Manara pin is advanced.
