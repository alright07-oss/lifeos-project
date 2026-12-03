# LifeOS — Personal Productivity Management System

LifeOS is a full-stack MERN modular monolith personal operating system combining **Tasks (List, Kanban, Calendar)**, **Goals & Milestones**, **Habits & Streaks**, **Calendar & Scheduling**, **Rich-Text Notes (with versioned autosave)**, **Server-Authoritative Focus/Pomodoro Timer**, **Personal Finance & Budgets**, **Private Journal**, **Real-Time Socket.IO Notifications**, **BullMQ Background Workers**, **Redis Cache-Aside**, and **Aggregated Analytics**.

---

## Architecture Overview

- **Backend (`backend/`)**: CommonJS Node.js + Express 4 + Mongoose 8 + ioredis + BullMQ 5 + Socket.IO 4 + Zod + Pino + Swagger/OpenAPI.
  - **API Server (`src/server.js`)** & **Standalone Worker (`src/workers/worker.js`)** running 5 dedicated queues: `notificationQueue`, `emailQueue`, `recurringTaskQueue`, `analyticsQueue`, `maintenanceQueue`.
- **Frontend (`frontend/`)**: React 18 + Vite 6 + Tailwind CSS + React Router v7 + TanStack Query v5 + Zustand v5 + React Hook Form + Zod + Recharts + FullCalendar v6.
- **Database & Cache**: 15 MongoDB collections with strict `userId` ownership scoping, compound/text indexes, partial unique indexes (for single active focus sessions), unique `(habitId, dateKey)` constraints, and Redis cache-aside with graceful fallback.

---

## Local Development Setup

### Prerequisites
- Node.js >= 20
- MongoDB 7 (local or MongoDB Atlas)
- Redis 7 (local or Redis Cloud)

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Edit .env with your MONGODB_URI, REDIS_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
npm install
npm run seed       # Optional: seeds demo account (demo@lifeos.app / Demo@1234) + mock data
npm run dev        # Starts Express API + Socket.IO on :5000
npm run worker:dev # (Separate terminal) Starts BullMQ worker process
```

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev        # Starts Vite SPA on :5173
```

### 3. Docker Compose (Full Stack)
```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000`
- Swagger UI: `http://localhost:5000/api-docs`

---

## Running Tests

### Backend (Jest + Supertest + MongoDB Memory Server)
```bash
cd backend
npm test
```

### Frontend (Vitest + React Testing Library)
```bash
cd frontend
npm test
npm run build
```

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `PORT` | No | API port (default `5000`) |
| `CLIENT_URL` | Yes | Allowed CORS origin(s), comma-separated (e.g. `http://localhost:5173`) |
| `API_BASE_URL` | No | Base URL for Swagger server docs |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `REDIS_URL` | Yes (when enabled) | Redis connection string |
| `REDIS_ENABLED` | No | `true` / `false` (default `true`) |
| `JWT_ACCESS_SECRET` | Yes | >=32-char secret for signing access JWTs |
| `JWT_REFRESH_SECRET` | Yes | >=32-char secret for refresh token operations |
| `COOKIE_SECURE` | Yes in prod | `true` over HTTPS (`SameSite=None`), `false` for local HTTP |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth 2.0 Client ID |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Optional | Nodemailer SMTP credentials (defaults to JSON transport locally) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional | Cloudinary credentials for avatar/file uploads |
| `ENABLE_DEMO_ACCOUNT` | No | `true` in dev/test, `false` by default in production |

### Frontend (`frontend/.env`)
| Variable | Description |
| :--- | :--- |
| `VITE_API_URL` | Backend REST API base URL (e.g. `http://localhost:5000/api/v1`) |
| `VITE_SOCKET_URL` | Backend Socket.IO origin (e.g. `http://localhost:5000`) |
| `VITE_GOOGLE_CLIENT_ID` | Optional Google OAuth Client ID |

---

## Demo Account

When `ENABLE_DEMO_ACCOUNT=true` (default in local development) or after running `npm run seed`:
- **Email:** `demo@lifeos.app`
- **Password:** `Demo@1234`
- **Name:** `Monish`

---

## Production Deployment

1. **Database & Cache**: Provision **MongoDB Atlas** (Replica Set for multi-document transactions) and **Redis Cloud**.
2. **Backend (Render)**: Deploy using [`render.yaml`](./render.yaml) — provisions both `lifeos-api` (Web Service) and `lifeos-worker` (Background Worker). Set `COOKIE_SECURE=true` and `CLIENT_URL=https://your-app.vercel.app`.
3. **Frontend (Vercel)**: Import `frontend/` in Vercel (uses [`frontend/vercel.json`](./frontend/vercel.json) SPA rewrite), set `VITE_API_URL=https://your-api.onrender.com/api/v1` and `VITE_SOCKET_URL=https://your-api.onrender.com`.

See [`docs/API.md`](./docs/API.md) for the complete REST API endpoint reference.
