"use client";

import { useState, useEffect } from "react";
import { gerarConvite } from "../../services/conviteService";
import styles from "./CompartilharConviteModal.module.css";

export interface CompartilharConviteModalProps {
  aberto: boolean;
  token: string;
  rachaId: string;
  rachaNome: string;
  onClose: () => void;
  onAuthError?: (erro: unknown) => void;
}

export default function CompartilharConviteModal(
  props: CompartilharConviteModalProps
) {
  if (!props.aberto) return null;
  return <CompartilharConviteConteudo key={props.rachaId} {...props} />;
}

function CompartilharConviteConteudo({
  token,
  rachaId,
  rachaNome,
  onClose,
  onAuthError,
}: CompartilharConviteModalProps) {
  const [codigo, setCodigo] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [regenerando, setRegenerando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let cancelado = false;

    gerarConvite(token, rachaId, false)
      .then((res) => {
        if (!cancelado) setCodigo(res.codigo);
      })
      .catch((falha) => {
        if (cancelado) return;
        onAuthError?.(falha);
        setErro(
          falha instanceof Error
            ? falha.message
            : "Não foi possível gerar o link de convite."
        );
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [token, rachaId, onAuthError]);

  const linkConvite =
    codigo && typeof window !== "undefined"
      ? `${window.location.origin}/convite?codigo=${encodeURIComponent(codigo)}`
      : "";

  const handleCopiar = async () => {
    if (!linkConvite || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(linkConvite);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setErro("Não foi possível copiar automaticamente. Selecione e copie o link.");
    }
  };

  const handleRegenerar = async () => {
    if (regenerando) return;
    setRegenerando(true);
    setErro("");
    setCopiado(false);
    try {
      const res = await gerarConvite(token, rachaId, true);
      setCodigo(res.codigo);
    } catch (falha) {
      onAuthError?.(falha);
      setErro(
        falha instanceof Error
          ? falha.message
          : "Não foi possível gerar um novo link."
      );
    } finally {
      setRegenerando(false);
    }
  };

  return (
    <div
      className={styles.modalOverlay}
      onClick={() => !regenerando && onClose()}
    >
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compartilhar-convite-title"
      >
        <div className={styles.header}>
          <h3 id="compartilhar-convite-title" className={styles.title}>
            Convidar Jogadores
          </h3>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={regenerando}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <p className={styles.subtitle}>
          Envie o link abaixo para os jogadores entrarem em{" "}
          <strong>{rachaNome}</strong>. Quem aceitar ainda passará pela sua
          aprovação antes de entrar no racha.
        </p>

        {carregando ? (
          <p className={styles.loadingText}>Gerando link de convite...</p>
        ) : (
          <>
            {erro && (
              <p className={styles.errorBox} role="alert">
                {erro}
              </p>
            )}

            {linkConvite && (
              <div className={styles.linkCard}>
                <label htmlFor="convite-link-input" className={styles.linkLabel}>
                  Link compartilhável
                </label>
                <input
                  id="convite-link-input"
                  type="text"
                  readOnly
                  value={linkConvite}
                  onFocus={(e) => e.target.select()}
                  className={styles.linkInput}
                />
                <p className={styles.hintText}>
                  Se gerar um novo link, o link anterior deixa de funcionar.
                </p>
              </div>
            )}

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={handleRegenerar}
                disabled={regenerando}
                id="btn-regenerar-convite"
              >
                {regenerando ? "Gerando..." : "Gerar novo link"}
              </button>

              <button
                type="button"
                className={styles.btnPrimary}
                onClick={handleCopiar}
                disabled={!linkConvite || regenerando}
                id="btn-copiar-convite"
              >
                {copiado ? "✓ Link copiado!" : "Copiar link de convite"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
