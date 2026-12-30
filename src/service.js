import { MENU, STATION } from './layout.js'
import { ROSTER } from './roster.js'
export const GO = 'Mang về'
export function openCounter(g) {
  const s = g.s
  s.nextPickup ??= 19
  if (g.time < s.nextPickup || g.time >= 350 || s.counter?.party) return
  const seq = (s.walkIns = (s.walkIns || 0) + 1)
  s.nextPickup = g.time + 72
  const food = MENU.foods[[6, 2, 10, 8, 11][(seq - 1) % 5]]
  s.counter = {
    ...STATION.cashier,
    id: GO,
    name: GO,
    area: 'Thu ngân',
    takeout: true,
    short: 'THU NGÂN',
    status: 'waiting',
    entered: g.time,
    since: g.time,
    party: 1,
    patience: 100,
    request: {
      food: food.id,
      foodQty: 1,
      drink: MENU.drinks[seq % 7].id,
      drinkQty: 1,
    },
  }
  g.log('Khách mua mang về · ' + food.name + ' · Thu ngân', 'arrival')
}
export function handMenu(g, t, actor) {
  if (!t || t.status !== 'waiting' || t.menuGiven || actor > 15)
    return { ok: false, message: 'Không thể đưa menu lúc này' }
  t.menuGiven = true
  t.hand = { actor, start: g.time }
  return { ok: true, message: 'Đã đưa menu · Chạm nhận order để ghi món' }
}
export function stations(g) {
  return g.s.counter?.party ? [...g.s.tables, g.s.counter] : g.s.tables
}
export function nudge(g, actor, id, kind) {
  const s = g.s,
    target = ROSTER.find((n) => n.id === id)
  const active =
    target &&
    (![13, 14, 15].includes(id) ||
      s.biz.hires.includes(id) ||
      s.online?.includes(id))
  if (!active || id === actor || !['tap', 'push'].includes(kind))
    return { ok: false, message: 'Chọn đồng nghiệp đang làm ca' }
  const a = g.staffPosition(actor),
    b = g.staffPosition(id)
  if (Math.hypot(a.x - b.x, a.y - b.y) > 1.9)
    return { ok: false, message: 'Đến gần đồng nghiệp để hối việc' }
  s.nudges ??= {}
  if (
    Object.values(s.nudges).some(
      (e) => (e.actor === actor || e.id === id) && g.time - e.at < 8,
    )
  )
    return { ok: false, message: 'Chờ 8 giây giữa hai lần hối' }
  const task = s.assignments.find((x) => x.npc === id)
  if (task) {
    const cut = Math.min(3, (task.due - g.time) * 0.25)
    task.start += ((g.time - task.start) * cut) / (task.due - g.time)
    task.due -= cut
  }
  s.nudges[id] = { actor, id, kind, at: g.time }
  s.boost ??= {}
  s.boost[id] = g.time + 6
  const message =
    target.name +
    ' · ' +
    (kind === 'tap' ? 'Vỗ vai' : 'Thúc nhẹ') +
    ' · ' +
    (task ? 'Tăng tốc làm việc' : 'Tăng tốc di chuyển 6 giây')
  g.log(message)
  return { ok: true, message }
}
