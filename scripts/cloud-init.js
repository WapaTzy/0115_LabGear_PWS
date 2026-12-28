// Jalankan secara manual dari laptop terhadap project Supabase baru.
const fs = require('node:fs')
const path = require('node:path')
const bcrypt = require('bcrypt')
const { db, User, Category, Equipment } = require('../models')

async function main() {
  const env = process.env
  if (env.DB_SSL !== 'true' || !env.DB_HOST?.endsWith('.pooler.supabase.com'))
    throw Error('Gunakan Supabase shared pooler dengan DB_SSL=true.')
  if (env.DB_NAME !== 'postgres')
    throw Error('DB_NAME Supabase harus postgres.')
  const email = env.CLOUD_ADMIN_EMAIL?.trim().toLowerCase()
  const password = env.CLOUD_ADMIN_PASSWORD
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password || password.length < 12 || Buffer.byteLength(password) > 72)
    throw Error('Isi CLOUD_ADMIN_EMAIL dan password baru 12–72 byte.')
  const password_hash = await bcrypt.hash(password, 12)
  await db.transaction(async transaction => {
    for (const file of ['001_labgear.sql', '002_cloud_security.sql']) {
      await db.query(fs.readFileSync(path.join(__dirname, '..', 'migrations', file), 'utf8'), { transaction })
    }
    const existing = await User.findOne({ where: { email }, transaction })
    if (existing && (existing.role !== 'LABORAN' || !existing.is_active))
      throw Error('Email sudah dipakai akun lain.')
    if (!existing) await User.create({
      email, password_hash, full_name: 'Laboran LabGear', nim_nip: 'LAB-CLOUD-01',
      role: 'LABORAN', is_active: true,
    }, { transaction })
    for (const [category, code, name, total] of [
      ['Jaringan', 'NET-01', 'Router MikroTik', 3],
      ['Jaringan', 'NET-02', 'LAN Tester', 2],
      ['Mikrokontroler', 'IOT-01', 'Arduino Uno', 5],
    ]) {
      const [cat] = await Category.findOrCreate({
        transaction, where: { name: category },
        defaults: { lab_location: 'Lab Informatika • Simulasi' },
      })
      await Equipment.findOrCreate({
        transaction, where: { code },
        defaults: { name, category_id: cat.id, total_stock: total,
          available_stock: total, condition_status: 'BAIK', specifications_json: {} },
      })
    }
  })
  console.log('Skema cloud siap. Akun laboran aktif dan inventaris simulasi tersedia.')
}
main().catch(e => {
  console.error('Inisialisasi cloud gagal:', e.original?.code || e.message)
  process.exitCode = 1
}).finally(() => db.close())
