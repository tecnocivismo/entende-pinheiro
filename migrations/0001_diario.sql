-- 0001_diario.sql — Diário Oficial de Pinheiro no D1 pinheiro-dados.
-- Espelha as coleções temporárias do PocketBase (diario_oficial, diario_atos),
-- agora com chaves e índices para o site ler do D1.
-- O texto de cada ato é o campo principal; o PDF não fica no banco, só o link oficial.

CREATE TABLE IF NOT EXISTS diario_edicao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero TEXT NOT NULL,                    -- '0163'
  volume TEXT NOT NULL DEFAULT '',         -- '02' (vazio quando não houver)
  data TEXT NOT NULL,                      -- ISO 'AAAA-MM-DD'
  categoria TEXT NOT NULL DEFAULT 'EXECUTIVO' CHECK (categoria IN ('EXECUTIVO','LEGISLATIVO')),
  url_pdf TEXT NOT NULL,                   -- link público do PDF oficial (nunca o arquivo)
  arquivo TEXT,                            -- nome do arquivo no portal (dr-a_....pdf)
  UNIQUE (categoria, numero, volume)
);

CREATE TABLE IF NOT EXISTS diario_ato (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  edicao_id INTEGER NOT NULL REFERENCES diario_edicao(id),
  ordem INTEGER NOT NULL,                  -- posição do ato na edição (ordem do sumário)
  tipo TEXT,                               -- LEI, DECRETO, PORTARIA, EXTRATO, AVISO, ERRATA...
  numero_ato TEXT,                         -- '09/2026', '2.995/2026'
  ano TEXT,                                -- ano do ato ('2026')
  orgao TEXT,                              -- secretaria ou órgão
  titulo TEXT NOT NULL,
  texto TEXT NOT NULL,
  pagina INTEGER,
  UNIQUE (edicao_id, ordem)
);
CREATE INDEX IF NOT EXISTS ix_diario_ato_edicao ON diario_ato(edicao_id);
CREATE INDEX IF NOT EXISTS ix_diario_ato_tipo ON diario_ato(tipo);

-- Vínculo ato do Diário <-> norma do acervo (tabela normas).
-- relacao: publica | regulamenta | revoga | altera | cita
CREATE TABLE IF NOT EXISTS diario_ato_norma (
  ato_id INTEGER NOT NULL REFERENCES diario_ato(id),
  norma_id TEXT NOT NULL,
  relacao TEXT NOT NULL DEFAULT 'cita',
  tipo_citado TEXT,                        -- 'lei', 'decreto', 'resolucao', 'portaria'...
  numero_citado TEXT,                      -- como está escrito no ato: '2.995/2026'
  trecho TEXT,                             -- trecho onde a citação aparece
  PRIMARY KEY (ato_id, norma_id)
);
CREATE INDEX IF NOT EXISTS ix_diario_ato_norma_norma ON diario_ato_norma(norma_id);
