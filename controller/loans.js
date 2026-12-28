const storage = require('../services/storage')
const { db, Loan, Equipment } = require('../models')
const { id, check, str, secret } = require('../services/util')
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
        await storage.save(name, b)
        file = name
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
    if (file) await storage.remove(file).catch(() => console.error('Pembersihan foto gagal.'))
    throw e
  }
}
async function download(req, res) {
  const where = { id: id(req.params.id) }
  if (req.user.role !== 'LABORAN') where.user_id = req.user.id
  const loan = await Loan.findOne({ where })
  check(loan?.return_photo_url, 404, 'Foto tidak tersedia.')
  res.set('Cache-Control', 'private, no-store')
  const name = loan.return_photo_url
  const bytes = await storage.read(name)
  res.type(name.endsWith('.png') ? 'image/png' : 'image/jpeg').send(bytes)
}
async function lookup(req, res) {
  const loan = await Loan.findOne({
    where: { ticket_code: str(req.params.code, 50) },
  })
  check(loan, 404, 'Tiket tidak ditemukan.')
  res.json(loan)
}
module.exports = { transaction, download, lookup }
