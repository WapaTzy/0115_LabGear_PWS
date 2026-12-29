-- Jalankan pada database baru. scripts/init.js membungkus seluruh DDL dalam transaksi.
CREATE TABLE IF NOT EXISTS users (
 id serial PRIMARY KEY, nim_nip varchar(30) UNIQUE NOT NULL, full_name varchar(100) NOT NULL,
 email varchar(150) UNIQUE NOT NULL CHECK(email=lower(email)), phone_number varchar(20),
 faculty varchar(100), study_program varchar(100),
 password_hash varchar(255) NOT NULL, role text NOT NULL DEFAULT 'MAHASISWA' CHECK(role IN ('MAHASISWA','LABORAN')),
 is_active boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS categories (
 id serial PRIMARY KEY, name varchar(100) UNIQUE NOT NULL, description text,
 lab_location varchar(150) NOT NULL, icon_key varchar(50), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS equipments (
 id serial PRIMARY KEY, category_id int NOT NULL REFERENCES categories(id), code varchar(30) UNIQUE NOT NULL,
 name varchar(100) NOT NULL, brand_model varchar(100), total_stock int NOT NULL CHECK(total_stock>=0),
 available_stock int NOT NULL CHECK(available_stock BETWEEN 0 AND total_stock),
 condition_status text NOT NULL DEFAULT 'BAIK' CHECK(condition_status IN ('BAIK','PERBAIKAN','RUSAK')),
 specifications_json jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(specifications_json)='object'),
 image_url text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS loans (
 id serial PRIMARY KEY, ticket_code varchar(50) UNIQUE NOT NULL, user_id int NOT NULL REFERENCES users(id),
 equipment_id int NOT NULL REFERENCES equipments(id), quantity int NOT NULL CHECK(quantity>=1),
 loan_date timestamptz NOT NULL, due_date timestamptz NOT NULL CHECK(due_date>=loan_date),
 return_date timestamptz, purpose text NOT NULL, status text NOT NULL DEFAULT 'MENUNGGU_PERSETUJUAN'
 CHECK(status IN ('MENUNGGU_PERSETUJUAN','DIPINJAM','MENUNGGU_VERIFIKASI','SELESAI','DITOLAK')),
 return_photo_url text, verified_by int REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(status NOT IN ('MENUNGGU_VERIFIKASI','SELESAI') OR return_photo_url IS NOT NULL),
 CHECK(status<>'SELESAI' OR return_date IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS inspection_notes (
 id serial PRIMARY KEY, loan_id int NOT NULL REFERENCES loans(id), inspector_id int NOT NULL REFERENCES users(id),
 note text NOT NULL CHECK(length(trim(note))>0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS api_keys (
 id serial PRIMARY KEY, user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 label varchar(80) NOT NULL, key_hash char(64) UNIQUE NOT NULL, revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS refresh_tokens (
 id serial PRIMARY KEY, user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash char(64) UNIQUE NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS chat_histories (
 id serial PRIMARY KEY, user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 question text NOT NULL, answer text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS loans_owner_status ON loans(user_id,status);
CREATE INDEX IF NOT EXISTS loans_equipment ON loans(equipment_id);
CREATE INDEX IF NOT EXISTS equipment_category ON equipments(category_id);
CREATE INDEX IF NOT EXISTS notes_loan ON inspection_notes(loan_id);
CREATE INDEX IF NOT EXISTS history_owner ON chat_histories(user_id,created_at);
