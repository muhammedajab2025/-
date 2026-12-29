# Security Specification — Corvex Architectural Platform (`منصة كورفيكس`)

## 1. Data Invariants & Master Source of Truth
1. **Workspace Isolation**: Every top-level operational entity (`tenders`, `projects`, `claims`, `employees`, `equipment`, `contracts`, `transactions`, `hseLogs`) carries an immutable `ownerId` matching `request.auth.uid`, and requires `request.auth.token.email_verified == true` for all reads and writes.
2. **Relational Integrity**:
   - `claims` and `hseLogs` reference a valid `projectId` belonging to the same authenticated `ownerId` (verified via `existsAfter` / `getAfter` so both standalone writes and atomic seed batches are validated).
3. **Immutable Audit Fields**: `ownerId` and `createdAt` can never change after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
4. **Terminal State Locking**:
   - `tenders` with `stage == 'awarded'` are locked from further edits.
   - `projects` with `status == 'completed'` are locked from further edits.
   - `claims` with `status == 'collected'` are locked from further edits.
   - `contracts` with `status == 'closed'` are locked from further edits.
5. **Strict Key & Size Boundaries**: Every write validates required keys (`hasAll`), forbids extra shadow keys (`hasOnly`), enforces bounded string lengths (`<= maxLength`), and validates IDs against `^[a-zA-Z0-9_\-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Create**: Creating a `tenders` doc without `request.auth`.
2. **Unverified Email Write**: Creating a `projects` doc when `request.auth.token.email_verified == false`.
3. **Identity Spoofing**: Creating a `projects` doc with `ownerId: "victim-uid"` while authenticated as `"attacker-uid"`.
4. **Shadow Field Injection**: Updating a `tenders` doc with an undocumented field `isApproved: true` or `adminOverride: true`.
5. **ID Poisoning**: Creating or reading `/projects/` with a 2,000-character document ID or invalid characters (`../admin`).
6. **Client Timestamp Forgery**: Creating a `transactions` doc with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **Orphaned Claim Write**: Creating a `claims` doc referencing a non-existent `projectId` or another user's `projectId`.
8. **Cross-Tenant List Query**: Listing `/tenders` without scoping to `ownerId == request.auth.uid`.
9. **Terminal State Bypass**: Updating a `claims` doc whose existing `status` is `'collected'` back to `'pending'`.
10. **Owner Hijack on Update**: Updating a `contracts` doc to reassign `ownerId` to another UID.
11. **Value/Type Poisoning**: Updating `projects.progress` to `"100%"` (string) or `-50` or `999` (out-of-range number).
12. **Buffer Exhaustion String**: Writing a 50,000-character string into `tenders.title` or `hseLogs.summary`.
