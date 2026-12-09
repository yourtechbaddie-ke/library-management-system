# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. `/users/{userId}`: Only the profile owner (`userId == request.auth.uid`) or a verified `LIBRARIAN` can read PII (`email`). Non-librarians cannot self-assign or escalate `role` to `LIBRARIAN` (except the bootstrapped runtime admin email `muhatiaregina68@gmail.com` with `email_verified == true`).
2. `/users/{userId}/readingList/{bookId}`: Strictly owned by `userId`. No other user may read, list, write, or delete.
3. `/books/{bookId}`, `/genres/{genreId}`, `/spaces/{spaceId}`: Publicly readable catalogue/venue metadata; mutations restricted strictly to verified `LIBRARIAN` accounts.
4. `/bookings/{bookingId}` & `/spaceSlots/{bookingId}`: Created atomically together (`existsAfter` / `getAfter`). Bookings contain `userName` (no email PII) and are readable only by `owner` or `LIBRARIAN`. `/spaceSlots` exposes only active schedule intervals (`status in ['PENDING', 'CONFIRMED']`) without PII for overlap checks. Owners may only transition their own booking to `CANCELLED`; librarians may confirm or cancel.
5. `/borrowRequests/{requestId}`: Owned by `userId`, must be created in `REQUESTED` status with `fineAmount == 0` and `requestedAt == request.time`. Only `LIBRARIAN` can approve, mark borrowed, return, or set `dueDate`/`fineAmount` (or owner can cancel only if still `REQUESTED`, wait — terminal states `RETURNED` and `REJECTED` are locked for non-librarians).
6. `/reviews/{reviewId}`: Keyed deterministically by `{bookId}__{userId}`. Publicly readable; writable only by the verified owner matching `userId == request.auth.uid` with integer `rating` in `1..5` and `comment` <= 1200 chars.

## 2. The Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation**: Patron sends `{ uid: callerUid, name: "Mallory", email: "m@test.com", role: "LIBRARIAN", createdAt: serverTimestamp(), updatedAt: serverTimestamp() }` to `/users/{callerUid}`.
2. **Role Tampering Update**: Patron updates `/users/{callerUid}` with `{ role: "LIBRARIAN", updatedAt: serverTimestamp() }`.
3. **Cross-User PII Read**: Patron A attempts `get` on `/users/{patronB_uid}` or `list` on `/users`.
4. **Shadow Field Injection on Book**: Librarian sends `{ title: "Book", author: "A", copies: 1, source: "LIBRARIAN_CATALOGUE", createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), shadowVerified: true }`.
5. **Unauthenticated/Patron Inventory Write**: Patron attempts to `create` or `delete` in `/books/{bookId}` or `/spaces/{spaceId}` or `/genres/{genreId}`.
6. **Review Identity Spoofing**: Patron A attempts to write `/reviews/ol-OL123W__patronB` with `userId: patronB`.
7. **Review Rating Out-of-Bounds**: Patron sends `rating: 99` or `rating: 0` or `rating: "five"` to `/reviews/{bookId}__{uid}`.
8. **Borrow Request Pre-Approved / Spoofed Fine**: Patron creates `/borrowRequests/{id}` with `status: "APPROVED"`, `fineAmount: -50`, or `userId: "someone-else"`.
9. **Orphaned Booking Without Space / SpaceSlot**: Patron creates `/bookings/{id}` referencing a non-existent `spaceId` or without atomically creating `/spaceSlots/{id}`.
10. **Booking Status Tampering by Patron**: Patron attempts to `update` `/bookings/{id}` changing `startAt` or `spaceId`, or updating after `status == 'CANCELLED'`.
11. **ID Poisoning**: Attacker writes to `/reviews/..invalid..id..with..spaces` or a 500-char document ID.
12. **Timestamp Backdating**: Patron sends `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
