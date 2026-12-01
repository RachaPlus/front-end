"use client";

import PositionBadge from "../PositionBadge/PositionBadge";
import styles from "./TimesPanel.module.css";

export interface JogadorTime {
  id: string;
  nome: string;
  posicao: string;
  nota: number;
}

export interface TimeEquilibrado {
  id: number;
  nome: string;
  mediaOvr: number;
  travado: boolean;
  jogadores: JogadorTime[];
}

export interface GrupoDeFora {
  nome: string;
  mediaOvr: number;
  jogadores: JogadorTime[];
}

export interface TimesPanelProps {
  times: TimeEquilibrado[];
  deFora?: GrupoDeFora | null;
  carregando?: boolean;
  onToggleTravarTime?: (teamId: number) => void;
}

function EstrelasJogador({
  nota,
  jogadorId,
  prefixo,
}: {
  nota: number;
  jogadorId: string;
  prefixo: string;
}) {
  const itens = [];
  for (let i = 1; i <= 5; i++) {
    if (nota >= i) {
      itens.push(
        <svg
          key={i}
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="#facc15"
          stroke="none"
          aria-hidden="true"
        >
          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
        </svg>
      );
    } else if (nota >= i - 0.5) {
      const gradId = `tp-half-${prefixo}-${jogadorId}-${i}`;
      itens.push(
        <svg
          key={i}
          width="13"
          height="13"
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
          width="13"
          height="13"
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
    <div
      className={styles.teamPlayerStars}
      title={`Nota OVR: ${nota.toFixed(1)}★`}
      aria-label={`Nota ${nota.toFixed(1)} de 5 estrelas`}
    >
      {itens}
    </div>
  );
}

function CardJogadorTime({
  jogador,
  prefixo,
}: {
  jogador: JogadorTime;
  prefixo: string;
}) {
  return (
    <div className={styles.teamPlayerItem}>
      <div className={styles.teamPlayerAvatar}>
        {jogador.nome.charAt(0).toUpperCase()}
      </div>
      <div className={styles.teamPlayerInfo}>
        <span className={styles.teamPlayerName}>{jogador.nome}</span>
        <PositionBadge posicao={jogador.posicao} />
      </div>
      <EstrelasJogador
        nota={jogador.nota}
        jogadorId={jogador.id}
        prefixo={prefixo}
      />
    </div>
  );
}

export default function TimesPanel({
  times,
  deFora = null,
  carregando = false,
  onToggleTravarTime,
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

  return (
    <div className={styles.panelWrapper}>
      <div className={styles.teamsGrid}>
        {times.map((team) => (
          <div
            key={team.id}
            className={`${styles.teamCard} ${
              team.travado ? styles.teamCardLocked : ""
            }`}
            id={`team-card-${team.id}`}
          >
            <div className={styles.teamCardHeader}>
              <div className={styles.teamTitleRow}>
                <h3 className={styles.teamName}>{team.nome}</h3>
                {team.travado && (
                  <span className={styles.lockedBadge}>Travado</span>
                )}
              </div>

              <div className={styles.teamHeaderRight}>
                {onToggleTravarTime && (
                  <button
                    type="button"
                    className={`${styles.lockBtn} ${
                      team.travado ? styles.lockBtnActive : ""
                    }`}
                    onClick={() => onToggleTravarTime(team.id)}
                    aria-pressed={team.travado}
                    title={
                      team.travado
                        ? "Destravar time no próximo sorteio"
                        : "Travar time no próximo sorteio"
                    }
                    aria-label={
                      team.travado
                        ? `Destravar ${team.nome}`
                        : `Travar ${team.nome}`
                    }
                    id={`lock-team-${team.id}`}
                  >
                    {team.travado ? (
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
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    ) : (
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
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                      </svg>
                    )}
                  </button>
                )}

                <span className={styles.teamAvgPill}>
                  Média: {team.mediaOvr.toFixed(1)}★
                </span>
              </div>
            </div>

            <div className={styles.teamPlayersList}>
              {team.jogadores.map((tp) => (
                <CardJogadorTime
                  key={tp.id}
                  jogador={tp}
                  prefixo={`t-${team.id}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {deFora && deFora.jogadores.length > 0 && (
        <div className={styles.benchCard} id="card-de-fora">
          <div className={styles.benchHeader}>
            <h3 className={styles.benchTitle}>{deFora.nome || "De fora"}</h3>
            <span className={styles.teamAvgPill}>
              Média: {deFora.mediaOvr.toFixed(1)}★
            </span>
          </div>

          <div className={styles.benchPlayersGrid}>
            {deFora.jogadores.map((jp) => (
              <CardJogadorTime key={jp.id} jogador={jp} prefixo="bench" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
