export type EsporteRachaChave = "FUTEBOL" | "BASQUETE" | "VOLEI";

export type CodigoPosicaoAPI =
  | "GOLEIRO"
  | "ZAGUEIRO"
  | "MEIO_CAMPISTA"
  | "ATACANTE"
  | "ARMADOR"
  | "ALA"
  | "PIVO"
  | "LEVANTADOR"
  | "PONTEIRO"
  | "CENTRAL"
  | "OPOSTO"
  | "LIBERO";

export type CorPosicaoBadge = "amber" | "blue" | "pink" | "green";

export interface PosicaoDefinicao {
  codigo: CodigoPosicaoAPI;
  rotulo: string;
  esporte: EsporteRachaChave;
  cor: CorPosicaoBadge;
}

export const DEFINICOES_POSICOES: Record<CodigoPosicaoAPI, PosicaoDefinicao> = {
  // FUTEBOL
  GOLEIRO: {
    codigo: "GOLEIRO",
    rotulo: "Goleiro",
    esporte: "FUTEBOL",
    cor: "amber",
  },
  ZAGUEIRO: {
    codigo: "ZAGUEIRO",
    rotulo: "Zagueiro",
    esporte: "FUTEBOL",
    cor: "blue",
  },
  MEIO_CAMPISTA: {
    codigo: "MEIO_CAMPISTA",
    rotulo: "Meio-Campista",
    esporte: "FUTEBOL",
    cor: "green",
  },
  ATACANTE: {
    codigo: "ATACANTE",
    rotulo: "Atacante",
    esporte: "FUTEBOL",
    cor: "pink",
  },

  // BASQUETE
  ARMADOR: {
    codigo: "ARMADOR",
    rotulo: "Armador",
    esporte: "BASQUETE",
    cor: "green",
  },
  ALA: {
    codigo: "ALA",
    rotulo: "Ala",
    esporte: "BASQUETE",
    cor: "blue",
  },
  PIVO: {
    codigo: "PIVO",
    rotulo: "Pivô",
    esporte: "BASQUETE",
    cor: "amber",
  },

  // VOLEI
  LEVANTADOR: {
    codigo: "LEVANTADOR",
    rotulo: "Levantador",
    esporte: "VOLEI",
    cor: "green",
  },
  PONTEIRO: {
    codigo: "PONTEIRO",
    rotulo: "Ponteiro",
    esporte: "VOLEI",
    cor: "pink",
  },
  CENTRAL: {
    codigo: "CENTRAL",
    rotulo: "Central",
    esporte: "VOLEI",
    cor: "blue",
  },
  OPOSTO: {
    codigo: "OPOSTO",
    rotulo: "Oposto",
    esporte: "VOLEI",
    cor: "amber",
  },
  LIBERO: {
    codigo: "LIBERO",
    rotulo: "Líbero",
    esporte: "VOLEI",
    cor: "blue",
  },
};

export const POSICOES_POR_ESPORTE: Record<EsporteRachaChave, string[]> = {
  FUTEBOL: ["Goleiro", "Zagueiro", "Meio-Campista", "Atacante"],
  BASQUETE: ["Armador", "Ala", "Pivô"],
  VOLEI: ["Levantador", "Ponteiro", "Central", "Oposto", "Líbero"],
};

export function normalizarChavePosicao(valor: string): string {
  return valor
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_")
    .toUpperCase();
}

export function formatarPosicao(valor?: string): string {
  if (!valor) return "";
  const chave = normalizarChavePosicao(valor) as CodigoPosicaoAPI;
  return DEFINICOES_POSICOES[chave]?.rotulo ?? valor;
}

export function posicaoParaApi(valor: string): string {
  return normalizarChavePosicao(valor);
}

export function corDaPosicao(valor?: string): CorPosicaoBadge {
  if (!valor) return "green";
  const chave = normalizarChavePosicao(valor) as CodigoPosicaoAPI;
  return DEFINICOES_POSICOES[chave]?.cor ?? "green";
}
