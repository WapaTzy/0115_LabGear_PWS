const { Op } = require('sequelize')
const {
  User,
  Category,
  Equipment,
  Loan,
  Inspection,
  Key,
  History,
  db,
  Session,
} = require('../models')
const {
  check,
  str,
  num,
  id,
  hash,
  secret,
  publicUser,
} = require('../services/util')
const { account, password, email } = require('./auth')
const admin = (u) => u.role === 'LABORAN'
const configs = {
  users: [User, ['full_name', 'nim_nip', 'email']],
  categories: [Category, ['name', 'lab_location']],
  equipments: [Equipment, ['name', 'code', 'brand_model']],
  loans: [Loan, ['ticket_code', 'purpose']],
  inspections: [Inspection, ['note']],
  keys: [Key, ['label']],
  'chatbot/history': [History, ['question']],
}
function visible(name, u) {
  if (
    (name === 'loans' && !admin(u)) ||
    name === 'keys' ||
    name === 'chatbot/history'
  )
    return { user_id: u.id }
  return {}
}
function show(name, row) {
  if (name === 'users') return publicUser(row)
  const obj = row.toJSON()
  delete obj.key_hash
  return obj
}
function search(fields, q) {
  if (!q) return {}
  const value = str(q, 100)
  return {
    [Op.or]: fields.map((f) => ({ [f]: { [Op.iLike]: '%' + value + '%' } })),
  }
}
async function inspectable(loan_id, t) {
  const loan = await Loan.findByPk(num(loan_id), { transaction: t, lock: true })
  check(
    loan?.status === 'MENUNGGU_VERIFIKASI',
    409,
    'Catatan hanya dapat diubah saat verifikasi.',
  )
}
async function values(name, b, u, row, t) {
  const data = {}
  if (name === 'users') {
    if (!row) return account(b, true)
    if (b.full_name !== undefined) data.full_name = str(b.full_name, 100)
    if (b.phone_number !== undefined)
      data.phone_number = str(b.phone_number, 20)
    if (b.faculty !== undefined && (b.role ?? row.role) === 'MAHASISWA')
      data.faculty = b.faculty ? str(b.faculty, 100) : null
    if (b.study_program !== undefined && (b.role ?? row.role) === 'MAHASISWA')
      data.study_program = b.study_program ? str(b.study_program, 100) : null
    if (b.password !== undefined)
      data.password_hash = await password(b.password)
    if (admin(u) && row.id !== u.id) {
      if (b.email !== undefined) data.email = email(b.email)
      if (b.nim_nip !== undefined) data.nim_nip = str(b.nim_nip, 30)
      if (b.role !== undefined) {
        check(['MAHASISWA', 'LABORAN'].includes(b.role), 400, 'Role salah.')
        data.role = b.role
        if (b.role === 'LABORAN') {
          data.faculty = null
          data.study_program = null
        }
      }
      if (b.is_active !== undefined) {
        check(typeof b.is_active === 'boolean', 400, 'is_active harus boolean.')
        data.is_active = b.is_active
      }
    }
    if (data.password_hash || data.is_active === false || data.role)
      await Session.update(
        { revoked_at: new Date() },
        { where: { user_id: row.id, revoked_at: null }, transaction: t },
      )
  } else if (name === 'categories') {
    if (!row || b.name !== undefined) data.name = str(b.name, 100)
    if (!row || b.lab_location !== undefined)
      data.lab_location = str(b.lab_location, 150)
    if (b.description !== undefined) data.description = str(b.description, 1000)
    if (b.icon_key !== undefined) data.icon_key = str(b.icon_key, 50)
  } else if (name === 'equipments') {
    if (!row || b.category_id !== undefined)
      data.category_id = num(b.category_id)
    for (const [field, max] of [
      ['code', 30],
      ['name', 100],
      ['brand_model', 100],
      ['image_url', 255],
    ])
      if (b[field] !== undefined || (!row && ['code', 'name'].includes(field)))
        data[field] = str(b[field], max)
    if (!row || b.total_stock !== undefined) {
      data.total_stock = num(b.total_stock, 0)
      data.available_stock =
        data.total_stock - (row ? row.total_stock - row.available_stock : 0)
      check(
        data.available_stock >= 0,
        409,
        'Total kurang dari jumlah yang sedang dipinjam.',
      )
    }
    if (b.specifications_json !== undefined) {
      check(
        b.specifications_json &&
          typeof b.specifications_json === 'object' &&
          !Array.isArray(b.specifications_json),
        400,
        'Spesifikasi harus objek JSON.',
      )
      data.specifications_json = b.specifications_json
    }
    if (b.condition_status !== undefined) {
      check(
        ['BAIK', 'PERBAIKAN', 'RUSAK'].includes(b.condition_status),
        400,
        'Kondisi tidak valid.',
      )
      data.condition_status = b.condition_status
    }
  } else if (name === 'loans') {
    check(
      !admin(u) && (!row || row.status === 'MENUNGGU_PERSETUJUAN'),
      409,
      'Pengajuan tidak dapat diubah.',
    )
    const equipment_id = row?.equipment_id ?? num(b.equipment_id)
    const eq = await Equipment.findByPk(equipment_id, { transaction: t })
    const quantity = num(b.quantity ?? row?.quantity)
    check(
      eq?.condition_status === 'BAIK' && eq.available_stock >= quantity,
      409,
      'Stok alat tidak mencukupi atau alat tidak siap.',
    )
    const loan_date = new Date(b.loan_date ?? row?.loan_date),
      due_date = new Date(b.due_date ?? row?.due_date)
    check(
      due_date >= loan_date && due_date > new Date(),
      400,
      'Tanggal tidak valid atau telah lewat.',
    )
    Object.assign(data, {
      equipment_id,
      quantity,
      loan_date,
      due_date,
      purpose: str(b.purpose ?? row?.purpose, 1000),
    })
    if (!row)
      Object.assign(data, {
        user_id: u.id,
        ticket_code: 'LG-' + secret().slice(0, 20),
        status: 'MENUNGGU_PERSETUJUAN',
      })
  } else if (name === 'inspections') {
    await inspectable(row?.loan_id ?? b.loan_id, t)
    if (!row) Object.assign(data, { loan_id: b.loan_id, inspector_id: u.id })
    data.note = str(b.note, 1000)
  } else if (name === 'keys') data.label = str(b.label, 80)
  check(Object.keys(data).length, 400, 'Tidak ada perubahan yang diizinkan.')
  return data
}
function registerRoutes(router, roles) {
  for (const [name, [Model, fields]] of Object.entries(configs)) {
    const url = '/' + name
    const read = ['users', 'inspections'].includes(name)
      ? [roles('LABORAN')]
      : []
    const write = ['categories', 'equipments', 'users', 'inspections'].includes(
      name,
    )
      ? [roles('LABORAN')]
      : name === 'loans'
        ? [roles('MAHASISWA')]
        : []
    router.get(url, ...read, async (req, res) => {
      const where = {
        ...visible(name, req.user),
        ...search(fields, req.query.search),
      }
      if (name === 'equipments') {
        if (req.query.category_id) where.category_id = id(req.query.category_id)
        if (req.query.available === 'true')
          Object.assign(where, {
            available_stock: { [Op.gt]: 0 },
            condition_status: 'BAIK',
          })
      }
      if (name === 'loans' && req.query.status)
        where.status = str(req.query.status, 40)
      const rows = await Model.findAll({
        where,
        order: [['id', 'DESC']],
        limit: 100,
      })
      res.json(rows.map((row) => show(name, row)))
    })
    router.get(url + '/:id', ...read, async (req, res) => {
      const row = await Model.findOne({
        where: { id: id(req.params.id), ...visible(name, req.user) },
      })
      check(row, 404, 'Data tidak ditemukan.')
      res.json(show(name, row))
    })
    if (name !== 'chatbot/history')
      router.post(url, ...write, async (req, res) => {
        const raw = name === 'keys' ? 'lg_' + secret() : null
        const row = await db.transaction(async (t) => {
          const data = await values(name, req.body, req.user, null, t)
          if (raw)
            Object.assign(data, { key_hash: hash(raw), user_id: req.user.id })
          return Model.create(data, { transaction: t })
        })
        res
          .status(201)
          .json({ ...show(name, row), ...(raw ? { api_key: raw } : {}) })
      })
    for (const method of ['put', 'delete']) {
      if (name === 'chatbot/history' && method === 'put') continue
      router[method](url + '/:id', ...write, async (req, res) => {
        const result = await db.transaction(async (t) => {
          const row = await Model.findOne({
            where: { id: id(req.params.id), ...visible(name, req.user) },
            transaction: t,
            lock: true,
          })
          check(row, 404, 'Data tidak ditemukan.')
          if (method === 'put') {
            await row.update(await values(name, req.body, req.user, row, t), {
              transaction: t,
            })
            return show(name, row)
          }
          if (name === 'users')
            check(
              row.id !== req.user.id,
              409,
              'Tidak bisa menghapus akun sendiri.',
            )
          if (name === 'loans')
            check(
              row.status === 'MENUNGGU_PERSETUJUAN',
              409,
              'Tiket sudah diproses.',
            )
          if (name === 'inspections') await inspectable(row.loan_id, t)
          if (name === 'keys')
            await row.update({ revoked_at: new Date() }, { transaction: t })
          else await row.destroy({ transaction: t })
          return {
            message: name === 'keys' ? 'API key dicabut.' : 'Data dihapus.',
          }
        })
        res.json(result)
      })
    }
  }
}
async function profile(req, res) {
  const u = req.user
  await db.transaction(async (t) =>
    u.update(await values('users', req.body, u, u, t), { transaction: t }),
  )
  res.json(publicUser(u))
}
module.exports = { registerRoutes, profile, configs, search }
