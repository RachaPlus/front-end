import { apiRequest, ApiError } from "./apiClient";
import { isDemoToken } from "./tokenService";

export interface MvpVencedorInfo {
  memberId: string;
  nomeJogador: string;
  posicao: string;
  nota: number;
  votos?: number;
}

export interface VotacaoMvpAtiva {
  id: string;
  status: "ABERTA" | "ENCERRADA";
  totalVotos: number;
  meuVotoMemberId: string | null;
  mvpVencedor: MvpVencedorInfo | null;
  criadoEm: string;
}

export interface RankingMvpItem {
  memberId: string;
  nomeJogador: string;
  posicao: string;
  nota: number;
  totalMvps: number;
}

const DEMO_MVP_VOTACAO_PREFIX = "rachaplus:demo:mvp:votacao:";

export async function obterVotacaoAtiva(
  token: string,
  rachaId: string
): Promise<VotacaoMvpAtiva | null> {
  if (isDemoToken(token)) {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(`${DEMO_MVP_VOTACAO_PREFIX}${rachaId}`);
      return raw ? (JSON.parse(raw) as VotacaoMvpAtiva) : null;
    } catch {
      return null;
    }
  }

  try {
    const data = await apiRequest<VotacaoMvpAtiva | null>(
      `/api/v1/rachas/${rachaId}/mvp/votacoes/ativa`,
      {},
      token
    );
    return data ?? null;
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 204) {
      return null;
    }
    throw erro;
  }
}

export async function abrirVotacaoMvp(
  token: string,
  rachaId: string
): Promise<VotacaoMvpAtiva> {
  if (isDemoToken(token)) {
    const nova: VotacaoMvpAtiva = {
      id: `demo-vot-${Date.now()}`,
      status: "ABERTA",
      totalVotos: 0,
      meuVotoMemberId: null,
      mvpVencedor: null,
      criadoEm: new Date().toISOString(),
    };
    if (typeof window !== "undefined") {
      localStorage.setItem(
        `${DEMO_MVP_VOTACAO_PREFIX}${rachaId}`,
        JSON.stringify(nova)
      );
    }
    return nova;
  }

  return apiRequest<VotacaoMvpAtiva>(
    `/api/v1/rachas/${rachaId}/mvp/votacoes`,
    { method: "POST" },
    token
  );
}

export async function votarMvp(
  token: string,
  rachaId: string,
  votacaoId: string,
  memberId: string
): Promise<VotacaoMvpAtiva> {
  if (isDemoToken(token)) {
    const atual = await obterVotacaoAtiva(token, rachaId);
    const jaTinhaVoto = Boolean(atual?.meuVotoMemberId);
    const atualizada: VotacaoMvpAtiva = {
      id: votacaoId,
      status: "ABERTA",
      totalVotos: (atual?.totalVotos ?? 0) + (jaTinhaVoto ? 0 : 1),
      meuVotoMemberId: memberId,
      mvpVencedor: null,
      criadoEm: atual?.criadoEm ?? new Date().toISOString(),
    };
    if (typeof window !== "undefined") {
      localStorage.setItem(
        `${DEMO_MVP_VOTACAO_PREFIX}${rachaId}`,
        JSON.stringify(atualizada)
      );
    }
    return atualizada;
  }

  return apiRequest<VotacaoMvpAtiva>(
    `/api/v1/rachas/${rachaId}/mvp/votacoes/${votacaoId}/votos`,
    {
      method: "POST",
      body: JSON.stringify({ memberId }),
    },
    token
  );
}

export async function encerrarVotacaoMvp(
  token: string,
  rachaId: string,
  votacaoId: string,
  fallbackVencedor?: MvpVencedorInfo | null
): Promise<VotacaoMvpAtiva> {
  if (isDemoToken(token)) {
    const atual = await obterVotacaoAtiva(token, rachaId);
    const encerrada: VotacaoMvpAtiva = {
      id: votacaoId,
      status: "ENCERRADA",
      totalVotos: atual?.totalVotos ?? 1,
      meuVotoMemberId: atual?.meuVotoMemberId ?? null,
      mvpVencedor: fallbackVencedor ?? {
        memberId: atual?.meuVotoMemberId ?? "m-1",
        nomeJogador: "MVP Eleito",
        posicao: "Atacante",
        nota: 4.8,
      },
      criadoEm: atual?.criadoEm ?? new Date().toISOString(),
    };
    if (typeof window !== "undefined") {
      localStorage.setItem(
        `${DEMO_MVP_VOTACAO_PREFIX}${rachaId}`,
        JSON.stringify(encerrada)
      );
    }
    return encerrada;
  }

  return apiRequest<VotacaoMvpAtiva>(
    `/api/v1/rachas/${rachaId}/mvp/votacoes/${votacaoId}/encerrar`,
    { method: "POST" },
    token
  );
}

export async function obterRankingMvp(
  token: string,
  rachaId: string
): Promise<RankingMvpItem[]> {
  if (isDemoToken(token)) {
    return [
      {
        memberId: "demo-1",
        nomeJogador: "Rafael",
        posicao: "ATACANTE",
        nota: 5.0,
        totalMvps: 4,
      },
      {
        memberId: "demo-2",
        nomeJogador: "demo_player",
        posicao: "MEIO_CAMPISTA",
        nota: 4.5,
        totalMvps: 3,
      },
      {
        memberId: "demo-3",
        nomeJogador: "Gabriel",
        posicao: "GOLEIRO",
        nota: 4.5,
        totalMvps: 2,
      },
    ];
  }

  return apiRequest<RankingMvpItem[]>(
    `/api/v1/rachas/${rachaId}/mvp/ranking`,
    {},
    token
  );
}
