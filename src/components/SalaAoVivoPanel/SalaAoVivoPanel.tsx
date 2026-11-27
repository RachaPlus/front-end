"use client";

import { useMemo, type ReactNode } from "react";
import AvatarSvg from "../AvatarSvg/AvatarSvg";
import PositionBadge from "../PositionBadge/PositionBadge";
import { gerarAvatarDeterministico, type AvatarConfig } from "../../utils/avatar";
import { gerarMatrizQrCode } from "../../utils/qrCode";
import styles from "./SalaAoVivoPanel.module.css";

export interface JogadorMosaico {
  id: string;
  name: string;
  position: string;
  confirmed: boolean;
  avatar?: AvatarConfig | null;
}

interface SalaAoVivoPanelProps {
  rachaId: string;
  inviteUrl: string;
  jogadores: JogadorMosaico[];
  jogadoresPorTime: number;
  formato: string;
  meuJogadorId?: string;
  renderPositionBadge?: (pos: string) => ReactNode;
  onOpenQrModal: () => void;
  onCopyLink: () => void;
  onSlotClick?: () => void;
}

function gerarCodigoSala(rachaId: string): string {
  if (!rachaId) return "RACHA-001";
  let acc = 0;
  for (let i = 0; i < rachaId.length; i++) {
    acc = (acc * 31 + rachaId.charCodeAt(i)) % 900;
  }
  return `RACHA-${acc + 100}`;
}

export default function SalaAoVivoPanel({
  rachaId,
  inviteUrl,
  jogadores,
  jogadoresPorTime,
  formato,
  meuJogadorId,
  renderPositionBadge,
  onOpenQrModal,
  onCopyLink,
  onSlotClick,
}: SalaAoVivoPanelProps) {
  const confirmados = useMemo(
    () => jogadores.filter((j) => j.confirmed),
    [jogadores]
  );

  const porTime = Math.max(1, jogadoresPorTime);
  const qtdTimesPossiveis = Math.floor(confirmados.length / porTime);
  const qtdSobra = confirmados.length % porTime;

  const resumoTimes =
    qtdTimesPossiveis >= 2
      ? qtdSobra > 0
        ? `Forma ${qtdTimesPossiveis} times (${formato.replace("x", "×")}) · ${qtdSobra} no revezamento`
        : `Forma ${qtdTimesPossiveis} times completos (${formato.replace("x", "×")})`
      : `Faltam ${porTime * 2 - confirmados.length} para fechar 2 times (${formato.replace("x", "×")})`;

  const urlParaQr = inviteUrl || `https://rachaplus.site/racha?id=${rachaId}&convite=1`;
  const matrizQr = useMemo(() => gerarMatrizQrCode(urlParaQr), [urlParaQr]);
  const qrSize = matrizQr.length;
  const quiet = 2;
  const viewBox = qrSize + quiet * 2;
  const codigoSala = useMemo(() => gerarCodigoSala(rachaId), [rachaId]);

  return (
    <div className={styles.salaContainer} id="painel-sala-ao-vivo">
      {/* Linha superior: QR Code + Progresso no Mosaico */}
      <div className={styles.topGrid}>
        <div className={styles.qrInviteCard}>
          <button
            type="button"
            className={styles.qrBoxBtn}
            onClick={onOpenQrModal}
            title="Ampliar ou baixar QR Code"
            aria-label="Ampliar QR Code de convite"
          >
            <svg
              className={styles.qrSvg}
              viewBox={`0 0 ${viewBox} ${viewBox}`}
              shapeRendering="crispEdges"
            >
              <rect width={viewBox} height={viewBox} fill="#ffffff" />
              {matrizQr.map((row, r) =>
                row.map((cell, c) =>
                  cell ? (
                    <rect
                      key={`${r}-${c}`}
                      x={c + quiet}
                      y={r + quiet}
                      width={1}
                      height={1}
                      fill="#0a0c0a"
                    />
                  ) : null
                )
              )}
            </svg>
          </button>

          <div className={styles.qrMeta}>
            <span className={styles.qrOverline}>ESCANEIE PARA ENTRAR</span>
            <span className={styles.qrCodeTitle}>{codigoSala}</span>
            <button
              type="button"
              className={styles.copyLinkBtn}
              onClick={onCopyLink}
              id="btn-copiar-link-sala"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              Copiar link
            </button>
          </div>
        </div>

        <div className={styles.progressCard}>
          <div className={styles.progressTop}>
            <div className={styles.progressNumbers}>
              <span className={styles.bigCount}>{confirmados.length}</span>
              <span className={styles.totalLabel}>
                {confirmados.length === 1
                  ? "jogador no mosaico"
                  : "jogadores no mosaico"}
              </span>
            </div>

            <span className={styles.openSlotsPill}>
              <span className={styles.openDot} />
              Entrada livre · Sem limite
            </span>
          </div>

          <div className={styles.mosaicSummaryBar}>
            <span>{resumoTimes}</span>
          </div>

          <p className={styles.progressCaption}>
            Cada jogador escaneia o QR Code pelo celular, confirma seu avatar e
            aparece ao vivo abaixo.
          </p>
        </div>
      </div>

      {/* Mosaico de Jogadores */}
      <div className={styles.mosaicSection}>
        <div className={styles.mosaicHeader}>
          <h3 className={styles.mosaicTitle}>Mosaico de Jogadores</h3>
          <span className={styles.mosaicHint}>Ordem de entrada na sala</span>
        </div>

        <div className={styles.mosaicGrid}>
          {confirmados.map((player) => {
            const ehEu = Boolean(meuJogadorId && player.id === meuJogadorId);
            const avatarEfetivo =
              player.avatar ??
              gerarAvatarDeterministico(player.id || player.name, player.name);

            return (
              <div
                key={player.id}
                className={`${styles.mosaicCard} ${
                  ehEu ? styles.mosaicCardSelf : ""
                }`}
                id={`mosaic-player-${player.id}`}
              >
                <AvatarSvg
                  config={avatarEfetivo}
                  size={68}
                  showGlowRing={ehEu}
                  showNumber={false}
                />

                <div className={styles.mosaicNameRow}>
                  <span className={styles.mosaicName} title={player.name}>
                    {player.name}
                  </span>
                  <span className={styles.mosaicShirt}>
                    #{avatarEfetivo.camisa}
                  </span>
                </div>

                {renderPositionBadge ? (
                  renderPositionBadge(player.position)
                ) : (
                  <PositionBadge posicao={player.position} />
                )}
              </div>
            );
          })}

          {onSlotClick && (
            <button
              type="button"
              className={styles.emptySlotCard}
              onClick={onSlotClick}
            >
              <svg
                className={styles.emptySlotIcon}
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
                <path d="M14 14h3v3h-3zM18 18h3v3h-3z" />
              </svg>
              <span className={styles.emptySlotText}>
                Aguardando jogador...
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
