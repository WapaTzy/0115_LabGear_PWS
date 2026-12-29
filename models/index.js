const db = require('../config/database')
const { DataTypes: T } = require('sequelize')
function model(name, fields) {
  const attributes = {
    id: { type: T.INTEGER, primaryKey: true, autoIncrement: true },
    created_at: { type: T.DATE, defaultValue: T.NOW },
  }
  for (const [type, names] of Object.entries(fields))
    for (const field of names.split(' ')) attributes[field] = T[type]
  return db.define(name, attributes)
}
const User = model('users', {
  TEXT: 'nim_nip full_name email phone_number faculty study_program password_hash role',
  BOOLEAN: 'is_active',
})
const Category = model('categories', {
  TEXT: 'name description lab_location icon_key',
})
const Equipment = model('equipments', {
  INTEGER: 'category_id total_stock available_stock',
  TEXT: 'code name brand_model condition_status image_url',
  JSONB: 'specifications_json',
})
const Loan = model('loans', {
  INTEGER: 'user_id equipment_id quantity verified_by',
  TEXT: 'ticket_code purpose status return_photo_url',
  DATE: 'loan_date due_date return_date',
})
const Inspection = model('inspection_notes', {
  INTEGER: 'loan_id inspector_id',
  TEXT: 'note',
})
const Key = model('api_keys', {
  INTEGER: 'user_id',
  TEXT: 'label key_hash',
  DATE: 'revoked_at',
})
const Session = model('refresh_tokens', {
  INTEGER: 'user_id',
  TEXT: 'token_hash',
  DATE: 'expires_at revoked_at',
})
const History = model('chat_histories', {
  INTEGER: 'user_id',
  TEXT: 'question answer',
})
function link(child, parent, foreignKey, as) {
  child.belongsTo(parent, { foreignKey, as })
  parent.hasMany(child, { foreignKey, as: child.name + '_' + as })
}
link(Equipment, Category, 'category_id', 'category')
link(Loan, Equipment, 'equipment_id', 'equipment')
link(Loan, User, 'user_id', 'owner')
link(Loan, User, 'verified_by', 'verifier')
link(Inspection, Loan, 'loan_id', 'loan')
link(Inspection, User, 'inspector_id', 'inspector')
for (const child of [Key, Session, History])
  link(child, User, 'user_id', 'owner')
module.exports = {
  db,
  User,
  Category,
  Equipment,
  Loan,
  Inspection,
  Key,
  Session,
  History,
}
