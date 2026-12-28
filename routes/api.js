const router = require('express').Router()
const { rateLimit } = require('express-rate-limit')
const multer = require('multer')
const { db, Equipment, Loan } = require('../models')
const { auth, roles, apiKey } = require('../middleware/auth')
const { register, login, refresh, logout } = require('../controller/auth')
const { registerRoutes, profile } = require('../controller/resources')
const { chat } = require('../controller/chat')
const { transaction, download, lookup } = require('../controller/loans')
const { publicUser } = require('../services/util')
const staff = roles('LABORAN')
const limit = (n) =>
  rateLimit({
    windowMs: 60000,
    limit: n,
    message: { message: 'Terlalu banyak permintaan. Coba lagi sebentar.' },
  })
router.get('/health', async (req, res) => {
  await db.authenticate()
  res.json({ status: 'ok', database: 'connected' })
})
router.get('/external/equipments', limit(60), apiKey, async (req, res) =>
  res.json(
    await Equipment.findAll({
      attributes: ['code', 'name', 'condition_status', 'available_stock'],
      limit: 100,
    }),
  ),
)
router.use('/auth', limit(30))
router.post('/auth/register', register)
router.post('/auth/login', login)
router.post('/auth/refresh', refresh)
router.use(auth)
router.post('/auth/logout', logout)
router.get('/users/me', (req, res) => res.json(publicUser(req.user)))
router.put('/users/me', profile)
router.get('/loans/ticket/:code', staff, lookup)
for (const action of ['approve', 'reject', 'complete'])
  router.patch('/loans/:id/' + action, staff, (req, res) =>
    transaction(req, res, action),
  )
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1, fields: 2 },
})
router.post(
  '/loans/:id/return-proof',
  roles('MAHASISWA'),
  upload.single('photo'),
  (req, res) => transaction(req, res, 'proof'),
)
router.get('/loans/:id/return-proof', download)
router.post('/chatbot/chat', limit(12), chat)
router.get('/dashboard', async (req, res) => {
  const where = req.user.role === 'LABORAN' ? {} : { user_id: req.user.id }
  const totals = await Loan.count({ where, group: ['status'] })
  res.json({ loans: totals })
})
registerRoutes(router, roles)
module.exports = router
