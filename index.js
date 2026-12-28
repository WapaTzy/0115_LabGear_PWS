const express = require('express')
const helmet = require('helmet')
const { db } = require('./models')
const routes = require('./routes/api')

const app = express()

// Konfigurasi keamanan
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        upgradeInsecureRequests: null
      }
    }
  })
)

// Middleware JSON
app.use(express.json({ limit: '64kb' }))

app.use((req, res, next) => {
  req.body ??= {}
  res.set('Cache-Control', 'no-store')
  next()
})

// Halaman utama
app.get('/', (req, res) => {
  res.redirect('/api-docs/')
})

// Dokumentasi OpenAPI
app.get('/openapi.json', (req, res) => {
  res.json(require('./docs/openapi.json'))
})

// Swagger UI
app.get('/api-docs/', (req, res) => {
  res.sendFile(__dirname + '/docs/index.html')
})

app.get('/docs-init.js', (req, res) => {
  res.sendFile(__dirname + '/docs/swagger.js')
})

app.use(
  '/swagger',
  express.static(
    require('swagger-ui-dist').getAbsoluteFSPath()
  )
)

// Routing REST API
app.use('/api', routes)

// Endpoint tidak ditemukan
app.use((req, res) => {
  res.status(404).json({
    message: 'Endpoint tidak ditemukan.'
  })
})

// Error handling
app.use((e, req, res, next) => {
  if (res.headersSent) return next(e)

  let status = e.client ? e.status : 500
  let message = e.client
    ? e.message
    : 'Terjadi kesalahan pada server.'

  if (e.name === 'MulterError') {
    status = e.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    message = 'Gunakan field photo, satu gambar maksimal 5 MB.'
  }

  if (
    e.type === 'entity.parse.failed' ||
    e.type === 'entity.too.large'
  ) {
    status = e.status
    message = 'Periksa format atau ukuran JSON.'
  }

  if (
    ['23505', '23503', '23514'].includes(e.original?.code)
  ) {
    status = 409
    message =
      'Data duplikat, masih terhubung, atau melanggar aturan database.'
  }

  if (e.code === 'ENOENT') {
    status = 404
    message = 'Berkas tidak ditemukan.'
  }

  if (status === 500) {
    console.error(
      e.name,
      e.original?.code || e.code || ''
    )
  }

  res.status(status).json({ message })
})

// Koneksi database dan menjalankan server
if (require.main === module) {
  db.authenticate()
    .then(() => {
      console.log('Database PostgreSQL berhasil terhubung!')

      const port = Number(process.env.PORT || 3000)

      app.listen(port, '127.0.0.1', () => {
        console.log('====================================')
        console.log('LabGear Backend Server')
        console.log(`Server berjalan di http://127.0.0.1:${port}`)
        console.log(`Swagger: http://127.0.0.1:${port}/api-docs/`)
        console.log('====================================')
      })
    })
    .catch((e) => {
      console.error(
        'Koneksi PostgreSQL gagal:',
        e.original?.message || e.message
      )

      process.exitCode = 1
    })
}

module.exports = app