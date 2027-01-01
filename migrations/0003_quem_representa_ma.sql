-- Quem representa Pinheiro: parlamentares do Maranhão no Legislativo federal e estadual.
-- Fonte: TSE (candidaturas, votos e bens de 2026), Câmara, Senado, ALEMA e Transferegov.
-- Sem CPF, título de eleitor nem dados pessoais sensíveis.
CREATE TABLE IF NOT EXISTS parlamentar_ma (
  slug TEXT PRIMARY KEY,
  casa TEXT NOT NULL CHECK (casa IN ('sen','fed','est')),
  nome TEXT NOT NULL,
  nome_completo TEXT,
  partido TEXT,
  federacao TEXT,
  coligacao TEXT,
  situacao TEXT,
  sq_candidato TEXT,
  numero_candidato TEXT,
  ano_eleicao INTEGER NOT NULL DEFAULT 2026,
  votos_pinheiro INTEGER,
  votos_ma INTEGER,
  pct_pinheiro REAL,
  posicao_pinheiro INTEGER,
  total_candidatos_cargo INTEGER,
  nascimento TEXT,
  naturalidade TEXT,
  escolaridade TEXT,
  ocupacao TEXT,
  bens_total REAL,
  foto_url TEXT,
  email TEXT,
  telefone TEXT,
  gabinete TEXT,
  perfil_url TEXT,
  observacao TEXT
);
CREATE INDEX IF NOT EXISTS ix_parlamentar_ma_casa ON parlamentar_ma(casa);
CREATE INDEX IF NOT EXISTS ix_parlamentar_ma_partido ON parlamentar_ma(partido);

CREATE TABLE IF NOT EXISTS parlamentar_eleicao_ma (
  slug TEXT NOT NULL,
  ano INTEGER NOT NULL,
  turno INTEGER NOT NULL DEFAULT 1,
  cargo TEXT NOT NULL CHECK (cargo IN ('senador','deputado_federal','deputado_estadual')),
  partido TEXT,
  federacao TEXT,
  coligacao TEXT,
  sq_candidato TEXT,
  numero_candidato TEXT,
  situacao TEXT,
  votos_pinheiro INTEGER,
  votos_ma INTEGER,
  pct_pinheiro REAL,
  posicao_pinheiro INTEGER,
  total_candidatos_cargo INTEGER,
  total_bens REAL,
  PRIMARY KEY (slug, ano, turno)
);
CREATE INDEX IF NOT EXISTS ix_parlamentar_eleicao_ma_ano ON parlamentar_eleicao_ma(ano, cargo);

CREATE TABLE IF NOT EXISTS parlamentar_bem_ma (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  ano INTEGER NOT NULL DEFAULT 2026,
  ordem INTEGER NOT NULL,
  tipo TEXT,
  descricao TEXT,
  valor REAL NOT NULL,
  UNIQUE (slug, ano, ordem)
);
CREATE INDEX IF NOT EXISTS ix_parlamentar_bem_ma_slug ON parlamentar_bem_ma(slug);

CREATE TABLE IF NOT EXISTS emendas_parlamentares_ma (
  id INTEGER PRIMARY KEY,
  slug TEXT,
  parlamentar_nome TEXT,
  ano INTEGER,
  numero TEXT,
  categoria TEXT,
  area TEXT,
  objeto TEXT,
  valor_investimento REAL,
  valor_custeio REAL,
  situacao TEXT,
  data_aceite TEXT,
  fonte TEXT NOT NULL DEFAULT 'Transferegov · Transferências Especiais',
  UNIQUE (ano, numero)
);
CREATE INDEX IF NOT EXISTS ix_emendas_parlamentares_ma_slug ON emendas_parlamentares_ma(slug);
CREATE INDEX IF NOT EXISTS ix_emendas_parlamentares_ma_ano ON emendas_parlamentares_ma(ano);
