# Heritage AI Security Specification

## 1. Data Invariants
1. **Owner Isolation**: Every user profile (`/users/{userId}`) and feedback record (`/feedback/{feedbackId}`) belongs strictly to its authenticated owner (`uid == request.auth.uid`), with PII (`email`) never exposed to non-owners or unauthenticated readers.
2. **Expert Verification Integrity**: Only verified administrators or active expert reviewers listed in `/experts/{uid}` may transition an inscription's `verificationStatus` to `"Expert Verified"` or write `expertNotes`, `expertReferences`, `verifiedByUid`, and `verifiedByName`. Ordinary owners can create records only as `"AI Generated"` and may only request `"Pending Expert Review"`.
3. **Immutable Provenance**: `ownerId`, `id`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **No Self-Assigned Roles**: Users cannot create or mutate `/experts/{userId}` or `/admins/{userId}` unless they are the bootstrapped verified admin (`meekshipatel@gmail.com`).
5. **Bounded Payloads**: Every string field, array field, and document path ID has explicit length and character bounds to prevent oversized writes.
6. **Verified Auth Gate**: All writes require authenticated users with `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Verification Escalation**: Owner creates `/inscriptions/ins_1` with `verificationStatus: "Expert Verified"`. Expected: `PERMISSION_DENIED`.
2. **Owner Update to Verified**: Owner updates their own `/inscriptions/ins_1` changing `verificationStatus` from `"AI Generated"` to `"Expert Verified"`. Expected: `PERMISSION_DENIED`.
3. **Shadow Ghost Field**: Owner writes `/inscriptions/ins_1` including an undeclared field `isVerified: true`. Expected: `PERMISSION_DENIED`.
4. **Cross-Owner Spoofing**: User A creates `/inscriptions/ins_2` with `ownerId: "user_B"`. Expected: `PERMISSION_DENIED`.
5. **Expert Self-Appointment**: Non-admin user writes `/experts/user_A` with `active: true`. Expected: `PERMISSION_DENIED`.
6. **Unverified Admin Email Spoof**: User with email `meekshipatel@gmail.com` and `email_verified: false` tries to write `/experts/user_A`. Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: Owner writes `/inscriptions/${'a'.repeat(200)}` with oversized/invalid ID. Expected: `PERMISSION_DENIED`.
8. **PII Scraping**: User B reads `/users/user_A` containing email address. Expected: `PERMISSION_DENIED`.
9. **Blanket List Scraping**: Unauthenticated or unauthorized user queries all `/inscriptions` without matching `ownerId`, `Expert Verified`, or expert/admin role. Expected: `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: Owner updates `/inscriptions/ins_1` changing `ownerId` or `createdAt`. Expected: `PERMISSION_DENIED`.
11. **Backdated Timestamp**: Owner creates `/inscriptions/ins_3` with client-forged `createdAt` != `request.time`. Expected: `PERMISSION_DENIED`.
12. **Terminal Verified Lock**: Owner attempts to overwrite `transcription` or `verificationStatus` after record is `"Expert Verified"`. Expected: `PERMISSION_DENIED`.
