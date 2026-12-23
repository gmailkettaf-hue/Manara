# ADR-001: Password Hashing

- Status: Accepted for MVP; benchmark required before production rollout.
- Date: 2026-12-20
- Context: Cloudflare Workers WebCrypto is available without native Node addons. Argon2id is not a built-in WebCrypto primitive and would add a WASM/runtime dependency.
- Decision: Use PBKDF2-HMAC-SHA-256 through WebCrypto, with a unique cryptographically random 16-byte salt per credential, 32-byte derived key, and 600,000 iterations. Persist a versioned encoding containing algorithm, iteration count, salt, and derived key. Never persist plaintext passwords.
- Verification: Parse only supported versioned formats and compare derived bytes in constant time. Rehash on successful login when parameters are upgraded.
- Consequences: This is portable in Workers and avoids native dependencies. CPU cost must be benchmarked against the deployed Workers CPU budget and rate-limited. If the benchmark fails the budget, stop release and revise this ADR rather than silently lowering parameters.
- Migration: Store algorithm/version/parameters with each credential so future migration is possible.
