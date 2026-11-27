export type ExpressaoAvatar = "confiante" | "focado" | "resenha" | "marra";
export type BarbaAvatar = "nenhuma" | "por_fazer" | "cavanhaque" | "cheia";
export type CabeloAvatar =
  | "curto"
  | "raspado"
  | "cacheado"
  | "moicano"
  | "topete"
  | "careca";
export type EstiloUniformeAvatar =
  | "gola_v"
  | "classica"
  | "listrada"
  | "regata";
export type AcessorioAvatar = "faixa" | "nenhum" | "oculos" | "bone";
export type EsporteFavoritoAvatar = "Vôlei" | "Futebol" | "Basquete" | "Beach";

export interface AvatarConfig {
  apelido: string;
  camisa: number;
  esporteFavorito: EsporteFavoritoAvatar;
  posicaoFavorita?: string;
  pele: string;
  expressao: ExpressaoAvatar;
  barba: BarbaAvatar;
  cabelo: CabeloAvatar;
  corCabelo: string;
  corUniforme: string;
  estiloUniforme: EstiloUniformeAvatar;
  acessorio: AcessorioAvatar;
  corAcessorio: string;
}

export const TONS_PELE = [
  "#fde2c8",
  "#eab086",
  "#c68657",
  "#995c36",
  "#693c23",
] as const;

export const CORES_CABELO = [
  "#1c1917",
  "#4a2c18",
  "#d99b26",
  "#b4431d",
  "#e5e7eb",
  "#22c55e",
] as const;

export const CORES_UNIFORME = [
  "#22c55e",
  "#3b82f6",
  "#f43f5e",
  "#f59e0b",
  "#a855f7",
  "#06b6d4",
] as const;

export const DEFAULT_AVATAR: AvatarConfig = {
  apelido: "",
  camisa: 10,
  esporteFavorito: "Vôlei",
  posicaoFavorita: "Levantador",
  pele: "#eab086",
  expressao: "confiante",
  barba: "nenhuma",
  cabelo: "curto",
  corCabelo: "#1c1917",
  corUniforme: "#22c55e",
  estiloUniforme: "gola_v",
  acessorio: "faixa",
  corAcessorio: "#22c55e",
};

const AVATAR_LOCAL_KEY = "rachaplus:avatar:local";

function escolherAleatorio<T>(lista: readonly T[]): T {
  return lista[Math.floor(Math.random() * lista.length)];
}

export function sortearAvatar(atual?: Partial<AvatarConfig>): AvatarConfig {
  const corUniforme = escolherAleatorio(CORES_UNIFORME);
  const expressoes: ExpressaoAvatar[] = [
    "confiante",
    "focado",
    "resenha",
    "marra",
  ];
  const barbas: BarbaAvatar[] = ["nenhuma", "nenhuma", "por_fazer", "cavanhaque", "cheia"];
  const cabelos: CabeloAvatar[] = [
    "curto",
    "raspado",
    "cacheado",
    "moicano",
    "topete",
    "careca",
  ];
  const estilosUniforme: EstiloUniformeAvatar[] = [
    "gola_v",
    "classica",
    "listrada",
    "regata",
  ];
  const acessorios: AcessorioAvatar[] = ["faixa", "nenhum", "oculos", "bone"];

  return {
    apelido: atual?.apelido ?? DEFAULT_AVATAR.apelido,
    camisa:
      atual?.camisa !== undefined
        ? atual.camisa
        : Math.floor(Math.random() * 99) + 1,
    esporteFavorito: atual?.esporteFavorito ?? DEFAULT_AVATAR.esporteFavorito,
    posicaoFavorita: atual?.posicaoFavorita ?? DEFAULT_AVATAR.posicaoFavorita,
    pele: escolherAleatorio(TONS_PELE),
    expressao: escolherAleatorio(expressoes),
    barba: escolherAleatorio(barbas),
    cabelo: escolherAleatorio(cabelos),
    corCabelo: escolherAleatorio(CORES_CABELO),
    corUniforme,
    estiloUniforme: escolherAleatorio(estilosUniforme),
    acessorio: escolherAleatorio(acessorios),
    corAcessorio: corUniforme,
  };
}

export function parseAvatarJson(raw?: string | null): AvatarConfig | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AvatarConfig>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      ...DEFAULT_AVATAR,
      ...parsed,
      camisa:
        typeof parsed.camisa === "number" && !Number.isNaN(parsed.camisa)
          ? Math.max(0, Math.min(99, Math.floor(parsed.camisa)))
          : DEFAULT_AVATAR.camisa,
    };
  } catch {
    return null;
  }
}

export function salvarAvatarLocal(config: AvatarConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(AVATAR_LOCAL_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function obterAvatarLocal(): AvatarConfig | null {
  if (typeof window === "undefined") return null;
  try {
    return parseAvatarJson(localStorage.getItem(AVATAR_LOCAL_KEY));
  } catch {
    return null;
  }
}

export function gerarAvatarDeterministico(
  seed: string,
  apelido = "Jogador"
): AvatarConfig {
  let hash = 2166136261;
  const texto = `${seed}:${apelido}`;
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const h = Math.abs(hash);

  const expressoes: ExpressaoAvatar[] = [
    "confiante",
    "focado",
    "resenha",
    "marra",
  ];
  const cabelos: CabeloAvatar[] = [
    "curto",
    "topete",
    "cacheado",
    "raspado",
    "moicano",
  ];
  const barbas: BarbaAvatar[] = ["nenhuma", "nenhuma", "por_fazer", "cavanhaque"];
  const acessorios: AcessorioAvatar[] = ["nenhum", "nenhum", "faixa"];
  const camisasClassicas = [10, 7, 14, 9, 3, 11, 5, 18, 8, 1, 4, 12, 20, 23];

  const ehDemoOwner = apelido.toLowerCase() === "demo_player";
  const corUniforme = ehDemoOwner
    ? "#22c55e"
    : CORES_UNIFORME[h % CORES_UNIFORME.length];

  return {
    apelido,
    camisa: ehDemoOwner ? 10 : camisasClassicas[h % camisasClassicas.length],
    esporteFavorito: "Vôlei",
    pele: TONS_PELE[(h >> 3) % TONS_PELE.length],
    expressao: expressoes[(h >> 5) % expressoes.length],
    barba: ehDemoOwner ? "nenhuma" : barbas[(h >> 7) % barbas.length],
    cabelo: ehDemoOwner ? "curto" : cabelos[(h >> 9) % cabelos.length],
    corCabelo: ehDemoOwner
      ? "#1c1917"
      : CORES_CABELO[(h >> 11) % (CORES_CABELO.length - 1)],
    corUniforme,
    estiloUniforme: "gola_v",
    acessorio: ehDemoOwner
      ? "faixa"
      : acessorios[(h >> 13) % acessorios.length],
    corAcessorio: corUniforme,
  };
}
