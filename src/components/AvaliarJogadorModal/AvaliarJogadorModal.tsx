"use client";

import { useState, useMemo, FormEvent } from "react";
import PositionBadge from "../PositionBadge/PositionBadge";
import StarRatingInput from "../StarRatingInput/StarRatingInput";
import {
  ehPosicaoValidaParaEsporte,
  type EsporteChave,
} from "../../constants/posicoes";
import {
  ATRIBUTOS_POR_ESPORTE,
  calcularOvrPonderado,
  ehAtributoOpcional,
} from "../../constants/atributosEsporte";
import type { PayloadAvaliacao, TipoAvaliacao } from "../../services/rachaService";
import styles from "./AvaliarJogadorModal.module.css";

export interface JogadorParaAvaliar {
  id: string;
  nome: string;
  posicao: string;
  notaAtual: number;
  minhaNota?: number;
  meuTipoAvaliacao?: TipoAvaliacao;
  meusAtributos?: Record<string, number>;
  mediaAtributos?: Record<string, number>;
  totalAvaliacoes?: number;
}

export interface AvaliarJogadorModalProps {
  aberto: boolean;
  esporte: EsporteChave;
  jogador: JogadorParaAvaliar | null;
  salvando?: boolean;
  erro?: string;
  somenteLeitura?: boolean;
  onClose: () => void;
  onConfirmar: (payload: PayloadAvaliacao) => void | Promise<void>;
}

function arredondarMeioPonto(valor: number): number {
  const clamped = Math.min(5, Math.max(0.5, valor));
  return Math.round(clamped * 2) / 2;
}

function construirMapaInicialAtributos(
  esporte: EsporteChave,
  posicao: string,
  meusAtributos?: Record<string, number>
): Record<string, number | null> {
  const mapa: Record<string, number | null> = {};
  for (const attr of ATRIBUTOS_POR_ESPORTE[esporte]) {
    const salvo = meusAtributos?.[attr.codigo];
    if (typeof salvo === "number" && salvo >= 0.5 && salvo <= 5) {
      mapa[attr.codigo] = arredondarMeioPonto(salvo);
    } else if (ehAtributoOpcional(posicao, attr.codigo)) {
      mapa[attr.codigo] = null;
    } else {
      mapa[attr.codigo] = 3.0;
    }
  }
  return mapa;
}

export default function AvaliarJogadorModal(props: AvaliarJogadorModalProps) {
  if (!props.aberto || !props.jogador) return null;
  const { jogador, somenteLeitura = false, esporte } = props;
  const modalKey = `${jogador.id}-${esporte}-${somenteLeitura ? "view" : "edit"}-${jogador.meuTipoAvaliacao ?? ""}-${jogador.minhaNota ?? ""}`;

  return <AvaliarJogadorModalConteudo key={modalKey} {...props} jogador={jogador} />;
}

function AvaliarJogadorModalConteudo({
  esporte,
  jogador,
  salvando = false,
  erro = "",
  somenteLeitura = false,
  onClose,
  onConfirmar,
}: Omit<AvaliarJogadorModalProps, "jogador" | "aberto"> & {
  jogador: JogadorParaAvaliar;
}) {
  const [abaAtiva, setAbaAtiva] = useState<TipoAvaliacao>(() =>
    jogador.meuTipoAvaliacao === "AVANCADA" ? "AVANCADA" : "GERAL"
  );
  const [notaGeral, setNotaGeral] = useState<number>(() => {
    const notaBase =
      jogador.minhaNota !== undefined
        ? jogador.minhaNota
        : jogador.notaAtual > 0
          ? jogador.notaAtual
          : 3.0;
    return arredondarMeioPonto(notaBase);
  });
  const [atributos, setAtributos] = useState<Record<string, number | null>>(() =>
    construirMapaInicialAtributos(esporte, jogador.posicao, jogador.meusAtributos)
  );
  const [infoHover, setInfoHover] = useState<string | null>(null);
  const [infoFixa, setInfoFixa] = useState<string | null>(null);
  const [mostrarMedias, setMostrarMedias] = useState<boolean>(somenteLeitura);

  const listaAtributos = ATRIBUTOS_POR_ESPORTE[esporte];

  const atributosNumericos = useMemo(() => {
    const limpos: Record<string, number> = {};
    for (const [chave, valor] of Object.entries(atributos)) {
      if (typeof valor === "number") {
        limpos[chave] = valor;
      }
    }
    return limpos;
  }, [atributos]);

  const previaOvrPonderado = useMemo(() => {
    return calcularOvrPonderado(jogador.posicao, atributosNumericos);
  }, [jogador.posicao, atributosNumericos]);

  const temPosicaoValida = ehPosicaoValidaParaEsporte(jogador.posicao, esporte);
  const totalAvaliacoes = jogador.totalAvaliacoes ?? 0;

  const mediasLista = listaAtributos.filter(
    (attr) =>
      jogador.mediaAtributos &&
      typeof jogador.mediaAtributos[attr.codigo] === "number"
  );

  const podeEnviar =
    abaAtiva === "GERAL" || (temPosicaoValida && previaOvrPonderado !== null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (salvando || somenteLeitura || !podeEnviar) return;

    if (abaAtiva === "GERAL") {
      onConfirmar({ tipo: "GERAL", nota: notaGeral });
      return;
    }

    onConfirmar({
      tipo: "AVANCADA",
      atributos: atributosNumericos,
    });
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
          <h3 id="avaliar-modal-title" className={styles.title}>
            {somenteLeitura ? "📊 Atributos do Jogador" : "★ Avaliar Jogador"}
          </h3>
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
          <div className={styles.avatar}>
            {jogador.nome.charAt(0).toUpperCase()}
          </div>
          <div className={styles.playerMeta}>
            <span className={styles.playerName}>{jogador.nome}</span>
            <PositionBadge posicao={jogador.posicao} />
          </div>
          <div className={styles.ovrBlock}>
            <span className={styles.currentOvr}>
              OVR: {jogador.notaAtual.toFixed(1)}★
            </span>
            <span className={styles.totalAvaliacoes}>
              ({totalAvaliacoes}{" "}
              {totalAvaliacoes === 1 ? "avaliação" : "avaliações"})
            </span>
          </div>
        </div>

        {/* Visualização das médias de atributos recebidos */}
        {mediasLista.length > 0 && (
          <div className={styles.mediaAtributosBox}>
            <button
              type="button"
              className={styles.mediaToggleBtn}
              onClick={() => setMostrarMedias((prev) => !prev)}
              aria-expanded={mostrarMedias}
              id="btn-toggle-media-atributos"
            >
              <span>Atributos atuais (média recebida)</span>
              <span className={styles.mediaToggleChevron}>
                {mostrarMedias ? "▲ Ocultar" : "▼ Ver"}
              </span>
            </button>

            {mostrarMedias && (
              <div className={styles.mediaAtributosGrid}>
                {mediasLista.map((attr) => {
                  const media = jogador.mediaAtributos?.[attr.codigo] ?? 0;
                  const pct = Math.min(100, Math.max(0, (media / 5) * 100));
                  return (
                    <div key={attr.codigo} className={styles.mediaAttrItem}>
                      <div className={styles.mediaAttrTop}>
                        <span className={styles.mediaAttrLabel}>
                          {attr.label}
                        </span>
                        <span className={styles.mediaAttrValue}>
                          {media.toFixed(1)}★
                        </span>
                      </div>
                      <div className={styles.mediaBarTrack}>
                        <div
                          className={styles.mediaBarFill}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {somenteLeitura ? (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={onClose}
            >
              Fechar
            </button>
          </div>
        ) : (
          <>
            <div
              className={styles.tabsBar}
              role="tablist"
              aria-label="Modo de avaliação"
            >
              <button
                type="button"
                role="tab"
                aria-selected={abaAtiva === "GERAL"}
                className={`${styles.tabBtn} ${
                  abaAtiva === "GERAL" ? styles.tabBtnActive : ""
                }`}
                onClick={() => setAbaAtiva("GERAL")}
                disabled={salvando}
                id="tab-avaliacao-geral"
              >
                Avaliação Geral
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={abaAtiva === "AVANCADA"}
                className={`${styles.tabBtn} ${
                  abaAtiva === "AVANCADA" ? styles.tabBtnActive : ""
                }`}
                onClick={() => setAbaAtiva("AVANCADA")}
                disabled={salvando}
                id="tab-avaliacao-avancada"
              >
                Avaliação Avançada
              </button>
            </div>

            <form onSubmit={handleSubmit} className={styles.form}>
              {abaAtiva === "GERAL" ? (
                <div className={styles.ratingBox}>
                  <span className={styles.ratingValueDisplay}>
                    {notaGeral.toFixed(1)} ★
                  </span>
                  <StarRatingInput
                    id="avaliar-nota-estrelas"
                    size="lg"
                    value={notaGeral}
                    disabled={salvando}
                    onChange={setNotaGeral}
                    ariaLabel="Nota geral de 0.5 a 5.0 estrelas"
                  />
                  <span className={styles.ratingHint}>
                    Toque ou arraste sobre as estrelas · meia estrela = 0.5
                  </span>
                </div>
              ) : !temPosicaoValida ? (
                <div className={styles.warningBanner} role="alert">
                  Defina a posição do jogador antes de fazer uma avaliação
                  avançada.
                </div>
              ) : (
                <>
                  <div className={styles.advancedList}>
                    {listaAtributos.map((attr) => {
                      const opcional = ehAtributoOpcional(
                        jogador.posicao,
                        attr.codigo
                      );
                      const valorAtual = atributos[attr.codigo];
                      const tooltipVisivel =
                        infoHover === attr.codigo || infoFixa === attr.codigo;

                      return (
                        <div key={attr.codigo} className={styles.attrRow}>
                          <div className={styles.attrTopRow}>
                            <div className={styles.attrLabelGroup}>
                              <span
                                id={`attr-label-${attr.codigo}`}
                                className={styles.attrLabel}
                              >
                                {attr.label}
                              </span>
                              <button
                                type="button"
                                className={`${styles.infoBtn} ${
                                  tooltipVisivel ? styles.infoBtnActive : ""
                                }`}
                                onMouseEnter={() => setInfoHover(attr.codigo)}
                                onMouseLeave={() =>
                                  setInfoHover((prev) =>
                                    prev === attr.codigo ? null : prev
                                  )
                                }
                                onClick={() => {
                                  const fechando = infoFixa === attr.codigo;
                                  setInfoFixa(fechando ? null : attr.codigo);
                                  if (fechando) setInfoHover(null);
                                }}
                                aria-label={`Explicação de ${attr.label}`}
                                aria-expanded={tooltipVisivel}
                                id={`info-attr-${attr.codigo}`}
                              >
                                ⓘ
                              </button>
                              {opcional && (
                                <span className={styles.optionalBadge}>
                                  Opcional · peso 0%
                                </span>
                              )}
                            </div>

                            <div className={styles.attrRightGroup}>
                              {opcional && (
                                <button
                                  type="button"
                                  className={styles.optionalToggleBtn}
                                  disabled={salvando}
                                  onClick={() =>
                                    setAtributos((prev) => ({
                                      ...prev,
                                      [attr.codigo]:
                                        prev[attr.codigo] === null ? 3.0 : null,
                                    }))
                                  }
                                >
                                  {valorAtual === null ? "Avaliar" : "Omitir"}
                                </button>
                              )}

                              {valorAtual === null ? (
                                <span className={styles.attrValueMuted}>
                                  Omitido
                                </span>
                              ) : (
                                <span className={styles.attrValue}>
                                  {valorAtual.toFixed(1)}★
                                </span>
                              )}
                            </div>
                          </div>

                          {tooltipVisivel && (
                            <div className={styles.attrTooltipBox}>
                              {attr.descricao}
                            </div>
                          )}

                          {valorAtual !== null && (
                            <StarRatingInput
                              id={`attr-estrelas-${attr.codigo}`}
                              size="md"
                              value={valorAtual}
                              disabled={salvando}
                              onChange={(nota) =>
                                setAtributos((prev) => ({
                                  ...prev,
                                  [attr.codigo]: nota,
                                }))
                              }
                              ariaLabel={`${attr.label} de 0.5 a 5.0 estrelas`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {previaOvrPonderado !== null && (
                    <div className={styles.previewWeightedBox}>
                      <span>Nota ponderada pela posição:</span>
                      <strong className={styles.previewWeightedValue}>
                        {previaOvrPonderado.toFixed(1)}★
                      </strong>
                    </div>
                  )}
                </>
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
                  disabled={salvando || !podeEnviar}
                  id="btn-confirmar-avaliacao"
                >
                  {salvando ? "Salvando..." : "Salvar Avaliação"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
