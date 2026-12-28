const fs = require('node:fs')
const { randomBytes } = require('node:crypto')
const template = fs.readFileSync('.env.example', 'utf8')
const data = template
  .replace('JWT_SECRET=', 'JWT_SECRET=' + randomBytes(48).toString('hex'))
  .replace('DEMO_PASSWORD=', 'DEMO_PASSWORD=' + randomBytes(12).toString('hex'))
if (fs.existsSync('.env'))
  console.log('.env sudah ada. Konfigurasi lama tetap dipakai.')
else {
  fs.writeFileSync('.env', data, { flag: 'wx', mode: 0o600 })
  console.log(
    'Buka .env dan isi DB_PASSWORD sesuai PostgreSQL. Password akun simulasi ada di DEMO_PASSWORD.',
  )
}
