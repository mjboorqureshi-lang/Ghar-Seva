# Ghar Seva Security Specification (Phase 0)

## 1. Data Invariants
1. A `Booking` in `/bookings/{bookingId}` never stores Customer PII (`customerName`, `mobileNumber`, `address`). Customer PII lives strictly in `/bookings/{bookingId}/private/contact`.
2. A `Booking` cannot be created without atomically creating `/bookings/{bookingId}/private/contact` in the same batch (`existsAfter`).
3. A `Karigar` starts on registration with exactly `freeJobsRemaining == 5`, `walletBalance == 0`, and `totalJobsAccepted == 0`.
4. A `Karigar` can only read `/bookings/{bookingId}/private/contact` after accepting that booking (`acceptedByKarigarUid == request.auth.uid` and `status in ['accepted', 'completed']`).
5. Accepting an open job atomically requires either `freeJobsRemaining > 0` (decrementing `freeJobsRemaining` by 1 with `commissionCharged == 0`) or `freeJobsRemaining == 0 && walletBalance >= 100` (decrementing `walletBalance` by 100 with `commissionCharged == 100`).
6. A `RechargeRequest` can only transition from `pending` to `approved` or `rejected` by an authenticated Admin (`mjboorqureshi@gmail.com` or `/admins/{uid}`).
7. Customers never receive Karigar mobile numbers in `/bookings` (`acceptedByKarigarName` only).

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Grant Free Jobs on Signup**: Karigar creates `/karigars/{uid}` with `freeJobsRemaining: 99`.
2. **Self-Credit Wallet on Signup**: Karigar creates `/karigars/{uid}` with `walletBalance: 5000`.
3. **Self-Credit Wallet on Update**: Karigar updates `/karigars/{uid}` adding `+1000` to `walletBalance`.
4. **Accept Job with 0 Free Jobs & 0 Balance**: Karigar updates `/bookings/{id}` to `accepted` without deducting wallet in `/karigars/{uid}`.
5. **PII Snooping Before Accept**: Karigar reads `/bookings/{id}/private/contact` while booking `status == 'open'`.
6. **Cross-Karigar PII Snooping**: Karigar B reads `/bookings/{id}/private/contact` accepted by Karigar A.
7. **Self-Approve Recharge**: Karigar updates `/recharges/{id}` setting `status: 'approved'`.
8. **Double-Approve Recharge**: Admin attempts to update `/recharges/{id}` when `existing.status == 'approved'`.
9. **Shadow Field Injection**: Client sends `isAdmin: true` or `extraField: 'x'` on `/karigars/{uid}` or `/bookings/{id}`.
10. **ID Poisoning**: Client writes to `/bookings/` with a 200-char invalid document ID containing spaces or `/`.
11. **Timestamp Spoofing**: Client sets `createdAt` in the past or future instead of `request.time`.
12. **Unscoped List Scraping**: Unauthenticated or non-admin user attempts unbounded `list` of `/karigars` or `/recharges`.
