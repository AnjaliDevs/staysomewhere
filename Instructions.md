# Stay Somewhere - Complete Setup and Execution Guide

This repository contains three applications:

- `backend/`: Node.js, Express 5, Mongoose, JWT, and MongoDB API.
- `frontend/`: React guest website and booking interface.
- `admin/`: React administration dashboard.

The guest and admin applications use Vite and call the backend through `/api`. In local development, Vite forwards those requests to `http://localhost:4000`.

## 1. Prerequisites

Install the following before setup:

- Node.js 20.19 or newer LTS.
- npm, included with Node.js.
- A MongoDB database. MongoDB Atlas or a local MongoDB installation both work.
- Git, if the project is being cloned instead of copied.
- PowerShell or Command Prompt.

Verify the tools:

```powershell
node --version
npm --version
git --version
```

## 2. Get the Project

Open PowerShell in the parent directory where you want the project, then clone it:

```powershell
git clone <repository-url>
cd staysomewhere
```

If the repository is already downloaded, open a terminal in its root directory, for example:

```powershell
cd c:\Users\anjal\OneDrive\Desktop\abcde
```

The remaining commands assume that this root directory is the current directory.

## 3. Install Dependencies

The applications have separate `package.json` files, so install them independently.

```powershell
cd backend
npm install

cd ..\frontend
npm install

cd ..\admin
npm install

cd ..
```

The root directory does not have a package manager setup. Do not run `npm install` at the root unless dependencies are added there later.

## 4. Configure MongoDB

You need a MongoDB connection URI. It can come from:

- MongoDB Atlas: create or use a cluster, add a database user, allow the current IP address in Network Access, and copy the connection string.
- Local MongoDB: for example, `mongodb://127.0.0.1:27017/stay_somewhere`.

When using an Atlas connection string, replace the `<username>` and `<password>` placeholders. An application database name may also be added before the query string, for example:

```text
mongodb+srv://<username>:<password>@<cluster-host>/stay_somewhere
```

The Mongoose connection in `backend/src/config/database.js` uses the URI exactly as configured in `MONGODB_URI`.

## 5. Configure the Backend Environment

Create or edit `backend/.env`. It is ignored by Git and should never be committed.

```dotenv
PORT=4000
MONGODB_URI=<your MongoDB connection URI>
JWT_SECRET=<random secret at least 32 bytes>
ADMIN_EMAIL=<admin login email>
ADMIN_PASSWORD=<admin login password>
NODE_ENV=development
```

Configuration details:

- `PORT`: Backend HTTP port. Keep `4000` unless both Vite proxy configurations are changed.
- `MONGODB_URI`: Required MongoDB connection string.
- `JWT_SECRET`: Required random signing secret for guest and admin sessions.
- `ADMIN_EMAIL`: Email used to sign in to the admin dashboard.
- `ADMIN_PASSWORD`: Password used to sign in to the admin dashboard.
- `NODE_ENV`: Optional for local development. Set to `production` when serving in production.

Generate a secure JWT secret in PowerShell:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the generated value into `JWT_SECRET`.

The repository may already contain local environment values in `backend/.env`. Review every value before running the project and replace the database URI, JWT secret, and admin password with private values. Do not share or commit real credentials.

The backend checks `JWT_SECRET` during startup and requires a value of at least 32 bytes. MongoDB must also be reachable before the backend begins listening.

## 6. Start the Backend

From the project root:

```powershell
cd backend
npm start
```

For normal local development, the current scripts behave identically:

```powershell
npm run dev
```

Both commands run `node src/server.js`.

The backend starts on `http://localhost:4000` by default. Confirm it with:

```powershell
curl http://localhost:4000/api/health
```

A healthy response is similar to:

```json
{"status":"ok","database":"connected"}
```

Keep this terminal open while using either frontend.

## 7. Seed Sample Rooms

The backend starts with an empty room catalog unless rooms have been added or the database was previously used.

With the backend configuration in place, seed sample rooms from the project root:

```powershell
cd backend
npm run seed
```

This runs `backend/src/seed.js`. It connects to the configured MongoDB database and inserts the built-in sample rooms that do not already exist. Rooms are matched by name, so rerunning the seed does not duplicate rooms whose names already exist.

Seeding is optional because the admin dashboard can create rooms manually.

## 8. Start the Guest Frontend

Open a second terminal in the project root:

```powershell
cd frontend
npm run dev
```

Vite serves the guest website at:

```text
http://localhost:5173
```

The frontend proxies `/api` requests to `http://localhost:4000`, as configured in `frontend/vite.config.js`.

Guest capabilities include:

- Browsing and filtering rooms.
- Searching by destination, dates, and guest count.
- Signing up and signing in.
- Creating and canceling bookings.
- Viewing and updating the profile.
- Saving rooms locally in browser storage.

Guest sessions use an HTTP-only cookie. Use the frontend origin rather than a direct network IP while testing cookies unless browser and proxy cookie settings are updated.

## 9. Start the Admin Dashboard

Open a third terminal in the project root:

```powershell
cd admin
npm run dev
```

Vite serves the admin dashboard at:

```text
http://localhost:5174
```

The admin app proxies `/api` requests to `http://localhost:4000`, as configured in `admin/vite.config.js`.

Sign in using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`.

The admin dashboard supports:

- Adding, editing, pausing/reactivating, and deleting rooms.
- Viewing, searching, and filtering rooms and bookings.
- Viewing and managing guest accounts.
- Viewing dashboard totals and booking status information.

Protected backend routes require the admin session cookie. The sign-in endpoint reads credentials only from `backend/.env`; there is no separate database for admin accounts.

## 10. Recommended First-Run Order

Run the applications in this order:

1. Configure `backend/.env`.
2. Start the backend.
3. Verify `/api/health`.
4. Optionally run `npm run seed` in `backend/`.
5. Start the guest frontend.
6. Start the admin dashboard.
7. Sign in as an admin or create a guest account.

The backend must remain running for both frontends to work. Vite restarts the frontends automatically after source edits.

## 11. Available npm Scripts

### Backend

Run these inside `backend/`:

```text
npm start       Run the API once with Node.js.
npm run dev     Run the API once with Node.js; there is no watch mode.
npm run seed    Insert built-in sample rooms if they do not exist.
```

Restart `npm run dev` manually after backend source changes because it does not currently use a file watcher.

### Guest Frontend

Run these inside `frontend/`:

```text
npm run dev     Start Vite development server on port 5173.
npm run build   Create the production build in frontend/dist/.
npm run lint    Run ESLint.
npm run preview Preview the production build locally.
```

### Admin Dashboard

Run these inside `admin/`:

```text
npm run dev     Start Vite development server on port 5174.
npm run build   Create the production build in admin/dist/.
npm run lint    Run ESLint.
npm run preview Preview the production build locally.
```

## 12. Build and Preview the Frontends

Create and preview a guest production build:

```powershell
cd frontend
npm run lint
npm run build
npm run preview
```

Create and preview an admin production build:

```powershell
cd admin
npm run lint
npm run build
npm run preview
```

Run the admin and frontend previews on separate ports. Vite preview normally assigns the next available port, but add explicit `--port` values if needed:

```powershell
npm run preview -- --port 4173
npm run preview -- --port 4174
```

The output directories are `frontend/dist/` and `admin/dist/`. For Vercel deployment, create separate projects with root directories `backend`, `frontend`, and `admin`; see the deployment steps in `README.md`. Set `VITE_API_BASE_URL` for both frontend projects and configure `CORS_ORIGINS` on the backend to allow their exact origins. The frontend projects provide rewrites for their client-side routes.

## 13. Project Structure

```text
backend/
  src/
    server.js                 Express application and startup
    seed.js                   Sample room seeder
    config/                   Database and authentication configuration
    controllers/              HTTP request and business logic
    middleware/               Authentication and error middleware
    models/                   Mongoose schemas
    routes/                   API route definitions
    utils/                    Date, availability, and serialization helpers

frontend/
  src/
    App.jsx                   Guest application
    AuthPage.jsx              Guest authentication interface
    api.js                    Guest API client
    index.css                 Application styles
    main.jsx                  React entry point
  vite.config.js              Development port and API proxy

admin/
  src/
    App.jsx                   Administration application
    api.js                    Admin API client
    index.css                 Application styles
    main.jsx                  React entry point
  vite.config.js              Development port and API proxy
```

## 14. Main API Endpoints

Health:

- `GET /api/health`

Guest authentication:

- `POST /api/auth/signup`
- `POST /api/auth/signin`
- `GET /api/auth/me`
- `PATCH /api/auth/me`
- `POST /api/auth/signout`

Rooms:

- `GET /api/rooms`
- `POST /api/rooms`
- `PATCH /api/rooms/:id`
- `DELETE /api/rooms/:id`

Guest bookings:

- `POST /api/bookings`
- `GET /api/bookings/mine`
- `PATCH /api/bookings/mine/:id/cancel`

Admin:

- `POST /api/admin/auth/signin`
- `GET /api/admin/auth/me`
- `POST /api/admin/auth/signout`
- `GET /api/admin/rooms`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:id`
- `DELETE /api/admin/users/:id`
- `GET /api/bookings`

The frontend and admin development servers provide access to these paths through their `/api` proxies.

## 15. Common Troubleshooting

### Backend fails during authentication configuration

Check `backend/.env` and ensure `JWT_SECRET` exists and is at least 32 bytes. Regenerate it if necessary.

### Backend fails during the database connection

Verify:

- `MONGODB_URI` is present and correctly formatted.
- The Atlas username and password are URL-safe or URL-encoded.
- The Atlas database user exists.
- The current IP address is allowed in Atlas Network Access.
- A local MongoDB service is running.

### Port already in use

The backend uses port `4000`, the guest frontend uses `5173`, and the admin frontend uses `5174`.

Stop the process using the conflicting port or change the port:

- Backend: update `PORT` in `backend/.env` and update both Vite proxies.
- Guest: update `server.port` in `frontend/vite.config.js`.
- Admin: update `server.port` in `admin/vite.config.js`.

### `/api` requests return connection or proxy errors

Confirm that:

- The backend is running and listening on port `4000`.
- `/api/health` responds successfully.
- Both Vite applications are using the current proxy configuration.
- There is no firewall or VPN blocking localhost.

### Admin sign-in is rejected

Restart the backend after changing `ADMIN_EMAIL` or `ADMIN_PASSWORD`. Ensure the admin dashboard is sending the exact email and password values from `backend/.env`.

### Rooms do not appear

Run `cd backend && npm run seed`, or sign in to the admin dashboard and add rooms. Only active rooms are returned to guest room searches.

### Cookie login state does not persist

Use `http://localhost:5173` and `http://localhost:5174` during local development rather than mixed or remote origins. Keep `NODE_ENV` at `development` for local HTTP because cookies use the secure flag only in production.

### Dependency or lockfile problems

Run installation again in the affected directory:

```powershell
cd <backend-or-admin-or-frontend>
npm install
```

Do not mix package managers in the same application directory.

## 16. Security and Deployment Notes

- Keep `backend/.env` private and out of source control.
- Replace every example or existing credential before deployment.
- Use HTTPS in production. This project sets secure cookies when `NODE_ENV=production`.
- Configure MongoDB network access and database users with least privilege.
- Configure frontend production routing and `/api` proxying to the public backend URL.
- The repository is a demo application. Review authentication, authorization, validation, rate limiting, logging, and deployment infrastructure before exposing it publicly.
