# Ticket Booking System API

A production-grade RESTful API built with **Node.js, Express, PostgreSQL, Sequelize ORM, and Redis** for event ticketing and reservation management.

**Extended & Hardened by:** [Naguru Sai Manoj Bhargav](https://github.com/ManojBhargav77)  
**Repository:** [github.com/ManojBhargav77/Ticket_booking_system](https://github.com/ManojBhargav77/Ticket_booking_system)

---

## 👥 Credits and My Changes

This project is an extended and hardened version of the open-source ticket booking system originally created by **Alvin Wanjala** ([`alvyynm/ticketbookingsystem`](https://github.com/alvyynm/ticketbookingsystem)).

### My Contributions & Bug Fixes (Naguru Sai Manoj Bhargav):
1. **Eliminated Overbooking Race Condition:** Replaced the vulnerable read-outside-transaction pattern with pessimistic row-level locking (`Event.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE })` -> `SELECT ... FOR UPDATE`) and atomic decrement within an ACID transaction, preventing lost updates and overselling during concurrent bookings.
2. **Prevented Admin Privilege Escalation:** Blocked client-supplied `role` overrides in `authController.signup`, strictly enforcing default `'user'` role creation.
3. **Fixed Missing `User` Import Crash:** Resolved fatal `User is not defined` crash in `signupValidation.js`.
4. **Fixed Early Return Crashes:** Added `return` to early responses across `eventController.js` and `ticketController.js`, eliminating `Cannot set headers after they are sent` exceptions.
5. **Shared Redis Connection & Cache Invalidation:** Replaced per-request client creation with a singleton Redis client in `src/services/redisClient.js` (preventing connection leaks) and implemented explicit cache invalidation (`DEL events`) on event creation, update, and deletion.
6. **Asynchronous Email Dispatches:** Decoupled external transactional email dispatches (Resend API) from the critical database transaction path.
7. **Corrected HTTP Status Codes:** Fixed `getTicketById` returning 404 on success, 404 for fully-booked events (now 409), and 500 for invalid JWTs (now 401).

---

## 🚀 Key Architectural Highlights

- **Concurrency & Pessimistic Row-Level Locking:** Prevents overbooking race conditions by executing `SELECT ... FOR UPDATE` via `Event.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE })` and atomically decrementing available seats within an ACID transaction.
- **Role-Based Access Control (RBAC):** Admin privilege protection with stateless JWT authentication (`jsonwebtoken`) and bcrypt password hashing (`bcryptjs`).
- **Distributed Caching (Cache-Aside):** Event listings are cached in Redis with automatic cache invalidation (`DEL events`) whenever events are created, updated, or soft-deleted/archived.
- **Connection Management:** Single persistent Redis client connection pool to eliminate socket leaks.
- **Reservation Limits:** Server-enforced quota allowing a maximum of 5 seats per user per event.
- **Asynchronous Notifications:** Transactional email confirmations dispatched via Resend API outside critical database transactions.
- **Security & Reliability:** Integrated with `helmet`, `cors`, `compression`, cookie parsing, and request logging with `winston`.

---

## 📚 Documentation & Guides

1. [Getting Started & API Reference](getting-started.md)
2. [System Design Documentation](system-design-doc.md)

---

## 📜 License
This project is open-source under the [MIT License](LICENSE).  
Copyright (c) 2024 Alvin Wanjala.  
Modifications copyright (c) 2026 Naguru Sai Manoj Bhargav.
