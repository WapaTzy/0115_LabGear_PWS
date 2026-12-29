// Pengujian terisolasi pada schema acak. Tidak mengubah tabel public.
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { once } = require('node:events')
require('dotenv').config({ quiet: true })
const { Client } = require('pg')
const schema = 'test_' + randomBytes(8).toString('hex')
assert(
  ['127.0.0.1', 'localhost'].includes(process.env.DB_HOST) &&
    process.env.NODE_ENV !== 'production',
  'Hanya untuk database lokal',
)
process.env.OPENROUTER_API_KEY = ''
const admin = new Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
})
const { db } = require('../models')
db.addHook('afterConnect', async (connection) => {
  await connection.query('SET search_path TO ' + schema)
})
const init = require('./init')
const app = require('../index')
const fs = require('node:fs/promises')
let server, photo
async function check() {
  await admin.connect()
  await admin.query('CREATE SCHEMA ' + schema)
  await init()
  await init()
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  let count = 0
  async function request(method, path, token, body, expected = 200, key) {
    const headers = {}
    if (token) headers.Authorization = 'Bearer ' + token
    if (key) headers['X-API-Key'] = key
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(body)
    }
    const r = await fetch(base + '/api/' + path, { method, headers, body })
    const data = r.headers.get('content-type')?.includes('application/json')
      ? await r.json()
      : await r.text()
    count++
    if (expected !== null)
      assert.equal(
        r.status,
        expected,
        method + ' ' + path + ' (' + r.status + ') ' + (data.message || ''),
      )
    return expected === null ? r.status : data
  }
  assert.equal((await fetch(base + '/api-docs/')).status, 200)
  const spec = await (await fetch(base + '/openapi.json')).json()
  assert(spec.paths['/api/auth/login'])
  const get = (p, t, code) => request('GET', p, t, null, code)
  const post = (p, t, b, c = 201) => request('POST', p, t, b, c)
  const patch = (p, t, b, c) => request('PATCH', p, t, b, c)
  const put = (p, t, b, c) => request('PUT', p, t, b, c)
  const del = (p, t, c) => request('DELETE', p, t, null, c)
  assert.equal((await get('health')).database, 'connected')
  const login = (name, c = 200) =>
    post(
      'auth/login',
      null,
      { email: name + '@labgear.test', password: process.env.DEMO_PASSWORD },
      c,
    )
  const l = (await login('laboran')).access_token
  const student = await login('mahasiswa')
  const s = student.access_token
  const reg = await post('auth/register', null, {
    full_name: 'Uji',
    nim_nip: 'm02',
    email: 'uji@labgear.test',
    password: process.env.DEMO_PASSWORD,
    role: 'MAHASISWA',
    faculty: 'Fakultas Teknik',
    study_program: 'Teknologi Informasi',
  })
  assert.equal(reg.role, 'MAHASISWA')
  assert.equal(reg.is_active, false)
  await login('uji', 403)
  await put('users/' + reg.id, l, { is_active: true })
  const other = (await login('uji')).access_token
  await get('users', s, 403)
  assert.equal((await get('users?search=uji', l)).length, 1)
  assert.equal((await get('equipments', s)).length, 12)
  const cat = await post('categories', l, { name: 'Uji', lab_location: 'B' })
  await put('categories/' + cat.id, l, { description: 'Tes' })
  const eq = await post('equipments', l, {
    name: 'Sensor',
    code: 'X1',
    total_stock: 2,
    category_id: cat.id,
  })
  await del('categories/' + cat.id, l, 409)
  await put('equipments/' + eq.id, l, { total_stock: 3 })
  await del('equipments/' + eq.id, l)
  await del('categories/' + cat.id, l)
  const key = await post('keys', s, { label: 'Demo' })
  assert(!key.key_hash)
  await request('GET', 'external/equipments', null, null, 200, key.api_key)
  await del('keys/' + key.id, s)
  await request('GET', 'external/equipments', null, null, 401, key.api_key)
  const router = (await get('equipments?search=MikroTik', s))[0]
  const payload = {
    equipment_id: router.id,
    quantity: 2,
    loan_date: new Date(),
    due_date: new Date(Date.now() + 86400000),
    purpose: 'Praktikum',
  }
  const cancel = await post('loans', s, payload)
  await put('loans/' + cancel.id, s, { purpose: 'Uji batal' })
  await del('loans/' + cancel.id, s)
  const loan = await post('loans', s, payload)
  const path = 'loans/' + loan.id
  await get(path, other, 404)
  await get('loans/ticket/' + loan.ticket_code, l)
  const approve = () =>
    patch(path + '/approve', l, { ticket_code: loan.ticket_code }, null)
  assert.deepEqual(
    (await Promise.all([approve(), approve()])).sort(),
    [200, 409],
  )
  const stock = async () =>
    (await get('equipments/' + router.id, s)).available_stock
  assert.equal(await stock(), 8)
  assert.match(
    (await post('chatbot/chat', s, { question: 'Ada mikrotik?' })).answer,
    /8 unit/,
  )
  await post('chatbot/chat', s, { question: 'stok menipis' }, 403)
  await del(path, s, 409)
  const form = new FormData()
  form.set(
    'photo',
    new Blob(
      [
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
          'base64',
        ),
      ],
      { type: 'image/png' },
    ),
    'uji.png',
  )
  const proof = await request('POST', path + '/return-proof', s, form)
  photo = 'uploads/' + proof.return_photo_url
  await get(path + '/return-proof', other, 404)
  await get(path + '/return-proof', l)
  const note = await post('inspections', l, {
    loan_id: loan.id,
    note: 'Lengkap',
  })
  await put('inspections/' + note.id, l, { note: 'Kondisi baik' })
  assert.equal((await get('inspections?search=baik', l)).length, 1)
  await del('inspections/' + note.id, l)
  await patch(path + '/complete', l, {})
  await patch(path + '/complete', l, {}, 409)
  assert.equal(await stock(), 10)
  const renewed = await post(
    'auth/refresh',
    null,
    { refresh_token: student.refresh_token },
    200,
  )
  await post(
    'auth/refresh',
    null,
    { refresh_token: student.refresh_token },
    401,
  )
  await get('users/me', s, 401)
  await post('auth/logout', renewed.access_token, {}, 200)
  await get('users/me', renewed.access_token, 401)
  await del('users/' + reg.id, l)
  console.log(
    count +
      ' permintaan API lolos. Stok 3 → 1 → 3. Schema sementara akan dibersihkan.',
  )
}
check()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(async () => {
    server?.close()
    if (photo) await fs.unlink(photo).catch(() => {})
    await db.close()
    if (admin._connected)
      await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE')
    await admin.end()
  })
