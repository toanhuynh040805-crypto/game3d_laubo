import { scenario, counterFor } from './complaints.js'
export const moves = {
  jump: 'Nhảy',
  dance: 'Nhảy múa',
  wave: 'Vẫy tay',
  bow: 'Cúi chào',
  kneel: 'Quỳ lạy',
  taunt: 'Khiêu khích',
  laugh: 'Cười chê',
  spin: 'Xoay vòng',
  cheer: 'Ăn mừng',
  slap: 'Tát',
  punch: 'Đấm',
  kick: 'Đá',
  head: 'Cụng đầu',
}
export const strikes = ['slap', 'punch', 'kick', 'head']
const traits = [
  'Dễ tính',
  'Nóng tính',
  'Cầu toàn',
  'Hài hước',
  'Ít nói',
  'Hay nghi ngờ',
  'Rộng lượng',
  'Vội vã',
  'Nhạy cảm',
  'Kiên nhẫn',
  'Thẳng thắn',
  'Đãng trí',
]
const moods = [
  'Háo hức',
  'Bồn chồn',
  'Vui vẻ',
  'Đói bụng',
  'Lo lắng',
  'Mệt mỏi',
  'Bình thản',
  'Tò mò',
]
export function personality(rand = Math.random) {
  const i = Math.floor(rand() * traits.length)
  return {
    trait: traits[i],
    mood: moods[Math.floor(rand() * moods.length)],
    limit: [45, 14, 25, 35, 30, 19, 42, 12, 20, 53, 24, 28][i],
    mistaken:
      rand() <
      [0.1, 0.45, 0.2, 0.12, 0.08, 0.66, 0.08, 0.33, 0.28, 0.04, 0.14, 0.74][i],
    humble: rand() < 0.38,
    style:
      rand() < (i === 3 ? 0.88 : 0.52)
        ? rand() < (i === 3 ? 0.85 : 0.48)
          ? 'tease'
          : 'odd'
        : null,
  }
}
export function updateMood(t, now, deck) {
  if (t.party)
    for (const guest of t.others || []) {
      if (t.status === 'eating') guest.mood = 'Thích thú'
      else if (now - t.since >= guest.limit)
        guest.mood = t.patience < 40 ? 'Giận dữ' : 'Sốt ruột'
    }
  const p = t.person
  if (!p || !t.party || t.status === 'arriving' || p.closed) return
  if (!p.issue) p.issue = scenario(t, now, Math.random, deck)
  if (p.issue)
    p.mood =
      p.issue.kind === 'tease'
        ? 'Tinh nghịch'
        : p.issue.kind === 'odd'
          ? 'Tò mò'
          : t.patience < 40
            ? 'Giận dữ'
            : 'Bực mình'
  else if (t.status === 'eating') p.mood = 'Thích thú'
  else if (t.status === 'bill') p.mood = 'Sốt ruột'
}
export function gesture(g, actor, key, table) {
  const s = g.s,
    t = g.table(table)
  if (!Object.hasOwn(moves, key))
    return { ok: false, message: 'Hành động không hợp lệ' }
  if (strikes.includes(key) && (!t?.person?.issue || t.person.closed))
    return { ok: false, message: 'Chỉ dùng khi xử lý phản ánh' }
  s.poses ??= {}
  s.poses[actor] = { key, start: g.time, table }
  return { ok: true, message: moves[key] }
}
export function resolveCase(g, actor, id, key, rand = Math.random) {
  const t = g.table(id),
    p = t?.person,
    s = g.s
  if (!p?.issue || p.closed || !t.party)
    return { ok: false, message: 'Phản ánh đã đóng' }
  const rude = ['taunt', 'laugh', ...strikes].includes(key)
  const special = !!p.issue.reply
  if (
    !(special && key === 'respond') &&
    !rude &&
    !['check', 'sorry', 'bow', 'kneel'].includes(key)
  )
    return { ok: false, message: 'Hãy chọn cách phản hồi' }
  const valid = p.issue.valid
  const good =
    !rude &&
    (special ? key === 'respond' : valid ? key !== 'check' : key === 'check')
  const penalty = strikes.includes(key) ? 50 : rude ? 25 : good ? 0 : 10
  const delta = good ? 25 : -penalty
  s.personal ??= {}
  s.personal[actor] = (s.personal[actor] || 0) + delta
  s.stats.score = Math.max(0, s.stats.score + delta)
  s.stats.satisfaction = Math.min(
    100,
    Math.max(0, s.stats.satisfaction + (good ? 4 : -Math.ceil(penalty / 3))),
  )
  if (Object.hasOwn(moves, key)) gesture(g, actor, key, id)
  p.closed = true
  p.mood = good ? 'Hài lòng' : 'Thất vọng'
  p.reaction =
    good && !valid && !special
      ? p.humble
        ? 'kneel'
        : 'bow'
      : good
        ? 'cheer'
        : 'recoil'
  if (strikes.includes(key)) {
    p.strike = key
    p.counter = counterFor(p, rand)
    if (p.counter) {
      p.mood = 'Phẫn nộ'
      s.poses[actor].counter = p.counter
    }
    s.poses[actor].origin = [...s.staffHome[actor]]
  }
  p.at = g.time
  const text = p.counter
    ? p.counter === 'push'
      ? 'Khách đẩy nhân viên lùi lại và báo quản lý'
      : 'Khách gạt tay nhân viên và báo quản lý'
    : good && special
      ? '“' + p.issue.response + '”'
      : good
        ? valid
          ? 'Khách chấp nhận lời xin lỗi'
          : 'Khách nhận nhầm và ' +
            (p.humble ? 'quỳ xin lỗi' : 'cúi đầu xin lỗi')
        : 'Khách gửi đánh giá xấu về quán'
  const message =
    t.id + ' · ' + text + ' · ' + (delta > 0 ? '+' : '') + delta + ' điểm'
  g.log('NV' + actor + ' · ' + message, good ? 'success' : 'warn')
  return { ok: good, message }
}

export const cleanName = (value) =>
  typeof value === 'string'
    ? value.normalize('NFC').trim().replace(/\s+/gu, ' ')
    : ''
export const nameKey = (value) => cleanName(value).toLocaleLowerCase('vi')
export function tableName(t) {
  if (!t) return ''
  return cleanName(t.name) || String(t.number ?? Number(t.id.slice(1)))
}
export function editTables(g, edits) {
  if (!Array.isArray(edits) || edits.length !== g.s.tables.length) return false
  const names = new Set(),
    draft = []
  for (const [i, t] of g.s.tables.entries()) {
    const e = edits[i]
    if (!e || typeof e.off !== 'boolean' || (e.off && t.status !== 'empty'))
      return false
    const name =
      e.name === undefined &&
      Number.isInteger(e.number) &&
      e.number >= 1 &&
      e.number <= 999
        ? String(e.number)
        : cleanName(e.name)
    if (
      !name ||
      name.length > 24 ||
      !/[\p{L}\p{N}]/u.test(name) ||
      /[<>"&\p{Cc}\p{Cf}]/u.test(name) ||
      names.has(nameKey(name))
    )
      return false
    names.add(nameKey(name))
    draft.push({
      name,
      off: e.off,
      number: /^[1-9]\d{0,2}$/.test(name) ? Number(name) : i + 1,
    })
  }
  if (!draft.some((e, i) => !e.off && !g.s.tables[i].rot)) return false
  g.s.tables.forEach((t, i) => Object.assign(t, draft[i]))
  return true
}
export const layoutOf = (g) =>
  g.s.tables.map((t) => ({ name: tableName(t), off: !!t.off }))
