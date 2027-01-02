-- Secretarias e órgãos do Executivo de Pinheiro (MA), titulares, termos de busca e vínculos com proposições e normas.
-- Fonte: data/secretarias.json, Diário Oficial nº 0163 (18/11/2026) e site da Prefeitura; conferido em 02/01/2027.
-- Dados públicos de órgãos e agentes públicos no exercício do cargo; sem CPF, e-mail pessoal ou telefone pessoal.
CREATE TABLE IF NOT EXISTS orgao (
  slug TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  sigla TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('secretaria','orgao')),
  competencia TEXT,
  endereco TEXT,
  horario TEXT,
  site TEXT,
  site_extra TEXT,
  email TEXT,
  telefone TEXT,
  whatsapp TEXT,
  whatsapp_label TEXT,
  fonte TEXT,
  fonte_data TEXT,
  atualizado_em TEXT,
  observacao TEXT
);
CREATE INDEX IF NOT EXISTS ix_orgao_tipo ON orgao(tipo);

CREATE TABLE IF NOT EXISTS orgao_titular (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  orgao_id TEXT NOT NULL REFERENCES orgao(slug) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  cargo TEXT NOT NULL,
  fonte TEXT,
  fonte_data TEXT,
  data_nomeacao TEXT,
  base_legal TEXT,
  atual INTEGER NOT NULL DEFAULT 1,
  observacao TEXT
);
CREATE INDEX IF NOT EXISTS ix_orgao_titular_orgao ON orgao_titular(orgao_id);

CREATE TABLE IF NOT EXISTS orgao_termo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  orgao_id TEXT NOT NULL REFERENCES orgao(slug) ON DELETE CASCADE,
  termo TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('nome','nome_curto','sigla','cargo','titular')),
  UNIQUE (orgao_id, termo)
);
CREATE INDEX IF NOT EXISTS ix_orgao_termo_orgao ON orgao_termo(orgao_id);

CREATE TABLE IF NOT EXISTS orgao_vinculo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alvo_tipo TEXT NOT NULL CHECK (alvo_tipo IN ('proposicao','norma')),
  alvo_id TEXT NOT NULL,
  orgao_id TEXT NOT NULL REFERENCES orgao(slug),
  termo TEXT NOT NULL,
  regra TEXT NOT NULL CHECK (regra IN ('nome','nome_curto','sigla','cargo_area','nome_titular','nome_lista')),
  evidencia TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (alvo_tipo, alvo_id, orgao_id)
);
CREATE INDEX IF NOT EXISTS ix_orgao_vinculo_orgao ON orgao_vinculo(orgao_id);
CREATE INDEX IF NOT EXISTS ix_orgao_vinculo_alvo ON orgao_vinculo(alvo_tipo, alvo_id);

CREATE TABLE IF NOT EXISTS orgao_divergencia (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  orgao_id TEXT REFERENCES orgao(slug),
  fonte TEXT,
  referencia TEXT,
  termo TEXT,
  observacao TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
