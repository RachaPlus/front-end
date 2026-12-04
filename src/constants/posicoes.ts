export type EsporteChave = "FUTEBOL" | "BASQUETE" | "VOLEI";

export type PosicaoCor = "amber" | "blue" | "pink" | "green" | "neutral";

export interface PosicaoConfig {
  codigo: string;
  label: string;
  cor: Exclude<PosicaoCor, "neutral">;
}

export const POSICOES_POR_ESPORTE: Record<EsporteChave, PosicaoConfig[]> = {
  FUTEBOL: [
    { codigo: "GOLEIRO", label: "Goleiro", cor: "amber" },
    { codigo: "ZAGUEIRO", label: "Zagueiro", cor: "blue" },
    { codigo: "MEIO_CAMPISTA", label: "Meio-Campista", cor: "green" },
    { codigo: "ATACANTE", label: "Atacante", cor: "pink" },
  ],
  BASQUETE: [
    { codigo: "ARMADOR", label: "Armador", cor: "green" },
    { codigo: "ALA", label: "Ala", cor: "blue" },
    { codigo: "PIVO", label: "Pivô", cor: "amber" },
  ],
  VOLEI: [
    { codigo: "LEVANTADOR", label: "Levantador", cor: "green" },
    { codigo: "PONTEIRO", label: "Ponteiro", cor: "pink" },
    { codigo: "CENTRAL", label: "Central", cor: "blue" },
    { codigo: "OPOSTO", label: "Oposto", cor: "amber" },
    { codigo: "LIBERO", label: "Líbero", cor: "blue" },
  ],
};

const TODAS_POSICOES: PosicaoConfig[] = Object.values(POSICOES_POR_ESPORTE).flat();

const MAPA_POR_CODIGO: Record<string, PosicaoConfig> = Object.fromEntries(
  TODAS_POSICOES.map((p) => [p.codigo, p])
);

function limparTexto(valor: string): string {
  return valor
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_");
}

const ALIAS_PARA_CODIGO: Record<string, string> = (() => {
  const mapa: Record<string, string> = {};
  for (const pos of TODAS_POSICOES) {
    mapa[pos.codigo] = pos.codigo;
    mapa[limparTexto(pos.label)] = pos.codigo;
  }
  mapa["MEIO"] = "MEIO_CAMPISTA";
  mapa["MEIA"] = "MEIO_CAMPISTA";
  mapa["MEIO_CAMPO"] = "MEIO_CAMPISTA";
  return mapa;
})();

export function identificarEsporte(esporteBruto?: string): EsporteChave {
  const limpo = (esporteBruto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (limpo.includes("basquet")) return "BASQUETE";
  if (limpo.includes("volei")) return "VOLEI";
  return "FUTEBOL";
}

export function normalizarCodigoPosicao(valor?: string | null): string {
  if (!valor || !valor.trim()) return "";
  const chave = limparTexto(valor);
  return ALIAS_PARA_CODIGO[chave] ?? chave;
}

export function obterLabelPosicao(valor?: string | null): string {
  const codigo = normalizarCodigoPosicao(valor);
  if (!codigo) return "";
  return MAPA_POR_CODIGO[codigo]?.label ?? valor?.trim() ?? "";
}

export function obterCorPosicao(valor?: string | null): PosicaoCor {
  const codigo = normalizarCodigoPosicao(valor);
  if (!codigo) return "neutral";
  return MAPA_POR_CODIGO[codigo]?.cor ?? "green";
}

export function ehPosicaoValidaParaEsporte(
  valor: string | null | undefined,
  esporte: EsporteChave
): boolean {
  const codigo = normalizarCodigoPosicao(valor);
  if (!codigo) return false;
  return POSICOES_POR_ESPORTE[esporte].some((p) => p.codigo === codigo);
}
