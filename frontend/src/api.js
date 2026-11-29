const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

async function requestJson(path, options = {}) {
  const { body, headers, ...requestOptions } = options
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...requestOptions,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

  const contentType = response.headers.get('content-type') || ''
  let data = null
  if (contentType.includes('json')) {
    try {
      data = await response.json()
    } catch {
      throw new Error('The server returned invalid JSON.')
    }
  }

  if (!response.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : typeof data?.error?.message === 'string'
          ? data.error.message
          : typeof data?.message === 'string'
            ? data.message
            : `Request failed with status ${response.status}.`
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  if (data === null) {
    throw new Error('The server returned an unexpected response.')
  }
  return data
}

export async function getRooms(filters = {}, options = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value))
    }
  }
  const search = params.toString()
  const query = search ? `?${search}` : ''
  const rooms = await requestJson(`/api/rooms${query}`, options)
  if (!Array.isArray(rooms)) throw new Error('The rooms response was invalid.')
  return rooms
}

export function createBooking(booking, options = {}) {
  return requestJson('/api/bookings', { ...options, method: 'POST', body: booking })
}

export async function getMyBookings(options = {}) {
  const bookings = await requestJson('/api/bookings/mine', options)
  if (!Array.isArray(bookings)) throw new Error('The bookings response was invalid.')
  return bookings
}

export function cancelMyBooking(bookingId, options = {}) {
  return requestJson(`/api/bookings/mine/${encodeURIComponent(bookingId)}/cancel`, {
    ...options,
    method: 'PATCH',
  })
}

export async function signUp(credentials, options = {}) {
  const result = await requestJson('/api/auth/signup', { ...options, method: 'POST', body: credentials })
  return result.user
}

export async function signIn(credentials, options = {}) {
  const result = await requestJson('/api/auth/signin', { ...options, method: 'POST', body: credentials })
  return result.user
}

export async function getCurrentUser(options = {}) {
  const result = await requestJson('/api/auth/me', options)
  return result.user
}

export async function updateProfile(profile, options = {}) {
  const result = await requestJson('/api/auth/me', {
    ...options,
    method: 'PATCH',
    body: profile,
  })
  return result.user
}

export function signOut(options = {}) {
  return requestJson('/api/auth/signout', { ...options, method: 'POST' })
}
