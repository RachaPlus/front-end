import { apiRequest, ApiError } from "./apiClient";
import { DEMO_USERNAME, isDemoToken } from "./tokenService";
import { listarMembros, type MembroRacha } from "./rachaService";

export type StatusVotacaoMvp = "ABERTA" | "ENCERRADA";

export interface ApuracaoMvpItem {
  memberId: string;
  nomeJogador: string;
  posicao: string;
  nota: number;
  votos: number;
}

export interface VotacaoMvp {
  id: string;
  rachaId: string;
  titulo: string | null;
  status: StatusVotacaoMvp;
  abertaPorNome: string;
  abertaEm: string;
  encerradaEm: string | null;
  totalVotos: number;
  jaVotei: boolean;
  meuVotoMemberId: string | null;
  vencedor: ApuracaoMvpItem | null;
  apuracao: ApuracaoMvpItem[];
}

export interface EstadoVotacaoMvp {
  votacaoAberta: VotacaoMvp | null;
  ultimaVotacaoEncerrada: VotacaoMvp | null;
}

export interface RankingMvpItem {
  posicaoRanking: number;
  memberId: string;
  usuarioId: string | null;
  nomeJogador: string;
  posicao: string;
  nota: number;
  totalMvps: number;
}

// ── Normalização defensiva das respostas da API ──

type Bruto = Record<string, unknown>;

function comoObjeto(valor: unknown): Bruto | null {
  return valor && typeof valor === "object" && !Array.isArray(valor)
    ? (valor as Bruto)
    : null;
}

function comoTexto(valor: unknown): string {
  if (typeof valor === "string") return valor;
  if (typeof valor === "number") return String(valor);
  return "";
}

function comoTextoOuNulo(valor: unknown): string | null {
  const t = comoTexto(valor);
  return t ? t : null;
}

function comoNumero(valor: unknown): number {
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : 0;
}

function normalizarItemApuracao(bruto: unknown): ApuracaoMvpItem | null {
  const obj = comoObjeto(bruto);
  if (!obj) return null;
  return {
    memberId: comoTexto(obj.memberId),
    nomeJogador: comoTexto(obj.nomeJogador),
    posicao: comoTexto(obj.posicao),
    nota: comoNumero(obj.nota),
    votos: comoNumero(obj.votos),
  };
}

function normalizarVotacao(bruto: unknown): VotacaoMvp | null {
  const obj = comoObjeto(bruto);
  if (!obj) return null;
  const apuracao = Array.isArray(obj.apuracao)
    ? obj.apuracao
        .map(normalizarItemApuracao)
        .filter((i): i is ApuracaoMvpItem => i !== null)
    : [];
  return {
    id: comoTexto(obj.id),
    rachaId: comoTexto(obj.rachaId),
    titulo: comoTextoOuNulo(obj.titulo),
    status: obj.status === "ENCERRADA" ? "ENCERRADA" : "ABERTA",
    abertaPorNome: comoTexto(obj.abertaPorNome),
    abertaEm: comoTexto(obj.abertaEm),
    encerradaEm: comoTextoOuNulo(obj.encerradaEm),
    totalVotos: comoNumero(obj.totalVotos),
    jaVotei: obj.jaVotei === true,
    meuVotoMemberId: comoTextoOuNulo(obj.meuVotoMemberId),
    vencedor: normalizarItemApuracao(obj.vencedor),
    apuracao,
  };
}

function normalizarItemRanking(bruto: unknown, idx: number): RankingMvpItem | null {
  const obj = comoObjeto(bruto);
  if (!obj) return null;
  return {
    posicaoRanking: comoNumero(obj.posicaoRanking) || idx + 1,
    memberId: comoTexto(obj.memberId),
    usuarioId: comoTextoOuNulo(obj.usuarioId),
    nomeJogador: comoTexto(obj.nomeJogador),
    posicao: comoTexto(obj.posicao),
    nota: comoNumero(obj.nota),
    totalMvps: comoNumero(obj.totalMvps),
  };
}

// O apiClient traduz 409/403 com mensagens genéricas de cadastro/acesso;
// aqui reescrevemos para mensagens do contexto de votação de MVP.
async function comMensagensMvp<T>(
  requisicao: Promise<T>,
  mensagens: { 403?: string; 404?: string; 409?: string }
): Promise<T> {
  try {
    return await requisicao;
  } catch (falha) {
    if (falha instanceof ApiError) {
      const msg = mensagens[falha.status as 403 | 404 | 409];
      if (msg) throw new ApiError(falha.status, msg, falha.fieldErrors);
    }
    throw falha;
  }
}

// ── Modo Demo (persistência em localStorage por racha) ──

const DEMO_MVP_PREFIX = "rachaplus:demo:mvp:";
const DEMO_USER_ID = "demo-user-id";

interface VotacaoDemo {
  id: string;
  rachaId: string;
  titulo: string | null;
  status: StatusVotacaoMvp;
  abertaPorNome: string;
  abertaEm: string;
  encerradaEm: string | null;
  // eleitor (usuarioId) → memberId do candidato
  votos: Record<string, string>;
  // Snapshot da apuração no momento do encerramento
  apuracaoFinal?: ApuracaoMvpItem[];
}

function obterVotacoesDemo(rachaId: string): VotacaoDemo[] {
  if (typeof window === "undefined") return [];
  try {
    const salvo = localStorage.getItem(`${DEMO_MVP_PREFIX}${rachaId}`);
    if (salvo) return JSON.parse(salvo) as VotacaoDemo[];
  } catch {
    // ignore
  }
  return [];
}

function salvarVotacoesDemo(rachaId: string, votacoes: VotacaoDemo[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${DEMO_MVP_PREFIX}${rachaId}`, JSON.stringify(votacoes));
}

// Ordena por votos desc; desempate pelo maior OVR; depois por nome.
function ordenarApuracao(itens: ApuracaoMvpItem[]): ApuracaoMvpItem[] {
  return [...itens].sort(
    (a, b) =>
      b.votos - a.votos ||
      b.nota - a.nota ||
      a.nomeJogador.localeCompare(b.nomeJogador, "pt-BR")
  );
}

function apurarVotosDemo(
  votos: Record<string, string>,
  membros: MembroRacha[]
): ApuracaoMvpItem[] {
  const contagem = new Map<string, number>();
  for (const candidatoId of Object.values(votos)) {
    contagem.set(candidatoId, (contagem.get(candidatoId) ?? 0) + 1);
  }
  const itens: ApuracaoMvpItem[] = [];
  for (const [memberId, qtd] of contagem) {
    const membro = membros.find((m) => m.id === memberId);
    if (!membro) continue;
    itens.push({
      memberId,
      nomeJogador: membro.nome,
      posicao: membro.posicao,
      nota: membro.notaInicial,
      votos: qtd,
    });
  }
  return ordenarApuracao(itens);
}

function paraVotacaoMvpDemo(v: VotacaoDemo, membros: MembroRacha[]): VotacaoMvp {
  const apuracao =
    v.status === "ENCERRADA" && v.apuracaoFinal
      ? v.apuracaoFinal
      : apurarVotosDemo(v.votos, membros);
  const meuVoto = v.votos[DEMO_USER_ID] ?? null;
  const vencedor =
    v.status === "ENCERRADA" && apuracao.length > 0 && apuracao[0].votos > 0
      ? apuracao[0]
      : null;
  return {
    id: v.id,
    rachaId: v.rachaId,
    titulo: v.titulo,
    status: v.status,
    abertaPorNome: v.abertaPorNome,
    abertaEm: v.abertaEm,
    encerradaEm: v.encerradaEm,
    totalVotos: Object.keys(v.votos).length,
    jaVotei: meuVoto !== null,
    meuVotoMemberId: meuVoto,
    vencedor,
    apuracao,
  };
}

function ehAdminDemo(membros: MembroRacha[]): boolean {
  return membros.some(
    (m) =>
      (m.userId === DEMO_USER_ID || m.username === DEMO_USERNAME) &&
      m.papel === "ADMIN"
  );
}

function estadoDemo(rachaId: string, membros: MembroRacha[]): EstadoVotacaoMvp {
  const votacoes = obterVotacoesDemo(rachaId);
  const aberta = votacoes.find((v) => v.status === "ABERTA");
  const encerradas = votacoes
    .filter((v) => v.status === "ENCERRADA")
    .sort((a, b) => (b.encerradaEm ?? "").localeCompare(a.encerradaEm ?? ""));
  return {
    votacaoAberta: aberta ? paraVotacaoMvpDemo(aberta, membros) : null,
    ultimaVotacaoEncerrada: encerradas[0]
      ? paraVotacaoMvpDemo(encerradas[0], membros)
      : null,
  };
}

// ── Chamadas de API + Fallback Modo Demo ──

export async function obterEstadoVotacaoMvp(
  token: string,
  rachaId: string
): Promise<EstadoVotacaoMvp> {
  if (isDemoToken(token)) {
    const membros = await listarMembros(token, rachaId);
    return estadoDemo(rachaId, membros);
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/mvp/atual`,
    {},
    token
  );
  const obj = comoObjeto(data) ?? {};
  return {
    votacaoAberta: normalizarVotacao(obj.votacaoAberta),
    ultimaVotacaoEncerrada: normalizarVotacao(obj.ultimaVotacaoEncerrada),
  };
}

export async function abrirVotacaoMvp(
  token: string,
  rachaId: string,
  titulo?: string
): Promise<VotacaoMvp> {
  const tituloLimpo = titulo?.trim() ?? "";

  if (isDemoToken(token)) {
    const membros = await listarMembros(token, rachaId);
    if (!ehAdminDemo(membros)) {
      throw new ApiError(403, "Apenas o administrador do racha pode abrir uma votação de MVP.");
    }
    const votacoes = obterVotacoesDemo(rachaId);
    if (votacoes.some((v) => v.status === "ABERTA")) {
      throw new ApiError(409, "Já existe uma votação de MVP aberta neste racha.");
    }
    const nova: VotacaoDemo = {
      id: `mvp-demo-${Date.now()}`,
      rachaId,
      titulo: tituloLimpo || null,
      status: "ABERTA",
      abertaPorNome: DEMO_USERNAME,
      abertaEm: new Date().toISOString(),
      encerradaEm: null,
      votos: {},
    };
    salvarVotacoesDemo(rachaId, [...votacoes, nova]);
    return paraVotacaoMvpDemo(nova, membros);
  }

  const data = await comMensagensMvp(
    apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}/mvp/votacoes`,
      {
        method: "POST",
        body: JSON.stringify(tituloLimpo ? { titulo: tituloLimpo } : {}),
      },
      token
    ),
    {
      403: "Apenas o administrador do racha pode abrir uma votação de MVP.",
      409: "Já existe uma votação de MVP aberta neste racha.",
    }
  );
  const votacao = normalizarVotacao(data);
  if (!votacao) throw new ApiError(500, "Resposta inválida ao abrir a votação.");
  return votacao;
}

export async function votarMvp(
  token: string,
  rachaId: string,
  votacaoId: string,
  candidatoMemberId: string
): Promise<VotacaoMvp> {
  if (isDemoToken(token)) {
    const membros = await listarMembros(token, rachaId);
    const votacoes = obterVotacoesDemo(rachaId);
    const alvo = votacoes.find((v) => v.id === votacaoId);
    if (!alvo) {
      throw new ApiError(404, "Votação de MVP não encontrada.");
    }
    if (alvo.status !== "ABERTA") {
      throw new ApiError(409, "Esta votação de MVP já foi encerrada.");
    }
    if (!membros.some((m) => m.id === candidatoMemberId)) {
      throw new ApiError(404, "Jogador candidato não encontrado neste racha.");
    }
    const atualizada: VotacaoDemo = {
      ...alvo,
      votos: { ...alvo.votos, [DEMO_USER_ID]: candidatoMemberId },
    };
    salvarVotacoesDemo(
      rachaId,
      votacoes.map((v) => (v.id === votacaoId ? atualizada : v))
    );
    return paraVotacaoMvpDemo(atualizada, membros);
  }

  const data = await comMensagensMvp(
    apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}/mvp/votacoes/${votacaoId}/voto`,
      {
        method: "PUT",
        body: JSON.stringify({ candidatoMemberId }),
      },
      token
    ),
    {
      404: "Votação ou jogador candidato não encontrado.",
      409: "Esta votação de MVP já foi encerrada.",
    }
  );
  const votacao = normalizarVotacao(data);
  if (!votacao) throw new ApiError(500, "Resposta inválida ao registrar o voto.");
  return votacao;
}

export async function encerrarVotacaoMvp(
  token: string,
  rachaId: string,
  votacaoId: string
): Promise<VotacaoMvp> {
  if (isDemoToken(token)) {
    const membros = await listarMembros(token, rachaId);
    if (!ehAdminDemo(membros)) {
      throw new ApiError(403, "Apenas o administrador do racha pode encerrar a votação.");
    }
    const votacoes = obterVotacoesDemo(rachaId);
    const alvo = votacoes.find((v) => v.id === votacaoId);
    if (!alvo) {
      throw new ApiError(404, "Votação de MVP não encontrada.");
    }
    if (alvo.status !== "ABERTA") {
      throw new ApiError(409, "Esta votação de MVP já foi encerrada.");
    }
    const encerrada: VotacaoDemo = {
      ...alvo,
      status: "ENCERRADA",
      encerradaEm: new Date().toISOString(),
      apuracaoFinal: apurarVotosDemo(alvo.votos, membros),
    };
    salvarVotacoesDemo(
      rachaId,
      votacoes.map((v) => (v.id === votacaoId ? encerrada : v))
    );
    return paraVotacaoMvpDemo(encerrada, membros);
  }

  const data = await comMensagensMvp(
    apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}/mvp/votacoes/${votacaoId}/encerrar`,
      { method: "POST" },
      token
    ),
    {
      403: "Apenas o administrador do racha pode encerrar a votação.",
      404: "Votação de MVP não encontrada.",
      409: "Esta votação de MVP já foi encerrada.",
    }
  );
  const votacao = normalizarVotacao(data);
  if (!votacao) throw new ApiError(500, "Resposta inválida ao encerrar a votação.");
  return votacao;
}

export async function obterRankingMvp(
  token: string,
  rachaId: string
): Promise<RankingMvpItem[]> {
  if (isDemoToken(token)) {
    const membros = await listarMembros(token, rachaId);
    const titulos = new Map<string, number>();
    for (const v of obterVotacoesDemo(rachaId)) {
      if (v.status !== "ENCERRADA") continue;
      const vencedor = v.apuracaoFinal?.[0];
      if (vencedor && vencedor.votos > 0) {
        titulos.set(vencedor.memberId, (titulos.get(vencedor.memberId) ?? 0) + 1);
      }
    }
    return membros
      .map((m) => ({
        memberId: m.id,
        usuarioId: m.userId ?? null,
        nomeJogador: m.nome,
        posicao: m.posicao,
        nota: m.notaInicial,
        totalMvps: titulos.get(m.id) ?? 0,
      }))
      .sort(
        (a, b) =>
          b.totalMvps - a.totalMvps ||
          b.nota - a.nota ||
          a.nomeJogador.localeCompare(b.nomeJogador, "pt-BR")
      )
      .map((item, idx) => ({ ...item, posicaoRanking: idx + 1 }));
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/mvp/ranking`,
    {},
    token
  );
  const lista = Array.isArray(data) ? data : [];
  return lista
    .map(normalizarItemRanking)
    .filter((i): i is RankingMvpItem => i !== null);
}
