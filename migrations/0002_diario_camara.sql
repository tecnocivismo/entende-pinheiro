-- Diário Oficial Eletrônico da Câmara Municipal de Pinheiro
-- (portal: cmpimheiro.ma.gov.br/diario-oficial; link de cada PDF: 45.178.225.148/exibe_do.php?i=...).
-- Só o link público do PDF: nenhum arquivo é guardado no D1 nem no R2.
CREATE TABLE IF NOT EXISTS diario_camara_edicao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero TEXT NOT NULL,
  data TEXT NOT NULL,
  url_pdf TEXT NOT NULL,
  UNIQUE (numero, data)
);
CREATE INDEX IF NOT EXISTS ix_diario_camara_edicao_data ON diario_camara_edicao(data);
