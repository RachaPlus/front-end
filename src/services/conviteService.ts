import { apiRequest, ApiError } from "./apiClient";
import { DEMO_USERNAME, isDemoToken } from "./tokenService";
import { normalizarCodigoPosicao } from "../constants/posicoes";
import { normalizarMembro, type MembroRacha } from "./rachaService";

export type TipoSolicitacao = "REIVINDICAR" | "NOVO_PERFIL";
export type StatusSolicitacao = "PENDENTE" | "APROVADA" | "RECUSADA";

export interface ConviteGerado {
  codigo: string;
  rachaId: string;
  nomeRacha: string;
  esporte: string;
}

export interface PerfilDisponivel {
  id: string;
  nomeJogador: string;
  posicao: string;
  nota: number;
}

export interface ConviteDetalhes {
  rachaId: string;
  nomeRacha: string;
  esporte: string;
  jaEMembro: boolean;
  solicitacaoPendente: boolean;
  perfisDisponiveis: PerfilDisponivel[];
}

export type PayloadSolicitarEntrada =
  | { tipo: "REIVINDICAR"; memberId: string }
  | { tipo: "NOVO_PERFIL"; nome?: string; posicao: string };

export interface SolicitacaoEntrada {
  id: string;
  tipo: TipoSolicitacao;
  status: StatusSolicitacao;
  usuarioId: string;
  usernameSolicitante: string;
  memberId?: string;
  nomePerfilAlvo?: string;
  posicao?: string;
  criadoEm: string;
}

// ── Modo Demo (persistência em localStorage) ──
const DEMO_RACHAS_KEY = "rachaplus:demo:rachas";
const DEMO_MEMBERS_PREFIX = "rachaplus:demo:members:";
const DEMO_CONVITES_KEY = "rachaplus:demo:convites";
const DEMO_SOLICITACOES_PREFIX = "rachaplus:demo:solicitacoes:";

interface DemoRachaResumo {
  id: string;
  nome: string;
  esporte: string;
  confirmados?: number;
}

function obterMapaConvitesDemo(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const salvo = localStorage.getItem(DEMO_CONVITES_KEY);
    if (salvo) return JSON.parse(salvo) as Record<string, string>;
  } catch {
    // ignore
  }
  return {};
}

function salvarMapaConvitesDemo(mapa: Record<string, string>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(DEMO_CONVITES_KEY, JSON.stringify(mapa));
}

function obterRachasDemoLocais(): DemoRachaResumo[] {
  if (typeof window === "undefined") return [];
  try {
    const salvo = localStorage.getItem(DEMO_RACHAS_KEY);
    if (salvo) return JSON.parse(salvo) as DemoRachaResumo[];
  } catch {
    // ignore
  }
  return [
    { id: "demo-futebol-1", nome: "Pelada de Sexta", esporte: "Futebol" },
    { id: "demo-basquete-2", nome: "Basquete de Domingo", esporte: "Basquete" },
    { id: "demo-volei-3", nome: "Vôlei de Quarta", esporte: "Vôlei" },
  ];
}

function obterMembrosDemoLocais(rachaId: string): MembroRacha[] {
  if (typeof window === "undefined") return [];
  try {
    const salvo = localStorage.getItem(`${DEMO_MEMBERS_PREFIX}${rachaId}`);
    if (salvo) {
      const lista = JSON.parse(salvo) as Record<string, unknown>[];
      return lista.map((m) => normalizarMembro(m));
    }
  } catch {
    // ignore
  }
  return [];
}

function obterSolicitacoesDemo(rachaId: string, esporte?: string): SolicitacaoEntrada[] {
  if (typeof window === "undefined") return [];
  const chave = `${DEMO_SOLICITACOES_PREFIX}${rachaId}`;
  try {
    const salvo = localStorage.getItem(chave);
    if (salvo) return JSON.parse(salvo) as SolicitacaoEntrada[];
  } catch {
    // ignore
  }

  const esp = (esporte ?? "").toLowerCase();
  const membros = obterMembrosDemoLocais(rachaId);
  const virtuais = membros.filter((m) => !m.userId);
  const primeiroVirtual = virtuais[0];
  const posExemplo = esp.includes("basquet")
    ? "ALA"
    : esp.includes("volei") || esp.includes("vôlei")
      ? "PONTEIRO"
      : "ATACANTE";

  const iniciais: SolicitacaoEntrada[] = [];
  if (primeiroVirtual) {
    iniciais.push({
      id: `sol-demo-1-${rachaId}`,
      tipo: "REIVINDICAR",
      status: "PENDENTE",
      usuarioId: "demo-convidado-1",
      usernameSolicitante: `${primeiroVirtual.nome.toLowerCase().replace(/\s+/g, "_")}_23`,
      memberId: primeiroVirtual.id,
      nomePerfilAlvo: primeiroVirtual.nome,
      posicao: primeiroVirtual.posicao,
      criadoEm: new Date().toISOString(),
    });
  }
  iniciais.push({
    id: `sol-demo-2-${rachaId}`,
    tipo: "NOVO_PERFIL",
    status: "PENDENTE",
    usuarioId: "demo-convidado-2",
    usernameSolicitante: "lucas_99",
    nomePerfilAlvo: "lucas_99",
    posicao: posExemplo,
    criadoEm: new Date().toISOString(),
  });

  localStorage.setItem(chave, JSON.stringify(iniciais));
  return iniciais;
}

function salvarSolicitacoesDemo(rachaId: string, lista: SolicitacaoEntrada[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${DEMO_SOLICITACOES_PREFIX}${rachaId}`, JSON.stringify(lista));
}

// ── Chamadas de API + Fallback Modo Demo ──

export async function gerarConvite(
  token: string,
  rachaId: string,
  regenerar = false
): Promise<ConviteGerado> {
  if (isDemoToken(token)) {
    const mapa = obterMapaConvitesDemo();
    let codigo = mapa[rachaId];
    if (!codigo || regenerar) {
      codigo = `demo${Math.random().toString(36).slice(2, 10)}`;
      mapa[rachaId] = codigo;
      salvarMapaConvitesDemo(mapa);
    }
    const racha = obterRachasDemoLocais().find((r) => r.id === rachaId);
    return {
      codigo,
      rachaId,
      nomeRacha: racha?.nome ?? "Racha Demo",
      esporte: racha?.esporte ?? "Futebol",
    };
  }

  const query = regenerar ? "?regenerar=true" : "";
  return apiRequest<ConviteGerado>(
    `/api/v1/rachas/${rachaId}/convite${query}`,
    { method: "POST" },
    token
  );
}

export async function obterConvite(
  token: string,
  codigo: string
): Promise<ConviteDetalhes> {
  const codigoLimpo = codigo.trim();
  if (!codigoLimpo) {
    throw new ApiError(404, "Convite inválido ou não encontrado.");
  }

  if (isDemoToken(token)) {
    const mapa = obterMapaConvitesDemo();
    const entrada = Object.entries(mapa).find(([, c]) => c === codigoLimpo);

    if (codigoLimpo === "teste") {
      return {
        rachaId: "demo-basquete-2",
        nomeRacha: "Basquete de Domingo (Demo)",
        esporte: "BASQUETE",
        jaEMembro: false,
        solicitacaoPendente:
          typeof window !== "undefined" &&
          sessionStorage.getItem("rachaplus:demo:pendente:teste") === "1",
        perfisDisponiveis: [
          { id: "m-b2", nomeJogador: "Lucas", posicao: "ALA", nota: 4.0 },
          { id: "m-b3", nomeJogador: "Mateus", posicao: "PIVO", nota: 4.5 },
          { id: "m-b4", nomeJogador: "Rafael", posicao: "ARMADOR", nota: 5.0 },
        ],
      };
    }

    if (!entrada) {
      throw new ApiError(404, "Convite inválido ou não encontrado.");
    }

    const rachaId = entrada[0];
    const racha = obterRachasDemoLocais().find((r) => r.id === rachaId);
    const membros = obterMembrosDemoLocais(rachaId);
    const jaEMembro = membros.some(
      (m) => m.userId === "demo-user-id" || m.username === DEMO_USERNAME
    );
    const pendentes = obterSolicitacoesDemo(rachaId, racha?.esporte);
    const solicitacaoPendente = pendentes.some(
      (s) => s.status === "PENDENTE" && s.usuarioId === "demo-user-id"
    );

    return {
      rachaId,
      nomeRacha: racha?.nome ?? "Racha Demo",
      esporte: racha?.esporte ?? "Futebol",
      jaEMembro,
      solicitacaoPendente,
      perfisDisponiveis: membros
        .filter((m) => !m.userId)
        .map((m) => ({
          id: m.id,
          nomeJogador: m.nome,
          posicao: m.posicao,
          nota: m.notaInicial,
        })),
    };
  }

  return apiRequest<ConviteDetalhes>(
    `/api/v1/convites/${encodeURIComponent(codigoLimpo)}`,
    {},
    token
  );
}

export async function solicitarEntrada(
  token: string,
  codigo: string,
  payload: PayloadSolicitarEntrada
): Promise<SolicitacaoEntrada> {
  const codigoLimpo = codigo.trim();
  const body =
    payload.tipo === "NOVO_PERFIL"
      ? {
          tipo: "NOVO_PERFIL" as const,
          ...(payload.nome?.trim() ? { nome: payload.nome.trim() } : {}),
          posicao: normalizarCodigoPosicao(payload.posicao),
        }
      : {
          tipo: "REIVINDICAR" as const,
          memberId: payload.memberId,
        };

  if (isDemoToken(token)) {
    if (codigoLimpo === "teste") {
      if (typeof window !== "undefined") {
        sessionStorage.setItem("rachaplus:demo:pendente:teste", "1");
      }
      return {
        id: `sol-demo-${Date.now()}`,
        tipo: body.tipo,
        status: "PENDENTE",
        usuarioId: "demo-user-id",
        usernameSolicitante: DEMO_USERNAME,
        memberId: body.tipo === "REIVINDICAR" ? body.memberId : undefined,
        nomePerfilAlvo: body.tipo === "NOVO_PERFIL" ? DEMO_USERNAME : "Rafael",
        posicao: body.tipo === "NOVO_PERFIL" ? body.posicao : "ARMADOR",
        criadoEm: new Date().toISOString(),
      };
    }

    const mapa = obterMapaConvitesDemo();
    const entrada = Object.entries(mapa).find(([, c]) => c === codigoLimpo);
    if (!entrada) {
      throw new ApiError(404, "Convite inválido ou não encontrado.");
    }
    const rachaId = entrada[0];
    const existentes = obterSolicitacoesDemo(rachaId);
    const nova: SolicitacaoEntrada = {
      id: `sol-demo-${Date.now()}`,
      tipo: body.tipo,
      status: "PENDENTE",
      usuarioId: "demo-user-id",
      usernameSolicitante: DEMO_USERNAME,
      memberId: body.tipo === "REIVINDICAR" ? body.memberId : undefined,
      nomePerfilAlvo: body.tipo === "NOVO_PERFIL" ? DEMO_USERNAME : undefined,
      posicao: body.tipo === "NOVO_PERFIL" ? body.posicao : undefined,
      criadoEm: new Date().toISOString(),
    };
    salvarSolicitacoesDemo(rachaId, [...existentes, nova]);
    return nova;
  }

  return apiRequest<SolicitacaoEntrada>(
    `/api/v1/convites/${encodeURIComponent(codigoLimpo)}/solicitar`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    token
  );
}

export async function listarSolicitacoesPendentes(
  token: string,
  rachaId: string
): Promise<SolicitacaoEntrada[]> {
  if (isDemoToken(token)) {
    const racha = obterRachasDemoLocais().find((r) => r.id === rachaId);
    return obterSolicitacoesDemo(rachaId, racha?.esporte).filter(
      (s) => s.status === "PENDENTE"
    );
  }

  const data = await apiRequest<SolicitacaoEntrada[]>(
    `/api/v1/rachas/${rachaId}/solicitacoes`,
    {},
    token
  );
  return Array.isArray(data) ? data : [];
}

export async function aprovarSolicitacao(
  token: string,
  rachaId: string,
  solicitacaoId: string
): Promise<MembroRacha> {
  if (isDemoToken(token)) {
    const todas = obterSolicitacoesDemo(rachaId);
    const alvoSol = todas.find((s) => s.id === solicitacaoId);
    if (!alvoSol) {
      throw new ApiError(404, "Solicitação não encontrada.");
    }

    const membros = obterMembrosDemoLocais(rachaId);
    let membroResult: MembroRacha | undefined;

    if (alvoSol.tipo === "REIVINDICAR" && alvoSol.memberId) {
      const atualizados = membros.map((m) => {
        if (m.id !== alvoSol.memberId) return m;
        membroResult = {
          ...m,
          nome: alvoSol.usernameSolicitante,
          userId: alvoSol.usuarioId,
          username: alvoSol.usernameSolicitante,
        };
        return membroResult;
      });
      if (typeof window !== "undefined") {
        localStorage.setItem(
          `${DEMO_MEMBERS_PREFIX}${rachaId}`,
          JSON.stringify(atualizados)
        );
      }
    } else {
      membroResult = {
        id: `m-${Date.now()}`,
        nome: alvoSol.usernameSolicitante,
        posicao: alvoSol.posicao ?? "",
        notaInicial: 3.0,
        totalAvaliacoes: 0,
        papel: "PLAYER",
        userId: alvoSol.usuarioId,
        username: alvoSol.usernameSolicitante,
      };
      const atualizados = [...membros, membroResult];
      if (typeof window !== "undefined") {
        localStorage.setItem(
          `${DEMO_MEMBERS_PREFIX}${rachaId}`,
          JSON.stringify(atualizados)
        );
        const rachas = obterRachasDemoLocais().map((r) =>
          r.id === rachaId ? { ...r, confirmados: atualizados.length } : r
        );
        localStorage.setItem(DEMO_RACHAS_KEY, JSON.stringify(rachas));
      }
    }

    const restantes = todas.filter((s) => s.id !== solicitacaoId);
    salvarSolicitacoesDemo(rachaId, restantes);

    if (!membroResult) {
      throw new ApiError(400, "Perfil virtual alvo não encontrado.");
    }
    return membroResult;
  }

  const data = await apiRequest<Record<string, unknown>>(
    `/api/v1/rachas/${rachaId}/solicitacoes/${solicitacaoId}/aprovar`,
    { method: "POST" },
    token
  );

  return normalizarMembro(data ?? {});
}

export async function recusarSolicitacao(
  token: string,
  rachaId: string,
  solicitacaoId: string
): Promise<void> {
  if (isDemoToken(token)) {
    const todas = obterSolicitacoesDemo(rachaId);
    salvarSolicitacoesDemo(
      rachaId,
      todas.filter((s) => s.id !== solicitacaoId)
    );
    return;
  }

  await apiRequest<void>(
    `/api/v1/rachas/${rachaId}/solicitacoes/${solicitacaoId}/recusar`,
    { method: "POST" },
    token
  );
}
