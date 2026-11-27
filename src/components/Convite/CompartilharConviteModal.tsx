"use client";

import { useEffect, useState } from "react";
import { gerarConvite } from "../../services/conviteService";
import styles from "./CompartilharConviteModal.module.css";

export interface CompartilharConviteModalProps {
  aberto: boolean;
  rachaId: string;
  rachaNome?: string;
  token: string;
  onClose: () => void;
}

export default function CompartilharConviteModal({
  aberto,
  rachaId,
  rachaNome = "Racha",
  token,
  onClose,
}: CompartilharConviteModalProps) {
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [linkConvite, setLinkConvite] = useState("");
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!aberto || !rachaId || !token) return;
    let cancelado = false;

    async function carregar() {
      setCarregando(true);
      setErro("");
      setCopiado(false);
      try {
        const res = await gerarConvite(token, rachaId);
        if (cancelado) return;
        const origin =
          typeof window !== "undefined" ? window.location.origin : "";
        setLinkConvite(
          `${origin}/convite?codigo=${encodeURIComponent(res.codigo)}`
        );
      } catch (falha) {
        if (cancelado) return;
        setErro(
          falha instanceof Error
            ? falha.message
            : "Não foi possível gerar o link de convite."
        );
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

  const handleCopiar = async () => {
    if (!linkConvite) return;
    try {
      await navigator.clipboard.writeText(linkConvite);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Fallback silencioso
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compartilhar-convite-title"
      >
        <div className={styles.header}>
          <div>
            <h3 id="compartilhar-convite-title" className={styles.title}>
              Convidar Jogadores
            </h3>
            <span className={styles.subtitle}>{rachaNome}</span>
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

        <p className={styles.description}>
          Compartilhe este link único com os atletas. Eles poderão reivindicar um
          perfil virtual ou solicitar entrada como novo jogador.
        </p>

        {carregando ? (
          <div className={styles.loadingBox}>Gerando link de convite...</div>
        ) : erro ? (
          <p className={styles.errorBox} role="alert">
            {erro}
          </p>
        ) : (
          <div className={styles.linkRow}>
            <input
              type="text"
              readOnly
              value={linkConvite}
              className={styles.linkInput}
              aria-label="Link de convite"
            />
            <button
              type="button"
              className={styles.copyBtn}
              onClick={handleCopiar}
              id="btn-copiar-link-convite"
            >
              {copiado ? "✓ Copiado!" : "Copiar link de convite"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
