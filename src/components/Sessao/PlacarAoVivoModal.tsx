"use client";

import { useState } from "react";
import type { EsporteChave } from "../../constants/posicoes";
import type {
  PartidaSessaoDTO,
  PlacarEmAndamento,
} from "../../services/sessaoService";
import type { TimeEquilibrado } from "../TimesPanel/TimesPanel";
import styles from "./Sessao.module.css";

export interface PlacarAoVivoModalProps {
  aberto: boolean;
  esporte: EsporteChave;
  times: TimeEquilibrado[];
  /** Placar em andamento salvo na sessão (null = ainda não iniciado). */
  placar: PlacarEmAndamento | null;
  partidasRegistradas: PartidaSessaoDTO[];
  onPlacarChange: (placar: PlacarEmAndamento) => void;
  onEncerrarPartida: (placar: PlacarEmAndamento) => void;
  onClose: () => void;
}

const INCREMENTOS_POR_ESPORTE: Record<EsporteChave, number[]> = {
  BASQUETE: [1, 2, 3],
  FUTEBOL: [1],
  VOLEI: [1],
};

export default function PlacarAoVivoModal(props: PlacarAoVivoModalProps) {
  if (!props.aberto) return null;
  return <PlacarAoVivoConteudo {...props} />;
}

/** Garante que o placar aponta para 2 times distintos que ainda existem. */
function resolverPlacar(
  placar: PlacarEmAndamento | null,
  times: TimeEquilibrado[]
): PlacarEmAndamento | null {
  if (times.length < 2) return null;
  const ids = new Set(times.map((t) => t.id));
  if (
    placar &&
    ids.has(placar.timeAId) &&
    ids.has(placar.timeBId) &&
    placar.timeAId !== placar.timeBId
  ) {
    return placar;
  }
  return { timeAId: times[0].id, timeBId: times[1].id, placarA: 0, placarB: 0 };
}

function PlacarAoVivoConteudo({
  esporte,
  times,
  placar,
  partidasRegistradas,
  onPlacarChange,
  onEncerrarPartida,
  onClose,
}: PlacarAoVivoModalProps) {
  const [confirmando, setConfirmando] = useState(false);

  const atual = resolverPlacar(placar, times);
  const incrementos = INCREMENTOS_POR_ESPORTE[esporte];
  const proximaOrdem = partidasRegistradas.length + 1;

  const timeA = atual ? times.find((t) => t.id === atual.timeAId) : undefined;
  const timeB = atual ? times.find((t) => t.id === atual.timeBId) : undefined;
  const placarIniciado = Boolean(atual && (atual.placarA > 0 || atual.placarB > 0));

  const alterarPontos = (lado: "A" | "B", delta: number) => {
    if (!atual) return;
    setConfirmando(false);
    const chave = lado === "A" ? "placarA" : "placarB";
    onPlacarChange({ ...atual, [chave]: Math.max(0, atual[chave] + delta) });
  };

  const trocarTime = (lado: "A" | "B", id: number) => {
    if (!atual) return;
    setConfirmando(false);
    const outro = lado === "A" ? atual.timeBId : atual.timeAId;
    // Escolher o time do outro lado inverte o confronto
    const novo =
      id === outro
        ? { timeAId: atual.timeBId, timeBId: atual.timeAId }
        : lado === "A"
          ? { timeAId: id, timeBId: atual.timeBId }
          : { timeAId: atual.timeAId, timeBId: id };
    onPlacarChange({ ...novo, placarA: 0, placarB: 0 });
  };

  const zerarPlacar = () => {
    if (!atual) return;
    setConfirmando(false);
    onPlacarChange({ ...atual, placarA: 0, placarB: 0 });
  };

  const resumoResultado = () => {
    if (!atual || !timeA || !timeB) return "";
    if (atual.placarA === atual.placarB) {
      return "Empate: nenhum time será travado automaticamente.";
    }
    const vencedor = atual.placarA > atual.placarB ? timeA : timeB;
    return `${vencedor.nome} vence e fica travado para o próximo sorteio.`;
  };

  const renderPlacar = (lado: "A" | "B") => {
    if (!atual) return null;
    const time = lado === "A" ? timeA : timeB;
    const pontos = lado === "A" ? atual.placarA : atual.placarB;
    const adversario = lado === "A" ? atual.placarB : atual.placarA;
    const liderando = pontos > adversario;

    return (
      <div
        className={`${styles.scoreCard} ${liderando ? styles.scoreCardLeading : ""}`}
        id={`placar-card-${lado.toLowerCase()}`}
      >
        <span className={styles.scoreTeamName} title={time?.nome}>
          {time?.nome ?? "—"}
        </span>
        <span className={styles.scoreTeamMeta}>
          {time ? `${time.jogadores.length} jogadores` : ""}
        </span>
        <span
          className={styles.scoreValue}
          aria-live="polite"
          id={`placar-valor-${lado.toLowerCase()}`}
        >
          {pontos}
        </span>
        <div className={styles.scoreButtons}>
          {incrementos.map((inc) => (
            <button
              key={inc}
              type="button"
              className={styles.scoreBtn}
              onClick={() => alterarPontos(lado, inc)}
              aria-label={`Somar ${inc} ponto${inc > 1 ? "s" : ""} para ${time?.nome ?? "o time"}`}
              id={`placar-${lado.toLowerCase()}-mais-${inc}`}
            >
              +{inc}
            </button>
          ))}
          <button
            type="button"
            className={styles.scoreBtnMinus}
            onClick={() => alterarPontos(lado, -1)}
            disabled={pontos === 0}
            aria-label={`Remover 1 ponto de ${time?.nome ?? "o time"}`}
            id={`placar-${lado.toLowerCase()}-menos-1`}
          >
            −1
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="placar-ao-vivo-titulo"
      >
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <h2 className={styles.title} id="placar-ao-vivo-titulo">
              Placar ao Vivo
            </h2>
            <p className={styles.subtitle}>Partida {proximaOrdem}</p>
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

        {!atual ? (
          <p className={styles.infoBox}>
            Forme pelo menos 2 times em <strong>Formar Times</strong> para
            começar a marcar o placar.
          </p>
        ) : (
          <>
            <div className={styles.matchupRow}>
              <div className={styles.teamSelect}>
                <label htmlFor="placar-time-a">Time A</label>
                <select
                  id="placar-time-a"
                  value={atual.timeAId}
                  disabled={placarIniciado}
                  onChange={(e) => trocarTime("A", Number(e.target.value))}
                >
                  {times.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome}
                    </option>
                  ))}
                </select>
              </div>
              <span className={styles.vsLabel}>vs</span>
              <div className={styles.teamSelect}>
                <label htmlFor="placar-time-b">Time B</label>
                <select
                  id="placar-time-b"
                  value={atual.timeBId}
                  disabled={placarIniciado}
                  onChange={(e) => trocarTime("B", Number(e.target.value))}
                >
                  {times.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.scoreboard}>
              {renderPlacar("A")}
              {renderPlacar("B")}
            </div>

            {placarIniciado && (
              <p className={styles.hintText}>
                Para trocar os times da partida, zere o placar primeiro.
              </p>
            )}

            {confirmando ? (
              <div className={styles.confirmBox} role="alert">
                <p>
                  Encerrar a partida {proximaOrdem}:{" "}
                  <strong>
                    {timeA?.nome} {atual.placarA} x {atual.placarB} {timeB?.nome}
                  </strong>
                  ? {resumoResultado()} Todos os jogadores dos dois times
                  ganham +1 partida jogada.
                </p>
                <div className={styles.actionsRow}>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={() => setConfirmando(false)}
                  >
                    Continuar jogando
                  </button>
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    onClick={() => {
                      setConfirmando(false);
                      onEncerrarPartida(atual);
                    }}
                    id="btn-confirmar-encerrar-partida"
                  >
                    Confirmar resultado
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.actionsRow}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={zerarPlacar}
                  disabled={!placarIniciado}
                  id="btn-zerar-placar"
                >
                  Zerar placar
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => setConfirmando(true)}
                  id="btn-encerrar-partida"
                >
                  Encerrar Partida
                </button>
              </div>
            )}
          </>
        )}

        {partidasRegistradas.length > 0 && (
          <>
            <p className={styles.sectionLabel}>Partidas desta sessão</p>
            <ol className={styles.partidasList} id="placar-partidas-registradas">
              {[...partidasRegistradas].reverse().map((p) => (
                <li key={p.ordem} className={styles.partidaLinha}>
                  <span className={styles.partidaOrdem}>#{p.ordem}</span>
                  <span
                    className={`${styles.partidaTime} ${
                      p.placarA > p.placarB ? styles.partidaTimeVencedor : ""
                    }`}
                    title={p.nomeTimeA}
                  >
                    {p.nomeTimeA}
                  </span>
                  <span className={styles.partidaPlacar}>
                    {p.placarA} x {p.placarB}
                  </span>
                  <span
                    className={`${styles.partidaTime} ${
                      p.placarB > p.placarA ? styles.partidaTimeVencedor : ""
                    }`}
                    title={p.nomeTimeB}
                  >
                    {p.nomeTimeB}
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
