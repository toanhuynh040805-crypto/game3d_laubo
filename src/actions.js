import { handMenu, nudge } from './service.js'
import { editTables, gesture, resolveCase, strikes } from './social.js'
import { answer, buy, conversation } from './business.js'
import { support, decide } from './challenge.js'
export const covers = (id, type, t, online = []) =>
  id === 7 ||
  (id <= 10
    ? ['order', 'bill'].includes(type)
    : id <= 15
      ? ['food', 'clean'].includes(type)
      : type === 'drink' &&
        (id === 16
          ? !t.order?.drink.packed
          : !online.includes(16) || t.order?.drink.packed))
export function operate(g, cmd, ...args) {
  const [id, k] = args,
    s = g.s,
    a = g.player.id,
    t = g.table(id)
  const fail = {
    ok: false,
    message: 'Việc đã thay đổi hoặc không thuộc vai của bạn',
  }
  const ok = (message) => ({ ok: true, message })
  if (cmd === 'nudge') return nudge(g, a, id, k)
  if (cmd === 'menu') return handMenu(g, t, a)
  if (cmd === 'order' && !t?.menuGiven)
    return { ok: false, message: 'Hãy đưa menu cho khách trước' }
  if (cmd === 'layout')
    return a === 7 && editTables(g, id)
      ? ok('Đã cập nhật sơ đồ')
      : {
          ok: false,
          message:
            'Tên cần chữ hoặc số, tối đa 24 ký tự, không trùng. Giữ một bàn trong sảnh.',
        }
  if (cmd === 'pose')
    return !strikes.includes(id) && typeof id === 'string'
      ? gesture(g, a, id)
      : fail
  if (cmd === 'case') return resolveCase(g, a, id, k)
  if (cmd === 'answer' && conversation(t) && typeof k === 'boolean') {
    answer(g, t, k)
    return ok(s.events[0].message)
  }
  if (cmd === 'buy')
    return ['food', 'drink', 'hire', 'train'].includes(id) &&
      (!['hire', 'train'].includes(id) ||
        (Number.isInteger(k) && k >= 7 && k <= 17)) &&
      buy(s, id, k)
      ? ok('Đã cập nhật quán')
      : fail
  if (cmd === 'support')
    return support(g, id) ? ok('Đã hỗ trợ toàn quán') : fail
  if (cmd === 'incident' && id === s.incident) {
    decide(g, k)
    return ok('Đã chọn')
  }
  if (!t) return fail
  if (cmd === 'assign') return g.assign(id, k)
  if (cmd === 'deliver') return g.deliver(id)
  const type = {
    order: 'order',
    requestPayment: 'bill',
    confirmPayment: 'bill',
    clean: 'clean',
    pickup: k,
    pack: 'drink',
  }[cmd]
  if (!covers(a, type, t, s.online) || g.locked(id, type)) return fail
  if (
    cmd === 'pack' &&
    a === 16 &&
    t.status === 'ordered' &&
    t.order.drink.status === 'ready'
  ) {
    if (t.request.drink !== k) {
      s.stats.satisfaction = Math.max(0, s.stats.satisfaction - 3)
      return { ok: false, message: 'Sai nước, thử lại' }
    }
    t.order.drink.packed = true
    s.stats.score += 8
    return ok('Đã soạn xong cho ' + id)
  }
  if (cmd === 'pickup' && (a === 16 || !['food', 'drink'].includes(k)))
    return fail
  if (
    ['order', 'requestPayment', 'confirmPayment', 'clean', 'pickup'].includes(
      cmd,
    )
  )
    return g[cmd](...args)
  return fail
}
