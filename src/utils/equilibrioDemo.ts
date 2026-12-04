import {
  normalizarCodigoPosicao,
  type EsporteChave,
} from "../constants/posicoes";
import type {
  GrupoDeForaAPI,
  MembroRacha,
  PrioridadeEquilibrio,
  ResultadoEquilibrioTimes,
  TimeEquilibradoAPI,
} from "../services/rachaService";

const EPSILON = 1e-6;
const MAX_REFINAMENTO_ITERACOES = 200;

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function somaOvr(time: MembroRacha[]): number {
  return time.reduce((acc, m) => acc + m.notaInicial, 0);
}

function calcularMedia(time: MembroRacha[]): number {
  if (time.length === 0) return 0;
  return Number((somaOvr(time) / time.length).toFixed(1));
}

function resolverPosicoesCriticas(
  esporte: EsporteChave,
  porTime: number,
  prioridade: PrioridadeEquilibrio
): string[] {
  if (prioridade === "APENAS_NOTA") return [];
  if (esporte === "FUTEBOL") return ["GOLEIRO"];
  if (esporte === "VOLEI" && porTime === 6) return ["LEVANTADOR", "LIBERO"];
  return [];
}

function separarExcedentes(
  livres: MembroRacha[],
  qtdTimesLivres: number,
  qtdDeFora: number,
  partidasPorJogador: Record<string, number>,
  posicoesCriticas: string[]
): { titulares: MembroRacha[]; deFora: MembroRacha[] } {
  if (qtdDeFora <= 0) {
    return { titulares: [...livres], deFora: [] };
  }
  if (qtdTimesLivres === 0) {
    return { titulares: [], deFora: [...livres] };
  }

  const criticasSet = new Set(posicoesCriticas);
  const restantesCriticos = new Map<string, number>();
  for (const m of livres) {
    if (m.posicao && criticasSet.has(m.posicao)) {
      restantesCriticos.set(
        m.posicao,
        (restantesCriticos.get(m.posicao) ?? 0) + 1
      );
    }
  }

  const porPartidas = new Map<number, MembroRacha[]>();
  for (const m of livres) {
    const jogos = Math.max(0, partidasPorJogador[m.id] ?? 0);
    const grupo = porPartidas.get(jogos);
    if (grupo) grupo.push(m);
    else porPartidas.set(jogos, [m]);
  }

  const niveisDesc = [...porPartidas.keys()].sort((a, b) => b - a);
  const selecionadosDeFora = new Set<string>();
  const deFora: MembroRacha[] = [];

  for (const nivel of niveisDesc) {
    const faltam = qtdDeFora - deFora.length;
    if (faltam <= 0) break;

    const candidatos = embaralhar(porPartidas.get(nivel) ?? []);

    if (candidatos.length <= faltam) {
      for (const c of candidatos) {
        deFora.push(c);
        selecionadosDeFora.add(c.id);
        if (c.posicao && criticasSet.has(c.posicao)) {
          restantesCriticos.set(
            c.posicao,
            (restantesCriticos.get(c.posicao) ?? 1) - 1
          );
        }
      }
      continue;
    }

    if (criticasSet.size === 0) {
      for (let i = 0; i < faltam; i++) {
        deFora.push(candidatos[i]);
        selecionadosDeFora.add(candidatos[i].id);
      }
      continue;
    }

    const naoCriticos: MembroRacha[] = [];
    const criticosCandidatos: MembroRacha[] = [];
    for (const c of candidatos) {
      if (c.posicao && criticasSet.has(c.posicao)) {
        criticosCandidatos.push(c);
      } else {
        naoCriticos.push(c);
      }
    }

    for (const nc of naoCriticos) {
      if (deFora.length >= qtdDeFora) break;
      deFora.push(nc);
      selecionadosDeFora.add(nc.id);
    }

    const criticosEscassos: MembroRacha[] = [];
    for (const cr of criticosCandidatos) {
      if (deFora.length >= qtdDeFora) break;
      const disponiveis = restantesCriticos.get(cr.posicao) ?? 0;
      if (disponiveis > qtdTimesLivres) {
        deFora.push(cr);
        selecionadosDeFora.add(cr.id);
        restantesCriticos.set(cr.posicao, disponiveis - 1);
      } else {
        criticosEscassos.push(cr);
      }
    }

    for (const cr of criticosEscassos) {
      if (deFora.length >= qtdDeFora) break;
      deFora.push(cr);
      selecionadosDeFora.add(cr.id);
      restantesCriticos.set(
        cr.posicao,
        (restantesCriticos.get(cr.posicao) ?? 1) - 1
      );
    }
  }

  const titulares = livres.filter((m) => !selecionadosDeFora.has(m.id));
  return { titulares, deFora };
}

function contarPosicao(time: MembroRacha[], pos: string): number {
  let total = 0;
  for (const m of time) {
    if (m.posicao === pos) total++;
  }
  return total;
}

function calcularSpread(times: MembroRacha[][]): number {
  let min = Infinity;
  let max = -Infinity;
  for (const t of times) {
    const s = somaOvr(t);
    if (s < min) min = s;
    if (s > max) max = s;
  }
  return max - min;
}

function calcularSomaQuadradosDesvio(times: MembroRacha[][]): number {
  if (times.length === 0) return 0;
  const media =
    times.reduce((acc, t) => acc + somaOvr(t), 0) / times.length;
  return times.reduce((acc, t) => {
    const diff = somaOvr(t) - media;
    return acc + diff * diff;
  }, 0);
}

function trocaTaticamenteValida(
  timeA: MembroRacha[],
  timeB: MembroRacha[],
  a: MembroRacha,
  b: MembroRacha,
  posicoesCriticas: string[]
): boolean {
  const posA = a.posicao;
  const posB = b.posicao;
  if (posA === posB) return true;

  if (posA && posicoesCriticas.includes(posA) && contarPosicao(timeA, posA) <= 1) {
    return false;
  }
  if (posB && posicoesCriticas.includes(posB) && contarPosicao(timeB, posB) <= 1) {
    return false;
  }

  const aPosA = contarPosicao(timeA, posA);
  const bPosA = contarPosicao(timeB, posA);
  const aPosB = contarPosicao(timeA, posB);
  const bPosB = contarPosicao(timeB, posB);

  const desequilibrioAntes = Math.abs(aPosA - bPosA) + Math.abs(aPosB - bPosB);
  const desequilibrioDepois =
    Math.abs(aPosA - 1 - (bPosA + 1)) + Math.abs(aPosB + 1 - (bPosB - 1));

  return desequilibrioDepois <= desequilibrioAntes;
}

function tentarMelhorTroca(
  times: MembroRacha[][],
  posicoesCriticas: string[],
  apenasMesmaPosicao: boolean,
  respeitarPosicoes: boolean
): boolean {
  let melhorSpread = calcularSpread(times);
  let melhorDesvio = calcularSomaQuadradosDesvio(times);
  let bestTA = -1;
  let bestIdxA = -1;
  let bestTB = -1;
  let bestIdxB = -1;

  for (let tA = 0; tA < times.length; tA++) {
    for (let tB = tA + 1; tB < times.length; tB++) {
      const timeA = times[tA];
      const timeB = times[tB];

      for (let i = 0; i < timeA.length; i++) {
        for (let j = 0; j < timeB.length; j++) {
          const a = timeA[i];
          const b = timeB[j];

          if (respeitarPosicoes) {
            if (apenasMesmaPosicao) {
              if (a.posicao !== b.posicao) continue;
            } else if (!trocaTaticamenteValida(timeA, timeB, a, b, posicoesCriticas)) {
              continue;
            }
          }

          timeA[i] = b;
          timeB[j] = a;

          const novoSpread = calcularSpread(times);
          const novoDesvio = calcularSomaQuadradosDesvio(times);

          if (
            novoSpread < melhorSpread - EPSILON ||
            (Math.abs(novoSpread - melhorSpread) <= EPSILON &&
              novoDesvio < melhorDesvio - EPSILON)
          ) {
            melhorSpread = novoSpread;
            melhorDesvio = novoDesvio;
            bestTA = tA;
            bestIdxA = i;
            bestTB = tB;
            bestIdxB = j;
          }

          timeA[i] = a;
          timeB[j] = b;
        }
      }
    }
  }

  if (bestTA !== -1) {
    const tmp = times[bestTA][bestIdxA];
    times[bestTA][bestIdxA] = times[bestTB][bestIdxB];
    times[bestTB][bestIdxB] = tmp;
    return true;
  }
  return false;
}

function refinarComPairwiseSwaps(
  times: MembroRacha[][],
  posicoesCriticas: string[],
  respeitarPosicoes: boolean
) {
  if (!respeitarPosicoes) {
    for (let iter = 0; iter < MAX_REFINAMENTO_ITERACOES; iter++) {
      if (!tentarMelhorTroca(times, posicoesCriticas, false, false)) break;
    }
    return;
  }

  for (let iter = 0; iter < MAX_REFINAMENTO_ITERACOES; iter++) {
    let melhorou = tentarMelhorTroca(times, posicoesCriticas, true, true);
    if (!melhorou && calcularSpread(times) > 0.5 + EPSILON) {
      melhorou = tentarMelhorTroca(times, posicoesCriticas, false, true);
    }
    if (!melhorou) break;
  }
}

function balancearTimesLivres(
  titulares: MembroRacha[],
  qtdTimesLivres: number,
  porTime: number,
  posicoesCriticas: string[],
  prioridade: PrioridadeEquilibrio
): MembroRacha[][] {
  if (qtdTimesLivres <= 0) return [];
  if (qtdTimesLivres === 1) return [[...titulares]];

  const times: MembroRacha[][] = Array.from({ length: qtdTimesLivres }, () => []);

  if (prioridade === "APENAS_NOTA") {
    const ordenados = embaralhar(titulares).sort(
      (a, b) => b.notaInicial - a.notaInicial
    );

    for (const atleta of ordenados) {
      let melhorIdx = 0;
      let menorSoma = Infinity;
      let menorTamanho = Infinity;

      times.forEach((time, idx) => {
        if (time.length >= porTime) return;
        const soma = somaOvr(time);
        if (
          soma < menorSoma - EPSILON ||
          (Math.abs(soma - menorSoma) <= EPSILON && time.length < menorTamanho)
        ) {
          melhorIdx = idx;
          menorSoma = soma;
          menorTamanho = time.length;
        }
      });

      times[melhorIdx].push(atleta);
    }

    refinarComPairwiseSwaps(times, posicoesCriticas, false);
    return times;
  }

  const porPosicao = new Map<string, MembroRacha[]>();
  for (const m of titulares) {
    const chave = m.posicao || "";
    const lista = porPosicao.get(chave);
    if (lista) lista.push(m);
    else porPosicao.set(chave, [m]);
  }

  const ordemPosicoes = [...porPosicao.keys()].sort((p1, p2) => {
    const idx1 = p1 ? posicoesCriticas.indexOf(p1) : -1;
    const idx2 = p2 ? posicoesCriticas.indexOf(p2) : -1;
    if (idx1 >= 0 && idx2 < 0) return -1;
    if (idx2 >= 0 && idx1 < 0) return 1;
    if (idx1 >= 0) return idx1 - idx2;
    if (!p1 && p2) return 1;
    if (!p2 && p1) return -1;
    return p1.localeCompare(p2);
  });

  for (const pos of ordemPosicoes) {
    const atletas = embaralhar(porPosicao.get(pos) ?? []).sort(
      (a, b) => b.notaInicial - a.notaInicial
    );

    for (const atleta of atletas) {
      let melhorIdx = 0;
      let menorQtdPos = Infinity;
      let menorSoma = Infinity;
      let menorTamanho = Infinity;

      times.forEach((time, idx) => {
        if (time.length >= porTime) return;
        const qtdPos = pos ? contarPosicao(time, pos) : 0;
        const soma = somaOvr(time);
        if (
          qtdPos < menorQtdPos ||
          (qtdPos === menorQtdPos && soma < menorSoma - EPSILON) ||
          (qtdPos === menorQtdPos &&
            Math.abs(soma - menorSoma) <= EPSILON &&
            time.length < menorTamanho)
        ) {
          melhorIdx = idx;
          menorQtdPos = qtdPos;
          menorSoma = soma;
          menorTamanho = time.length;
        }
      });

      times[melhorIdx].push(atleta);
    }
  }

  refinarComPairwiseSwaps(times, posicoesCriticas, true);
  return times;
}

export function equilibrarTimesDemo(params: {
  todos: MembroRacha[];
  confirmadosIds: string[];
  jogadoresPorTime: number;
  esporte: EsporteChave;
  timesTravados?: string[][];
  partidasJogadas?: Record<string, number>;
  prioridadeEquilibrio?: PrioridadeEquilibrio;
  posicoesTemporarias?: Record<string, string>;
}): ResultadoEquilibrioTimes {
  const {
    todos,
    confirmadosIds,
    jogadoresPorTime,
    esporte,
    timesTravados,
    partidasJogadas = {},
    prioridadeEquilibrio = "POSICAO_E_NOTA",
    posicoesTemporarias = {},
  } = params;

  // Posição temporária vale só para este sorteio (cópia em memória)
  const mapaPorId = new Map(
    todos.map((m) => {
      const temporaria = normalizarCodigoPosicao(posicoesTemporarias[m.id]);
      return [m.id, temporaria ? { ...m, posicao: temporaria } : m];
    })
  );
  const confirmados = confirmadosIds
    .map((id) => mapaPorId.get(id))
    .filter((m): m is MembroRacha => Boolean(m));

  const idsTravados = new Set<string>();
  const timesTravadosResolvidos: TimeEquilibradoAPI[] = [];

  if (timesTravados) {
    for (const listaIds of timesTravados) {
      if (listaIds.length !== jogadoresPorTime) continue;
      const atletas = listaIds
        .map((id) => mapaPorId.get(id))
        .filter((m): m is MembroRacha => Boolean(m));
      if (atletas.length !== jogadoresPorTime) continue;
      if (atletas.some((a) => idsTravados.has(a.id))) continue;

      atletas.forEach((a) => idsTravados.add(a.id));
      timesTravadosResolvidos.push({
        id: timesTravadosResolvidos.length + 1,
        nome: `Time ${timesTravadosResolvidos.length + 1}`,
        mediaOvr: calcularMedia(atletas),
        travado: true,
        jogadores: atletas,
      });
    }
  }

  const livres = confirmados.filter((m) => !idsTravados.has(m.id));
  const qtdTimesLivres = Math.floor(livres.length / jogadoresPorTime);
  const qtdDeFora = livres.length % jogadoresPorTime;

  const posicoesCriticas = resolverPosicoesCriticas(
    esporte,
    jogadoresPorTime,
    prioridadeEquilibrio
  );
  const { titulares, deFora: deForaLista } = separarExcedentes(
    livres,
    qtdTimesLivres,
    qtdDeFora,
    partidasJogadas,
    posicoesCriticas
  );

  const timesLivres = balancearTimesLivres(
    titulares,
    qtdTimesLivres,
    jogadoresPorTime,
    posicoesCriticas,
    prioridadeEquilibrio
  );

  const timesLivresResolvidos: TimeEquilibradoAPI[] = timesLivres.map(
    (jogadores, idx) => {
      const numeroTime = timesTravadosResolvidos.length + idx + 1;
      return {
        id: numeroTime,
        nome: `Time ${numeroTime}`,
        mediaOvr: calcularMedia(jogadores),
        travado: false,
        jogadores,
      };
    }
  );

  const deFora: GrupoDeForaAPI | null =
    deForaLista.length > 0
      ? {
          nome: "De fora",
          mediaOvr: calcularMedia(deForaLista),
          jogadores: deForaLista,
        }
      : null;

  return {
    times: [...timesTravadosResolvidos, ...timesLivresResolvidos],
    deFora,
  };
}
