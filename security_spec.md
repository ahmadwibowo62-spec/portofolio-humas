# Security Specification — HumasLoka

## 1. Data Invariants
1. **Public Transparency vs. Write Authority**: `mou_partners`, `activity_gallery`, and `publication_proofs` are publicly readable (`get`, `list`) without login, but `create`, `update`, and `delete` require a verified HUMAS admin (`isAdmin()`).
2. **PII Isolation (`partnership_inquiries`)**: Public visitors can submit new partnership inquiries (`create`) ONLY with `status == 'Baru'` and server-enforced `createdAt == request.time`. Because inquiries contain `email` and `phone` PII, `get`, `list`, `update`, and `delete` are strictly restricted to `isAdmin()`.
3. **Immutable Audit & Temporal Integrity**: `createdAt` and `createdBy` (where present) are immutable after creation, and `createdAt` / `updatedAt` must equal `request.time`.
4. **Strict Key & Size Governance**: Every document write validates `hasAll` and `hasOnly` on keys, enforces string length boundaries, regex-validates document IDs and dates, and bounds array lengths (`images.size() >= 1 && images.size() <= 10`).
5. **Verified Identity**: `isAdmin()` mandates `request.auth != null && request.auth.token.email_verified == true` and membership in `/admins/{uid}` or the bootstrapped admin email `ahmadwibowo62@guru.sma.belajar.id`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated MoU Create**: Anonymous/public client tries to insert into `mou_partners` -> `PERMISSION_DENIED`.
2. **Non-Admin Signed-In MoU Delete**: Authenticated regular user (not in `/admins` and not verified admin email) tries to delete `mou_partners/{id}` -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: User with `email: 'ahmadwibowo62@guru.sma.belajar.id'` and `email_verified: false` tries to create `mou_partners/{id}` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on MoU**: Admin payload includes extra ghost field `isFeaturedOfficial: true` -> `PERMISSION_DENIED`.
5. **Public PII Scraping on Inquiries**: Unauthenticated or non-admin user tries `get` or `list` on `partnership_inquiries` -> `PERMISSION_DENIED`.
6. **Inquiry Status Shortcutting**: Public visitor submits `partnership_inquiries` with `status: 'Selesai'` instead of `'Baru'` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Client submits `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: Admin update attempts to alter `createdAt` or `createdBy` on `mou_partners` -> `PERMISSION_DENIED`.
9. **Resource Poisoning via Oversized ID**: Client attempts write to `/mou_partners/<200-char-invalid-id>` -> `PERMISSION_DENIED`.
10. **Array Bomb on Activity Gallery**: Admin submits `activity_gallery` with 25 images (`> 10` limit) -> `PERMISSION_DENIED`.
11. **Malformed Article URL on Publication Proof**: Admin submits `articleUrl: "javascript:alert(1)"` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Non-admin authenticated user attempts to write their own UID into `/admins/{uid}` -> `PERMISSION_DENIED`.
