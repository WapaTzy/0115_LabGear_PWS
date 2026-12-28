require('dotenv').config({ quiet: true })

const { Sequelize } = require('sequelize')
const pg = require('pg')

const env = process.env

if (!env.DB_NAME || !env.DB_USER || !env.DB_HOST) {
  throw Error('Konfigurasi PostgreSQL belum lengkap.')
}

const ssl = env.DB_SSL === 'true'

const cloud = !['localhost', '127.0.0.1', '::1']
  .includes(env.DB_HOST)

if (cloud && !ssl) {
  throw Error('Database cloud wajib menggunakan DB_SSL=true.')
}

module.exports = new Sequelize(
  env.DB_NAME,
  env.DB_USER,
  env.DB_PASSWORD,
  {
    host: env.DB_HOST,
    port: Number(env.DB_PORT || 5432),

    dialect: 'postgres',
    dialectModule: pg,

    dialectOptions: ssl
      ? {
          ssl: {
            rejectUnauthorized: true,
            ...(env.DB_CA_CERT
              ? {
                  ca: env.DB_CA_CERT.replace(/\\n/g, '\n')
                }
              : {})
          }
        }
      : {},

    logging: false,

    pool: {
      max: cloud ? 2 : 4,
      min: 0,
      idle: 5000,
      acquire: 15000
    },

    define: {
      timestamps: false,
      freezeTableName: true
    }
  }
)