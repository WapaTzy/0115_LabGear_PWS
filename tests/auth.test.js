const { test } = require('node:test')
const assert = require('node:assert/strict')
const { account } = require('../controller/auth')

const validAccount = {
  full_name: 'Pengguna Lab',
  nim_nip: '20240140115',
  email: 'pengguna@umy.ac.id',
  password: 'password-lokal',
}

test('Registrasi publik hanya menghasilkan akun mahasiswa nonaktif', async () => {
  const user = await account(
    { ...validAccount, role: 'MAHASISWA', is_active: true },
    false,
  )
  assert.equal(user.role, 'MAHASISWA')
  assert.equal(user.is_active, false)
})

test('Akun laboran hanya dapat dibuat oleh administrator', async () => {
  await assert.rejects(
    account({ ...validAccount, role: 'LABORAN' }, false),
    (error) => error.status === 403,
  )
})
