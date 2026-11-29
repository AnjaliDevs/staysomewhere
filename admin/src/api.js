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

async function getCollection(path, label, options) {
  const items = await requestJson(path, options)
  if (!Array.isArray(items)) throw new Error(`The ${label} response was invalid.`)
  return items
}

export async function adminSignIn(credentials, options = {}) {
  const result = await requestJson('/api/admin/auth/signin', {
    ...options,
    method: 'POST',
    body: credentials,
  })
  return result.admin
}

export async function adminGetMe(options = {}) {
  const result = await requestJson('/api/admin/auth/me', options)
  return result.admin
}

export function adminSignOut(options = {}) {
  return requestJson('/api/admin/auth/signout', { ...options, method: 'POST' })
}

export function getAdminRooms(options = {}) {
  return getCollection('/api/admin/rooms', 'rooms', options)
}

export function getBookings(options = {}) {
  return getCollection('/api/bookings', 'bookings', options)
}

export function getAdminUsers(options = {}) {
  return getCollection('/api/admin/users', 'users', options)
}

export function createRoom(room, options = {}) {
  return requestJson('/api/rooms', { ...options, method: 'POST', body: room })
}

export function setRoomStatus(roomId, status, options = {}) {
  return requestJson(`/api/rooms/${encodeURIComponent(roomId)}`, {
    ...options,
    method: 'PATCH',
    body: { status },
  })
}

export function updateRoom(roomId, updates, options = {}) {
  return requestJson(`/api/rooms/${encodeURIComponent(roomId)}`, {
    ...options,
    method: 'PATCH',
    body: updates,
  })
}

export function deleteRoom(roomId, options = {}) {
  return requestJson(`/api/rooms/${encodeURIComponent(roomId)}`, {
    ...options,
    method: 'DELETE',
  })
}

export function updateAdminUser(userId, updates, options = {}) {
  return requestJson(`/api/admin/users/${encodeURIComponent(userId)}`, {
    ...options,
    method: 'PATCH',
    body: updates,
  })
}

export function deleteAdminUser(userId, options = {}) {
  return requestJson(`/api/admin/users/${encodeURIComponent(userId)}`, {
    ...options,
    method: 'DELETE',
  })
}
