"use client";

import { useEffect, useState } from "react";
import {
  aprovarSolicitacao,
  listarSolicitacoesPendentes,
  recusarSolicitacao,
  type SolicitacaoEntrada,
} from "../../services/conviteService";
import styles from "./SolicitacoesModal.module.css";

export interface SolicitacoesModalProps {
  aberto: boolean;
  rachaId: string;
  rachaNome?: string;
  token: string;
  onClose: () => void;
  onAtualizado?: () => void;
}

function formatarTempoRelativo(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60_000));
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `há ${diffH}h`;
  return `há ${Math.floor(diffH / 24)}d`;
}

export default function SolicitacoesModal({
  aberto,
  rachaId,
  rachaNome = "Racha",
  token,
  onClose,
  onAtualizado,
}: SolicitacoesModalProps) {
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoEntrada[]>([]);
  const [processandoId, setProcessandoId] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto || !rachaId || !token) return;
    let cancelado = false;

    async function carregar() {
      setCarregando(true);
      setErro("");
      try {
        const lista = await listarSolicitacoesPendentes(token, rachaId);
        if (!cancelado) setSolicitacoes(lista);
      } catch (falha) {
        if (!cancelado) {
          setErro(
            falha instanceof Error
              ? falha.message
              : "Não foi possível carregar as solicitações."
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

  const handleDecisao = async (
    solicitacaoId: string,
    decisao: "APROVAR" | "RECUSAR"
  ) => {
    if (processandoId) return;
    setProcessandoId(solicitacaoId);
    setErro("");
    try {
      if (decisao === "APROVAR") {
        await aprovarSolicitacao(token, rachaId, solicitacaoId);
      } else {
        await recusarSolicitacao(token, rachaId, solicitacaoId);
      }
      setSolicitacoes((prev) => prev.filter((s) => s.id !== solicitacaoId));
      onAtualizado?.();
    } catch (falha) {
      setErro(
        falha instanceof Error
          ? falha.message
          : "Não foi possível processar a solicitação."
      );
    } finally {
      setProcessandoId(null);
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="solicitacoes-pendentes-title"
      >
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.headerIcon}>📩</span>
            <div>
              <div className={styles.titleRow}>
                <h3 id="solicitacoes-pendentes-title" className={styles.title}>
                  Solicitações Pendentes
                </h3>
                <span className={styles.countBadge}>{solicitacoes.length}</span>
              </div>
              <span className={styles.subtitle}>
                {rachaNome} · Aprovação do Admin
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
          <div className={styles.emptyBox}>Carregando solicitações...</div>
        ) : solicitacoes.length === 0 ? (
          <div className={styles.emptyBox}>
            Nenhuma solicitação pendente no momento.
          </div>
        ) : (
          <div className={styles.list}>
            {solicitacoes.map((sol) => {
              const ocupado = processandoId === sol.id;
              const ehReivindicar = sol.tipo === "REIVINDICAR";
              const tempo = formatarTempoRelativo(sol.criadoEm);

              return (
                <div
                  key={sol.id}
                  className={styles.itemCard}
                  id={`solicitacao-${sol.id}`}
                >
                  <div className={styles.itemTopTags}>
                    <span
                      className={
                        ehReivindicar ? styles.tagReivindicar : styles.tagNovo
                      }
                    >
                      {ehReivindicar ? "Reivindicar Perfil" : "Novo Jogador"}
                    </span>
                    {sol.posicao && (
                      <span className={styles.tagPos}>{sol.posicao}</span>
                    )}
                    {tempo && <span className={styles.timeText}>{tempo}</span>}
                  </div>

                  <p className={styles.itemText}>
                    {ehReivindicar ? (
                      <>
                        O usuário <strong>{sol.usernameSolicitante}</strong>{" "}
                        solicitou o perfil{" "}
                        <strong>{sol.nomePerfilAlvo || "Jogador"}</strong>
                      </>
                    ) : (
                      <>
                        O usuário <strong>{sol.usernameSolicitante}</strong>{" "}
                        solicitou entrar como novo jogador{" "}
                        <strong>
                          {sol.nomePerfilAlvo || sol.usernameSolicitante}
                          {sol.posicao ? ` (${sol.posicao})` : ""}
                        </strong>
                      </>
                    )}
                  </p>

                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.btnRecusar}
                      disabled={ocupado}
                      onClick={() => handleDecisao(sol.id, "RECUSAR")}
                      id={`btn-recusar-${sol.id}`}
                    >
                      ✕ Recusar
                    </button>
                    <button
                      type="button"
                      className={styles.btnAprovar}
                      disabled={ocupado}
                      onClick={() => handleDecisao(sol.id, "APROVAR")}
                      id={`btn-aprovar-${sol.id}`}
                    >
                      {ocupado ? "Processando..." : "✓ Aprovar"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
