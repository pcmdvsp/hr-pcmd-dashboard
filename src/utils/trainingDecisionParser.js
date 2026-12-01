/**
 * Parses OCR/text content from a Vietnamese training decision into the
 * business-trip information required by the status dashboard.
 */
const normalize = (text = '') => text
  .replace(/\u00a0/g, ' ')
  .replace(/[–—]/g, '-')
  .replace(/\r/g, '')
  .replace(/[ \t]+/g, ' ')
  .replace(/\n{3,}/g, '\n\n')
  .trim()

const toIsoDate = (day, month, year) => `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`

export function parseVietnameseDate(value) {
  const match = normalize(value).match(/ngày\s*(\d{1,2})\s*(?:tháng|\/)\s*(\d{1,2})\s*(?:năm|\/)\s*(\d{4})/i)
  return match ? toIsoDate(match[1], match[2], match[3]) : null
}

function parseDateRange(text) {
  const patterns = [
    /từ\s+ngày\s*(\d{1,2})\s*(?:tháng|\/)\s*(\d{1,2})\s*(?:năm|\/)\s*(\d{4})\s*(?:đến|[-–])\s*(?:ngày\s*)?(\d{1,2})\s*(?:tháng|\/)\s*(\d{1,2})\s*(?:năm|\/)\s*(\d{4})/i,
    /từ\s+(\d{1,2})[/.](\d{1,2})[/.](\d{4})\s*(?:đến|[-–])\s*(\d{1,2})[/.](\d{1,2})[/.](\d{4})/i,
  ]
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) return { departureDate: toIsoDate(match[1], match[2], match[3]), returnDate: toIsoDate(match[4], match[5], match[6]) }
  }
  return { departureDate: null, returnDate: null }
}

function parseLocation(text) {
  const match = text.match(/(?:địa điểm|tại)\s*[:\-]?\s*([^\n.]+(?:\n[^\n.]+){0,2})/i)
  return match ? match[1].replace(/\s*\n\s*/g, ' ').trim() : null
}

function parseParticipants(text) {
  const pageThree = text.split(/\f|\btrang\s*3\b/i).at(-1)
  const table = pageThree.match(/(?:danh sách|họ và tên)[\s\S]{0,6000}/i)?.[0] || pageThree
  const rows = [...table.matchAll(/(?:^|\n)\s*(\d{1,3})\s*[.)]?\s+([A-ZÀ-Ỹ][A-Za-zÀ-ỹ'\- ]{2,}?)(?=\s{2,}|\n|$)/gm)]
  return rows.map(([, order, fullName]) => ({ order: Number(order), fullName: fullName.replace(/\s+/g, ' ').trim() }))
}

export function parseTrainingDecisionText(rawText) {
  const text = normalize(rawText)
  const { departureDate, returnDate } = parseDateRange(text)
  return {
    status: 'business_trip',
    departureDate,
    returnDate,
    location: parseLocation(text),
    participants: parseParticipants(text),
    warnings: [
      !departureDate && 'Không tìm thấy ngày đi.',
      !returnDate && 'Không tìm thấy ngày về.',
      !parseLocation(text) && 'Không tìm thấy địa điểm.',
      !parseParticipants(text).length && 'Không tìm thấy danh sách học viên ở trang 3.',
    ].filter(Boolean),
  }
}
