# EmberDrop Security Specification

## 1. Data Invariants
1. **PII Isolation**: Legal name (`fullName`), `phone`, and `email` live strictly in `/users/{userId}/private/info` and are readable/writable only by `request.auth.uid == userId` (or verified admin).
2. **Public Profile Integrity**: Players may only create/update their own `/users/{userId}/public/profile`. Stats (`matchesPlayed`, `wins`) must start at `0` on creation and cannot be spoofed by players on update.
3. **Owner-Scoped Match History**: Players can only list, read, create, and delete entries under `/users/{userId}/myMatches/{tournamentId}` where `userId == request.auth.uid` and `incoming().userId == request.auth.uid`.
4. **Atomic Registration Sync**: When registering for a tournament stored in `/tournaments/{tournamentId}`, writing `/tournaments/{tournamentId}/registrations/{userId}` requires `exists(/tournaments/{tournamentId})` and atomic presence of `/users/{userId}/myMatches/{tournamentId}` via `existsAfter(...)`.
5. **Admin Protection**: Admin operations require `request.auth.token.email_verified == true` AND either the bootstrapped verified admin email or membership in `/admins/{uid}`.

## 2. Dirty Dozen Attack Payloads
1. Cross-user PII read: `GET /users/victim/private/info` as `attacker` -> DENIED.
2. Shadow field injection on profile create: `{ ..., "isAdmin": true }` -> DENIED (`hasOnly`).
3. Invalid Free Fire UID: `{ "ffUid": "abc123" }` -> DENIED (regex `^[0-9]{8,12}$`).
4. Oversized name: `{ "fullName": "A".repeat(120) }` -> DENIED (`size() <= 50`).
5. Fake timestamp on create: `{ "createdAt": "2020-01-01T00:00:00Z" }` -> DENIED (`== request.time`).
6. Score spoofing on public profile: `{ "wins": 999 }` on create or update -> DENIED.
7. Cross-user match injection: `CREATE /users/victim/myMatches/t1` as `attacker` -> DENIED.
8. Unverified email spoofing admin: `token.email == 'manikyt983@gmail.com', email_verified == false` -> DENIED.
9. Orphan tournament registration: `CREATE /tournaments/nonexistent/registrations/uid` -> DENIED (`exists` check).
10. ID poisoning: `CREATE /users/uid/myMatches/<1500-char-id>` -> DENIED (`isValidId`).
11. Leaderboard tampering by regular user: `WRITE /leaderboard/uid` with `points: 99999` -> DENIED.
12. Blanket list scraping on PII/private docs -> DENIED (no `list` allowed on `/private`).

## 3. Auth Provider Note
The Phone/Password registration tab creates Firebase Email/Password accounts mapped from validated phone digits (`<digits>@players.emberdrop.app`) so newly registered phone+password players have `email_verified: false` until email verification is configured. Therefore, owner-scoped profile writes enforce `isSignedIn() && request.auth.uid == userId` strictly, while privileged admin access strictly requires `request.auth.token.email_verified == true`.
