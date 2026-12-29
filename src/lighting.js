import * as T from 'three'
import { TABLES } from './layout.js'

// One baked light field for all furniture. R is warm light, G is floor occlusion.
function field() {
  const w = 512,
    h = 768,
    data = new Uint8Array(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const x = ((i % w) / w) * 24 - 13,
      y = (Math.floor(i / w) / h) * 39 - 6
    let light = 0.1,
      shade = 1
    for (const a of TABLES) {
      const dx = Math.abs(a.x - x),
        dy = Math.abs(a.y - y)
      if (dx > 4 || dy > 4) continue
      light += Math.exp(-0.57 * (dx * dx + dy * dy))
      const u = Math.max(0, dx - (a.rot ? 0.45 : a.seats === 8 ? 0.86 : 0.46)),
        v = Math.max(0, dy - (a.rot ? 0.85 : 0.52))
      shade *= 1 - 0.78 * Math.exp(-6 * (u * u + v * v))
    }
    data.set([Math.min(255, light * 202), shade * 255, 0, 255], i * 4)
  }
  const map = new T.DataTexture(data, w, h)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
function halo() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 1],
    [0.09, 0.8],
    [0.3, 0.24],
    [1, 0],
  ])
    g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
export function decorate(scene, root) {
  const tex = field(),
    glow = halo(),
    seen = new Set()
  scene.fog = new T.FogExp2(0x44323a, 0.022)
  root.traverse((o) => {
    const m = o.material
    if (!m?.isMeshStandardMaterial || seen.has(m)) return
    seen.add(m)
    const wood = /gỗ/i.test(m.name) && !m.map
    if (wood) m.roughness = 0.52
    if (/da NV/.test(m.name)) m.roughness = 0.69
    m.customProgramCacheKey = () => (wood ? 'oak' : 'light')
    m.onBeforeCompile = (s) => {
      s.uniforms.lampMap = { value: tex }
      s.vertexShader =
        'varying vec3 roomPos;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
   vec4 vRoom=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    vRoom=instanceMatrix*vRoom;
   #endif
   roomPos=(modelMatrix*vRoom).xyz;
   #include <project_vertex>`,
        )
      s.fragmentShader =
        'uniform sampler2D lampMap; varying vec3 roomPos;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
    vec2 bath=texture2D(lampMap,(vec2(roomPos.x,-roomPos.z)+vec2(13.,6.))/vec2(24.,39.)).rg;
    float pool=mix(bath.x,0.52,smoothstep(2.,4.,roomPos.y));
    float contact=mix(bath.y,1.,smoothstep(.06,.63,roomPos.y));
    outgoingLight*=contact*(vec3(.54,.54,.63)+vec3(1.13,.88,.52)*pool);
    ${
      wood
        ? `
    float u=roomPos.y*125.+roomPos.z*47.+1.8*sin(roomPos.x*4.+roomPos.z*3.);
    float grain=sin(u+1.5*sin(u*.45))*.09+sin(u*2.14)*.045;
    outgoingLight*=.84+grain;
    `
        : ''
    }
    #include <opaque_fragment>`,
        )
    }
  })
  const lights = new T.SpriteMaterial({
    map: glow,
    color: 0xffbb62,
    opacity: 0.74,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const copper = new T.MeshStandardMaterial({
    color: 0x773820,
    metalness: 0.35,
  })
  const shade = new T.MeshBasicMaterial({ color: 0xffcb78 })
  const lamp = new T.Group()
  for (const [radius, height, y, mat] of [
    [0.065, 1.48, 0.92, copper],
    [0.24, 0.32, 0, shade],
    [0.25, 0.05, 0.18, copper],
    [0.25, 0.05, -0.18, copper],
    [0.12, 0.1, -0.24, shade],
  ]) {
    let mesh = new T.Mesh(
      new T.CylinderGeometry(radius * 0.88, radius, height, 12),
      mat,
    )
    mesh.position.y = y
    lamp.add(mesh)
  }
  let aura = new T.Sprite(lights)
  aura.scale.setScalar(2.15)
  aura.position.y = -0.22
  lamp.add(aura)
  for (let x of [-2.35, 2.35])
    for (let y of [2.1, 5.1, 8.1, 11.1, 14.1, 17.1]) {
      const o = lamp.clone()
      o.position.set(x, 3.03, -y)
      scene.add(o)
    }
  const steam = []
  for (let i = 0; i < 20; i++) {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false }),
    )
    scene.add(s)
    steam.push(s)
  }
  const dusk = new T.Color(0xa67362),
    night = new T.Color(0x11172e)
  return (game, time) => {
    scene.background.copy(dusk).lerp(night, Math.min(1, game.time / 105))
    const hot = game.s.tables.filter(
      (a) => a.order?.food.status === 'delivered' && a.status !== 'dirty',
    )
    steam.forEach((s, i) => {
      const a = hot[Math.floor(i / 4)]
      s.visible = !!a
      if (!a) return
      const f = (time * 0.48 + i * 0.25) % 1
      s.position.set(
        a.x + 0.09 * Math.sin(i + time * 2),
        1 + f * 0.75,
        -a.y + 0.08 * Math.cos(i),
      )
      s.scale.set(0.32 + f * 0.4, 0.55 + f * 0.5, 1)
      s.material.opacity = 0.34 * Math.sin(f * Math.PI)
    })
  }
}

// A single draw call for the shopfronts across the street.
export function street(scene) {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 512
  const ctx = c.getContext('2d')
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const signs = [
    'CÀ PHÊ',
    'TIỆM HOA',
    'BÁNH MÌ',
    'SÁCH CŨ',
    'TRÀ ĐÀO',
    'TẠP HÓA',
    'CƠM TẤM',
    'NHÀ MAY',
  ]
  for (let i = 0; i < 16; i++) {
    const x = i * 128,
      y = 28 + ((i * 83) % 176)
    rect(
      ['#30313d', '#443849', '#283747', '#4b393a'][i % 4],
      x,
      y,
      127,
      510 - y,
    )
    rect('#191d2b', x - 2, y, 132, 7)
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 4; b++) {
        let v = y + 20 + b * 69
        if (v > 305) continue
        rect('#171e2d', x + 12 + a * 37, v, 28, 48)
        rect(
          (a + b * 3 + i) % 5 === 0 ? '#ffca78' : '#334252',
          x + 14 + a * 37,
          v + 3,
          23,
          40,
        )
        rect('#202635', x + 25 + a * 37, v, 2, 45)
        rect('#141728', x + 5, v + 46, 118, 5)
      }
    rect(['#82352c', '#195354', '#884624'][i % 3], x + 2, 368, 124, 35)
    ctx.fillStyle = '#ffdb97'
    ctx.textAlign = 'center'
    ctx.font = 'bold 17px sans-serif'
    ctx.fillText(signs[i % 8], x + 64, 391, 116)
    rect('#1c1c26', x + 6, 406, 115, 94)
    for (let j = 0; j < 4; j++)
      rect((i + j) % 3 ? '#634635' : '#f4a958', x + 12 + j * 27, 416, 24, 67)
    rect('#171524', x, 491, 128, 21)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  })
  for (const [x, z, r] of [
    [0, 17, Math.PI],
    [-25, -15, Math.PI / 2],
  ]) {
    let front = new T.Mesh(new T.PlaneGeometry(76, 19), mat)
    front.position.set(x, 9.3, z)
    front.rotation.y = r
    scene.add(front)
  }
}
