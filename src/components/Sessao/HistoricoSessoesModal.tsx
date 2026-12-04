"use client";

import { useEffect, useState } from "react";
import PositionBadge from "../PositionBadge/PositionBadge";
import {
  excluirSessao,
  lerDataHoraLocal,
  listarSessoes,
  type JogadorSessao,
  type PartidaSessao,
  type SessaoRacha,
} from "../../services/sessaoService";
import styles from "./Sessao.module.css";

export interface HistoricoSessoesModalProps {
  aberto: boolean;
  token: string;
  rachaId: string;
  ehAdmin: boolean;
  usuarioLogadoId?: string;
  onClose: () => void;
  onAuthError?: (erro: unknown) => void;
}

export default function HistoricoSessoesModal(props: HistoricoSessoesModalProps) {
  if (!props.aberto) return null;
  return <HistoricoSessoesConteudo key={props.rachaId} {...props} />;
}

function mensagemErro(falha: unknown, padrao: string): string {
  return falha instanceof Error && falha.message ? falha.message : padrao;
}

const FORMATO_DATA = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const FORMATO_HORA = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});

function formatarPeriodo(sessao: SessaoRacha): string {
  const inicio = lerDataHoraLocal(sessao.iniciadoEm);
  if (!inicio) return "Data desconhecida";
  const fim = lerDataHoraLocal(sessao.finalizadoEm);
  const dataBruta = FORMATO_DATA.format(inicio).replace(/\.,?/, ",");
  const data = dataBruta.charAt(0).toUpperCase() + dataBruta.slice(1);
  const horaInicio = FORMATO_HORA.format(inicio);
  return fim
    ? `${data} · ${horaInicio} – ${FORMATO_HORA.format(fim)}`
    : `${data} · ${horaInicio}`;
}

function plural(qtd: number, singular: string, pluralTexto: string): string {
  return `${qtd} ${qtd === 1 ? singular : pluralTexto}`;
}

function textoVencedor(p: PartidaSessao): string {
  if (p.vencedor === "EMPATE") return "Empate";
  return `Vitória: ${p.vencedor === "TIME_A" ? p.nomeTimeA : p.nomeTimeB}`;
}

function Escalacao({ titulo, jogadores }: { titulo: string; jogadores: JogadorSessao[] }) {
  return (
    <div className={styles.escalacao}>
      <p className={styles.escalacaoTitulo} title={titulo}>
        {titulo}
      </p>
      {jogadores.length === 0 ? (
        <p className={styles.subtitle}>Sem escalação registrada.</p>
      ) : (
        <ul className={styles.escalacaoLista}>
          {jogadores.map((j) => (
            <li key={j.membroId || j.nome} className={styles.escalacaoItem}>
              <span className={styles.escalacaoNome} title={j.nome}>
                {j.nome}
              </span>
              <PositionBadge posicao={j.posicao} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HistoricoSessoesConteudo({
  token,
  rachaId,
  ehAdmin,
  usuarioLogadoId = "",
  onClose,
  onAuthError,
}: HistoricoSessoesModalProps) {
  const [sessoes, setSessoes] = useState<SessaoRacha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandidaId, setExpandidaId] = useState<string | null>(null);
  const [confirmandoExcluirId, setConfirmandoExcluirId] = useState<string | null>(null);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    listarSessoes(token, rachaId)
      .then((lista) => {
        if (cancelado) return;
        setSessoes(lista);
        setExpandidaId(lista[0]?.id ?? null);
      })
      .catch((falha) => {
        if (cancelado) return;
        onAuthError?.(falha);
        setErro(mensagemErro(falha, "Não foi possível carregar o histórico."));
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [token, rachaId, onAuthError]);

  const podeExcluir = (s: SessaoRacha) =>
    ehAdmin || (Boolean(usuarioLogadoId) && s.criadoPorId === usuarioLogadoId);

  const handleExcluir = async (sessao: SessaoRacha) => {
    if (excluindoId) return;
    setExcluindoId(sessao.id);
    setErro("");
    try {
      await excluirSessao(token, rachaId, sessao.id);
      setSessoes((prev) => prev.filter((s) => s.id !== sessao.id));
      setConfirmandoExcluirId(null);
    } catch (falha) {
      onAuthError?.(falha);
      setErro(mensagemErro(falha, "Não foi possível excluir a sessão."));
    } finally {
      setExcluindoId(null);
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={() => !excluindoId && onClose()}>
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="historico-sessoes-titulo"
      >
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <h2 className={styles.title} id="historico-sessoes-titulo">
              Histórico de Rachas
            </h2>
            {!carregando && (
              <p className={styles.subtitle}>
                {plural(sessoes.length, "racha registrado", "rachas registrados")}
              </p>
            )}
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={Boolean(excluindoId)}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        {erro && (
          <p className={styles.errorBox} role="alert">
            {erro}
          </p>
        )}

        {carregando ? (
          <p className={styles.loadingText}>Carregando histórico...</p>
        ) : sessoes.length === 0 ? (
          !erro && (
            <p className={styles.infoBox}>
              Nenhum racha finalizado ainda. Use <strong>Iniciar Racha</strong>{" "}
              e, ao terminar, <strong>Finalizar Racha</strong> para salvar a
              sessão aqui.
            </p>
          )
        ) : (
          <ul className={styles.sessaoList}>
            {sessoes.map((s) => {
              const aberta = expandidaId === s.id;
              return (
                <li key={s.id} className={styles.sessaoCard} id={`sessao-${s.id}`}>
                  <button
                    type="button"
                    className={styles.sessaoResumo}
                    onClick={() => setExpandidaId(aberta ? null : s.id)}
                    aria-expanded={aberta}
                  >
                    <span className={styles.sessaoResumoInfo}>
                      <span className={styles.sessaoData}>{formatarPeriodo(s)}</span>
                      <span className={styles.sessaoMeta}>
                        {s.formato && <span className={styles.formatoPill}>{s.formato}</span>}
                        <span>{plural(s.totalJogadores, "jogador", "jogadores")}</span>
                        <span>·</span>
                        <span>{plural(s.totalPartidas, "partida", "partidas")}</span>
                        <span>·</span>
                        <span>por {s.criadoPorNome}</span>
                      </span>
                    </span>
                    <span
                      className={`${styles.chevron} ${aberta ? styles.chevronAberto : ""}`}
                      aria-hidden="true"
                    >
                      ▼
                    </span>
                  </button>

                  {aberta && (
                    <div className={styles.sessaoDetalhe}>
                      <p className={styles.sectionLabel}>Jogadores presentes</p>
                      {s.jogadoresPresentes.length === 0 ? (
                        <p className={styles.subtitle}>Nenhum jogador registrado.</p>
                      ) : (
                        <div className={styles.chipsJogadores}>
                          {s.jogadoresPresentes.map((j) => (
                            <span
                              key={j.membroId || j.nome}
                              className={styles.chipJogador}
                              title={j.nome}
                            >
                              <span className={styles.chipNome}>{j.nome}</span>
                              <span className={styles.chipNota}>
                                {j.nota.toFixed(1)}★
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      <p className={styles.sectionLabel}>Partidas</p>
                      {s.partidas.length === 0 ? (
                        <p className={styles.subtitle}>
                          Nenhuma partida registrada no placar.
                        </p>
                      ) : (
                        s.partidas.map((p) => (
                          <div key={p.id} className={styles.partidaDetalhe}>
                            <div className={styles.partidaLinha}>
                              <span className={styles.partidaOrdem}>#{p.ordem}</span>
                              <span
                                className={`${styles.partidaTime} ${
                                  p.vencedor === "TIME_A" ? styles.partidaTimeVencedor : ""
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
                                  p.vencedor === "TIME_B" ? styles.partidaTimeVencedor : ""
                                }`}
                                title={p.nomeTimeB}
                              >
                                {p.nomeTimeB}
                              </span>
                            </div>
                            <span className={styles.vencedorTag}>{textoVencedor(p)}</span>
                            <div className={styles.escalacoes}>
                              <Escalacao titulo={p.nomeTimeA} jogadores={p.jogadoresTimeA} />
                              <Escalacao titulo={p.nomeTimeB} jogadores={p.jogadoresTimeB} />
                            </div>
                          </div>
                        ))
                      )}

                      {podeExcluir(s) &&
                        (confirmandoExcluirId === s.id ? (
                          <div className={styles.confirmBox} role="alert">
                            <p>
                              Excluir este racha do histórico? As partidas e
                              presenças registradas serão apagadas para todos os
                              membros.
                            </p>
                            <div className={styles.actionsRow}>
                              <button
                                type="button"
                                className={styles.btnSecondary}
                                onClick={() => setConfirmandoExcluirId(null)}
                                disabled={excluindoId === s.id}
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                className={styles.btnDanger}
                                onClick={() => handleExcluir(s)}
                                disabled={excluindoId === s.id}
                                id={`btn-confirmar-excluir-sessao-${s.id}`}
                              >
                                {excluindoId === s.id ? "Excluindo..." : "Excluir sessão"}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className={styles.sessaoRodape}>
                            <button
                              type="button"
                              className={styles.btnDangerOutline}
                              onClick={() => setConfirmandoExcluirId(s.id)}
                              id={`btn-excluir-sessao-${s.id}`}
                            >
                              Excluir
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
