# Backend

The `backend/` directory contains the shared API for the guest frontend and administration dashboard. It is an Express 5 application that connects to MongoDB through Mongoose and exposes JSON endpoints under `/api`.

## Role in the Application

- Provides all room, guest, authentication, and booking operations.
- Owns database access and validation.
- Checks date overlap before creating or confirming reservations.
- Creates guest and admin JWT session cookies.
- Returns serialized IDs and data for use by both React applications.

The frontend and admin applications call this API through Vite proxies. They do not access MongoDB or Mongoose directly.

## Startup and Configuration

Install dependencies and create `backend/.env`:

```powershell
cd backend
npm install
```

```dotenv
PORT=4000
MONGODB_URI=<MongoDB connection string>
JWT_SECRET=<random secret of at least 32 bytes>
ADMIN_EMAIL=<admin email>
ADMIN_PASSWORD=<admin password>
```

Start the API:

```powershell
npm run dev
```

The server is available at `http://localhost:4000`. It connects to MongoDB before opening the HTTP listener and validates `JWT_SECRET` during startup.

```powershell
curl http://localhost:4000/api/health
```

## Directory Structure

```text
src/
├── server.js             Creates Express middleware and starts the listener
├── seed.js               Inserts the built-in sample room catalog
├── config/
│   ├── auth.js           JWT and HTTP-only cookie configuration
│   └── database.js       Mongoose connection setup
├── controllers/          Request validation and application logic
├── middleware/           Guest/admin authentication and error handling
├── models/               Mongoose schemas for users, rooms, and bookings
├── routes/               API endpoint definitions
└── utils/                Date, availability, and response helpers
```

## Request Flow

1. A React application sends a Fetch request to `/api/...`.
2. Vite proxies the request to port `4000` in local development.
3. A route module maps the HTTP method and path to middleware and a controller.
4. Authentication middleware reads the appropriate HTTP-only cookie when a route is protected.
5. The controller validates input and calls Mongoose models.
6. Shared utilities check dates and serialize MongoDB documents.
7. Express returns JSON or an application error.

## Data Models

- **User:** Name, email, bcrypt password hash, and account status.
- **Room:** Name, location, type, price, rating, capacity, beds, image, amenities, description, and active/inactive status.
- **Booking:** Associated user and room, guest details, stay dates, guest count, nights, price, total, and status.

Passwords are never stored in plain text. User password hashes use bcrypt and are excluded from normal Mongoose queries.

## Authentication

Guest authentication uses `/api/auth/*`:

- Signup creates a user and sets `stay_somewhere_session`.
- Sign-in verifies the password and sets the same guest cookie.
- Protected guest routes validate that cookie and attach the corresponding user.

Admin authentication uses `/api/admin/auth/*`:

- Sign-in compares values with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- A successful sign-in sets `stay_somewhere_admin_session`.
- Admin middleware requires a valid admin cookie for protected room, booking, and user operations.

Both session cookies are HTTP-only. The secure flag is enabled when `NODE_ENV=production`.

## npm Commands

```powershell
npm run dev       Start the API with node src/server.js
npm start         Start the API in the same way
npm run seed      Insert missing sample rooms from src/seed.js
```

The development command currently has no file watcher. Restart it after changing backend source files.
