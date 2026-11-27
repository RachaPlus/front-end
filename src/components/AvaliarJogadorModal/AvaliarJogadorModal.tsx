"use client";

import { useState, useMemo, FormEvent } from "react";
import AvatarSvg from "../AvatarSvg/AvatarSvg";
import PositionBadge from "../PositionBadge/PositionBadge";
import { gerarAvatarDeterministico, type AvatarConfig } from "../../utils/avatar";
import { ATRIBUTOS_ESPORTE_INFO } from "../../constants/atributosEsporte";
import {
  calcularNotaPonderadaLocal,
  obterPesosPosicao,
  type AtributoEsporteChave,
  type AvaliarMembroPayload,
  type TipoAvaliacao,
} from "../../services/rachaService";
import styles from "./AvaliarJogadorModal.module.css";

export interface JogadorParaAvaliar {
  id: string;
  nome: string;
  posicao: string;
  notaAtual: number;
  minhaNota?: number | null;
  totalAvaliacoes?: number;
  meuTipoAvaliacao?: TipoAvaliacao | null;
  meusAtributos?: Partial<Record<AtributoEsporteChave, number>> | null;
  mediaAtributos?: Partial<Record<AtributoEsporteChave, number>>;
  avatar?: AvatarConfig | null;
}

export interface AvaliarJogadorModalProps {
  aberto: boolean;
  esporte?: "FUTEBOL" | "BASQUETE" | "VOLEI";
  jogador: JogadorParaAvaliar | null;
  salvando?: boolean;
  erro?: string;
  onClose: () => void;
  onConfirmar: (dados: AvaliarMembroPayload) => void | Promise<void>;
}

function arredondarMeioPonto(valor: number): number {
  return Math.min(5, Math.max(0.5, Math.round(valor * 2) / 2));
}

export default function AvaliarJogadorModal(props: AvaliarJogadorModalProps) {
  if (!props.aberto || !props.jogador) return null;
  return (
    <AvaliarJogadorModalInner
      key={`${props.jogador.id}-${props.esporte ?? "FUTEBOL"}`}
      esporte={props.esporte ?? "FUTEBOL"}
      jogador={props.jogador}
      salvando={props.salvando ?? false}
      erro={props.erro ?? ""}
      onClose={props.onClose}
      onConfirmar={props.onConfirmar}
    />
  );
}

interface InnerProps {
  esporte: "FUTEBOL" | "BASQUETE" | "VOLEI";
  jogador: JogadorParaAvaliar;
  salvando: boolean;
  erro: string;
  onClose: () => void;
  onConfirmar: (dados: AvaliarMembroPayload) => void | Promise<void>;
}

function AvaliarJogadorModalInner({
  esporte,
  jogador,
  salvando,
  erro,
  onClose,
  onConfirmar,
}: InnerProps) {
  const baseNotaInicial = arredondarMeioPonto(
    jogador.minhaNota != null
      ? jogador.minhaNota
      : jogador.notaAtual > 0
        ? jogador.notaAtual
        : 3.0
  );

  const [modo, setModo] = useState<TipoAvaliacao>(() =>
    jogador.meuTipoAvaliacao === "AVANCADA" ? "AVANCADA" : "GERAL"
  );
  const [notaGeral, setNotaGeral] = useState<number>(baseNotaInicial);
  const [atributos, setAtributos] = useState<
    Partial<Record<AtributoEsporteChave, number>>
  >(() => {
    const iniciais: Partial<Record<AtributoEsporteChave, number>> = {};
    const valorPadrao = jogador.meuTipoAvaliacao === "AVANCADA" ? baseNotaInicial : 3.0;
    for (const meta of ATRIBUTOS_ESPORTE_INFO[esporte]) {
      const salvo = jogador.meusAtributos?.[meta.codigo] ?? valorPadrao;
      iniciais[meta.codigo] = arredondarMeioPonto(salvo);
    }
    return iniciais;
  });

  const [tooltipAberto, setTooltipAberto] = useState<AtributoEsporteChave | null>(
    null
  );
  const [mostrarMedias, setMostrarMedias] = useState<boolean>(true);

  const listaAtributos = ATRIBUTOS_ESPORTE_INFO[esporte];
  const temPosicaoDefinida = Boolean(jogador.posicao && jogador.posicao.trim());

  const pesosPosicao = useMemo(
    () => (temPosicaoDefinida ? obterPesosPosicao(jogador.posicao) : {}),
    [jogador.posicao, temPosicaoDefinida]
  );

  const ovrAvancadoPreview = useMemo(() => {
    if (!temPosicaoDefinida) return 3.0;
    return calcularNotaPonderadaLocal(jogador.posicao, atributos);
  }, [jogador.posicao, temPosicaoDefinida, atributos]);

  const temMediaAtributos = useMemo(() => {
    if (!jogador.mediaAtributos) return false;
    return Object.values(jogador.mediaAtributos).some(
      (v) => typeof v === "number" && v > 0
    );
  }, [jogador.mediaAtributos]);

  const avatarCfg =
    jogador.avatar ?? gerarAvatarDeterministico(jogador.id, jogador.nome);

  const qtdAvaliacoes = jogador.totalAvaliacoes ?? 0;
  const textoAvaliacoes =
    qtdAvaliacoes === 1 ? "1 avaliação" : `${qtdAvaliacoes} avaliações`;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (salvando) return;

    if (modo === "AVANCADA") {
      if (!temPosicaoDefinida) return;
      const enviados: Partial<Record<AtributoEsporteChave, number>> = {};
      for (const meta of listaAtributos) {
        const peso = pesosPosicao[meta.codigo] ?? 0;
        const val = atributos[meta.codigo];
        if (typeof val === "number" && (peso > 0 || val > 0)) {
          enviados[meta.codigo] = val;
        }
      }
      onConfirmar({ tipo: "AVANCADA", atributos: enviados });
      return;
    }

    onConfirmar({ tipo: "GERAL", nota: notaGeral });
  };

  const renderPreviewStars = (valor: number) => {
    const items = [];
    for (let i = 1; i <= 5; i++) {
      if (valor >= i) {
        items.push(
          <svg
            key={i}
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="#facc15"
            stroke="none"
          >
            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
          </svg>
        );
      } else if (valor >= i - 0.5) {
        items.push(
          <svg key={i} width="22" height="22" viewBox="0 0 24 24" fill="none">
            <defs>
              <linearGradient id={`modal-half-star-${i}`}>
                <stop offset="50%" stopColor="#facc15" />
                <stop offset="50%" stopColor="#374151" />
              </linearGradient>
            </defs>
            <path
              fill={`url(#modal-half-star-${i})`}
              d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"
            />
          </svg>
        );
      } else {
        items.push(
          <svg
            key={i}
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="#374151"
            stroke="none"
          >
            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
          </svg>
        );
      }
    }
    return <div className={styles.starsPreview}>{items}</div>;
  };

  return (
    <div
      className={styles.modalOverlay}
      onClick={() => !salvando && onClose()}
    >
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="avaliar-modal-title"
      >
        <div className={styles.header}>
          <div>
            <h3 id="avaliar-modal-title" className={styles.title}>
              ★ Avaliar Jogador
            </h3>
            <span className={styles.subtitle}>
              {jogador.minhaNota != null
                ? `Sua nota atual: ${jogador.minhaNota.toFixed(1)}★`
                : "Primeira avaliação para este jogador"}
            </span>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={salvando}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <div className={styles.playerCard}>
          <AvatarSvg config={avatarCfg} size={46} showNumber={false} />
          <div className={styles.playerMeta}>
            <span className={styles.playerName}>{jogador.nome}</span>
            {temPosicaoDefinida ? (
              <PositionBadge posicao={jogador.posicao} />
            ) : (
              <span className={styles.noPositionTag}>Sem posição definida</span>
            )}
          </div>
          <div className={styles.ovrBadgeGroup}>
            <span className={styles.currentOvr}>
              OVR: {jogador.notaAtual.toFixed(1)}★
            </span>
            <span className={styles.evalCountText}>({textoAvaliacoes})</span>
          </div>
        </div>

        {/* Seletor de Abas: Avaliação Geral | Avaliação Avançada */}
        <div className={styles.modeSwitch} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={modo === "GERAL"}
            className={`${styles.modeTab} ${
              modo === "GERAL" ? styles.modeTabActive : ""
            }`}
            onClick={() => setModo("GERAL")}
            disabled={salvando}
            id="tab-avaliacao-geral"
          >
            Avaliação Geral
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modo === "AVANCADA"}
            className={`${styles.modeTab} ${
              modo === "AVANCADA" ? styles.modeTabActive : ""
            }`}
            onClick={() => setModo("AVANCADA")}
            disabled={salvando}
            id="tab-avaliacao-avancada"
          >
            Avaliação Avançada
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {modo === "GERAL" ? (
            <div className={styles.ratingBox}>
              <span className={styles.ratingValueDisplay}>
                {notaGeral.toFixed(1)} ★
              </span>
              {renderPreviewStars(notaGeral)}
              <input
                id="avaliar-nota-range"
                type="range"
                min="0.5"
                max="5"
                step="0.5"
                value={notaGeral}
                disabled={salvando}
                onChange={(e) => setNotaGeral(parseFloat(e.target.value))}
                className={styles.rangeInput}
                aria-label="Nota geral de 0.5 a 5.0 estrelas"
              />
              <div className={styles.scaleHints}>
                <span>0.5★</span>
                <span>2.5★</span>
                <span>5.0★</span>
              </div>
              <p className={styles.modeCaption}>
                Define uma nota direta para o OVR sem alterar as médias de
                atributos específicos.
              </p>
            </div>
          ) : (
            <div className={styles.advancedWrapper}>
              {!temPosicaoDefinida ? (
                <div className={styles.warningBanner} role="alert">
                  Defina a posição do jogador antes de fazer uma avaliação
                  avançada.
                </div>
              ) : (
                <div className={styles.archetypePreviewBanner}>
                  <div className={styles.archetypePreviewLeft}>
                    <span className={styles.archetypeLabel}>
                      OVR PONDERADO ({jogador.posicao.toUpperCase()})
                    </span>
                    <span className={styles.archetypeSub}>
                      Pesos ajustados automaticamente à posição
                    </span>
                  </div>
                  <span className={styles.archetypeOvrValue}>
                    {ovrAvancadoPreview.toFixed(1)} ★
                  </span>
                </div>
              )}

              <div className={styles.attributesList}>
                {listaAtributos.map((attr) => {
                  const peso = pesosPosicao[attr.codigo] ?? 0;
                  const pct = Math.round(peso * 100);
                  const valorAtual = atributos[attr.codigo] ?? 3.0;
                  const pesoDestaque = pct >= 25;
                  const pesoZero = temPosicaoDefinida && pct === 0;
                  const infoAberta = tooltipAberto === attr.codigo;

                  return (
                    <div
                      key={attr.codigo}
                      className={`${styles.attrRow} ${
                        pesoZero ? styles.attrRowZero : ""
                      }`}
                    >
                      <div className={styles.attrHeader}>
                        <div className={styles.attrTitleGroup}>
                          <span className={styles.attrName}>{attr.rotulo}</span>
                          <button
                            type="button"
                            className={styles.infoIconBtn}
                            onClick={() =>
                              setTooltipAberto((prev) =>
                                prev === attr.codigo ? null : attr.codigo
                              )
                            }
                            onMouseEnter={() => setTooltipAberto(attr.codigo)}
                            onMouseLeave={() =>
                              setTooltipAberto((prev) =>
                                prev === attr.codigo ? null : prev
                              )
                            }
                            aria-label={`Informações sobre ${attr.rotulo}`}
                            title={attr.descricao}
                          >
                            ⓘ
                          </button>

                          {temPosicaoDefinida && (
                            <span
                              className={`${styles.weightPill} ${
                                pesoDestaque
                                  ? styles.weightPillHigh
                                  : pesoZero
                                    ? styles.weightPillZero
                                    : ""
                              }`}
                            >
                              {pesoZero ? "Peso 0% (opcional)" : `Peso ${pct}%`}
                            </span>
                          )}
                        </div>
                        <span className={styles.attrScoreValue}>
                          {valorAtual.toFixed(1)}★
                        </span>
                      </div>

                      {infoAberta && (
                        <div className={styles.infoPopover} role="note">
                          {attr.descricao}
                        </div>
                      )}

                      <input
                        type="range"
                        min="0.5"
                        max="5"
                        step="0.5"
                        value={valorAtual}
                        disabled={salvando || !temPosicaoDefinida}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          setAtributos((prev) => ({
                            ...prev,
                            [attr.codigo]: v,
                          }));
                        }}
                        className={styles.attrRange}
                        aria-label={`${attr.rotulo} de 0.5 a 5.0`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {erro && (
            <p className={styles.errorBox} role="alert">
              {erro}
            </p>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={onClose}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={salvando || (modo === "AVANCADA" && !temPosicaoDefinida)}
              id="btn-confirmar-avaliacao"
            >
              {salvando
                ? "Salvando..."
                : modo === "AVANCADA"
                  ? "Salvar Avaliação Avançada"
                  : "Salvar Avaliação"}
            </button>
          </div>
        </form>

        {/* Seção recolhível: Atributos Atuais (Média do Elenco) */}
        {temMediaAtributos && (
          <div className={styles.communityStatsSection}>
            <button
              type="button"
              className={styles.communityStatsToggle}
              onClick={() => setMostrarMedias((v) => !v)}
              aria-expanded={mostrarMedias}
            >
              <span>📊 Atributos Atuais (Média do Elenco)</span>
              <span>{mostrarMedias ? "▴" : "▾"}</span>
            </button>

            {mostrarMedias && (
              <div className={styles.communityStatsList}>
                {listaAtributos.map((attr) => {
                  const media = jogador.mediaAtributos?.[attr.codigo];
                  if (typeof media !== "number") return null;
                  const pctBar = Math.min(100, Math.max(0, (media / 5) * 100));
                  return (
                    <div key={attr.codigo} className={styles.statBarRow}>
                      <div className={styles.statBarHeader}>
                        <span className={styles.statBarLabel}>{attr.rotulo}</span>
                        <span className={styles.statBarValue}>
                          {media.toFixed(1)} ★
                        </span>
                      </div>
                      <div className={styles.statBarTrack}>
                        <div
                          className={styles.statBarFill}
                          style={{ width: `${pctBar}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
