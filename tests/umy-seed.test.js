const { test } = require('node:test')
const assert = require('node:assert/strict')
const { UMY_CATEGORIES, UMY_EQUIPMENTS } = require('../services/seedData')
const { publicUser } = require('../services/util')

test('Seed Lab Informatika UMY memiliki 6 kategori dan 12 peralatan', () => {
  assert.equal(UMY_CATEGORIES.length, 6)
  assert.equal(UMY_EQUIPMENTS.length, 12)
})

test('publicUser menyertakan faculty dan study_program', () => {
  const user = publicUser({
    id: 1,
    full_name: 'Raka',
    email: 'raka@umy.ac.id',
    nim_nip: '20240140115',
    phone_number: '081234',
    faculty: 'Fakultas Teknik',
    study_program: 'Teknologi Informasi',
    role: 'MAHASISWA',
    is_active: true,
    password_hash: 'rahasia',
  })
  assert.equal(user.faculty, 'Fakultas Teknik')
  assert.equal(user.study_program, 'Teknologi Informasi')
  assert.equal(user.password_hash, undefined)
})
