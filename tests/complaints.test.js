import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scenario, lines, counterFor } from '../src/complaints.js'
import { resolveCase } from '../src/social.js'
import { counterTiming } from '../src/contact.js'
import { Shift } from '../src/game.js'
import { command } from '../rooms.mjs'
function setup() {
  const g = new Shift()
  g.reset(8)
  g.advance(4)
  return [g, g.table('T02').person]
}
test('No repeated jokes or strange requests until their pool runs out', () => {
  const deck = {}
  for (const kind of ['tease', 'odd']) {
    const texts = new Set()
    for (let i = 0; i < lines[kind].length; i++) {
      const [g, p] = setup()
      Object.assign(p, { mistaken: false, style: kind })
      p.issue = scenario(g.table('T02'), 8, () => 0, deck)
      texts.add(p.issue.text)
      assert.ok(p.issue.reply)
      assert.equal(resolveCase(g, 8, 'T02', 'respond').ok, true)
      assert.equal(p.reaction, 'cheer')
      assert.equal(g.s.personal[8], 25)
    }
    assert.equal(texts.size, lines[kind].length)
  }
})
test('Only valid complaints can lead to a physical response and the penalty applies once', () => {
  for (const [valid, roll, expected] of [
    [false, 0, null],
    [true, 0.99, null],
    [true, 0.1, 'push'],
    [true, 0.7, 'swat'],
  ]) {
    const [g, p] = setup()
    p.trait = 'Nóng tính'
    p.issue = { valid }
    resolveCase(g, 8, 'T02', 'slap', () => roll)
    assert.equal(p.counter, expected)
    assert.equal(g.s.poses[8].counter ?? null, expected)
    resolveCase(g, 8, 'T02', 'kick', () => 0)
    assert.equal(g.s.personal[8], -50)
    assert.equal(g.s.poses[8].key, 'slap')
  }
  assert.equal(
    counterFor({ trait: 'Kiên nhẫn', issue: { valid: true } }, () => 0.5),
    null,
  )
})
test('Guest pushes before staff staggers and both return to rest', () => {
  assert.equal(counterTiming(1, 'push').thrust, 0)
  assert.equal(counterTiming(2.19, 'push').thrust, 1)
  assert.equal(counterTiming(2.19, 'push').stagger, 0)
  assert.equal(counterTiming(2.55, 'push').stagger, 1)
  assert.equal(counterTiming(3.7, 'push').stagger, 0)
})
test('Co-op shares one outcome and rejects a second player resolving the same case', () => {
  const a = command({ op: 'create', actor: 7, mode: 'normal' }, 3000000)
  const b = command({ op: 'join', actor: 8, code: a.code }, 3000000)
  const call = (p, op, cmd, args) =>
    command({ code: a.code, token: p.token, op, cmd, args }, 3000000)
  call(a, 'start')
  const q = a.state.tables[1].request
  call(b, 'play', 'menu', ['T02'])
  call(b, 'play', 'order', ['T02', q.food, q.foodQty + 1, q.drink, q.drinkQty])
  const first = call(b, 'play', 'case', ['T02', 'punch'])
  const other = call(a, 'play', 'case', ['T02', 'kick'])
  assert.equal(other.result.message, 'Phản ánh đã đóng')
  assert.equal(
    other.state.poses[8].counter,
    first.state.tables[1].person.counter ?? undefined,
  )
  assert.deepEqual(other.state.personal, { 8: -50 })
})
