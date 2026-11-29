# Guest Frontend

The `frontend/` directory contains the guest-facing Stay Somewhere application. It lets visitors search the room catalog, create an account, make reservations, and manage their profile and bookings.

## Role in the Application

- Provides guest pages and booking interactions.
- Calls the shared backend API rather than connecting directly to MongoDB.
- Sends credentials and receives HTTP-only session cookies through Fetch requests.
- Stores saved room IDs in browser local storage.
- Renders route-specific guest authentication and application views.

The frontend is independent of the admin dashboard but uses the same backend models and API.

## Running the Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The backend must be running on port `4000`.

`vite.config.js` proxies every `/api` request to `http://localhost:4000`. `src/api.js` adds `credentials: 'include'` to Fetch requests so authentication cookies are sent and accepted.

## Directory Structure

```text
src/
├── App.jsx        Main guest experience, search, rooms, profile, and bookings
├── AuthPage.jsx   Sign-in and sign-up pages
├── api.js         Fetch wrapper for backend API endpoints
├── index.css      Application styles
└── main.jsx       Route selection and React entry point

public/            Static browser assets
index.html         Vite HTML entry
vite.config.js     React plugin, port 5173, and backend API proxy
package.json       Frontend dependencies and scripts
```

## Routing and Views

`src/main.jsx` checks `window.location.pathname`:

- `/signin` renders `AuthPage` in sign-in mode.
- `/signup` renders `AuthPage` in sign-up mode.
- `/`, `/rooms`, `/hotels`, and `/profile` render the main `App`.

`App.jsx` maintains route state, browser history, saved rooms, guest data, search filters, and booking state.

## API Connections

`src/api.js` is the frontend API boundary:

- `getRooms` retrieves filtered and available rooms.
- `signUp`, `signIn`, `getCurrentUser`, `updateProfile`, and `signOut` use `/api/auth/*`.
- `createBooking` creates a reservation.
- `getMyBookings` retrieves the signed-in guest's bookings.
- `cancelMyBooking` requests cancellation of an owned booking.

Authentication and booking calls rely on a backend cookie, so Vite's proxy and the browser origin must remain consistent during local development.

## Booking Flow

1. The guest searches or browses active rooms.
2. The frontend sends destination, guest, date, type, price, rating, and amenity filters.
3. The backend validates the filters and removes rooms with overlapping reservations.
4. The guest enters stay dates and guest details.
5. The backend verifies room capacity, future dates, and availability, then creates a booking.
6. The profile view loads guest bookings from `/api/bookings/mine`.

## npm Commands

```powershell
npm run dev       Start Vite on port 5173
npm run build     Generate the production bundle in dist/
npm run lint      Run ESLint
npm run preview   Preview the built application
```
