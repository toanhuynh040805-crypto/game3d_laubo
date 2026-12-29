import * as T from 'three'
import { tableName } from './social.js'
export function pose(model, action, time, t, moving) {
  const u = action ? (time - action.start) / 2 : 2
  const k = u >= 0 && u < 1 ? action.key : ''
  const body = model.body
  const pulse = k ? Math.sin(Math.PI * u) : 0,
    beat = Math.sin(u * Math.PI * 6) * pulse
  let arm = 0,
    leg = 0,
    head = 0
  switch (k) {
    case 'jump':
      body.position.y += 0.64 * 4 * u * (1 - u)
      leg = 0.48 * pulse
      arm = 1.45 * pulse
      break
    case 'spin':
      body.rotation.y += Math.PI * 2 * u
      break
    case 'wave':
      arm = (2.5 + 0.35 * Math.sin(u * 20)) * pulse
      body.rotation.z = 0.08 * beat
      break
    case 'cheer':
      arm = 2.65 * pulse
      body.position.y += 0.28 * Math.abs(beat)
      break
    case 'bow':
      body.rotation.x = -0.53 * pulse
      head = -0.35 * pulse
      break
    case 'kneel':
      body.position.y -= 0.49 * pulse
      leg = -1.2 * pulse
      body.rotation.x = -0.42 * pulse
      head = -0.6 * pulse
      break
    case 'laugh':
      body.rotation.x = -0.18 * pulse + 0.09 * beat
      head = 0.3 * beat
      break
    case 'taunt':
      body.rotation.z = 0.18 * beat
      head = 0.26 * pulse
      arm = 1.25 * pulse + 0.4 * beat
      break
    case 'dance':
      body.rotation.y += 0.55 * beat
      body.rotation.z = 0.16 * beat
      body.position.y += 0.09 * Math.abs(beat)
      arm = 1.3 * beat
      break
    case 'kick':
      leg = 1.46 * pulse ** 5
      body.rotation.x = 0.16 * pulse
      break
    case 'head':
      head = -0.75 * pulse ** 4
      body.rotation.x = -0.35 * pulse ** 4
      break
    case 'punch':
      arm = 1.65 * pulse ** 4
      body.rotation.x = -0.14 * pulse
      break
    case 'slap':
      arm = 1.9 * pulse
      body.rotation.y += 0.75 * Math.sin(2 * Math.PI * u) * pulse
      break
  }
  model.swing(t, moving, arm, k === 'cheer' || k === 'jump')
  if (k)
    body.traverse((o) => {
      if (o.userData.anatomical_head) o.rotation.x += head
      if (o.name.includes('chân') && (k !== 'kick' || o.name.endsWith('L')))
        o.rotation.x += leg
    })
}
const rest = new WeakMap()
export function react(o, p, time) {
  if (!rest.has(o)) rest.set(o, [o.position.y, o.rotation.x])
  const [y, x] = rest.get(o),
    u = (time - p?.at) / 2,
    w = u >= 0 && u < 1 ? Math.sin(u * Math.PI) : 0
  o.position.y = y
  o.rotation.x = x
  if (!w) return
  if (p.reaction === 'recoil') o.rotation.x += 0.3 * w
  else if (p.reaction === 'cheer') o.position.y += 0.15 * w
  else {
    o.rotation.x -= 0.45 * w
    if (p.reaction === 'kneel') o.position.y -= 0.29 * w
  }
}
export function signs(scene) {
  const cache = new Map()
  return (table, pos) => {
    const issue = table.party && table.person?.issue && !table.person.closed
    const text = issue
      ? '! ' + tableName(table)
      : table.off
        ? 'ĐÓNG'
        : table.number
          ? tableName(table)
          : ''
    let sign = cache.get(table.id)
    if (!sign && !text) return
    if (!sign) {
      const c = document.createElement('canvas')
      c.width = 256
      c.height = 96
      const map = new T.CanvasTexture(c)
      map.colorSpace = T.SRGBColorSpace
      sign = new T.Sprite(
        new T.SpriteMaterial({ map, transparent: true, depthWrite: false }),
      )
      sign.scale.set(0.82, 0.31, 1)
      scene.add(sign)
      cache.set(table.id, sign)
    }
    sign.visible = !!text && Math.hypot(pos[0] - table.x, pos[1] - table.y) < 7
    sign.position.set(table.x, issue ? 1.94 : 1.17, -table.y)
    if (sign.name !== text) {
      sign.name = text
      const map = sign.material.map,
        ctx = map.image.getContext('2d')
      ctx.fillStyle = issue ? '#a83421' : table.off ? '#4a403b' : '#14544b'
      ctx.fillRect(0, 0, 256, 96)
      ctx.fillStyle = '#fff2ca'
      ctx.font = 'bold 61px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(text, 128, 71)
      map.needsUpdate = true
    }
  }
}
