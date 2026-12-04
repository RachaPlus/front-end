import { normalizarCodigoPosicao, type EsporteChave } from "./posicoes";

export interface AtributoConfig {
  codigo: string;
  label: string;
  descricao: string;
}

export const ATRIBUTOS_POR_ESPORTE: Record<EsporteChave, AtributoConfig[]> = {
  FUTEBOL: [
    {
      codigo: "FINALIZACAO",
      label: "Finalização",
      descricao:
        "Precisão, força e tomada de decisão nos chutes e conclusões ao gol.",
    },
    {
      codigo: "PASSE_VISAO",
      label: "Passe/Visão",
      descricao:
        "Qualidade nos passes curtos e longos, visão de jogo e criação de jogadas.",
    },
    {
      codigo: "CONTROLE_BOLA",
      label: "Controle de Bola",
      descricao:
        "Domínio, condução em velocidade e capacidade de drible sob pressão.",
    },
    {
      codigo: "DEFESA",
      label: "Defesa",
      descricao:
        "Marcação, desarme, posicionamento defensivo e (para goleiros) defesas no gol.",
    },
    {
      codigo: "FISICO_FORCA",
      label: "Físico/Força",
      descricao:
        "Resistência durante o racha, força nas disputas de corpo e intensidade.",
    },
    {
      codigo: "AGILIDADE",
      label: "Agilidade",
      descricao:
        "Velocidade, aceleração, mudança de direção e reflexos.",
    },
  ],
  BASQUETE: [
    {
      codigo: "FINALIZACAO",
      label: "Finalização",
      descricao:
        "Eficiência em bandejas, infiltrações e arremessos próximos à cesta.",
    },
    {
      codigo: "ARREMESSO",
      label: "Arremesso",
      descricao:
        "Consistência nos arremessos de média distância e linha de 3 pontos.",
    },
    {
      codigo: "CONTROLE_BOLA",
      label: "Controle de Bola",
      descricao:
        "Drible, proteção de bola e facilidade para conduzir sob marcação.",
    },
    {
      codigo: "PASSE",
      label: "Passe",
      descricao:
        "Visão de quadra, precisão nos passes e criação de jogadas para os companheiros.",
    },
    {
      codigo: "DEFESA",
      label: "Defesa",
      descricao:
        "Marcação individual, roubos de bola, contestação de arremessos e cobertura.",
    },
    {
      codigo: "REBOTE",
      label: "Rebote",
      descricao:
        "Posicionamento no garrafão e disputa de rebotes ofensivos e defensivos.",
    },
  ],
  VOLEI: [
    {
      codigo: "SAQUE",
      label: "Saque",
      descricao:
        "Consistência, potência e colocação do saque para dificultar a recepção adversária.",
    },
    {
      codigo: "RECEPCAO",
      label: "Recepção",
      descricao:
        "Qualidade no passe de saque, colocando a bola na mão do levantador.",
    },
    {
      codigo: "LEVANTAMENTO",
      label: "Levantamento",
      descricao:
        "Precisão, tempo de bola e distribuição das jogadas de ataque.",
    },
    {
      codigo: "ATAQUE",
      label: "Ataque",
      descricao:
        "Potência, variação de golpes e eficiência para virar bolas.",
    },
    {
      codigo: "BLOQUEIO",
      label: "Bloqueio",
      descricao:
        "Tempo de salto, leitura do atacante adversário e fechamento de rede.",
    },
    {
      codigo: "DEFESA_FUNDO",
      label: "Defesa (Fundo de quadra)",
      descricao:
        "Posicionamento defensivo, leitura de ataque e recuperação de bolas difíceis.",
    },
  ],
};

export const PESOS_POR_POSICAO: Record<string, Record<string, number>> = {
  // FUTEBOL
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

  // BASQUETE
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

  // VOLEI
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

export function ehAtributoOpcional(
  posicao: string | null | undefined,
  codigoAtributo: string
): boolean {
  const codigoPos = normalizarCodigoPosicao(posicao);
  return (
    codigoPos === "LIBERO" &&
    (codigoAtributo === "ATAQUE" || codigoAtributo === "BLOQUEIO")
  );
}

export function obterPesoAtributo(
  posicao: string | null | undefined,
  codigoAtributo: string
): number | null {
  const codigoPos = normalizarCodigoPosicao(posicao);
  const pesos = PESOS_POR_POSICAO[codigoPos];
  if (!pesos || pesos[codigoAtributo] === undefined) return null;
  return pesos[codigoAtributo];
}

export function calcularOvrPonderado(
  posicao: string | null | undefined,
  atributos: Record<string, number>
): number | null {
  const codigoPos = normalizarCodigoPosicao(posicao);
  const pesos = PESOS_POR_POSICAO[codigoPos];
  if (!pesos) return null;

  let somaPonderada = 0;
  let somaPesos = 0;

  for (const [attr, peso] of Object.entries(pesos)) {
    if (peso <= 0) continue;
    const valor = atributos[attr];
    if (typeof valor === "number" && !Number.isNaN(valor)) {
      somaPonderada += valor * peso;
      somaPesos += peso;
    }
  }

  if (somaPesos === 0) return null;
  return Number((somaPonderada / somaPesos).toFixed(1));
}
