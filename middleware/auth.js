const jwt = require('jsonwebtoken')
const { User, Session, Key } = require('../models')
const { check, hash } = require('../services/util')
const secret = process.env.JWT_SECRET
check(
  secret?.length >= 32,
  500,
  'JWT_SECRET minimal 32 karakter. Jalankan npm run setup.',
)
async function auth(req, res, next) {
  const token = req.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  let claim
  try {
    claim = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: 'labgear',
    })
  } catch {
    check(false, 401, 'Silakan login kembali.')
  }
  const session = await Session.findOne({
    where: { id: claim.sid, user_id: claim.sub, revoked_at: null },
  })
  check(session && session.expires_at > new Date(), 401, 'Sesi sudah berakhir.')
  req.user = await User.findByPk(session.user_id)
  check(req.user?.is_active, 403, 'Akun tidak aktif.')
  req.session = session
  next()
}
const roles =
  (...allowed) =>
  (req, res, next) => {
    check(allowed.includes(req.user.role), 403, 'Akses ditolak.')
    next()
  }
async function apiKey(req, res, next) {
  const key = await Key.findOne({
    where: { key_hash: hash(req.get('X-API-Key') || ''), revoked_at: null },
  })
  check(
    key && (await User.findByPk(key.user_id))?.is_active,
    401,
    'API key tidak valid.',
  )
  next()
}
module.exports = { auth, roles, apiKey }
