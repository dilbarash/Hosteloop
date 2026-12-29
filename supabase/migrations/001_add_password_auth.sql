-- Non-destructive migration: add password hash storage for email/password accounts.
-- Seeded @hostelloop.demo accounts remain NULL and use demo login only.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS password_hash TEXT;
