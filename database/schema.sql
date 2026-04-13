-- ─────────────────────────────────────────────────────────────────────────────
-- ORCA — Schema do Banco de Dados
-- ─────────────────────────────────────────────────────────────────────────────

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ─── Usuários ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS usuarios (
  id                          INTEGER PRIMARY KEY AUTOINCREMENT,
  username                    TEXT    NOT NULL UNIQUE,
  password_hash               TEXT    NOT NULL,
  nome_completo               TEXT    NOT NULL,
  email                       TEXT    NOT NULL UNIQUE,
  role                        TEXT    NOT NULL DEFAULT 'autor' CHECK (role IN ('autor', 'admin')),
  ativo                       INTEGER NOT NULL DEFAULT 1,
  token_recuperacao           TEXT,
  token_recuperacao_expira    TEXT,
  created_at                  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Membros (página pública) ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS membros (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  nome            TEXT    NOT NULL,
  foto            TEXT,
  curso           TEXT,
  area_principal  TEXT    NOT NULL,
  outras_areas    TEXT,
  cargo_producao  TEXT,
  cargo_gestao    TEXT,
  redes_sociais   TEXT,
  ordem           INTEGER NOT NULL DEFAULT 0,
  ativo           INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Publicações ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS publicacoes (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo            TEXT    NOT NULL,
  subtitulo         TEXT,
  slug              TEXT    NOT NULL UNIQUE,
  tipo_editorial    TEXT    NOT NULL CHECK (tipo_editorial IN (
                      'Visualização de Dados',
                      'Texto Acadêmico',
                      'Relatório',
                      'Revisão e Síntese de Literatura',
                      'Produto de Divulgação Científica',
                      'Compilação e Documentação de Processos',
                      'Nota Técnica'
                    )),
  subtipo           TEXT,
  formato           TEXT    NOT NULL CHECK (formato IN ('A', 'B')),
  area_tematica     TEXT    NOT NULL CHECK (area_tematica IN (
                      'Economia e Finanças',
                      'Economia Internacional e Relações Exteriores',
                      'Saúde Pública',
                      'Trabalho e Emprego',
                      'Política, Administração Pública e Transparência',
                      'Infraestrutura, Transportes e Tecnologia',
                      'Sociedade, Consumo e Inovação'
                    )),
  conteudo_html     TEXT,
  pdf_path          TEXT,
  resumo_html       TEXT,
  preview_json      TEXT,
  press_release     TEXT,
  imagem_capa       TEXT,
  autor_id          INTEGER NOT NULL REFERENCES usuarios(id),
  autores_texto     TEXT,
  destaque          INTEGER NOT NULL DEFAULT 0,
  destaque_especial INTEGER NOT NULL DEFAULT 0,
  trending          INTEGER NOT NULL DEFAULT 0,
  visualizacoes     INTEGER NOT NULL DEFAULT 0,
  status            TEXT    NOT NULL DEFAULT 'rascunho' CHECK (status IN (
                      'rascunho','enviado','aprovado','rejeitado','publicado'
                    )),
  comentario_rejeicao TEXT,
  token_aprovacao   TEXT UNIQUE,
  token_expira_em   TEXT,
  published_at      TEXT,
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Imagens vinculadas a publicações ────────────────────────────────────────

CREATE TABLE IF NOT EXISTS imagens (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  publicacao_id  INTEGER NOT NULL REFERENCES publicacoes(id) ON DELETE CASCADE,
  arquivo        TEXT    NOT NULL,
  uploaded_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Logs do sistema ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id  INTEGER REFERENCES usuarios(id),
  acao        TEXT    NOT NULL,
  detalhe     TEXT,
  ip          TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Trigger: atualiza updated_at automaticamente ────────────────────────────

CREATE TRIGGER IF NOT EXISTS publicacoes_updated_at
  AFTER UPDATE ON publicacoes
  FOR EACH ROW
BEGIN
  UPDATE publicacoes SET updated_at = datetime('now') WHERE id = OLD.id;
END;
