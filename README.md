# Stay Somewhere

Stay Somewhere is a full-stack hotel and room booking application. It consists of a guest-facing React website, an administration dashboard, and an Express API backed by MongoDB.

## Application Overview

| Application | Purpose | Local address |
| --- | --- | --- |
| [Guest frontend](frontend/README.md) | Search rooms, create accounts, make bookings, and manage guest profiles | `http://localhost:5173` |
| [Admin dashboard](admin/README.md) | Manage rooms, guest users, and bookings | `http://localhost:5174` |
| [Backend API](backend/README.md) | Authenticate users, validate requests, enforce availability, and store data | `http://localhost:4000` |

## How the Parts Work Together

1. The guest frontend sends room searches and booking requests to `/api/*`.
2. Vite forwards those requests to the backend according to `frontend/vite.config.js`.
3. The admin dashboard uses the same proxy approach for room, booking, user, and admin-auth operations.
4. Express routes requests to controllers, which read or write Mongoose models.
5. MongoDB stores users, rooms, and reservations.
6. Guest and admin authentication use separate HTTP-only JWT cookies set by the backend.

The two frontend applications never connect directly to MongoDB. They communicate only with the shared backend API.

## Deploying to Vercel

Deploy the three directories as separate Vercel projects from this repository:

1. Create a project with **Root Directory** `backend`. Set `MONGODB_URI`, `JWT_SECRET` (at least 32 bytes), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CORS_ORIGINS` in its Production environment. `CORS_ORIGINS` is a comma-separated list of the exact guest and admin site origins, such as `https://your-site.vercel.app,https://your-admin.vercel.app`.
2. Create a project with **Root Directory** `frontend`. Set `VITE_API_BASE_URL` to the backend deployment origin, for example `https://your-api.vercel.app` (no trailing slash or `/api`).
3. Create a project with **Root Directory** `admin` and set the same `VITE_API_BASE_URL`.
4. Redeploy the frontends after setting their environment variables. Seed the production MongoDB database once by running `npm run seed` from `backend` with its production `MONGODB_URI`.

The frontend projects include Vercel rewrites for client-side routes. Production authentication cookies require HTTPS. For reliable cookie support across deployments, use frontend and API hostnames under the same custom domain (for example, `stay.example.com` and `api.example.com`); browser privacy settings may block cookies between unrelated `vercel.app` domains.

## Core Features

- Search active rooms by location, room type, guest capacity, price, rating, and amenities.
- Exclude rooms that already have overlapping active reservations for selected dates.
- Create guest accounts and sign in with bcrypt-hashed passwords.
- View or update the guest profile and cancel owned bookings.
- Add, edit, activate, deactivate, and delete rooms from the admin dashboard.
- View guest accounts and suspend or reactivate them.
- View bookings and dashboard totals.
- Store saved guest room IDs locally in the browser.

## Repository Structure

```text
staysomewhere/
├── backend/       Express API, Mongoose, authentication, and MongoDB integration
├── frontend/      React guest website
├── admin/         React administration dashboard
├── Instructions.md
└── README.md
```

## Technology

- **Backend:** Node.js, Express 5, Mongoose, MongoDB, JWT, bcryptjs, and cookies.
- **Frontend:** React 19, Vite 8, Tailwind CSS 4, and the browser Fetch API.
- **Tooling:** npm, ESLint, and the React Compiler plugin.

## Quick Start

Install dependencies in each application and configure `backend/.env` before starting the servers:

```powershell
cd backend
npm install

cd ..\frontend
npm install

cd ..\admin
npm install
```

Use three terminals from the project root:

```powershell
cd backend
npm run dev
```

```powershell
cd frontend
npm run dev
```

```powershell
cd admin
npm run dev
```

Open `http://localhost:5173` for the guest site and `http://localhost:5174` for the dashboard.

The backend requires at least `MONGODB_URI` and `JWT_SECRET` in `backend/.env`. It also requires `ADMIN_EMAIL` and `ADMIN_PASSWORD` for dashboard sign-in. Use a fresh random JWT secret and private administrator credentials. The database can be populated with sample rooms using:

```powershell
cd backend
npm run seed
```

Verify the API with:

```powershell
curl http://localhost:4000/api/health
```

For complete installation, environment, build, and troubleshooting information, see [Instructions.md](Instructions.md).
