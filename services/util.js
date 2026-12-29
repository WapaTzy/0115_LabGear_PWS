const crypto = require('node:crypto')
function check(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status, client: true })
}
function str(v, max = 150) {
  check(
    typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max,
    400,
    'Teks kosong atau terlalu panjang.',
  )
  return v.trim()
}
function num(v, min = 1) {
  check(
    typeof v === 'number' && Number.isInteger(v) && v >= min && v < 2147483647,
    400,
    'Angka tidak valid.',
  )
  return v
}
function id(v) {
  check(/^\d+$/.test(v), 400, 'ID tidak valid.')
  return num(Number(v))
}
function hash(v) {
  return crypto.createHash('sha256').update(v).digest('hex')
}
function secret() {
  return crypto.randomBytes(32).toString('base64url')
}
function pick(obj, fields) {
  return Object.fromEntries(fields.map((f) => [f, obj[f]]))
}
const publicUser = (u) =>
  pick(u, [
    'id',
    'full_name',
    'email',
    'nim_nip',
    'phone_number',
    'faculty',
    'study_program',
    'role',
    'is_active',
  ])
module.exports = { check, str, num, id, hash, secret, pick, publicUser }
