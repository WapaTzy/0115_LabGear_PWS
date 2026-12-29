const { db, User, Category, Equipment } = require('../models')
const { seedLabTiUmy } = require('../services/seedData')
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
    await db.query(fs.readFileSync('migrations/003_umy_fields.sql', 'utf8'), {
      transaction,
    })
    await User.findOrCreate({
      transaction,
      where: { email: 'laboran@labgear.test' },
      defaults: {
        full_name: 'Demo LABORAN',
        nim_nip: 'DEMO-LABORAN',
        role: 'LABORAN',
        faculty: null,
        study_program: null,
        password_hash,
        is_active: true,
      },
    })
    await User.findOrCreate({
      transaction,
      where: { email: 'mahasiswa@labgear.test' },
      defaults: {
        full_name: 'Demo MAHASISWA',
        nim_nip: 'DEMO-MAHASISWA',
        role: 'MAHASISWA',
        faculty: 'Fakultas Teknik',
        study_program: 'Teknologi Informasi',
        password_hash,
        is_active: true,
      },
    })
    await seedLabTiUmy({ Category, Equipment }, transaction)
  })
  console.log('Skema siap. Dua akun demo dan 6 Lab / 12 alat Lab Informatika UMY tersedia.')
}
if (require.main === module)
  init()
    .catch((e) => {
      console.error(e.original?.message || e.message)
      process.exitCode = 1
    })
    .finally(() => db.close())
module.exports = init
