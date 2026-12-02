# StylesIndia Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **PII Isolation**: Email addresses, phone numbers, saved shipping addresses, and personal height/weight measurements are stored under `/users/{userId}/private/{docId}` and `/users/{userId}/addresses/{addressId}` and are strictly readable only by the authenticated owner (`request.auth.uid == userId`) or a verified Admin.
2. **No Self-Assigned Admin Privileges**: Users creating `/users/{userId}` can only assign `role == 'customer'`. Admin privileges are verified strictly via `isAdmin()` checking `request.auth.token.email == 'somyaj181@gmail.com' && request.auth.token.email_verified == true` or `/admins/{uid}`.
3. **Order Integrity & Terminal State Locking**: Customers can create orders strictly for their own `userId == request.auth.uid` with initial status `'Order Placed'` (or `'Confirmed'` only when `paymentStatus == 'PAID'` for verified online checkout). Once an order reaches `'Delivered'` or `'Cancelled'`, customers cannot mutate it. Only admins may update fulfillment status across shipping milestones.
4. **Catalog & Configuration Authority**: Only verified admins may create, edit, or delete `/products`, `/categories`, `/coupons`, and `/siteSettings`.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps on write operations must match `request.time`, and `createdAt` / `userId` are immutable on updates.
6. **Support Ticket Isolation**: Any customer may submit a support ticket with status `'Open'`, strict field sizes, and `createdAt == request.time`, but cannot read or list other customers' tickets.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Admin Role Escalation**: Non-admin creates `/users/{uid}` with `role: "admin"` -> DENIED.
2. **Ghost / Shadow Field Injection**: Customer updates `/users/{uid}/private/profile` injecting `{ isVerifiedVip: true }` -> DENIED via `hasOnly`.
3. **Unverified Admin Email Spoof**: Request with `email: "somyaj181@gmail.com"` and `email_verified: false` tries to create `/products/p1` -> DENIED.
4. **Cross-User PII Read**: User B attempts `get` on `/users/userA/private/profile` -> DENIED.
5. **Cross-User Order List Scraping**: User B runs `list` on `/orders` without `userId == request.auth.uid` -> DENIED.
6. **Order Status Self-Promotion**: Customer updates `/orders/{id}` changing `status` to `'Delivered'` or `totalAmount` to `1` -> DENIED.
7. **Terminal Order Mutation**: Customer attempts to cancel an already `'Delivered'` order -> DENIED.
8. **ID Poisoning**: Attacker writes to `/products/<200-char-invalid-id!@#>` -> DENIED via `isValidId`.
9. **Oversized String Resource Poisoning**: Attacker submits a 50KB `message` to `/supportTickets/{id}` -> DENIED via `.size() <= 3000`.
10. **Array Flood Attack**: Attacker submits 500 colors in `preferredColors` on `/users/{uid}/private/profile` -> DENIED via `.size() <= 10`.
11. **Backdated Timestamp Tampering**: Customer creates `/orders/{id}` with `createdAt` set to a client-forged past timestamp -> DENIED via `incoming().createdAt == request.time`.
12. **Impersonated Review**: User B creates a `/reviews/{id}` with `userId: "userA"` -> DENIED via `incoming().userId == request.auth.uid`.
