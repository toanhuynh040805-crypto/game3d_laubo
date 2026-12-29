import { refinePortrait } from './character.js'
import * as T from 'three'

// A rain curtain in the open street and beside the terrace.
export function shower(scene) {
  const drop = []
  for (let i = 0; i < 1350; i++) {
    const x = i % 2 ? Math.random() * 34 - 18 : -11.2 - Math.random() * 6
    const z = i % 2 ? 1 + Math.random() * 10 : 6 - Math.random() * 29
    const y = Math.random() * 8
    drop.push(x, y, z, x + 0.03, y - 0.26, z)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(drop, 3))
  const rain = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({
      color: 0xbdeaff,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
  )
  rain.visible = false
  scene.add(rain)
  return (active, t) => {
    rain.visible = active
    if (!active) return
    const p = geometry.attributes.position
    for (let i = 0; i < p.count; i += 2) {
      const y = (drop[i * 3 + 1] + 8 - ((t * 6.7) % 8)) % 8
      p.setY(i, y)
      p.setY(i + 1, y - 0.26)
    }
    p.needsUpdate = true
  }
}

const dark = new T.MeshStandardMaterial({ color: 0x311a1a })
const bead = new T.SphereGeometry(1, 10, 8)
function oval(parent, mat, x, y, z, a, b, c) {
  const m = new T.Mesh(bead, mat)
  m.position.set(x, y, z)
  m.scale.set(a, b, c)
  parent.add(m)
  return m
}
export function guestFace(o) {
  const eyes = []
  for (const side of [-1, 1]) {
    eyes.push(oval(o, dark, side * 0.041, 1.135, -0.112, 0.011, 0.014, 0.009))
    const brow = oval(o, dark, side * 0.043, 1.161, -0.11, 0.023, 0.004, 0.004)
    brow.rotation.z = side * 0.1
  }
  const mouth = new T.Mesh(
    new T.TorusGeometry(0.026, 0.004, 5, 12, Math.PI * 0.8),
    dark,
  )
  mouth.position.set(0, 1.102, -0.119)
  mouth.rotation.z = Math.PI * 1.1
  o.add(mouth)
  return (t, table, person, recoil = 0) => {
    const happy = ['Vui vẻ', 'Hài lòng', 'Thích thú', 'Háo hức'].includes(
      person?.mood,
    )
    const unhappy =
      ['Thất vọng', 'Bực mình', 'Giận dữ', 'Sốt ruột', 'Mệt mỏi'].includes(
        person?.mood,
      ) ||
      (!happy && table.patience < 42)
    mouth.rotation.z = unhappy ? 0.1 * Math.PI : 1.1 * Math.PI
    mouth.position.y = unhappy ? 1.073 : 1.102
    mouth.scale.y = recoil ? 0.36 + recoil * 0.9 : happy ? 0.8 : 0.36
    mouth.scale.x = 1 - recoil * 0.37
    for (const eye of eyes)
      eye.scale.y =
        (1 - 0.92 * recoil) *
        Math.max(
          0.001,
          Math.min(0.014, Math.abs(((t + o.id) % 3.5) - 1.4) * 0.15),
        )
  }
}

// Retain the original sculpt and add a fine hair/skin surface as a bump map.
function surface(hair) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#777'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < (hair ? 560 : 18000); i++) {
    let x = Math.random() * 256,
      y = Math.random() * 256
    ctx.strokeStyle = ctx.fillStyle = i % 2 ? '#bababa' : '#444'
    if (!hair) ctx.fillRect(x, y, 1, 1)
    else {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 8, y + 25, x + 3, y + 63)
      ctx.stroke()
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}
const skin = surface(false),
  hair = surface(true)
export function finishModel(body, id) {
  let head
  const arms = []
  body.traverse((o) => {
    if (o.userData.anatomical_head) head = o
    if (!o.isMesh) return
    refinePortrait(o, id)
    const pos = o.geometry.attributes.position
    const name = o.material.name
    if (/tóc|da NV/i.test(name)) {
      const strand = /tóc/i.test(name)
      if (!o.geometry.attributes.uv) {
        const uv = []
        for (let i = 0; i < pos.count; i++)
          uv.push((pos.getX(i) + pos.getZ(i) * 0.42) * 4, pos.getY(i) * 4)
        o.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      }
      o.material.bumpMap = strand ? hair : skin
      o.material.bumpScale = strand ? 0.003 : 0.00055
      o.material.roughness = strand ? 0.52 : 0.7
    }
    if ((o.parent.userData.name || o.parent.name).includes('đồng phục')) {
      const vertices = []
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i)
        if (Math.abs(x) > 0.175 && y < 1.44)
          vertices.push([
            i,
            y,
            pos.getZ(i),
            Math.sign(x) * Math.min(1, (Math.abs(x) - 0.175) / 0.04),
          ])
      }
      if (vertices.length) arms.push([pos, vertices])
    }
  })
  if (head) {
    const skinMat = new T.MeshStandardMaterial({
      color: 0xcd8567,
      roughness: 0.82,
    })
    for (const side of [-1, 1]) {
      oval(head, skinMat, side * 0.096, -0.006, 0, 0.011, 0.021, 0.014)
      if ([10, 11, 12, 13, 14, 15].includes(id))
        oval(
          head,
          new T.MeshStandardMaterial({ color: 0xf5d9a1, metalness: 0.35 }),
          side * 0.099,
          -0.033,
          -0.003,
          0.005,
          0.005,
          0.005,
        )
    }
  }
  let last = 0,
    previous = 0
  return (t, moving, arm = 0, both = false) => {
    const swing =
      moving && ![8, 9, 10, 17].includes(id) ? 0.34 * Math.sin(t * 11 + id) : 0
    if (last === swing && previous === arm) return
    previous = arm
    last = swing
    for (const [pos, vs] of arms) {
      for (const [i, y, z, w] of vs) {
        const angle = swing * w + (both || w > 0 ? arm * Math.abs(w) : 0)
        pos.setY(i, 1.43 + (y - 1.43) * Math.cos(angle) - z * Math.sin(angle))
        pos.setZ(i, (y - 1.43) * Math.sin(angle) + z * Math.cos(angle))
      }
      pos.needsUpdate = true
    }
  }
}
