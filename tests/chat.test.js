const { test } = require('node:test')
const assert = require('node:assert/strict')
const { isInventoryOverview, matchItems } = require('../controller/chat')

test('Chatbot recognizes inventory-wide stock questions in different word orders', () => {
  for (const question of [
    'Stok lab semuanya',
    'Stok semua lab TI',
    'Daftar seluruh alat yang tersedia',
    'Apa saja barang di semua lab?',
    'Alat apa saja yang tersedia?',
  ]) {
    assert.equal(isInventoryOverview(question), true, question)
  }
  assert.equal(isInventoryOverview('Semua pinjaman saya'), false)
})

test('Chatbot item lookup matches equipment code, brand, and category', () => {
  const rows = [
    {
      name: 'MikroTik hEX RB750Gr3',
      code: 'TI-RTR-01',
      brand_model: 'MikroTik',
      category: { name: 'Jaringan Komputer' },
    },
    {
      name: 'ESP32 DevKit V1 + Sensor Kit',
      code: 'IOT-ESP-12',
      brand_model: 'Espressif',
      category: { name: 'IoT & Embedded' },
    },
  ]
  assert.deepEqual(matchItems('TI-RTR-01', rows), [rows[0]])
  assert.deepEqual(matchItems('Ada router?', rows), [rows[0]])
  assert.deepEqual(matchItems('alat jaringan', rows), [rows[0]])
  assert.deepEqual(matchItems('stok esp32', rows), [rows[1]])
})
