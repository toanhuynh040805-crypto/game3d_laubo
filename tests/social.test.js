import { test } from 'node:test'
import assert from 'node:assert/strict'
import { command } from '../rooms.mjs'
import { Shift } from '../src/game.js'
import { operate } from '../src/actions.js'
import { layoutOf, personality } from '../src/social.js'
function lobby(...ids) {
  let now = 1000000
  const first = command({ op: 'create', actor: ids[0], mode: 'normal' }, now)
  const players = [
    first,
    ...ids
      .slice(1)
      .map((actor) => command({ op: 'join', actor, code: first.code }, now)),
  ]
  const send = (i, op, cmd, ...args) =>
    command({ code: first.code, token: players[i].token, op, cmd, args }, now)
  send(0, 'start')
  return {
    send,
    play: (i, ...args) => send(i, 'play', ...args),
    wait: (ms) => (now += ms),
  }
}
test('Manager can renumber and close slots, cannot close occupied tables or duplicate numbers', () => {
  const { send, play } = lobby(7, 8)
  const draft = layoutOf({ s: send(0, 'poll').state })
  draft[0] = { number: 88, off: true }
  assert.equal(play(1, 'layout', draft).result.ok, false)
  assert.equal(play(0, 'layout', draft).result.ok, true)
  assert.equal(send(1, 'poll').state.tables[0].number, 88)
  draft[1].off = true
  assert.equal(play(0, 'layout', draft).result.ok, false)
  draft[1] = { number: 88, off: false }
  assert.equal(play(0, 'layout', draft).result.ok, false)
  const g = new Shift()
  g.reset(7, 'normal', 2, layoutOf({ s: send(0, 'poll').state }))
  g.spawn('T01')
  assert.equal(g.table('T01').party, 0)
})
test('Separate trays, NV16 packs before NV17 collects, release on disconnect', () => {
  const { send, play, wait } = lobby(8, 11, 16, 17)
  const r = send(0, 'poll').state.tables[1].request
  const order = ['order', 'T02', r.food, r.foodQty, r.drink, r.drinkQty]
  assert.equal(play(1, ...order).result.ok, false)
  assert.ok(play(0, 'menu', 'T02').result.ok)
  assert.ok(play(0, ...order).result.ok)
  assert.equal(play(0, ...order).result.ok, false)
  wait(21000)
  assert.equal(play(3, 'pickup', 'T02', 'drink').result.ok, false)
  assert.ok(play(2, 'pack', 'T02', r.drink).result.ok)
  assert.ok(play(3, 'pickup', 'T02', 'drink').result.ok)
  assert.ok(play(1, 'pickup', 'T02', 'food').result.ok)
  assert.equal(send(3, 'poll').state.carry.kind, 'drink')
  assert.equal(send(1, 'poll').state.carry.kind, 'food')
  assert.ok(play(3, 'deliver', 'T02').result.ok)
  send(1, 'leave')
  assert.equal(send(0, 'poll').state.tables[1].order.food.status, 'ready')
})
test('Personality, apologies, penalties and resolving only once', () => {
  assert.notEqual(personality(() => 0).trait, personality(() => 0.99).trait)
  for (const [key, valid, delta, reaction] of [
    ['check', false, 25, 'kneel'],
    ['sorry', true, 25, 'cheer'],
    ['kick', true, -50, 'recoil'],
    ['laugh', false, -25, 'recoil'],
  ]) {
    const g = new Shift()
    g.reset(8)
    g.advance(4)
    const t = g.table('T02')
    assert.equal(t.others.length, t.party - 1)
    Object.assign(t.person, { mistaken: !valid, humble: true, limit: 8 })
    g.advance(10)
    assert.equal(t.person.issue.valid, valid)
    operate(g, 'case', 'T02', key)
    operate(g, 'case', 'T02', key)
    assert.equal(g.s.personal[8], delta)
    assert.equal(t.person.reaction, reaction)
  }
})
test('Room keeps session after 95 seconds offline and syncs gestures', () => {
  const { send, play, wait } = lobby(7, 8)
  wait(95000)
  play(1, 'pose', 'jump')
  assert.equal(send(0, 'poll').state.poses[8].key, 'jump')
  assert.equal(play(1, 'pose', 'kick').result.ok, false)
})
import { tableName } from '../src/social.js'
test('Custom labels survive sync, normalization and a new shift without changing IDs', () => {
  const { send, play } = lobby(7, 8)
  const draft = layoutOf({ s: send(0, 'poll').state })
  assert.equal(draft[0].name, '1')
  draft[0].name = '  Hiên   trái  '
  draft[1].name = 'VIP 02'
  assert.ok(play(0, 'layout', draft).result.ok)
  const s = send(1, 'poll').state
  assert.equal(tableName(s.tables[0]), 'Hiên trái')
  assert.equal(tableName(s.tables[1]), 'VIP 02')
  assert.equal(s.tables[1].id, 'T02')
  for (const name of [
    '',
    'HIÊN TRÁI',
    'Hiên trái'.normalize('NFD'),
    '<svg>',
    'A'.repeat(25),
  ]) {
    draft[1].name = name
    assert.equal(play(0, 'layout', draft).result.ok, false)
    assert.equal(tableName(send(1, 'poll').state.tables[1]), 'VIP 02')
  }
  const g = new Shift()
  g.reset(7, 'normal', 42, layoutOf({ s }))
  assert.equal(tableName(g.table('T02')), 'VIP 02')
})
