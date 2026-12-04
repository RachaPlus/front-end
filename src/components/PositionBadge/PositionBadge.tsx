"use client";

import { obterCorPosicao, obterLabelPosicao, type PosicaoCor } from "../../constants/posicoes";
import styles from "./PositionBadge.module.css";

export interface PositionBadgeProps {
  posicao?: string | null;
  className?: string;
}

const CLASSE_POR_COR: Record<PosicaoCor, string> = {
  amber: styles.posAmber,
  blue: styles.posBlue,
  pink: styles.posPink,
  green: styles.posGreen,
  neutral: styles.posNeutral,
};

export default function PositionBadge({
  posicao,
  className = "",
}: PositionBadgeProps) {
  const label = obterLabelPosicao(posicao) || "Sem posição";
  const cor = obterCorPosicao(posicao);

  return (
    <span className={`${styles.posBadge} ${CLASSE_POR_COR[cor]} ${className}`.trim()}>
      {label}
    </span>
  );
}
