import { json, erro } from "./_lib.js";

// Resultados eleitorais de Pinheiro (TSE/TRE-MA) e cruzamentos com o acervo.
// Somente leitura; tudo sai do D1 (eleicao_candidato, eleicao_totais, autores,
// autor_mandato, parlamentar_ma, municipio_indicador, saude_cnes,
// emendas_parlamentares_ma).

export async function onRequestGet({ env }) {
  const db = env.DB;
  if (!db) return erro("Acervo indisponível no momento.", 503);

  const q = (sql) => db.prepare(sql).all();
  const [totais, prefeito, vereador, partidos, camara, quem, emendas, indicadores, saude] =
    await Promise.all([
      q("SELECT ano, cargo, turno, eleitores_aptos, comparecimento, abstencoes, votos_validos, votos_brancos, votos_nulos, vagas, quociente_eleitoral, urnas_pct, fonte, fonte_url FROM eleicao_totais ORDER BY ano DESC, cargo"),
      q("SELECT sq_candidato, numero, nome, nome_urna, partido, coligacao, situacao, eleito, votos, pct_validos, vice_nome, vice_partido FROM eleicao_candidato WHERE ano = 2024 AND cargo = 'prefeito' ORDER BY votos DESC"),
      q("SELECT sq_candidato, numero, nome, nome_urna, partido, situacao, eleito, votos, pct_validos FROM eleicao_candidato WHERE ano = 2024 AND cargo = 'vereador' ORDER BY votos DESC"),
      q("SELECT partido, SUM(votos) AS votos, SUM(eleito) AS eleitos, COUNT(*) AS candidatos FROM eleicao_candidato WHERE ano = 2024 AND cargo = 'vereador' GROUP BY partido ORDER BY votos DESC"),
      // Um perfil por autor do site (a tabela vereador tem um nome duplicado
      // apontando para o mesmo autor — Zé Filho). Parte de autores para manter
      // os 33 perfis de /vereadores/ e não repetir ninguém.
      q(`SELECT a.id AS autor_id, a.nome,
           MAX(CASE WHEN am.ano_eleicao = 2024 THEN am.nome_urna END) AS nome_urna,
           MAX(CASE WHEN am.ano_eleicao = 2024 THEN am.partido END) AS partido_2024,
           MAX(CASE WHEN am.ano_eleicao = 2024 THEN am.votos END) AS votos_2024,
           MAX(CASE WHEN am.ano_eleicao = 2024 THEN am.situacao_tse END) AS situacao_2024,
           MAX(CASE WHEN am.ano_eleicao = 2020 THEN am.partido END) AS partido_2020,
           MAX(CASE WHEN am.ano_eleicao = 2020 THEN am.votos END) AS votos_2020,
           MAX(CASE WHEN am.ano_eleicao = 2020 THEN am.situacao_tse END) AS situacao_2020
         FROM autores a
         LEFT JOIN autor_mandato am ON am.autor_id = a.id AND am.cargo = 'Vereador' AND am.ano_eleicao IN (2020, 2024)
         WHERE a.nome <> 'Executivo Municipal'
         GROUP BY a.id, a.nome
         ORDER BY votos_2024 DESC, a.nome`),
      q("SELECT casa, slug, nome, partido, votos_pinheiro, pct_pinheiro, posicao_pinheiro, ano_eleicao FROM parlamentar_ma WHERE votos_pinheiro IS NOT NULL ORDER BY casa, votos_pinheiro DESC"),
      q("SELECT ano, parlamentar_nome, numero, categoria, objeto, valor_investimento, valor_custeio, situacao, data_aceite, fonte FROM emendas_parlamentares_ma ORDER BY ano DESC, valor_investimento DESC"),
      q("SELECT fonte, indicador, ano, valor, unidade, fonte_url FROM municipio_indicador ORDER BY indicador, ano DESC"),
      q("SELECT esfera, gestao, COUNT(*) AS total, SUM(CASE WHEN atende_sus = 'SIM' THEN 1 ELSE 0 END) AS sus FROM saude_cnes GROUP BY esfera, gestao ORDER BY total DESC"),
    ]);

  // Cruzamentos prontos, calculados sobre os resultados de 2024.
  const pref = prefeito.results || [];
  const ver = vereador.results || [];
  const eleitos = ver.filter((c) => c.eleito === 1);
  const prefeitoEleito = pref.find((c) => c.eleito === 1) || null;
  const partidosV = partidos.results || [];
  const votosLegendas = partidosV.reduce((s, p) => s + (p.votos || 0), 0);
  const maisVotado = ver[0] || null;
  const eleitoMenorVotacao = eleitos.slice().sort((a, b) => a.votos - b.votos)[0] || null;
  const suplenteMaiorVotacao = ver.filter((c) => c.eleito === 0 && /suplente/i.test(c.situacao || "")).sort((a, b) => b.votos - a.votos)[0] || null;

  const cruz = [];
  if (prefeitoEleito && eleitoMenorVotacao) {
    cruz.push({
      titulo: "Quem teve mais votos",
      texto: `O prefeito eleito em 2024 (${prefeitoEleito.nome_urna}) teve ${prefeitoEleito.votos.toLocaleString("pt-BR")} votos; o vereador mais votado, ${maisVotado.nome_urna}, teve ${maisVotado.votos.toLocaleString("pt-BR")}.`,
    });
  }
  if (eleitoMenorVotacao && suplenteMaiorVotacao) {
    cruz.push({
      titulo: "Eleito por média x suplente",
      texto: `Com ${eleitoMenorVotacao.votos} votos, ${eleitoMenorVotacao.nome_urna} foi eleito (${eleitoMenorVotacao.situacao}); ${suplenteMaiorVotacao.nome_urna} ficou suplente com ${suplenteMaiorVotacao.votos.toLocaleString("pt-BR")} votos, mais que o último eleito.`,
    });
  }
  const quemRes = quem.results || [];
  const senadorTop = quemRes.find((p) => p.casa === "sen");
  if (senadorTop && prefeitoEleito && senadorTop.votos_pinheiro > prefeitoEleito.votos) {
    cruz.push({
      titulo: "Senador x prefeito em Pinheiro",
      texto: `Em 2026, ${senadorTop.nome} (${senadorTop.partido}) recebeu ${senadorTop.votos_pinheiro.toLocaleString("pt-BR")} votos em Pinheiro, mais do que os ${prefeitoEleito.votos.toLocaleString("pt-BR")} do prefeito eleito em 2024.`,
    });
  }
  const camaraRes = camara.results || [];
  const reeleitos = camaraRes.filter((v) => v.votos_2024 != null && v.votos_2020 != null).length;
  if (reeleitos) {
    cruz.push({
      titulo: "Câmara atual e eleições",
      texto: `${reeleitos} dos ${camaraRes.length} perfis da Câmara têm votação registrada em 2020 e em 2024; a tabela abaixo compara os dois pleitos.`,
    });
  }

  return json(
    {
      resumo: {
        ano: 2024,
        eleitores_aptos: totais.results?.[0]?.eleitores_aptos ?? null,
        comparecimento: totais.results?.[0]?.comparecimento ?? null,
        abstencoes: totais.results?.[0]?.abstencoes ?? null,
        candidatos_prefeito: pref.length,
        candidatos_vereador: ver.length,
        eleitos_vereador: eleitos.length,
        vagas_vereador: totais.results?.find((t) => t.cargo === "vereador")?.vagas ?? null,
        votos_nominais_vereador: votosLegendas,
      },
      totais: totais.results || [],
      prefeito: pref,
      vereadores: ver,
      partidos: partidosV,
      camara: camaraRes,
      quem_representa: quemRes,
      emendas_especiais: emendas.results || [],
      indicadores: indicadores.results || [],
      saude: saude.results || [],
      cruzamentos: cruz,
    },
    200,
    "public, max-age=300",
  );
}
