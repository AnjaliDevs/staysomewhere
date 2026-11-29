import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  cancelMyBooking,
  createBooking,
  getCurrentUser,
  getMyBookings,
  getRooms,
  signOut,
  updateProfile,
} from "./api.js";

const ROOM_TYPES = [
  "All",
  "Suite",
  "Villa",
  "Chalet",
  "Cabin",
  "Riad",
  "Townhouse",
  "Room",
];
const SAVED_STORAGE_KEY = "stay_somewhere_saved_rooms";
const LANDING_ROOMS_LIMIT = 6;
const CATALOG_PAGE_SIZE = 9;
const BOOKINGS_PER_PAGE = 4;

function getRouteFromPath(pathname) {
  const clean = pathname.replace(/\/+$/, "");
  if (clean === "/profile") return "profile";
  if (clean === "/rooms") return "rooms";
  if (clean === "/hotels") return "hotels";
  return "home";
}

function getTodayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateString, days) {
  const base = new Date(`${dateString}T00:00:00.000Z`);
  if (Number.isNaN(base.getTime())) return "";
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function calculateNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = Date.parse(`${checkIn}T00:00:00.000Z`);
  const end = Date.parse(`${checkOut}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return 0;
  return Math.round((end - start) / 86_400_000);
}

function formatDisplayDate(dateString) {
  if (!dateString) return "—";
  const date = new Date(`${dateString}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function readSavedRoomIds() {
  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function App() {
  const today = useMemo(() => getTodayUtc(), []);
  const [rooms, setRooms] = useState([]);
  const [query, setQuery] = useState("");
  const [guests, setGuests] = useState("2");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [selectedType, setSelectedType] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [savedOnly, setSavedOnly] = useState(false);

  // Elaborated filter states for /rooms and /hotels pages
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [priceTier, setPriceTier] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedRoom, setSelectedRoom] = useState(null);
  const [modalCheckIn, setModalCheckIn] = useState("");
  const [modalCheckOut, setModalCheckOut] = useState("");
  const [modalGuests, setModalGuests] = useState("2");
  const [booking, setBooking] = useState(null);
  const [bookingForm, setBookingForm] = useState({ guestName: "", email: "" });
  const [bookingError, setBookingError] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);

  const [savedRoomIds, setSavedRoomIds] = useState(() => readSavedRoomIds());
  const [currentUser, setCurrentUser] = useState(null);
  const [myBookings, setMyBookings] = useState([]);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeRoute, setActiveRoute] = useState(() =>
    getRouteFromPath(window.location.pathname),
  );
  const [profileTab, setProfileTab] = useState("bookings");
  const [myStaysLoading, setMyStaysLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const userMenuRef = useRef(null);
  const searchInputRef = useRef(null);
  const [catalogPage, setCatalogPage] = useState(1);
  const [bookingsPage, setBookingsPage] = useState(1);

  useEffect(() => {
    const onPopState = () => {
      setActiveRoute(getRouteFromPath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SAVED_STORAGE_KEY,
        JSON.stringify(savedRoomIds),
      );
    } catch {
      // Ignore storage errors
    }
  }, [savedRoomIds]);

  const searchRooms = useCallback(
    async (event, overrides = {}) => {
      event?.preventDefault();
      setLoading(true);
      setError("");

      const location = overrides.location ?? query;
      const guestCount = overrides.guests ?? guests;
      const arrival = overrides.checkIn ?? checkIn;
      const departure = overrides.checkOut ?? checkOut;
      const type = overrides.type ?? selectedType;
      const sort = overrides.sort ?? sortBy;

      if ((arrival && !departure) || (!arrival && departure)) {
        setError("Please select both check-in and check-out dates.");
        setLoading(false);
        return;
      }

      try {
        const data = await getRooms({
          location: location.trim(),
          guests: guestCount,
          checkIn: arrival,
          checkOut: departure,
          type: type === "All" ? "" : type,
          sort,
        });
        setRooms(data);
        setCatalogPage(1);
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setLoading(false);
      }
    },
    [checkIn, checkOut, guests, query, selectedType, sortBy],
  );

  useEffect(() => {
    const controller = new AbortController();
    getRooms({}, { signal: controller.signal })
      .then(setRooms)
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getCurrentUser({ signal: controller.signal })
      .then((user) => {
        setCurrentUser(user);
        setProfileName(user.name);
        setBookingForm({ guestName: user.name, email: user.email });
        return getMyBookings({ signal: controller.signal })
          .then(setMyBookings)
          .catch(() => {});
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError" && requestError.status !== 401) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setAuthChecked(true);
      });
    return () => controller.abort();
  }, []);

  const locationSuggestions = useMemo(
    () => [...new Set(rooms.map((room) => room.location))],
    [rooms],
  );

  const allAmenities = useMemo(() => {
    const counts = new Map();
    for (const room of rooms) {
      if (Array.isArray(room.amenities)) {
        for (const amenity of room.amenities) {
          counts.set(amenity, (counts.get(amenity) || 0) + 1);
        }
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name]) => name);
  }, [rooms]);

  const hotelDestinations = useMemo(() => {
    const grouped = new Map();
    for (const room of rooms) {
      const existing = grouped.get(room.location);
      if (!existing) {
        grouped.set(room.location, {
          location: room.location,
          count: 1,
          minPrice: room.price,
        });
      } else {
        existing.count += 1;
        existing.minPrice = Math.min(existing.minPrice, room.price);
      }
    }
    return [...grouped.values()].sort((a, b) => b.count - a.count);
  }, [rooms]);

  const filteredCatalogRooms = useMemo(() => {
    const term = query.trim().toLowerCase();
    return rooms.filter((room) => {
      if (savedOnly && !savedRoomIds.includes(room.id)) return false;
      if (selectedType !== "All" && room.type !== selectedType) return false;
      if (
        term &&
        !room.name.toLowerCase().includes(term) &&
        !room.location.toLowerCase().includes(term) &&
        !room.description.toLowerCase().includes(term)
      ) {
        return false;
      }
      if (minPrice !== "" && room.price < Number(minPrice)) return false;
      if (maxPrice !== "" && room.price > Number(maxPrice)) return false;
      if (priceTier === "budget" && room.price >= 200) return false;
      if (priceTier === "mid" && (room.price < 200 || room.price > 320))
        return false;
      if (priceTier === "luxury" && room.price <= 320) return false;
      if (minRating !== "" && (room.rating ?? 0) < Number(minRating))
        return false;
      if (
        selectedAmenities.length > 0 &&
        !selectedAmenities.every((amenity) => room.amenities?.includes(amenity))
      ) {
        return false;
      }
      return true;
    });
  }, [
    rooms,
    savedOnly,
    savedRoomIds,
    selectedType,
    query,
    minPrice,
    maxPrice,
    priceTier,
    minRating,
    selectedAmenities,
  ]);

  const landingRooms = useMemo(
    () => filteredCatalogRooms.slice(0, LANDING_ROOMS_LIMIT),
    [filteredCatalogRooms],
  );

  const totalCatalogPages = Math.max(
    1,
    Math.ceil(filteredCatalogRooms.length / CATALOG_PAGE_SIZE),
  );
  const safeCatalogPage = Math.min(catalogPage, totalCatalogPages);
  const paginatedCatalogRooms = useMemo(() => {
    const start = (safeCatalogPage - 1) * CATALOG_PAGE_SIZE;
    return filteredCatalogRooms.slice(start, start + CATALOG_PAGE_SIZE);
  }, [filteredCatalogRooms, safeCatalogPage]);

  const totalBookingsPages = Math.max(
    1,
    Math.ceil(myBookings.length / BOOKINGS_PER_PAGE),
  );
  const safeBookingsPage = Math.min(bookingsPage, totalBookingsPages);
  const paginatedMyBookings = useMemo(() => {
    const start = (safeBookingsPage - 1) * BOOKINGS_PER_PAGE;
    return myBookings.slice(start, start + BOOKINGS_PER_PAGE);
  }, [myBookings, safeBookingsPage]);

  const modalNights = useMemo(
    () => calculateNights(modalCheckIn, modalCheckOut),
    [modalCheckIn, modalCheckOut],
  );

  const navigateTo = (route, hash = "") => {
    setUserMenuOpen(false);
    const path = route === "home" ? "/" : `/${route}`;
    if (activeRoute !== route) {
      window.history.pushState({}, "", `${path}${hash}`);
      setActiveRoute(route);
    }
    if (hash) {
      window.requestAnimationFrame(() => {
        document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });
      });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const openRoomModal = (room) => {
    setError("");
    const defaultStart = checkIn || today;
    const defaultEnd =
      checkOut && calculateNights(defaultStart, checkOut) > 0
        ? checkOut
        : addDays(defaultStart, 2);

    setModalCheckIn(defaultStart);
    setModalCheckOut(defaultEnd);
    setModalGuests(String(Math.min(Number(guests) || 2, room.capacity)));
    setBookingForm({
      guestName: currentUser?.name ?? "",
      email: currentUser?.email ?? "",
    });
    setBookingError("");
    setSelectedRoom(room);
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    if (!selectedRoom) return;
    if (modalNights < 1) {
      setBookingError("Check-out must be at least one night after check-in.");
      return;
    }

    setBookingBusy(true);
    setBookingError("");
    try {
      const data = await createBooking({
        roomId: selectedRoom.id,
        guestName: bookingForm.guestName,
        email: bookingForm.email,
        checkIn: modalCheckIn,
        checkOut: modalCheckOut,
        guests: modalGuests,
      });
      setBooking(data);
      setSelectedRoom(null);
      if (currentUser) {
        getMyBookings()
          .then(setMyBookings)
          .catch(() => {});
      }
    } catch (requestError) {
      setBookingError(requestError.message);
    } finally {
      setBookingBusy(false);
    }
  };

  const openMyStays = async (tab = "bookings") => {
    setBookingsPage(1);
    setProfileTab(tab);
    setProfileName(currentUser?.name ?? "");
    setProfileMessage("");
    setProfileError("");
    navigateTo("profile");
    setMyStaysLoading(true);
    try {
      const list = await getMyBookings();
      setMyBookings(list);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setMyStaysLoading(false);
    }
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setProfileBusy(true);
    setProfileMessage("");
    setProfileError("");
    try {
      const updatedUser = await updateProfile({ name: profileName });
      setCurrentUser(updatedUser);
      setProfileName(updatedUser.name);
      setBookingForm((prev) => ({ ...prev, guestName: updatedUser.name }));
      setProfileMessage("Your name has been updated.");
    } catch (requestError) {
      setProfileError(requestError.message);
    } finally {
      setProfileBusy(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    setCancellingId(bookingId);
    try {
      const updated = await cancelMyBooking(bookingId);
      setMyBookings((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setCancellingId("");
    }
  };

  const handleSignOut = async () => {
    setError("");
    try {
      await signOut();
      setCurrentUser(null);
      setMyBookings([]);
      setBookingForm({ guestName: "", email: "" });
      if (activeRoute === "profile") {
        navigateTo("home");
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const toggleSavedRoom = (roomId) => {
    setSavedRoomIds((current) =>
      current.includes(roomId)
        ? current.filter((id) => id !== roomId)
        : [...current, roomId],
    );
  };

  const toggleAmenity = (amenity) => {
    setCatalogPage(1);
    setSelectedAmenities((current) =>
      current.includes(amenity)
        ? current.filter((item) => item !== amenity)
        : [...current, amenity],
    );
  };

  const handleResetFilters = () => {
    setQuery("");
    setCheckIn("");
    setCheckOut("");
    setGuests("2");
    setSelectedType("All");
    setSortBy("newest");
    setSavedOnly(false);
    setMinPrice("");
    setMaxPrice("");
    setMinRating("");
    setSelectedAmenities([]);
    setPriceTier("all");
    setCatalogPage(1);
    searchRooms(undefined, {
      location: "",
      checkIn: "",
      checkOut: "",
      guests: "",
      type: "All",
      sort: "newest",
    });
  };

  const activeBookingsCount = myBookings.filter(
    (item) => item.status !== "cancelled",
  ).length;

  return (
    <div className="site-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a
            className="brand"
            href="/"
            aria-label="Stay Somewhere home"
            onClick={(event) => {
              event.preventDefault();
              navigateTo("home");
            }}
          >
            <span className="brand-mark">s.</span>
            <span>Stay Somewhere</span>
          </a>

          <nav className="top-links" aria-label="Main navigation">
            <a
              href="/"
              className={activeRoute === "home" ? "nav-active" : ""}
              onClick={(event) => {
                event.preventDefault();
                navigateTo("home");
              }}
            >
              Home
            </a>

            <a
              href="/rooms"
              className={activeRoute === "rooms" ? "nav-active" : ""}
              onClick={(event) => {
                event.preventDefault();
                setCatalogPage(1);
                navigateTo("rooms");
              }}
            >
              Rooms
            </a>

            <a
              href="/hotels"
              className={activeRoute === "hotels" ? "nav-active" : ""}
              onClick={(event) => {
                event.preventDefault();
                setCatalogPage(1);
                navigateTo("hotels");
              }}
            >
              Hotels
            </a>
          </nav>

          <div className="header-right">
            <div className="account-actions">
              {currentUser ? (
                <div className="user-menu-wrap" ref={userMenuRef}>
                  <button
                    type="button"
                    className="user-menu-trigger"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => setUserMenuOpen((open) => !open)}
                  >
                    <span className="user-avatar" aria-hidden="true">
                      {currentUser.name
                        .split(" ")
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                    <span className="account-greeting">
                      {currentUser.name.split(" ")[0]}
                    </span>
                    <span className="menu-caret" aria-hidden="true">
                      ▾
                    </span>
                  </button>

                  {userMenuOpen && (
                    <div className="user-dropdown" role="menu">
                      <div className="user-dropdown-header">
                        <strong>{currentUser.name}</strong>
                        <span>{currentUser.email}</span>
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        className="dropdown-item"
                        onClick={() => openMyStays("bookings")}
                      >
                        My Profile
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="dropdown-item danger"
                        onClick={() => {
                          setUserMenuOpen(false);
                          handleSignOut();
                        }}
                      >
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <a href="/signin">Sign in</a>
                  <a className="account-signup" href="/signup">
                    Create account
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {activeRoute === "profile" ? (
        <main className="profile-page">
          <div className="profile-page-inner">
            <div className="profile-page-top">
              <button
                type="button"
                className="back-to-rooms-btn"
                onClick={() => navigateTo("home")}
              >
                ← Back to home
              </button>
            </div>

            {!authChecked ? (
              <div className="profile-empty-card">
                <p>Loading your profile…</p>
              </div>
            ) : !currentUser ? (
              <div className="profile-empty-card">
                <h1>Sign in to view your profile</h1>
                <p>
                  Access your bookings, check reservation statuses, and manage
                  your account details.
                </p>
                <div className="profile-auth-actions">
                  <a className="primary-btn" href="/signin">
                    Sign in
                  </a>
                  <a className="auth-secondary-link" href="/signup">
                    Create account
                  </a>
                </div>
              </div>
            ) : (
              <div className="profile-dashboard-shell">
                <aside className="profile-sidebar">
                  <div className="profile-sidebar-user">
                    <span className="dashboard-avatar" aria-hidden="true">
                      {currentUser.name
                        .split(" ")
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                    <div>
                      <h1>{currentUser.name}</h1>
                      <p className="dashboard-email">{currentUser.email}</p>
                    </div>
                  </div>

                  <nav
                    className="profile-side-nav"
                    aria-label="Profile sections"
                  >
                    <button
                      type="button"
                      className={`profile-side-link ${profileTab === "bookings" ? "active" : ""}`}
                      onClick={() => setProfileTab("bookings")}
                    >
                      <span>My bookings</span>
                      <span className="side-count">{myBookings.length}</span>
                    </button>
                    <button
                      type="button"
                      className={`profile-side-link ${profileTab === "settings" ? "active" : ""}`}
                      onClick={() => setProfileTab("settings")}
                    >
                      <span>Account settings</span>
                    </button>
                  </nav>

                  <button
                    type="button"
                    className="dashboard-signout-btn full-width"
                    onClick={handleSignOut}
                  >
                    Sign out
                  </button>
                </aside>

                <section className="profile-main-panel">
                  <div className="dashboard-stats">
                    <div className="dashboard-stat-card">
                      <span>Total bookings</span>
                      <strong>{myBookings.length}</strong>
                    </div>
                    <div className="dashboard-stat-card">
                      <span>Active stays</span>
                      <strong>{activeBookingsCount}</strong>
                    </div>
                    <div className="dashboard-stat-card">
                      <span>Total spent</span>
                      <strong>
                        $
                        {myBookings
                          .filter((item) => item.status !== "cancelled")
                          .reduce((sum, item) => sum + item.total, 0)
                          .toLocaleString()}
                      </strong>
                    </div>
                    <div className="dashboard-stat-card">
                      <span>Saved rooms</span>
                      <strong>{savedRoomIds.length}</strong>
                    </div>
                  </div>

                  {profileTab === "bookings" ? (
                    <div className="profile-card-panel">
                      <div className="profile-panel-head">
                        <div>
                          <h2>My bookings</h2>
                          <p>
                            View your reservations, check status, or cancel an
                            upcoming stay.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="back-to-rooms-btn"
                          onClick={() => navigateTo("rooms")}
                        >
                          Browse all rooms
                        </button>
                      </div>

                      {myStaysLoading ? (
                        <p className="mystays-empty">Loading your bookings…</p>
                      ) : myBookings.length === 0 ? (
                        <div className="empty-state">
                          <h3>No bookings yet</h3>
                          <p>You haven’t made any reservations yet.</p>
                          <button
                            type="button"
                            className="primary-btn"
                            onClick={() => navigateTo("rooms")}
                          >
                            Browse rooms
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="mystays-list">
                            {paginatedMyBookings.map((item) => (
                              <article className="mystay-card" key={item.id}>
                                <div className="mystay-head">
                                  <div>
                                    <strong>{item.roomName}</strong>
                                    <span>
                                      {formatDisplayDate(item.checkIn)} –{" "}
                                      {formatDisplayDate(item.checkOut)} ·{" "}
                                      {item.nights}{" "}
                                      {item.nights === 1 ? "night" : "nights"}
                                    </span>
                                    <small className="booking-ref-line">
                                      Ref: {item.id.slice(-8).toUpperCase()}
                                    </small>
                                  </div>
                                  <span
                                    className={`booking-status-pill ${item.status}`}
                                  >
                                    {item.status}
                                  </span>
                                </div>
                                <div className="mystay-foot">
                                  <span>
                                    {item.guests}{" "}
                                    {item.guests === 1 ? "guest" : "guests"} ·{" "}
                                    <strong>
                                      ${item.total.toLocaleString()}
                                    </strong>
                                  </span>
                                  {item.status !== "cancelled" && (
                                    <button
                                      type="button"
                                      className="cancel-stay-btn"
                                      disabled={cancellingId === item.id}
                                      onClick={() =>
                                        handleCancelBooking(item.id)
                                      }
                                    >
                                      {cancellingId === item.id
                                        ? "Cancelling…"
                                        : "Cancel booking"}
                                    </button>
                                  )}
                                </div>
                              </article>
                            ))}
                          </div>
                          <Pagination
                            currentPage={safeBookingsPage}
                            totalPages={totalBookingsPages}
                            totalItems={myBookings.length}
                            pageSize={BOOKINGS_PER_PAGE}
                            itemLabel="bookings"
                            onPageChange={setBookingsPage}
                          />
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="profile-card-panel">
                      <div className="profile-panel-head">
                        <div>
                          <h2>Account settings</h2>
                          <p>
                            Update your display name. Email address and password
                            are locked.
                          </p>
                        </div>
                      </div>

                      <form
                        className="settings-form"
                        onSubmit={handleProfileSave}
                      >
                        <label>
                          Full name
                          <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={100}
                            value={profileName}
                            onChange={(event) =>
                              setProfileName(event.target.value)
                            }
                          />
                        </label>
                        <label>
                          Email address
                          <input
                            type="email"
                            value={currentUser.email}
                            disabled
                          />
                          <span className="settings-hint">
                            Email address and password cannot be changed.
                          </span>
                        </label>
                        {profileError && (
                          <p className="form-error" role="alert">
                            {profileError}
                          </p>
                        )}
                        {profileMessage && (
                          <p className="form-success" role="status">
                            {profileMessage}
                          </p>
                        )}
                        <button
                          className="modal-submit"
                          type="submit"
                          disabled={profileBusy}
                        >
                          {profileBusy ? "Saving…" : "Save changes"}
                        </button>
                      </form>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </main>
      ) : activeRoute === "rooms" || activeRoute === "hotels" ? (
        <main className="catalog-page">
          <div className="catalog-header">
            <div className="catalog-header-inner">
              <div>
                <p className="catalog-breadcrumb">
                  <button type="button" onClick={() => navigateTo("home")}>
                    Home
                  </button>{" "}
                  /{" "}
                  <span>
                    {activeRoute === "hotels" ? "Hotels" : "All Rooms"}
                  </span>
                </p>
                <h1>
                  {activeRoute === "hotels"
                    ? "Hotels & Properties"
                    : "All Available Rooms"}
                </h1>
              </div>

              <div className="catalog-switch-tabs">
                <button
                  type="button"
                  className={activeRoute === "rooms" ? "active" : ""}
                  onClick={() => {
                    setCatalogPage(1);
                    navigateTo("rooms");
                  }}
                >
                  Rooms ({rooms.length})
                </button>
                <button
                  type="button"
                  className={activeRoute === "hotels" ? "active" : ""}
                  onClick={() => {
                    setCatalogPage(1);
                    navigateTo("hotels");
                  }}
                >
                  Hotels ({hotelDestinations.length} destinations)
                </button>
              </div>
            </div>
          </div>

          {activeRoute === "hotels" && hotelDestinations.length > 0 && (
            <section
              className="destinations-strip"
              aria-label="Hotel destinations"
            >
              <div className="destinations-strip-inner">
                <button
                  type="button"
                  className={`destination-chip ${query === "" ? "active" : ""}`}
                  onClick={() => {
                    setQuery("");
                    setCatalogPage(1);
                    searchRooms(undefined, { location: "" });
                  }}
                >
                  <strong>All Destinations</strong>
                  <span>{rooms.length} stays</span>
                </button>
                {hotelDestinations.map((dest) => (
                  <button
                    key={dest.location}
                    type="button"
                    className={`destination-chip ${query.toLowerCase() === dest.location.toLowerCase() ? "active" : ""}`}
                    onClick={() => {
                      setQuery(dest.location);
                      setCatalogPage(1);
                      searchRooms(undefined, { location: dest.location });
                    }}
                  >
                    <strong>{dest.location}</strong>
                    <span>
                      {dest.count} {dest.count === 1 ? "stay" : "stays"} · from
                      ${dest.minPrice}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="catalog-layout">
            <aside className="filter-sidebar" aria-label="Search and filters">
              <div className="filter-sidebar-head">
                <h2>Filter &amp; Search</h2>
                <button
                  type="button"
                  className="reset-link-btn"
                  onClick={handleResetFilters}
                >
                  Reset all
                </button>
              </div>

              <form className="sidebar-search-form" onSubmit={searchRooms}>
                <label>
                  <span>
                    {activeRoute === "hotels"
                      ? "Hotel name or city"
                      : "Keyword or destination"}
                  </span>
                  <input
                    type="search"
                    placeholder="e.g. Kyoto, Ocean, Villa..."
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setCatalogPage(1);
                    }}
                  />
                </label>

                <div className="sidebar-date-pair">
                  <label>
                    <span>Check-in</span>
                    <input
                      type="date"
                      min={today}
                      value={checkIn}
                      onChange={(event) => {
                        const nextCheckIn = event.target.value;
                        setCheckIn(nextCheckIn);
                        if (
                          checkOut &&
                          nextCheckIn &&
                          checkOut <= nextCheckIn
                        ) {
                          setCheckOut(addDays(nextCheckIn, 1));
                        }
                      }}
                    />
                  </label>
                  <label>
                    <span>Check-out</span>
                    <input
                      type="date"
                      min={checkIn ? addDays(checkIn, 1) : addDays(today, 1)}
                      value={checkOut}
                      onChange={(event) => setCheckOut(event.target.value)}
                    />
                  </label>
                </div>

                <label>
                  <span>Guests</span>
                  <select
                    value={guests}
                    onChange={(event) => setGuests(event.target.value)}
                  >
                    {[1, 2, 3, 4, 5, 6, 8].map((number) => (
                      <option key={number} value={number}>
                        {number} {number === 1 ? "guest" : "guests"}
                      </option>
                    ))}
                  </select>
                </label>

                <button type="submit" className="primary-btn full-width">
                  Check availability
                </button>
              </form>

              <div className="filter-group">
                <h3>
                  {activeRoute === "hotels" ? "Property type" : "Room type"}
                </h3>
                <div className="sidebar-pills">
                  {ROOM_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      className={`type-pill ${selectedType === type ? "active" : ""}`}
                      onClick={() => {
                        setSelectedType(type);
                        setCatalogPage(1);
                      }}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {activeRoute === "hotels" ? (
                <div className="filter-group">
                  <h3>Price tier</h3>
                  <div className="sidebar-pills">
                    {[
                      { id: "all", label: "Any price" },
                      { id: "budget", label: "Under $200" },
                      { id: "mid", label: "$200 – $320" },
                      { id: "luxury", label: "$320+" },
                    ].map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        className={`type-pill ${priceTier === tier.id ? "active" : ""}`}
                        onClick={() => {
                          setPriceTier(tier.id);
                          setCatalogPage(1);
                        }}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="filter-group">
                  <h3>Price per night ($)</h3>
                  <div className="price-inputs-row">
                    <input
                      type="number"
                      min="0"
                      placeholder="Min"
                      aria-label="Minimum price"
                      value={minPrice}
                      onChange={(event) => {
                        setMinPrice(event.target.value);
                        setCatalogPage(1);
                      }}
                    />
                    <span>–</span>
                    <input
                      type="number"
                      min="0"
                      placeholder="Max"
                      aria-label="Maximum price"
                      value={maxPrice}
                      onChange={(event) => {
                        setMaxPrice(event.target.value);
                        setCatalogPage(1);
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="filter-group">
                <h3>Minimum guest rating</h3>
                <div className="sidebar-pills">
                  {[
                    { value: "", label: "Any" },
                    { value: "4.5", label: "4.5+ ★" },
                    { value: "4.8", label: "4.8+ ★" },
                    { value: "4.9", label: "4.9+ ★" },
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      className={`type-pill ${minRating === option.value ? "active" : ""}`}
                      onClick={() => {
                        setMinRating(option.value);
                        setCatalogPage(1);
                      }}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {allAmenities.length > 0 && (
                <div className="filter-group">
                  <h3>Amenities</h3>
                  <div className="sidebar-pills">
                    {allAmenities.map((amenity) => (
                      <button
                        key={amenity}
                        type="button"
                        className={`type-pill ${selectedAmenities.includes(amenity) ? "active" : ""}`}
                        onClick={() => toggleAmenity(amenity)}
                      >
                        {amenity}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </aside>

            <section className="catalog-results">
              <div className="catalog-results-bar">
                <p className="results-count">
                  {loading
                    ? "Loading listings..."
                    : `${filteredCatalogRooms.length} ${activeRoute === "hotels" ? "properties" : "rooms"} found`}
                </p>
                <div className="toolbar-controls">
                  {savedRoomIds.length > 0 && (
                    <button
                      type="button"
                      className={`saved-filter-btn ${savedOnly ? "active" : ""}`}
                      onClick={() => {
                        setSavedOnly((current) => !current);
                        setCatalogPage(1);
                      }}
                    >
                      ♥ Saved ({savedRoomIds.length})
                    </button>
                  )}
                  <label className="sort-select-wrap">
                    <span>Sort by</span>
                    <select
                      aria-label="Sort results"
                      value={sortBy}
                      onChange={(event) => {
                        const nextSort = event.target.value;
                        setSortBy(nextSort);
                        searchRooms(undefined, { sort: nextSort });
                      }}
                    >
                      <option value="newest">Recommended</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                      <option value="rating_desc">Top Rated</option>
                    </select>
                  </label>
                </div>
              </div>

              {error && (
                <div className="notice" role="alert">
                  {error}
                </div>
              )}

              {loading ? (
                <div className="room-grid" aria-busy="true">
                  {[1, 2, 3, 4, 5, 6].map((item) => (
                    <div className="room-skeleton" key={item}>
                      <div className="skeleton-img" />
                      <div className="skeleton-body">
                        <div className="skeleton-line wide" />
                        <div className="skeleton-line short" />
                        <div className="skeleton-line medium" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredCatalogRooms.length === 0 ? (
                <div className="empty-state">
                  <h3>No matching listings found</h3>
                  <p>
                    Try widening your price range, clearing amenities, or
                    selecting different dates.
                  </p>
                  <button
                    className="primary-btn"
                    type="button"
                    onClick={handleResetFilters}
                  >
                    Clear all filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="room-grid">
                    {paginatedCatalogRooms.map((room) => (
                      <RoomCard
                        key={room.id}
                        room={room}
                        isSaved={savedRoomIds.includes(room.id)}
                        onToggleSave={toggleSavedRoom}
                        onOpen={openRoomModal}
                      />
                    ))}
                  </div>
                  <Pagination
                    currentPage={safeCatalogPage}
                    totalPages={totalCatalogPages}
                    totalItems={filteredCatalogRooms.length}
                    pageSize={CATALOG_PAGE_SIZE}
                    itemLabel={activeRoute === "hotels" ? "hotels" : "rooms"}
                    onPageChange={(nextPage) => {
                      setCatalogPage(nextPage);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  />
                </>
              )}
            </section>
          </div>
        </main>
      ) : (
        <main>
          <section className="hero-banner">
            <div className="hero-inner">
              <div className="hero-text">
                <h1>Stay Somewhere</h1>
              </div>
            </div>
          </section>

          <section
            className="search-wrap"
            id="search"
            aria-label="Search rooms"
          >
            <form className="search-bar" onSubmit={searchRooms}>
              <label className="search-field destination-field">
                <span className="field-label">Location</span>
                <input
                  ref={searchInputRef}
                  aria-label="Location"
                  placeholder="Where are you going?"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>

              <label className="search-field">
                <span className="field-label">Check-in</span>
                <input
                  aria-label="Check-in date"
                  type="date"
                  min={today}
                  value={checkIn}
                  onChange={(event) => {
                    const nextCheckIn = event.target.value;
                    setCheckIn(nextCheckIn);
                    if (checkOut && nextCheckIn && checkOut <= nextCheckIn) {
                      setCheckOut(addDays(nextCheckIn, 1));
                    }
                  }}
                />
              </label>

              <label className="search-field">
                <span className="field-label">Check-out</span>
                <input
                  aria-label="Check-out date"
                  type="date"
                  min={checkIn ? addDays(checkIn, 1) : addDays(today, 1)}
                  value={checkOut}
                  onChange={(event) => setCheckOut(event.target.value)}
                />
              </label>

              <label className="search-field">
                <span className="field-label">Guests</span>
                <select
                  aria-label="Number of guests"
                  value={guests}
                  onChange={(event) => setGuests(event.target.value)}
                >
                  {[1, 2, 3, 4, 5, 6, 8].map((number) => (
                    <option key={number} value={number}>
                      {number} {number === 1 ? "guest" : "guests"}
                    </option>
                  ))}
                </select>
              </label>

              <button className="search-button" type="submit">
                Search
              </button>
            </form>

            {locationSuggestions.length > 0 && (
              <div className="popular-searches">
                <span>Popular:</span>
                {locationSuggestions.slice(0, 5).map((location) => (
                  <button
                    key={location}
                    type="button"
                    onClick={() => {
                      setQuery(location);
                      searchRooms(undefined, { location });
                    }}
                  >
                    {location}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="stays-section" id="stays">
            <div className="section-heading">
              <div>
                <h2>Featured rooms</h2>
              </div>

              <div className="toolbar-controls">
                {savedRoomIds.length > 0 && (
                  <button
                    type="button"
                    className={`saved-filter-btn ${savedOnly ? "active" : ""}`}
                    onClick={() => setSavedOnly((current) => !current)}
                  >
                    ♥ Saved ({savedRoomIds.length})
                  </button>
                )}

                <label className="sort-select-wrap">
                  <span>Sort by</span>
                  <select
                    aria-label="Sort rooms"
                    value={sortBy}
                    onChange={(event) => {
                      const nextSort = event.target.value;
                      setSortBy(nextSort);
                      searchRooms(undefined, { sort: nextSort });
                    }}
                  >
                    <option value="newest">Recommended</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="rating_desc">Top Rated</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="type-pills" role="tablist" aria-label="Room type">
              {ROOM_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={selectedType === type}
                  className={`type-pill ${selectedType === type ? "active" : ""}`}
                  onClick={() => {
                    setSelectedType(type);
                    searchRooms(undefined, { type });
                  }}
                >
                  {type}
                </button>
              ))}
            </div>

            {error && (
              <div className="notice" role="alert">
                {error}
              </div>
            )}

            {loading ? (
              <div
                className="room-grid"
                aria-busy="true"
                aria-label="Loading rooms"
              >
                {[1, 2, 3, 4, 5, 6].map((item) => (
                  <div className="room-skeleton" key={item}>
                    <div className="skeleton-img" />
                    <div className="skeleton-body">
                      <div className="skeleton-line wide" />
                      <div className="skeleton-line short" />
                      <div className="skeleton-line medium" />
                    </div>
                  </div>
                ))}
              </div>
            ) : landingRooms.length === 0 ? (
              <div className="empty-state">
                <h3>No rooms found</h3>
                <p>
                  {savedOnly
                    ? "You have not saved any rooms matching these filters."
                    : "Try changing your location, dates, or room type."}
                </p>
                <button
                  className="primary-btn"
                  type="button"
                  onClick={handleResetFilters}
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <>
                <div className="room-grid">
                  {landingRooms.map((room) => (
                    <RoomCard
                      key={room.id}
                      room={room}
                      isSaved={savedRoomIds.includes(room.id)}
                      onToggleSave={toggleSavedRoom}
                      onOpen={openRoomModal}
                    />
                  ))}
                </div>

                <div className="explore-more-banner">
                  <div>
                    <strong>
                      Showing {landingRooms.length} of{" "}
                      {filteredCatalogRooms.length} available rooms
                    </strong>
                    <span>
                      Explore the full catalog with price range, rating, and
                      amenity filters.
                    </span>
                  </div>
                  <div className="explore-more-actions">
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => {
                        setCatalogPage(1);
                        navigateTo("rooms");
                      }}
                    >
                      View all rooms →
                    </button>
                    <button
                      type="button"
                      className="explore-hotels-btn"
                      onClick={() => {
                        setCatalogPage(1);
                        navigateTo("hotels");
                      }}
                    >
                      Browse hotels
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </main>
      )}

      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-grid">
            <div className="footer-brand-col">
              <a
                className="brand footer-brand"
                href="/"
                onClick={(event) => {
                  event.preventDefault();
                  navigateTo("home");
                }}
              >
                <span className="brand-mark">s.</span>
                <span>Stay Somewhere</span>
              </a>
              <p className="footer-tagline">
                Hotel rooms, suites, and villas with real-time availability and
                instant booking.
              </p>
              <a
                className="footer-contact"
                href="mailto:hello@staysomewhere.example"
              >
                hello@staysomewhere.example
              </a>
            </div>

            <div className="footer-col">
              <h4>Explore</h4>
              <ul>
                <li>
                  <a
                    href="/rooms"
                    onClick={(event) => {
                      event.preventDefault();
                      setSelectedType("All");
                      setCatalogPage(1);
                      navigateTo("rooms");
                    }}
                  >
                    All rooms
                  </a>
                </li>
                <li>
                  <a
                    href="/hotels"
                    onClick={(event) => {
                      event.preventDefault();
                      setSelectedType("All");
                      setCatalogPage(1);
                      navigateTo("hotels");
                    }}
                  >
                    Hotels
                  </a>
                </li>
                <li>
                  <a
                    href="/rooms"
                    onClick={(event) => {
                      event.preventDefault();
                      setSelectedType("Suite");
                      setCatalogPage(1);
                      navigateTo("rooms");
                    }}
                  >
                    Suites
                  </a>
                </li>
                <li>
                  <a
                    href="/rooms"
                    onClick={(event) => {
                      event.preventDefault();
                      setSelectedType("Villa");
                      setCatalogPage(1);
                      navigateTo("rooms");
                    }}
                  >
                    Villas
                  </a>
                </li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Guests</h4>
              <ul>
                {currentUser ? (
                  <>
                    <li>
                      <button
                        type="button"
                        onClick={() => openMyStays("bookings")}
                      >
                        My Profile
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={handleSignOut}>
                        Sign out
                      </button>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <a href="/signin">Sign in</a>
                    </li>
                    <li>
                      <a href="/signup">Create account</a>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span className="footer-copy">
              © {new Date().getFullYear()} Stay Somewhere. All rights reserved.
            </span>
            <div className="footer-legal">
              <button
                type="button"
                className="footer-support-btn"
                onClick={() => setShowSupport(true)}
              >
                Support
              </button>
            </div>
          </div>
        </div>
      </footer>

      {selectedRoom && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedRoom(null);
          }}
        >
          <section
            className="suite-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-title"
          >
            <button
              className="modal-close"
              onClick={() => setSelectedRoom(null)}
              aria-label="Close room details"
            >
              ×
            </button>

            <div className="suite-modal-grid">
              <div className="suite-overview">
                <div className="suite-photo-wrap">
                  <img src={selectedRoom.image} alt={selectedRoom.name} />
                  <span className="room-type">{selectedRoom.type}</span>
                </div>
                <div className="suite-meta-top">
                  <span>{selectedRoom.location}</span>
                  {selectedRoom.ratingCount > 0 && (
                    <span className="rating">
                      ★ {selectedRoom.rating.toFixed(1)}
                    </span>
                  )}
                </div>
                <h2 id="booking-title">{selectedRoom.name}</h2>
                <p className="suite-specs-line">
                  Up to {selectedRoom.capacity}{" "}
                  {selectedRoom.capacity === 1 ? "guest" : "guests"} ·{" "}
                  {selectedRoom.beds}
                </p>
                <p className="suite-full-desc">{selectedRoom.description}</p>

                {Array.isArray(selectedRoom.amenities) &&
                  selectedRoom.amenities.length > 0 && (
                    <div className="suite-amenities-block">
                      <h4>Amenities</h4>
                      <div className="suite-amenities-list">
                        {selectedRoom.amenities.map((amenity) => (
                          <span className="amenity-chip" key={amenity}>
                            {amenity}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              <div className="suite-booking-panel">
                <div className="panel-price-head">
                  <strong>${selectedRoom.price}</strong>
                  <span>/ night</span>
                </div>

                <form className="booking-form" onSubmit={submitBooking}>
                  <div className="booking-date-inputs">
                    <label>
                      Check-in
                      <input
                        type="date"
                        required
                        min={today}
                        value={modalCheckIn}
                        onChange={(event) => {
                          const nextStart = event.target.value;
                          setModalCheckIn(nextStart);
                          if (
                            modalCheckOut &&
                            nextStart &&
                            modalCheckOut <= nextStart
                          ) {
                            setModalCheckOut(addDays(nextStart, 1));
                          }
                        }}
                      />
                    </label>
                    <label>
                      Check-out
                      <input
                        type="date"
                        required
                        min={
                          modalCheckIn
                            ? addDays(modalCheckIn, 1)
                            : addDays(today, 1)
                        }
                        value={modalCheckOut}
                        onChange={(event) =>
                          setModalCheckOut(event.target.value)
                        }
                      />
                    </label>
                  </div>

                  <label>
                    Guests
                    <select
                      value={modalGuests}
                      onChange={(event) => setModalGuests(event.target.value)}
                    >
                      {Array.from(
                        { length: selectedRoom.capacity },
                        (_, i) => i + 1,
                      ).map((num) => (
                        <option key={num} value={num}>
                          {num} {num === 1 ? "guest" : "guests"}
                        </option>
                      ))}
                    </select>
                  </label>

                  {currentUser ? (
                    <>
                      <label>
                        Full name
                        <input
                          required
                          autoComplete="name"
                          placeholder="Your name"
                          value={bookingForm.guestName}
                          onChange={(event) =>
                            setBookingForm({
                              ...bookingForm,
                              guestName: event.target.value,
                            })
                          }
                        />
                      </label>

                      <label>
                        Email address
                        <input
                          required
                          type="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          value={bookingForm.email}
                          onChange={(event) =>
                            setBookingForm({
                              ...bookingForm,
                              email: event.target.value,
                            })
                          }
                        />
                      </label>
                    </>
                  ) : null}

                  {modalNights > 0 && (
                    <div className="price-breakdown">
                      <div className="breakdown-row">
                        <span>
                          ${selectedRoom.price} × {modalNights}{" "}
                          {modalNights === 1 ? "night" : "nights"}
                        </span>
                        <span>
                          ${(selectedRoom.price * modalNights).toLocaleString()}
                        </span>
                      </div>
                      <div className="breakdown-total">
                        <span>Total</span>
                        <strong>
                          ${(selectedRoom.price * modalNights).toLocaleString()}
                        </strong>
                      </div>
                    </div>
                  )}

                  {bookingError && (
                    <p className="form-error" role="alert">
                      {bookingError}
                    </p>
                  )}

                  {currentUser ? (
                    <>
                      <button
                        className="modal-submit"
                        type="submit"
                        disabled={bookingBusy}
                      >
                        {bookingBusy ? "Booking…" : "Confirm booking"}
                      </button>
                      <p className="modal-fineprint">
                        Demo mode — no payment will be charged.
                      </p>
                    </>
                  ) : (
                    <div className="auth-required-box">
                      <p>Sign in or create an account to book this room.</p>
                      <div className="auth-required-actions">
                        <a
                          className="modal-submit auth-cta-link"
                          href="/signin"
                        >
                          Sign in to book
                        </a>
                        <a className="auth-secondary-link" href="/signup">
                          Create account
                        </a>
                      </div>
                    </div>
                  )}
                </form>
              </div>
            </div>
          </section>
        </div>
      )}

      {booking && (
        <div className="modal-backdrop">
          <section
            className="booking-modal success-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="success-title"
          >
            <span className="success-icon">✓</span>
            <h2 id="success-title">Booking confirmed</h2>
            <p>
              Your stay at <strong>{booking.roomName}</strong> is booked from{" "}
              {formatDisplayDate(booking.checkIn)} to{" "}
              {formatDisplayDate(booking.checkOut)}.
            </p>
            <div className="folio-summary">
              <div>
                <span>Nights</span>
                <strong>{booking.nights}</strong>
              </div>
              <div>
                <span>Guests</span>
                <strong>{booking.guests}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>${booking.total.toLocaleString()}</strong>
              </div>
            </div>
            <div className="confirmation-ref">
              Reference: <strong>{booking.id.slice(-8).toUpperCase()}</strong>
            </div>
            <button
              className="modal-submit"
              type="button"
              onClick={() => {
                setBooking(null);
                searchRooms();
              }}
            >
              Done
            </button>
          </section>
        </div>
      )}

      {showSupport && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowSupport(false);
          }}
        >
          <section
            className="booking-modal support-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-title"
          >
            <button
              className="modal-close"
              onClick={() => setShowSupport(false)}
              aria-label="Close support info"
            >
              ×
            </button>
            <h2 id="support-title">Guest Support</h2>
            <p className="support-intro">
              Need help with a reservation, check-in timing, or room
              availability?
            </p>
            <div className="support-details">
              <div>
                <span>Standard check-in</span>
                <strong>3:00 PM</strong>
              </div>
              <div>
                <span>Standard check-out</span>
                <strong>11:00 AM</strong>
              </div>
              <div>
                <span>Cancellations</span>
                <strong>Manage anytime in My Profile</strong>
              </div>
              <div>
                <span>Email support</span>
                <a href="mailto:hello@staysomewhere.example">
                  hello@staysomewhere.example
                </a>
              </div>
            </div>
            <button
              type="button"
              className="modal-submit"
              onClick={() => setShowSupport(false)}
            >
              Close
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

function RoomCard({ room, isSaved, onToggleSave, onOpen }) {
  return (
    <article className="room-card">
      <div
        className="room-image-wrap"
        onClick={() => onOpen(room)}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen(room);
          }
        }}
        aria-label={`View ${room.name}`}
      >
        <img
          className="room-image"
          src={room.image}
          alt={room.name}
          loading="lazy"
        />
        <span className="room-type">{room.type}</span>
        <button
          className={`favorite-button ${isSaved ? "saved" : ""}`}
          aria-label={`${isSaved ? "Remove" : "Save"} ${room.name}`}
          aria-pressed={isSaved}
          onClick={(event) => {
            event.stopPropagation();
            onToggleSave(room.id);
          }}
          type="button"
        >
          {isSaved ? "♥" : "♡"}
        </button>
      </div>

      <div className="room-details">
        <div className="room-title-row">
          <div>
            <h3 onClick={() => onOpen(room)}>{room.name}</h3>
            <p>{room.location}</p>
          </div>
          {room.ratingCount > 0 && (
            <span className="rating">★ {room.rating.toFixed(1)}</span>
          )}
        </div>

        <p className="room-specs">
          Up to {room.capacity} {room.capacity === 1 ? "guest" : "guests"} ·{" "}
          {room.beds}
        </p>

        {Array.isArray(room.amenities) && room.amenities.length > 0 && (
          <div className="room-amenities">
            {room.amenities.slice(0, 3).map((amenity) => (
              <span className="amenity-chip" key={amenity}>
                {amenity}
              </span>
            ))}
          </div>
        )}

        <p className="room-description">{room.description}</p>

        <div className="room-foot">
          <div className="price-stack">
            <strong>${room.price}</strong>
            <span className="per-night">/ night</span>
          </div>
          <button
            className="book-button"
            type="button"
            onClick={() => onOpen(room)}
          >
            Book room
          </button>
        </div>
      </div>
    </article>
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
