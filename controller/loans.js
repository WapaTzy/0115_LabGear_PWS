const fs = require('node:fs/promises')
const path = require('node:path')
const { db, Loan, Equipment } = require('../models')
const { id, check, str, secret } = require('../services/util')
const directory = path.resolve('uploads')
async function transaction(req, res, action) {
  let file
  try {
    const result = await db.transaction(async (t) => {
      const where = { id: id(req.params.id) }
      if (action === 'proof') where.user_id = req.user.id
      const loan = await Loan.findOne({ where, transaction: t, lock: true })
      check(loan, 404, 'Tiket tidak ditemukan.')
      const expected = {
        approve: 'MENUNGGU_PERSETUJUAN',
        reject: 'MENUNGGU_PERSETUJUAN',
        proof: 'DIPINJAM',
        complete: 'MENUNGGU_VERIFIKASI',
      }
      check(
        loan.status === expected[action],
        409,
        'Status tiket tidak cocok atau aksi sudah dilakukan.',
      )
      const patch = {}
      if (action === 'reject')
        Object.assign(patch, { status: 'DITOLAK', verified_by: req.user.id })
      else if (action === 'proof') {
        const b = req.file?.buffer
        const jpg =
          b?.subarray(0, 3).toString('hex') === 'ffd8ff' &&
          b.subarray(-2).toString('hex') === 'ffd9'
        const png = b?.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
        check(jpg || png, 400, 'Bukti harus JPG atau PNG.')
        const name = secret() + (jpg ? '.jpg' : '.png')
        await fs.mkdir(directory, { recursive: true })
        await fs.writeFile(path.join(directory, name), b, {
          flag: 'wx',
          mode: 0o600,
        })
        file = path.join(directory, name)
        Object.assign(patch, {
          status: 'MENUNGGU_VERIFIKASI',
          return_photo_url: name,
        })
      } else {
        const eq = await Equipment.findByPk(loan.equipment_id, {
          transaction: t,
          lock: true,
        })
        if (action === 'approve') {
          check(
            str(req.body.ticket_code, 50) === loan.ticket_code,
            400,
            'Kode tiket salah.',
          )
          check(
            loan.due_date > new Date() &&
              eq.condition_status === 'BAIK' &&
              eq.available_stock >= loan.quantity,
            409,
            'Tiket kedaluwarsa atau stok tidak tersedia.',
          )
          eq.available_stock -= loan.quantity
          patch.status = 'DIPINJAM'
        } else {
          check(
            eq.available_stock + loan.quantity <= eq.total_stock,
            409,
            'Stok tidak konsisten.',
          )
          eq.available_stock += loan.quantity
          Object.assign(patch, { status: 'SELESAI', return_date: new Date() })
        }
        patch.verified_by = req.user.id
        await eq.save({ transaction: t })
      }
      return loan.update(patch, { transaction: t })
    })
    res.json(result)
  } catch (e) {
    if (file) await fs.unlink(file).catch(() => {})
    throw e
  }
}
async function download(req, res) {
  const where = { id: id(req.params.id) }
  if (req.user.role !== 'LABORAN') where.user_id = req.user.id
  const loan = await Loan.findOne({ where })
  check(loan?.return_photo_url, 404, 'Foto tidak tersedia.')
  res.set('Cache-Control', 'private, no-store')
  res.sendFile(path.basename(loan.return_photo_url), { root: directory })
}
async function lookup(req, res) {
  const loan = await Loan.findOne({
    where: { ticket_code: str(req.params.code, 50) },
  })
  check(loan, 404, 'Tiket tidak ditemukan.')
  res.json(loan)
}
module.exports = { transaction, download, lookup }
