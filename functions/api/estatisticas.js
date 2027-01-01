import {
  PROP_SITUACAO_LABEL,
  PROP_TIPO_LABEL,
  SITUACAO_NORMA_LABEL,
  json,
  localRotulo,
  rotuloObjeto,
  rotuloTema,
  rotuloTipoNorma,
} from "./_lib.js";

function lista(resultado, rotular) {
  return (resultado.results || [])
    .map((x) => ({ label: rotular(x), n: x.n }))
    .filter((x) => x.label !== undefined && x.label !== null);
}

function objetoContagem(listaItens, chave = "label", valor = "n") {
  return Object.fromEntries(listaItens.map((x) => [x[chave], x[valor]]));
}

export async function onRequestGet({ env }) {
  const [
    normasTotal,
    normasTipo,
    normasSituacao,
    normasAno,
    normasCruzadas,
    propsTotal,
    propsAprovadas,
    propsClasse,
    propsTema,
    propsObjeto,
    propsLocal,
    propsTipo,
    propsSituacao,
    propsAno,
    propsAprovacaoTipo,
    autoresTotal,
    autoresRanking,
    autoresPartidos,
    presencasAutor,
    camaraResumo,
    sessoesAno,
    sessoesTipo,
    votosPartido,
    aprovacaoVotacoes,
    destinatarios,
    localAutor,
    temaAno,
    votosPartidoTipo,
    autoresVereador,
  ] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS n FROM normas").first(),
    env.DB.prepare(
      "SELECT tipo AS chave, COUNT(*) AS n FROM normas GROUP BY tipo ORDER BY n DESC",
    ).all(),
    env.DB.prepare(
      "SELECT situacao AS chave, COUNT(*) AS n FROM normas GROUP BY situacao ORDER BY n DESC",
    ).all(),
    env.DB.prepare(
      "SELECT COALESCE(substr(data, 1, 4), '') AS chave, COUNT(*) AS n FROM normas GROUP BY chave ORDER BY chave",
    ).all(),
    env.DB.prepare(
      "SELECT tipo, situacao, COUNT(*) AS n FROM normas GROUP BY tipo, situacao",
    ).all(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM proposicoes").first(),
    env.DB.prepare(
      "SELECT COUNT(*) AS n FROM proposicoes WHERE situacao = 'Proposição aprovada'",
    ).first(),
    env.DB.prepare(
      `SELECT COALESCE(s.nome, p.subtipo, 'Outro ato') AS chave, COUNT(*) AS n
         FROM proposicoes p
         LEFT JOIN subtipos_ato s ON s.codigo = p.subtipo
        GROUP BY chave ORDER BY n DESC`,
    ).all(),
    env.DB.prepare(
      "SELECT tema AS chave, COUNT(*) AS n FROM proposicoes WHERE tema IS NOT NULL AND tema <> '' GROUP BY tema ORDER BY n DESC",
    ).all(),
    env.DB.prepare(
      `SELECT objeto AS chave, COUNT(*) AS n FROM proposicoes
        WHERE objeto IS NOT NULL AND objeto NOT IN ('', 'nao_identificado', 'nao_aplicavel')
        GROUP BY objeto ORDER BY n DESC`,
    ).all(),
    env.DB.prepare(
      "SELECT local AS chave, COUNT(*) AS n FROM proposicoes WHERE local IS NOT NULL AND local <> '' GROUP BY local ORDER BY n DESC",
    ).all(),
    env.DB.prepare(
      "SELECT COALESCE(tipo, 'Não informado') AS chave, COUNT(*) AS n FROM proposicoes GROUP BY chave ORDER BY n DESC",
    ).all(),
    env.DB.prepare(
      "SELECT COALESCE(situacao, 'nao_informada') AS chave, COUNT(*) AS n FROM proposicoes GROUP BY chave ORDER BY n DESC",
    ).all(),
    env.DB.prepare(
      `SELECT ano AS chave, COUNT(*) AS n FROM proposicoes
        WHERE length(ano) = 4 AND ano GLOB '[0-9][0-9][0-9][0-9]'
          AND CAST(ano AS INTEGER) BETWEEN 2000 AND 2030
        GROUP BY ano ORDER BY ano`,
    ).all(),
    env.DB.prepare(
      `SELECT COALESCE(tipo, 'Não informado') AS tipo, COUNT(*) AS total,
              SUM(CASE WHEN situacao LIKE '%aprovada%' THEN 1 ELSE 0 END) AS aprovadas
         FROM proposicoes GROUP BY tipo ORDER BY total DESC`,
    ).all(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM autores").first(),
    env.DB.prepare(
      `SELECT a.nome, COUNT(pa.proposicao_id) AS n
         FROM autores a
         LEFT JOIN proposicao_autor pa ON pa.autor_id = a.id
        GROUP BY a.id
        ORDER BY n DESC, a.nome
        LIMIT 15`,
    ).all(),
    env.DB.prepare(
      `SELECT a.id, a.nome,
              (SELECT COUNT(*) FROM proposicao_autor pa
                WHERE pa.autor_id = a.id) AS props,
              (SELECT partido FROM autor_mandato m
                WHERE m.autor_id = a.id
                ORDER BY ano_eleicao DESC LIMIT 1) AS partido,
              (SELECT COUNT(*) FROM autor_mandato m
                WHERE m.autor_id = a.id AND m.ano_eleicao = 2024
                  AND m.eleito = 1) AS atual,
              (SELECT COUNT(*) FROM autor_mandato m
                WHERE m.autor_id = a.id AND m.ano_eleicao = 2020
                  AND m.eleito = 1) AS anterior
         FROM autores a
         ORDER BY a.nome`,
    ).all(),
    env.DB.prepare(
      `SELECT a.id,
              (SELECT COUNT(DISTINCT p.sessao_id)
                 FROM presenca p
                 JOIN vereador_autor va ON va.vereador_id = p.vereador_id
                WHERE va.autor_id = a.id) AS presencas
         FROM autores a`,
    ).all(),
    env.DB.prepare(
      `SELECT
         (SELECT COUNT(*) FROM sessao) AS sessoes,
         (SELECT COUNT(*) FROM presenca) AS presencas,
         (SELECT COUNT(*) FROM materia) AS materias,
         (SELECT COUNT(*) FROM votacao) AS votacoes,
         (SELECT COUNT(*) FROM voto) AS votos,
         (SELECT COUNT(*) FROM vereador) AS vereadores`,
    ).first(),
    env.DB.prepare(
      "SELECT substr(data, 1, 4) AS chave, COUNT(*) AS n FROM sessao GROUP BY chave ORDER BY chave",
    ).all(),
    env.DB.prepare(
      "SELECT tipo AS chave, COUNT(*) AS n FROM sessao GROUP BY tipo ORDER BY n DESC",
    ).all(),
    env.DB.prepare(
      `SELECT COALESCE(ultimo.partido, vp.partido_final, 'Sem partido') AS partido,
              vo.voto, COUNT(*) AS n
         FROM voto vo
         JOIN vereador vd ON vd.id = vo.vereador_id
         LEFT JOIN vereador_autor va ON va.vereador_id = vd.id
         LEFT JOIN autor_mandato ultimo ON ultimo.autor_id = va.autor_id
              AND ultimo.ano_eleicao = (SELECT MAX(m.ano_eleicao)
                                          FROM autor_mandato m
                                         WHERE m.autor_id = va.autor_id)
         LEFT JOIN vereador_partido vp ON vp.vereador_id = vd.id
        GROUP BY partido, vo.voto`,
    ).all(),
    env.DB.prepare(
      `SELECT p.tipo,
              COUNT(*) AS total,
              SUM(CASE WHEN v.resultado = 'Aprovado' THEN 1 ELSE 0 END) AS aprovadas
         FROM proposicoes p
         JOIN materia_proposicao mp ON mp.proposicao_id = p.id
         JOIN votacao v ON v.id = (
              SELECT v2.id FROM votacao v2
               WHERE v2.materia_id = mp.materia_id
               ORDER BY v2.sessao_id DESC, v2.id DESC LIMIT 1)
        WHERE v.resultado IS NOT NULL
        GROUP BY p.tipo ORDER BY total DESC`,
    ).all(),
    env.DB.prepare(
      `SELECT d.nome, COALESCE(md.cargo_categoria, md.cargo_original, '') AS cargo,
              COUNT(*) AS n
         FROM materia_destinatario md
         JOIN destinatario d ON d.id = md.destinatario_id
        GROUP BY d.nome, cargo
        ORDER BY n DESC
        LIMIT 15`,
    ).all(),
    env.DB.prepare(
      `SELECT p.local AS local, a.nome AS autor, COUNT(*) AS n
         FROM proposicoes p
         JOIN proposicao_autor pa ON pa.proposicao_id = p.id
         JOIN autores a ON a.id = pa.autor_id
         JOIN vereador_autor va ON va.autor_id = a.id
        WHERE p.local IS NOT NULL AND p.local <> ''
        GROUP BY p.local, a.nome`,
    ).all(),
    env.DB.prepare(
      `SELECT tema AS chave, ano, COUNT(*) AS n
         FROM proposicoes
        WHERE tema IS NOT NULL AND tema <> ''
          AND length(ano) = 4 AND ano GLOB '[0-9][0-9][0-9][0-9]'
          AND CAST(ano AS INTEGER) BETWEEN 2000 AND 2030
        GROUP BY tema, ano`,
    ).all(),
    env.DB.prepare(
      `SELECT COALESCE(ultimo.partido, vp.partido_final, 'Sem partido') AS partido,
              p.tipo AS tipo, vo.voto AS voto, COUNT(*) AS n
         FROM voto vo
         JOIN vereador vd ON vd.id = vo.vereador_id
         LEFT JOIN vereador_autor va ON va.vereador_id = vd.id
         LEFT JOIN autor_mandato ultimo ON ultimo.autor_id = va.autor_id
              AND ultimo.ano_eleicao = (SELECT MAX(m.ano_eleicao)
                                          FROM autor_mandato m
                                         WHERE m.autor_id = va.autor_id)
         LEFT JOIN vereador_partido vp ON vp.vereador_id = vd.id
         JOIN votacao v ON v.id = vo.votacao_id
         JOIN materia_proposicao mp ON mp.materia_id = v.materia_id
         JOIN proposicoes p ON p.id = mp.proposicao_id
        GROUP BY partido, p.tipo, vo.voto`,
    ).all(),
    env.DB.prepare("SELECT DISTINCT autor_id FROM vereador_autor").all(),
  ]);

  const totalSessoes = camaraResumo?.sessoes || 0;
  const presencasPorAutor = new Map(
    (presencasAutor.results || []).map((p) => [p.id, p.presencas]),
  );

  const porPartido = new Map();
  for (const a of autoresPartidos.results || []) {
    if (!a.partido) continue;
    const d = porPartido.get(a.partido) || {
      partido: a.partido,
      autores: 0,
      atuais: 0,
      anteriores: 0,
      props: 0,
      somaPresenca: 0,
      presencas: 0,
    };
    d.autores += 1;
    if (a.atual) d.atuais += 1;
    if (a.anterior) d.anteriores += 1;
    d.props += a.props || 0;
    const presencas = presencasPorAutor.get(a.id) || 0;
    d.presencas += presencas;
    d.somaPresenca += totalSessoes
      ? Math.round((100 * presencas) / totalSessoes)
      : 0;
    porPartido.set(a.partido, d);
  }

  const partidos = [...porPartido.values()].map((d) => ({
    partido: d.partido,
    autores: d.autores,
    atuais: d.atuais,
    anteriores: d.anteriores,
    props: d.props,
    presencas: d.presencas,
    media_pct: d.autores ? Math.round(d.somaPresenca / d.autores) : 0,
    media_props: d.autores ? Math.round(d.props / d.autores) : 0,
  }));

  const votosMap = new Map();
  for (const v of votosPartido.results || []) {
    const d = votosMap.get(v.partido) || {
      partido: v.partido,
      favor: 0,
      contra: 0,
      abstencao: 0,
    };
    if (v.voto === "A Favor") d.favor += v.n;
    else if (v.voto === "Contra") d.contra += v.n;
    else if (v.voto === "Abstenção") d.abstencao += v.n;
    votosMap.set(v.partido, d);
  }

  // Cruzamentos: local x autor vereador
  const chaveLocal = (valor) =>
    String(valor)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  const locMap = new Map();
  for (const r of localAutor.results || []) {
    const k = chaveLocal(r.local);
    const d = locMap.get(k) || {
      chave: k,
      total: 0,
      autores: new Map(),
      variantes: new Map(),
    };
    d.total += r.n;
    d.autores.set(r.autor, (d.autores.get(r.autor) || 0) + r.n);
    const rotulo = localRotulo(r.local);
    d.variantes.set(rotulo, (d.variantes.get(rotulo) || 0) + r.n);
    locMap.set(k, d);
  }
  const autorLocalTotal = new Map();
  for (const d of locMap.values()) {
    for (const [autor, n] of d.autores) {
      autorLocalTotal.set(autor, (autorLocalTotal.get(autor) || 0) + n);
    }
  }
  const autoresLocalTop = [...autorLocalTotal.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map((x) => x[0]);
  let propsComLocal = 0;
  const locaisTop = [...locMap.values()]
    .sort((a, b) => b.total - a.total || a.chave.localeCompare(b.chave))
    .slice(0, 10)
    .map((d) => {
      const rotulo = [...d.variantes.entries()].sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      )[0][0];
      const por_autor = {};
      let soma = 0;
      for (const autor of autoresLocalTop) {
        const n = d.autores.get(autor) || 0;
        por_autor[autor] = n;
        soma += n;
      }
      return { local: rotulo, total: d.total, por_autor, outros: d.total - soma };
    });
  for (const d of locMap.values()) propsComLocal += d.total;

  // Cruzamento: tema x ano
  const temaAnoMap = new Map();
  const anosTemaSet = new Set();
  for (const r of temaAno.results || []) {
    const tema = rotuloTema(r.chave) || "Sem tema";
    const ano = String(r.ano);
    anosTemaSet.add(ano);
    const d = temaAnoMap.get(tema) || { tema, total: 0, por_ano: {} };
    d.total += r.n;
    d.por_ano[ano] = (d.por_ano[ano] || 0) + r.n;
    temaAnoMap.set(tema, d);
  }
  const anosTema = [...anosTemaSet].sort();
  const temasAno = [...temaAnoMap.values()].sort(
    (a, b) => b.total - a.total || a.tema.localeCompare(b.tema),
  );

  // Cruzamento: presença x proposições, por vereador
  const autoresVereadorSet = new Set(
    (autoresVereador.results || []).map((x) => x.autor_id),
  );
  const autorPorId = new Map(
    (autoresPartidos.results || []).map((a) => [a.id, a]),
  );
  const presencaProposicoes = [...autoresVereadorSet]
    .map((id) => {
      const a = autorPorId.get(id) || {};
      const presencas = presencasPorAutor.get(id) || 0;
      return {
        nome: a.nome || "",
        partido: a.partido || "Sem partido",
        presencas,
        pct_presenca: totalSessoes
          ? Math.round((100 * presencas) / totalSessoes)
          : 0,
        proposicoes: a.props || 0,
      };
    })
    .filter((x) => x.nome)
    .sort(
      (a, b) =>
        b.proposicoes - a.proposicoes ||
        b.presencas - a.presencas ||
        a.nome.localeCompare(b.nome),
    );

  // Cruzamento: votos por partido x tipo de proposição
  const votosTipoMap = new Map();
  const tipoVotoTotal = new Map();
  for (const r of votosPartidoTipo.results || []) {
    const partido = r.partido || "Sem partido";
    const tipo = PROP_TIPO_LABEL[r.tipo] || r.tipo || "Outro";
    const d = votosTipoMap.get(partido) || {
      partido,
      total: 0,
      por_tipo: {},
    };
    const c = d.por_tipo[tipo] || { favor: 0, contra: 0, abstencao: 0 };
    if (r.voto === "A Favor") c.favor += r.n;
    else if (r.voto === "Contra") c.contra += r.n;
    else if (r.voto === "Abstenção") c.abstencao += r.n;
    d.por_tipo[tipo] = c;
    d.total += r.n;
    votosTipoMap.set(partido, d);
    tipoVotoTotal.set(tipo, (tipoVotoTotal.get(tipo) || 0) + r.n);
  }
  const tiposVoto = [...tipoVotoTotal.entries()]
    .filter(([, n]) => n >= 50)
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0]);
  const votosPorTipoPartido = [...votosTipoMap.values()]
    .sort((a, b) => b.total - a.total)
    .map((d) => {
      const por_tipo = {};
      for (const tipo of tiposVoto) {
        por_tipo[tipo] = d.por_tipo[tipo] || { favor: 0, contra: 0, abstencao: 0 };
      }
      return { partido: d.partido, total: d.total, por_tipo };
    });

  const cruzadas = new Map();
  for (const linha of normasCruzadas.results || []) {
    const d = cruzadas.get(linha.tipo) || { tipo: linha.tipo, total: 0 };
    d.total += linha.n;
    d[linha.situacao || "sem_situacao"] = linha.n;
    cruzadas.set(linha.tipo, d);
  }

  return json({
    normas: {
      total: normasTotal.n,
      por_tipo: lista(normasTipo, (x) => rotuloTipoNorma(x.chave)),
      por_situacao: lista(
        normasSituacao,
        (x) => SITUACAO_NORMA_LABEL[x.chave] || x.chave || "Sem situação",
      ),
      por_ano: lista(normasAno, (x) => x.chave || "Sem data"),
      tabela: [...cruzadas.values()]
        .map((x) => ({ ...x, tipo: rotuloTipoNorma(x.tipo) }))
        .sort((a, b) => b.total - a.total),
    },
    proposicoes: {
      total: propsTotal.n,
      aprovadas: propsAprovadas.n,
      por_classe: lista(propsClasse, (x) => x.chave || "Outro ato"),
      por_tema: lista(propsTema, (x) => rotuloTema(x.chave)),
      por_objeto: lista(propsObjeto, (x) => rotuloObjeto(x.chave)),
      por_local: lista(propsLocal, (x) => localRotulo(x.chave)),
      por_tipo: lista(
        propsTipo,
        (x) => PROP_TIPO_LABEL[x.chave] || x.chave,
      ),
      por_situacao: lista(
        propsSituacao,
        (x) => PROP_SITUACAO_LABEL[x.chave] || x.chave,
      ),
      por_ano: lista(propsAno, (x) => x.chave),
      aprovacao_tipo: (propsAprovacaoTipo.results || [])
        .filter((x) => x.total >= 3)
        .map((x) => ({
          tipo: PROP_TIPO_LABEL[x.tipo] || x.tipo,
          total: x.total,
          aprovadas: x.aprovadas,
          pct: Math.round((100 * x.aprovadas) / x.total),
        })),
    },
    autores: {
      total: autoresTotal.n,
      ranking: (autoresRanking.results || []).map((a) => ({
        nome: a.nome,
        n: a.n,
      })),
      partidos: partidos.sort((a, b) => b.props - a.props),
    },
    camara: {
      resumo: camaraResumo,
      sessoes_por_ano: objetoContagem(
        lista(sessoesAno, (x) => x.chave),
      ),
      sessoes_por_tipo: objetoContagem(
        lista(sessoesTipo, (x) => x.chave),
      ),
      presenca_partido: partidos
        .map((p) => ({
          partido: p.partido,
          vereadores: p.autores,
          presencas: p.presencas,
          media_pct: p.media_pct,
        }))
        .sort((a, b) => b.media_pct - a.media_pct),
      votos_partido: [...votosMap.values()].sort(
        (a, b) =>
          b.favor + b.contra + b.abstencao - (a.favor + a.contra + a.abstencao),
      ),
      aprovacao_votacoes: (aprovacaoVotacoes.results || [])
        .filter((x) => x.total >= 3)
        .map((x) => ({
          tipo: PROP_TIPO_LABEL[x.tipo] || x.tipo,
          total: x.total,
          aprovadas: x.aprovadas,
          pct: Math.round((100 * x.aprovadas) / x.total),
        })),
      destinatarios: destinatarios.results || [],
    },
    cruzamentos: {
      local_autor: {
        autores: autoresLocalTop,
        locais: locaisTop,
        com_local: propsComLocal,
      },
      tema_ano: { anos: anosTema, linhas: temasAno },
      presenca_proposicoes: presencaProposicoes,
      votos_partido_tipo: { tipos: tiposVoto, partidos: votosPorTipoPartido },
    },
  });
}
