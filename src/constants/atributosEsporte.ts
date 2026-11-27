import type { AtributoEsporteChave } from "../services/rachaService";

export interface AtributoEsporteDefinicao {
  codigo: AtributoEsporteChave;
  rotulo: string;
  descricao: string;
}

export const ATRIBUTOS_ESPORTE_INFO: Record<
  "FUTEBOL" | "BASQUETE" | "VOLEI",
  AtributoEsporteDefinicao[]
> = {
  FUTEBOL: [
    {
      codigo: "FINALIZACAO",
      rotulo: "Finalização",
      descricao:
        "Precisão, força e tomada de decisão nos chutes e conclusões ao gol.",
    },
    {
      codigo: "PASSE_VISAO",
      rotulo: "Passe/Visão",
      descricao:
        "Qualidade nos passes curtos e longos, visão de jogo e criação de jogadas.",
    },
    {
      codigo: "CONTROLE_BOLA",
      rotulo: "Controle de Bola",
      descricao:
        "Domínio, condução em velocidade e capacidade de drible sob pressão.",
    },
    {
      codigo: "DEFESA",
      rotulo: "Defesa",
      descricao:
        "Marcação, desarme, posicionamento defensivo e (para goleiros) defesas no gol.",
    },
    {
      codigo: "FISICO_FORCA",
      rotulo: "Físico/Força",
      descricao:
        "Resistência durante o racha, força nas disputas de corpo e intensidade.",
    },
    {
      codigo: "AGILIDADE",
      rotulo: "Agilidade",
      descricao:
        "Velocidade, aceleração, mudança de direção e reflexos.",
    },
  ],
  BASQUETE: [
    {
      codigo: "FINALIZACAO",
      rotulo: "Finalização",
      descricao:
        "Eficiência em bandejas, infiltrações e arremessos próximos à cesta.",
    },
    {
      codigo: "ARREMESSO",
      rotulo: "Arremesso",
      descricao:
        "Consistência nos arremessos de média distância e linha de 3 pontos.",
    },
    {
      codigo: "CONTROLE_BOLA",
      rotulo: "Controle de Bola",
      descricao:
        "Drible, proteção de bola e facilidade para conduzir sob marcação.",
    },
    {
      codigo: "PASSE",
      rotulo: "Passe",
      descricao:
        "Visão de quadra, precisão nos passes e criação de jogadas para os companheiros.",
    },
    {
      codigo: "DEFESA",
      rotulo: "Defesa",
      descricao:
        "Marcação individual, roubos de bola, contestação de arremessos e cobertura.",
    },
    {
      codigo: "REBOTE",
      rotulo: "Rebote",
      descricao:
        "Posicionamento no garrafão e disputa de rebotes ofensivos e defensivos.",
    },
  ],
  VOLEI: [
    {
      codigo: "SAQUE",
      rotulo: "Saque",
      descricao:
        "Consistência, potência e colocação do saque para dificultar a recepção adversária.",
    },
    {
      codigo: "RECEPCAO",
      rotulo: "Recepção",
      descricao:
        "Qualidade no passe de saque, colocando a bola na mão do levantador.",
    },
    {
      codigo: "LEVANTAMENTO",
      rotulo: "Levantamento",
      descricao:
        "Precisão, tempo de bola e distribuição das jogadas de ataque.",
    },
    {
      codigo: "ATAQUE",
      rotulo: "Ataque",
      descricao:
        "Potência, variação de golpes e eficiência para virar bolas.",
    },
    {
      codigo: "BLOQUEIO",
      rotulo: "Bloqueio",
      descricao:
        "Tempo de salto, leitura do atacante adversário e fechamento de rede.",
    },
    {
      codigo: "DEFESA_FUNDO",
      rotulo: "Defesa (Fundo de quadra)",
      descricao:
        "Posicionamento defensivo, leitura de ataque e recuperação de bolas difíceis.",
    },
  ],
};
