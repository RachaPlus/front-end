"use client";

import PositionBadge from "../PositionBadge/PositionBadge";
import { obterLabelPosicao } from "../../constants/posicoes";
import type { SolicitacaoEntrada } from "../../services/conviteService";
import styles from "./SolicitacoesModal.module.css";

export interface SolicitacoesModalProps {
  aberto: boolean;
  solicitacoes: SolicitacaoEntrada[];
  processandoId?: string | null;
  erro?: string;
  onAprovar: (solicitacao: SolicitacaoEntrada) => void | Promise<void>;
  onRecusar: (solicitacao: SolicitacaoEntrada) => void | Promise<void>;
  onClose: () => void;
}

export default function SolicitacoesModal({
  aberto,
  solicitacoes,
  processandoId = null,
  erro = "",
  onAprovar,
  onRecusar,
  onClose,
}: SolicitacoesModalProps) {
  if (!aberto) return null;

  return (
    <div
      className={styles.modalOverlay}
      onClick={() => !processandoId && onClose()}
    >
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="solicitacoes-modal-title"
      >
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <h3 id="solicitacoes-modal-title" className={styles.title}>
              Solicitações de Entrada
            </h3>
            <span className={styles.countBadge}>{solicitacoes.length}</span>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={Boolean(processandoId)}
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

        {solicitacoes.length === 0 ? (
          <div className={styles.emptyState}>
            Nenhuma solicitação pendente no momento.
          </div>
        ) : (
          <div className={styles.list}>
            {solicitacoes.map((sol) => {
              const ocupada = processandoId === sol.id;
              const labelPos = obterLabelPosicao(sol.posicao);
              const ehReivindicacao = sol.tipo === "REIVINDICAR";

              return (
                <div
                  key={sol.id}
                  className={styles.itemCard}
                  id={`solicitacao-card-${sol.id}`}
                >
                  <div className={styles.itemTop}>
                    <p className={styles.itemDescription}>
                      {ehReivindicacao ? (
                        <>
                          O usuário <strong>{sol.usernameSolicitante}</strong>{" "}
                          solicitou o perfil{" "}
                          <strong>{sol.nomePerfilAlvo || "virtual"}</strong>
                        </>
                      ) : (
                        <>
                          O usuário <strong>{sol.usernameSolicitante}</strong>{" "}
                          solicitou entrar como novo jogador
                          {labelPos ? ` (${labelPos})` : ""}
                        </>
                      )}
                    </p>
                    <span
                      className={`${styles.tipoTag} ${
                        ehReivindicacao
                          ? styles.tipoReivindicar
                          : styles.tipoNovo
                      }`}
                    >
                      {ehReivindicacao ? "Reivindicar" : "Novo perfil"}
                    </span>
                  </div>

                  <div className={styles.itemBottom}>
                    <div className={styles.itemMeta}>
                      <PositionBadge posicao={sol.posicao} />
                    </div>

                    <div className={styles.itemActions}>
                      <button
                        type="button"
                        className={styles.btnReject}
                        disabled={Boolean(processandoId)}
                        onClick={() => onRecusar(sol)}
                        id={`btn-recusar-${sol.id}`}
                      >
                        {ocupada ? "..." : "Recusar"}
                      </button>
                      <button
                        type="button"
                        className={styles.btnApprove}
                        disabled={Boolean(processandoId)}
                        onClick={() => onAprovar(sol)}
                        id={`btn-aprovar-${sol.id}`}
                      >
                        {ocupada ? "Salvando..." : "Aprovar"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={onClose}
            disabled={Boolean(processandoId)}
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
