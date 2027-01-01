-- REMOVIDO em 01/01/2027: o relato de problemas pelo site foi retirado (a tabela
-- mapa_problemas foi apagada do D1 pinheiro-dados). Mantido só como histórico;
-- NÃO aplicar. A página /prefeitos/acoes/ mostra as ações da Prefeitura que
-- estavam em data/mapa_acoes.json.
--
-- Relato de problemas pelo site (aplicado no D1 pinheiro-dados).
-- A tabela mapa_problemas ganha: status "a revisar" para envios do formulário,
-- nome e foto opcionais, hash do IP para limite de envios e origem.
-- Um envio fica com status = 'a revisar' e publicado = 0 até aprovação manual.

ALTER TABLE mapa_problemas RENAME TO mapa_problemas_old;

CREATE TABLE mapa_problemas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo        TEXT NOT NULL UNIQUE,
  titulo        TEXT NOT NULL,
  descricao     TEXT,
  categoria     TEXT NOT NULL CHECK (categoria IN ('Infraestrutura','Educação','Saúde','Saneamento','Iluminação','Segurança','Meio Ambiente','Outros','Buraco','Água','Esgoto','Lixo')),
  bairro        TEXT NOT NULL,
  latitude      REAL,
  longitude     REAL,
  afeta         TEXT,
  status        TEXT NOT NULL DEFAULT 'a revisar' CHECK (status IN ('a revisar','nao','notif','resolvido')),
  data_relato   TEXT NOT NULL,
  data_resolucao TEXT,
  apoios        INTEGER NOT NULL DEFAULT 0,
  publicado     INTEGER NOT NULL DEFAULT 0 CHECK (publicado IN (0,1)),
  criado_em     TEXT NOT NULL DEFAULT (datetime('now')),
  nome          TEXT,
  foto          TEXT,
  ip_hash       TEXT,
  origem        TEXT NOT NULL DEFAULT 'site'
);

INSERT INTO mapa_problemas (id, codigo, titulo, descricao, categoria, bairro, latitude, longitude, afeta, status, data_relato, data_resolucao, apoios, publicado, criado_em)
SELECT id, codigo, titulo, descricao, categoria, bairro, latitude, longitude, afeta,
       CASE WHEN status IN ('nao','notif','resolvido') THEN status ELSE 'nao' END,
       data_relato, data_resolucao, apoios, publicado, criado_em
FROM mapa_problemas_old;

DROP TABLE mapa_problemas_old;

CREATE INDEX IF NOT EXISTS idx_mapa_problemas_publicado ON mapa_problemas(publicado, status);
CREATE INDEX IF NOT EXISTS idx_mapa_problemas_ip ON mapa_problemas(ip_hash, criado_em);
