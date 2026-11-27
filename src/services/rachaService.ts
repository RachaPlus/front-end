import { apiRequest, ApiError } from "./apiClient";
import { DEMO_USERNAME, isDemoToken } from "./tokenService";
import {
  formatarPosicao,
  normalizarChavePosicao,
  posicaoParaApi,
} from "../constants/posicoes";

export interface Racha {
  id: string;
  nome: string;
  descricao?: string;
  esporte: string;
  data?: string; // formato ISO: AAAA-MM-DD
  horario?: string; // HH:MM
  local?: string;
  status?: "ABERTO" | "EM_ANDAMENTO" | "FINALIZADO";
  confirmados: number;
  vagas?: number;
}

export type TipoAvaliacao = "GERAL" | "AVANCADA";

export type AtributoEsporteChave =
  | "FINALIZACAO"
  | "PASSE_VISAO"
  | "CONTROLE_BOLA"
  | "DEFESA"
  | "FISICO_FORCA"
  | "AGILIDADE"
  | "ARREMESSO"
  | "PASSE"
  | "REBOTE"
  | "SAQUE"
  | "RECEPCAO"
  | "LEVANTAMENTO"
  | "ATAQUE"
  | "BLOQUEIO"
  | "DEFESA_FUNDO";

export interface AtributoMeta {
  chave: AtributoEsporteChave;
  rotulo: string;
  curto: string;
}

export const ATRIBUTOS_POR_ESPORTE: Record<
  "FUTEBOL" | "BASQUETE" | "VOLEI",
  AtributoMeta[]
> = {
  FUTEBOL: [
    { chave: "FINALIZACAO", rotulo: "Finalização", curto: "FIN" },
    { chave: "PASSE_VISAO", rotulo: "Passe e Visão", curto: "PAS" },
    { chave: "CONTROLE_BOLA", rotulo: "Controle de Bola", curto: "CON" },
    { chave: "DEFESA", rotulo: "Defesa", curto: "DEF" },
    { chave: "FISICO_FORCA", rotulo: "Físico e Força", curto: "FIS" },
    { chave: "AGILIDADE", rotulo: "Agilidade", curto: "AGI" },
  ],
  BASQUETE: [
    { chave: "FINALIZACAO", rotulo: "Finalização", curto: "FIN" },
    { chave: "ARREMESSO", rotulo: "Arremesso", curto: "ARR" },
    { chave: "CONTROLE_BOLA", rotulo: "Controle de Bola", curto: "CON" },
    { chave: "PASSE", rotulo: "Passe", curto: "PAS" },
    { chave: "DEFESA", rotulo: "Defesa", curto: "DEF" },
    { chave: "REBOTE", rotulo: "Rebote", curto: "REB" },
  ],
  VOLEI: [
    { chave: "SAQUE", rotulo: "Saque", curto: "SAQ" },
    { chave: "RECEPCAO", rotulo: "Recepção", curto: "REC" },
    { chave: "LEVANTAMENTO", rotulo: "Levantamento", curto: "LEV" },
    { chave: "ATAQUE", rotulo: "Ataque", curto: "ATA" },
    { chave: "BLOQUEIO", rotulo: "Bloqueio", curto: "BLO" },
    { chave: "DEFESA_FUNDO", rotulo: "Defesa de Fundo", curto: "DEF" },
  ],
};

export const PESOS_ARQUETIPO_POSICAO: Record<
  string,
  Partial<Record<AtributoEsporteChave, number>>
> = {
  GOLEIRO: {
    FINALIZACAO: 0.05,
    PASSE_VISAO: 0.1,
    CONTROLE_BOLA: 0.1,
    DEFESA: 0.35,
    FISICO_FORCA: 0.15,
    AGILIDADE: 0.25,
  },
  ZAGUEIRO: {
    FINALIZACAO: 0.05,
    PASSE_VISAO: 0.15,
    CONTROLE_BOLA: 0.1,
    DEFESA: 0.35,
    FISICO_FORCA: 0.25,
    AGILIDADE: 0.1,
  },
  MEIO_CAMPISTA: {
    FINALIZACAO: 0.15,
    PASSE_VISAO: 0.3,
    CONTROLE_BOLA: 0.25,
    DEFESA: 0.1,
    FISICO_FORCA: 0.1,
    AGILIDADE: 0.1,
  },
  ATACANTE: {
    FINALIZACAO: 0.35,
    PASSE_VISAO: 0.1,
    CONTROLE_BOLA: 0.2,
    DEFESA: 0.05,
    FISICO_FORCA: 0.1,
    AGILIDADE: 0.2,
  },
  ARMADOR: {
    FINALIZACAO: 0.15,
    ARREMESSO: 0.2,
    CONTROLE_BOLA: 0.25,
    PASSE: 0.25,
    DEFESA: 0.1,
    REBOTE: 0.05,
  },
  ALA: {
    FINALIZACAO: 0.2,
    ARREMESSO: 0.25,
    CONTROLE_BOLA: 0.15,
    PASSE: 0.1,
    DEFESA: 0.2,
    REBOTE: 0.1,
  },
  PIVO: {
    FINALIZACAO: 0.25,
    ARREMESSO: 0.05,
    CONTROLE_BOLA: 0.05,
    PASSE: 0.1,
    DEFESA: 0.25,
    REBOTE: 0.3,
  },
  LEVANTADOR: {
    SAQUE: 0.15,
    RECEPCAO: 0.1,
    LEVANTAMENTO: 0.4,
    ATAQUE: 0.05,
    BLOQUEIO: 0.1,
    DEFESA_FUNDO: 0.2,
  },
  PONTEIRO: {
    SAQUE: 0.15,
    RECEPCAO: 0.25,
    LEVANTAMENTO: 0.05,
    ATAQUE: 0.25,
    BLOQUEIO: 0.1,
    DEFESA_FUNDO: 0.2,
  },
  CENTRAL: {
    SAQUE: 0.1,
    RECEPCAO: 0.05,
    LEVANTAMENTO: 0.05,
    ATAQUE: 0.35,
    BLOQUEIO: 0.4,
    DEFESA_FUNDO: 0.05,
  },
  OPOSTO: {
    SAQUE: 0.2,
    RECEPCAO: 0.05,
    LEVANTAMENTO: 0.05,
    ATAQUE: 0.4,
    BLOQUEIO: 0.2,
    DEFESA_FUNDO: 0.1,
  },
  LIBERO: {
    SAQUE: 0.05,
    RECEPCAO: 0.45,
    LEVANTAMENTO: 0.1,
    ATAQUE: 0,
    BLOQUEIO: 0,
    DEFESA_FUNDO: 0.4,
  },
};

export function obterPesosPosicao(
  posicaoExibicao: string
): Partial<Record<AtributoEsporteChave, number>> {
  const chave = posicaoExibicao
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[-\s]+/g, "_")
    .toUpperCase();
  return PESOS_ARQUETIPO_POSICAO[chave] ?? {};
}

export function calcularNotaPonderadaLocal(
  posicaoExibicao: string,
  atributos: Partial<Record<AtributoEsporteChave, number>>
): number {
  const pesos = obterPesosPosicao(posicaoExibicao);
  let somaCent = 0;
  let somaPesosCent = 0;
  for (const [k, peso] of Object.entries(pesos)) {
    const pCent = Math.round((peso ?? 0) * 100);
    if (pCent <= 0) continue;
    const val = atributos[k as AtributoEsporteChave];
    if (typeof val === "number" && !Number.isNaN(val)) {
      somaCent += Math.round(val * 10) * pCent;
      somaPesosCent += pCent;
    }
  }
  if (somaPesosCent <= 0) return 4.0;
  return Math.round(somaCent / somaPesosCent) / 10;
}

export type AvaliarMembroPayload =
  | { tipo: "GERAL"; nota: number }
  | {
      tipo: "AVANCADA";
      atributos: Partial<Record<AtributoEsporteChave, number>>;
    };

export interface MembroRacha {
  id: string;
  nome: string;
  posicao: string;
  notaInicial: number;
  minhaNota?: number | null;
  meuTipoAvaliacao?: TipoAvaliacao | null;
  meusAtributos?: Partial<Record<AtributoEsporteChave, number>> | null;
  mediaAtributos?: Partial<Record<AtributoEsporteChave, number>>;
  totalAvaliacoes?: number;
  userId?: string;
  username?: string;
  papel?: "ADMIN" | "PLAYER";
  avatarJson?: string | null;
}

export interface SalvarMembroDTO {
  nome: string;
  posicao: string;
  notaInicial: number;
}

export interface TimeEquilibradoAPI {
  id: number;
  nome: string;
  mediaOvr: number;
  jogadores: MembroRacha[];
}

export interface GrupoDeForaAPI {
  nome?: string;
  mediaOvr: number;
  jogadores: MembroRacha[];
}

export interface ResultadoEquilibrioTimes {
  times: TimeEquilibradoAPI[];
  deFora: GrupoDeForaAPI | null;
}

export type StatusRacha = "ABERTO" | "EM_ANDAMENTO" | "FINALIZADO";

export interface PartidaAtivaAPI {
  ativa: boolean;
  fase: "EM_JOGO" | "INTERVALO" | "PAUSADO";
  timeAId: number;
  timeANome: string;
  placarA: number;
  timeBId: number;
  timeBNome: string;
  placarB: number;
  duracaoMinutos: number;
  intervaloMinutos: number;
  segundosRestantes: number;
  rodando: boolean;
  atualizadoEmEpochMs: number;
  metaPontos?: number;
  melhorDeSets?: number;
  setsA?: number;
  setsB?: number;
  usarCronometro?: boolean;
}

export interface PartidaHistoricoAPI {
  id: string;
  timeANome: string;
  timeBNome: string;
  placarTimeA: number;
  placarTimeB: number;
  detalhePlacar?: string;
  dataPartida?: string;
}

export interface EstadoRachaAPI {
  status: StatusRacha;
  servidorAgoraEpochMs: number;
  formato?: string;
  times: TimeEquilibradoAPI[];
  deFora: GrupoDeForaAPI | null;
  partidaAtual: PartidaAtivaAPI | null;
  partidas: PartidaHistoricoAPI[];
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
  return typeof valor === "number" ? valor : undefined;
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

  const statusBruto = texto(pegar(bruto, ["status"]))?.toUpperCase();
  const status: StatusRacha | undefined =
    statusBruto === "FINALIZADO"
      ? "FINALIZADO"
      : statusBruto === "EM_ANDAMENTO"
        ? "EM_ANDAMENTO"
        : statusBruto === "ABERTO"
          ? "ABERTO"
          : undefined;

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
    status,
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
      { id: "m-b1", nome: DEMO_USERNAME, posicao: "Armador", notaInicial: 4.5, userId: "demo-user-id", username: DEMO_USERNAME },
      { id: "m-b2", nome: "Lucas", posicao: "Ala", notaInicial: 4.0 },
      { id: "m-b3", nome: "Mateus", posicao: "Pivô", notaInicial: 4.5 },
      { id: "m-b4", nome: "Rafael", posicao: "Armador", notaInicial: 5.0 },
      { id: "m-b5", nome: "Gabriel", posicao: "Ala", notaInicial: 3.5 },
      { id: "m-b6", nome: "Pedro", posicao: "Pivô", notaInicial: 4.0 },
      { id: "m-b7", nome: "Bruno", posicao: "Ala", notaInicial: 3.5 },
      { id: "m-b8", nome: "Thiago", posicao: "Armador", notaInicial: 4.0 },
      { id: "m-b9", nome: "Diego", posicao: "Ala", notaInicial: 4.5 },
      { id: "m-b10", nome: "Gustavo", posicao: "Pivô", notaInicial: 3.5 },
    ];
  }
  if (chave.includes("volei") || chave.includes("vôlei")) {
    return [
      { id: "m-v1", nome: DEMO_USERNAME, posicao: "Levantador", notaInicial: 4.5, userId: "demo-user-id", username: DEMO_USERNAME },
      { id: "m-v2", nome: "André", posicao: "Ponteiro", notaInicial: 4.0 },
      { id: "m-v3", nome: "Carlos", posicao: "Central", notaInicial: 4.5 },
      { id: "m-v4", nome: "Rodrigo", posicao: "Oposto", notaInicial: 5.0 },
      { id: "m-v5", nome: "Marcos", posicao: "Líbero", notaInicial: 4.0 },
      { id: "m-v6", nome: "Vitor", posicao: "Ponteiro", notaInicial: 3.5 },
      { id: "m-v7", nome: "Henrique", posicao: "Levantador", notaInicial: 4.0 },
      { id: "m-v8", nome: "Caio", posicao: "Central", notaInicial: 4.0 },
      { id: "m-v9", nome: "Leonardo", posicao: "Oposto", notaInicial: 4.5 },
      { id: "m-v10", nome: "Daniel", posicao: "Líbero", notaInicial: 3.5 },
      { id: "m-v11", nome: "Igor", posicao: "Ponteiro", notaInicial: 4.0 },
      { id: "m-v12", nome: "Renan", posicao: "Central", notaInicial: 3.5 },
    ];
  }
  return [
    { id: "m-f1", nome: DEMO_USERNAME, posicao: "Meio-Campista", notaInicial: 4.5, userId: "demo-user-id", username: DEMO_USERNAME },
    { id: "m-f2", nome: "Carlos", posicao: "Atacante", notaInicial: 4.0 },
    { id: "m-f3", nome: "Bruno", posicao: "Zagueiro", notaInicial: 3.5 },
    { id: "m-f4", nome: "Gabriel", posicao: "Goleiro", notaInicial: 4.5 },
    { id: "m-f5", nome: "Ricardo", posicao: "Goleiro", notaInicial: 4.0 },
    { id: "m-f6", nome: "Fernando", posicao: "Meio-Campista", notaInicial: 4.0 },
    { id: "m-f7", nome: "Lucas", posicao: "Atacante", notaInicial: 4.5 },
    { id: "m-f8", nome: "Matheus", posicao: "Zagueiro", notaInicial: 4.0 },
    { id: "m-f9", nome: "Diego", posicao: "Meio-Campista", notaInicial: 3.5 },
    { id: "m-f10", nome: "Rafael", posicao: "Atacante", notaInicial: 5.0 },
    { id: "m-f11", nome: "Gustavo", posicao: "Zagueiro", notaInicial: 3.5 },
    { id: "m-f12", nome: "Thiago", posicao: "Meio-Campista", notaInicial: 4.0 },
    { id: "m-f13", nome: "Felipe", posicao: "Atacante", notaInicial: 4.0 },
    { id: "m-f14", nome: "Leonardo", posicao: "Zagueiro", notaInicial: 3.0 },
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
    if (salvo) return JSON.parse(salvo) as MembroRacha[];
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

// GET /api/v1/rachas  →  lista de rachas (array ou página { content: [...] })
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
  data?: string;
  horario?: string;
}

// POST /api/v1/rachas  →  { nome, descricao, esporte, data?, horario? }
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
      data: dados.data || undefined,
      horario: dados.horario || undefined,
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

  if (dados.data?.trim()) {
    body.data = dados.data.trim();
  }

  if (dados.horario?.trim()) {
    body.horario = dados.horario.trim();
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

function normalizarMembro(bruto: Bruto): MembroRacha {
  const notaBruta = pegar(bruto, [
    "ovr",
    "mediaAvaliacao",
    "notaMedia",
    "notaAtual",
    "notaInicial",
    "nota",
    "rating",
    "nivel",
  ]);
  const notaConvertida =
    typeof notaBruta === "number"
      ? Number(notaBruta.toFixed(1))
      : typeof notaBruta === "string" && !Number.isNaN(Number(notaBruta))
        ? Number(Number(notaBruta).toFixed(1))
        : 4;

  const usuarioObj =
    bruto["usuario"] && typeof bruto["usuario"] === "object"
      ? (bruto["usuario"] as Bruto)
      : bruto["user"] && typeof bruto["user"] === "object"
        ? (bruto["user"] as Bruto)
        : undefined;

  const userIdBruto =
    pegar(bruto, ["userId", "usuarioId"]) ??
    (usuarioObj ? pegar(usuarioObj, ["id", "uuid"]) : undefined);
  const usernameBruto =
    pegar(bruto, ["username"]) ??
    (usuarioObj ? pegar(usuarioObj, ["username", "nome"]) : undefined);

  const papelBruto = texto(pegar(bruto, ["papel", "role"]))?.toUpperCase();
  const papel: "ADMIN" | "PLAYER" | undefined =
    papelBruto === "ADMIN"
      ? "ADMIN"
      : papelBruto === "PLAYER"
        ? "PLAYER"
        : undefined;

  const avatarJsonBruto =
    texto(pegar(bruto, ["avatarJson", "avatar"])) ??
    (usuarioObj ? texto(pegar(usuarioObj, ["avatarJson", "avatar"])) : undefined);

  const minhaNotaRaw = bruto["minhaNota"];
  const minhaNota =
    typeof minhaNotaRaw === "number"
      ? Number(minhaNotaRaw.toFixed(1))
      : null;

  const tipoRaw = texto(bruto["meuTipoAvaliacao"])?.toUpperCase();
  const meuTipoAvaliacao: TipoAvaliacao | null =
    tipoRaw === "AVANCADA"
      ? "AVANCADA"
      : tipoRaw === "GERAL"
        ? "GERAL"
        : null;

  const extrairMapaAtributos = (
    val: unknown
  ): Partial<Record<AtributoEsporteChave, number>> | undefined => {
    if (!val || typeof val !== "object" || Array.isArray(val)) return undefined;
    const out: Partial<Record<AtributoEsporteChave, number>> = {};
    for (const [k, v] of Object.entries(val as Bruto)) {
      if (typeof v === "number" && !Number.isNaN(v)) {
        out[k as AtributoEsporteChave] = Number(v.toFixed(1));
      }
    }
    return out;
  };

  const meusAtributos = extrairMapaAtributos(bruto["meusAtributos"]) ?? null;
  const mediaAtributos = extrairMapaAtributos(bruto["mediaAtributos"]) ?? {};
  const totalAvaliacoes = numero(bruto["totalAvaliacoes"]) ?? 0;

  return {
    id: String(pegar(bruto, ["id", "memberId", "membroId", "uuid"]) ?? ""),
    nome:
      texto(pegar(bruto, ["nomeJogador", "nome", "name", "username"])) ??
      "Jogador",
    posicao: formatarPosicao(texto(pegar(bruto, ["posicao", "position"]))),
    notaInicial: notaConvertida,
    minhaNota,
    meuTipoAvaliacao,
    meusAtributos,
    mediaAtributos,
    totalAvaliacoes,
    userId: userIdBruto !== undefined ? String(userIdBruto) : undefined,
    username: texto(usernameBruto),
    papel,
    avatarJson: avatarJsonBruto ?? null,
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

  try {
    const data = await apiRequest<unknown>(`/api/v1/rachas/${rachaId}`, {}, token);
    return normalizarRacha((data ?? {}) as Bruto);
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 404) {
      const lista = await listarRachas(token);
      const encontrado = lista.find((r) => r.id === rachaId);
      if (encontrado) return encontrado;
    }
    throw erro;
  }
}

export async function obterConviteRacha(
  rachaId: string,
  token?: string | null
): Promise<{ racha: Racha; membros: MembroRacha[] }> {
  if (token && isDemoToken(token)) {
    const racha = await obterRacha(token, rachaId);
    const membros = await listarMembros(token, rachaId);
    return { racha, membros };
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/convite`,
    {},
    token || undefined
  );
  const obj = (data && typeof data === "object" ? data : {}) as Bruto;
  const rachaBruto = (obj["racha"] && typeof obj["racha"] === "object"
    ? obj["racha"]
    : obj) as Bruto;
  const membrosBrutos = Array.isArray(obj["membros"]) ? obj["membros"] : [];

  return {
    racha: normalizarRacha(rachaBruto),
    membros: membrosBrutos.map((m) => normalizarMembro(m as Bruto)),
  };
}

export async function entrarNoRacha(
  rachaId: string,
  token?: string | null,
  dadosConvidado?: { nome?: string; posicao?: string; avatarJson?: string | null }
): Promise<MembroRacha> {
  if (token && isDemoToken(token)) {
    const membros = obterMembrosDemo(rachaId);
    const existente = membros.find(
      (m) =>
        m.username?.toLowerCase() === DEMO_USERNAME.toLowerCase() ||
        m.nome.toLowerCase() === DEMO_USERNAME.toLowerCase()
    );
    if (existente) {
      const atualizado: MembroRacha = {
        ...existente,
        nome: dadosConvidado?.nome?.trim() || existente.nome,
        posicao: dadosConvidado?.posicao || existente.posicao,
        avatarJson:
          dadosConvidado?.avatarJson !== undefined
            ? dadosConvidado.avatarJson
            : existente.avatarJson,
      };
      salvarMembrosDemo(
        rachaId,
        membros.map((m) => (m.id === existente.id ? atualizado : m))
      );
      return atualizado;
    }
    const novo: MembroRacha = {
      id: `demo-user-${Date.now()}`,
      nome: dadosConvidado?.nome?.trim() || DEMO_USERNAME,
      posicao: dadosConvidado?.posicao || "Meio-Campista",
      notaInicial: 4.0,
      username: DEMO_USERNAME,
      papel: "ADMIN",
      avatarJson: dadosConvidado?.avatarJson ?? null,
    };
    salvarMembrosDemo(rachaId, [...membros, novo]);
    return novo;
  }

  const bodyObj: Record<string, string> = {};
  if (dadosConvidado?.nome?.trim()) {
    bodyObj.nome = dadosConvidado.nome.trim();
  }
  if (dadosConvidado?.posicao?.trim()) {
    bodyObj.posicao = posicaoParaApi(dadosConvidado.posicao);
  }
  if (dadosConvidado?.avatarJson) {
    bodyObj.avatarJson = dadosConvidado.avatarJson;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/entrar`,
    {
      method: "POST",
      body: JSON.stringify(bodyObj),
    },
    token || undefined
  );
  return normalizarMembro((data ?? {}) as Bruto);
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
  if (isDemoToken(token)) {
    const novo: MembroRacha = {
      id: `m-${Date.now()}`,
      nome: dados.nome,
      posicao: dados.posicao,
      notaInicial: Number(dados.notaInicial.toFixed(1)),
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
        posicao: posicaoParaApi(dados.posicao),
        notaInicial: dados.notaInicial,
      }),
    },
    token
  );

  return normalizarMembro(((data ?? dados) as unknown) as Bruto);
}

export async function atualizarMembro(
  token: string,
  rachaId: string,
  memberId: string,
  dados: SalvarMembroDTO
): Promise<MembroRacha> {
  if (isDemoToken(token)) {
    const atuais = obterMembrosDemo(rachaId);
    let retorno: MembroRacha = {
      id: memberId,
      nome: dados.nome,
      posicao: dados.posicao,
      notaInicial: Number(dados.notaInicial.toFixed(1)),
    };
    const novaLista = atuais.map((m) => {
      if (m.id !== memberId) return m;
      let novaNota = m.notaInicial;
      let minhaNota = m.minhaNota;
      if (
        m.posicao !== dados.posicao &&
        m.meuTipoAvaliacao === "AVANCADA" &&
        m.meusAtributos
      ) {
        const recalculada = calcularNotaPonderadaLocal(
          dados.posicao,
          m.meusAtributos
        );
        novaNota = recalculada;
        minhaNota = recalculada;
      }
      retorno = {
        ...m,
        nome: dados.nome,
        posicao: dados.posicao,
        notaInicial: novaNota,
        minhaNota,
      };
      return retorno;
    });
    salvarMembrosDemo(rachaId, novaLista);
    return retorno;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/members/${memberId}`,
    {
      method: "PUT",
      body: JSON.stringify({
        nome: dados.nome,
        posicao: posicaoParaApi(dados.posicao),
      }),
    },
    token
  );

  return normalizarMembro(((data ?? { ...dados, id: memberId }) as unknown) as Bruto);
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

export async function avaliarMembro(
  token: string,
  rachaId: string,
  memberId: string,
  entrada: number | AvaliarMembroPayload
): Promise<MembroRacha> {
  const payload: AvaliarMembroPayload =
    typeof entrada === "number"
      ? { tipo: "GERAL", nota: entrada }
      : entrada;

  if (isDemoToken(token)) {
    const atuais = obterMembrosDemo(rachaId);
    let resultado: MembroRacha | null = null;
    const atualizados = atuais.map((m) => {
      if (m.id !== memberId) return m;

      if (payload.tipo === "AVANCADA") {
        const notaCalc = calcularNotaPonderadaLocal(
          m.posicao,
          payload.atributos
        );
        const novoOvr =
          m.minhaNota != null
            ? notaCalc
            : Number(((m.notaInicial + notaCalc) / 2).toFixed(1));
        resultado = {
          ...m,
          notaInicial: novoOvr,
          minhaNota: notaCalc,
          meuTipoAvaliacao: "AVANCADA",
          meusAtributos: { ...payload.atributos },
          mediaAtributos: { ...payload.atributos },
          totalAvaliacoes: Math.max(1, m.totalAvaliacoes ?? 1),
        };
        return resultado;
      }

      const notaGeral = Number(payload.nota.toFixed(1));
      const novoOvr =
        m.minhaNota != null
          ? notaGeral
          : Number(((m.notaInicial + notaGeral) / 2).toFixed(1));
      resultado = {
        ...m,
        notaInicial: novoOvr,
        minhaNota: notaGeral,
        meuTipoAvaliacao: "GERAL",
        meusAtributos: null,
        mediaAtributos: {},
        totalAvaliacoes: Math.max(1, m.totalAvaliacoes ?? 1),
      };
      return resultado;
    });

    salvarMembrosDemo(rachaId, atualizados);
    return (
      resultado ?? {
        id: memberId,
        nome: "Jogador",
        posicao: "Meio-Campista",
        notaInicial: payload.tipo === "GERAL" ? payload.nota : 4.0,
      }
    );
  }

  const body =
    payload.tipo === "AVANCADA"
      ? { tipo: "AVANCADA", atributos: payload.atributos }
      : { nota: payload.nota };

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/members/${memberId}/avaliacao`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
    token
  );

  if (data && typeof data === "object") {
    return normalizarMembro(data as Bruto);
  }

  const fallbackNota =
    typeof data === "number"
      ? Number(data.toFixed(1))
      : payload.tipo === "GERAL"
        ? Number(payload.nota.toFixed(1))
        : 4.0;

  return {
    id: memberId,
    nome: "Jogador",
    posicao: "Meio-Campista",
    notaInicial: fallbackNota,
  };
}

function gerarTimesEquilibradosLocal(
  todos: MembroRacha[],
  memberIds: string[],
  jogadoresPorTime: number
): ResultadoEquilibrioTimes {
  const setIds = new Set(memberIds);
  const confirmados = todos.filter((m) => setIds.has(m.id));
  const qtdTimes = Math.max(
    2,
    Math.floor(confirmados.length / jogadoresPorTime)
  );
  const capacidadeTotal = qtdTimes * jogadoresPorTime;

  const ordenados = [...confirmados].sort(
    (a, b) => b.notaInicial - a.notaInicial
  );
  const entram = ordenados.slice(0, capacidadeTotal);
  const sobra = ordenados.slice(capacidadeTotal);

  const buckets: MembroRacha[][] = Array.from({ length: qtdTimes }, () => []);
  entram.forEach((jogador) => {
    let menorIdx = 0;
    let menorSoma = Infinity;
    buckets.forEach((b, idx) => {
      if (b.length >= jogadoresPorTime) return;
      const soma = b.reduce((acc, item) => acc + item.notaInicial, 0);
      if (soma < menorSoma) {
        menorSoma = soma;
        menorIdx = idx;
      }
    });
    buckets[menorIdx].push(jogador);
  });

  const times: TimeEquilibradoAPI[] = buckets.map((jogadores, idx) => {
    const soma = jogadores.reduce((acc, j) => acc + j.notaInicial, 0);
    const mediaOvr =
      jogadores.length > 0 ? Number((soma / jogadores.length).toFixed(1)) : 0;
    return {
      id: idx + 1,
      nome: `Time ${idx + 1}`,
      mediaOvr,
      jogadores,
    };
  });

  const deFora: GrupoDeForaAPI | null =
    sobra.length > 0
      ? {
          nome: "De fora",
          mediaOvr: Number(
            (
              sobra.reduce((acc, j) => acc + j.notaInicial, 0) / sobra.length
            ).toFixed(1)
          ),
          jogadores: sobra,
        }
      : null;

  return { times, deFora };
}

const DEMO_ESTADO_PREFIX = "rachaplus:demo:estado:";

function normalizarGrupoDeFora(bruto: unknown): GrupoDeForaAPI | null {
  if (!bruto) return null;

  if (Array.isArray(bruto)) {
    const jogadores = bruto.map((j) => normalizarMembro(j as Bruto));
    if (jogadores.length === 0) return null;
    const soma = jogadores.reduce((acc, j) => acc + j.notaInicial, 0);
    return {
      nome: "De fora",
      mediaOvr: Number((soma / jogadores.length).toFixed(1)),
      jogadores,
    };
  }

  if (typeof bruto === "object") {
    const obj = bruto as Bruto;
    const lista = Array.isArray(obj["jogadores"])
      ? (obj["jogadores"] as unknown[])
      : [];
    const jogadores = lista.map((j) => normalizarMembro(j as Bruto));
    if (jogadores.length === 0) return null;

    const mediaBruta = pegar(obj, [
      "mediaNota",
      "mediaOvr",
      "media",
      "ovrMedio",
      "avgRating",
    ]);
    let mediaOvr =
      typeof mediaBruta === "number"
        ? Number(mediaBruta.toFixed(1))
        : typeof mediaBruta === "string" && !Number.isNaN(Number(mediaBruta))
          ? Number(Number(mediaBruta).toFixed(1))
          : 0;

    if (!mediaOvr) {
      const soma = jogadores.reduce((acc, j) => acc + j.notaInicial, 0);
      mediaOvr = Number((soma / jogadores.length).toFixed(1));
    }

    return {
      nome: texto(pegar(obj, ["nome", "name", "titulo"])) ?? "De fora",
      mediaOvr,
      jogadores,
    };
  }

  return null;
}

function obterEstadoDemo(rachaId: string): EstadoRachaAPI {
  const vazio: EstadoRachaAPI = {
    status: "ABERTO",
    servidorAgoraEpochMs: Date.now(),
    times: [],
    deFora: null,
    partidaAtual: null,
    partidas: [],
  };
  if (typeof window === "undefined") return vazio;
  try {
    const salvo = localStorage.getItem(`${DEMO_ESTADO_PREFIX}${rachaId}`);
    if (salvo) {
      const parsed = JSON.parse(salvo) as EstadoRachaAPI & {
        deFora?: unknown;
      };
      return {
        ...parsed,
        deFora: normalizarGrupoDeFora(parsed.deFora),
        servidorAgoraEpochMs: Date.now(),
      };
    }
  } catch {
    // ignore
  }
  return vazio;
}

function salvarEstadoDemo(rachaId: string, estado: EstadoRachaAPI) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    `${DEMO_ESTADO_PREFIX}${rachaId}`,
    JSON.stringify(estado)
  );
  const rachas = obterRachasDemo().map((r) =>
    r.id === rachaId ? { ...r, status: estado.status } : r
  );
  salvarRachasDemo(rachas);
}

function normalizarEstadoRacha(data: unknown): EstadoRachaAPI {
  const raiz = (data && typeof data === "object" ? data : {}) as Bruto;
  const estadoObj = (
    raiz["estadoJogo"] && typeof raiz["estadoJogo"] === "object"
      ? raiz["estadoJogo"]
      : raiz
  ) as Bruto;

  const statusRaw = texto(pegar(raiz, ["status"]))?.toUpperCase();
  const status: StatusRacha =
    statusRaw === "FINALIZADO"
      ? "FINALIZADO"
      : statusRaw === "EM_ANDAMENTO"
        ? "EM_ANDAMENTO"
        : "ABERTO";

  const timesBrutos =
    pegar(estadoObj, ["times", "teams", "equipes"]) ??
    (Array.isArray(data) ? data : []);
  const listaTimes = Array.isArray(timesBrutos) ? timesBrutos : [];

  const times: TimeEquilibradoAPI[] = listaTimes.map((item, idx) => {
    const tObj = (item && typeof item === "object" ? item : {}) as Bruto;
    const jogadoresBrutos =
      pegar(tObj, ["jogadores", "membros", "players", "integrantes"]) ?? [];
    const jogadores = Array.isArray(jogadoresBrutos)
      ? jogadoresBrutos.map((j) => normalizarMembro(j as Bruto))
      : [];

    const mediaBruta = pegar(tObj, [
      "media",
      "mediaOvr",
      "ovrMedio",
      "avgRating",
      "mediaNota",
    ]);
    let mediaOvr =
      typeof mediaBruta === "number"
        ? Number(mediaBruta.toFixed(1))
        : typeof mediaBruta === "string" && !Number.isNaN(Number(mediaBruta))
          ? Number(Number(mediaBruta).toFixed(1))
          : 0;

    if (!mediaOvr && jogadores.length > 0) {
      const soma = jogadores.reduce((acc, j) => acc + j.notaInicial, 0);
      mediaOvr = Number((soma / jogadores.length).toFixed(1));
    }

    return {
      id: numero(pegar(tObj, ["id", "numero"])) ?? idx + 1,
      nome:
        texto(pegar(tObj, ["nome", "name", "titulo"])) ?? `Time ${idx + 1}`,
      mediaOvr,
      jogadores,
    };
  });

  const deForaBruto = pegar(estadoObj, [
    "deFora",
    "reservas",
    "sobra",
    "excedentes",
    "jogadoresDeFora",
    "semTime",
    "bench",
    "out",
  ]);
  const deFora = normalizarGrupoDeFora(deForaBruto);

  let partidaAtual: PartidaAtivaAPI | null = null;
  if (
    estadoObj["partidaAtual"] &&
    typeof estadoObj["partidaAtual"] === "object"
  ) {
    const p = estadoObj["partidaAtual"] as Bruto;
    if (p["ativa"] === true) {
      const faseRaw = texto(p["fase"])?.toUpperCase();
      partidaAtual = {
        ativa: true,
        fase:
          faseRaw === "INTERVALO"
            ? "INTERVALO"
            : faseRaw === "PAUSADO"
              ? "PAUSADO"
              : "EM_JOGO",
        timeAId: numero(p["timeAId"]) ?? 1,
        timeANome: texto(p["timeANome"]) ?? "Time 1",
        placarA: numero(p["placarA"]) ?? 0,
        timeBId: numero(p["timeBId"]) ?? 2,
        timeBNome: texto(p["timeBNome"]) ?? "Time 2",
        placarB: numero(p["placarB"]) ?? 0,
        duracaoMinutos: numero(p["duracaoMinutos"]) ?? 10,
        intervaloMinutos: numero(p["intervaloMinutos"]) ?? 2,
        segundosRestantes: numero(p["segundosRestantes"]) ?? 600,
        rodando: Boolean(p["rodando"]),
        atualizadoEmEpochMs: numero(p["atualizadoEmEpochMs"]) ?? Date.now(),
        metaPontos: numero(p["metaPontos"]) ?? 0,
        melhorDeSets: numero(p["melhorDeSets"]) ?? 0,
        setsA: numero(p["setsA"]) ?? 0,
        setsB: numero(p["setsB"]) ?? 0,
        usarCronometro:
          typeof p["usarCronometro"] === "boolean"
            ? p["usarCronometro"]
            : true,
      };
    }
  }

  const partidasBrutas = Array.isArray(raiz["partidas"])
    ? (raiz["partidas"] as Bruto[])
    : [];
  const partidas: PartidaHistoricoAPI[] = partidasBrutas.map((item, idx) => ({
    id: String(pegar(item, ["id"]) ?? idx + 1),
    timeANome: texto(pegar(item, ["timeANome"])) ?? "Time 1",
    timeBNome: texto(pegar(item, ["timeBNome"])) ?? "Time 2",
    placarTimeA: numero(pegar(item, ["placarTimeA", "placarA"])) ?? 0,
    placarTimeB: numero(pegar(item, ["placarTimeB", "placarB"])) ?? 0,
    detalhePlacar: texto(pegar(item, ["detalhePlacar"])),
    dataPartida: texto(pegar(item, ["dataPartida"])),
  }));

  return {
    status,
    servidorAgoraEpochMs:
      numero(pegar(raiz, ["servidorAgoraEpochMs"])) ?? Date.now(),
    formato: texto(pegar(estadoObj, ["formato"])),
    times,
    deFora,
    partidaAtual,
    partidas,
  };
}

export async function obterEstadoRacha(
  rachaId: string,
  token?: string | null
): Promise<EstadoRachaAPI> {
  if (token && isDemoToken(token)) {
    return obterEstadoDemo(rachaId);
  }

  try {
    const data = await apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}/estado`,
      {},
      token || undefined
    );
    return normalizarEstadoRacha(data);
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 404) {
      return {
        status: "ABERTO",
        servidorAgoraEpochMs: Date.now(),
        times: [],
        deFora: null,
        partidaAtual: null,
        partidas: [],
      };
    }
    throw erro;
  }
}

export async function equilibrarTimes(
  token: string,
  rachaId: string,
  memberIds: string[],
  jogadoresPorTime: number,
  formato?: string
): Promise<ResultadoEquilibrioTimes> {
  if (isDemoToken(token)) {
    const resultado = gerarTimesEquilibradosLocal(
      obterMembrosDemo(rachaId),
      memberIds,
      jogadoresPorTime
    );
    const atual = obterEstadoDemo(rachaId);
    salvarEstadoDemo(rachaId, {
      ...atual,
      formato: formato ?? `${jogadoresPorTime}x${jogadoresPorTime}`,
      times: resultado.times,
      deFora: resultado.deFora,
    });
    return resultado;
  }

  let data: unknown;
  try {
    data = await apiRequest<unknown>(
      `/api/v1/rachas/${rachaId}/equilibrar-times`,
      {
        method: "POST",
        body: JSON.stringify({
          jogadoresConfirmadosIds: memberIds,
          jogadoresPorTime,
        }),
      },
      token
    );
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 404) {
      const membros = await listarMembros(token, rachaId);
      return gerarTimesEquilibradosLocal(membros, memberIds, jogadoresPorTime);
    }
    throw erro;
  }

  const estado = normalizarEstadoRacha(data);
  return { times: estado.times, deFora: estado.deFora };
}

export async function iniciarPartidaRacha(
  token: string,
  rachaId: string,
  dados: {
    timeAId: number;
    timeBId: number;
    duracaoMinutos: number;
    intervaloMinutos: number;
    metaPontos?: number;
    melhorDeSets?: number;
    usarCronometro?: boolean;
  }
): Promise<EstadoRachaAPI> {
  if (isDemoToken(token)) {
    const atual = obterEstadoDemo(rachaId);
    const tA = atual.times.find((t) => t.id === dados.timeAId) ?? atual.times[0];
    const tB = atual.times.find((t) => t.id === dados.timeBId) ?? atual.times[1];
    const usaCron = dados.usarCronometro ?? true;
    const novo: EstadoRachaAPI = {
      ...atual,
      status: "EM_ANDAMENTO",
      servidorAgoraEpochMs: Date.now(),
      partidaAtual: {
        ativa: true,
        fase: "EM_JOGO",
        timeAId: tA?.id ?? 1,
        timeANome: tA?.nome ?? "Time 1",
        placarA: 0,
        timeBId: tB?.id ?? 2,
        timeBNome: tB?.nome ?? "Time 2",
        placarB: 0,
        duracaoMinutos: dados.duracaoMinutos,
        intervaloMinutos: dados.intervaloMinutos,
        segundosRestantes: dados.duracaoMinutos * 60,
        rodando: usaCron,
        atualizadoEmEpochMs: Date.now(),
        metaPontos: dados.metaPontos ?? 0,
        melhorDeSets: dados.melhorDeSets ?? 0,
        setsA: 0,
        setsB: 0,
        usarCronometro: usaCron,
      },
    };
    salvarEstadoDemo(rachaId, novo);
    return novo;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/partida/iniciar`,
    {
      method: "POST",
      body: JSON.stringify(dados),
    },
    token
  );
  return normalizarEstadoRacha(data);
}

export async function executarAcaoPartidaRacha(
  token: string,
  rachaId: string,
  dados: {
    acao:
      | "PLACAR"
      | "FECHAR_SET"
      | "PAUSAR"
      | "RETOMAR"
      | "INTERVALO"
      | "RETOMAR_DO_INTERVALO"
      | "ENCERRAR_PARTIDA";
    placarA?: number;
    placarB?: number;
  }
): Promise<EstadoRachaAPI> {
  if (isDemoToken(token)) {
    const atual = obterEstadoDemo(rachaId);
    const p = atual.partidaAtual;
    if (!p) return atual;
    const rachaInfo = obterRachasDemo().find((r) => r.id === rachaId);
    const espLower = (rachaInfo?.esporte ?? "").toLowerCase();
    const ehVolei = espLower.includes("vol");
    const ehBasquete = espLower.includes("basq");

    const agora = Date.now();
    const decorrido = p.rodando
      ? Math.max(0, Math.floor((agora - p.atualizadoEmEpochMs) / 1000))
      : 0;
    const restantes = Math.max(0, p.segundosRestantes - decorrido);

    let novaPartida: PartidaAtivaAPI | null = p;
    const partidas = [...atual.partidas];

    switch (dados.acao) {
      case "PLACAR":
        novaPartida = {
          ...p,
          placarA: Math.max(0, dados.placarA ?? p.placarA),
          placarB: Math.max(0, dados.placarB ?? p.placarB),
          segundosRestantes: restantes,
          atualizadoEmEpochMs: agora,
        };
        break;
      case "FECHAR_SET": {
        if (p.placarA === p.placarB) break;
        const novoSetsA = p.placarA > p.placarB ? (p.setsA ?? 0) + 1 : (p.setsA ?? 0);
        const novoSetsB = p.placarB > p.placarA ? (p.setsB ?? 0) + 1 : (p.setsB ?? 0);
        const melhorDe = p.melhorDeSets ?? 1;
        const setsNecessarios = melhorDe > 1 ? Math.floor(melhorDe / 2) + 1 : 1;

        if (novoSetsA >= setsNecessarios || novoSetsB >= setsNecessarios) {
          partidas.push({
            id: `p-${agora}`,
            timeANome: p.timeANome,
            timeBNome: p.timeBNome,
            placarTimeA: melhorDe > 1 ? novoSetsA : p.placarA,
            placarTimeB: melhorDe > 1 ? novoSetsB : p.placarB,
            detalhePlacar: melhorDe > 1 ? "Sets" : "Pts (Set)",
            dataPartida: new Date().toISOString(),
          });
          novaPartida = null;
        } else {
          novaPartida = {
            ...p,
            placarA: 0,
            placarB: 0,
            setsA: novoSetsA,
            setsB: novoSetsB,
            segundosRestantes: restantes,
            atualizadoEmEpochMs: agora,
          };
        }
        break;
      }
      case "PAUSAR":
        novaPartida = {
          ...p,
          fase: "PAUSADO",
          segundosRestantes: restantes,
          rodando: false,
          atualizadoEmEpochMs: agora,
        };
        break;
      case "RETOMAR":
        novaPartida = {
          ...p,
          fase: "EM_JOGO",
          segundosRestantes: restantes > 0 ? restantes : p.duracaoMinutos * 60,
          rodando: p.usarCronometro ?? true,
          atualizadoEmEpochMs: agora,
        };
        break;
      case "INTERVALO":
        novaPartida = {
          ...p,
          fase: "INTERVALO",
          segundosRestantes: Math.max(60, p.intervaloMinutos * 60),
          rodando: true,
          atualizadoEmEpochMs: agora,
        };
        break;
      case "RETOMAR_DO_INTERVALO":
        novaPartida = {
          ...p,
          fase: "EM_JOGO",
          segundosRestantes: p.duracaoMinutos * 60,
          rodando: p.usarCronometro ?? true,
          atualizadoEmEpochMs: agora,
        };
        break;
      case "ENCERRAR_PARTIDA": {
        const setsA = p.setsA ?? 0;
        const setsB = p.setsB ?? 0;
        const melhorDe = p.melhorDeSets ?? 0;
        const usaSets = ehVolei && melhorDe > 1 && (setsA > 0 || setsB > 0);
        partidas.push({
          id: `p-${agora}`,
          timeANome: p.timeANome,
          timeBNome: p.timeBNome,
          placarTimeA: usaSets ? setsA : p.placarA,
          placarTimeB: usaSets ? setsB : p.placarB,
          detalhePlacar: usaSets
            ? "Sets"
            : ehVolei
              ? "Pts (Set)"
              : ehBasquete
                ? "Pts"
                : "Gols",
          dataPartida: new Date().toISOString(),
        });
        novaPartida = null;
        break;
      }
    }

    const novo: EstadoRachaAPI = {
      ...atual,
      servidorAgoraEpochMs: agora,
      partidaAtual: novaPartida,
      partidas,
    };
    salvarEstadoDemo(rachaId, novo);
    return novo;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/partida/acao`,
    {
      method: "PUT",
      body: JSON.stringify(dados),
    },
    token
  );
  return normalizarEstadoRacha(data);
}

export async function finalizarRachaAPI(
  token: string,
  rachaId: string
): Promise<EstadoRachaAPI> {
  if (isDemoToken(token)) {
    const atual = obterEstadoDemo(rachaId);
    const partidas = [...atual.partidas];
    if (atual.partidaAtual?.ativa) {
      partidas.push({
        id: `p-${Date.now()}`,
        timeANome: atual.partidaAtual.timeANome,
        timeBNome: atual.partidaAtual.timeBNome,
        placarTimeA: atual.partidaAtual.placarA,
        placarTimeB: atual.partidaAtual.placarB,
        dataPartida: new Date().toISOString(),
      });
    }
    const novo: EstadoRachaAPI = {
      ...atual,
      status: "FINALIZADO",
      servidorAgoraEpochMs: Date.now(),
      partidaAtual: null,
      partidas,
    };
    salvarEstadoDemo(rachaId, novo);
    return novo;
  }

  const data = await apiRequest<unknown>(
    `/api/v1/rachas/${rachaId}/finalizar`,
    { method: "POST" },
    token
  );
  return normalizarEstadoRacha(data);
}
