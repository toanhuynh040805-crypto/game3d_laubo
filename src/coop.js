import { tryMove } from './navigation.js'
import { ROSTER } from './roster.js'
import { Shift, JOB_LABEL } from './game.js'
import { clock, money } from './layout.js'
import { modes } from './challenge.js'
import { profit } from './business.js'
const $ = (id) => document.getElementById(id)
const name = (id) => ROSTER.find((n) => n.id === id).name
export function setupRoom(view, popup, choose, input) {
  const stick = $('stick'),
    native = !!window.Capacitor?.isNativePlatform?.()
  let endpoint = '/room',
    move = [0, 0],
    frameTime = 0,
    predicted = null
  let room = null,
    game = new Shift(),
    timer = 0,
    version = 0,
    seq = 0,
    applied = 0,
    last = 0,
    alert = '',
    until = 0
  const box = $('team')
  function leave() {
    if (room)
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          op: 'leave',
          code: room.code,
          token: room.token,
        }),
        keepalive: true,
      }).catch(() => {})
    $('hud').append(stick)
    stick.style.opacity = '1'
    input(0, true)
    predicted = null
    move = [0, 0]
    version++
    room = null
    clearTimeout(timer)
    box.hidden = true
    $('menu').hidden = false
  }
  async function send(op, extra = {}) {
    clearTimeout(timer)
    const rev = version,
      n = ++seq
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          op,
          token: room?.token,
          code: room?.code,
          move,
          ...extra,
        }),
      })
      const data = await r.json()
      if (rev !== version || n < applied) return
      applied = n
      if (data.error) throw Error(data.error)
      if (!room) {
        box.append(stick)
        input(0, true)
      }
      room = data
      last = performance.now()
      game.s = data.state
      game.s.playerId = data.actor
      if (data.result) {
        alert = data.result.message
        until = last + 2200
      }
      $('menu').hidden = true
      box.hidden = false
      const st = game.s.stats,
        goal = modes[game.s.mode].goal
      $('teamInfo').textContent =
        'Phòng ' +
        data.code +
        ' · ' +
        name(data.actor) +
        ' · ' +
        clock(game.time) +
        ' · ' +
        st.completed +
        '/' +
        goal
      $('members').textContent = data.players
        .map((id) => name(id) + (id === data.players[0] ? ' ★' : ''))
        .join('  /  ')
      const busy = game.s.assignments.find((a) => a.npc === data.actor)
      let rows = []
      let message = 'Chờ chủ phòng bắt đầu'
      if (!data.started && data.host) {
        message = 'Chia sẻ mã phòng trên cùng Wi-Fi. Tối đa 4 người.'
        rows = [['Mở ca', () => send('start')]]
      }
      if (data.started) {
        message = busy
          ? JOB_LABEL[busy.type] + ' · ' + busy.table
          : 'Chọn việc để tự đi và thực hiện'
        if (!busy)
          rows = game
            .jobs()
            .filter((j) => !j.locked)
            .map((j) => [
              j.table + ' · ' + JOB_LABEL[j.type],
              () => send('job', { table: j.table, type: j.type }),
            ])
        if (!busy && !rows.length)
          message = game.s.events[0]?.message || 'Đợi khách'
      }
      if (game.s.ended) {
        rows = []
        message =
          (st.completed >= goal ? 'Đạt mục tiêu' : 'Hết ca') +
          ' · ' +
          st.score +
          ' điểm · Lãi ' +
          money(profit(game.s))
      }
      $('teamStatus').textContent = last < until ? alert : message
      const key = JSON.stringify(rows.map((r) => r[0]))
      if ($('teamJobs').dataset.key !== key) {
        $('teamJobs').dataset.key = key
        $('teamJobs').replaceChildren()
        for (const [label, fn] of rows) {
          const b = document.createElement('button')
          b.className = 'gold'
          b.textContent = label
          b.onclick = fn
          $('teamJobs').append(b)
        }
      }
      if (!game.s.ended)
        timer = setTimeout(() => send('poll'), data.started ? 150 : 800)
    } catch (e) {
      if (rev !== version) return
      if (room && e instanceof TypeError) {
        $('teamStatus').textContent = 'Đang kết nối lại…'
        timer = setTimeout(() => send('poll'), 2200)
        return
      }
      leave()
      popup('Không vào được phòng', '<p></p>', [['Đóng']])
      $('panel').querySelector('p').textContent = e.message
    }
  }
  $('exitTeam').onclick = leave
  $('coop').onclick = () => {
    const cfg = choose()
    function connect(op) {
      if (native) {
        try {
          const url = new URL($('remote').value.trim())
          if (url.protocol !== 'https:' || url.username || url.password)
            throw Error()
          endpoint = url.origin + '/room'
          localStorage.setItem('nhago-server', url.origin)
        } catch {
          return popup(
            'Cần địa chỉ HTTPS',
            '<p>Nhập địa chỉ máy chủ game do bạn tin cậy.</p>',
            [['Đóng']],
          )
        }
      }
      send(op, { ...cfg, code: $('code').value.trim() })
    }
    popup(
      'Chơi chung',
      '<p>Mở cùng máy chủ. Dùng cần trái để đi, vuốt để xoay. Chọn phiếu để tự phục vụ. Nếu trùng nhân vật, bạn sẽ nhận một nhân vật trống.</p><input id="code" inputmode="numeric" maxlength="6" placeholder="Mã phòng 6 số">' +
        (native
          ? '<input id="remote" placeholder="https://máy-chủ-game">'
          : ''),
      [
        ['Vào phòng', () => connect('join')],
        ['Tạo phòng · ' + modes[cfg.mode].name, () => connect('create'), true],
        ['Đóng'],
      ],
    )
    if (native) $('remote').value = localStorage.getItem('nhago-server') || 'https://nha-go-ca-toi.onrender.com'
  }
  return (now) => {
    if (!room) return false
    if (document.hidden) return true
    const s = game.s,
      t = s.minute
    if (room.started && !s.ended) s.minute += Math.min(0.8, (now - last) / 1000)
    const p = game.staffPosition(room.actor)
    const dt = Math.min(0.08, (now - frameTime) / 1000)
    frameTime = now
    const camera = input(dt, false)
    const busy = s.assignments.some((a) => a.npc === room.actor)
    stick.hidden = false
    stick.style.opacity = busy || !room.started || s.ended ? '.32' : '1'
    move = busy || !room.started || s.ended ? [0, 0] : camera.move
    const walking = !!(move[0] || move[1])
    if (
      !predicted ||
      busy ||
      !walking ||
      Math.hypot(predicted[0] - p.x, predicted[1] - p.y) > 1.4
    )
      predicted = [p.x, p.y]
    if (walking)
      predicted = tryMove(predicted, move[0] * dt * 3.5, move[1] * dt * 3.5)
    view.draw(
      game,
      predicted,
      camera.yaw,
      camera.pitch,
      walking ? Math.atan2(...move) : p.yaw,
      busy || walking,
      null,
      now / 1000,
    )
    s.minute = t
    return true
  }
}
