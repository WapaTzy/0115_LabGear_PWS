const { Op } = require('sequelize')
const { Equipment, Loan, History } = require('../models')
const { str, check } = require('../services/util')
// Model hanya memilih indeks alat dari katalog. Semua angka disusun dari PostgreSQL.
async function selectItem(q, rows) {
  const words = q.toLowerCase().match(/[\p{L}\d-]+/gu) || []
  const matches = rows.filter((r) =>
    words.some(
      (w) =>
        w.length > 2 &&
        (r.name.toLowerCase().split(' ').includes(w) ||
          r.code.toLowerCase() === w),
    ),
  )
  if (matches.length) return [matches, 'lokal']
  const { OPENROUTER_API_KEY, OPENROUTER_MODEL } = process.env
  if (!OPENROUTER_API_KEY || !OPENROUTER_MODEL) return [[], 'lokal']
  try {
    const response = await fetch(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: 'Bearer ' + OPENROUTER_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: OPENROUTER_MODEL,
          max_tokens: 16,
          messages: [
            {
              role: 'system',
              content:
                'Pilih indeks mulai 0 untuk satu alat yang paling relevan. Jika tidak relevan jawab -1. Jawab bilangan saja. Katalog: ' +
                JSON.stringify(rows.map((r) => r.name)),
            },
            { role: 'user', content: q },
          ],
        }),
      },
    )
    if (!response.ok) throw Error('provider')
    const raw = (await response.json()).choices[0].message.content.trim()
    return [
      /^\d+$/.test(raw) && rows[Number(raw)] ? [rows[Number(raw)]] : [],
      'openrouter',
    ]
  } catch {
    return [[], 'layanan_ai_tidak_tersedia']
  }
}
async function chat(req, res) {
  const question = str(req.body.question, 350)
  check(
    !/[@]|\d{8,}|\b(?:bearer|password|token|api.key)\b|sk-or-|lg_/i.test(
      question,
    ),
    400,
    'Hindari data pribadi dan kredensial dalam pertanyaan.',
  )
  const user_id = req.user.id
  let answer,
    source = 'lokal'
  if (/pinjaman saya|jatuh tempo|kapan.*(kembali|balik)/i.test(question)) {
    const loans = await Loan.findAll({
      where: {
        user_id,
        status: {
          [Op.in]: ['DIPINJAM', 'MENUNGGU_VERIFIKASI', 'MENUNGGU_PERSETUJUAN'],
        },
      },
      include: [{ association: 'equipment' }],
      limit: 10,
      order: [['due_date', 'ASC']],
    })
    answer =
      loans
        .map(
          (l) =>
            l.equipment.name +
            ' • ' +
            l.status +
            ' • batas ' +
            l.due_date.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) +
            ' WIB',
        )
        .join('\n') || 'Belum ada pengajuan atau pinjaman aktif di akunmu.'
  } else if (/menipis|hampir habis/.test(question.toLowerCase())) {
    check(req.user.role === 'LABORAN', 403, 'Ringkasan ini khusus laboran.')
    const rows = await Equipment.findAll({
      where: { available_stock: { [Op.lt]: 3 } },
      limit: 20,
    })
    answer =
      rows
        .map((r) => r.name + ' • ' + r.available_stock + ' unit')
        .join('\n') || 'Tidak ada stok di bawah tiga unit.'
  } else if (/cara|prosedur/i.test(question)) {
    answer =
      'Cari alat di katalog, isi jumlah, tanggal, dan keperluan. Tunjukkan QR tiket ke laboran saat mengambil alat. Saat mengembalikan, unggah foto dan tunggu verifikasi.'
  } else {
    const rows = await Equipment.findAll({
      attributes: ['name', 'code', 'available_stock', 'condition_status'],
      limit: 100,
      order: [['id', 'ASC']],
    })
    const [items, mode] = await selectItem(question, rows)
    source = mode
    answer =
      items
        .map(
          (r) =>
            r.name +
            ' (' +
            r.code +
            ') • ' +
            (r.condition_status === 'BAIK'
              ? r.available_stock + ' unit tersedia'
              : 'tidak dapat dipinjam'),
        )
        .join('\n') ||
      'Alat belum dikenali. Coba nama atau kode dari katalog, misalnya NET-01.'
  }
  const saved = await History.create({ user_id, question, answer })
  res.status(201).json({ id: saved.id, answer, source })
}
module.exports = { chat, selectItem }
