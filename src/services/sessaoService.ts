import { apiRequest, ApiError } from "./apiClient";
import { DEMO_USERNAME, isDemoToken } from "./tokenService";
import { listarMembros, obterRacha } from "./rachaService";

// ── Tipos compartilhados (contrato do backend) ──

export type VencedorPartida = "TIME_A" | "TIME_B" | "EMPATE";

export interface JogadorSessao {
  membroId: string;
  nome: string;
  posicao: string;
  nota: number;
}

export interface PartidaSessaoDTO {
  ordem: number;
  nomeTimeA: string;
  nomeTimeB: string;
  placarA: number;
  placarB: number;
  jogadoresTimeA: JogadorSessao[];
  jogadoresTimeB: JogadorSessao[];
}

export interface NovaSessaoDTO {
  formato: string;
  /** LocalDateTime sem fuso: "AAAA-MM-DDTHH:mm:ss" */
  iniciadoEm: string;
  /** LocalDateTime sem fuso: "AAAA-MM-DDTHH:mm:ss" */
  finalizadoEm: string;
  totalJogadores: number;
  jogadoresPresentes: JogadorSessao[];
  partidas: PartidaSessaoDTO[];
}

export interface PartidaSessao extends PartidaSessaoDTO {
  id: string;
  vencedor: VencedorPartida;
}

export interface SessaoRacha {
  id: string;
  rachaId: string;
  esporte: string;
  formato: string;
  iniciadoEm: string;
  finalizadoEm: string;
  totalJogadores: number;
  totalPartidas: number;
  criadoPorId: string;
  criadoPorNome: string;
  jogadoresPresentes: JogadorSessao[];
  partidas: PartidaSessao[];
}

// ── Datas no formato LocalDateTime (sem "Z" e sem fuso) ──

function doisDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

/** Date → "2026-12-01T19:30:00" (horário local, sem fuso). */
export function formatarDataHoraLocal(data: Date = new Date()): string {
  return (
    `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}` +
    `T${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}:${doisDigitos(data.getSeconds())}`
  );
}

/** Interpreta "AAAA-MM-DDTHH:mm[:ss]" como horário local (sem conversão de fuso). */
export function lerDataHoraLocal(valor: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(valor ?? "");
  if (!m) {
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6] ?? 0)
  );
}

export function calcularVencedor(placarA: number, placarB: number): VencedorPartida {
  if (placarA > placarB) return "TIME_A";
  if (placarB > placarA) return "TIME_B";
  return "EMPATE";
}

// ── Normalização defensiva das respostas da API ──

type Bruto = Record<string, unknown>;

function comoObjeto(valor: unknown): Bruto {
  return valor && typeof valor === "object" && !Array.isArray(valor)
    ? (valor as Bruto)
    : {};
}

function comoTexto(valor: unknown): string {
  if (typeof valor === "string") return valor;
  if (typeof valor === "number") return String(valor);
  return "";
}

function comoNumero(valor: unknown): number {
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : 0;
}

function comoLista(valor: unknown): unknown[] {
  if (Array.isArray(valor)) return valor;
  const content = comoObjeto(valor).content;
  return Array.isArray(content) ? content : [];
}

function normalizarJogador(bruto: unknown): JogadorSessao {
  const o = comoObjeto(bruto);
  return {
    membroId: comoTexto(o.membroId ?? o.memberId ?? o.id),
    nome: comoTexto(o.nome ?? o.nomeJogador) || "Jogador",
    posicao: comoTexto(o.posicao),
    nota: Number(comoNumero(o.nota ?? o.ovr).toFixed(1)),
  };
}

function normalizarPartida(bruto: unknown, idx: number): PartidaSessao {
  const o = comoObjeto(bruto);
  const placarA = comoNumero(o.placarA);
  const placarB = comoNumero(o.placarB);
  const vencedor = comoTexto(o.vencedor);
  return {
    id: comoTexto(o.id) || `partida-${idx + 1}`,
    ordem: comoNumero(o.ordem) || idx + 1,
    nomeTimeA: comoTexto(o.nomeTimeA) || "Time A",
    nomeTimeB: comoTexto(o.nomeTimeB) || "Time B",
    placarA,
    placarB,
    vencedor:
      vencedor === "TIME_A" || vencedor === "TIME_B" || vencedor === "EMPATE"
        ? vencedor
        : calcularVencedor(placarA, placarB),
    jogadoresTimeA: comoLista(o.jogadoresTimeA).map(normalizarJogador),
    jogadoresTimeB: comoLista(o.jogadoresTimeB).map(normalizarJogador),
  };
}

function normalizarSessao(bruto: unknown, rachaId: string): SessaoRacha {
  const o = comoObjeto(bruto);
  const jogadoresPresentes = comoLista(o.jogadoresPresentes).map(normalizarJogador);
  const partidas = comoLista(o.partidas)
    .map(normalizarPartida)
    .sort((a, b) => a.ordem - b.ordem);
  return {
    id: comoTexto(o.id),
    rachaId: comoTexto(o.rachaId) || rachaId,
    esporte: comoTexto(o.esporte),
    formato: comoTexto(o.formato),
    iniciadoEm: comoTexto(o.iniciadoEm),
    finalizadoEm: comoTexto(o.finalizadoEm),
    totalJogadores: comoNumero(o.totalJogadores) || jogadoresPresentes.length,
    totalPartidas: comoNumero(o.totalPartidas) || partidas.length,
    criadoPorId: comoTexto(o.criadoPorId),
    criadoPorNome: comoTexto(o.criadoPorNome) || "Jogador",
    jogadoresPresentes,
    partidas,
  };
}

function ordenarMaisRecentes(sessoes: SessaoRacha[]): SessaoRacha[] {
  const tempo = (s: SessaoRacha) =>
    lerDataHoraLocal(s.iniciadoEm)?.getTime() ?? 0;
  return [...sessoes].sort((a, b) => tempo(b) - tempo(a));
}

// O apiClient usa mensagens genéricas (409 = "e-mail em uso", 403 = "Acesso
// não autorizado"); aqui reescrevemos para o contexto de sessões de racha.
async function comMensagensSessao<T>(
  requisicao: Promise<T>,
  mensagens: Partial<Record<400 | 403 | 404, string>>
): Promise<T> {
  try {
    return await requisicao;
  } catch (falha) {
    if (falha instanceof ApiError) {
      const msg = mensagens[falha.status as 400 | 403 | 404];
      const manterMensagemBackend =
        falha.status === 400 && !falha.message.startsWith("Dados inválidos");
      if (msg && !manterMensagemBackend) {
        throw new ApiError(falha.status, msg, falha.fieldErrors);
      }
    }
    throw falha;
  }
}

// ── Modo Demo (histórico persistido em localStorage por racha) ──

const DEMO_SESSOES_PREFIX = "rachaplus:demo:sessoes:";
const DEMO_USER_ID = "demo-user-id";

function obterSessoesDemo(rachaId: string): SessaoRacha[] {
  if (typeof window === "undefined") return [];
  try {
    const salvo = localStorage.getItem(`${DEMO_SESSOES_PREFIX}${rachaId}`);
    if (salvo) {
      const lista = JSON.parse(salvo);
      if (Array.isArray(lista)) {
        return lista.map((s) => normalizarSessao(s, rachaId));
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function salvarSessoesDemo(rachaId: string, sessoes: SessaoRacha[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${DEMO_SESSOES_PREFIX}${rachaId}`, JSON.stringify(sessoes));
}

// POST /api/v1/rachas/{id}/sessoes → 201 SessaoDTO (qualquer membro)
export async function salvarSessao(
  token: string,
  rachaId: string,
  dados: NovaSessaoDTO
): Promise<SessaoRacha> {
  if (isDemoToken(token)) {
    const racha = await obterRacha(token, rachaId);
    const carimbo = Date.now();
    const nova: SessaoRacha = {
      id: `demo-sessao-${carimbo}`,
      rachaId,
      esporte: racha.esporte.toUpperCase(),
      formato: dados.formato,
      iniciadoEm: dados.iniciadoEm,
      finalizadoEm: dados.finalizadoEm,
      totalJogadores: dados.totalJogadores,
      totalPartidas: dados.partidas.length,
      criadoPorId: DEMO_USER_ID,
      criadoPorNome: DEMO_USERNAME,
      jogadoresPresentes: dados.jogadoresPresentes,
      partidas: dados.partidas.map((p, idx) => ({
        ...p,
        id: `demo-partida-${carimbo}-${idx + 1}`,
        vencedor: calcularVencedor(p.placarA, p.placarB),
      })),
    };
    salvarSessoesDemo(rachaId, ordenarMaisRecentes([nova, ...obterSessoesDemo(rachaId)]));
    return nova;
  }

  const data = await comMensagensSessao(
    apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}/sessoes`,
      { method: "POST", body: JSON.stringify(dados) },
      token
    ),
    {
      400: "Não foi possível salvar o racha: dados da sessão inválidos.",
      403: "Você não é membro deste racha.",
      404: "Racha não encontrado.",
    }
  );

  return normalizarSessao(
    data ?? { ...dados, totalPartidas: dados.partidas.length },
    rachaId
  );
}

// GET /api/v1/rachas/{id}/sessoes → SessaoDTO[] (mais recente primeiro)
export async function listarSessoes(
  token: string,
  rachaId: string
): Promise<SessaoRacha[]> {
  if (isDemoToken(token)) {
    return ordenarMaisRecentes(obterSessoesDemo(rachaId));
  }

  const data = await comMensagensSessao(
    apiRequest<unknown>(`/api/v1/rachas/${rachaId}/sessoes`, {}, token),
    {
      403: "Você não é membro deste racha.",
      404: "Racha não encontrado.",
    }
  );

  return ordenarMaisRecentes(comoLista(data).map((s) => normalizarSessao(s, rachaId)));
}

// DELETE /api/v1/rachas/{id}/sessoes/{sessaoId} → 204 (ADMIN ou quem registrou)
export async function excluirSessao(
  token: string,
  rachaId: string,
  sessaoId: string
): Promise<void> {
  if (isDemoToken(token)) {
    const sessoes = obterSessoesDemo(rachaId);
    const alvo = sessoes.find((s) => s.id === sessaoId);
    if (!alvo) throw new ApiError(404, "Sessão não encontrada.");
    const membros = await listarMembros(token, rachaId);
    const souAdmin = membros.some(
      (m) => m.userId === DEMO_USER_ID && m.papel === "ADMIN"
    );
    if (!souAdmin && alvo.criadoPorId !== DEMO_USER_ID) {
      throw new ApiError(
        403,
        "Apenas o administrador do racha ou quem registrou a sessão pode excluí-la."
      );
    }
    salvarSessoesDemo(
      rachaId,
      sessoes.filter((s) => s.id !== sessaoId)
    );
    return;
  }

  await comMensagensSessao(
    apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}/sessoes/${sessaoId}`,
      { method: "DELETE" },
      token
    ),
    {
      403: "Apenas o administrador do racha ou quem registrou a sessão pode excluí-la.",
      404: "Sessão não encontrada.",
    }
  );
}

// ── Sessão em andamento (snapshot local, sobrevive a recarregamentos) ──

const SESSAO_LOCAL_PREFIX = "rachaplus:sessao:";
const VERSAO_SNAPSHOT = 1;

export interface JogadorSnapshot {
  id: string;
  nome: string;
  posicao: string; // posição oficial
  nota: number;
  confirmado: boolean;
}

export interface JogadorTimeSnapshot {
  id: string;
  nome: string;
  posicao: string; // posição usada no sorteio (pode ser temporária)
  nota: number;
}

export interface TimeSnapshot {
  id: number;
  nome: string;
  mediaOvr: number;
  travado: boolean;
  jogadores: JogadorTimeSnapshot[];
}

export interface GrupoDeForaSnapshot {
  nome: string;
  mediaOvr: number;
  jogadores: JogadorTimeSnapshot[];
}

export interface PlacarEmAndamento {
  timeAId: number;
  timeBId: number;
  placarA: number;
  placarB: number;
}

export interface SessaoLocal {
  versao: number;
  rachaId: string;
  iniciadoEm: string;
  formato: string;
  jogadores: JogadorSnapshot[];
  times: TimeSnapshot[];
  deFora: GrupoDeForaSnapshot | null;
  posicoesTemporarias: Record<string, string>;
  partidasJogadas: Record<string, number>;
  partidas: PartidaSessaoDTO[];
  placarAtual: PlacarEmAndamento | null;
}

function mapaDeTexto(valor: unknown): Record<string, string> {
  const resultado: Record<string, string> = {};
  for (const [k, v] of Object.entries(comoObjeto(valor))) {
    if (typeof v === "string" && v) resultado[k] = v;
  }
  return resultado;
}

function mapaDeNumero(valor: unknown): Record<string, number> {
  const resultado: Record<string, number> = {};
  for (const [k, v] of Object.entries(comoObjeto(valor))) {
    const n = comoNumero(v);
    if (n > 0) resultado[k] = Math.floor(n);
  }
  return resultado;
}

export function carregarSessaoLocal(rachaId: string): SessaoLocal | null {
  if (typeof window === "undefined" || !rachaId) return null;
  try {
    const salvo = localStorage.getItem(`${SESSAO_LOCAL_PREFIX}${rachaId}`);
    if (!salvo) return null;
    const o = comoObjeto(JSON.parse(salvo));
    if (o.versao !== VERSAO_SNAPSHOT || o.rachaId !== rachaId) return null;
    if (typeof o.iniciadoEm !== "string" || !o.iniciadoEm) return null;

    const placar = comoObjeto(o.placarAtual);
    return {
      versao: VERSAO_SNAPSHOT,
      rachaId,
      iniciadoEm: o.iniciadoEm,
      formato: comoTexto(o.formato),
      jogadores: Array.isArray(o.jogadores) ? (o.jogadores as JogadorSnapshot[]) : [],
      times: Array.isArray(o.times) ? (o.times as TimeSnapshot[]) : [],
      deFora: o.deFora ? (o.deFora as GrupoDeForaSnapshot) : null,
      posicoesTemporarias: mapaDeTexto(o.posicoesTemporarias),
      partidasJogadas: mapaDeNumero(o.partidasJogadas),
      partidas: Array.isArray(o.partidas) ? (o.partidas as PartidaSessaoDTO[]) : [],
      placarAtual:
        o.placarAtual && typeof placar.timeAId === "number"
          ? {
              timeAId: comoNumero(placar.timeAId),
              timeBId: comoNumero(placar.timeBId),
              placarA: Math.max(0, comoNumero(placar.placarA)),
              placarB: Math.max(0, comoNumero(placar.placarB)),
            }
          : null,
    };
  } catch {
    return null;
  }
}

export function salvarSessaoLocal(sessao: SessaoLocal) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      `${SESSAO_LOCAL_PREFIX}${sessao.rachaId}`,
      JSON.stringify({ ...sessao, versao: VERSAO_SNAPSHOT })
    );
  } catch {
    // Armazenamento cheio/indisponível: a sessão segue apenas em memória
  }
}

export function removerSessaoLocal(rachaId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(`${SESSAO_LOCAL_PREFIX}${rachaId}`);
}
