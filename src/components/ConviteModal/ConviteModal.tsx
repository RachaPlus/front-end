"use client";

import { useEffect, useMemo, useState } from "react";
import { gerarMatrizQrCode } from "../../utils/qrCode";
import styles from "./ConviteModal.module.css";

interface ConviteModalProps {
  rachaNome: string;
  inviteUrl: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export default function ConviteModal({
  rachaNome,
  inviteUrl,
  onClose,
  onNotify,
}: ConviteModalProps) {
  const [copiado, setCopiado] = useState(false);

  const matriz = useMemo(() => gerarMatrizQrCode(inviteUrl), [inviteUrl]);
  const tamanho = matriz.length;
  const quietZone = 4;
  const viewBoxSize = tamanho + quietZone * 2;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const copiarLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(inviteUrl);
      } else {
        const input = document.createElement("input");
        input.value = inviteUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopiado(true);
      onNotify("Link de convite copiado!");
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      onNotify("Não foi possível copiar o link. Copie manualmente.");
    }
  };

  const baixarQrCode = () => {
    const scale = 12;
    const canvasSize = viewBoxSize * scale;
    const canvas = document.createElement("canvas");
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasSize, canvasSize);
    ctx.fillStyle = "#0a0c0a";

    matriz.forEach((row, r) => {
      row.forEach((cell, c) => {
        if (cell) {
          ctx.fillRect(
            (c + quietZone) * scale,
            (r + quietZone) * scale,
            scale,
            scale
          );
        }
      });
    });

    const link = document.createElement("a");
    const slug = rachaNome
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    link.download = `convite-${slug || "racha"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    onNotify("QR Code baixado!");
  };

  const compartilharNativo = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Convite: ${rachaNome}`,
          text: `Entre no meu racha "${rachaNome}" no Racha+!`,
          url: inviteUrl,
        });
        return;
      } catch {
        // Usuário cancelou ou share falhou; cai no copiarLink
      }
    }
    await copiarLink();
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="convite-modal-titulo"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <div>
            <h2 id="convite-modal-titulo" className={styles.title}>
              Convidar para o Racha
            </h2>
            <p className={styles.subtitle}>
              Compartilhe o link ou escaneie o QR Code para entrar
            </p>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Fechar modal de convite"
            id="btn-close-convite"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className={styles.qrCard}>
          <svg
            className={styles.qrSvg}
            viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label={`QR Code de convite para ${rachaNome}`}
          >
            <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
            {matriz.map((row, r) =>
              row.map((cell, c) =>
                cell ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c + quietZone}
                    y={r + quietZone}
                    width={1}
                    height={1}
                    fill="#0a0c0a"
                  />
                ) : null
              )
            )}
          </svg>
          <span className={styles.qrCaption}>{rachaNome}</span>
        </div>

        <div className={styles.linkBox}>
          <label htmlFor="convite-link-input" className={styles.linkLabel}>
            Link de convite
          </label>
          <div className={styles.linkRow}>
            <input
              id="convite-link-input"
              type="text"
              readOnly
              value={inviteUrl}
              className={styles.linkInput}
              onFocus={(e) => e.target.select()}
            />
            <button
              type="button"
              id="btn-copiar-convite"
              className={styles.copyBtn}
              onClick={copiarLink}
            >
              {copiado ? "Copiado!" : "Copiar"}
            </button>
          </div>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            id="btn-baixar-qrcode"
            className={styles.actionBtn}
            onClick={baixarQrCode}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Baixar QR Code
          </button>

          <button
            type="button"
            id="btn-compartilhar-convite"
            className={styles.actionBtn}
            onClick={compartilharNativo}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            Compartilhar
          </button>
        </div>
      </div>
    </div>
  );
}
