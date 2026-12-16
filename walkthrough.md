# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded Admin Credentials | `src/utils/calculations.ts` | 150 | A hardcoded demo username and password (`admin` / `123`) were shipped in client-side JavaScript and auto-filled in the login modal. | High | Fixed | Removed client-side credential checks and replaced them with server-side salted `scrypt` password hashing, environment-secret override support (`ADMIN_PASSWORD`), and a one-time first-run admin setup flow. |
| Forgable Client-Side Admin Session | `src/context/StoreContext.tsx` | 135 | Admin login status was stored as a plain boolean in `localStorage` (`omac_admin_session_v1`), allowing anyone to bypass login via browser DevTools. | High | Fixed | Replaced `localStorage` auth flags with HMAC-SHA256 signed `Authorization: Bearer` tokens verified on the Express server and stored strictly in React memory. |
| Unauthenticated Admin Mutations | `src/context/StoreContext.tsx` | 280 | Menu edits, rental rates, slot status, and store settings mutated state only in the browser with no server-side authorization boundary. | High | Fixed | Added `server.ts` Express API routes (`/api/admin/*`) protected by `requireAdmin` middleware that validates the Bearer token before updating persisted server state. |
| Unsafe URL & Image Rendering | `src/components/Footer.tsx` | 107 | Dynamic Google Maps, Instagram, TikTok links, and menu image paths were rendered directly in `href` and `src` without checking URL protocols. | Medium | Fixed | Added `sanitizeExternalUrl` and `sanitizeImageUrl` in `src/utils/security.ts` (enforced in UI components and server payload validators) to allow only `http:`, `https:`, and safe `/assets/...` paths while blocking `javascript:` and `data:` schemes. |
| Missing Login Rate Limiting & Security Headers | `server.ts` | 1 | No server-side brute-force protection, request size cap, or HTTP security headers existed. | Medium | Fixed | Added a sliding-window login rate limiter (5 failed attempts per 15 minutes), `100kb` JSON payload limit, and safe response headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Password Storage & Secrets | `server/storeService.ts` | Passwords set via first-run setup are hashed with a random 16-byte salt and `scrypt` (`0o600` file permissions, ignored by git). Optional `ADMIN_PASSWORD` in `process.env` is compared in constant time and overrides stored hashes. |
| Session Tokens | `server/security.ts` | Bearer tokens are signed with HMAC-SHA256 using `SESSION_SECRET` (or an in-memory 32-byte random key), validated with `timingSafeEqual`, expire automatically, and are revoked on logout. |
| Client Storage Hygiene | `src/utils/security.ts` | Cart and rental drafts read from `localStorage` are validated for safe numeric bounds, allowed package IDs, and safe image paths, while legacy auth keys are cleared on startup. |
| Dependency Audit | `bun.lock` | Ran `bun audit` across 260 resolved packages with zero known vulnerabilities reported. |

## PoC Verification

### 1. Client-Side Admin Session Bypass & Unauthenticated Mutation
| Field | Value |
|---|---|
| Issue Type | Missing Server-Side Sign-In Check & Client-Trusted Auth Flag |
| Impact | High |
| Affected File | `server.ts:72` & `src/context/StoreContext.tsx:103` |
| Test Scenario | `PUT /api/admin/rental/slot-status` with `{ "status": "FULL" }` without an `Authorization: Bearer` header, plus browser check verifying `localStorage` contains no `omac_admin_session_v1` key after login. |

#### How It Was Fixed
Admin privileges are no longer read from `localStorage`. Every `/api/admin/*` endpoint passes through `requireAdmin`, which verifies the HMAC-SHA256 Bearer token and checks token revocation and expiry before executing any mutation.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated `PUT /api/admin/rental/slot-status` arrives at `server.ts` | Enters `requireAdmin` middleware |
| 2 | `extractBearerToken(req)` finds no Bearer token at `server.ts:56` | Returns `null` |
| 3 | `requireAdmin` responds with HTTP `401` and safe JSON error | **Mutation Blocked** |

#### Conclusion
**Fix Verified** - Setting flags in browser storage or calling admin endpoints without a valid server-signed Bearer token cannot modify store data.

---

### 2. Unsafe `javascript:` URL Injection in Store Links & Menu Images
| Field | Value |
|---|---|
| Issue Type | Unsafe URL Scheme in Dynamic `href` / `src` |
| Impact | Medium |
| Affected File | `src/utils/security.ts:28` & `server/security.ts:299` |
| Test Scenario | Submitting `javascript:alert(1)` as `mapsUrl` in `/api/admin/settings` or `image` in `/api/admin/menu`, and passing `javascript:alert(1)` to `sanitizeExternalUrl` / `sanitizeImageUrl`. |

#### How It Was Fixed
Both client rendering (`SafeImage`, `HeroSection`, `Footer`, `AdminDashboard`) and server route validators (`validateSettingsPayload`, `validateMenuItemPayload`) validate URLs through `new URL(...)`, permitting only `http:`, `https:`, or confined `/assets/...` image paths without traversal segments.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload `{ "mapsUrl": "javascript:alert(1)" }` reaches `PUT /api/admin/settings` | Enters `validateSettingsPayload` |
| 2 | `sanitizeExternalUrl` inspects `parsed.protocol` (`javascript:`) at `src/utils/security.ts:40` | Not in `http:`/`https:` allowlist; returns empty fallback |
| 3 | `validateSettingsPayload` returns `{ valid: false }` and server responds HTTP `400` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Unsafe URL schemes are rejected before storage and blocked during rendering.

---

### 3. Brute-Force Admin Login Attempts
| Field | Value |
|---|---|
| Issue Type | Missing Login Attempt Throttling |
| Impact | Medium |
| Affected File | `server.ts:154` & `server/security.ts:132` |
| Test Scenario | Sending 5 consecutive failed `POST /api/auth/login` requests followed by a 6th attempt from the same client IP. |

#### How It Was Fixed
`createRateLimiter` tracks failed login timestamps per IP in a 15-minute sliding window. On the 6th request, `/api/auth/login` rejects the attempt with HTTP `429` and a `Retry-After` header before password verification runs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | 5 failed login attempts record timestamps via `authRateLimiter.recordFailure` | Window reaches `maxAttempts` (5) |
| 2 | 6th request calls `authRateLimiter.check` at `server.ts:156` | `allowed` is `false` with cooldown seconds |
| 3 | Route returns HTTP `429` with `Retry-After` header | **Brute-Force Blocked** |

#### Conclusion
**Fix Verified** - Repeated failed login attempts are automatically throttled with a cooldown window.
