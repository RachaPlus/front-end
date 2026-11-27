"use client";

import { corDaPosicao, formatarPosicao } from "../../constants/posicoes";
import styles from "./PositionBadge.module.css";

export interface PositionBadgeProps {
  posicao: string;
  className?: string;
}

export default function PositionBadge({
  posicao,
  className,
}: PositionBadgeProps) {
  const rotulo = formatarPosicao(posicao) || "Jogador";
  const cor = corDaPosicao(posicao);
  const corClass = styles[cor] ?? styles.green;

  return (
    <span className={`${styles.badge} ${corClass} ${className ?? ""}`.trim()}>
      {rotulo}
    </span>
  );
}
