export const modes = {
  easy: { name: 'Làm quen', goal: 5, pace: 1.45, patience: 1.5, count: 9 },
  normal: { name: 'Ca tối', goal: 10, pace: 1, patience: 1, count: 15 },
  rush: { name: 'Cao điểm', goal: 16, pace: 0.69, patience: 0.72, count: 22 },
}
export function plan(mode, seed) {
  let rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  const pool = Array.from(
    { length: 28 },
    (_, i) => 'T' + String(i + 1).padStart(2, '0'),
  ).filter((id) => id !== 'T02')
  const list = []
  for (let i = 0; i < modes[mode].count; i++) {
    const id = i ? pool.splice(Math.floor(rand() * pool.length), 1)[0] : 'T02'
    list.push({
      id,
      minute: i ? Math.round((i * 20 + rand() * 5) * modes[mode].pace) : 0,
      menu: Math.floor(rand() * 12),
      vip: i % 5 === 2,
    })
  }
  // Seat one group on the terrace just before the storm.
  const idx = list.findLastIndex((a) => a.minute < 75)
  const old = list.find((a) => a.id === 'T25')
  if (old) old.id = list[idx].id
  list[idx].id = 'T25'
  return list
}
export const incidents = [
  {
    at: 57,
    title: 'Đoàn khách đến sớm',
    text: 'Hai nhóm muốn vào ngay. Nhận cả hai để lấy 40 điểm hay mời khách chờ và tăng 5% hài lòng?',
    choices: ['Nhận hai nhóm', 'Mời khách chờ'],
  },
  {
    at: 136,
    title: 'Thiếu người giờ cao điểm',
    text: 'Bạn có thể điều người sang bếp để rút ngắn thời gian nấu hoặc hỗ trợ sảnh để khách chờ lâu hơn. Hiệu lực tới cuối ca.',
    choices: ['Tăng tốc bếp 35%', 'Thêm 25% thời gian chờ'],
  },
  {
    at: 220,
    title: 'Khách quen đặt tiệc',
    text: 'Chọn một phần thưởng cho phần còn lại của ca.',
    choices: ['Thêm 2 lượt hỗ trợ', 'Thêm 100 điểm'],
  },
]
export function decide(g, choice) {
  const s = g.s,
    i = s.incident
  if (!incidents[i] || g.time < incidents[i].at || ![0, 1].includes(choice))
    return
  if (i === 0) {
    if (choice === 0) {
      for (const item of s.plan.slice(s.arrivalIndex, s.arrivalIndex + 2))
        item.minute = g.time
      s.stats.score += 40
    } else s.stats.satisfaction = Math.min(100, s.stats.satisfaction + 5)
  }
  if (i === 1) {
    if (choice === 0) s.cook = 0.65
    else s.bonus = 0.25
  }
  if (i === 2) {
    if (choice === 0) s.help += 2
    else s.stats.score += 100
  }
  g.log(incidents[i].choices[choice])
  s.incident++
}
export function support(g, kind) {
  if (!g.s.help) return false
  let changed = false
  for (const t of g.s.tables) {
    if (
      kind === 'wait' &&
      ['waiting', 'ordered', 'bill'].includes(t.status) &&
      t.since < g.time
    ) {
      t.since = Math.min(g.time, t.since + 30)
      changed = true
    }
    if (kind === 'prep' && t.status === 'ordered') {
      for (const k of ['food', 'drink']) if (g.expedite(t.id, k)) changed = true
    }
  }
  if (changed) g.s.help--
  return changed
}
