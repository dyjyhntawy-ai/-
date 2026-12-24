# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Product Integrity**: Every product must have a valid alphanumeric/numeric barcode (`4–32` chars), positive price, non-negative stock, and valid category (`seeds`, `popcorn`, `chips`, `bundles`). Only verified admins can create, update, or delete products.
2. **Store Settings Protection**: Only `settings/store` is publicly readable so checkout can calculate accurate delivery cost. Only verified admins can modify shop coordinates or pricing tiers.
3. **Customer PII Isolation**: `customers/{customerId}` contains personal phone numbers, email addresses, and exact home GPS coordinates. Reads and writes are strictly restricted to the owning user (`request.auth.uid == customerId`) or a verified admin. List queries require admin privilege or `resource.data.uid == request.auth.uid`.
4. **Order Ownership & Atomicity**: An order can only be created by a verified signed-in user for their own `customerId` (or by a verified admin) with initial status `'pending'` and server timestamps (`request.time`). Non-admin updates are restricted solely to cancelling a still-`'pending'` order (`affectedKeys().hasOnly(['status', 'updatedAt'])`).
5. **Terminal State Locking**: Once an order reaches `'delivered'` or `'cancelled'`, non-admins cannot mutate it.
6. **Admin Spoof Prevention**: `isAdmin()` verifies both `request.auth.token.email == 'dyjyhntawy@gmail.com'` AND `request.auth.token.email_verified == true`, or existence in `/admins/{uid}`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Product Write**: Anonymous `POST /products/hack` -> `PERMISSION_DENIED`.
2. **Spoofed Admin Email (Unverified)**: User with `email: 'dyjyhntawy@gmail.com'` and `email_verified: false` updating `/settings/store` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: User A reading `/customers/userB` -> `PERMISSION_DENIED`.
4. **Blanket Customer List Scraping**: Non-admin running `collection('customers')` without `where('uid', '==', auth.uid)` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection on Order Create**: Order payload containing `isPaid: true` or `adminOverride: true` -> `PERMISSION_DENIED` (`hasOnly` check).
6. **Status Shortcutting on Order Create**: Order created directly with `status: 'delivered'` -> `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: Creating `/orders/` with a 500-char ID or invalid characters (`../../etc`) -> `PERMISSION_DENIED` (`isValidId`).
8. **Fake Client Timestamp**: Order created with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
9. **Cross-User Order Spoofing**: User A creating an order with `customerId: 'userB'` -> `PERMISSION_DENIED`.
10. **Negative Total / Fee Poisoning**: Order with `total: -5000` or `deliveryFee: -1000` -> `PERMISSION_DENIED`.
11. **Unbounded Items Array (DoW)**: Order with `items.size() == 100` (> 30 max) -> `PERMISSION_DENIED`.
12. **Terminal State Reopen**: Non-admin updating a `'delivered'` order back to `'pending'` -> `PERMISSION_DENIED`.
