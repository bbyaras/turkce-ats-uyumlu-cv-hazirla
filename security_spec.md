# Security Specification — CV Röntgeni Firestore Rules

## 1. Data Invariants

1. **Strict Ownership & PII Isolation (`/users/{userId}`)**: A user profile contains PII (`email`). Only the authenticated owner (`request.auth.uid == userId`) can `get`, `create`, `update`, or `delete` their own document. Listing `/users` is strictly forbidden.
2. **Verified Identity on Writes**: Every create, update, and delete operation requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate on Subcollections (`/users/{userId}/analyses/{analysisId}`)**: An analysis record cannot be created or updated unless the parent `/users/{userId}` document exists and belongs to `request.auth.uid`, and `ownerId` strictly equals `userId` and `request.auth.uid`.
4. **Strict Schema & No Shadow Fields**: Both `UserProfile` and `SavedAnalysisRecord` enforce exact key sets (`hasAll` + `hasOnly`), exact field types, `.size()` bounds on every string, enum checks, numeric bounds (`0..100`), and `isValidId()` on single-document path IDs.
5. **Immutable Identity & Server Timestamps**: `uid`, `email`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt` (on create) and `updatedAt` (on create and update) must equal `request.time`.
6. **Secure List Queries**: `allow list` on `/users/{userId}/analyses/{analysisId}` explicitly enforces `isOwner(userId) && resource.data.ownerId == request.auth.uid` on the server rather than trusting the client.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Class | Target Path | Malicious Payload / Context | Expected |
|---|---|---|---|---|
| 1 | Unauthenticated Read | `/users/userA` | `auth: null`, `get` | `PERMISSION_DENIED` |
| 2 | Cross-User PII Read | `/users/userA` | `auth: userB`, `get` | `PERMISSION_DENIED` |
| 3 | User Directory Scraping | `/users` | `auth: userA`, `list` | `PERMISSION_DENIED` |
| 4 | Unverified Email Write | `/users/userA` | `auth: { uid: "userA", email_verified: false }`, `create` | `PERMISSION_DENIED` |
| 5 | Shadow Field Injection | `/users/userA` | `create` with extra field `"isAdmin": true` | `PERMISSION_DENIED` |
| 6 | Email Spoofing on Create | `/users/userA` | `auth.token.email: "a@x.com"`, payload `"email": "victim@x.com"` | `PERMISSION_DENIED` |
| 7 | Immutable Field Tampering | `/users/userA` | `update` modifying `createdAt` or `email` or `uid` | `PERMISSION_DENIED` |
| 8 | Client Timestamp Forgery | `/users/userA` | `create` with client-forged `createdAt` != `request.time` | `PERMISSION_DENIED` |
| 9 | Resource Poisoning (DoW) | `/users/userA` | `update` with `targetRole` length 200 (> 100 max) | `PERMISSION_DENIED` |
| 10 | Orphaned Subcollection Write | `/users/userA/analyses/a1` | `create` when `/users/userA` does not exist (Master Gate) | `PERMISSION_DENIED` |
| 11 | Owner Spoofing in Analysis | `/users/userA/analyses/a1` | `create` by `userA` with `"ownerId": "userB"` | `PERMISSION_DENIED` |
| 12 | Value / Path Poisoning | `/users/userA/analyses/bad$id!` | `create` with invalid ID chars or `score: 999` or `fileExt: "exe"` | `PERMISSION_DENIED` |
