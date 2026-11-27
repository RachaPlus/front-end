"use client";

import { useEffect, useState } from "react";
import { obterRankingMvp, type RankingMvpItem } from "../../services/mvpService";
import PositionBadge from "../PositionBadge/PositionBadge";
import styles from "./MvpModal.module.css";

export interface RankingMvpModalProps {
  aberto: boolean;
  rachaId: string;
  token: string;
  meuNome?: string;
  onClose: () => void;
}

export default function RankingMvpModal({
  aberto,
  rachaId,
  token,
  meuNome,
  onClose,
}: RankingMvpModalProps) {
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [ranking, setRanking] = useState<RankingMvpItem[]>([]);

  useEffect(() => {
    if (!aberto || !rachaId || !token) return;
    let cancelado = false;

    async function carregar() {
      setCarregando(true);
      setErro("");
      try {
        const lista = await obterRankingMvp(token, rachaId);
        if (!cancelado) setRanking(lista);
      } catch (falha) {
        if (!cancelado) {
          setErro(
            falha instanceof Error
              ? falha.message
              : "Não foi possível carregar o ranking de MVPs."
          );
        }
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }

    void carregar();
    return () => {
      cancelado = true;
    };
  }, [aberto, rachaId, token]);

  if (!aberto) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ranking-mvp-title"
      >
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.trophyIcon}>🏆</span>
            <div>
              <h3 id="ranking-mvp-title" className={styles.title}>
                Ranking de MVPs
              </h3>
              <span className={styles.subtitle}>
                Ordenado por troféus · Desempate por OVR
              </span>
            </div>
          </div>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        {erro && (
          <p className={styles.errorBox} role="alert">
            {erro}
          </p>
        )}

        {carregando ? (
          <div className={styles.emptyBox}>Carregando ranking...</div>
        ) : ranking.length === 0 ? (
          <div className={styles.emptyBox}>
            Nenhum MVP eleito neste racha ainda.
          </div>
        ) : (
          <div className={styles.list}>
            {ranking.map((item, idx) => {
              const ehPrimeiro = idx === 0;
              const ehEu = Boolean(
                meuNome &&
                  item.nomeJogador.trim().toLowerCase() ===
                    meuNome.trim().toLowerCase()
              );
              return (
                <div
                  key={item.memberId}
                  className={`${styles.rankingRow} ${
                    ehPrimeiro
                      ? styles.rankingFirst
                      : ehEu
                        ? styles.playerRowSelected
                        : ""
                  }`}
                >
                  <span
                    className={`${styles.rankPos} ${
                      ehPrimeiro ? styles.rankPosFirst : ""
                    }`}
                  >
                    {idx + 1}º
                  </span>
                  <div className={styles.playerInfo}>
                    <span className={styles.playerName}>
                      {item.nomeJogador}
                      {ehEu ? " (Você)" : ""}
                    </span>
                    <div className={styles.rankingMeta}>
                      <PositionBadge posicao={item.posicao} />
                      <span className={styles.ratingValue}>
                        {item.nota.toFixed(1)} ★
                      </span>
                    </div>
                  </div>
                  <span className={styles.trophyPill}>
                    🏆 {item.totalMvps}{" "}
                    {item.totalMvps === 1 ? "MVP" : "MVPs"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
