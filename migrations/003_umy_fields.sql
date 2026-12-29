-- Migrasi tambahan untuk identitas Fakultas & Program Studi Mahasiswa UMY
ALTER TABLE users ADD COLUMN IF NOT EXISTS faculty varchar(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS study_program varchar(100);
