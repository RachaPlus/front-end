"use client";

import { useEffect, useState } from "react";
import type {
  PartidaAtivaAPI,
  PartidaHistoricoAPI,
  StatusRacha,
} from "../../services/rachaService";
import type { TimeEquilibrado, JogadorTime } from "../TimesPanel/TimesPanel";
import styles from "./PartidaLiveBar.module.css";

interface PartidaLiveBarProps {
  esporte: "FUTEBOL" | "BASQUETE" | "VOLEI";
  status: StatusRacha;
  ehAdmin: boolean;
  meuJogadorId?: string;
  times: TimeEquilibrado[];
  deFora: JogadorTime[];
  partidaAtual: PartidaAtivaAPI | null;
  partidas: PartidaHistoricoAPI[];
  clockOffsetMs: number;
  ocupado?: boolean;
  onAcaoPartida: (dados: {
    acao:
      | "PLACAR"
      | "FECHAR_SET"
      | "PAUSAR"
      | "RETOMAR"
      | "INTERVALO"
      | "RETOMAR_DO_INTERVALO"
      | "ENCERRAR_PARTIDA";
    placarA?: number;
    placarB?: number;
  }) => void;
}

function formatarSegundos(seg: number): string {
  const s = Math.max(0, Math.floor(seg));
  const min = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(min).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export default function PartidaLiveBar({
  esporte,
  status,
  ehAdmin,
  meuJogadorId,
  times,
  deFora,
  partidaAtual,
  partidas,
  clockOffsetMs,
  ocupado = false,
  onAcaoPartida,
}: PartidaLiveBarProps) {
  const [agoraMs, setAgoraMs] = useState<number>(0);

  const usaCronometro =
    partidaAtual?.usarCronometro ?? esporte !== "VOLEI";

  useEffect(() => {
    const tick = () => setAgoraMs(Date.now() + clockOffsetMs);
    const initId = setTimeout(tick, 0);
    if (!partidaAtual?.ativa || !partidaAtual.rodando || !usaCronometro) {
      return () => clearTimeout(initId);
    }
    const id = setInterval(tick, 500);
    return () => {
      clearTimeout(initId);
      clearInterval(id);
    };
  }, [partidaAtual, clockOffsetMs, usaCronometro]);

  const segundosRestantes = (() => {
    if (!partidaAtual) return 0;
    if (!partidaAtual.rodando || agoraMs === 0) {
      return Math.max(0, partidaAtual.segundosRestantes);
    }
    const decorrido = Math.max(
      0,
      Math.floor((agoraMs - partidaAtual.atualizadoEmEpochMs) / 1000)
    );
    return Math.max(0, partidaAtual.segundosRestantes - decorrido);
  })();

  const meuTime = meuJogadorId
    ? times.find((t) => t.jogadores.some((j) => j.id === meuJogadorId))
    : undefined;
  const estouDeFora = Boolean(
    meuJogadorId && deFora.some((j) => j.id === meuJogadorId)
  );
  const meuTimeJogandoAgora = Boolean(
    meuTime &&
      partidaAtual?.ativa &&
      (partidaAtual.timeAId === meuTime.id || partidaAtual.timeBId === meuTime.id)
  );

  const mostrarMeuStatus =
    Boolean(meuJogadorId) && (Boolean(meuTime) || estouDeFora);

  if (
    status !== "FINALIZADO" &&
    !mostrarMeuStatus &&
    !partidaAtual?.ativa &&
    partidas.length === 0
  ) {
    return null;
  }

  const podeControlar = ehAdmin && status !== "FINALIZADO";

  // Cálculos específicos por esporte
  const meta = partidaAtual?.metaPontos ?? 0;
  const melhorDeSets = partidaAtual?.melhorDeSets ?? 0;
  const setsA = partidaAtual?.setsA ?? 0;
  const setsB = partidaAtual?.setsB ?? 0;
  const setNumero = setsA + setsB + 1;

  const pA = partidaAtual?.placarA ?? 0;
  const pB = partidaAtual?.placarB ?? 0;
  const diff = Math.abs(pA - pB);

  const voleiSetFechado =
    esporte === "VOLEI" && meta > 0 && (pA >= meta || pB >= meta) && diff >= 2;
  const voleiVaiADois =
    esporte === "VOLEI" && meta > 0 && pA >= meta - 1 && pB >= meta - 1 && diff < 2;
  const voleiSetPoint =
    esporte === "VOLEI" &&
    meta > 0 &&
    !voleiSetFechado &&
    ((pA >= meta - 1 && pA > pB) || (pB >= meta - 1 && pB > pA));

  const metaSimplesAtingida =
    esporte !== "VOLEI" && meta > 0 && (pA >= meta || pB >= meta);

  const rotuloUnidade =
    esporte === "FUTEBOL"
      ? "GOLS"
      : esporte === "BASQUETE"
        ? "PONTOS"
        : `PONTOS · ${setNumero}º SET`;

  const alterarPontos = (lado: "A" | "B", delta: number) => {
    if (!partidaAtual) return;
    onAcaoPartida({
      acao: "PLACAR",
      placarA: lado === "A" ? Math.max(0, pA + delta) : pA,
      placarB: lado === "B" ? Math.max(0, pB + delta) : pB,
    });
  };

  return (
    <div className={styles.wrapper}>
      {/* Banner Racha Finalizado */}
      {status === "FINALIZADO" && (
        <div className={styles.finalizadoBanner} id="banner-racha-finalizado">
          <span>🏁 Racha Finalizado — Registro histórico (somente leitura)</span>
          <span>
            {partidas.length}{" "}
            {partidas.length === 1 ? "partida realizada" : "partidas realizadas"}
          </span>
        </div>
      )}

      {/* Status individual do jogador */}
      {mostrarMeuStatus && (
        <div
          className={`${styles.playerStatusCard} ${
            meuTimeJogandoAgora
              ? styles.playerStatusPlaying
              : estouDeFora
                ? styles.playerStatusBench
                : ""
          }`}
          id="card-meu-status-racha"
        >
          <div className={styles.statusLeft}>
            <span className={styles.statusTeamLabel}>SUA ESCALAÇÃO</span>
            <div className={styles.statusTeamValue}>
              {meuTime ? (
                <>
                  <span
                    className={styles.teamDot}
                    style={{ backgroundColor: meuTime.cor }}
                  />
                  <span>Você está no {meuTime.nome}</span>
                </>
              ) : (
                <span>Você está na lista De fora (suplente)</span>
              )}
            </div>
          </div>

          {status === "FINALIZADO" ? (
            <span className={`${styles.statusPill} ${styles.pillWaiting}`}>
              Racha encerrado
            </span>
          ) : estouDeFora ? (
            <span className={`${styles.statusPill} ${styles.pillOut}`}>
              <span className={styles.pillDotAmber} />
              <span className={styles.pillDesktopText}>De fora neste sorteio</span>
              <span className={styles.pillMobileText}>De fora</span>
            </span>
          ) : partidaAtual?.ativa ? (
            meuTimeJogandoAgora ? (
              <span className={`${styles.statusPill} ${styles.pillPlaying}`}>
                <span className={styles.pillDotGreen} />
                {partidaAtual.fase === "INTERVALO" ? (
                  <>
                    <span className={styles.pillDesktopText}>
                      Seu time está no intervalo
                    </span>
                    <span className={styles.pillMobileText}>Intervalo</span>
                  </>
                ) : (
                  <>
                    <span className={styles.pillDesktopText}>
                      Seu time está jogando agora!
                    </span>
                    <span className={styles.pillMobileText}>Jogando</span>
                  </>
                )}
              </span>
            ) : (
              <span className={`${styles.statusPill} ${styles.pillWaiting}`}>
                <span className={styles.pillDesktopText}>
                  Aguardando — seu time não está em quadra
                </span>
                <span className={styles.pillMobileText}>Aguardando</span>
              </span>
            )
          ) : (
            <span className={`${styles.statusPill} ${styles.pillWaiting}`}>
              <span className={styles.pillDesktopText}>
                Aguardando início da partida
              </span>
              <span className={styles.pillMobileText}>Aguardando</span>
            </span>
          )}
        </div>
      )}

      {/* Placar e Cronômetro Ao Vivo (adaptado ao Esporte) */}
      {partidaAtual?.ativa && (
        <div className={styles.scoreboardCard} id="painel-partida-ao-vivo">
          <div className={styles.scoreboardTop}>
            <div className={styles.topBadgesGroup}>
              <span
                className={`${styles.phaseBadge} ${
                  partidaAtual.fase === "INTERVALO"
                    ? styles.phaseBreak
                    : partidaAtual.fase === "PAUSADO"
                      ? styles.phasePaused
                      : styles.phaseLive
                }`}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                  <path d="M2 12h20" />
                </svg>
                {partidaAtual.fase === "INTERVALO"
                  ? `INTERVALO (${partidaAtual.intervaloMinutos}m)`
                  : partidaAtual.fase === "PAUSADO"
                    ? "PARTIDA PAUSADA"
                    : esporte === "VOLEI"
                      ? `${setNumero}º SET EM JOGO`
                      : esporte === "BASQUETE"
                        ? "EM QUADRA"
                        : "EM CAMPO"}
              </span>

              {esporte === "VOLEI" && meta > 0 && (
                <span className={styles.ruleMetaBadge}>
                  Set até {meta} pts (vai a 2)
                  {melhorDeSets > 1 ? ` · Melhor de ${melhorDeSets}` : " · Set único"}
                </span>
              )}

              {esporte === "FUTEBOL" && meta > 0 && (
                <span className={styles.ruleMetaBadge}>
                  Limite: {meta} {meta === 1 ? "gol" : "gols"}
                </span>
              )}

              {esporte === "BASQUETE" && meta > 0 && (
                <span className={styles.ruleMetaBadge}>Meta: {meta} pts</span>
              )}

              {voleiSetFechado && (
                <span className={styles.sportAlertBadge}>
                  🏆 Set fechado por{" "}
                  {pA > pB ? partidaAtual.timeANome : partidaAtual.timeBNome}!
                </span>
              )}
              {!voleiSetFechado && voleiVaiADois && (
                <span className={styles.sportAlertBadge}>🔥 Vai a 2!</span>
              )}
              {!voleiSetFechado && !voleiVaiADois && voleiSetPoint && (
                <span className={styles.sportAlertBadge}>Set Point!</span>
              )}
              {metaSimplesAtingida && (
                <span className={styles.sportAlertBadge}>
                  🏆 Meta atingida por{" "}
                  {pA > pB ? partidaAtual.timeANome : partidaAtual.timeBNome}!
                </span>
              )}
            </div>

            <div className={styles.rightClockOrSets}>
              {(usaCronometro || partidaAtual.fase === "INTERVALO") && (
                <span
                  className={`${styles.timerDisplay} ${
                    segundosRestantes === 0 ? styles.timerZero : ""
                  }`}
                  id="cronometro-partida"
                >
                  {formatarSegundos(segundosRestantes)}
                </span>
              )}

              {esporte === "VOLEI" && melhorDeSets > 1 && (
                <span className={styles.setsScorePill}>
                  Sets: {setsA} × {setsB}
                </span>
              )}
            </div>
          </div>

          <div className={styles.scoreRow}>
            {/* Time A */}
            <div className={styles.teamScoreSide}>
              <div className={styles.teamScoreMain}>
                <div className={styles.teamLabelGroup}>
                  <span className={styles.teamLabel}>{partidaAtual.timeANome}</span>
                  <span className={styles.unitSubLabel}>{rotuloUnidade}</span>
                </div>
                <span className={styles.scoreNumber}>{pA}</span>
              </div>

              {podeControlar && (
                <div className={styles.scoreButtonsBar}>
                  <button
                    type="button"
                    className={styles.scoreBtn}
                    disabled={ocupado || pA <= 0}
                    onClick={() => alterarPontos("A", -1)}
                    aria-label={`Diminuir de ${partidaAtual.timeANome}`}
                  >
                    −1
                  </button>

                  {esporte === "BASQUETE" ? (
                    <>
                      <button
                        type="button"
                        className={`${styles.scoreBtn} ${styles.scoreBtnPlusPrimary}`}
                        disabled={ocupado}
                        onClick={() => alterarPontos("A", 1)}
                      >
                        +1 LL
                      </button>
                      <button
                        type="button"
                        className={`${styles.scoreBtn} ${styles.scoreBtnPlusPrimary}`}
                        disabled={ocupado}
                        onClick={() => alterarPontos("A", 2)}
                      >
                        +2 Pts
                      </button>
                      <button
                        type="button"
                        className={`${styles.scoreBtn} ${styles.scoreBtnPlusPrimary}`}
                        disabled={ocupado}
                        onClick={() => alterarPontos("A", 3)}
                      >
                        +3 Pts
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.scoreBtn} ${styles.scoreBtnPlusPrimary}`}
                      disabled={ocupado}
                      onClick={() => alterarPontos("A", 1)}
                    >
                      {esporte === "FUTEBOL" ? "+1 Gol" : "+1 Ponto"}
                    </button>
                  )}
                </div>
              )}
            </div>

            <span className={styles.vsDivider}>×</span>

            {/* Time B */}
            <div className={styles.teamScoreSide}>
              <div className={styles.teamScoreMain}>
                <div className={styles.teamLabelGroup}>
                  <span className={styles.teamLabel}>{partidaAtual.timeBNome}</span>
                  <span className={styles.unitSubLabel}>{rotuloUnidade}</span>
                </div>
                <span className={styles.scoreNumber}>{pB}</span>
              </div>

              {podeControlar && (
                <div className={styles.scoreButtonsBar}>
                  <button
                    type="button"
                    className={styles.scoreBtn}
                    disabled={ocupado || pB <= 0}
                    onClick={() => alterarPontos("B", -1)}
                    aria-label={`Diminuir de ${partidaAtual.timeBNome}`}
                  >
                    −1
                  </button>

                  {esporte === "BASQUETE" ? (
                    <>
                      <button
                        type="button"
                        className={`${styles.scoreBtn} ${styles.scoreBtnPlusPrimary}`}
                        disabled={ocupado}
                        onClick={() => alterarPontos("B", 1)}
                      >
                        +1 LL
                      </button>
                      <button
                        type="button"
                        className={`${styles.scoreBtn} ${styles.scoreBtnPlusPrimary}`}
                        disabled={ocupado}
                        onClick={() => alterarPontos("B", 2)}
                      >
                        +2 Pts
                      </button>
                      <button
                        type="button"
                        className={`${styles.scoreBtn} ${styles.scoreBtnPlusPrimary}`}
                        disabled={ocupado}
                        onClick={() => alterarPontos("B", 3)}
                      >
                        +3 Pts
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.scoreBtn} ${styles.scoreBtnPlusPrimary}`}
                      disabled={ocupado}
                      onClick={() => alterarPontos("B", 1)}
                    >
                      {esporte === "FUTEBOL" ? "+1 Gol" : "+1 Ponto"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {podeControlar && (
            <div className={styles.adminMatchActions}>
              {esporte === "VOLEI" && pA !== pB && (voleiSetFechado || melhorDeSets > 1) && (
                <button
                  type="button"
                  className={`${styles.ctrlBtn} ${
                    voleiSetFechado ? styles.ctrlBtnSetWin : ""
                  }`}
                  disabled={ocupado}
                  onClick={() => onAcaoPartida({ acao: "FECHAR_SET" })}
                >
                  ✓ Fechar {setNumero}º Set ({pA}×{pB})
                </button>
              )}

              {usaCronometro &&
                (partidaAtual.rodando ? (
                  <button
                    type="button"
                    className={styles.ctrlBtn}
                    disabled={ocupado}
                    onClick={() => onAcaoPartida({ acao: "PAUSAR" })}
                  >
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="6" y="4" width="4" height="16" />
                      <rect x="14" y="4" width="4" height="16" />
                    </svg>
                    Pausar
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.ctrlBtn}
                    disabled={ocupado}
                    onClick={() => onAcaoPartida({ acao: "RETOMAR" })}
                  >
                    ▶ Retomar
                  </button>
                ))}

              {partidaAtual.fase !== "INTERVALO" ? (
                partidaAtual.intervaloMinutos > 0 && (
                  <button
                    type="button"
                    className={styles.ctrlBtn}
                    disabled={ocupado}
                    onClick={() => onAcaoPartida({ acao: "INTERVALO" })}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                      <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                    </svg>
                    Intervalo ({partidaAtual.intervaloMinutos}m)
                  </button>
                )
              ) : (
                <button
                  type="button"
                  className={styles.ctrlBtn}
                  disabled={ocupado}
                  onClick={() => onAcaoPartida({ acao: "RETOMAR_DO_INTERVALO" })}
                >
                  ▶ Retomar Jogo
                </button>
              )}

              <button
                type="button"
                className={`${styles.ctrlBtn} ${styles.ctrlBtnEnd}`}
                disabled={ocupado}
                onClick={() => onAcaoPartida({ acao: "ENCERRAR_PARTIDA" })}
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
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="3" fill="currentColor" />
                </svg>
                Encerrar Partida
              </button>
            </div>
          )}
        </div>
      )}

      {/* Histórico de Partidas encerradas neste racha */}
      {partidas.length > 0 && (
        <div className={styles.historyCard} id="historico-partidas-racha">
          <h3 className={styles.historyTitle}>Placar das Partidas</h3>
          <div className={styles.historyList}>
            {partidas.map((pt, idx) => (
              <div key={pt.id} className={styles.historyItem}>
                <span className={styles.historyMatchNum}>Jogo #{idx + 1}</span>
                <span className={styles.historyScore}>
                  {pt.timeANome}{" "}
                  <span className={styles.historyScoreHighlight}>
                    {pt.placarTimeA} × {pt.placarTimeB}
                  </span>{" "}
                  {pt.timeBNome}
                  {pt.detalhePlacar && (
                    <span className={styles.historyUnitTag}>
                      ({pt.detalhePlacar})
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
