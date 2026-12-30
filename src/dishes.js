import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MENU_BY_ID } from './layout.js'
const recipes = new Map()
const material = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.53,
})
// Bake every ingredient of a dish into one reusable draw call.
export function dish(id) {
  if (recipes.has(id)) return recipes.get(id).clone()
  const item = MENU_BY_ID[id],
    type = item?.style || 'pot'
  const bits = []
  function add(g, color, x, y, z, angle = 0) {
    g.rotateY(angle)
    g.translate(x, y, z)
    const rgb = new T.Color(color),
      c = []
    for (let i = 0; i < g.attributes.position.count; i++)
      c.push(rgb.r, rgb.g, rgb.b)
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    bits.push(g)
  }
  const disk = (r, h, y, c, x = 0, z = 0) =>
    add(new T.CylinderGeometry(r, r * 0.92, h, 24), c, x, y, z)
  const bead = (x, y, z, w, h, d, c, a = 0) =>
    add(new T.SphereGeometry(1, 9, 6).scale(w, h, d), c, x, y, z, a)
  const strip = (x, y, z, w, h, d, c, a = 0) =>
    add(new T.BoxGeometry(w, h, d), c, x, y, z, a)
  const white = 0xffefd1,
    green = 0x65a543,
    lime = 0xc8d93d,
    red = 0xdb3822,
    beef = 0x97442d,
    silver = 0xaeb8bc
  const ring = (n, r, fn) => {
    for (let i = 0; i < n; i++) {
      const a = (i * 6.283) / n
      fn(r * Math.cos(a), r * Math.sin(a), i, a)
    }
  }
  if (type === 'cup') {
    const cola = ['pepsi', 'coca', 'xi', 'nuocngot'].includes(id)
    const color =
      {
        pepsi: 0x225dc9,
        coca: red,
        '7up': green,
        sting: red,
        xi: 0x642224,
        suoi: 0x64cbef,
        bac: silver,
        xanh: 0x186540,
        lun: 0x226334,
        tiger: 0x265098,
      }[id] || 0xd68c29
    disk(0.043, 0.144, 0.072, color)
    disk(0.044, 0.006, 0.146, silver)
    disk(0.044, 0.03, 0.086, white)
    if (id === 'tra' || id === 'hoi') {
      disk(0.041, 0.008, 0.15, id === 'tra' ? 0xec9d32 : white)
      if (id === 'tra') {
        disk(0.023, 0.008, 0.16, lime, 0.012)
        strip(-0.022, 0.19, 0, 0.006, 0.115, 0.006, white)
      }
    } else if (cola || id === 'suoi') disk(0.018, 0.03, 0.159, color)
  } else if (type === 'pot') {
    const r = 0.157 + (item.price / 1000 - 220) / 7400
    disk(r, 0.133, 0.068, silver)
    disk(r * 0.94, 0.008, 0.135, 0x973919)
    for (const side of [-1, 1])
      strip(side * (r + 0.02), 0.108, 0, 0.067, 0.025, 0.082, 0x3c3532)
    ring(12, r * 0.67, (x, z, i, a) => {
      if (i % 3 === 0) strip(x, 0.154, z, 0.054, 0.035, 0.046, 0xffdb91, a)
      else bead(x, 0.15, z, 0.037, 0.023, 0.029, i % 2 ? 0xbc6b44 : 0xddaf85, a)
    })
    ring(7, 0.04, (x, z, i, a) =>
      strip(
        x,
        0.179 + i * 0.002,
        z,
        0.094,
        0.009,
        0.014,
        i % 2 ? green : 0xf5df91,
        a,
      ),
    )
    ring(4, r * 0.82, (x, z, i, a) =>
      bead(x, 0.164, z, 0.026, 0.008, 0.011, red, a),
    )
  } else {
    disk(0.194, 0.024, 0.015, type === 'me' ? 0x28292b : 0xeee2c0)
    disk(0.178, 0.009, 0.03, type === 'me' ? 0x393436 : white)
    if (type === 'nang') {
      for (let i = -4; i <= 4; i++) {
        const len = 0.238 - Math.abs(i) * 0.023
        strip(i * 0.031, 0.055, 0, 0.025, 0.034, len, beef, 0.092)
        strip(i * 0.031, 0.074, 0, 0.012, 0.005, len * 0.94, 0xe79e6e, 0.092)
      }
      disk(0.036, 0.028, 0.056, green, 0.07, 0.114)
      disk(0.03, 0.01, 0.074, lime, 0.07, 0.114)
    } else if (['chien', 'vien', 'gan'].includes(type)) {
      ring(8, 0.111, (x, z, i) =>
        bead(
          x,
          0.068,
          z,
          0.037,
          0.035,
          0.038,
          type === 'chien' ? 0xbe6324 : type === 'gan' ? 0xeec08a : 0x9b735c,
        ),
      )
      disk(0.051, 0.045, 0.054, white)
      disk(0.045, 0.008, 0.08, red)
    } else if (['ky', 'non', 'khan'].includes(type)) {
      for (let i = 0; i < 6; i++)
        strip(
          ((i % 3) - 1) * 0.085,
          0.06,
          Math.floor(i / 3) * 0.108 - 0.055,
          0.072,
          0.054,
          0.09,
          type === 'ky' ? 0xe8ae58 : white,
        )
    } else if (['pho', 'vat', 'goi'].includes(type)) {
      ring(13, 0.07, (x, z, i, a) =>
        add(
          new T.TorusGeometry(0.063, 0.008, 6, 15).rotateX(Math.PI / 2),
          type === 'pho' ? white : 0xffce4f,
          x,
          0.047 + i * 0.004,
          z,
          a,
        ),
      )
    } else {
      ring(13, 0.136, (x, z, i, a) =>
        bead(
          x,
          0.047,
          z,
          0.06,
          0.014,
          0.032,
          type === 'goibo' ? white : i % 2 ? green : 0x378139,
          -a,
        ),
      )
      for (let i = 0; i < 16; i++) {
        const x = Math.cos(i * 2.4) * 0.028 * Math.sqrt(i),
          z = Math.sin(i * 2.4) * 0.028 * Math.sqrt(i)
        const c =
          type === 'chan'
            ? 0xeec394
            : type === 'luoi'
              ? 0xc67f69
              : type === 'rung' || type === 'thit'
                ? 0xca6554
                : beef
        bead(x, 0.062 + (16 - i) * 0.002, z, 0.049, 0.018, 0.024, c, i)
        if (type === 'chan')
          for (let k = -1; k <= 1; k++)
            strip(
              x + 0.024,
              0.08,
              z + k * 0.012,
              0.046,
              0.01,
              0.009,
              c,
              k * 0.34,
            )
        if (type === 'me')
          for (let k = 0; k < 3; k++)
            bead(x + k * 0.009, 0.103, z, 0.003, 0.002, 0.006, white, i)
      }
      ring(8, 0.082, (x, z, i, a) =>
        bead(
          x,
          0.111,
          z,
          0.028,
          0.007,
          0.012,
          i % 2 ? red : type === 'chan' ? lime : green,
          a,
        ),
      )
      if (type === 'rung' || type === 'luoi')
        disk(0.04, 0.03, 0.076, red, 0.09, 0.084)
    }
  }
  const result = new T.Mesh(mergeGeometries(bits), material)
  recipes.set(id, result)
  return result.clone()
}
