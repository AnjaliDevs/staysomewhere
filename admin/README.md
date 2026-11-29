# Administration Dashboard

The `admin/` directory contains the operational dashboard for managing rooms, guest accounts, and reservations. It is a separate React application that uses the same backend API as the guest frontend.

## Role in the Application

- Authenticates an administrator through the backend.
- Displays room, booking, and guest totals.
- Loads active and inactive rooms.
- Creates and updates room listings.
- Suspends or reactivates guest accounts.
- Lists all bookings for operational review.

The dashboard does not use a local database or maintain a separate copy of application data. It loads shared MongoDB records through protected backend endpoints.

## Running the Dashboard

```powershell
cd admin
npm install
npm run dev
```

Open `http://localhost:5174`. The backend must be running on port `4000`.

`vite.config.js` proxies `/api` requests to `http://localhost:4000`. `src/api.js` includes browser credentials so the admin HTTP-only cookie is sent with protected API calls.

Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`.

## Directory Structure

```text
src/
├── App.jsx        Admin sign-in, dashboard, room, booking, and user views
├── api.js         Fetch wrapper for protected admin API endpoints
├── index.css      Application styles
└── main.jsx       React entry point

public/            Static browser assets
index.html         Vite HTML entry
vite.config.js     React plugin, port 5174, and backend API proxy
package.json       Admin dependencies and scripts
```

## Authentication

On startup, `App.jsx` calls `adminGetMe` to restore the current admin session:

- A valid cookie displays the dashboard.
- A `401` response returns the application to the sign-in view.
- Sign-in sends credentials to `/api/admin/auth/signin`.
- Sign-out clears the admin session through the backend.

Every protected data request is rejected unless the backend verifies `stay_somewhere_admin_session`.

## API Connections

`src/api.js` provides dashboard operations:

- `adminSignIn`, `adminGetMe`, and `adminSignOut` manage admin authentication.
- `getAdminRooms` gets active and inactive rooms.
- `getBookings` gets all reservations.
- `getAdminUsers` gets all guest accounts.
- `createRoom`, `updateRoom`, and `deleteRoom` manage room records.
- `setRoomStatus` activates or deactivates a room.
- `updateAdminUser` suspends or reactivates a guest.
- `deleteAdminUser` removes a guest account.

## Dashboard Workflows

### Room Management

The dashboard can add rooms and edit their name, location, type, price, capacity, bed type, image, description, and amenities. Pausing a room sets `status` to `inactive`, preventing it from appearing in guest availability searches. Reactivation sets the status back to `active`. Deleting removes the room record.

### Booking Review

The dashboard loads every booking and supports filtering and searching. This data comes from the MongoDB `Booking` model through the backend. Guests cancel bookings through the guest frontend; cancellation changes the reservation status and releases the room for that date range.

### Guest Management

The dashboard lists users and their account status. Suspending a user blocks protected guest operations through backend authentication middleware. Reactivating an account restores access.

## State and Rendering

`App.jsx` keeps rooms, bookings, users, loading state, filters, pagination, forms, and notices in React state. It loads the three collections after successful admin authentication and refreshes the lists after room or user changes.

## npm Commands

```powershell
npm run dev       Start Vite on port 5174
npm run build     Generate the production bundle in dist/
npm run lint      Run ESLint
npm run preview   Preview the built application
```
