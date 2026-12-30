import * as T from 'three'
import { strikes } from './social.js'
const V = T.Vector3,
  X = new V(1, 0, 0),
  Y = new V(0, 1, 0)
const ease = (a, b, x) => T.MathUtils.smoothstep(x, a, b)
const rotation = (axis, r) => new T.Quaternion().setFromAxisAngle(axis, r)
const point = (v, p, q) => v.clone().sub(p).applyQuaternion(q).add(p)
const hip = new V(0, 0.95, 0)
export const duration = 2.35
// Bind points in the staff GLB's local frame. Staff with a tablet have bent elbows.
export function armRig(body, id) {
  const width =
    Math.abs(body.children.find((o) => o.name.includes('chân')).position.x) /
    0.093
  const hold = [8, 9, 10, 17].includes(id)
  const shoulder = new V(0.196 * width, 1.41, 0),
    elbow = new V(0.26 * width, 1.18, -0.021)
  const wrist = new V(
    (hold ? 0.16 : 0.275) * width,
    hold ? 1.18 : 0.98,
    hold ? -0.245 : -0.04,
  )
  const lower = wrist.clone().sub(elbow)
  const straighten = new T.Quaternion().setFromUnitVectors(
    lower.normalize(),
    new V(0, -1, 0),
  )
  const parts = []
  body.traverse((o) => {
    if (
      !o.isMesh ||
      !(o.parent.userData.name || o.parent.name).includes('đồng phục')
    )
      return
    const pos = o.geometry.attributes.position,
      vertices = [],
      skin = o.material.name.includes('da NV')
    for (let i = 0; i < pos.count; i++) {
      const v = new V().fromBufferAttribute(pos, i)
      if (v.x <= 0 || v.y > 1.5) continue
      if (skin && v.y < 1.25) vertices.push([i, v, true, 1])
      else if (v.x > 0.145 * width && v.y > 1.1 && v.z > -0.109)
        vertices.push([i, v, false, ease(0.145, 0.196, v.x / width)])
    }
    if (vertices.length) parts.push({ pos, vertices })
  })
  // Fold the lower leg around the knee before extension, leaving the planted leg still.
  const leg = body.children.find(
    (o) => o.name.includes('chân') && o.name.endsWith('L'),
  )
  let shin,
    folded = false
  function bendKnee(angle) {
    if (!shin) {
      shin = []
      leg.traverse((o) => {
        if (!o.isMesh) return
        const pos = o.geometry.attributes.position,
          vs = []
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i)
          if (y < -0.37)
            vs.push([i, y + 0.435, pos.getZ(i), ease(0.37, 0.51, -y)])
        }
        shin.push({ pos, vs })
      })
    }
    for (const { pos, vs } of shin) {
      for (const [i, y, z, w] of vs) {
        const a = angle * w
        pos.setY(i, y * Math.cos(a) - z * Math.sin(a) - 0.435)
        pos.setZ(i, y * Math.sin(a) + z * Math.cos(a))
      }
      pos.needsUpdate = true
    }
    folded = !!angle
  }
  let active = false
  function apply(angle, sweep, bend, weight) {
    const upper = rotation(Y, sweep).multiply(rotation(X, angle))
    const fore = rotation(X, bend).multiply(
      new T.Quaternion().slerp(straighten, weight),
    )
    const tmp = new V()
    for (const { pos, vertices } of parts) {
      for (const [i, v, low, w] of vertices) {
        tmp.copy(v)
        if (low) tmp.sub(elbow).applyQuaternion(fore).add(elbow)
        tmp
          .sub(shoulder)
          .applyQuaternion(upper)
          .add(shoulder)
          .lerp(v, 1 - w)
        pos.setXYZ(i, tmp.x, tmp.y, tmp.z)
      }
      pos.needsUpdate = true
    }
    active = !!weight
    return point(point(wrist, elbow, fore), shoulder, upper)
  }
  return {
    apply,
    bendKnee,
    reset() {
      if (folded) bendKnee(0)
      if (active) apply(0, 0, 0, 0)
    },
  }
}
export function timing(sec) {
  const wind = ease(0.34, 0.76, sec) * (1 - ease(0.76, 1.02, sec))
  const hit = ease(0.76, 1.02, sec) * (1 - ease(1.12, 1.65, sec))
  const step = ease(0, 0.69, sec) * (1 - ease(1.68, duration, sec))
  const recoil = ease(1.02, 1.21, sec) * (1 - ease(1.29, 2.2, sec))
  return { wind, hit, step, recoil }
}
export function closestSeat(group, count, origin) {
  let best,
    dist = Infinity
  for (const o of group.slice(0, count)) {
    const d = o.getWorldPosition(new V()).distanceToSquared(origin)
    if (d < dist) {
      dist = d
      best = o
    }
  }
  return best
}
// Pose at full extension determines the distance to the seated guest.
export function reach(model, key) {
  const s = model.height / 1.8
  const kick = key === 'kick',
    head = key === 'head'
  const lean = head
    ? -Math.acos(T.MathUtils.clamp(((1.14 - 0.03) / s - 0.95) / 0.69, -1, 1)) +
      0.16
    : kick
      ? 0.09
      : -0.12
  let tip, angle
  if (head) tip = new V(0, 1.66, -0.115)
  else if (kick) {
    const joint = model.body.children.find(
      (o) => o.name.includes('chân') && o.name.endsWith('L'),
    ).position
    angle =
      Math.acos(T.MathUtils.clamp((0.95 - (0.87 - 0.03) / s) / 0.882, -1, 1)) -
      0.065 -
      lean
    tip = new V(0, -0.882, -0.055).applyAxisAngle(X, angle).add(joint)
  } else {
    const desired = (1.13 - 0.03) / s
    angle =
      Math.acos(T.MathUtils.clamp((1.41 - desired) / 0.46, -0.98, 0.98)) - lean
    tip = model.rig.apply(angle, 0.25, 0, 1)
  }
  const contact = point(tip, hip, rotation(X, lean)).multiplyScalar(s)
  return { lean, angle, contact, gap: head ? 0.1 : kick ? 0.19 : 0.139 }
}

export function counterTiming(sec, kind) {
  if (!kind) return { clock: sec, ready: 0, thrust: 0, stagger: 0 }
  // Insert a beat between the first recoil and the return to the aisle.
  const clock = sec < 1.64 ? sec : Math.max(1.64, sec - 1.48)
  const ready = ease(1.35, 1.97, sec) * (1 - ease(2.93, 3.18, sec))
  const thrust = ease(1.89, 2.19, sec) * (1 - ease(2.25, 2.62, sec))
  const stagger = ease(2.19, 2.52, sec) * (1 - ease(2.67, 3.18, sec))
  return { clock, ready, thrust, stagger }
}
// The seated GLB has one merged mesh. Weight the sleeve and forearm around
// their bind segment, excluding the torso and face even for mirrored seats.
function guestArms(guest) {
  const parts = []
  guest.traverse((o) => {
    if (!o.isMesh || !/^Áo khách|^Da nhân vật/.test(o.material.name)) return
    const skin = o.material.name.startsWith('Da'),
      pos = o.geometry.attributes.position,
      vs = []
    for (let i = 0; i < pos.count; i++) {
      const v = new V().fromBufferAttribute(pos, i),
        side = Math.sign(v.x)
      if (v.y > 0.94 || v.y < 0.6 || !side) continue
      const shoulder = new V(side * 0.165, 0.89, 0)
      const elbow = new V(side * 0.19, 0.67, -0.15)
      const bone = new T.Line3(shoulder, elbow)
      if (
        !skin &&
        bone.closestPointToPoint(v, true, new V()).distanceTo(v) > 0.056
      )
        continue
      vs.push({ i, v, side, shoulder, elbow: skin ? elbow : null })
    }
    if (vs.length) parts.push({ pos, vs })
  })
  const temp = new V()
  return (kind, amount) => {
    for (const { pos, vs } of parts) {
      for (const { i, v, side, shoulder, elbow } of vs) {
        const a = kind === 'push' ? amount : side === 1 ? amount : 0
        temp.copy(v)
        if (elbow)
          temp
            .sub(elbow)
            .applyAxisAngle(X, -0.85 * a)
            .add(elbow)
        temp.sub(shoulder).applyAxisAngle(X, 1.23 * a)
        if (kind === 'swat') temp.applyAxisAngle(Y, 0.45 * a)
        temp.add(shoulder)
        pos.setXYZ(i, temp.x, temp.y, temp.z)
      }
      pos.needsUpdate = true
    }
  }
}
function place(model, clip, sec) {
  const { body, rig } = model,
    { key, plan, seat, origin, yaw } = clip
  const { clock, ready, stagger } = counterTiming(sec, clip.counter)
  const { wind, hit, step } = timing(clock)
  const kick = key === 'kick',
    head = key === 'head',
    slap = key === 'slap'
  const lean = plan.lean * hit + 0.1 * wind + 0.34 * stagger
  const tilt = rotation(X, lean)
  const turn = rotation(Y, yaw)
  const pivot = hip.clone().multiplyScalar(model.height / 1.8)
  const forward = new V(0, 0, -1).applyQuaternion(turn)
  const end = seat.clone().addScaledVector(forward, -plan.gap)
  end.sub(plan.contact.clone().setY(0).applyQuaternion(turn))
  end.y = 0.03
  body.position
    .copy(origin)
    .lerp(end, step)
    .addScaledVector(forward, -0.12 * step * (1 - hit) - 0.07 * wind)
  if (ready) {
    const stance = seat
      .clone()
      .addScaledVector(
        forward,
        -0.56 - (clip.counter === 'push' ? 0.56 : 0.32) * stagger,
      )
    stance.y = 0.03
    body.position.lerp(stance, ready)
  }
  body.position.add(
    pivot.clone().sub(pivot.applyQuaternion(tilt)).applyQuaternion(turn),
  )
  body.quaternion.copy(turn).multiply(tilt)
  if (clip.counter === 'swat') body.rotateZ(0.18 * stagger)
  const stride =
    0.22 * stagger * Math.sin((sec - 2.19) * 18) +
    0.36 * Math.sin(sec * 15) * step * (1 - step) * 4
  for (const leg of body.children.filter((o) => o.name.includes('chân'))) {
    const left = leg.name.endsWith('L')
    leg.rotation.x =
      kick && left
        ? plan.angle * hit + 0.82 * wind + 0.36 * step * (1 - hit)
        : -lean + (left ? stride : -stride)
  }
  if (kick) rig.bendKnee(-1.45 * wind - 0.72 * step * (1 - hit))
  if (!kick && !head)
    rig.apply(
      plan.angle * hit + (slap ? 0.9 : 0.25) * wind,
      0.25 * hit - (slap ? 1.28 : 0.28) * wind,
      (slap ? 0.28 : 1.65) * wind,
      step,
    )
}
export function director(guests) {
  const clips = new Map(),
    rests = new WeakMap()
  let focus
  function begin() {
    focus = null
    for (const clip of clips.values()) {
      if (clip.raised) {
        clip.arms(clip.counter, 0)
        clip.raised = false
      }
      const o = clip.guest,
        r = rests.get(o)
      o.position.copy(r.pos)
      o.quaternion.copy(r.q)
    }
  }
  function play(model, action, table, time, now, me) {
    let clip = clips.get(model.id)
    if (
      !action ||
      !strikes.includes(action.key) ||
      !table?.party ||
      table.person?.at !== action.start
    ) {
      clips.delete(model.id)
      return
    }
    if (clip?.action !== action.start) {
      if (time - action.start > duration) return
      const origin = model.body.position.clone()
      origin.y = 0.03
      if (action.origin) origin.set(action.origin[0], 0.03, -action.origin[1])
      const guest = closestSeat(guests[table.id] || [], table.party, origin)
      if (!guest) return
      const seat = guest.getWorldPosition(new V()),
        diff = origin.clone().sub(seat),
        yaw = Math.atan2(diff.x, diff.z)
      if (!rests.has(guest))
        rests.set(guest, {
          pos: guest.position.clone(),
          q: guest.quaternion.clone(),
        })
      clip = {
        actor: model.id,
        action: action.start,
        guest,
        seat,
        origin,
        yaw,
        key: action.key,
        counter: action.counter,
        arms: action.counter ? guestArms(guest) : null,
        plan: reach(model, action.key),
        last: now,
        sec: 0,
      }
      clips.set(model.id, clip)
    }
    clip.sec += Math.min(0.095, now - clip.last)
    clip.last = now
    if (counterTiming(clip.sec, clip.counter).clock >= duration) return
    place(model, clip, clip.sec)
    if (me) focus = clip
    return clip
  }
  function response(clip) {
    const { guest: o, sec, key, yaw } = clip,
      r = rests.get(o)
    const { clock, ready, thrust } = counterTiming(sec, clip.counter)
    if (thrust) {
      clip.arms(clip.counter, thrust)
      clip.raised = true
    }
    const { step } = timing(clock)
    const recoil = timing(sec).recoil * (1 - ready)
    const side =
      key === 'slap'
        ? 1
        : key === 'head'
          ? 0.44 * Math.sin((sec - 1.02) * 14)
          : -0.24
    const fold =
      key === 'kick'
        ? 0.68 * ease(1.35, 1.75, sec) * (1 - ease(1.75, 2.2, sec))
        : 0
    // Parent mirrors X. Rotate around seat height, keeping the pelvis on the chair.
    const q = rotation(Y, Math.PI - yaw)
    o.quaternion
      .copy(r.q)
      .slerp(q, step)
      .multiply(
        rotation(
          X,
          (key === 'kick' ? 0.37 : 0.48) * recoil -
            fold * (1 - ready) -
            0.13 * thrust,
        ),
      )
      .multiply(rotation(new V(0, 0, 1), side * 0.42 * recoil))
    const pivot = new V(0, 0.49, 0)
    o.position.copy(r.pos).add(pivot).sub(pivot.applyQuaternion(o.quaternion))
    return recoil
  }
  function cameraShot(camera) {
    if (!focus) return
    const { seat, yaw, sec } = focus
    const { clock, stagger } = counterTiming(sec, focus.counter)
    const { step } = timing(clock),
      recoil = timing(sec).recoil + stagger
    const center = seat
      .clone()
      .add(
        new V(0, 1.09, focus.key === 'kick' ? 0.6 : 0.33).applyAxisAngle(
          Y,
          yaw,
        ),
      )
    const offset = new V(1.77, 0.64, 0.82).applyAxisAngle(Y, yaw)
    if (camera.aspect < 1) offset.multiplyScalar(1.34)
    const cam = camera.clone()
    cam.position.copy(center).add(offset)
    center.y += 0.04 * recoil
    cam.lookAt(center)
    camera.position.lerp(cam.position, step)
    camera.quaternion.slerp(cam.quaternion, step)
  }
  return {
    begin,
    play,
    response,
    cameraShot,
    clear() {
      begin()
      clips.clear()
    },
    get focus() {
      return focus
    },
  }
}
