const { test } = require('node:test')
const assert = require('node:assert/strict')
const { num, str, secret, hash } = require('../services/util')
test('Jumlah harus bilangan bulat positif', () => {
  for (const value of [0, -3, '3', 1.2, null]) assert.throws(() => num(value))
  assert.equal(num(3), 3)
})
test('Teks kosong ditolak', () => {
  assert.throws(() => str(' '))
  assert.equal(str('  alat '), 'alat')
})
test('Kunci berbeda dan hash konsisten', () => {
  const a = secret()
  assert.notEqual(a, secret())
  assert.equal(hash(a), hash(a))
})
