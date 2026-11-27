"use client";

import { useEffect, useState } from "react";
import {
  abrirVotacaoMvp,
  encerrarVotacaoMvp,
  obterVotacaoAtiva,
  votarMvp,
  type VotacaoMvpAtiva,
} from "../../services/mvpService";
import PositionBadge from "../PositionBadge/PositionBadge";
import styles from "./MvpModal.module.css";

export interface JogadorElencoMvp {
  id: string;
  name: string;
  position: string;
  rating: number;
}

export interface VotacaoMvpModalProps {
  aberto: boolean;
  rachaId: string;
  token: string;
  ehAdmin: boolean;
  meuJogadorId?: string;
  jogadores: JogadorElencoMvp[];
  onClose: () => void;
}

export default function VotacaoMvpModal({
  aberto,
  rachaId,
  token,
  ehAdmin,
  meuJogadorId,
  jogadores,
  onClose,
}: VotacaoMvpModalProps) {
  const [carregando, setCarregando] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState("");
  const [votacao, setVotacao] = useState<VotacaoMvpAtiva | null>(null);

  useEffect(() => {
    if (!aberto || !rachaId || !token) return;
    let cancelado = false;

    async function carregar() {
      setCarregando(true);
      setErro("");
      try {
        const res = await obterVotacaoAtiva(token, rachaId);
        if (!cancelado) setVotacao(res);
      } catch (falha) {
        if (!cancelado) {
          setErro(
            falha instanceof Error
              ? falha.message
              : "Não foi possível carregar a votação de MVP."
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

  const handleAbrirVotacao = async () => {
    if (processando) return;
    setProcessando(true);
    setErro("");
    try {
      const nova = await abrirVotacaoMvp(token, rachaId);
      setVotacao(nova);
    } catch (falha) {
      setErro(
        falha instanceof Error
          ? falha.message
          : "Não foi possível abrir a votação."
      );
    } finally {
      setProcessando(false);
    }
  };

  const handleVotar = async (memberId: string) => {
    if (!votacao || votacao.status !== "ABERTA" || processando) return;
    setProcessando(true);
    setErro("");
    try {
      const atualizada = await votarMvp(token, rachaId, votacao.id, memberId);
      setVotacao(atualizada);
    } catch (falha) {
      setErro(
        falha instanceof Error ? falha.message : "Não foi possível registrar voto."
      );
    } finally {
      setProcessando(false);
    }
  };

  const handleEncerrar = async () => {
    if (!votacao || processando) return;
    setProcessando(true);
    setErro("");
    try {
      const escolhido = jogadores.find(
        (j) => j.id === votacao.meuVotoMemberId
      ) ?? jogadores[0];
      const encerrada = await encerrarVotacaoMvp(
        token,
        rachaId,
        votacao.id,
        escolhido
          ? {
              memberId: escolhido.id,
              nomeJogador: escolhido.name,
              posicao: escolhido.position,
              nota: escolhido.rating,
            }
          : null
      );
      setVotacao(encerrada);
    } catch (falha) {
      setErro(
        falha instanceof Error
          ? falha.message
          : "Não foi possível encerrar a votação."
      );
    } finally {
      setProcessando(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="votacao-mvp-title"
      >
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.trophyIcon}>🏆</span>
            <div>
              <h3 id="votacao-mvp-title" className={styles.title}>
                Votação de MVP
              </h3>
              <span className={styles.subtitle}>
                {votacao
                  ? votacao.status === "ABERTA"
                    ? `Votação aberta · ${votacao.totalVotos} votos computados`
                    : `Votação encerrada · ${votacao.totalVotos} votos`
                  : "Eleição do craque do racha"}
              </span>
            </div>
          </div>
          <div className={styles.headerRight}>
            {ehAdmin && <span className={styles.adminPill}>ADMIN</span>}
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Fechar"
            >
              ✕
            </button>
          </div>
        </div>

        {erro && (
          <p className={styles.errorBox} role="alert">
            {erro}
          </p>
        )}

        {carregando ? (
          <div className={styles.emptyBox}>Carregando votação de MVP...</div>
        ) : !votacao ? (
          <div className={styles.emptyBox}>
            <p className={styles.emptyText}>
              {ehAdmin
                ? "Nenhuma votação de MVP aberta no momento."
                : "Nenhuma votação aberta no momento."}
            </p>
            {ehAdmin && (
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={processando}
                onClick={handleAbrirVotacao}
                id="btn-abrir-votacao-mvp"
              >
                {processando ? "Abrindo..." : "Abrir Votação de MVP do Racha"}
              </button>
            )}
          </div>
        ) : votacao.status === "ENCERRADA" && votacao.mvpVencedor ? (
          <div className={styles.winnerCard} id="mvp-vencedor-card">
            <span className={styles.winnerOverline}>🏆 MVP ELEITO DO RACHA</span>
            <h4 className={styles.winnerName}>
              {votacao.mvpVencedor.nomeJogador}
            </h4>
            <div className={styles.winnerMeta}>
              <PositionBadge posicao={votacao.mvpVencedor.posicao} />
              <span className={styles.ratingValue}>
                {votacao.mvpVencedor.nota.toFixed(1)} ★
              </span>
            </div>
          </div>
        ) : (
          <>
            <p className={styles.helperText}>
              Escolha 1 jogador do elenco como MVP do racha. Você pode trocar seu
              voto enquanto a votação estiver aberta.
            </p>

            <div className={styles.list}>
              {jogadores.map((jogador) => {
                const ehMeuVoto = votacao.meuVotoMemberId === jogador.id;
                const ehEu = Boolean(meuJogadorId && jogador.id === meuJogadorId);
                return (
                  <button
                    key={jogador.id}
                    type="button"
                    className={`${styles.playerRow} ${
                      ehMeuVoto ? styles.playerRowSelected : ""
                    }`}
                    disabled={processando}
                    onClick={() => handleVotar(jogador.id)}
                    id={`btn-votar-mvp-${jogador.id}`}
                  >
                    <div className={styles.avatar}>
                      {jogador.name.charAt(0).toUpperCase()}
                    </div>
                    <div className={styles.playerInfo}>
                      <div className={styles.playerNameRow}>
                        <span className={styles.playerName}>
                          {jogador.name}
                          {ehEu ? " (Você)" : ""}
                        </span>
                        {ehMeuVoto && (
                          <span className={styles.myVotePill}>Seu voto</span>
                        )}
                      </div>
                      <PositionBadge posicao={jogador.position} />
                    </div>
                    <span className={styles.ratingValue}>
                      {jogador.rating.toFixed(1)} ★
                    </span>
                  </button>
                );
              })}
            </div>

            {ehAdmin && (
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={processando}
                onClick={handleEncerrar}
                id="btn-encerrar-votacao-mvp"
              >
                {processando
                  ? "Apurando..."
                  : "Encerrar Votação e Apurar MVP"}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
