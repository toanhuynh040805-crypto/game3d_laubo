import { armRig, director } from './contact.js'
import { pose, react, signs } from './gestures.js'
import { shower, guestFace, finishModel } from './life.js'
import { decorate, street } from './lighting.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { gunzipSync } from 'fflate'
import { ROSTER } from './roster.js'
import { tailor, uniform, footShadow } from './character.js'

export async function load(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const camera = new T.PerspectiveCamera(56, 1, 0.04, 65),
    scene = new T.Scene(),
    studio = new T.Scene()
  const badge = signs(scene)
  scene.background = new T.Color(0x242239)
  for (const s of [scene, studio]) {
    s.add(new T.HemisphereLight(0xffedde, 0x94859b, 1.52))
    let light = new T.DirectionalLight(0xffeddb, 1.85)
    light.position.set(4, 7, 4)
    s.add(light)
    const rim = new T.DirectionalLight(0xffcc85, 1.6)
    rim.position.set(-3, 3, -4)
    s.add(rim)
  }
  studio.add(new T.HemisphereLight(0xfff5e9, 0xffcca2, 1.6))
  let low = false
  function resize() {
    renderer.setPixelRatio(
      Math.min(
        low ? 0.85 : 1.6,
        devicePixelRatio,
        Math.sqrt(1500000 / (innerWidth * innerHeight)),
      ),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', resize)
  const dir = './public/assets/',
    manifest = await (await fetch(dir + 'world-v06.manifest.json')).json()
  const bytes = new Uint8Array(manifest.compressedBytes)
  let offset = 0
  for (let i = 0; i < manifest.chunks.length; i += 5) {
    for (const part of await Promise.all(
      manifest.chunks
        .slice(i, i + 5)
        .map(
          async (c) =>
            new Uint8Array(await (await fetch(dir + c.file)).arrayBuffer()),
        ),
    )) {
      bytes.set(part, offset)
      offset += part.length
    }
    document.querySelector('#loading').textContent =
      'Đang dựng quán · ' + Math.round((offset / bytes.length) * 100) + '%'
  }
  const root = (await new GLTFLoader().parseAsync(gunzipSync(bytes).buffer, ''))
    .scene
  scene.add(root)
  root.updateMatrixWorld()
  const crew = {},
    guests = {},
    settings = {},
    fans = []
  root.traverse((o) => {
    const u = o.userData,
      n = u.name || o.name
    if (n.includes('hotpot and settings')) settings[n.slice(0, 3)] = o
    if (u.gameplay_type === 'Staff') crew[u.staff_id] = o
    if (u.role === 'customer') {
      const id = n.match(/T\d+/)?.[0]
      ;(guests[id] ??= []).push(o)
    }
    if (n.startsWith('Fan rotor')) fans.push(o)
    if (o.isMesh && o.material.isMeshStandardMaterial) {
      const m = o.material
      m.metalness *= 0.3
    }
  })
  const staged = director(guests)
  const rain = shower(scene),
    expressions = new Map()
  for (const group of Object.values(guests))
    for (const o of group) expressions.set(o, guestFace(o))
  street(scene)
  const updateLight = decorate(scene, root)
  const shadow = footShadow()
  // Render identical seats in batches, preserving the mirrored parent transform.
  const groups = new Map()
  root.traverse((o) => {
    if (!o.isMesh || !o.name.includes('_Seat_')) return
    const k = o.geometry.uuid + o.material.uuid
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(o)
  })
  for (const batch of groups.values()) {
    if (batch.length < 2 || batch.some((o) => o.parent !== batch[0].parent))
      continue
    const first = batch[0],
      inst = new T.InstancedMesh(first.geometry, first.material, batch.length)
    first.parent.add(inst)
    batch.forEach((o, i) => {
      inst.setMatrixAt(i, o.matrix)
      o.visible = false
    })
  }
  const models = ROSTER.map((r) => {
    const body = crew[r.id]
    tailor(body, r)
    uniform(body, r)
    body.add(shadow.clone())
    return {
      body,
      rig: armRig(body, r.id),
      swing: finishModel(body, r.id),
      ...r,
    }
  })
  const preview = models.map((m) => {
    let o = m.body.clone()
    studio.add(o)
    o.position.set(0, 0, 0)
    return o
  })
  const marker = new T.Mesh(
    new T.OctahedronGeometry(0.18),
    new T.MeshBasicMaterial({
      color: 0xffba32,
      depthTest: false,
      transparent: true,
    }),
  )
  marker.renderOrder = 100
  scene.add(marker)
  const tray = new T.Group()
  scene.add(tray)
  function disk(r, h, y, color) {
    let o = new T.Mesh(
      new T.CylinderGeometry(r, r * 0.88, h, 24),
      new T.MeshStandardMaterial({ color }),
    )
    o.position.y = y
    tray.add(o)
    return o
  }
  disk(0.29, 0.035, 0, 0x653821)
  const pot = disk(0.2, 0.16, 0.1, 0xd0bd99)
  const soup = disk(0.185, 0.012, 0.18, 0xc34918)
  const cups = [0, 1, 2, 3].map((i) => {
    let m = disk(0.065, 0.19, 0.11, 0x91cac7)
    m.position.set(
      ((i % 2) - 0.5) * 0.18,
      0.11,
      (Math.floor(i / 2) - 0.5) * 0.18,
    )
    return m
  })
  function animate(obj, t, id, moving) {
    const phase = t * 11 + id
    obj.traverse((o) => {
      if (o.userData.blink)
        o.scale.y = Math.max(
          0.07,
          Math.min(1, Math.abs(((t + id * 0.63) % 3.7) - 1.8) * 15),
        )
      if (o.userData.anatomical_head)
        o.rotation.set(
          0.035 * Math.cos(t * 2),
          0.105 * Math.sin(t + id),
          0.018 * Math.sin(t),
        )
      if (o.name.includes('chân'))
        o.rotation.x = moving
          ? Math.sin(phase) * (o.name.endsWith('L') ? 1 : -1) * 0.45
          : 0
    })
  }
  // Capture a defocused view of the actual room once for the character stage.
  camera.position.set(0, 1.45, 1.5)
  camera.lookAt(0, 2.3, -10)
  renderer.render(scene, camera)
  const back = document.createElement('canvas')
  back.width = 640
  back.height = 360
  back.getContext('2d').drawImage(canvas, 0, 0, 640, 360)
  document.body.style.setProperty(
    '--room',
    'url(' + back.toDataURL('image/jpeg', 0.85) + ')',
  )

  return {
    quality() {
      low = !low
      resize()
      return low
    },
    show(index, angle, close, t) {
      preview.forEach((o, i) => (o.visible = i === index))
      const o = preview[index],
        h = models[index].height
      staged.clear()
      models[index].rig.reset()
      models[index].swing(t, false)
      animate(o, t, index, false)
      o.rotation.set(0, Math.PI + angle, 0)
      const portrait = innerWidth < innerHeight,
        depth = ((close ? 0.54 : 1.93) * (portrait ? 2.05 : 1.26) * h) / 1.8
      camera.position.set(0, close ? h * 0.927 : h * 0.51, depth)
      camera.rotation.set(0, 0, 0)
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : innerWidth * 0.22,
        portrait ? innerHeight * 0.135 : 0,
        innerWidth,
        innerHeight,
      )
      renderer.render(studio, camera)
    },
    draw(game, pos, yaw, pitch, heading, moving, target, t) {
      camera.clearViewOffset()
      updateLight(game, t)
      rain(game.s.biz.rain, t)
      staged.begin()
      const reacting = new Map(),
        impacts = new Set()
      for (const m of models) {
        m.rig.reset()
        const me = m.id === game.player.id,
          p = me
            ? { x: pos[0], y: pos[1], yaw: heading }
            : game.staffPosition(m.id)
        const walking = me
          ? moving
          : game.s.motion?.[m.id]?.walking ||
            game.s.assignments.some((a) => a.npc === m.id)
        m.body.position.set(
          p.x,
          0.03 + (walking ? 0.032 * Math.abs(Math.sin(t * 11 + m.id)) : 0),
          -p.y,
        )
        m.body.rotation.set(0, -p.yaw, 0)
        m.body.visible =
          me || ![13, 14, 15].includes(m.id) || game.s.biz.hires.includes(m.id)

        animate(m.body, t, m.id, walking)
        const action = game.s.poses?.[m.id],
          targetTable = game.table(action?.table)
        if (targetTable && game.time - action.start < 2)
          m.body.rotation.y = -Math.atan2(
            targetTable.x - p.x,
            targetTable.y - p.y,
          )
        const clip = staged.play(m, action, targetTable, game.time, t, me)
        if (clip) {
          reacting.set(clip.guest, clip)
          impacts.add(targetTable.id)
        } else pose(m, action, game.time, t, walking)
      }
      for (const table of game.s.tables) {
        badge(table, pos, impacts.has(table.id))
        const plates = settings[table.id]
        if (plates) {
          plates.visible = table.order?.food.status === 'delivered'
          plates.scale.setScalar(1)
        }
        const group = guests[table.id] || []
        group.forEach((o, i) => {
          const guest = i ? table.others?.[i - 1] : table.person
          react(o, guest?.strike ? null : guest, game.time)
          const clip = reacting.get(o)
          const recoil = clip ? staged.response(clip) : 0
          o.visible = i < table.party
          if (o.visible) expressions.get(o)(t, table, guest, recoil)
          if (o.visible)
            o.scale.setScalar(table.status === 'arriving' ? 0.001 : 1)
        })
      }
      for (const fan of fans) fan.rotation.y = t * 3
      const [x, y] = pos
      if (
        !(game.time - game.s.poses?.[game.player.id]?.start < 2) &&
        !staged.focus &&
        !moving &&
        target &&
        Math.hypot(x - target.x, y - target.y) < 1.7
      ) {
        crew[game.player.id].rotation.set(
          0,
          -Math.atan2(target.x - x, target.y - y),
          0,
        )
      }
      tray.visible = !!game.s.carry && !staged.focus
      if (tray.visible) {
        pot.visible = soup.visible = game.s.carry.kind === 'food'
        cups.forEach(
          (c, i) => (c.visible = !pot.visible && i < game.s.carry.qty),
        )
        heading = -crew[game.player.id].rotation.y
        tray.rotation.y = -heading
        tray.position.set(
          x + 0.48 * Math.sin(heading),
          game.player.height * 0.57,
          -y - 0.48 * Math.cos(heading),
        )
      }
      marker.visible = !!target && !staged.focus
      if (target) {
        marker.position.set(target.x, 1.65 + Math.sin(t * 3) * 0.1, -target.y)
        marker.rotation.y = t * 2
      }
      const d = innerWidth < innerHeight ? 2.8 : 2.65
      camera.position.set(
        x - d * Math.sin(yaw),
        2.24 + pitch,
        -y + d * Math.cos(yaw),
      )
      camera.lookAt(x + Math.sin(yaw) * 1.1, 0.96, -y - Math.cos(yaw) * 1.1)
      staged.cameraShot(camera)
      document.getElementById('hud').classList.toggle('closeup', !!staged.focus)
      if (staged.focus?.sec >= 1.04) {
        const line = {
          punch: 'Sao lại đánh tôi?',
          kick: 'Đau quá! Gọi quản lý đi!',
          head: 'Trời ơi! Anh chị làm gì vậy?',
          slap: 'Tôi sẽ phản ánh với quán!',
        }
        document.getElementById('tip').textContent =
          staged.focus.counter && staged.focus.sec >= 2.19
            ? (staged.focus.counter === 'push'
                ? 'Khách đẩy bạn lùi lại!'
                : 'Khách gạt tay bạn ra!') + '  ·  −50 ★'
            : 'Khách · “' + line[staged.focus.key] + '”  −50 ★'
      }
      renderer.render(scene, camera)
    },
  }
}
