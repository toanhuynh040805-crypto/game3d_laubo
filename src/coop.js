import { ROSTER } from './roster.js'
import { modes } from './challenge.js'
const $ = (id) => document.getElementById(id)
const native = window.Capacitor?.isNativePlatform?.()
let origin = native ? 'https://nha-go-ca-toi.onrender.com' : location.origin
const slot = 'nhago-room-v2'
export function setupRoom(popup, choose, update, exit) {
  let room,
    timer,
    revision = 0,
    busy = false,
    queue = [],
    invite = new URLSearchParams(location.search).get('room')
  const post = (body, signal) =>
    fetch(origin + '/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  function leave() {
    if (room)
      post({ op: 'leave', code: room.code, token: room.token }).catch(() => {})
    try {
      sessionStorage.removeItem(slot)
    } catch {}
    revision++
    clearTimeout(timer)
    room = null
    queue = []
    busy = false
    $('team').hidden = true
    exit()
  }
  function share() {
    const url = origin + '/?room=' + room.code
    popup(
      'Phòng ' + room.code,
      '<p>Gửi đường dẫn này cho bạn chơi. Mở link, chọn nhân vật rồi bấm Chơi chung → Vào phòng.</p><input readonly id="code">',
      [
        [
          'Sao chép link',
          () =>
            navigator.clipboard
              ?.writeText(url)
              .catch(() => prompt('Sao chép link', url)) ??
            prompt('Sao chép link', url),
          true,
        ],
        ['Đóng'],
      ],
    )
    $('code').value = url
  }
  function enqueue(op, extra = {}) {
    queue.push({ op, ...extra })
    if (!busy) send()
  }
  async function send() {
    clearTimeout(timer)
    const rev = revision,
      req = queue.shift() || { op: 'poll' },
      abort = new AbortController(),
      timeout = setTimeout(() => abort.abort(), room ? 10000 : 65000)
    busy = true
    try {
      const cfg = choose()
      const r = await post(
        {
          code: room?.code,
          token: room?.token,
          ...(room?.started
            ? { position: cfg.position, heading: cfg.heading }
            : {}),
          ...req,
        },
        abort.signal,
      )
      const data = await r.json()
      if (rev !== revision) return
      if (data.error) {
        if (room && ['play', 'start'].includes(req.op)) {
          update(null, data.error)
          return
        }
        leave()
        popup('Không vào được phòng', '<p></p>', [
          ['Thử lại', () => $('coop').click()],
          ['Đóng'],
        ])
        $('panel').querySelector('p').textContent = data.error + ' · ' + origin
        return
      }
      if (!room?.state)
        try {
          sessionStorage.setItem(
            slot,
            JSON.stringify({ code: data.code, token: data.token, origin }),
          )
        } catch {}
      room = data
      $('menu').hidden = true
      $('team').hidden = data.started
      if (data.started) {
        update(data)
        return
      }
      $('teamInfo').textContent =
        'Phòng ' + data.code + ' · ' + data.players.length + '/4'
      $('members').textContent = data.players
        .map(
          (id, i) =>
            ROSTER.find((r) => r.id === id).name +
            (i ? '' : ' ★') +
            (id === data.actor ? ' (bạn)' : ''),
        )
        .join(' / ')
      $('teamStatus').textContent = data.host
        ? 'Mời bạn bằng link hoặc mã 6 số'
        : 'Đợi chủ phòng mở ca'
      if ($('teamJobs').dataset.key !== data.code + data.host) {
        $('teamJobs').dataset.key = data.code + data.host
        $('teamJobs').replaceChildren()
        for (const [label, fn] of [
          ...(data.host ? [['Mở ca', () => enqueue('start')]] : []),
          ['Mời bạn', share],
        ]) {
          const b = document.createElement('button')
          b.className = 'gold'
          b.textContent = label
          b.onclick = fn
          $('teamJobs').append(b)
        }
      }
    } catch (e) {
      if (rev !== revision) return
      if (!room) {
        leave()
        popup(
          'Mất kết nối',
          '<p>Kiểm tra mạng và thử lại sau khi máy chủ khởi động.</p>',
          [['Thử lại', () => $('coop').click()], ['Đóng']],
        )
        return
      }
      $('teamStatus').textContent = 'Đang kết nối lại…'
      update(null, 'Đang kết nối lại…')
    } finally {
      clearTimeout(timeout)
      if (rev === revision) {
        busy = false
        if (room && !room.state?.ended)
          timer = setTimeout(send, queue.length ? 0 : room.started ? 220 : 900)
      }
    }
  }
  $('exitTeam').onclick = leave
  $('coop').onclick = () => {
    const { actor, mode } = choose()
    function connect(op) {
      if (native) {
        try {
          const u = new URL($('remote').value)
          if (u.protocol !== 'https:' || u.username || u.password) throw Error()
          origin = u.origin
        } catch {
          return popup('Cần máy chủ HTTPS', '', [
            ['Thử lại', () => $('coop').click()],
          ])
        }
      }
      const code = $('code').value.replace(/\D/g, '')
      if (op === 'join' && code.length !== 6)
        return popup('Cần mã 6 số', '', [['Thử lại', () => $('coop').click()]])
      $('menu').hidden = true
      $('team').hidden = false
      $('teamInfo').textContent = 'Đang kết nối…'
      $('teamStatus').textContent = origin
      $('members').textContent = ''
      $('teamJobs').replaceChildren()
      $('teamJobs').dataset.key = ''
      enqueue(op, { actor, mode, code })
    }
    popup(
      'Chơi chung',
      '<p>Chọn cùng máy chủ trên các thiết bị. Nếu trùng nhân vật, bạn sẽ nhận vai trống.</p><p id="host"></p><input id="code" inputmode="numeric" maxlength="7" placeholder="Mã phòng 6 số">' +
        (native ? '<input id="remote">' : ''),
      [
        ['Vào phòng', () => connect('join')],
        ['Tạo phòng · ' + modes[mode].name, () => connect('create'), true],
        ['Đóng'],
      ],
    )
    if (native) $('remote').value = origin
    $('host').textContent = origin
    if (/^\d{6}$/.test(invite)) $('code').value = invite
  }
  queueMicrotask(() => {
    let old
    try {
      old = JSON.parse(sessionStorage.getItem(slot))
    } catch {}
    if (old?.origin === origin && (!invite || invite === old.code)) {
      room = old
      $('menu').hidden = true
      $('team').hidden = false
      $('teamInfo').textContent = 'Đang trở lại phòng…'
      enqueue('poll')
    } else if (/^\d{6}$/.test(invite)) $('coop').click()
  })
  return {
    leave,
    share,
    get host() {
      return room?.host
    },
    play: (cmd, args) => enqueue('play', { cmd, args }),
  }
}
