import { apiRequest, ApiError } from "./apiClient";
import { DEMO_USERNAME, isDemoToken } from "./tokenService";
import {
  identificarEsporte,
  normalizarCodigoPosicao,
} from "../constants/posicoes";
import { calcularOvrPonderado } from "../constants/atributosEsporte";
import { equilibrarTimesDemo } from "../utils/equilibrioDemo";

export type TipoAvaliacao = "GERAL" | "AVANCADA";
export type PrioridadeEquilibrio = "POSICAO_E_NOTA" | "APENAS_NOTA";

export interface Racha {
  id: string;
  nome: string;
  descricao?: string;
  esporte: string;
  data?: string; // formato ISO: AAAA-MM-DD
  horario?: string; // HH:MM
  local?: string;
  confirmados: number;
  vagas?: number;
}

export interface MembroRacha {
  id: string;
  nome: string;
  posicao: string;
  notaInicial: number;
  minhaNota?: number;
  meuTipoAvaliacao?: TipoAvaliacao;
  meusAtributos?: Record<string, number>;
  mediaAtributos?: Record<string, number>;
  totalAvaliacoes?: number;
  papel?: string;
  userId?: string;
  username?: string;
}

export interface SalvarMembroDTO {
  nome: string;
  posicao: string;
  notaInicial?: number;
}

/**
 * Edição de membro: o nome é opcional para perfis vinculados a uma conta
 * (o nome exibido continua sendo o username) — nesse caso envia só a posição.
 */
export interface AtualizarMembroDTO {
  nome?: string;
  posicao: string;
}

export type PayloadAvaliacao =
  | { tipo: "GERAL"; nota: number }
  | { tipo: "AVANCADA"; atributos: Record<string, number> };

export interface TimeEquilibradoAPI {
  id: number;
  nome: string;
  mediaOvr: number;
  travado: boolean;
  jogadores: MembroRacha[];
}

export interface GrupoDeForaAPI {
  nome: string;
  mediaOvr: number;
  jogadores: MembroRacha[];
}

export interface ResultadoEquilibrioTimes {
  times: TimeEquilibradoAPI[];
  deFora: GrupoDeForaAPI | null;
}

export interface EquilibrarTimesOpcoes {
  timesTravados?: string[][];
  partidasJogadas?: Record<string, number>;
  prioridadeEquilibrio?: PrioridadeEquilibrio;
  /** memberId → posição usada só neste sorteio (não altera a posição oficial). */
  posicoesTemporarias?: Record<string, string>;
}

type Bruto = Record<string, unknown>;

// Pega o primeiro campo existente entre vários nomes possíveis
function pegar(obj: Bruto, chaves: string[]): unknown {
  for (const chave of chaves) {
    const valor = obj[chave];
    if (valor !== undefined && valor !== null && valor !== "") return valor;
  }
  return undefined;
}

function texto(valor: unknown): string | undefined {
  return typeof valor === "string" ? valor : undefined;
}

function numero(valor: unknown): number | undefined {
  if (typeof valor === "number" && !Number.isNaN(valor)) return valor;
  if (typeof valor === "string" && valor.trim() !== "") {
    const convertido = Number(valor);
    if (!Number.isNaN(convertido)) return convertido;
  }
  return undefined;
}

function arredondar1Casa(valor: number): number {
  return Number(valor.toFixed(1));
}

function converterMapaAtributos(
  bruto: unknown
): Record<string, number> | undefined {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) {
    return undefined;
  }
  const resultado: Record<string, number> = {};
  for (const [chave, valor] of Object.entries(bruto as Bruto)) {
    const num = numero(valor);
    if (num !== undefined) {
      resultado[chave] = arredondar1Casa(num);
    }
  }
  return Object.keys(resultado).length > 0 ? resultado : undefined;
}

function converterTipoAvaliacao(valor: unknown): TipoAvaliacao | undefined {
  if (valor === "GERAL" || valor === "AVANCADA") return valor;
  return undefined;
}

function calcularMediaJogadores(jogadores: MembroRacha[]): number {
  if (jogadores.length === 0) return 0;
  const soma = jogadores.reduce((acc, j) => acc + j.notaInicial, 0);
  return arredondar1Casa(soma / jogadores.length);
}

const ESPORTES_EXIBICAO: Record<string, string> = {
  futebol: "Futebol",
  basquete: "Basquete",
  basquetebol: "Basquete",
  volei: "Vôlei",
  voleibol: "Vôlei",
};

// "FUTEBOL" / "volei" / "Vôlei" → "Futebol" / "Vôlei"
function formatarEsporte(valor: string): string {
  const chave = valor
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return (
    ESPORTES_EXIBICAO[chave] ??
    valor.charAt(0).toUpperCase() + valor.slice(1).toLowerCase()
  );
}

// Converte o JSON da API para o formato usado nos cards
function normalizarRacha(bruto: Bruto): Racha {
  const dataHora = texto(
    pegar(bruto, ["dataHora", "dataHorario", "dataJogo", "data"])
  );
  let horario = texto(pegar(bruto, ["horario", "hora"]));
  let data: string | undefined;

  if (dataHora) {
    data = dataHora.slice(0, 10);
    if (!horario && dataHora.length > 10) horario = dataHora.slice(11, 16);
  }

  const participantes = bruto["participantes"];

  return {
    id: String(pegar(bruto, ["id", "uuid"]) ?? ""),
    nome: texto(pegar(bruto, ["nome", "name", "titulo"])) ?? "Racha sem nome",
    descricao: texto(pegar(bruto, ["descricao", "description"])),
    esporte: formatarEsporte(
      texto(pegar(bruto, ["esporte", "modalidade", "sport"])) ?? ""
    ),
    data,
    horario: horario?.slice(0, 5),
    local: texto(pegar(bruto, ["local", "localizacao", "endereco"])),
    confirmados:
      numero(
        pegar(bruto, ["confirmados", "qtdConfirmados", "totalConfirmados"])
      ) ?? (Array.isArray(participantes) ? participantes.length : 0),
    vagas: numero(
      pegar(bruto, ["vagas", "limiteJogadores", "maxJogadores", "numeroVagas"])
    ),
  };
}

// ── Dados e Persistência Local para Modo Demo ──
const DEMO_RACHAS_KEY = "rachaplus:demo:rachas";
const DEMO_MEMBERS_PREFIX = "rachaplus:demo:members:";

const DEMO_DEFAULT_RACHAS: Racha[] = [
  {
    id: "demo-futebol-1",
    nome: "Pelada de Sexta",
    descricao: "Society semanal na Arena Parque",
    esporte: "Futebol",
    data: "2026-11-13",
    horario: "19:30",
    local: "Arena Parque",
    confirmados: 14,
    vagas: 14,
  },
  {
    id: "demo-basquete-2",
    nome: "Basquete de Domingo",
    descricao: "Rachão 5x5 meia quadra e quadra toda",
    esporte: "Basquete",
    data: "2026-11-15",
    horario: "09:00",
    local: "Ginásio Central",
    confirmados: 10,
    vagas: 12,
  },
  {
    id: "demo-volei-3",
    nome: "Vôlei de Quarta",
    descricao: "Vôlei misto 6x6",
    esporte: "Vôlei",
    data: "2026-11-11",
    horario: "20:00",
    local: "Quadra Beira-Mar",
    confirmados: 12,
    vagas: 18,
  },
];

function gerarMembrosIniciaisDemo(esporte: string): MembroRacha[] {
  const chave = esporte.toLowerCase();
  if (chave.includes("basquet")) {
    return [
      { id: "m-b1", nome: DEMO_USERNAME, posicao: "ARMADOR", notaInicial: 4.5, totalAvaliacoes: 1, papel: "ADMIN", userId: "demo-user-id", username: DEMO_USERNAME },
      { id: "m-b2", nome: "Lucas", posicao: "ALA", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-b3", nome: "Mateus", posicao: "PIVO", notaInicial: 4.5, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-b4", nome: "Rafael", posicao: "ARMADOR", notaInicial: 5.0, totalAvaliacoes: 2, papel: "PLAYER" },
      { id: "m-b5", nome: "Gabriel", posicao: "ALA", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-b6", nome: "Pedro", posicao: "PIVO", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-b7", nome: "Bruno", posicao: "ALA", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-b8", nome: "Thiago", posicao: "ARMADOR", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-b9", nome: "Diego", posicao: "ALA", notaInicial: 4.5, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-b10", nome: "Gustavo", posicao: "PIVO", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
    ];
  }
  if (chave.includes("volei") || chave.includes("vôlei")) {
    return [
      { id: "m-v1", nome: DEMO_USERNAME, posicao: "LEVANTADOR", notaInicial: 4.5, totalAvaliacoes: 1, papel: "ADMIN", userId: "demo-user-id", username: DEMO_USERNAME },
      { id: "m-v2", nome: "André", posicao: "PONTEIRO", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v3", nome: "Carlos", posicao: "CENTRAL", notaInicial: 4.5, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v4", nome: "Rodrigo", posicao: "OPOSTO", notaInicial: 5.0, totalAvaliacoes: 2, papel: "PLAYER" },
      { id: "m-v5", nome: "Marcos", posicao: "LIBERO", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v6", nome: "Vitor", posicao: "PONTEIRO", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v7", nome: "Henrique", posicao: "LEVANTADOR", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v8", nome: "Caio", posicao: "CENTRAL", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v9", nome: "Leonardo", posicao: "OPOSTO", notaInicial: 4.5, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v10", nome: "Daniel", posicao: "LIBERO", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v11", nome: "Igor", posicao: "PONTEIRO", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
      { id: "m-v12", nome: "Renan", posicao: "CENTRAL", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
    ];
  }
  return [
    { id: "m-f1", nome: DEMO_USERNAME, posicao: "MEIO_CAMPISTA", notaInicial: 4.5, totalAvaliacoes: 1, papel: "ADMIN", userId: "demo-user-id", username: DEMO_USERNAME },
    { id: "m-f2", nome: "Carlos", posicao: "ATACANTE", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f3", nome: "Bruno", posicao: "ZAGUEIRO", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f4", nome: "Gabriel", posicao: "GOLEIRO", notaInicial: 4.5, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f5", nome: "Ricardo", posicao: "GOLEIRO", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f6", nome: "Fernando", posicao: "MEIO_CAMPISTA", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f7", nome: "Lucas", posicao: "ATACANTE", notaInicial: 4.5, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f8", nome: "Matheus", posicao: "ZAGUEIRO", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f9", nome: "Diego", posicao: "MEIO_CAMPISTA", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f10", nome: "Rafael", posicao: "ATACANTE", notaInicial: 5.0, totalAvaliacoes: 2, papel: "PLAYER" },
    { id: "m-f11", nome: "Gustavo", posicao: "ZAGUEIRO", notaInicial: 3.5, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f12", nome: "Thiago", posicao: "MEIO_CAMPISTA", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f13", nome: "Felipe", posicao: "ATACANTE", notaInicial: 4.0, totalAvaliacoes: 1, papel: "PLAYER" },
    { id: "m-f14", nome: "Leonardo", posicao: "ZAGUEIRO", notaInicial: 3.0, totalAvaliacoes: 1, papel: "PLAYER" },
  ];
}

function obterRachasDemo(): Racha[] {
  if (typeof window === "undefined") return DEMO_DEFAULT_RACHAS;
  try {
    const salvo = localStorage.getItem(DEMO_RACHAS_KEY);
    if (salvo) return JSON.parse(salvo) as Racha[];
  } catch {
    // ignore
  }
  localStorage.setItem(DEMO_RACHAS_KEY, JSON.stringify(DEMO_DEFAULT_RACHAS));
  return DEMO_DEFAULT_RACHAS;
}

function salvarRachasDemo(rachas: Racha[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(DEMO_RACHAS_KEY, JSON.stringify(rachas));
}

function obterMembrosDemo(rachaId: string): MembroRacha[] {
  if (typeof window === "undefined") return [];
  const chave = `${DEMO_MEMBERS_PREFIX}${rachaId}`;
  try {
    const salvo = localStorage.getItem(chave);
    if (salvo) {
      const parsed = JSON.parse(salvo) as Bruto[];
      return parsed.map((m) => normalizarMembro(m));
    }
  } catch {
    // ignore
  }
  const racha = obterRachasDemo().find((r) => r.id === rachaId);
  const iniciais = gerarMembrosIniciaisDemo(racha?.esporte ?? "Futebol");
  localStorage.setItem(chave, JSON.stringify(iniciais));
  return iniciais;
}

function salvarMembrosDemo(rachaId: string, membros: MembroRacha[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${DEMO_MEMBERS_PREFIX}${rachaId}`, JSON.stringify(membros));
  const rachas = obterRachasDemo().map((r) =>
    r.id === rachaId ? { ...r, confirmados: membros.length } : r
  );
  salvarRachasDemo(rachas);
}

// GET /api/v1/rachas → lista de rachas (array ou página { content: [...] })
export async function listarRachas(token: string): Promise<Racha[]> {
  if (isDemoToken(token)) {
    return obterRachasDemo();
  }

  const data = await apiRequest<unknown>("/api/v1/rachas", {}, token);

  const lista = Array.isArray(data)
    ? data
    : Array.isArray((data as { content?: unknown } | undefined)?.content)
      ? (data as { content: unknown[] }).content
      : [];

  return lista.map((item) => normalizarRacha(item as Bruto));
}

// Esporte como aparece no modal → valor enviado para a API
const ESPORTE_PARA_API: Record<string, string> = {
  Futebol: "FUTEBOL",
  Basquete: "BASQUETE",
  Vôlei: "VOLEI",
};

export interface NovaRacha {
  nome: string;
  descricao?: string;
  esporte: string;
}

// POST /api/v1/rachas → { nome, descricao, esporte }
export async function criarRacha(
  token: string,
  dados: NovaRacha
): Promise<void> {
  if (isDemoToken(token)) {
    const esporteFormatado = formatarEsporte(dados.esporte);
    const novoId = `demo-${Date.now()}`;
    const membrosIniciais = gerarMembrosIniciaisDemo(esporteFormatado);
    const nova: Racha = {
      id: novoId,
      nome: dados.nome,
      descricao: dados.descricao?.trim() || undefined,
      esporte: esporteFormatado,
      confirmados: membrosIniciais.length,
    };
    const atuais = obterRachasDemo();
    salvarRachasDemo([nova, ...atuais]);
    salvarMembrosDemo(novoId, membrosIniciais);
    return;
  }

  const body: Record<string, string> = {
    nome: dados.nome,
    name: dados.nome,
    esporte: ESPORTE_PARA_API[dados.esporte] ?? dados.esporte.toUpperCase(),
  };

  if (dados.descricao?.trim()) {
    body.descricao = dados.descricao.trim();
    body.description = dados.descricao.trim();
  }

  await apiRequest<unknown>(
    "/api/v1/rachas",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    token
  );
}

export const createRacha = criarRacha;

export function normalizarMembro(bruto: Bruto): MembroRacha {
  const notaBruta = pegar(bruto, [
    "nota",
    "ovr",
    "mediaAvaliacao",
    "notaMedia",
    "notaAtual",
    "notaInicial",
    "rating",
    "nivel",
  ]);
  const notaConvertida = numero(notaBruta);
  const minhaNotaConvertida = numero(pegar(bruto, ["minhaNota"]));
  const totalAvaliacoesConvertido = numero(pegar(bruto, ["totalAvaliacoes"]));

  const usuarioObj =
    bruto["usuario"] && typeof bruto["usuario"] === "object"
      ? (bruto["usuario"] as Bruto)
      : bruto["user"] && typeof bruto["user"] === "object"
        ? (bruto["user"] as Bruto)
        : undefined;

  const userIdBruto =
    pegar(bruto, ["usuarioId", "userId"]) ??
    (usuarioObj ? pegar(usuarioObj, ["id", "uuid"]) : undefined);
  const usernameBruto =
    pegar(bruto, ["username"]) ??
    (usuarioObj ? pegar(usuarioObj, ["username", "nomeUsuario", "nome"]) : undefined);

  const posicaoBruta = texto(pegar(bruto, ["posicao", "position"]));

  return {
    id: String(pegar(bruto, ["id", "memberId", "membroId", "uuid"]) ?? ""),
    nome:
      texto(pegar(bruto, ["nomeJogador", "nome", "name", "username"])) ??
      "Jogador",
    posicao: normalizarCodigoPosicao(posicaoBruta),
    notaInicial: notaConvertida !== undefined ? arredondar1Casa(notaConvertida) : 0,
    minhaNota:
      minhaNotaConvertida !== undefined
        ? arredondar1Casa(minhaNotaConvertida)
        : undefined,
    meuTipoAvaliacao: converterTipoAvaliacao(pegar(bruto, ["meuTipoAvaliacao"])),
    meusAtributos: converterMapaAtributos(bruto["meusAtributos"]),
    mediaAtributos: converterMapaAtributos(bruto["mediaAtributos"]),
    totalAvaliacoes: totalAvaliacoesConvertido,
    papel: texto(pegar(bruto, ["papel", "role"])),
    userId: userIdBruto !== undefined ? String(userIdBruto) : undefined,
    username: texto(usernameBruto),
  };
}

export async function obterRacha(token: string, rachaId: string): Promise<Racha> {
  if (isDemoToken(token)) {
    const encontrado = obterRachasDemo().find((r) => r.id === rachaId);
    return (
      encontrado ?? {
        id: rachaId,
        nome: "Racha Demo",
        esporte: "Futebol",
        confirmados: 0,
      }
    );
  }

  const data = await apiRequest<unknown>(`/api/v1/rachas/${rachaId}`, {}, token);
  return normalizarRacha((data ?? {}) as Bruto);
}

export async function listarMembros(
  token: string,
  rachaId: string
): Promise<MembroRacha[]> {
  if (isDemoToken(token)) {
    return obterMembrosDemo(rachaId);
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/members`,
    {},
    token
  );

  const lista = Array.isArray(data)
    ? data
    : Array.isArray((data as { content?: unknown } | undefined)?.content)
      ? (data as { content: unknown[] }).content
      : [];

  return lista.map((item) => normalizarMembro(item as Bruto));
}

export async function adicionarMembro(
  token: string,
  rachaId: string,
  dados: SalvarMembroDTO
): Promise<MembroRacha> {
  const posicaoCodigo = normalizarCodigoPosicao(dados.posicao);
  const notaInicial =
    dados.notaInicial !== undefined ? arredondar1Casa(dados.notaInicial) : 3.0;

  if (isDemoToken(token)) {
    const novo: MembroRacha = {
      id: `m-${Date.now()}`,
      nome: dados.nome,
      posicao: posicaoCodigo,
      notaInicial,
      totalAvaliacoes: 0,
      papel: "PLAYER",
    };
    const atuais = obterMembrosDemo(rachaId);
    salvarMembrosDemo(rachaId, [...atuais, novo]);
    return novo;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/members`,
    {
      method: "POST",
      body: JSON.stringify({
        nome: dados.nome,
        posicao: posicaoCodigo,
        notaInicial,
      }),
    },
    token
  );

  return normalizarMembro(((data ?? { ...dados, posicao: posicaoCodigo, notaInicial }) as unknown) as Bruto);
}

export async function atualizarMembro(
  token: string,
  rachaId: string,
  memberId: string,
  dados: AtualizarMembroDTO
): Promise<MembroRacha> {
  const posicaoCodigo = normalizarCodigoPosicao(dados.posicao);
  const nomeLimpo = dados.nome?.trim() || undefined;

  if (isDemoToken(token)) {
    const atuais = obterMembrosDemo(rachaId);
    const alvo = atuais.find((m) => m.id === memberId);
    if (!alvo) throw new ApiError(404, "Jogador não encontrado.");
    const souAdmin = atuais.some(
      (m) => m.userId === "demo-user-id" && m.papel === "ADMIN"
    );
    if (!souAdmin && alvo.userId !== "demo-user-id") {
      throw new ApiError(403, "Você só pode editar o seu próprio perfil.");
    }

    let atualizado: MembroRacha = alvo;

    const novosMembros = atuais.map((m) => {
      if (m.id !== memberId) return m;
      let novaNota = m.notaInicial;
      let novaMinhaNota = m.minhaNota;
      if (m.meuTipoAvaliacao === "AVANCADA" && m.meusAtributos) {
        const ponderada = calcularOvrPonderado(posicaoCodigo, m.meusAtributos);
        if (ponderada !== null) {
          novaNota = ponderada;
          novaMinhaNota = ponderada;
        }
      }
      atualizado = {
        ...m,
        // Perfil vinculado mantém o nome da conta
        nome: m.userId ? m.nome : (nomeLimpo ?? m.nome),
        posicao: posicaoCodigo,
        notaInicial: novaNota,
        minhaNota: novaMinhaNota,
      };
      return atualizado;
    });

    salvarMembrosDemo(rachaId, novosMembros);
    return atualizado;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/members/${memberId}`,
    {
      method: "PUT",
      body: JSON.stringify(
        nomeLimpo
          ? { nome: nomeLimpo, posicao: posicaoCodigo }
          : { posicao: posicaoCodigo }
      ),
    },
    token
  ).catch((falha) => {
    // apiClient traduz 403 como "Acesso não autorizado."; contextualiza aqui
    if (falha instanceof ApiError && falha.status === 403) {
      throw new ApiError(
        403,
        "Você só pode editar o seu próprio perfil.",
        falha.fieldErrors
      );
    }
    throw falha;
  });

  return normalizarMembro(
    ((data ?? { nome: nomeLimpo, id: memberId, posicao: posicaoCodigo }) as unknown) as Bruto
  );
}

export async function removerMembro(
  token: string,
  rachaId: string,
  memberId: string
): Promise<void> {
  if (isDemoToken(token)) {
    const atuais = obterMembrosDemo(rachaId);
    salvarMembrosDemo(
      rachaId,
      atuais.filter((m) => m.id !== memberId)
    );
    return;
  }

  await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/members/${memberId}`,
    {
      method: "DELETE",
    },
    token
  );
}

// ── Gestão do racha (renomear, excluir, papéis) ──

export type PapelMembro = "ADMIN" | "PLAYER";

export interface AtualizarRachaDTO {
  nome: string;
  descricao?: string | null;
}

const MSG_SOMENTE_ADMIN = "Apenas administradores podem gerenciar este racha.";
const MSG_ULTIMO_ADMIN = "O racha precisa ter pelo menos um administrador.";
const MSG_PERFIL_VIRTUAL =
  "Perfis virtuais (sem conta vinculada) não podem ser promovidos a administrador.";

// O apiClient traduz 409/403 com mensagens genéricas (cadastro/acesso);
// aqui reescrevemos para o contexto de gestão do racha.
async function comMensagensGestao<T>(
  requisicao: Promise<T>,
  mensagens: Partial<Record<400 | 403 | 404 | 409, string>>
): Promise<T> {
  try {
    return await requisicao;
  } catch (falha) {
    if (falha instanceof ApiError) {
      const msg = mensagens[falha.status as 400 | 403 | 404 | 409];
      // 400 pode trazer mensagem útil do backend: só substitui a genérica
      const manterOriginal =
        falha.status === 400 && !falha.message.startsWith("Dados inválidos");
      if (msg && !manterOriginal) {
        throw new ApiError(falha.status, msg, falha.fieldErrors);
      }
    }
    throw falha;
  }
}

function garantirAdminDemo(rachaId: string): MembroRacha[] {
  const membros = obterMembrosDemo(rachaId);
  const souAdmin = membros.some(
    (m) =>
      (m.userId === "demo-user-id" || m.username === DEMO_USERNAME) &&
      m.papel === "ADMIN"
  );
  if (!souAdmin) throw new ApiError(403, MSG_SOMENTE_ADMIN);
  return membros;
}

// PUT /api/v1/rachas/{id} → { nome, descricao }
export async function atualizarRacha(
  token: string,
  rachaId: string,
  dados: AtualizarRachaDTO
): Promise<Racha> {
  const nome = dados.nome.trim();
  const descricao = dados.descricao?.trim() || null;
  if (!nome) {
    throw new ApiError(400, "Informe o nome do racha.");
  }

  if (isDemoToken(token)) {
    garantirAdminDemo(rachaId);
    const rachas = obterRachasDemo();
    const atual = rachas.find((r) => r.id === rachaId);
    if (!atual) throw new ApiError(404, "Racha não encontrado.");
    const atualizado: Racha = {
      ...atual,
      nome,
      descricao: descricao ?? undefined,
    };
    salvarRachasDemo(rachas.map((r) => (r.id === rachaId ? atualizado : r)));
    return atualizado;
  }

  const data = await comMensagensGestao(
    apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}`,
      {
        method: "PUT",
        body: JSON.stringify({ nome, descricao }),
      },
      token
    ),
    {
      403: MSG_SOMENTE_ADMIN,
      404: "Racha não encontrado.",
      409: "Já existe um racha com este nome.",
    }
  );

  const normalizado = normalizarRacha((data ?? {}) as Bruto);
  return {
    ...normalizado,
    id: normalizado.id || rachaId,
    nome: data ? normalizado.nome : nome,
    descricao: data ? normalizado.descricao : descricao ?? undefined,
  };
}

// DELETE /api/v1/rachas/{id} → 204
export async function excluirRacha(token: string, rachaId: string): Promise<void> {
  if (isDemoToken(token)) {
    garantirAdminDemo(rachaId);
    salvarRachasDemo(obterRachasDemo().filter((r) => r.id !== rachaId));
    if (typeof window !== "undefined") {
      localStorage.removeItem(`${DEMO_MEMBERS_PREFIX}${rachaId}`);
      localStorage.removeItem(`rachaplus:demo:solicitacoes:${rachaId}`);
    }
    return;
  }

  await comMensagensGestao(
    apiRequest<unknown>(`/api/v1/rachas/${rachaId}`, { method: "DELETE" }, token),
    { 403: MSG_SOMENTE_ADMIN, 404: "Racha não encontrado." }
  );
}

// PATCH /api/v1/rachas/{id}/members/{memberId}/papel → { papel }
export async function alterarPapelMembro(
  token: string,
  rachaId: string,
  memberId: string,
  papel: PapelMembro
): Promise<MembroRacha> {
  if (isDemoToken(token)) {
    const membros = garantirAdminDemo(rachaId);
    const alvo = membros.find((m) => m.id === memberId);
    if (!alvo) throw new ApiError(404, "Jogador não encontrado neste racha.");
    if (papel === "ADMIN" && !alvo.userId) {
      throw new ApiError(400, MSG_PERFIL_VIRTUAL);
    }
    if (papel === "PLAYER" && alvo.papel === "ADMIN") {
      const totalAdmins = membros.filter((m) => m.papel === "ADMIN").length;
      if (totalAdmins <= 1) throw new ApiError(409, MSG_ULTIMO_ADMIN);
    }
    const atualizado: MembroRacha = { ...alvo, papel };
    salvarMembrosDemo(
      rachaId,
      membros.map((m) => (m.id === memberId ? atualizado : m))
    );
    return atualizado;
  }

  const data = await comMensagensGestao(
    apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}/members/${memberId}/papel`,
      {
        method: "PATCH",
        body: JSON.stringify({ papel }),
      },
      token
    ),
    {
      400: MSG_PERFIL_VIRTUAL,
      403: MSG_SOMENTE_ADMIN,
      404: "Jogador não encontrado neste racha.",
      409: MSG_ULTIMO_ADMIN,
    }
  );

  const membro = normalizarMembro(((data ?? {}) as unknown) as Bruto);
  return {
    ...membro,
    id: membro.id || memberId,
    papel: membro.papel ?? papel,
  };
}

export async function avaliarMembro(
  token: string,
  rachaId: string,
  memberId: string,
  payload: PayloadAvaliacao
): Promise<MembroRacha> {
  if (isDemoToken(token)) {
    const atuais = obterMembrosDemo(rachaId);
    let resultado: MembroRacha | null = null;

    const atualizados = atuais.map((m) => {
      if (m.id !== memberId) return m;

      const notaDaAvaliacao =
        payload.tipo === "AVANCADA"
          ? (calcularOvrPonderado(m.posicao, payload.atributos) ?? m.notaInicial)
          : arredondar1Casa(payload.nota);

      const jaAvaliou = m.minhaNota !== undefined;
      const qtdAnterior = m.totalAvaliacoes ?? 0;
      const novoTotal = jaAvaliou ? Math.max(1, qtdAnterior) : qtdAnterior + 1;

      let novoOvr = notaDaAvaliacao;
      if (qtdAnterior > 0) {
        if (jaAvaliou) {
          const baseOutros =
            qtdAnterior > 1
              ? (m.notaInicial * qtdAnterior - (m.minhaNota ?? notaDaAvaliacao)) /
                (qtdAnterior - 1)
              : notaDaAvaliacao;
          novoOvr = arredondar1Casa(
            (baseOutros * Math.max(0, qtdAnterior - 1) + notaDaAvaliacao) /
              novoTotal
          );
        } else {
          novoOvr = arredondar1Casa(
            (m.notaInicial * qtdAnterior + notaDaAvaliacao) / novoTotal
          );
        }
      }
      novoOvr = Math.min(5, Math.max(0.5, novoOvr));

      resultado = {
        ...m,
        notaInicial: novoOvr,
        minhaNota: notaDaAvaliacao,
        meuTipoAvaliacao: payload.tipo,
        meusAtributos:
          payload.tipo === "AVANCADA" ? { ...payload.atributos } : undefined,
        mediaAtributos:
          payload.tipo === "AVANCADA" ? { ...payload.atributos } : undefined,
        totalAvaliacoes: novoTotal,
      };
      return resultado;
    });

    salvarMembrosDemo(rachaId, atualizados);
    if (!resultado) {
      throw new Error("Jogador não encontrado.");
    }
    return resultado;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/members/${memberId}/avaliacao`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
    token
  );

  return normalizarMembro((data ?? {}) as Bruto);
}

export async function equilibrarTimes(
  token: string,
  rachaId: string,
  jogadoresConfirmadosIds: string[],
  jogadoresPorTime: number,
  opcoes?: EquilibrarTimesOpcoes
): Promise<ResultadoEquilibrioTimes> {
  if (isDemoToken(token)) {
    const racha = obterRachasDemo().find((r) => r.id === rachaId);
    const esporte = identificarEsporte(racha?.esporte);
    return equilibrarTimesDemo({
      todos: obterMembrosDemo(rachaId),
      confirmadosIds: jogadoresConfirmadosIds,
      jogadoresPorTime,
      esporte,
      timesTravados: opcoes?.timesTravados,
      partidasJogadas: opcoes?.partidasJogadas,
      prioridadeEquilibrio: opcoes?.prioridadeEquilibrio,
      posicoesTemporarias: opcoes?.posicoesTemporarias,
    });
  }

  const body: Record<string, unknown> = {
    jogadoresConfirmadosIds,
    jogadoresPorTime,
  };

  if (opcoes?.timesTravados && opcoes.timesTravados.length > 0) {
    body.timesTravados = opcoes.timesTravados;
  }
  if (
    opcoes?.partidasJogadas &&
    Object.keys(opcoes.partidasJogadas).length > 0
  ) {
    body.partidasJogadas = opcoes.partidasJogadas;
  }
  if (opcoes?.prioridadeEquilibrio) {
    body.prioridadeEquilibrio = opcoes.prioridadeEquilibrio;
  }
  if (
    opcoes?.posicoesTemporarias &&
    Object.keys(opcoes.posicoesTemporarias).length > 0
  ) {
    body.posicoesTemporarias = opcoes.posicoesTemporarias;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/equilibrar-times`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    token
  );

  const obj = (data && typeof data === "object" ? data : {}) as Bruto;

  const timesBrutos =
    pegar(obj, ["times", "teams", "equipes"]) ??
    (Array.isArray(data) ? data : []);
  const listaTimes = Array.isArray(timesBrutos) ? timesBrutos : [];

  const times: TimeEquilibradoAPI[] = listaTimes.map((item, idx) => {
    const tObj = (item && typeof item === "object" ? item : {}) as Bruto;
    const jogadoresBrutos =
      pegar(tObj, ["jogadores", "membros", "players", "integrantes"]) ?? [];
    const jogadores = Array.isArray(jogadoresBrutos)
      ? jogadoresBrutos.map((j) => normalizarMembro(j as Bruto))
      : [];

    const mediaExtraida = numero(
      pegar(tObj, ["mediaNota", "mediaOvr", "ovrMedio", "avgRating", "media"])
    );
    const mediaOvr =
      mediaExtraida !== undefined
        ? arredondar1Casa(mediaExtraida)
        : calcularMediaJogadores(jogadores);

    return {
      id: numero(pegar(tObj, ["id", "numero"])) ?? idx + 1,
      nome:
        texto(pegar(tObj, ["nome", "name", "titulo"])) ?? `Time ${idx + 1}`,
      mediaOvr,
      travado: Boolean(tObj["travado"]),
      jogadores,
    };
  });

  const deForaBruto = obj["deFora"];
  let deFora: GrupoDeForaAPI | null = null;

  if (Array.isArray(deForaBruto)) {
    const jogadores = deForaBruto.map((j) => normalizarMembro(j as Bruto));
    if (jogadores.length > 0) {
      deFora = {
        nome: "De fora",
        mediaOvr: calcularMediaJogadores(jogadores),
        jogadores,
      };
    }
  } else if (deForaBruto && typeof deForaBruto === "object") {
    const dObj = deForaBruto as Bruto;
    const jogadoresBrutos =
      pegar(dObj, ["jogadores", "membros", "players", "integrantes"]) ?? [];
    const jogadores = Array.isArray(jogadoresBrutos)
      ? jogadoresBrutos.map((j) => normalizarMembro(j as Bruto))
      : [];

    if (jogadores.length > 0) {
      const mediaExtraida = numero(
        pegar(dObj, ["mediaNota", "mediaOvr", "ovrMedio", "avgRating", "media"])
      );
      deFora = {
        nome: texto(pegar(dObj, ["nome", "name", "titulo"])) ?? "De fora",
        mediaOvr:
          mediaExtraida !== undefined
            ? arredondar1Casa(mediaExtraida)
            : calcularMediaJogadores(jogadores),
        jogadores,
      };
    }
  }

  return { times, deFora };
}
