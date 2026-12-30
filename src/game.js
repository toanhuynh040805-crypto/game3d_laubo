import { GO, stations, openCounter, handMenu } from './service.js'
import { editTables, personality, updateMood } from './social.js'
import { business, consume, weather } from './business.js'
import { modes, plan } from './challenge.js'
import { TABLES, STATION, MENU, MENU_BY_ID, STATUS, clock } from './layout.js'
import { ROSTER } from './roster.js'
import { approach, findPath, pathLength, pointOnPath } from './navigation.js'

const VERSION = 1,
  END = 360,
  OVERTIME = 390
const initialTables = () =>
  TABLES.map((t) => ({
    ...t,
    status: 'empty',
    party: 0,
    request: null,
    order: null,
    since: 0,
    patience: 100,
    payment: null,
    arrival: null,
  }))
const copy = (o) => JSON.parse(JSON.stringify(o))
export const JOB_LABEL = {
  order: 'Nhận order',
  food: 'Bưng món',
  drink: 'Bưng nước',
  bill: 'Thanh toán',
  clean: 'Dọn bàn',
}
export const jobKey = (id, type) => id + ':' + type
const groupSchedule = [
  { minute: 0, id: 'T02' },
  { minute: 16, id: 'T03' },
  { minute: 38, id: 'T25' },
  { minute: 63, id: 'T10' },
  { minute: 85, id: 'T08' },
  { minute: 106, id: 'T26' },
  { minute: 128, id: 'T14' },
  { minute: 147, id: 'T19' },
  { minute: 168, id: 'T06' },
  { minute: 186, id: 'T27' },
  { minute: 210, id: 'T22' },
  { minute: 234, id: 'T12' },
  { minute: 252, id: 'T18' },
  { minute: 276, id: 'T28' },
  { minute: 298, id: 'T04' },
]
const priority = { bill: 0, food: 1, drink: 2, order: 3, clean: 4 }
export class Shift {
  constructor(saved = null) {
    this.s = saved ? { ...this.fresh(), ...copy(saved) } : this.fresh()
    this.notices = []
    if (saved && saved.version !== VERSION)
      throw Error('Phiên lưu không tương thích')
  }
  fresh(playerId = 8) {
    return {
      version: VERSION,
      biz: business(),
      mode: 'normal',
      plan: copy(groupSchedule),
      help: 3,
      incident: 0,
      cook: 1,
      bonus: 0,
      combo: 0,
      best: 0,
      tips: 0,
      vips: 0,
      playerId,
      minute: 0,
      arrivalIndex: 0,
      tables: initialTables(),
      carry: null,
      stats: {
        revenue: 0,
        completed: 0,
        served: 0,
        lost: 0,
        score: 0,
        satisfaction: 100,
      },
      assignments: [],
      staffHome: Object.fromEntries(ROSTER.map((n) => [n.id, n.home])),
      events: [],
      nextOrder: 1,
      ended: false,
    }
  }
  reset(playerId = 8, mode = null, seed = Date.now(), layout = null) {
    this.s = this.fresh(playerId)
    if (layout) editTables(this, layout)
    if (mode) {
      this.s.mode = mode
      this.s.plan = plan(mode, seed)
    }
    this.notices = []
    this.advance(0)
    this.log('Ca làm việc bắt đầu lúc 17:00.')
    return this.s
  }
  get time() {
    return this.s.minute
  }
  get player() {
    return ROSTER.find((n) => n.id === this.s.playerId) || ROSTER[1]
  }
  table(id) {
    if (id === GO) return this.s.counter
    return this.s.tables.find((t) => t.id === id)
  }
  log(message, kind = 'info') {
    const e = { minute: this.s.minute, message, kind }
    this.s.events.unshift(e)
    this.s.events = this.s.events.slice(0, 40)
    this.notices.push(e)
  }
  drain() {
    return this.notices.splice(0)
  }
  locked(id, type) {
    return this.s.assignments.some((a) => a.table === id && a.type === type)
  }
  spawn(id, a = {}) {
    let t = this.table(id)
    if (!t || t.off || t.status !== 'empty')
      t = this.s.tables.find(
        (x) => !x.off && x.status === 'empty' && x.area === 'Sảnh chính',
      )
    t ??= this.s.tables.find((x) => !x.off && x.status === 'empty')
    if (!t) {
      this.log('Không còn bàn trống.', 'warn')
      return
    }
    const i = a.menu ?? this.s.arrivalIndex,
      food = MENU.foods[(i === 4 || i === 5) && t.seats < 6 ? i - 2 : i % 12],
      drink = MENU.drinks[(i + 1) % MENU.drinks.length],
      party = Math.min(
        t.seats,
        food.style === 'pot' ? 2 + MENU.foods.indexOf(food) : 2 + (i % 3),
      )
    Object.assign(t, {
      status: 'arriving',
      spoken: false,
      menuGiven: false,
      hand: null,
      person: personality(),
      others: Array.from({ length: party - 1 }, () => personality()),
      vip: !!a.vip,
      entered: this.time,
      party,
      since: this.time,
      patience: 100,
      request: {
        food: food.id,
        extra:
          this.s.arrivalIndex % 2
            ? MENU.groups['Gọi thêm'][(this.s.arrivalIndex + i) % 13].id
            : null,
        foodQty: 1,
        drink: drink.id,
        drinkQty: party,
      },
      order: null,
      payment: null,
      arrival: {
        start: this.time,
        end: this.time + 4,
        path: findPath([0, -1.55], approach(t, [0, -1.55])),
      },
    })
    this.log(party + ' khách đến ' + t.id + '.', 'arrival')
  }
  advance(delta) {
    if (this.s.ended) return
    const old = this.time
    this.s.minute = Math.min(OVERTIME, this.time + Math.max(0, delta))
    while (
      this.s.arrivalIndex < this.s.plan.length &&
      this.s.plan[this.s.arrivalIndex].minute <= this.time
    ) {
      let a = this.s.plan[this.s.arrivalIndex++]
      this.spawn(a.id, a)
    }
    weather(this)
    openCounter(this)
    for (const t of stations(this)) {
      updateMood(t, this.time, (this.s.caseDeck ??= {}))
      if (t.status === 'arriving' && this.time >= t.arrival.end) {
        t.status = 'waiting'
        t.since = t.arrival.end
        this.log(t.id + ' sẵn sàng gọi món.')
      }
      if (t.status === 'ordered') {
        for (const k of ['food', 'drink']) {
          let p = t.order[k]
          if (p.status === 'preparing' && this.time >= p.readyAt) {
            p.status = 'ready'
            p.readyAt = this.time
            this.log(
              t.id + ' · ' + (k === 'food' ? 'món đã xong' : 'nước đã xong'),
              'ready',
            )
          }
        }
      }
      if (t.status === 'eating' && this.time >= t.since + 18) {
        t.status = 'bill'
        t.since = this.time
        this.log(t.id + ' yêu cầu thanh toán.', 'ready')
      }
      if (['waiting', 'ordered', 'bill', 'paying'].includes(t.status)) {
        let limit =
          t.status === 'waiting' ? 100 : t.status === 'ordered' ? 128 : 100
        t.patience = Math.max(
          0,
          100 -
            Math.floor(
              ((this.time - t.since) /
                (limit * (modes[this.s.mode].patience + this.s.bonus))) *
                100,
            ),
        )
      }
      if (['waiting', 'ordered'].includes(t.status) && t.patience <= 0) {
        if (this.s.carry?.table === t.id) this.s.carry = null
        this.s.stats.lost++
        this.s.combo = 0
        this.s.stats.satisfaction = Math.max(0, this.s.stats.satisfaction - 12)
        this.s.stats.score = Math.max(0, this.s.stats.score - 20)
        t.status = t.takeout ? 'empty' : 'dirty'
        t.order = null
        t.request = null
        t.party = 0
        t.since = this.time
        this.log(t.id + ' đã rời quán vì chờ quá lâu.', 'warn')
      }
    }
    for (const a of [...this.s.assignments]) {
      if (
        a.type === 'order' &&
        this.time >= a.due - 1.6 &&
        !this.table(a.table)?.menuGiven
      )
        handMenu(this, this.table(a.table), a.npc)
      if (this.time >= a.due) {
        this.s.assignments = this.s.assignments.filter((x) => x !== a)
        const end = a.path.at(-1)
        this.s.staffHome[a.npc] = end || this.s.staffHome[a.npc]
        this.finishAssignment(a)
      }
    }
    if (old < END && this.time >= END)
      this.log('23:00 · Hết giờ nhận khách. Hoàn tất các bàn còn lại.', 'ready')
    if (
      this.time >= OVERTIME ||
      (this.time >= END &&
        !this.s.counter?.party &&
        this.s.tables.every((t) => t.status === 'empty'))
    ) {
      this.s.ended = true
      this.log('Ca làm việc đã kết thúc.', 'ready')
    }
  }
  canOrder(id) {
    const t = this.table(id)
    return t?.status === 'waiting' && !this.locked(id, 'order')
  }
  order(id, food, foodQty, drink, drinkQty) {
    const t = this.table(id)
    if (!t?.menuGiven)
      return { ok: false, message: 'Hãy đưa menu cho khách trước' }
    if (!this.canOrder(id))
      return { ok: false, message: 'Bàn không ở trạng thái chờ order.' }
    if (
      !MENU.foods.some((x) => x.id === food) ||
      !MENU.drinks.some((x) => x.id === drink) ||
      !Number.isInteger(foodQty) ||
      !Number.isInteger(drinkQty) ||
      foodQty < 1 ||
      foodQty > 8 ||
      drinkQty < 1 ||
      drinkQty > 16
    )
      return {
        ok: false,
        message: 'Vui lòng chọn món, nước và số lượng hợp lệ.',
      }
    const r = t.request
    if (
      food !== r.food ||
      foodQty !== r.foodQty ||
      drink !== r.drink ||
      drinkQty !== r.drinkQty
    ) {
      this.s.stats.satisfaction = Math.max(0, this.s.stats.satisfaction - 3)
      if (t.person && !t.person.closed)
        t.person.issue = {
          valid: true,
          text: 'Bạn ghi sai món rồi!',
          proof: 'Phiếu order lệch yêu cầu ban đầu.',
        }
      this.log(id + ' · Order chưa đúng yêu cầu khách.', 'warn')
      return {
        ok: false,
        message: 'Khách yêu cầu đúng món, nước và số lượng. Hãy kiểm tra lại.',
      }
    }
    const f = MENU_BY_ID[food],
      d = MENU_BY_ID[drink]
    consume(this, foodQty, drinkQty)
    const orderId = 'HD' + String(this.s.nextOrder++).padStart(3, '0')
    const departure = Math.max(
      this.time + Math.max(0.5, f.prep * this.s.cook + foodQty - 4),
      this.s.chefFree || 0,
    )
    this.s.chefFree = departure + 6
    t.order = {
      id: orderId,
      total:
        f.price * foodQty +
        d.price * drinkQty +
        (MENU_BY_ID[r.extra]?.price || 0),
      food: {
        id: food,
        extra: r.extra,
        qty: foodQty,
        status: 'preparing',
        depart: departure,
        readyAt: departure + 4,
      },
      drink: {
        id: drink,
        qty: drinkQty,
        status: 'preparing',
        readyAt: this.time + d.prep + drinkQty * 0.5,
      },
      created: this.time,
    }
    t.hand = null
    t.status = 'ordered'
    t.since = this.time
    this.s.stats.score += 8
    this.log(id + ' · ' + orderId + ' đã gửi bếp và quầy nước.', 'success')
    return { ok: true, message: 'Đã gửi order.' }
  }
  expedite(id, kind) {
    const t = this.table(id),
      p = t?.order?.[kind]
    if (t?.status !== 'ordered' || !p || p.status !== 'preparing') return false
    if (kind === 'food') {
      if (this.time >= p.depart) return false
      const next = Math.max(
        this.time,
        ...stations(this)
          .map((x) => x.order?.food)
          .filter((f) => f && f.depart < p.depart)
          .map((f) => f.depart + 6),
      )
      p.depart = Math.min(next, p.depart)
      p.readyAt = p.depart + 4
    } else p.readyAt = Math.min(p.readyAt, this.time + 1)
    this.log(
      id + ' · Ưu tiên ' + (kind === 'food' ? 'bếp' : 'nước') + '.',
      'success',
    )
    return true
  }
  pickup(id, kind) {
    const t = this.table(id),
      p = t?.order?.[kind]
    if (this.s.carry) return { ok: false, message: 'Bạn đang cầm khay khác.' }
    if (
      t?.status !== 'ordered' ||
      p?.status !== 'ready' ||
      this.locked(id, kind)
    )
      return { ok: false, message: 'Món chưa sẵn sàng hoặc đã được phân công.' }
    this.s.carry = { table: id, kind, id: p.id, qty: p.qty, extra: p.extra }
    p.status = 'carried'
    this.log('Đã nhận ' + MENU_BY_ID[p.id].name + ' cho ' + id + '.', 'success')
    return { ok: true, message: 'Mang khay đến ' + id }
  }
  deliver(id) {
    const c = this.s.carry,
      t = this.table(id)
    if (!c) return { ok: false, message: 'Bạn chưa cầm khay.' }
    if (c.table !== id) {
      this.s.stats.satisfaction = Math.max(0, this.s.stats.satisfaction - 2)
      return { ok: false, message: 'Sai bàn! Khay này của ' + c.table + '.' }
    }
    if (t?.status !== 'ordered' || t.order[c.kind].status !== 'carried') {
      this.s.carry = null
      return { ok: false, message: 'Đơn này đã thay đổi.' }
    }
    this.s.carry = null
    return this.markDelivered(t, c.kind)
  }
  markDelivered(t, kind) {
    t.order[kind].status = 'delivered'
    this.s.stats.served++
    this.s.stats.score += 12
    this.log(
      t.id + ' · Đã phục vụ ' + (kind === 'food' ? 'món' : 'nước') + '.',
      'success',
    )
    if (
      t.order.food.status === 'delivered' &&
      t.order.drink.status === 'delivered'
    ) {
      t.status = t.takeout ? 'bill' : 'eating'
      t.since = this.time
      t.patience = 100
      this.log(
        t.takeout ? 'Đã đóng gói · Chờ thu tiền' : t.id + ' bắt đầu dùng món.',
      )
    }
    return { ok: true, message: 'Đã phục vụ ' + t.id }
  }
  requestPayment(id, method) {
    const t = this.table(id)
    if (
      t?.status !== 'bill' ||
      this.locked(id, 'bill') ||
      !['cash', 'transfer'].includes(method)
    )
      return { ok: false, message: 'Chưa thể thanh toán bàn này.' }
    t.payment = { method, requested: this.time }
    t.status = 'paying'
    t.since = this.time
    this.log(id + ' · Mang hóa đơn về thu ngân.', 'success')
    return { ok: true, message: 'Đến thu ngân xác nhận.' }
  }
  confirmPayment(id) {
    const t = this.table(id)
    if (t?.status !== 'paying' || !t.order || !t.payment)
      return { ok: false, message: 'Không có hóa đơn chờ xác nhận.' }
    this.s.stats.revenue += t.order.total
    if (t.takeout) {
      this.s.stats.toGo = (this.s.stats.toGo || 0) + 1
      this.s.stats.toGoSales = (this.s.stats.toGoSales || 0) + t.order.total
      this.s.stats.score += 35
      t.collected = this.time
      t.party = 0
      t.status = 'empty'
      this.log('Đã giao túi mang về ' + t.order.id, 'success')
      return { ok: true, message: 'Đã thu tiền và giao túi · +35 điểm' }
    }
    this.s.stats.completed++
    const quick = this.time - (t.entered ?? t.since) <= 78
    this.s.combo = quick ? this.s.combo + 1 : 0
    this.s.best = Math.max(this.s.best, this.s.combo)
    const tip = quick ? Math.min(5, this.s.combo) * 5000 : 0
    this.s.tips += tip
    if (t.vip && quick) this.s.vips++
    this.s.stats.score += tip / 1000 + (quick && t.vip ? 60 : 0)
    this.s.stats.score += 30
    this.s.stats.satisfaction = Math.min(100, this.s.stats.satisfaction + 2)
    t.status = t.takeout ? 'empty' : 'dirty'
    t.since = this.time
    t.party = 0
    this.log(id + ' · Hoàn tất ' + t.order.id + '.', 'success')
    return { ok: true, message: 'Đã thanh toán. Dọn bàn ' + id }
  }
  clean(id) {
    const t = this.table(id)
    if (t?.status !== 'dirty' || this.locked(id, 'clean'))
      return { ok: false, message: 'Bàn chưa cần dọn hoặc đang có người dọn.' }
    Object.assign(t, {
      status: 'empty',
      person: null,
      others: [],
      party: 0,
      request: null,
      order: null,
      payment: null,
      arrival: null,
      since: this.time,
      patience: 100,
    })
    this.s.stats.score += 10
    this.log(id + ' · Bàn đã sạch, sẵn sàng đón khách.', 'success')
    return { ok: true, message: 'Đã dọn ' + id }
  }
  jobs() {
    const q = []
    for (const t of stations(this)) {
      const add = (type, target = t, detail = '') =>
        q.push({
          key: jobKey(t.id, type),
          table: t.id,
          type,
          target,
          detail,
          locked: this.locked(t.id, type),
          patience: t.patience,
        })
      if (t.status === 'waiting') add('order', t, t.party + ' khách')
      if (t.status === 'ordered')
        for (const k of ['food', 'drink']) {
          const p = t.order[k]
          if (p.status === 'ready')
            add(
              k,
              STATION[k === 'food' ? 'kitchen' : 'drink'],
              MENU_BY_ID[p.id].name + ' ×' + p.qty,
            )
          else if (
            p.status === 'carried' &&
            this.s.carry?.table === t.id &&
            this.s.carry.kind === k
          )
            add(k, t, 'Đang cầm khay')
          else if (p.status === 'preparing')
            q.push({
              key: jobKey(t.id, k) + 'prep',
              table: t.id,
              type: k,
              target: STATION[k === 'food' ? 'kitchen' : 'drink'],
              preparing: true,
              detail:
                'Còn ' +
                Math.max(0, Math.ceil(p.readyAt - this.time)) +
                ' phút',
              locked: true,
              patience: t.patience,
            })
        }
      if (t.status === 'bill') add('bill', t, 'Khách gọi tính tiền')
      if (t.status === 'paying')
        add('bill', STATION.cashier, 'Xác nhận hóa đơn')
      if (t.status === 'dirty') add('clean', t)
    }
    return q.sort(
      (a, b) =>
        +a.locked - +b.locked ||
        priority[a.type] - priority[b.type] ||
        a.patience - b.patience,
    )
  }
  assign(id, type, auto = false, actor = null) {
    if (!auto && this.player.role !== 'manager')
      return { ok: false, message: 'Chỉ quản lý có thể phân công.' }
    const t = this.table(id)
    const j = this.jobs().find(
      (j) => j.table === id && j.type === type && !j.locked,
    )
    if (!j) return { ok: false, message: 'Nhiệm vụ chưa sẵn sàng.' }
    if (this.s.carry?.table === id && this.s.carry.kind === type)
      return { ok: false, message: 'Đang cầm khay' }
    const roles = {
      order: ['order'],
      food: ['service', 'runner'],
      drink: ['runner', 'service'],
      bill: ['order'],
      clean: ['service', 'runner'],
    }[type]
    const npc = ROSTER.filter(
      (n) =>
        (actor !== null
          ? n.id === actor
          : !this.s.online?.includes(n.id) &&
            n.id !== this.s.playerId &&
            roles.includes(n.role) &&
            (![13, 14, 15].includes(n.id) ||
              this.s.biz.hires.includes(n.id))) &&
        !this.s.assignments.some((a) => a.npc === n.id),
    ).sort(
      (a, b) =>
        roles.indexOf(a.role) - roles.indexOf(b.role) ||
        (a.zone === t.area ? -1 : 0) - (b.zone === t.area ? -1 : 0),
    )[0]
    if (!npc)
      return { ok: false, message: 'Hiện chưa có nhân viên rảnh phù hợp.' }
    let start = this.staffPosition(npc.id),
      dest = approach(t, [start.x, start.y])
    let way = [[start.x, start.y]]
    let legs =
      type === 'food'
        ? [STATION.kitchen, t]
        : type === 'drink'
          ? [STATION.drink, t]
          : type === 'bill' && t.status === 'bill'
            ? [t, STATION.cashier]
            : type === 'bill'
              ? [STATION.cashier]
              : [t]
    let firstLength
    for (const leg of legs) {
      let a = way.at(-1),
        b = approach(leg, a),
        p = findPath(a, b)
      if (!p.length)
        return { ok: false, message: 'Không tìm được tuyến cho nhân viên.' }
      way.push(...p.slice(1))
      firstLength ??= pathLength(way)
    }
    const duration = Math.max(
      4,
      pathLength(way) / (2.3 * (1 + 0.2 * (this.s.biz.levels[npc.id] || 0))) +
        2,
    )
    this.s.assignments.push({
      npc: npc.id,
      table: id,
      type,
      path: way,
      via: firstLength / Math.max(0.01, pathLength(way)),
      start: this.time,
      due: this.time + duration,
    })
    this.log(
      npc.name + ' đang ' + JOB_LABEL[type].toLowerCase() + ' ' + id + '.',
      'success',
    )
    return { ok: true, message: 'Đã phân công ' + npc.name }
  }
  finishAssignment(a) {
    const t = this.table(a.table)
    let r = { ok: false }
    if (!t) return
    if (a.type === 'order' && t.status === 'waiting') {
      let q = t.request
      r = this.order(t.id, q.food, q.foodQty, q.drink, q.drinkQty)
    }
    if (
      ['food', 'drink'].includes(a.type) &&
      t.status === 'ordered' &&
      t.order[a.type].status === 'ready'
    )
      r = this.markDelivered(t, a.type)
    if (a.type === 'bill') {
      if (t.status === 'bill') this.requestPayment(t.id, 'cash')
      if (t.status === 'paying') r = this.confirmPayment(t.id)
    }
    if (a.type === 'clean' && t.status === 'dirty') r = this.clean(t.id)
    const npc = ROSTER.find((n) => n.id === a.npc)
    this.log(
      npc.name +
        (r.ok ? ' đã hoàn thành ' : ' không còn cần làm ') +
        JOB_LABEL[a.type].toLowerCase() +
        ' ' +
        a.table +
        '.',
      r.ok ? 'success' : 'info',
    )
  }
  redirect(a, dest) {
    const p = this.staffPosition(a.npc),
      start = [p.x, p.y]
    const extra = findPath(start, approach(dest, start))
    if (extra.length) {
      a.path = extra
      a.start = this.time
      a.due = Math.max(a.due, this.time + pathLength(extra) / 2.3 + 1)
    }
  }
  staffPosition(id) {
    const a = this.s.assignments.find((a) => a.npc === id)
    if (a) return pointOnPath(a.path, (this.time - a.start) / (a.due - a.start))
    let p = this.s.staffHome[id] || [0, 0]
    return { x: p[0], y: p[1], yaw: this.s.motion?.[id]?.yaw ?? Math.PI }
  }
  finish() {
    if (this.time < END) return false
    this.s.ended = true
    return true
  }
  snapshot() {
    return copy(this.s)
  }
}
