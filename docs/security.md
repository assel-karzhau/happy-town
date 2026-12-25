# Security rules

## Sign-in protection (ASVS 6.1.1, 6.3.1)

| Setting | Value | Where |
| --- | --- | --- |
| Failed attempts per IIN from one address | 5 in 10 minutes | `lib/auth/login-rate-limit.ts` |
| Failed attempts from one address, all IINs | 30 in 10 minutes | same |
| Storage | PostgreSQL table `login_throttles`, HMAC keys, shared by all instances | same |
| Reset | A successful sign-in clears the IIN and address counter; otherwise the window expires | same |

The IIN counter is per address so that someone who knows an IIN cannot lock its owner out from elsewhere.
The trade-off: guessing one account from many addresses is not capped per account. Review `LOGIN_FAILED` audit events.
The client address is the first `x-forwarded-for` value. This is trustworthy only behind a proxy that overwrites
the header (Vercel does). Without such a proxy, add one before exposing the application.

## Sessions (ASVS 7.2.4, 7.4.1)

A JWT lasts at most 8 hours and is accepted only while its row in `auth_sessions` is not revoked. Sign-out,
signing in again from the same browser, a password change and archiving a user revoke it.

## Authorization (ASVS 8.1.1)

Every page and API handler checks the role and record ownership on the server. Unrelated records answer 404.

| Function | ADMIN | TEACHER | PARENT |
| --- | --- | --- | --- |
| Accounts, students, groups, relations, catalogs, archive | all | no | no |
| Payments | all | no | no |
| Lessons, attendance, homework, tests, words | through the service layer | groups currently assigned to them | no |
| Monthly assessments and reviews | through the service layer | own groups, under their own identity | published ones of linked children |
| Student records | all | students actively enrolled in their groups | linked, non-archived relations only |
| Own profile | — | name and phone | name and phone |

Archived or inactive users are refused on every request. API writes whose `Origin` is another site are rejected.
