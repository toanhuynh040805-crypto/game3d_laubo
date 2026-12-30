import { menuView } from './menu.js'
import { operate, covers } from './actions.js'
import {
  layoutOf,
  tableName,
  cleanName,
  nameKey,
  moves,
  strikes,
} from './social.js'
let online = false
import { openDay, readBook, settle, bookKey } from './career.js'
import { setupRoom } from './coop.js'
import { buy, profit, conversation, answer } from './business.js'
import { ROSTER as staff } from './roster.js'
import { audioStart, toggle, ambience, cue } from './ambience.js'
import { modes, incidents, decide, support } from './challenge.js'
import { load } from './view.js'
import { ROSTER, ROLE_LABEL } from './roster.js'
import { Shift, JOB_LABEL } from './game.js'
import { MENU, MENU_BY_ID, clock, money } from './layout.js'
import { tryMove, approach, findPath } from './navigation.js'
const $ = (id) => document.getElementById(id),
  panel = $('panel'),
  g = new Shift()
let mode = 'normal',
  book = readBook(),
  persisted = true
const view = await load($('world')).catch((e) => {
  $('loading').textContent =
    'Không mở được cảnh 3D. Kiểm tra kết nối và WebGL 2 rồi tải lại. ' +
    e.message
  throw e
})
let index = 0,
  angle = 0,
  close = false,
  playing = false,
  pos = [0, 0],
  yaw = 0,
  heading = 0,
  pitch = 0,
  speed = 1
let route = [],
  selected = '',
  joy = [0, 0],
  keys = {},
  last = 0,
  notice = '',
  until = 0,
  saveTime = 0,
  aiTime = 0
const storage = 'nhago-shift-1'
function read() {
  try {
    return JSON.parse(localStorage.getItem(storage))
  } catch {
    return null
  }
}
function save() {
  if (online) return
  try {
    if (g.s.ended) localStorage.removeItem(storage)
    else if (playing)
      localStorage.setItem(storage, JSON.stringify({ state: g.s, pos, yaw }))
  } catch {}
}
function menu() {
  playing = false
  panel.close()
  $('menu').hidden = false
  $('hud').hidden = true
  const m = ROSTER[index]
  $('role').textContent =
    String(index + 1).padStart(2, '0') +
    ' / 11   ·   ' +
    ROLE_LABEL[m.role].toUpperCase()
  $('name').textContent = m.name
  $('detail').textContent =
    m.zone + '  ·  ' + m.height.toFixed(2).replace('.', ',') + ' m'
  $('resume').hidden = !read()
  $('career').textContent =
    'Ngày ' + book.day + ' · ' + money(book.cash) + '  ›'
}
$('prev').onclick = () => {
  index = (index + 10) % 11
  angle = 0
  menu()
}
$('next').onclick = () => {
  index = (index + 1) % 11
  angle = 0
  menu()
}
$('zoom').onclick = () => {
  close = !close
  $('zoom').textContent = close ? 'Toàn thân' : 'Cận mặt'
}
function popup(title, body, buttons) {
  panel.innerHTML =
    '<small>NHÀ GỖ　/　CA TỐI</small><h2>' + title + '</h2>' + body
  for (const [label, fn, primary] of buttons) {
    let b = document.createElement('button')
    b.textContent = label
    b.className = primary ? 'gold' : ''
    b.onclick = () => {
      panel.close()
      fn?.()
    }
    panel.append(b)
  }
  if (!panel.open) panel.showModal()
  resetControls()
}
panel.oncancel = (e) => {
  if (
    playing &&
    (g.s.ended ||
      ((!online || net.host) && g.time >= incidents[g.s.incident]?.at))
  )
    e.preventDefault()
}
const tasks = {
  manager: 'Chọn việc để tự làm hoặc phân công cho nhân viên.',
  order: 'Nhận đơn và thu tiền. Đồng đội sẽ phụ bưng món, nước và dọn bàn.',
  service: 'Đến bếp lấy món, giao tại bàn và dọn bàn sau bữa ăn.',
  drink: 'Soạn đúng loại nước ở quầy. NV17 sẽ mang ra bàn.',
  runner: 'Lấy nước từ quầy rồi mang đến đúng bàn.',
}
function start(saved) {
  audioStart()
  if (saved) {
    g.s = new Shift(saved.state).s
    g.s.day ??= book.day
    mode = g.s.mode
    updateMode()
    pos = saved.pos
    yaw = saved.yaw
    index = ROSTER.findIndex((n) => n.id === g.player.id)
  } else {
    let layout
    try {
      layout = JSON.parse(localStorage.getItem('nhago-floor'))
    } catch {}
    g.reset(ROSTER[index].id, mode, Date.now(), layout)
    openDay(g.s, book)
    pos = [...g.player.home]
    yaw = g.player.id === 7 ? Math.PI : 0
    g.advance(4)
  }
  heading = yaw
  pitch = 0
  selected = ''
  route = []
  playing = true
  speed = 1
  aiTime = 0
  until = 0
  $('speed').textContent = '×1'
  $('menu').hidden = true
  $('hud').hidden = false
  save()
  if (!saved)
    popup(
      'Phục vụ ' + modes[mode].goal + ' nhóm khách',
      '<p>' +
        tasks[g.player.role] +
        '</p><p>Chạm nút vàng để tự đi đến nơi, chạm lần nữa để làm việc. Kéo bên trái để đi, vuốt trên cảnh để nhìn quanh.</p><p>Ca kết thúc muộn nhất lúc 23:30.</p>',
      [['Bắt đầu', null, true]],
    )
}
$('play').onclick = () =>
  read()
    ? popup('Bắt đầu ca mới?', '<p>Ca đang lưu sẽ được thay thế.</p>', [
        ['Vào ca mới', () => start(), true],
        ['Quay lại'],
      ])
    : start()
$('resume').onclick = () => start(read())
$('speed').onclick = () => {
  if (online) return net.share()
  speed = speed === 1 ? 2 : speed === 2 ? 4 : 1
  $('speed').textContent = '×' + speed
}
function report() {
  const s = g.s.stats
  return (
    '<p>Điểm ứng xử · ' +
    (g.s.personal?.[g.player.id] || 0) +
    '</p>' +
    '<p>' +
    s.completed +
    ' / ' +
    modes[mode].goal +
    ' nhóm tại bàn · ' +
    (g.s.stats.toGo || 0) +
    ' đơn mang về (' +
    money(g.s.stats.toGoSales || 0) +
    ') · ' +
    s.lost +
    ' nhóm bỏ về</p><p>Doanh thu ' +
    money(s.revenue) +
    '<br>Hài lòng ' +
    s.satisfaction +
    '% · ' +
    s.score +
    ' điểm</p><p>Chuỗi tốt nhất ×' +
    g.s.best +
    ' · VIP nhanh ' +
    g.s.vips +
    '<br>Tiền boa ' +
    money(g.s.tips) +
    ' · Kỷ lục ' +
    record() +
    ' điểm</p>' +
    ledger()
  )
}
function pause() {
  if (!playing || panel.open) return
  save()
  popup(
    online ? 'Ca chung vẫn chạy' : 'Tạm dừng',
    report() + '<p>' + tasks[g.player.role] + '</p>',
    [
      ['Tiếp tục', null, true],
      [
        'Đồ họa · ' + (low ? 'Tiết kiệm' : 'Chi tiết'),
        () => {
          low = view.quality()
          pause()
        },
      ],
      ['Nhật ký ca', journal],
      [
        'Âm thanh · ' + (sound ? 'Bật' : 'Tắt'),
        () => {
          sound = toggle()
          pause()
        },
      ],
      online ? ['Rời phòng', net.leave] : ['Lưu và về menu', menu],
    ],
  )
}
$('pause').onclick = pause
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save()
    pause()
  }
})
addEventListener('pagehide', save)
function resetControls() {
  keys = {}
  joy = [0, 0]
  $('stick').firstChild.style.transform = 'none'
}
addEventListener('blur', resetControls)
function drag(el, move, stop) {
  let pointer = null,
    x,
    y
  el.onpointerdown = (e) => {
    if (pointer !== null) return
    pointer = e.pointerId
    el.setPointerCapture(pointer)
    x = e.clientX
    y = e.clientY
    move(0, 0, e)
  }
  el.onpointermove = (e) => {
    if (pointer !== e.pointerId) return
    move(e.clientX - x, e.clientY - y, e)
    x = e.clientX
    y = e.clientY
  }
  el.onlostpointercapture = () => {
    pointer = null
    stop?.()
  }
}
drag($('world'), (dx, dy) => {
  if (playing || !$('team').hidden) {
    yaw += dx * 0.008
    pitch = Math.max(-1, Math.min(1.4, pitch + dy * 0.008))
  } else angle += dx * 0.012
})
drag(
  $('stick'),
  (dx, dy, e) => {
    let b = $('stick').getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2,
      k = Math.max(40, Math.hypot(x, y))
    joy = [x / k, -y / k]
    $('stick').firstChild.style.transform =
      'translate(' + joy[0] * 35 + 'px,' + -joy[1] * 35 + 'px)'
  },
  resetControls,
)
addEventListener('keydown', (e) => {
  if (!panel.open && (playing || !$('team').hidden)) {
    keys[e.code] = 1
    if (playing && !e.repeat && e.code === 'KeyE') act()
    if (e.code === 'Escape') pause()
  }
})
addEventListener('keyup', (e) => (keys[e.code] = 0))
const owned = {
  order: ['order', 'bill'],
  service: ['food', 'clean'],
  drink: ['drink'],
  runner: ['drink'],
}
function jobs() {
  const a = g.jobs().filter((j) => !j.locked)
  if (g.s.carry)
    return a.filter(
      (j) => j.table === g.s.carry.table && j.type === g.s.carry.kind,
    )
  return a.filter((j) =>
    covers(g.player.id, j.type, g.table(j.table), g.s.online),
  )
}
function jTaken(j) {
  return g.player.id === 16 && g.table(j.table).order?.drink.packed
}
function assist() {
  if (g.player.id === 7) return
  for (const j of g.jobs())
    if (!j.locked && (!owned[g.player.role].includes(j.type) || jTaken(j)))
      g.assign(j.table, j.type, true)
}
const current = () => {
  let q = jobs()
  return q.find((j) => j.key === selected) || q[0]
}
const label = (j) =>
  g.s.carry
    ? 'Giao khay'
    : j.type === 'order' && !g.table(j.table).menuGiven
      ? 'Đưa menu'
      : g.player.id === 16
        ? 'Soạn nước'
        : j.target.id === 'cashier'
          ? 'Xác nhận thu'
          : JOB_LABEL[j.type]
function perform(cmd, ...args) {
  if (online) return net.play(cmd, args)
  if (cmd === 'case' || cmd === 'nudge') g.s.staffHome[g.player.id] = [...pos]
  const result = operate(g, cmd, ...args)
  if (cmd === 'layout' && result.ok)
    try {
      localStorage.setItem('nhago-floor', JSON.stringify(layoutOf(g)))
    } catch {}
  feedback(result)
}
function display(text) {
  return text.replace(/\bT\d{2}\b/g, (id) => tableName(g.table(id)) || id)
}
function feedback(r) {
  cue(r.ok)
  notice = display(r.message)
  until = performance.now() + 1900
  route = []
  selected = ''
  save()
  if (r.ok && r.message.startsWith('Đã đưa menu')) {
    const hand = g
      .jobs()
      .find(
        (j) =>
          j.type === 'order' &&
          g.table(j.table)?.hand?.actor === g.player.id &&
          g.time - g.table(j.table).hand.start < 2,
      )
    if (hand) selected = hand.key
  }
  if (r.ok) navigator.vibrate?.(30)
}
function near(j) {
  return (
    Math.hypot(pos[0] - j.target.x, pos[1] - j.target.y) <
    (j.target.kind ? 1.15 : 1.7)
  )
}
function go(j) {
  selected = j.key
  route = findPath(pos, approach(j.target, pos)).slice(1)
  if (!route.length && !near(j))
    feedback({ message: 'Hãy di chuyển ra lối đi.' })
}
$('list').onclick = () => {
  let q = jobs()
  let rows = q.map((j) => [
    (g.table(j.table).vip ? 'VIP ' : '') +
      tableName(g.table(j.table)) +
      ' · ' +
      label(j) +
      ' · ' +
      j.patience +
      '%',
    () => {
      if (near(j)) {
        selected = j.key
        route = []
        act()
      } else go(j)
    },
  ])
  popup(
    'Việc của ' + g.player.name,
    '<p>' +
      tasks[g.player.role] +
      '</p>' +
      (g.s.counter?.party
        ? '<p>Thu ngân · Mang về · ' +
          MENU_BY_ID[g.s.counter.request.food].name +
          '</p>'
        : '') +
      (!q.length ? '<p>Đang chờ đồng đội hoặc khách.</p>' : ''),
    [...rows, ['Đóng']],
  )
}
function act() {
  const j = current()
  if (!j && !route.length) return
  if (route.length) {
    route = []
    return
  }
  const id = j.table,
    t = g.table(id),
    r = t.request,
    k = j.type
  if (g.player.id === 7 && !g.s.carry && !near(j)) {
    popup(label(j) + ' · ' + tableName(t), '<p>' + j.detail + '</p>', [
      ['Tự đi tới', () => go(j), true],
      ['Phân công', () => perform('assign', id, k)],
      ['Đóng'],
    ])
    return
  }
  if (!near(j)) {
    go(j)
    return
  }
  if (g.s.carry) return perform('deliver', id)
  const options = (items) =>
    items
      .map(
        (m) =>
          '<option value="' +
          m.id +
          '">' +
          m.name +
          ' · ' +
          money(m.price) +
          '</option>',
      )
      .join('')
  if (k === 'order') {
    if (!t.menuGiven) return perform('menu', id)
    if (t.hand && g.time - t.hand.start < 1)
      return feedback({ ok: false, message: 'Khách đang xem menu…' })
    popup(
      'Order · ' + tableName(t),
      '<p>' +
        (t.patience < 50
          ? '“Mình chờ lâu rồi, cho mình xin'
          : '“Cho bàn mình') +
        ' ' +
        r.foodQty +
        ' × ' +
        MENU_BY_ID[r.food].name +
        (r.extra ? '<br>+ ' + MENU_BY_ID[r.extra].name + ' (tự kèm)' : '') +
        '<br>' +
        r.drinkQty +
        ' × ' +
        MENU_BY_ID[r.drink].name +
        ' nhé!”</p><select id="food">' +
        options(MENU.foods) +
        '</select><select id="drink">' +
        options(MENU.drinks) +
        '</select><details><summary>Xem menu và giá</summary>' +
        menuView() +
        '</details>',
      [
        [
          'Gửi đơn',
          () =>
            perform(
              'order',
              id,
              $('food').value,
              r.foodQty,
              $('drink').value,
              r.drinkQty,
            ),
          true,
        ],
        ['Đóng'],
      ],
    )
  } else if (k === 'bill') {
    let pay = (m) => perform('requestPayment', id, m)
    popup(
      t.order.id + ' · ' + tableName(t),
      '<p>' +
        MENU_BY_ID[t.order.food.id].name +
        ' × ' +
        t.order.food.qty +
        (t.order.food.extra
          ? '<br>' + MENU_BY_ID[t.order.food.extra].name
          : '') +
        '<br>' +
        MENU_BY_ID[t.order.drink.id].name +
        ' × ' +
        t.order.drink.qty +
        '<br><b>' +
        money(t.order.total) +
        '</b></p>',
      [
        ...(t.payment
          ? [
              [
                t.payment.method === 'cash'
                  ? 'Đã nhận tiền mặt'
                  : 'Đã nhận chuyển khoản',
                () => perform('confirmPayment', id),
                true,
              ],
            ]
          : [
              ['Tiền mặt', () => pay('cash'), true],
              ['Chuyển khoản', () => pay('transfer')],
            ]),
        ['Đóng'],
      ],
    )
  } else if (k === 'clean') perform('clean', id)
  else if (g.player.id === 16) {
    popup(
      'Soạn nước · ' + tableName(t),
      '<p>' + j.detail + '</p>',
      MENU.drinks.map((d) => [d.name, () => perform('pack', id, d.id)]),
    )
  } else perform('pickup', id, k)
}
$('action').onclick = act
function tick(dt, now) {
  const rain = g.s.biz.rain,
    moved = g.s.biz.relocated.length
  const closeup = $('hud').classList.contains('closeup')
  if (!online) g.advance(dt * (closeup ? 1 : speed))
  if (rain !== g.s.biz.rain || moved !== g.s.biz.relocated.length) {
    route = []
    selected = ''
    notice = g.s.biz.rain
      ? 'Mưa · ' +
        (g.s.biz.relocated
          .slice(moved)
          .map((pair) => display(pair.join(' → ')))
          .join(', ') || 'Khách vào sảnh')
      : 'Mưa đã tạnh'
    until = now + 3200
  }
  $('biz').textContent =
    'Quán' + (g.s.biz.food < 3 || g.s.biz.drink < 8 ? ' !' : '')

  g.drain()
  if (!online && g.time >= aiTime) {
    assist()
    aiTime = g.time + 1
  }
  if (now > saveTime) {
    save()
    saveTime = now + 3000
  }
  if (g.s.ended) {
    if (online)
      return popup('Kết ca chung', report(), [['Rời phòng', net.leave, true]])
    book = settle(g.s, book)
    try {
      localStorage.setItem(bookKey, JSON.stringify(book))
      persisted = true
    } catch {
      persisted = false
    }
    save()
    record(true)
    popup(
      g.s.stats.completed >= modes[mode].goal ? 'Hoàn thành ca!' : 'Đã hết ca',
      report() +
        '<p>Quỹ sang ngày ' +
        book.day +
        ' · ' +
        money(book.cash) +
        (persisted ? '' : ' · Không lưu được vào máy') +
        '</p>',
      [
        ['Sang ngày ' + book.day, () => start(), true],
        ['Chọn nhân vật', menu],
      ],
    )
    return
  }
  const incident = incidents[g.s.incident]
  if ((!online || net.host) && incident && g.time >= incident.at) {
    popup(
      incident.title,
      '<p>' + incident.text + '</p>',
      incident.choices.map((c, i) => [
        c,
        () => {
          if (online) return net.play('incident', [g.s.incident, i])
          decide(g, i)
          save()
        },
        !i,
      ]),
    )
    return
  }
  let j = current()
  if (route.length && !selected.startsWith('case:') && j?.key !== selected)
    route = []
  yaw += ((keys.ArrowRight || 0) - (keys.ArrowLeft || 0)) * dt * 2
  let x = joy[0] + (keys.KeyD || 0) - (keys.KeyA || 0),
    y = joy[1] + (keys.KeyW || 0) - (keys.KeyS || 0)
  if (closeup) {
    x = 0
    y = 0
    route = []
  }
  let moving = false,
    d =
      dt *
      3.5 *
      ((g.s.boost?.[g.player.id] || 0) > g.time ? 1.35 : 1) *
      (1 + 0.15 * (g.s.biz.levels[g.player.id] || 0))
  if (Math.hypot(x, y) > 0.1) {
    route = []
    heading = yaw + Math.atan2(x, y)
    pos = tryMove(pos, d * Math.sin(heading), d * Math.cos(heading))
    moving = true
  } else if (route.length) {
    let [a, b] = route[0],
      dx = a - pos[0],
      dy = b - pos[1],
      l = Math.hypot(dx, dy)
    if (l < d) {
      pos = route.shift()
    } else {
      heading = Math.atan2(dx, dy)
      pos = [pos[0] + (d * dx) / l, pos[1] + (d * dy) / l]
      moving = true
      yaw +=
        Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw)) *
        Math.min(1, dt * 6)
    }
  }
  $('stats').textContent =
    clock(g.time) +
    '　' +
    g.s.stats.completed +
    '/' +
    modes[mode].goal +
    '　★ ' +
    g.s.stats.score
  $('help').textContent = 'Hỗ trợ · ' + g.s.help
  $('help').disabled = !g.s.help
  $('action').disabled = !j && !route.length
  $('action').textContent = route.length
    ? 'Dừng đi'
    : !j
      ? 'Chờ việc'
      : near(j)
        ? label(j)
        : 'Đi tới ' + (j.target.short || tableName(g.table(j.table)))
  $('list').textContent =
    'Công việc · ' + jobs().length + (g.s.counter?.party ? ' • 🛍' : '')
  $('tip').textContent =
    now < until
      ? notice
      : j
        ? (g.table(j.table).vip ? 'VIP ' : '') +
          tableName(g.table(j.table)) +
          ' · ' +
          label(j) +
          '　' +
          j.patience +
          '%'
        : display(g.s.events[0]?.message || 'Đợi khách')
  const boost = g.s.boost?.[g.player.id] - g.time
  if (boost > 0)
    $('tip').textContent =
      'Đồng nghiệp hối việc · Tốc độ +35% · ' + Math.ceil(boost) + 's'
  const guest = nearGuest(),
    issues = g.s.tables.filter(pending).length
  $('map').textContent = issues ? 'Sơ đồ · ! ' + issues : 'Sơ đồ'
  $('talk').hidden = !guest
  $('talk').textContent = pending(guest || {}) ? 'Phản ánh' : 'Trò chuyện'
  view.draw(g, pos, yaw, pitch, heading, moving, j?.target, now / 1000)
}
let sound = true
const net = setupRoom(
  popup,
  () => ({ actor: ROSTER[index].id, mode, position: pos, heading }),
  (data, error) => {
    if (error) {
      notice = error
      until = performance.now() + 2600
      return
    }
    g.s = data.state
    if (!online) {
      panel.close()
      resetControls()
      audioStart()
      online = true
      playing = true
      mode = g.s.mode
      updateMode()
      route = []
      selected = ''
      speed = 1
      until = 0
      pos = [...g.s.staffHome[data.actor]]
      heading = yaw = data.actor === 7 ? Math.PI : 0
      pitch = 0.25
      $('hud').hidden = false
      $('speed').textContent = data.code
      notice = g.player.name + ' · ' + tasks[g.player.role]
      until = performance.now() + 3600
    }
    if (data.result) feedback(data.result)
  },
  () => {
    online = false
    menu()
  },
)
function frame(now) {
  ambience(g.s.biz.rain, playing && !panel.open)

  const dt = Math.max(0.001, Math.min(0.15, (now - last) / 1000))
  last = now
  if (!playing)
    view.show(index, angle + 0.12 * Math.sin(now / 1350), close, now / 1000)
  else if (!panel.open) tick(dt, now)
  requestAnimationFrame(frame)
}
$('loading').hidden = true
menu()
requestAnimationFrame(frame)

let low = false
function record(write = false) {
  try {
    const key = 'nha-go-best-' + mode + '-' + g.player.role
    let high = Number(localStorage.getItem(key) || 0)
    if (write && high < g.s.stats.score) {
      high = g.s.stats.score
      localStorage.setItem(key, high)
    }
    return high
  } catch {
    return 0
  }
}
function updateMode() {
  $('mode').textContent = modes[mode].name + ' · ' + modes[mode].goal + ' nhóm'
}
$('mode').onclick = () =>
  popup(
    'Chọn ca',
    '<p>Bàn và món thay đổi mỗi lượt. Thu tiền trong 78 phút mô phỏng để giữ chuỗi tiền boa. Khách VIP thưởng thêm 60 điểm.</p>',
    Object.entries(modes).map(([id, m]) => [
      m.name + ' · ' + m.goal + ' / ' + m.count + ' nhóm',
      () => {
        mode = id
        updateMode()
      },
      mode === id,
    ]),
  )
$('help').onclick = () =>
  popup(
    'Hỗ trợ · ' + g.s.help + ' lượt',
    '<p>Áp dụng cho cả quán. Chỉ trừ lượt khi có tác dụng.</p>',
    [
      ['Ưu tiên món và nước đang làm', () => use('prep'), true],
      ['Trấn an khách đang chờ', () => use('wait')],
      ['Đóng'],
    ],
  )
function use(k) {
  if (online) return net.play('support', [k])
  const ok = support(g, k)
  notice = ok ? 'Đã hỗ trợ toàn quán' : 'Chưa có việc phù hợp'
  until = performance.now() + 1800
  save()
}
function journal() {
  popup(
    'Nhật ký ca',
    g.s.events
      .slice(0, 16)
      .map((e) => '<p>' + clock(e.minute) + ' · ' + display(e.message) + '</p>')
      .join(''),
    [['Quay lại', pause]],
  )
}
$('map').onclick = () => floor(false)
const pending = (t) => t.party && t.person?.issue && !t.person.closed
function floor(edit) {
  const q = jobs()
  let html =
    '<p>Chạm bàn màu vàng để đi làm việc. Màu xanh là bàn có khách, màu nâu là bàn chưa có việc cho bạn.</p><div class="floor">'
  for (const t of g.s.tables) {
    const j = q.find((j) => j.table === t.id)
    html +=
      '<button data-id="' +
      t.id +
      '" class="' +
      (pending(t) ? 'issue' : j ? 'gold' : t.party ? 'occupied' : '') +
      '" ' +
      (edit || j || pending(t) ? '' : 'disabled') +
      ' style="grid-column:' +
      (t.rot ? 1 : 5 - ((Number(t.id.slice(1)) - 1) % 4)) +
      ';grid-row:' +
      (t.rot
        ? 29 - Number(t.id.slice(1))
        : 6 - Math.floor((Number(t.id.slice(1)) - 1) / 4)) +
      '">' +
      (t.off ? '× ' : pending(t) ? '! ' : '') +
      tableName(t) +
      '</button>'
  }
  popup(
    (edit ? 'Chỉnh bàn' : 'Sơ đồ') +
      ' · ' +
      g.s.tables.filter((t) => !t.off).length +
      '/28',
    (edit
      ? '<p>Chọn vị trí để đổi tên hoặc đóng/mở bàn trống.</p><div class="floor">' +
        html.split('class="floor">')[1]
      : html) + '</div><p>Hiên bên　 ·　 Cửa chính　 ·　 ! Phản ánh</p>',
    [
      ...(g.player.id === 7
        ? [[edit ? 'Xem sơ đồ' : 'Chỉnh sơ đồ', () => floor(!edit), true]]
        : []),
      ['Đóng'],
    ],
  )
  for (const b of panel.querySelectorAll('[data-id]'))
    b.onclick = () => {
      const t = g.table(b.dataset.id)
      if (edit) {
        const draft = layoutOf(g),
          slot = draft[g.s.tables.indexOf(t)]
        popup(
          'Đặt tên bàn · ' + tableName(t),
          '<p>' +
            t.area +
            ' · ' +
            t.seats +
            ' chỗ</p><label>Tên bàn <input type="text" id="code" maxlength="24" placeholder="Ví dụ: Hiên A, VIP 2" value="' +
            slot.name +
            '"></label><p><label><input type="checkbox" id="off" ' +
            (slot.off ? 'checked ' : '') +
            (t.status !== 'empty' ? 'disabled' : '') +
            '> Đóng bàn</label></p><p>Tối đa 24 ký tự. Nhập tên đã dùng để hoán đổi hai bàn.</p>',
          [
            [
              'Lưu',
              () => {
                const n = cleanName($('code').value),
                  other = draft.find((e) => nameKey(e.name) === nameKey(n))
                if (other) other.name = slot.name
                slot.name = n
                slot.off = $('off').checked
                perform('layout', draft)
              },
              true,
            ],
            ['Quay lại', () => floor(true)],
          ],
        )
        return
      }
      if (pending(t)) {
        panel.close()
        if (Math.hypot(pos[0] - t.x, pos[1] - t.y) < 2.2) return talk(t)
        route = findPath(pos, approach(t, pos)).slice(1)
        selected = 'case:' + t.id
        return
      }
      const j = jobs().find((j) => j.table === t.id)
      if (!j) return floor(false)
      panel.close()
      route = []
      selected = j.key
      if (!near(j)) go(j)
      else act()
    }
}
function ledger() {
  const s = g.s,
    b = s.biz
  return (
    '<p>Nhập hàng ' +
    money(b.purchases) +
    ' · Lương ' +
    money(b.wages) +
    ' · Đào tạo ' +
    money(b.training) +
    '</p><p><b>Lãi sau chi phí và boa ' +
    money(profit(s)) +
    '</b></p>'
  )
}
function manage() {
  const b = g.s.biz
  const transact = (item, id) => {
    if (online) return net.play('buy', [item, id])
    buy(g.s, item, id)
    save()
    manage()
  }
  popup(
    'Vận hành quán',
    '<p>Kho còn ' +
      b.food +
      ' phần món và ' +
      b.drink +
      ' ly. Hết hàng sẽ tự nhập gấp, phụ thu 40.000 đ mỗi lô.</p>' +
      ledger(),
    [
      ['Thêm 5 phần · 225.000 đ', () => transact('food')],
      ['Thêm 16 ly · 60.000 đ', () => transact('drink')],
      ['Nhân sự & đào tạo', crewMenu, true],
      ['Đóng'],
    ],
  )
}
function crewMenu() {
  const b = g.s.biz
  const rows = staff
    .map((m) => {
      const id = m.id,
        level = b.levels[id] || 0
      if (
        [13, 14, 15].includes(id) &&
        id !== g.player.id &&
        !b.hires.includes(id)
      )
        return [
          'Thuê ' + m.name + ' · 65.000 đ',
          () => {
            buy(g.s, 'hire', id)
            save()
            crewMenu()
          },
        ]
      if (
        level >= 3 ||
        (id === 16 && id !== g.player.id) ||
        (id === 7 && id !== g.player.id)
      )
        return null
      return [
        m.name + ' · Bậc ' + level + ' → ' + (level + 1),
        () => {
          if (online) return net.play('buy', ['train', id])
          buy(g.s, 'train', id)
          save()
          crewMenu()
        },
      ]
    })
    .filter(Boolean)
  popup(
    'Nhân sự',
    '<p>Đào tạo 40.000 đ mỗi bậc trong ca. Bạn đi nhanh hơn 15% hoặc đồng đội làm việc nhanh hơn 20% mỗi bậc.</p>',
    [['Về quán', manage, true], ...rows],
  )
}
$('biz').onclick = manage
$('emote').onclick = () =>
  popup(
    'Hành động',
    '<p>' +
      g.player.name +
      ' · Điểm ứng xử ' +
      (g.s.personal?.[g.player.id] || 0) +
      '</p>',
    [
      ['Hối đồng nghiệp', hurry, true],
      ['Xem menu', () => popup('Thực đơn', menuView(), [['Đóng']])],
      ...Object.entries(moves)
        .filter(([k]) => !strikes.includes(k))
        .map(([k, v]) => [v, () => perform('pose', k)]),
      ['Đóng'],
    ],
  )
function hurry() {
  const nearby = ROSTER.filter(
    (m) =>
      m.id !== g.player.id &&
      (![13, 14, 15].includes(m.id) ||
        g.s.biz.hires.includes(m.id) ||
        g.s.online?.includes(m.id)),
  ).filter((m) => {
    const p = g.staffPosition(m.id)
    return Math.hypot(p.x - pos[0], p.y - pos[1]) <= 1.9
  })
  popup(
    'Hối đồng nghiệp',
    '<p>Đứng trong phạm vi 1,9 m. Đồng nghiệp đang làm việc sẽ hoàn thành nhanh hơn, người chơi được tăng tốc trong 6 giây.</p>',
    [
      ...nearby.map((m) => [
        m.name,
        () =>
          popup(m.name, '<p>Chọn cách nhắc việc</p>', [
            ['Vỗ vai', () => perform('nudge', m.id, 'tap')],
            ['Thúc nhẹ', () => perform('nudge', m.id, 'push')],
            ['Đóng'],
          ]),
      ]),
      ['Đóng'],
    ],
  )
}
function nearGuest() {
  const near = g.s.tables.filter(
    (t) => Math.hypot(pos[0] - t.x, pos[1] - t.y) < 2.2,
  )
  return near.find(pending) || near.find((t) => conversation(t))
}
$('talk').onclick = () => talk(nearGuest())
function talk(t) {
  if (!t) return
  const bio = t.person
    ? '<p>' +
      [t.person, ...(t.others || [])]
        .map(
          (p, i) =>
            (i ? 'Khách ' + (i + 1) : 'Đại diện') +
            ' · ' +
            p.trait +
            ' · ' +
            p.mood,
        )
        .join('<br>') +
      '</p>'
    : ''
  if (pending(t)) {
    const issue = t.person.issue
    return popup(
      'Phản ánh · ' + tableName(t),
      bio +
        '<p>“' +
        issue.text +
        '”</p><p>Quan sát · ' +
        issue.proof +
        '</p><p>Đúng cách +25 · Sai −10 · Chế giễu −25 · Đánh khách −50. Nếu quán có lỗi, khách có thể phản đòn.</p>',
      [
        ...(issue.reply
          ? [[issue.reply, () => perform('case', t.id, 'respond'), true]]
          : []),
        ...['check', 'sorry', 'bow', 'kneel', 'taunt', 'laugh', ...strikes].map(
          (k) => [
            { check: 'Đối chiếu, bác phản ánh', sorry: 'Xin lỗi và khắc phục' }[
              k
            ] || moves[k],
            () => perform('case', t.id, k),
          ],
        ),
        ['Để sau'],
      ],
    )
  }
  const [q, yes, no] = conversation(t)
  const pick = (ok) => {
    if (online) return net.play('answer', [t.id, ok])
    answer(g, t, ok)
    notice = display(g.s.events[0].message)
    until = performance.now() + 2200
    cue(ok)
    save()
  }
  const replies = [
    [yes, () => pick(true)],
    [no, () => pick(false)],
  ]
  if (Math.random() < 0.5) replies.reverse()
  popup('Khách · ' + tableName(t), bio + '<p>“' + q + '”</p>', [
    ...(g.player.id <= 15 && t.status === 'waiting' && !t.menuGiven
      ? [['Đưa menu', () => perform('menu', t.id), true]]
      : []),
    ...replies,
    ['Để sau'],
  ])
}

$('career').onclick = () => {
  const lines = book.days
    .map(
      (d) =>
        '<p>Ngày ' +
        d.day +
        ' · ' +
        d.groups +
        ' nhóm · ' +
        d.score +
        ' điểm<br>Thu ' +
        money(d.sales) +
        ' · Lãi ' +
        money(d.net) +
        '</p>',
    )
    .join('')
  popup(
    'Sổ kinh doanh',
    '<p>Quỹ đầu ngày ' +
      book.day +
      ' · ' +
      money(book.cash) +
      '<br>Tổng số nhóm đã phục vụ · ' +
      book.total +
      '</p><p>Kho và bậc đào tạo chuyển sang ngày sau khi kết ca. Lương và người thuê tính theo ngày. Sổ lưu tối đa 30 ca trên máy này.</p>' +
      (lines || '<p>Chưa kết ca nào.</p>'),
    [['Đóng']],
  )
}
