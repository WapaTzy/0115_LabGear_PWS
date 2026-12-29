const path = require('node:path')
const express = require('express')
const helmet = require('helmet')
const { db } = require('./models')
const routes = require('./routes/api')
const app = express()
if (process.env.VERCEL) app.set('trust proxy', 1)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        upgradeInsecureRequests: null,
        imgSrc: ["'self'", 'data:', 'blob:'],
      },
    },
  }),
)
app.use(express.json({ limit: '64kb' }))
app.use((req, res, next) => {
  req.body ??= {}
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(express.static(path.join(__dirname, 'public')))
app.get('/', (req, res) =>
  res.sendFile(require.resolve('./public/index.html')),
)
app.get('/openapi.json', (req, res) => res.json(require('./docs/openapi.json')))
app.get('/api-docs/', (req, res) =>
  res.sendFile(require.resolve('./docs/index.html')),
)
app.get('/docs-init.js', (req, res) =>
  res.sendFile(require.resolve('./docs/swagger.js')),
)
app.get('/swagger/swagger-ui.css', (req, res) =>
  res.sendFile(require.resolve('swagger-ui-dist/swagger-ui.css')),
)
app.get('/swagger/swagger-ui-bundle.js', (req, res) =>
  res.sendFile(require.resolve('swagger-ui-dist/swagger-ui-bundle.js')),
)
app.use('/api', routes)
app.use((req, res) =>
  res.status(404).json({ message: 'Endpoint tidak ditemukan.' }),
)
app.use((e, req, res, next) => {
  if (res.headersSent) return next(e)
  let status = e.client ? e.status : 500,
    message = e.client ? e.message : 'Terjadi kesalahan pada server.'
  if (e.name === 'MulterError') {
    status = e.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    message = 'Gunakan field photo, satu gambar maksimal 4 MB.'
  }
  if (e.type === 'entity.parse.failed' || e.type === 'entity.too.large') {
    status = e.status
    message = 'Periksa format atau ukuran JSON.'
  }
  if (['23505', '23503', '23514'].includes(e.original?.code)) {
    status = 409
    message = 'Data duplikat, masih terhubung, atau melanggar aturan database.'
  }
  if (e.code === 'ENOENT') {
    status = 404
    message = 'Berkas tidak ditemukan.'
  }
  if (status === 500) console.error(e.name, e.original?.code || e.code || '')
  res.status(status).json({ message })
})
if (require.main === module)
  db.authenticate()
    .then(() => {
      const port = Number(process.env.PORT || 5000)
      app.listen(port, '127.0.0.1', () =>
        console.log(
          'LabGear Web siap di http://127.0.0.1:' +
            port +
            '/ (Swagger: http://127.0.0.1:' +
            port +
            '/api-docs/)',
        ),
      )
    })
    .catch((e) => {
      console.error(
        'Koneksi PostgreSQL gagal:',
        e.original?.message || e.message,
      )
      process.exitCode = 1
    })
module.exports = app
