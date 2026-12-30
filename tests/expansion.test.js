import { operate } from '../src/actions.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Shift } from '../src/game.js'
import { command } from '../rooms.mjs'
import { buy, profit, answer } from '../src/business.js'

test('Rain transfers the existing order, tray and NPC without double payment', () => {
  const g = new Shift()
  g.reset(7)
  g.s.plan = []
  g.s.minute = 52
  g.spawn('T25')
  g.advance(4)
  const t = g.table('T25'),
    r = t.request
  assert.ok(operate(g, 'menu', t.id).ok)
  assert.ok(g.order(t.id, r.food, r.foodQty, r.drink, r.drinkQty).ok)
  const ticket = t.order.id
  g.advance(18)
  assert.ok(g.pickup('T25', 'food').ok)
  assert.ok(g.assign('T25', 'drink').ok)
  g.advance(1)
  const id = g.s.carry.table
  assert.notEqual(id, 'T25')
  assert.equal(g.s.assignments[0].table, id)
  assert.equal(g.table(id).order.id, ticket)
  assert.equal(t.status, 'empty')
  assert.ok(g.deliver(id).ok)
  g.advance(32)
  g.advance(19)
  assert.ok(g.requestPayment(id, 'cash').ok)
  assert.ok(g.confirmPayment(id).ok)
  assert.ok(!g.confirmPayment(id).ok)
  assert.equal(g.s.stats.completed, 1)
})
test('Training cap, optional hires, purchases and conversation cannot be repeated for free', () => {
  const g = new Shift()
  g.reset(7)
  g.advance(4)
  const s = g.s,
    initial = profit(s)
  assert.equal(buy(s, 'hire', 13), true)
  assert.equal(buy(s, 'hire', 13), false)
  for (let i = 0; i < 3; i++) assert.ok(buy(s, 'train', 13))
  assert.equal(buy(s, 'train', 13), false)
  buy(s, 'food')
  assert.equal(profit(s), initial - 65000 - 120000 - 225000)
  answer(g, g.table('T02'), true)
  answer(g, g.table('T02'), true)
  assert.equal(s.stats.score, 15)
  assert.deepEqual(new Shift(g.snapshot()).s.biz, s.biz)
})
test('Room ownership, unique actors, capacity and duplicate jobs', () => {
  const at = 3000
  const host = command({ op: 'create', mode: 'easy', actor: 7 }, at)
  const join = () => command({ op: 'join', code: host.code, actor: 7 }, at)
  const guest = join()
  assert.notEqual(guest.actor, host.actor)
  join()
  join()
  assert.throws(join)
  const call = (who, op, time = at) =>
    command(
      { op, code: host.code, token: who.token, table: 'T02', type: 'order' },
      time,
    )
  assert.throws(() => call(guest, 'start'))
  call(host, 'start')
  assert.equal(call(guest, 'job').result.ok, true)
  assert.equal(call(host, 'job').result.ok, false)
  assert.equal(call(host, 'poll', at + 15000).state.tables[1].status, 'ordered')
  call(host, 'leave', at + 16000)
  assert.equal(call(guest, 'poll', at + 16000).host, true)
})

import { freshBook, openDay, settle } from '../src/career.js'
test('Completed shifts carry cash, inventory and training forward exactly once', () => {
  const book = freshBook(),
    g = new Shift()
  g.reset(7)
  openDay(g.s, book)
  buy(g.s, 'food')
  buy(g.s, 'train', 7)
  buy(g.s, 'hire', 13)
  assert.equal(settle(g.s, book), book)
  g.s.ended = true
  const next = settle(g.s, book)
  assert.equal(next.cash, book.cash + profit(g.s))
  assert.equal(settle(g.s, next), next)
  g.reset(8)
  openDay(g.s, next)
  assert.equal(g.s.day, 2)
  assert.equal(g.s.biz.food, 15)
  assert.equal(g.s.biz.levels[7], 1)
  assert.equal(g.s.biz.purchases, 0)
  assert.deepEqual(g.s.biz.hires, [])
})
test('Shared movement is speed limited, visible to teammate and stops on disconnect', () => {
  const host = command({ op: 'create', mode: 'normal', actor: 7 }, 500)
  const join = command({ op: 'join', code: host.code, actor: 8 }, 501)
  const request = (p, op, now, move) =>
    command({ code: p.code, token: p.token, op, move }, now)
  const start = request(host, 'start', 510, [0, -200]).state.staffHome[7][1]
  const moved = request(join, 'poll', 710).state.staffHome[7][1]
  assert.ok(Math.abs(start - moved - 0.7) < 0.001)
  const stopped = request(join, 'poll', 2510).state.staffHome[7][1]
  assert.equal(request(join, 'poll', 3510).state.staffHome[7][1], stopped)
  assert.equal(request(join, 'poll', 3610).state.motion[7].walking, false)
})
