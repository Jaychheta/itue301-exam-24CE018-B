# MediSlot Clinic Appointment Booking System

**ITUE301: Advanced Web Development Frameworks — Set B**  
A full-stack clinic appointment booking platform built with **React (Vite)**, **Express.js**, and **MongoDB (Mongoose)** featuring JWT authentication, role-based access control, lazy-loaded routes, in-memory caching (`node-cache`), and event-driven background reminders (`EventEmitter`).

---

## Project Structure

```
/backend    Express.js REST API, Mongoose models, middleware, cache, EventEmitter
/frontend   React (Vite) SPA with AuthContext, ProtectedRoute, and lazy-loaded DoctorPanel
```

---

## Setup & Run Instructions

### 1. MongoDB Setup
1. Create a MongoDB Atlas cluster (or run a local MongoDB instance).
2. Whitelist your IP (e.g., `0.0.0.0/0` in Atlas Network Access) and create a database user.
3. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI`, `JWT_SECRET`, and `PORT`:
   ```env
   MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/medislot?retryWrites=true&w=majority
   JWT_SECRET=your_jwt_secret_here
   PORT=5000
   ```
4. Seed initial doctors (including one with `isAvailable: false`) and the doctor login user (`doctor@medislot.com` / `Doctor@123`):
   ```bash
   cd backend
   npm install
   npm run seed
   ```

### 2. Backend Setup & Run
```bash
cd backend
npm install
npm start
# or: node server.js
```
The API runs at `http://localhost:5000/api/v1`.

### 3. Frontend Setup & Run
Copy `frontend/.env.example` to `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api/v1
```
Then install and start Vite:
```bash
cd frontend
npm install
npm run dev
```

---

## Richardson Maturity Model (Task 3)

This API reaches **Level 2** of the Richardson Maturity Model.  
It models distinct resources under versioned URIs (`/api/v1/doctors`, `/api/v1/appointments`), uses semantic HTTP methods (`GET`, `POST`, `PATCH`) for operations, and returns accurate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`), stopping short of Level 3 because responses do not embed HATEOAS hypermedia control links.

---

## Lazy Loading Bundle Size Comparison (Task 2)

| Build Mode | Main JS Bundle (`index-*.js`) | Lazy Chunk (`DoctorPanel-*.js`) |
|---|---|---|
| Before Lazy Loading | `174.85 kB` (gzip: `56.55 kB`) | None (bundled into main) |
| After Lazy Loading | `175.58 kB` (gzip: `56.99 kB`) | `3.10 kB` (gzip: `1.33 kB`) |

---

## Cache Response-Time Evidence (`GET /api/v1/doctors`) (Task 5b)

| Request # | Cache MISS (ms) | Cache HIT (ms) |
|---|---|---|
| 1 | 57.83 ms | 17.40 ms |
| 2 | 45.35 ms | 17.85 ms |
| 3 | 46.17 ms | 17.23 ms |
| **Average** | **49.78 ms** | **17.49 ms** |

**Interpretation:** Cache HIT responses are roughly 2.8x faster than Cache MISS responses because `node-cache` serves the serialized doctor list directly from in-process memory without incurring MongoDB network round-trip and query latency.

---

## Multi-Instance Scaling Analysis (Task 5d)

When running 3 backend instances behind a load balancer, in-memory `node-cache` causes stale/inconsistent reads across instances after invalidation, the in-process `EventEmitter` ties reminder jobs to a single process (lost if that instance crashes or restarts), and the read-then-write slot-clash check suffers from a race condition where two concurrent requests on different instances both see the slot as free and double-book it. To keep the API instances truly stateless, replace `node-cache` with a shared distributed cache like **Redis**, replace the in-process `EventEmitter` with a durable message queue/broker such as **BullMQ (Redis) or RabbitMQ**, and enforce slot uniqueness atomically in MongoDB using a **unique partial index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` with `partialFilterExpression: { status: { $ne: 'cancelled' } }` (or a distributed lock/transaction).
