const { db, User, Category, Equipment } = require('../models')
const bcrypt = require('bcrypt')
const fs = require('node:fs')
async function init() {
  const password = process.env.DEMO_PASSWORD
  if (
    process.env.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST)
  )
    throw Error('Data simulasi hanya untuk PostgreSQL lokal.')
  if (!password || password.length < 12)
    throw Error('DEMO_PASSWORD minimal 12 karakter.')
  const password_hash = await bcrypt.hash(password, 12)
  await db.transaction(async (transaction) => {
    await db.query(fs.readFileSync('migrations/001_labgear.sql', 'utf8'), {
      transaction,
    })
    for (const role of ['LABORAN', 'MAHASISWA']) {
      const email = role.toLowerCase() + '@labgear.test'
      await User.findOrCreate({
        transaction,
        where: { email },
        defaults: {
          full_name: 'Demo ' + role,
          nim_nip: 'DEMO-' + role,
          role,
          password_hash,
          is_active: true,
        },
      })
    }
    for (const [category, code, name, total] of [
      ['Jaringan', 'NET-01', 'Router MikroTik', 3],
      ['Jaringan', 'NET-02', 'LAN Tester', 2],
      ['Mikrokontroler', 'IOT-01', 'Arduino Uno', 5],
    ]) {
      const [cat] = await Category.findOrCreate({
        transaction,
        where: { name: category },
        defaults: { lab_location: 'Lab Informatika • Simulasi' },
      })
      await Equipment.findOrCreate({
        transaction,
        where: { code },
        defaults: {
          name,
          category_id: cat.id,
          total_stock: total,
          available_stock: total,
          condition_status: 'BAIK',
          specifications_json: {},
        },
      })
    }
  })
  console.log('Skema siap. Dua akun demo dan tiga alat simulasi tersedia.')
}
if (require.main === module)
  init()
    .catch((e) => {
      console.error(e.original?.message || e.message)
      process.exitCode = 1
    })
    .finally(() => db.close())
module.exports = init
