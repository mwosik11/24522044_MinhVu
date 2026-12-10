const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
})

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

export const formatDateTime = (iso) => dateTimeFmt.format(new Date(iso))
export const formatDate = (isoDate) => dateFmt.format(new Date(`${isoDate}T00:00:00+07:00`))

export function formatSigned(value, unit = '') {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value}${unit}`
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}