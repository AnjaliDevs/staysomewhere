export function isValidStay(checkIn, checkOut) {
  const start = parseDate(checkIn)
  const end = parseDate(checkOut)
  const today = parseDate(new Date().toISOString().slice(0, 10))
  return start !== null && end !== null && start >= today && end > start
}

export function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const timestamp = Date.parse(`${value}T00:00:00.000Z`)
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value
    ? new Date(timestamp)
    : null
}

export function nightsBetween(checkIn, checkOut) {
  return (checkOut.getTime() - checkIn.getTime()) / 86_400_000
}
