import { apiRequest } from "./apiClient";
import { isDemoToken } from "./tokenService";
import type { EsporteRachaChave } from "../constants/posicoes";

export const POST_AUTH_REDIRECT_KEY = "rachaplus:post_auth_redirect";

export function salvarRetornoPosAuth(url: string) {
  if (typeof window === "undefined") return;
  if (url.startsWith("/")) {
    sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, url);
  }
}

export function consumirRetornoPosAuth(): string | null {
  if (typeof window === "undefined") return null;
  const dest = new URLSearchParams(window.location.search).get("redirect");
  if (dest && dest.startsWith("/")) {
    sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    return dest;
  }
  const salvo = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY);
  if (salvo && salvo.startsWith("/")) {
    sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    return salvo;
  }
  return null;
}

export interface GerarConviteResponse {
  codigo: string;
  rachaId: string;
  nomeRacha: string;
  esporte: EsporteRachaChave | string;
}

export interface PerfilVirtualDisponivel {
  id: string;
  nomeJogador: string;
  posicao: string;
  nota: number;
}

export interface ConviteDetalhesResponse {
  rachaId: string;
  nomeRacha: string;
  esporte: EsporteRachaChave | string;
  jaEMembro: boolean;
  solicitacaoPendente: boolean;
  perfisDisponiveis: PerfilVirtualDisponivel[];
}

export type SolicitarEntradaPayload =
  | {
      tipo: "REIVINDICAR";
      memberId: string;
    }
  | {
      tipo: "NOVO_PERFIL";
      nome: string;
      posicao: string;
    };

export type TipoSolicitacao = "REIVINDICAR" | "NOVO_PERFIL";
export type StatusSolicitacao = "PENDENTE" | "APROVADA" | "RECUSADA";

export interface SolicitacaoEntrada {
  id: string;
  tipo: TipoSolicitacao;
  status: StatusSolicitacao;
  usuarioId: string;
  usernameSolicitante: string;
  memberId?: string | null;
  nomePerfilAlvo?: string | null;
  posicao?: string | null;
  criadoEm: string;
}

const DEMO_SOLICITACOES_PREFIX = "rachaplus:demo:solicitacoes:";

function obterSolicitacoesDemo(rachaId: string): SolicitacaoEntrada[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${DEMO_SOLICITACOES_PREFIX}${rachaId}`);
    if (raw) return JSON.parse(raw) as SolicitacaoEntrada[];
  } catch {
    // ignore
  }
  const iniciais: SolicitacaoEntrada[] = [
    {
      id: "demo-sol-1",
      tipo: "REIVINDICAR",
      status: "PENDENTE",
      usuarioId: "u-rafa",
      usernameSolicitante: "rafa_23",
      memberId: "m-b4",
      nomePerfilAlvo: "Rafael",
      posicao: "ARMADOR",
      criadoEm: new Date(Date.now() - 4 * 60_000).toISOString(),
    },
    {
      id: "demo-sol-2",
      tipo: "NOVO_PERFIL",
      status: "PENDENTE",
      usuarioId: "u-lucas",
      usernameSolicitante: "lucas_99",
      memberId: null,
      nomePerfilAlvo: "Lucas",
      posicao: "ALA",
      criadoEm: new Date(Date.now() - 12 * 60_000).toISOString(),
    },
  ];
  localStorage.setItem(
    `${DEMO_SOLICITACOES_PREFIX}${rachaId}`,
    JSON.stringify(iniciais)
  );
  return iniciais;
}

export async function gerarConvite(
  token: string,
  rachaId: string
): Promise<GerarConviteResponse> {
  if (isDemoToken(token)) {
    return {
      codigo: `demo-${rachaId.slice(0, 8)}`,
      rachaId,
      nomeRacha: "Basquete de Domingo",
      esporte: "BASQUETE",
    };
  }

  return apiRequest<GerarConviteResponse>(
    `/api/v1/rachas/${rachaId}/convite`,
    { method: "POST" },
    token
  );
}

export async function obterConvite(
  token: string,
  codigo: string
): Promise<ConviteDetalhesResponse> {
  if (isDemoToken(token)) {
    return {
      rachaId: "demo-basquete-2",
      nomeRacha: "Basquete de Domingo",
      esporte: "BASQUETE",
      jaEMembro: false,
      solicitacaoPendente: false,
      perfisDisponiveis: [
        { id: "m-b4", nomeJogador: "Rafael", posicao: "ARMADOR", nota: 4.3 },
        { id: "m-b6", nomeJogador: "Pedro", posicao: "PIVO", nota: 4.7 },
        { id: "m-b5", nomeJogador: "Cauã", posicao: "ALA", nota: 4.1 },
        { id: "m-b8", nomeJogador: "Mateus", posicao: "ARMADOR", nota: 3.9 },
      ],
    };
  }

  return apiRequest<ConviteDetalhesResponse>(
    `/api/v1/convites/${encodeURIComponent(codigo)}`,
    {},
    token
  );
}

export async function solicitarEntrada(
  token: string,
  codigo: string,
  payload: SolicitarEntradaPayload
): Promise<SolicitacaoEntrada> {
  if (isDemoToken(token)) {
    return {
      id: `demo-sol-${Date.now()}`,
      tipo: payload.tipo,
      status: "PENDENTE",
      usuarioId: "demo-user-id",
      usernameSolicitante: "demo_player",
      memberId: payload.tipo === "REIVINDICAR" ? payload.memberId : null,
      nomePerfilAlvo: payload.tipo === "NOVO_PERFIL" ? payload.nome : "Perfil",
      posicao: payload.tipo === "NOVO_PERFIL" ? payload.posicao : null,
      criadoEm: new Date().toISOString(),
    };
  }

  return apiRequest<SolicitacaoEntrada>(
    `/api/v1/convites/${encodeURIComponent(codigo)}/solicitar`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function listarSolicitacoesPendentes(
  token: string,
  rachaId: string
): Promise<SolicitacaoEntrada[]> {
  if (isDemoToken(token)) {
    return obterSolicitacoesDemo(rachaId).filter((s) => s.status === "PENDENTE");
  }

  return apiRequest<SolicitacaoEntrada[]>(
    `/api/v1/rachas/${rachaId}/solicitacoes`,
    {},
    token
  );
}

export async function aprovarSolicitacao(
  token: string,
  rachaId: string,
  solicitacaoId: string
): Promise<void> {
  if (isDemoToken(token)) {
    const atuais = obterSolicitacoesDemo(rachaId).filter(
      (s) => s.id !== solicitacaoId
    );
    if (typeof window !== "undefined") {
      localStorage.setItem(
        `${DEMO_SOLICITACOES_PREFIX}${rachaId}`,
        JSON.stringify(atuais)
      );
    }
    return;
  }

  await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/solicitacoes/${solicitacaoId}/aprovar`,
    { method: "POST" },
    token
  );
}

export async function recusarSolicitacao(
  token: string,
  rachaId: string,
  solicitacaoId: string
): Promise<void> {
  if (isDemoToken(token)) {
    const atuais = obterSolicitacoesDemo(rachaId).filter(
      (s) => s.id !== solicitacaoId
    );
    if (typeof window !== "undefined") {
      localStorage.setItem(
        `${DEMO_SOLICITACOES_PREFIX}${rachaId}`,
        JSON.stringify(atuais)
      );
    }
    return;
  }

  await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/solicitacoes/${solicitacaoId}/recusar`,
    { method: "POST" },
    token
  );
}
