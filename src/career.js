import { profit } from './business.js'
export const bookKey = 'nhago-career-1'
export function freshBook() {
  return { day: 1, cash: 3000000, days: [], stock: null, levels: {}, total: 0 }
}
export function openDay(s, book) {
  s.day = book.day
  s.openCash = book.cash
  if (book.stock) Object.assign(s.biz, book.stock, { purchases: 0 })
  s.biz.levels = { ...book.levels }
}
export function settle(s, book) {
  if (!s.ended || s.day !== book.day) return book
  const net = profit(s),
    { food, drink, levels } = s.biz
  const row = {
    day: s.day,
    groups: s.stats.completed,
    sales: s.stats.revenue,
    net,
    score: s.stats.score,
  }
  return {
    day: book.day + 1,
    cash: book.cash + net,
    total: book.total + s.stats.completed,
    days: [row, ...book.days].slice(0, 30),
    stock: { food, drink },
    levels: { ...levels },
  }
}
export function readBook() {
  try {
    return JSON.parse(localStorage.getItem(bookKey)) || freshBook()
  } catch {
    return freshBook()
  }
}
