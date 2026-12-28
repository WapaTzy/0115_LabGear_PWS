require('dotenv').config({ quiet: true })
const { Sequelize } = require('sequelize')
const env = process.env
if (!env.DB_NAME || !env.DB_USER)
  throw Error('Jalankan npm run setup dan isi .env dahulu.')
module.exports = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
  host: env.DB_HOST,
  port: Number(env.DB_PORT || 5432),
  dialect: 'postgres',
  logging: false,
  pool: { max: 4, min: 0, idle: 5000 },
  define: { timestamps: false, freezeTableName: true },
})
