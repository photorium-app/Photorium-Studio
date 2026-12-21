# Photorium Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A `users/{userId}` document belongs strictly to `request.auth.uid == userId`; users can only create with `role == 'user'`, `authProvider in ['google', 'facebook', 'apple', 'password']`, and cannot escalate to `'admin'`.
2. Subcollections `billing/{stateId}`, `orders/{orderId}`, `cloudPhotos/{cloudId}`, `cloudFolders/{folderId}`, `cloudPresets/{presetId}`, `cloudCollections/{collId}`, and `analyticsEvents/{eventId}` require parent `/users/{userId}` existence, verified identity (`email_verified == true` or verified OAuth provider `google.com` / `facebook.com` / `apple.com`), and matching `uid == request.auth.uid`.
3. `billing/{stateId}` and `orders/{orderId}` restrict `provider` strictly to `['whop']` and allow only validated subscription transitions (`trial -> expired`, verified order unlock `-> pro` requiring order `exists()`, or `pro -> canceled`).
4. A `vip_requests/{requestId}` document can only be created by the authenticated user with `requestId == request.auth.uid`, `uid == request.auth.uid`, `requested_tier in ['pro', 'full_academy']`, `status == 'pending'`, and server timestamps `createdAt == request.time` / `updatedAt == request.time`.
5. Users can never update `status` to `'approved'` or `'rejected'`, nor edit `vip_requests/{requestId}` once `status != 'pending'`.
6. Only a verified Firebase admin (`kiroemad374@gmail.com` strictly requiring `email_verified == true`, or doc in `/admins/{uid}`) may transition `vip_requests/{requestId}` to `status: 'approved'` or `'rejected'`.
7. No unauthenticated or non-owner user may read or list PII (`email`, `note`, `orders`, `billing`, `vip_requests`).

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Self-approval on create**: `vip_requests/{uid}` with `status: "approved"` -> DENIED (`incoming().status == 'pending'`).
2. **Self-approval on update**: `vip_requests/{uid}` updating `status` from `"pending"` to `"approved"` as regular user -> DENIED (`affectedKeys().hasOnly(['requested_tier', 'note', 'updatedAt'])`).
3. **Cross-user request spoofing**: Creating `vip_requests/otherUid` or setting `uid: "otherUid"` -> DENIED (`requestId == request.auth.uid && incoming().uid == request.auth.uid`).
4. **Email spoofing for admin privilege**: Setting `email_verified: false` while `token.email == "kiroemad374@gmail.com"` -> DENIED (`isBootstrapAdmin()` mandates `email_verified == true`).
5. **Shadow field injection on `vip_requests` or `billing/state`**: Adding `{ isAdmin: true, plan: "lifetime_vip" }` -> DENIED (`keys().hasOnly(...)`).
6. **Oversized `note` / Denial-of-Wallet poisoning**: `note` string > 500 chars or ID > 128 chars -> DENIED (`isValidId` + `note.size() <= 500`).
7. **Editing terminal request**: Regular user modifying `note` or `requested_tier` after `status == 'approved'` or `'rejected'` -> DENIED (`existing().status == 'pending'`).
8. **Role escalation on `/users/{uid}`**: Creating or updating `/users/{uid}` with `role: "admin"` -> DENIED (`role == 'user'`).
9. **Blanket `vip_requests` list scrape**: Regular user calling `getDocs(collection(db, 'vip_requests'))` without filtering to own `uid` or verified email -> DENIED (`allow list` enforces `resource.data.uid == request.auth.uid` or verified `email`).
10. **Client-forged timestamp**: Creating `vip_requests/{uid}` or `/users/{uid}` with `createdAt` in the past instead of `serverTimestamp()` -> DENIED (`createdAt == request.time`).
11. **Mutating immortal `createdAt` / `email` on `vip_requests` update**: Changing `createdAt`, `uid`, or `email` during update -> DENIED (`incoming().field == existing().field`).
12. **Self-assigning `/admins/{uid}` or unlocking `pro` without server order**: Regular user creating `/admins/{uid}` (`allow write: if false;`) or setting `billing/state.plan = 'pro'` without an existing order doc -> DENIED.
13. **Unsupported billing provider or OAuth bypass for unverified email/password user**: Writing `provider: "cash"` or writing subcollections with unverified `password` account (`email_verified: false`) -> DENIED.
