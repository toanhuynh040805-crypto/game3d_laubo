export function business() {
  return {
    food: 10,
    drink: 32,
    purchases: 570000,
    wages: 360000,
    training: 0,
    hires: [],
    levels: {},
    relocated: [],
    rain: false,
  }
}
export function profit(s) {
  const b = s.biz
  return s.stats.revenue + s.tips - b.purchases - b.wages - b.training
}
export function buy(s, item, id) {
  const b = s.biz
  if (item === 'food' || item === 'drink') {
    b[item] += item === 'food' ? 5 : 16
    b.purchases += item === 'food' ? 225000 : 60000
  } else if (
    item === 'hire' &&
    [13, 14, 15].includes(id) &&
    !b.hires.includes(id) &&
    id !== s.playerId
  ) {
    b.hires.push(id)
    b.wages += 65000
  } else if (
    item === 'train' &&
    Number.isInteger(id) &&
    id >= 7 &&
    id <= 17 &&
    (![13, 14, 15].includes(id) || id === s.playerId || b.hires.includes(id)) &&
    (b.levels[id] || 0) < 3
  ) {
    b.levels[id] = (b.levels[id] || 0) + 1
    b.training += 40000
  } else return false
  return true
}
export function consume(g, food, drink) {
  const b = g.s.biz
  for (const [k, n] of [
    ['food', food],
    ['drink', drink],
  ]) {
    if (b[k] < n) {
      buy(g.s, k)
      b.purchases += 40000
      g.log(
        'Nhập gấp ' + (k === 'food' ? 'món' : 'nước') + ' · phụ phí 40.000 đ',
        'warn',
      )
    }
    b[k] -= n
  }
}
export function weather(g) {
  const s = g.s,
    b = s.biz
  b.rain = g.time >= 75 && g.time < 165
  if (!b.rain) return
  for (const t of s.tables.filter((t) => t.rot && t.party)) {
    const dest = s.tables.find(
      (x) =>
        !x.rot &&
        !x.off &&
        x.status === 'empty' &&
        x.seats >= t.party &&
        !s.plan.slice(s.arrivalIndex).some((a) => a.id === x.id),
    )
    if (!dest) continue
    const from = t.id,
      to = dest.id
    for (const key of [
      'status',
      'party',
      'request',
      'order',
      'payment',
      'arrival',
      'entered',
      'since',
      'patience',
      'vip',
      'spoken',
      'menuGiven',
      'hand',
      'person',
      'others',
    ]) {
      const val = t[key]
      t[key] = dest[key]
      dest[key] = val
    }
    for (const tray of Object.values(s.trays || {}))
      if (tray?.table === from) tray.table = to
    if (s.carry?.table === from) s.carry.table = to
    for (const a of s.assignments)
      if (a.table === from) {
        a.table = to
        if (a.type !== 'bill') g.redirect(a, dest)
      }
    b.relocated.push([from, to])
    g.log('Mưa · chuyển ' + from + ' → ' + to, 'ready')
  }
}

export function conversation(t) {
  if (!t || t.spoken || !t.party || t.status === 'arriving') return null
  if (t.status === 'bill' || t.status === 'paying')
    return [
      'Bàn mình muốn kiểm tra tiền trước khi trả.',
      'Đọc lại từng món và tổng tiền',
      'Mời khách gọi thêm món',
    ]
  if (t.status === 'ordered')
    return [
      'Nồi lẩu của mình tới đâu rồi em?',
      'Kiểm tra phiếu và báo tiến độ',
      'Hứa món ra ngay dù chưa kiểm tra',
    ]
  if (t.status === 'eating')
    return ['Nước lẩu hơi cạn rồi em ơi!', 'Châm thêm nước dùng', 'Đưa hóa đơn']
  return t.vip
    ? [
        'Mình cần ăn nhanh để kịp giờ.',
        'Gợi ý món làm nhanh',
        'Để khách chờ thêm',
      ]
    : [
        'Quán có món gì đặc trưng vậy em?',
        'Giới thiệu lẩu bò Nhà Gỗ',
        'Mời khách chờ tính tiền',
      ]
}
export function answer(g, t, correct) {
  if (!conversation(t)) return
  t.spoken = true
  const stats = g.s.stats
  stats.satisfaction = Math.min(
    100,
    Math.max(0, stats.satisfaction + (correct ? 3 : -4)),
  )
  if (correct) {
    stats.score += 15
    if (['waiting', 'ordered'].includes(t.status))
      t.since = Math.min(g.time, t.since + 10)
  }
  g.log(
    t.id + (correct ? ' · Khách hài lòng, +15 điểm' : ' · Khách chưa hài lòng'),
  )
}
