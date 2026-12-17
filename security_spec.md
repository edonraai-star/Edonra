# Security Specification for AIDO

## 1. Data Invariants
- Each chat session must belong to exactly one authenticated user identified by Firebase Auth `uid`.
- A session record under `/users/{userId}/sessions/{sessionId}` must have `userId == request.auth.uid`.
- Unauthenticated requests cannot read or write any session records.
- User A cannot read, list, create, update, or delete User B's session records.

## 2. The Dirty Dozen Attack Payloads & Test Vectors
1. **Unauthenticated Read**: Request GET `/users/user_123/sessions/session_abc` with `auth = null`. (Expected: DENY)
2. **Unauthenticated List**: Request LIST `/users/user_123/sessions` with `auth = null`. (Expected: DENY)
3. **Cross-User Read**: Request GET `/users/user_victim/sessions/session_abc` with `auth.uid = 'user_attacker'`. (Expected: DENY)
4. **Cross-User List**: Request LIST `/users/user_victim/sessions` with `auth.uid = 'user_attacker'`. (Expected: DENY)
5. **Cross-User Write**: Request CREATE `/users/user_victim/sessions/session_new` with `auth.uid = 'user_attacker'`. (Expected: DENY)
6. **Cross-User Delete**: Request DELETE `/users/user_victim/sessions/session_abc` with `auth.uid = 'user_attacker'`. (Expected: DENY)
7. **Cross-User Update**: Request UPDATE `/users/user_victim/sessions/session_abc` with `auth.uid = 'user_attacker'`. (Expected: DENY)
8. **Identity Spoofing on Create**: Request CREATE `/users/user_attacker/sessions/s1` with payload `userId: 'user_victim'`. (Expected: DENY)
9. **Invalid ID Injection**: Request GET `/users/user_123/sessions/invalid%20id%20with%20spaces`. (Expected: DENY)
10. **Shadow Key Poisoning**: Write to non-existent collection `/secrets/config` with any auth. (Expected: DENY)
11. **Legitimate Owner Read**: Request GET `/users/user_123/sessions/session_1` with `auth.uid = 'user_123'`. (Expected: ALLOW)
12. **Legitimate Owner Write**: Request CREATE `/users/user_123/sessions/session_1` with `auth.uid = 'user_123'` and matching `userId: 'user_123'`. (Expected: ALLOW)
