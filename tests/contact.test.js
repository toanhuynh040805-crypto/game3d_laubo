import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { closestSeat, timing, armRig, reach } from '../src/contact.js'
import { ROSTER } from '../src/roster.js'
import { strikes } from '../src/social.js'
test('Choose nearest occupied seat even under mirrored room coordinates', () => {
  const room = new T.Group()
  room.scale.x = -1
  for (const x of [-2, -3, -4]) {
    const seat = new T.Group()
    seat.position.x = x
    room.add(seat)
  }
  assert.equal(
    closestSeat(room.children, 2, new T.Vector3(4, 0, 0)),
    room.children[1],
  )
})
test('Recoil begins after contact, then fades', () => {
  assert.equal(timing(0.92).recoil, 0)
  assert.equal(timing(1.02).hit, 1)
  assert.equal(timing(1.21).recoil, 1)
  assert.equal(timing(2.31).recoil, 0)
})
test('Contact heights match seated guests across the roster', () => {
  for (const { id, height } of ROSTER) {
    const body = new T.Group(),
      leg = new T.Group()
    leg.name = 'chân L'
    leg.position.set(-0.093, 0.95, 0)
    body.add(leg)
    const rig = armRig(body, id)
    for (const key of strikes) {
      const { contact } = reach({ body, height, rig }, key)
      assert.ok(
        Math.abs(contact.y + 0.03 - (key === 'kick' ? 0.87 : 1.13)) < 0.062,
        id + ' ' + key + ' ' + contact.y,
      )
      assert.ok(contact.z < -0.27)
    }
  }
})
