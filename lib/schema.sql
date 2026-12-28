CREATE TABLE IF NOT EXISTS people (
 id text PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL, password text NOT NULL,
 role text NOT NULL DEFAULT 'student' CHECK(role in ('student','admin','owner')), demo boolean DEFAULT false,
 secret text, enabled boolean NOT NULL DEFAULT false, created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (token text PRIMARY KEY, uid text REFERENCES people(id) ON DELETE CASCADE, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS codes (email text PRIMARY KEY, token text NOT NULL, kind text NOT NULL, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS courses (
 id text PRIMARY KEY, slug text UNIQUE NOT NULL, version integer DEFAULT 0, draft jsonb,
 archived boolean DEFAULT false, revision integer DEFAULT 0, created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS versions (
 cid text REFERENCES courses(id), version integer NOT NULL, content jsonb NOT NULL, PRIMARY KEY(cid,version)
);
CREATE TABLE IF NOT EXISTS enrollments (
 id text PRIMARY KEY, uid text NOT NULL REFERENCES people(id), cid text NOT NULL, version integer NOT NULL,
 status text NOT NULL CHECK(status in ('pending','active','suspended','declined')), progress jsonb DEFAULT '{}',
 last text DEFAULT '', updated timestamptz DEFAULT now(), completed timestamptz, evidence text DEFAULT '', reason text DEFAULT '',
 UNIQUE(uid,cid), FOREIGN KEY(cid,version) REFERENCES versions(cid,version)
);
CREATE TABLE IF NOT EXISTS exam_attempts (
 id text PRIMARY KEY, enrollment text NOT NULL REFERENCES enrollments(id), exam text NOT NULL,
 seq integer NOT NULL CHECK(seq>0), answers jsonb NOT NULL, marks jsonb NOT NULL,
 score integer CHECK(score BETWEEN 0 AND 100), passed boolean, feedback text NOT NULL DEFAULT '',
 created timestamptz DEFAULT now(), reviewed timestamptz, reviewer text REFERENCES people(id),
 UNIQUE(enrollment,exam,seq)
);
-- Migração idempotente dos registros locais da primeira versão.
UPDATE versions SET content=(content-'price') || jsonb_build_object('exams',coalesce(content->'exams','[]'::jsonb),'access',CASE WHEN content->>'access'='quote' THEN 'group' ELSE content->>'access' END)
WHERE content ? 'price' OR NOT content ? 'exams' OR content->>'access'='quote';
UPDATE courses SET draft=(draft-'price') || jsonb_build_object('exams',coalesce(draft->'exams','[]'::jsonb),'access',CASE WHEN draft->>'access'='quote' THEN 'group' ELSE draft->>'access' END)
WHERE draft IS NOT NULL AND (draft ? 'price' OR NOT draft ? 'exams' OR draft->>'access'='quote');
CREATE TABLE IF NOT EXISTS favorites (uid text REFERENCES people(id),cid text REFERENCES courses(id),PRIMARY KEY(uid,cid));
CREATE TABLE IF NOT EXISTS assets (id text PRIMARY KEY, mime text NOT NULL, name text NOT NULL, owner_id text REFERENCES people(id));
CREATE TABLE IF NOT EXISTS tickets (
 id text PRIMARY KEY, uid text REFERENCES people(id), name text, email text, kind text, subject text,
 message text, answer text DEFAULT '', status text DEFAULT 'Em aberto', enrollment text REFERENCES enrollments(id), created timestamptz DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS unique_cert ON tickets (enrollment) WHERE kind='Certificado';
CREATE TABLE IF NOT EXISTS events (id bigserial PRIMARY KEY, uid text REFERENCES people(id), event text NOT NULL,created timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS setup (key text PRIMARY KEY);
CREATE INDEX IF NOT EXISTS enrolled_people ON enrollments(uid,updated);
CREATE INDEX IF NOT EXISTS messages_person ON tickets(uid,created);
ALTER TABLE people ADD COLUMN IF NOT EXISTS identity_box text;
ALTER TABLE people ADD COLUMN IF NOT EXISTS cpf_key text UNIQUE;
ALTER TABLE people ADD COLUMN IF NOT EXISTS google_id text UNIQUE;
ALTER TABLE people ADD COLUMN IF NOT EXISTS blocked boolean NOT NULL DEFAULT false;
ALTER TABLE people ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
ALTER TABLE people ADD COLUMN IF NOT EXISTS accepted_version text;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS certificate_box text;
CREATE TABLE IF NOT EXISTS tags(id text PRIMARY KEY,name text NOT NULL,label text NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS config(id integer PRIMARY KEY CHECK(id=1), revision integer DEFAULT 0, data jsonb, api_box text);
INSERT INTO config(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS mail_log(id text PRIMARY KEY,kind text NOT NULL,recipient text NOT NULL,status text NOT NULL,external text,created timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS google_steps(token text PRIMARY KEY,phase text NOT NULL,subject text,email text,expires timestamptz NOT NULL);
-- Esta aplicação usa apenas a conexão do servidor, proprietário do esquema privado.
-- Os papéis sem privilégio de proprietário não recebem acesso direto.
DO $$ DECLARE tbl text;
BEGIN
 FOREACH tbl IN ARRAY ARRAY['people','sessions','codes','courses','versions','enrollments','favorites','assets','exam_attempts','tickets','tags','config','mail_log','google_steps','events','setup']
 LOOP
 EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tbl);
 EXECUTE format('REVOKE ALL ON %I FROM PUBLIC',tbl);
 END LOOP;
END $$;
-- V4. Limites compartilhados e registro de desafio TOTP por gestor.
ALTER TABLE people ADD COLUMN IF NOT EXISTS mfa_step bigint;
CREATE TABLE IF NOT EXISTS request_limits (bucket text PRIMARY KEY, attempts int NOT NULL, expires timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS limits_expires ON request_limits(expires);
ALTER TABLE request_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON request_limits FROM PUBLIC;
CREATE INDEX IF NOT EXISTS session_person ON sessions(uid);
CREATE INDEX IF NOT EXISTS mail_history ON mail_log(created);

-- V5. Edições imutáveis de apostilas. Não existe ativo HTML em assets.
CREATE TABLE IF NOT EXISTS booklets (
 id text PRIMARY KEY, fingerprint text NOT NULL UNIQUE, title text NOT NULL,
 group_name text NOT NULL, seq integer NOT NULL, chapters jsonb NOT NULL,
 page_count integer NOT NULL CHECK(page_count BETWEEN 1 AND 600),
 created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS book_pages (
 book text REFERENCES booklets(id) ON DELETE CASCADE, num integer NOT NULL,
 data jsonb NOT NULL, terms text NOT NULL, PRIMARY KEY (book,num)
);
CREATE TABLE IF NOT EXISTS reading_places (
 enrollment text REFERENCES enrollments(id) ON DELETE CASCADE,
 lesson text NOT NULL, book text NOT NULL, num integer NOT NULL,
 PRIMARY KEY (enrollment,lesson,book),
 FOREIGN KEY (book,num) REFERENCES book_pages(book,num)
);
ALTER TABLE booklets ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_places ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON booklets,book_pages,reading_places FROM PUBLIC;

-- v5.1 • O código inicial e a chave da aba são distintos e guardados só como resumos.
ALTER TABLE booklets ADD COLUMN IF NOT EXISTS presentation jsonb;
CREATE TABLE IF NOT EXISTS reading_access (
 code_hash text PRIMARY KEY,
 session_hash text NOT NULL REFERENCES sessions(token) ON DELETE CASCADE,
 book text NOT NULL REFERENCES booklets(id) ON DELETE CASCADE,
 enrollment text REFERENCES enrollments(id) ON DELETE CASCADE,
 lesson text, active boolean NOT NULL DEFAULT false,
 expires timestamptz NOT NULL,
 CHECK ((enrollment IS NULL) = (lesson IS NULL))
);
CREATE INDEX IF NOT EXISTS reading_access_sessions ON reading_access(session_hash);
CREATE INDEX IF NOT EXISTS reading_access_expires ON reading_access(expires);
ALTER TABLE reading_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON reading_access FROM PUBLIC;

-- Drive 5.2. Os vínculos do acervo não alteram as versões dos cursos.
CREATE TABLE IF NOT EXISTS drive_collections (
 id text PRIMARY KEY, name text NOT NULL, name_key text NOT NULL UNIQUE,
 color text NOT NULL, revision integer NOT NULL DEFAULT 1,
 archived boolean NOT NULL DEFAULT false, updated timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS drive_modules (
 collection text NOT NULL REFERENCES drive_collections(id) ON DELETE CASCADE,
 id text NOT NULL, name text NOT NULL, position integer NOT NULL,
 PRIMARY KEY (collection,id), UNIQUE (collection,position)
);
CREATE TABLE IF NOT EXISTS drive_items (
 collection text NOT NULL, module text NOT NULL, book text NOT NULL REFERENCES booklets(id),
 title text NOT NULL, position integer NOT NULL,
 PRIMARY KEY (collection,book), UNIQUE(collection,module,position),
 FOREIGN KEY(collection,module) REFERENCES drive_modules(collection,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS drive_by_book ON drive_items(book);
ALTER TABLE drive_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE drive_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE drive_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON drive_collections, drive_modules, drive_items FROM PUBLIC;

-- 5.3. O item continua o mesmo quando o gestor troca a edição no Drive.
ALTER TABLE drive_items ADD COLUMN IF NOT EXISTS slot text;
UPDATE drive_items SET slot=book WHERE slot IS NULL;
ALTER TABLE drive_items ALTER COLUMN slot SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS drive_slot ON drive_items(collection,slot);
CREATE TABLE IF NOT EXISTS drive_baseline(
 collection text PRIMARY KEY REFERENCES drive_collections(id), modules jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS legacy_courses(
 cid text PRIMARY KEY REFERENCES courses(id), version integer NOT NULL, revision integer NOT NULL
);
CREATE TABLE IF NOT EXISTS book_drafts(
 id text PRIMARY KEY, revision integer NOT NULL DEFAULT 1, data jsonb NOT NULL,
 editor text REFERENCES people(id) ON DELETE SET NULL, updated timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE drive_baseline ENABLE ROW LEVEL SECURITY;
ALTER TABLE legacy_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON drive_baseline,legacy_courses,book_drafts FROM PUBLIC;
