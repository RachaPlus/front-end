"use client";

import { useState, useEffect } from "react";
import PositionBadge from "../PositionBadge/PositionBadge";
import { obterRankingMvp, type RankingMvpItem } from "../../services/mvpService";
import styles from "./RankingMvpModal.module.css";

export interface RankingMvpModalProps {
  aberto: boolean;
  token: string;
  rachaId: string;
  rachaNome?: string;
  meuMemberId?: string | null;
  onClose: () => void;
  onAuthError?: (erro: unknown) => void;
}

const MEDALHAS: Record<number, { emoji: string; classe: string; label: string }> = {
  1: { emoji: "🥇", classe: styles.podioOuro, label: "1º lugar" },
  2: { emoji: "🥈", classe: styles.podioPrata, label: "2º lugar" },
  3: { emoji: "🥉", classe: styles.podioBronze, label: "3º lugar" },
};

export default function RankingMvpModal(props: RankingMvpModalProps) {
  if (!props.aberto) return null;
  return <RankingMvpConteudo key={props.rachaId} {...props} />;
}

function RankingMvpConteudo({
  token,
  rachaId,
  rachaNome,
  meuMemberId = null,
  onClose,
  onAuthError,
}: RankingMvpModalProps) {
  const [ranking, setRanking] = useState<RankingMvpItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let cancelado = false;

    obterRankingMvp(token, rachaId)
      .then((lista) => {
        if (cancelado) return;
        setRanking(lista);
        setErro("");
      })
      .catch((falha) => {
        if (cancelado) return;
        onAuthError?.(falha);
        setErro(
          falha instanceof Error && falha.message
            ? falha.message
            : "Não foi possível carregar o ranking de MVPs."
        );
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [token, rachaId, onAuthError, tentativa]);

  const tentarNovamente = () => {
    setCarregando(true);
    setErro("");
    setTentativa((t) => t + 1);
  };

  const algumMvp = ranking.some((item) => item.totalMvps > 0);

  const renderConteudo = () => {
    if (carregando) {
      return <p className={styles.stateText}>Carregando ranking...</p>;
    }

    if (erro) {
      return (
        <div className={styles.errorState}>
          <p className={styles.errorBox} role="alert">
            {erro}
          </p>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={tentarNovamente}
            id="btn-recarregar-ranking-mvp"
          >
            Tentar novamente
          </button>
        </div>
      );
    }

    if (ranking.length === 0) {
      return (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon} aria-hidden="true">
            🏆
          </span>
          Nenhum jogador no ranking ainda. Encerre uma votação de MVP para
          começar a contabilizar os títulos.
        </div>
      );
    }

    return (
      <>
        {!algumMvp && (
          <p className={styles.hintBox}>
            Nenhum MVP eleito ainda — a ordem abaixo considera apenas o OVR.
          </p>
        )}
        <ol className={styles.list} aria-label="Ranking de MVPs">
          {ranking.map((item) => {
            const medalha =
              item.totalMvps > 0 ? MEDALHAS[item.posicaoRanking] : undefined;
            const souEu = meuMemberId !== null && meuMemberId === item.memberId;
            return (
              <li
                key={item.memberId || item.posicaoRanking}
                className={`${styles.item} ${medalha ? styles.podio : ""} ${
                  medalha?.classe ?? ""
                } ${souEu ? styles.itemEu : ""}`}
                id={`ranking-mvp-${item.memberId}`}
              >
                <span
                  className={styles.posicao}
                  aria-label={medalha?.label ?? `${item.posicaoRanking}º lugar`}
                >
                  {medalha ? medalha.emoji : `${item.posicaoRanking}º`}
                </span>

                <span className={styles.avatar} aria-hidden="true">
                  {item.nomeJogador.charAt(0).toUpperCase() || "?"}
                </span>

                <span className={styles.info}>
                  <span className={styles.nomeRow}>
                    <span className={styles.nome}>{item.nomeJogador}</span>
                    {souEu && <span className={styles.tagVoce}>Você</span>}
                  </span>
                  <span className={styles.meta}>
                    <PositionBadge posicao={item.posicao} />
                    <span className={styles.ovr}>★ {item.nota.toFixed(1)}</span>
                  </span>
                </span>

                <span
                  className={`${styles.titulos} ${
                    item.totalMvps > 0 ? styles.titulosAtivo : ""
                  }`}
                >
                  <strong>{item.totalMvps}</strong>
                  <span>{item.totalMvps === 1 ? "MVP" : "MVPs"}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </>
    );
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ranking-mvp-title"
      >
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <h3 id="ranking-mvp-title" className={styles.title}>
              Ranking de MVPs
            </h3>
            {rachaNome && <span className={styles.subtitle}>{rachaNome}</span>}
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

        {renderConteudo()}

        <div className={styles.footer}>
          <button type="button" className={styles.btnSecondary} onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
