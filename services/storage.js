const fs = require('node:fs/promises')
const path = require('node:path')
const directory = path.resolve('uploads')
const driver = process.env.STORAGE_DRIVER || 'local'
if (!['local','supabase'].includes(driver))
  throw Error('STORAGE_DRIVER harus local atau supabase.')
if (process.env.VERCEL && driver !== 'supabase')
  throw Error('Deployment Vercel membutuhkan STORAGE_DRIVER=supabase.')
let bucket
if (driver === 'supabase') {
  const { createClient } = require('@supabase/supabase-js')
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw Error('Lengkapi konfigurasi Supabase Storage.')
  const client = createClient(url, key, { auth: {
    persistSession: false, autoRefreshToken: false,
  } })
  bucket = client.storage.from(process.env.SUPABASE_BUCKET || 'return-proofs')
}
function valid(name) {
  if (!/^[A-Za-z0-9_-]+\.(jpg|png)$/.test(name)) throw Error('Nama file tidak valid.')
}
async function save(name, bytes) {
  valid(name)
  if (bucket) {
    const { error } = await bucket.upload(name, bytes, {
      contentType: name.endsWith('.png') ? 'image/png' : 'image/jpeg',
      upsert: false,
    })
    if (error) throw Error('Penyimpanan foto cloud gagal.')
  } else {
    await fs.mkdir(directory, { recursive: true })
    await fs.writeFile(path.join(directory,name), bytes, { flag: 'wx', mode: 0o600 })
  }
}
async function read(name) {
  valid(name)
  if (bucket) {
    const { data, error } = await bucket.download(name)
    if (error) throw Object.assign(Error('Foto tidak tersedia di penyimpanan cloud.'), { status: 502, client: true })
    return Buffer.from(await data.arrayBuffer())
  }
  return fs.readFile(path.join(directory,name))
}
async function remove(name) {
  valid(name)
  if (bucket) {
    const { error } = await bucket.remove([name])
    if (error) throw Error('Pembersihan file cloud gagal.')
  } else await fs.unlink(path.join(directory,name))
}
module.exports = { save, read, remove }
