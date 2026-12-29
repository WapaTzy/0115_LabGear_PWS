const { Op } = require('sequelize')
const { Category, Equipment, Loan, History } = require('../models')
const { str, check } = require('../services/util')
// Model hanya memilih indeks alat dari katalog. Semua angka disusun dari PostgreSQL.
function isInventoryOverview(question) {
  const asksForAll = /\b(semua|seluruh|semuanya|keseluruhan)\b/i.test(question)
  const asksForList = /\b(apa\s+saja|apa\s+aja|alat-alat|barang-barang)\b/i.test(
    question,
  )
  return (
    (asksForAll || asksForList) &&
    /\b(stok|persediaan|alat|barang|inventaris|lab|katalog)\b/i.test(question)
  )
}
function matchItems(question, rows) {
  const words = question.toLowerCase().match(/[\p{L}\d-]+/gu) || []
  const aliases = {
    router: ['router', 'rtr', 'mikrotik'],
    microtik: ['mikrotik', 'rtr'],
    wifi: ['wifi', 'access', 'point', 'ubiquiti'],
    kamera: ['kamera', 'webcam', 'cam'],
  }
  const terms = words.flatMap((word) => aliases[word] || [word])
  return rows.filter((row) => {
    const searchable = [
      row.name,
      row.code,
      row.brand_model,
      row.category?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return terms.some(
      (term) =>
        term.length > 2 &&
        (searchable.split(/[\s-]+/).includes(term) ||
          row.code.toLowerCase() === term),
    )
  })
}
async function selectItem(q, rows) {
  const matches = matchItems(q, rows)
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
  if (isInventoryOverview(question)) {
    const rows = await Equipment.findAll({
      attributes: ['name', 'code', 'available_stock', 'total_stock', 'condition_status'],
      limit: 100,
      order: [['id', 'ASC']],
    })
    answer =
      rows
        .map(
          (r) =>
            r.name +
            ' (' +
            r.code +
            ') • ' +
            (r.condition_status === 'BAIK'
              ? r.available_stock + '/' + r.total_stock + ' unit tersedia'
              : 'tidak dapat dipinjam • ' +
                r.available_stock +
                '/' +
                r.total_stock +
                ' unit tersedia'),
        )
        .join('\n') || 'Belum ada alat yang terdaftar di katalog.'
  } else if (
    /pinjaman|dipinjam|di\s*pinjam|belum\s*(di\s*)?kembali|jatuh tempo|kapan.*(kembali|balik)|antrean/i.test(
      question,
    )
  ) {
    const isStaffAll =
      req.user.role === 'LABORAN' && !/\bpinjaman saya\b/i.test(question)
    const where = {
      ...(isStaffAll ? {} : { user_id }),
      status: {
        [Op.in]: ['DIPINJAM', 'MENUNGGU_VERIFIKASI', 'MENUNGGU_PERSETUJUAN'],
      },
    }
    const loans = await Loan.findAll({
      where,
      include: [
        { association: 'equipment' },
        { association: 'owner', attributes: ['full_name', 'nim_nip'] },
      ],
      limit: 15,
      order: [['due_date', 'ASC']],
    })
    answer =
      loans
        .map(
          (l) =>
            l.equipment.name +
            ' (' +
            l.quantity +
            'x)' +
            (isStaffAll && l.owner ? ' — ' + l.owner.full_name : '') +
            ' • ' +
            l.status +
            ' • batas ' +
            l.due_date.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) +
            ' WIB',
        )
        .join('\n') ||
      (isStaffAll
        ? 'Saat ini tidak ada alat yang sedang dipinjam atau menunggu persetujuan.'
        : 'Belum ada pengajuan atau pinjaman aktif di akunmu.')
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
      'Cari alat Lab Informatika UMY di katalog, isi jumlah, tanggal, dan keperluan. Tunjukkan QR tiket ke laboran saat mengambil alat. Saat mengembalikan, wajib unggah foto bukti dan tunggu verifikasi.'
  } else if (/katalog|daftar alat|lokasi lab|kategori/i.test(question)) {
    const cats = await Category.findAll({
      attributes: ['name', 'lab_location'],
      order: [['id', 'ASC']],
      limit: 20,
    })
    answer =
      cats.map((c) => c.name + ' • ' + c.lab_location).join('\n') ||
      'Belum ada kategori lab yang terdaftar.'
  } else {
    const rows = await Equipment.findAll({
      attributes: ['name', 'code', 'available_stock', 'condition_status'],
      include: [{ association: 'category', attributes: ['name'] }],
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
      'Alat belum dikenali. Coba nama atau kode dari katalog Lab TI UMY, misalnya TI-RTR-01 atau MikroTik.'
  }
  const saved = await History.create({ user_id, question, answer })
  res.status(201).json({ id: saved.id, answer, source })
}
module.exports = { chat, selectItem, isInventoryOverview, matchItems }
