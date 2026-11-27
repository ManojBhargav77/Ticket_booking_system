# Ticket Booking System API

A production-grade RESTful API built with **Node.js, Express, PostgreSQL, Sequelize ORM, and Redis** for event ticketing and reservation management.

**Author:** [Naguru Sai Manoj Bhargav](https://github.com/ManojBhargav77)  
**Repository:** [github.com/ManojBhargav77/Ticket_booking_system](https://github.com/ManojBhargav77/Ticket_booking_system)

---

## 🚀 Key Architectural Highlights

- **Concurrency & Pessimistic Row-Level Locking:** Prevents overbooking race conditions by executing `SELECT ... FOR UPDATE` via `Event.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE })` and atomically decrementing available seats within an ACID transaction.
- **Role-Based Access Control (RBAC):** Admin privilege protection (prevents client-side role escalation during signup) with stateless JWT authentication (`jsonwebtoken`) and bcrypt password hashing (`bcryptjs`).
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
This project is licensed under the [MIT License](LICENSE).
