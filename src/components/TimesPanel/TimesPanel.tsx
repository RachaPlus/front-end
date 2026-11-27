"use client";

import { useId, type ReactNode } from "react";
import AvatarSvg from "../AvatarSvg/AvatarSvg";
import PositionBadge from "../PositionBadge/PositionBadge";
import { gerarAvatarDeterministico, type AvatarConfig } from "../../utils/avatar";
import styles from "./TimesPanel.module.css";

export interface JogadorTime {
  id: string;
  nome: string;
  posicao: string;
  nota: number;
  avatar?: AvatarConfig | null;
}

export interface TimeEquilibrado {
  id: number;
  nome: string;
  cor: string;
  mediaOvr: number;
  jogadores: JogadorTime[];
}

export interface GrupoDeForaPanel {
  nome?: string;
  mediaOvr: number;
  jogadores: JogadorTime[];
}

export interface TimesPanelProps {
  times: TimeEquilibrado[];
  deFora?: GrupoDeForaPanel | JogadorTime[] | null;
  carregando?: boolean;
  jogandoAgoraIds?: number[];
  meuJogadorId?: string;
  renderPositionBadge?: (posicao: string) => ReactNode;
}

function EstrelasCompactas({ nota }: { nota: number }) {
  const baseId = useId();
  const itens = [];
  for (let i = 1; i <= 5; i++) {
    if (nota >= i) {
      itens.push(
        <svg
          key={i}
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="#facc15"
          stroke="none"
          aria-hidden="true"
        >
          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
        </svg>
      );
    } else if (nota >= i - 0.5) {
      const gradId = `${baseId}-half-${i}`;
      itens.push(
        <svg
          key={i}
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId}>
              <stop offset="50%" stopColor="#facc15" />
              <stop offset="50%" stopColor="#374151" />
            </linearGradient>
          </defs>
          <path
            fill={`url(#${gradId})`}
            d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"
          />
        </svg>
      );
    } else {
      itens.push(
        <svg
          key={i}
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="#374151"
          stroke="none"
          aria-hidden="true"
        >
          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
        </svg>
      );
    }
  }

  return (
    <span
      className={styles.starsRow}
      aria-label={`Nota ${nota.toFixed(1)} de 5 estrelas`}
    >
      {itens}
      <span className={styles.teamPlayerStars}>{nota.toFixed(1)}</span>
    </span>
  );
}

export default function TimesPanel({
  times,
  deFora = null,
  carregando = false,
  jogandoAgoraIds = [],
  meuJogadorId,
  renderPositionBadge,
}: TimesPanelProps) {
  if (carregando) {
    return (
      <div className={styles.emptyStateBox} id="times-loading-state">
        <p className={styles.emptyStateText}>Equilibrando os times...</p>
      </div>
    );
  }

  if (times.length === 0) {
    return (
      <div className={styles.emptyStateBox} id="times-empty-state">
        <div className={styles.emptyStateIconCircle}>
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#8a9a8a"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
            <polyline points="17 6 23 6 23 12" />
          </svg>
        </div>
        <p className={styles.emptyStateText}>
          Selecione os jogadores e clique em{" "}
          <span className={styles.emptyHighlight}>Formar Times</span> para
          balancear os times automaticamente
        </p>
      </div>
    );
  }

  const listaDeFora: JogadorTime[] = Array.isArray(deFora)
    ? deFora
    : deFora?.jogadores ?? [];

  const mediaDeFora: number = Array.isArray(deFora)
    ? listaDeFora.length > 0
      ? Number(
          (
            listaDeFora.reduce((acc, j) => acc + j.nota, 0) / listaDeFora.length
          ).toFixed(1)
        )
      : 0
    : deFora?.mediaOvr ?? 0;

  const tituloDeFora =
    (!Array.isArray(deFora) && deFora?.nome) || "De fora";

  const renderBadge = (posicao: string) =>
    renderPositionBadge ? (
      renderPositionBadge(posicao)
    ) : (
      <PositionBadge posicao={posicao} />
    );

  return (
    <div className={styles.panelWrapper}>
      <div className={styles.teamsGrid}>
        {times.map((team) => {
          const emQuadra = jogandoAgoraIds.includes(team.id);
          return (
            <div
              key={team.id}
              className={`${styles.teamCard} ${
                emQuadra ? styles.teamCardPlaying : ""
              }`}
              id={`team-card-${team.id}`}
            >
              <div className={styles.teamCardHeader}>
                <div className={styles.teamTitleRow}>
                  <h3 className={styles.teamName}>{team.nome}</h3>
                  {emQuadra && (
                    <span className={styles.playingNowBadge}>Jogando</span>
                  )}
                </div>
                <span className={styles.teamAvgRating}>
                  Média: {team.mediaOvr.toFixed(1)}★
                </span>
              </div>

              <div className={styles.teamMosaicGrid}>
                {team.jogadores.map((tp) => {
                  const ehEu = Boolean(meuJogadorId && tp.id === meuJogadorId);
                  const avatarCfg =
                    tp.avatar ??
                    gerarAvatarDeterministico(tp.id || tp.nome, tp.nome);

                  return (
                    <div
                      key={tp.id}
                      className={`${styles.teamMosaicCard} ${
                        ehEu ? styles.teamMosaicCardMe : ""
                      }`}
                    >
                      <AvatarSvg
                        config={avatarCfg}
                        size={56}
                        showGlowRing={ehEu}
                        showNumber={false}
                      />

                      <div className={styles.playerNameRow}>
                        <span className={styles.teamPlayerName} title={tp.nome}>
                          {tp.nome}
                        </span>
                        {ehEu && <span className={styles.youTag}>Você</span>}
                      </div>

                      <div className={styles.playerMetaRow}>
                        {renderBadge(tp.posicao)}
                      </div>

                      <EstrelasCompactas nota={tp.nota} />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {listaDeFora.length > 0 && (
        <div className={styles.benchCard} id="card-de-fora">
          <div className={styles.teamCardHeader}>
            <div className={styles.teamTitleRow}>
              <h3 className={styles.teamName}>{tituloDeFora}</h3>
              <span className={styles.benchCount}>
                {listaDeFora.length}{" "}
                {listaDeFora.length === 1
                  ? "jogador no revezamento"
                  : "jogadores no revezamento"}
              </span>
            </div>
            <span className={styles.teamAvgRating}>
              Média: {mediaDeFora.toFixed(1)}★
            </span>
          </div>

          <div className={styles.benchMosaicGrid}>
            {listaDeFora.map((jp) => {
              const ehEu = Boolean(meuJogadorId && jp.id === meuJogadorId);
              const avatarCfg =
                jp.avatar ??
                gerarAvatarDeterministico(jp.id || jp.nome, jp.nome);

              return (
                <div
                  key={jp.id}
                  className={`${styles.teamMosaicCard} ${
                    ehEu ? styles.teamMosaicCardMe : ""
                  }`}
                >
                  <AvatarSvg
                    config={avatarCfg}
                    size={52}
                    showGlowRing={ehEu}
                    showNumber={false}
                  />
                  <div className={styles.playerNameRow}>
                    <span className={styles.teamPlayerName} title={jp.nome}>
                      {jp.nome}
                    </span>
                    {ehEu && <span className={styles.youTag}>Você</span>}
                  </div>
                  <div className={styles.playerMetaRow}>
                    {renderBadge(jp.posicao)}
                  </div>
                  <EstrelasCompactas nota={jp.nota} />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
