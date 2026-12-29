const { db, User, Session } = require('../models')
const { check, str, hash, secret, publicUser } = require('../services/util')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')
function email(v) {
  const e = str(v).toLowerCase()
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), 400, 'Email tidak valid.')
  return e
}
async function password(v) {
  check(
    typeof v === 'string' && v.length >= 8 && Buffer.byteLength(v) <= 72,
    400,
    'Password minimal 8 karakter dan maksimal 72 byte.',
  )
  return bcrypt.hash(v, 12)
}
async function account(b, admin) {
  const requestedRole = b.role ?? 'MAHASISWA'
  check(
    admin || requestedRole === 'MAHASISWA',
    403,
    'Akun laboran harus dibuat oleh administrator.',
  )
  const role = admin ? requestedRole : 'MAHASISWA'
  check(['MAHASISWA', 'LABORAN'].includes(role), 400, 'Role tidak valid.')
  return {
    email: email(b.email),
    nim_nip: str(b.nim_nip, 30),
    full_name: str(b.full_name, 100),
    phone_number: b.phone_number ? str(b.phone_number, 20) : null,
    faculty: role === 'MAHASISWA' && b.faculty ? str(b.faculty, 100) : null,
    study_program:
      role === 'MAHASISWA' && b.study_program ? str(b.study_program, 100) : null,
    password_hash: await password(b.password),
    role,
    is_active: admin && b.is_active === true,
  }
}
async function issue(u, transaction) {
  const refresh_token = secret()
  const session = await Session.create(
    {
      user_id: u.id,
      token_hash: hash(refresh_token),
      expires_at: new Date(Date.now() + 7 * 86400000),
    },
    { transaction },
  )
  const access_token = jwt.sign(
    { sid: session.id, role: u.role },
    process.env.JWT_SECRET,
    { issuer: 'labgear', subject: String(u.id), expiresIn: '15m' },
  )
  return { user: publicUser(u), access_token, refresh_token }
}
async function register(req, res) {
  res
    .status(201)
    .json(publicUser(await User.create(await account(req.body, false))))
}
async function login(req, res) {
  const u = await User.findOne({ where: { email: email(req.body.email) } })
  check(
    u &&
      typeof req.body.password === 'string' &&
      (await bcrypt.compare(req.body.password, u.password_hash)),
    401,
    'Email atau password salah.',
  )
  check(u.is_active, 403, 'Tunggu aktivasi laboran.')
  res.json(await issue(u))
}
async function refresh(req, res) {
  const token_hash = hash(str(req.body.refresh_token, 200))
  res.json(
    await db.transaction(async (t) => {
      const s = await Session.findOne({
        where: { token_hash, revoked_at: null },
        transaction: t,
        lock: true,
      })
      check(s && s.expires_at > new Date(), 401, 'Refresh token tidak berlaku.')
      const u = await User.findByPk(s.user_id, { transaction: t })
      check(u?.is_active, 403, 'Akun tidak aktif.')
      await s.update({ revoked_at: new Date() }, { transaction: t })
      return issue(u, t)
    }),
  )
}
async function logout(req, res) {
  await req.session.update({ revoked_at: new Date() })
  res.json({ message: 'Sesi berakhir.' })
}
module.exports = { register, login, refresh, logout, account, password, email }
