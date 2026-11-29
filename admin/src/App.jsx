import { useCallback, useEffect, useMemo, useState } from "react";
import {
  adminGetMe,
  adminSignIn,
  adminSignOut,
  createRoom as createRoomRequest,
  deleteAdminUser,
  deleteRoom as deleteRoomRequest,
  getAdminRooms,
  getAdminUsers,
  getBookings,
  setRoomStatus,
  updateAdminUser,
  updateRoom as updateRoomRequest,
} from "./api.js";

const blankRoom = {
  name: "",
  location: "",
  type: "",
  price: "",
  capacity: "",
  beds: "",
  image: "",
  amenities: "",
  description: "",
};

const BOOKINGS_PER_PAGE = 8;
const ROOMS_PER_PAGE = 6;
const USERS_PER_PAGE = 8;

function formatDate(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function App() {
  const [admin, setAdmin] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [activePage, setActivePage] = useState("Overview");

  const [bookingFilter, setBookingFilter] = useState("all");
  const [bookingSearch, setBookingSearch] = useState("");
  const [roomSearch, setRoomSearch] = useState("");
  const [roomStatusFilter, setRoomStatusFilter] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState("all");

  const [bookingsPage, setBookingsPage] = useState(1);
  const [roomsPage, setRoomsPage] = useState(1);
  const [usersPage, setUsersPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showRoomForm, setShowRoomForm] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState("");
  const [roomForm, setRoomForm] = useState(blankRoom);
  const [savingRoom, setSavingRoom] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [roomData, bookingData, userData] = await Promise.all([
        getAdminRooms(),
        getBookings(),
        getAdminUsers(),
      ]);
      setRooms(roomData);
      setBookings(bookingData);
      setUsers(userData);
    } catch (requestError) {
      if (requestError.status === 401) {
        setAdmin(null);
      } else {
        setError(requestError.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    adminGetMe({ signal: controller.signal })
      .then((adminData) => {
        if (!controller.signal.aborted) setAdmin(adminData);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError" && requestError.status !== 401) {
          setLoginError(requestError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setAuthChecked(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!admin) return undefined;
    const controller = new AbortController();
    Promise.all([
      getAdminRooms({ signal: controller.signal }),
      getBookings({ signal: controller.signal }),
      getAdminUsers({ signal: controller.signal }),
    ])
      .then(([roomData, bookingData, userData]) => {
        if (!controller.signal.aborted) {
          setRooms(roomData);
          setBookings(bookingData);
          setUsers(userData);
          setError("");
        }
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          if (requestError.status === 401) {
            setAdmin(null);
          } else {
            setError(requestError.message);
          }
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [admin]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const adminData = await adminSignIn(loginForm);
      setAdmin(adminData);
      setLoginForm({ email: "", password: "" });
    } catch (requestError) {
      setLoginError(requestError.message);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await adminSignOut();
    } catch {
      // Clear local session regardless
    }
    setAdmin(null);
    setRooms([]);
    setBookings([]);
    setUsers([]);
  };

  const stats = useMemo(() => {
    const confirmed = bookings.filter(
      (booking) => booking.status === "confirmed",
    );
    return {
      activeRooms: rooms.filter((room) => room.status === "active").length,
      bookings: bookings.length,
      revenue: confirmed.reduce((sum, booking) => sum + booking.total, 0),
      users: users.length,
    };
  }, [bookings, rooms, users]);

  const filteredBookings = useMemo(() => {
    const term = bookingSearch.trim().toLowerCase();
    return bookings.filter((booking) => {
      const matchesStatus =
        bookingFilter === "all" || booking.status === bookingFilter;
      const matchesTerm =
        !term ||
        booking.guestName.toLowerCase().includes(term) ||
        booking.email.toLowerCase().includes(term) ||
        booking.roomName.toLowerCase().includes(term);
      return matchesStatus && matchesTerm;
    });
  }, [bookings, bookingFilter, bookingSearch]);

  const filteredRooms = useMemo(() => {
    const term = roomSearch.trim().toLowerCase();
    return rooms.filter((room) => {
      const matchesStatus =
        roomStatusFilter === "all" || room.status === roomStatusFilter;
      const matchesTerm =
        !term ||
        room.name.toLowerCase().includes(term) ||
        room.location.toLowerCase().includes(term) ||
        room.type.toLowerCase().includes(term);
      return matchesStatus && matchesTerm;
    });
  }, [rooms, roomSearch, roomStatusFilter]);

  const filteredUsers = useMemo(() => {
    const term = userSearch.trim().toLowerCase();
    return users.filter((user) => {
      const matchesStatus =
        userStatusFilter === "all" || user.status === userStatusFilter;
      const matchesTerm =
        !term ||
        user.name.toLowerCase().includes(term) ||
        user.email.toLowerCase().includes(term);
      return matchesStatus && matchesTerm;
    });
  }, [users, userSearch, userStatusFilter]);

  const totalBookingsPages = Math.max(
    1,
    Math.ceil(filteredBookings.length / BOOKINGS_PER_PAGE),
  );
  const safeBookingsPage = Math.min(bookingsPage, totalBookingsPages);
  const paginatedBookings = useMemo(() => {
    const start = (safeBookingsPage - 1) * BOOKINGS_PER_PAGE;
    return filteredBookings.slice(start, start + BOOKINGS_PER_PAGE);
  }, [filteredBookings, safeBookingsPage]);

  const totalRoomsPages = Math.max(
    1,
    Math.ceil(filteredRooms.length / ROOMS_PER_PAGE),
  );
  const safeRoomsPage = Math.min(roomsPage, totalRoomsPages);
  const paginatedRooms = useMemo(() => {
    const start = (safeRoomsPage - 1) * ROOMS_PER_PAGE;
    return filteredRooms.slice(start, start + ROOMS_PER_PAGE);
  }, [filteredRooms, safeRoomsPage]);

  const totalUsersPages = Math.max(
    1,
    Math.ceil(filteredUsers.length / USERS_PER_PAGE),
  );
  const safeUsersPage = Math.min(usersPage, totalUsersPages);
  const paginatedUsers = useMemo(() => {
    const start = (safeUsersPage - 1) * USERS_PER_PAGE;
    return filteredUsers.slice(start, start + USERS_PER_PAGE);
  }, [filteredUsers, safeUsersPage]);

  const openAddRoom = () => {
    setEditingRoomId("");
    setRoomForm(blankRoom);
    setShowRoomForm(true);
  };

  const openEditRoom = (room) => {
    setEditingRoomId(room.id);
    setRoomForm({
      name: room.name,
      location: room.location,
      type: room.type,
      price: String(room.price),
      capacity: String(room.capacity),
      beds: room.beds,
      image: room.image,
      amenities: Array.isArray(room.amenities) ? room.amenities.join(", ") : "",
      description: room.description,
    });
    setShowRoomForm(true);
  };

  const saveRoom = async (event) => {
    event.preventDefault();
    setSavingRoom(true);
    setError("");
    try {
      const payload = {
        ...roomForm,
        amenities: roomForm.amenities
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      };
      if (editingRoomId) {
        const data = await updateRoomRequest(editingRoomId, payload);
        setRooms((current) =>
          current.map((item) => (item.id === data.id ? data : item)),
        );
        setNotice(`${data.name} has been updated.`);
      } else {
        const data = await createRoomRequest(payload);
        setRooms((current) => [data, ...current]);
        setNotice(`${data.name} has been added.`);
      }
      setRoomForm(blankRoom);
      setEditingRoomId("");
      setShowRoomForm(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingRoom(false);
    }
  };

  const toggleRoom = async (room) => {
    setError("");
    try {
      const data = await setRoomStatus(
        room.id,
        room.status === "active" ? "inactive" : "active",
      );
      setRooms((current) =>
        current.map((item) => (item.id === data.id ? data : item)),
      );
      setNotice(`${data.name} is now ${data.status}.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeRoom = async (room) => {
    if (!window.confirm(`Remove "${room.name}" from your listings?`)) return;
    setError("");
    try {
      await deleteRoomRequest(room.id);
      setRooms((current) => current.filter((item) => item.id !== room.id));
      setNotice(`${room.name} has been removed.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const toggleUserStatus = async (user) => {
    setError("");
    const nextStatus = user.status === "active" ? "suspended" : "active";
    try {
      const updated = await updateAdminUser(user.id, { status: nextStatus });
      setUsers((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setNotice(`${updated.name} is now ${updated.status}.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeUser = async (user) => {
    if (!window.confirm(`Delete user "${user.name}" (${user.email})?`)) return;
    setError("");
    try {
      await deleteAdminUser(user.id);
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setNotice(`${user.name} has been removed.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  if (!authChecked) {
    return (
      <div className="admin-login-shell">
        <div className="admin-login-card">
          <p className="login-loading">Checking admin session…</p>
        </div>
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="admin-login-shell">
        <section className="admin-login-card">
          <div className="login-brand">
            <span className="admin-mark">s.</span>
            <span>Stay Somewhere · Admin</span>
          </div>
          <h1>Admin Sign In</h1>
          <p className="login-subtitle">
            Sign in with the administrator credentials configured in the backend
            environment.
          </p>
          <form className="room-form" onSubmit={handleLogin}>
            <label>
              Admin email
              <input
                type="email"
                required
                autoComplete="username"
                placeholder="admin@example.com"
                value={loginForm.email}
                onChange={(event) =>
                  setLoginForm({ ...loginForm, email: event.target.value })
                }
              />
            </label>
            <label>
              Password
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter admin password"
                value={loginForm.password}
                onChange={(event) =>
                  setLoginForm({ ...loginForm, password: event.target.value })
                }
              />
            </label>
            {loginError && (
              <div className="admin-alert" role="alert">
                {loginError}
              </div>
            )}
            <button
              className="primary-button form-save"
              type="submit"
              disabled={loginBusy}
            >
              {loginBusy ? "Signing in…" : "Sign in to dashboard"}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const pages = ["Overview", "Rooms", "Bookings", "Users"];
  const recentBookings = bookings.slice(0, 5);

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <a className="admin-brand" href="#">
          <span className="admin-mark">s.</span>
          <span>Stay Somewhere</span>
        </a>
        <p className="sidebar-label">Management</p>
        <nav className="sidebar-nav" aria-label="Admin navigation">
          {pages.map((page, index) => (
            <button
              key={page}
              className={activePage === page ? "nav-item active" : "nav-item"}
              onClick={() => setActivePage(page)}
            >
              <span className="nav-icon">{["◫", "⌂", "▤", "☺"][index]}</span>
              {page}
              {page === "Rooms" && rooms.length > 0 && (
                <span className="nav-count">{rooms.length}</span>
              )}
              {page === "Bookings" && bookings.length > 0 && (
                <span className="nav-count">{bookings.length}</span>
              )}
              {page === "Users" && users.length > 0 && (
                <span className="nav-count">{users.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="admin-profile">
            <span className="avatar">AD</span>
            <span>
              <strong>Administrator</strong>
              <small>{admin.email}</small>
            </span>
          </div>
          <button
            type="button"
            className="admin-signout-btn"
            onClick={handleSignOut}
          >
            Sign out
          </button>
          <a
            className="back-to-site"
            href="http://localhost:5173"
            target="_blank"
            rel="noreferrer"
          >
            ← Open guest site
          </a>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="breadcrumb">
            Management <span>/</span> <strong>{activePage}</strong>
          </div>
          <div className="topbar-actions">
            <span className="today-label">
              {new Date().toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </span>
            <button
              className="quiet-button"
              onClick={loadData}
              title="Refresh data"
            >
              ↻ Refresh
            </button>
          </div>
        </header>

        <div className="page-content">
          <div className="page-title-row">
            <div>
              <h1>
                {activePage === "Overview"
                  ? "Hotel Overview"
                  : activePage === "Rooms"
                    ? "Room Inventory"
                    : activePage === "Bookings"
                      ? "Guest Reservations"
                      : "User Management"}
              </h1>
              <p className="page-subtitle">
                {activePage === "Overview"
                  ? "Monitor room availability, bookings, revenue, and registered guests."
                  : activePage === "Rooms"
                    ? "Add, edit, pause, or remove hotel rooms and suites."
                    : activePage === "Bookings"
                      ? "Search and review guest reservations (read-only)."
                      : "View registered guests and suspend, activate, or remove accounts."}
              </p>
            </div>
            {(activePage === "Rooms" || activePage === "Overview") && (
              <button className="primary-button" onClick={openAddRoom}>
                <span>+</span> Add room
              </button>
            )}
          </div>

          {error && (
            <div className="admin-alert" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label="Dismiss error">
                ×
              </button>
            </div>
          )}
          {notice && (
            <div className="admin-notice" role="status">
              {notice}
              <button onClick={() => setNotice("")} aria-label="Dismiss notice">
                ×
              </button>
            </div>
          )}

          {loading ? (
            <div className="loading-panel">Loading property data…</div>
          ) : (
            <>
              {(activePage === "Overview" || activePage === "Bookings") && (
                <section className="stat-grid" aria-label="Booking statistics">
                  <article className="stat-card">
                    <div className="stat-top">
                      <span>Active rooms</span>
                      <span className="stat-icon sage">⌂</span>
                    </div>
                    <strong>{stats.activeRooms}</strong>
                    <small>of {rooms.length} total listings</small>
                  </article>
                  <article className="stat-card">
                    <div className="stat-top">
                      <span>Total bookings</span>
                      <span className="stat-icon peach">▤</span>
                    </div>
                    <strong>{stats.bookings}</strong>
                    <small>all-time reservations</small>
                  </article>
                  <article className="stat-card">
                    <div className="stat-top">
                      <span>Confirmed revenue</span>
                      <span className="stat-icon gold">$</span>
                    </div>
                    <strong>${stats.revenue.toLocaleString()}</strong>
                    <small>from confirmed stays</small>
                  </article>
                  <article className="stat-card">
                    <div className="stat-top">
                      <span>Registered users</span>
                      <span className="stat-icon lavender">☺</span>
                    </div>
                    <strong>{stats.users}</strong>
                    <small>guest accounts</small>
                  </article>
                </section>
              )}

              {activePage === "Overview" && (
                <section className="data-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent bookings</h2>
                      <p>Latest guest reservations</p>
                    </div>
                    <button
                      className="quiet-button"
                      onClick={() => setActivePage("Bookings")}
                    >
                      View all <span>→</span>
                    </button>
                  </div>
                  <BookingTable bookings={recentBookings} />
                </section>
              )}

              {activePage === "Bookings" && (
                <section className="data-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>All bookings</h2>
                      <p>{filteredBookings.length} matching reservations</p>
                    </div>
                    <div className="heading-controls">
                      <input
                        className="admin-search"
                        type="search"
                        placeholder="Search guest, email, or room…"
                        value={bookingSearch}
                        onChange={(event) => {
                          setBookingSearch(event.target.value);
                          setBookingsPage(1);
                        }}
                      />
                      <div className="filter-pills">
                        {["all", "confirmed", "pending", "cancelled"].map(
                          (status) => (
                            <button
                              key={status}
                              type="button"
                              className={`filter-pill ${bookingFilter === status ? "active" : ""}`}
                              onClick={() => {
                                setBookingFilter(status);
                                setBookingsPage(1);
                              }}
                            >
                              {status}
                            </button>
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                  <BookingTable bookings={paginatedBookings} />
                  <Pagination
                    currentPage={safeBookingsPage}
                    totalPages={totalBookingsPages}
                    totalItems={filteredBookings.length}
                    pageSize={BOOKINGS_PER_PAGE}
                    itemLabel="bookings"
                    onPageChange={setBookingsPage}
                  />
                </section>
              )}

              {activePage === "Rooms" && (
                <section className="data-panel room-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Rooms ({filteredRooms.length})</h2>
                      <p>Manage availability, pricing, and details</p>
                    </div>
                    <div className="heading-controls">
                      <input
                        className="admin-search"
                        type="search"
                        placeholder="Filter rooms by name or city…"
                        value={roomSearch}
                        onChange={(event) => {
                          setRoomSearch(event.target.value);
                          setRoomsPage(1);
                        }}
                      />
                      <div className="filter-pills">
                        {["all", "active", "inactive"].map((status) => (
                          <button
                            key={status}
                            type="button"
                            className={`filter-pill ${roomStatusFilter === status ? "active" : ""}`}
                            onClick={() => {
                              setRoomStatusFilter(status);
                              setRoomsPage(1);
                            }}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  {filteredRooms.length === 0 ? (
                    <div className="table-empty">
                      No rooms match your search. Add a room to get started.
                    </div>
                  ) : (
                    <>
                      <div className="managed-rooms">
                        {paginatedRooms.map((room) => (
                          <article
                            className={`managed-room ${room.status === "inactive" ? "inactive-room" : ""}`}
                            key={room.id}
                          >
                            <img src={room.image} alt={room.name} />
                            <div className="managed-room-info">
                              <h3>{room.name}</h3>
                              <span>
                                {room.location} · {room.type}
                              </span>
                              <small>
                                {room.capacity} guests · {room.beds}
                              </small>
                            </div>
                            <div className="managed-price">
                              <strong>${room.price}</strong>
                              <small>per night</small>
                            </div>
                            <span className={`status-pill ${room.status}`}>
                              {room.status}
                            </span>
                            <div className="room-actions">
                              <button
                                className="room-toggle"
                                onClick={() => openEditRoom(room)}
                              >
                                Edit
                              </button>
                              <button
                                className="room-toggle"
                                onClick={() => toggleRoom(room)}
                              >
                                {room.status === "active"
                                  ? "Pause"
                                  : "Activate"}
                              </button>
                              <button
                                className="room-delete"
                                onClick={() => removeRoom(room)}
                                aria-label={`Delete ${room.name}`}
                              >
                                Remove
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                      <Pagination
                        currentPage={safeRoomsPage}
                        totalPages={totalRoomsPages}
                        totalItems={filteredRooms.length}
                        pageSize={ROOMS_PER_PAGE}
                        itemLabel="rooms"
                        onPageChange={setRoomsPage}
                      />
                    </>
                  )}
                </section>
              )}

              {activePage === "Users" && (
                <section className="data-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Users ({filteredUsers.length})</h2>
                      <p>Registered guest accounts and activity</p>
                    </div>
                    <div className="heading-controls">
                      <input
                        className="admin-search"
                        type="search"
                        placeholder="Search by name or email…"
                        value={userSearch}
                        onChange={(event) => {
                          setUserSearch(event.target.value);
                          setUsersPage(1);
                        }}
                      />
                      <div className="filter-pills">
                        {["all", "active", "suspended"].map((status) => (
                          <button
                            key={status}
                            type="button"
                            className={`filter-pill ${userStatusFilter === status ? "active" : ""}`}
                            onClick={() => {
                              setUserStatusFilter(status);
                              setUsersPage(1);
                            }}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {filteredUsers.length === 0 ? (
                    <div className="table-empty">
                      No users match your filter.
                    </div>
                  ) : (
                    <>
                      <div className="table-scroll">
                        <table className="booking-table">
                          <thead>
                            <tr>
                              <th>User</th>
                              <th>Joined</th>
                              <th>Bookings</th>
                              <th>Total spent</th>
                              <th>Status</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paginatedUsers.map((user) => (
                              <tr key={user.id}>
                                <td>
                                  <strong className="guest-name">
                                    {user.name}
                                  </strong>
                                  <span className="guest-email">
                                    {user.email}
                                  </span>
                                </td>
                                <td>{formatDate(user.createdAt)}</td>
                                <td>{user.bookingsCount}</td>
                                <td className="booking-total">
                                  ${user.totalSpent.toLocaleString()}
                                </td>
                                <td>
                                  <span
                                    className={`status-pill ${user.status === "active" ? "active" : "inactive"}`}
                                  >
                                    {user.status}
                                  </span>
                                </td>
                                <td>
                                  <div className="user-row-actions">
                                    <button
                                      className="room-toggle"
                                      onClick={() => toggleUserStatus(user)}
                                    >
                                      {user.status === "active"
                                        ? "Suspend"
                                        : "Activate"}
                                    </button>
                                    <button
                                      className="room-delete"
                                      onClick={() => removeUser(user)}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <Pagination
                        currentPage={safeUsersPage}
                        totalPages={totalUsersPages}
                        totalItems={filteredUsers.length}
                        pageSize={USERS_PER_PAGE}
                        itemLabel="users"
                        onPageChange={setUsersPage}
                      />
                    </>
                  )}
                </section>
              )}
            </>
          )}
          <footer className="admin-footer">
            <span>Stay Somewhere · Property Management</span>
            <span>
              Need help?{" "}
              <a href="mailto:hello@staysomewhere.example">Support</a>
            </span>
          </footer>
        </div>
      </main>

      {showRoomForm && (
        <div
          className="admin-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowRoomForm(false);
          }}
        >
          <section
            className="room-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="room-form-title"
          >
            <button
              className="room-modal-close"
              onClick={() => setShowRoomForm(false)}
              aria-label="Close form"
            >
              ×
            </button>
            <h2 id="room-form-title">
              {editingRoomId ? "Edit room" : "Add a room"}
            </h2>
            <form className="room-form" onSubmit={saveRoom}>
              <label>
                Room name
                <input
                  required
                  value={roomForm.name}
                  onChange={(event) =>
                    setRoomForm({ ...roomForm, name: event.target.value })
                  }
                />
              </label>
              <div className="room-form-row">
                <label>
                  Location
                  <input
                    required
                    value={roomForm.location}
                    onChange={(event) =>
                      setRoomForm({ ...roomForm, location: event.target.value })
                    }
                  />
                </label>
                <label>
                  Room type
                  <select
                    required
                    value={roomForm.type}
                    onChange={(event) =>
                      setRoomForm({ ...roomForm, type: event.target.value })
                    }
                  >
                    <option value="" disabled>
                      Select type
                    </option>
                    {[
                      "Suite",
                      "Villa",
                      "Chalet",
                      "Cabin",
                      "Riad",
                      "Townhouse",
                      "Room",
                    ].map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="room-form-row">
                <label>
                  Price per night ($)
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={roomForm.price}
                    onChange={(event) =>
                      setRoomForm({ ...roomForm, price: event.target.value })
                    }
                  />
                </label>
                <label>
                  Guest capacity
                  <input
                    required
                    type="number"
                    min="1"
                    max="20"
                    value={roomForm.capacity}
                    onChange={(event) =>
                      setRoomForm({ ...roomForm, capacity: event.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Beds
                <input
                  required
                  placeholder="e.g. 1 King bed, 1 Sofa bed"
                  value={roomForm.beds}
                  onChange={(event) =>
                    setRoomForm({ ...roomForm, beds: event.target.value })
                  }
                />
              </label>
              <label>
                Image URL
                <input
                  required
                  type="url"
                  placeholder="https://..."
                  value={roomForm.image}
                  onChange={(event) =>
                    setRoomForm({ ...roomForm, image: event.target.value })
                  }
                />
              </label>
              <label>
                Amenities (comma-separated)
                <input
                  placeholder="Ocean view, Breakfast included, Wi-Fi"
                  value={roomForm.amenities}
                  onChange={(event) =>
                    setRoomForm({ ...roomForm, amenities: event.target.value })
                  }
                />
              </label>
              <label>
                Description
                <textarea
                  required
                  rows="3"
                  value={roomForm.description}
                  onChange={(event) =>
                    setRoomForm({
                      ...roomForm,
                      description: event.target.value,
                    })
                  }
                />
              </label>
              <button
                className="primary-button form-save"
                type="submit"
                disabled={savingRoom}
              >
                {savingRoom
                  ? "Saving…"
                  : editingRoomId
                    ? "Save changes"
                    : "Add room"}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function BookingTable({ bookings }) {
  if (bookings.length === 0)
    return <div className="table-empty">No bookings found.</div>;
  return (
    <div className="table-scroll">
      <table className="booking-table">
        <thead>
          <tr>
            <th>Guest</th>
            <th>Room</th>
            <th>Dates</th>
            <th>Guests</th>
            <th>Total</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((booking) => (
            <tr key={booking.id}>
              <td>
                <strong className="guest-name">{booking.guestName}</strong>
                <span className="guest-email">{booking.email}</span>
              </td>
              <td>{booking.roomName}</td>
              <td>
                <span className="date-range">
                  {booking.checkIn} → {booking.checkOut}
                </span>
                <small className="nights-count">
                  {booking.nights} {booking.nights === 1 ? "night" : "nights"}
                </small>
              </td>
              <td>{booking.guests}</td>
              <td className="booking-total">${booking.total}</td>
              <td>
                <span className={`status-pill ${booking.status}`}>
                  {booking.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  itemLabel,
  onPageChange,
}) {
  if (totalPages <= 1) return null;
  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav className="pagination" aria-label={`${itemLabel} pagination`}>
      <span className="pagination-summary">
        Showing {start}–{end} of {totalItems} {itemLabel}
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="page-btn"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          Previous
        </button>
        {pages.map((page) => (
          <button
            key={page}
            type="button"
            aria-current={page === currentPage ? "page" : undefined}
            className={`page-btn ${page === currentPage ? "active" : ""}`}
            onClick={() => onPageChange(page)}
          >
            {page}
          </button>
        ))}
        <button
          type="button"
          className="page-btn"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}

export default App;
