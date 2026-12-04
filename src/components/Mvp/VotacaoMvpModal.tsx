"use client";

import { useState, useEffect, type FormEvent } from "react";
import PositionBadge from "../PositionBadge/PositionBadge";
import {
  obterEstadoVotacaoMvp,
  abrirVotacaoMvp,
  votarMvp,
  encerrarVotacaoMvp,
  type EstadoVotacaoMvp,
  type VotacaoMvp,
} from "../../services/mvpService";
import { formatarDataHoraMvp, pluralVotos } from "./mvpFormat";
import styles from "./VotacaoMvpModal.module.css";

export interface CandidatoMvp {
  id: string;
  nome: string;
  posicao: string;
  nota: number;
}

export interface VotacaoMvpModalProps {
  aberto: boolean;
  token: string;
  rachaId: string;
  ehAdmin: boolean;
  candidatos: CandidatoMvp[];
  meuMemberId?: string | null;
  estadoInicial?: EstadoVotacaoMvp | null;
  /** Deve ser estável (ex.: setter de useState) — é dependência do carregamento. */
  onEstadoAtualizado?: (estado: EstadoVotacaoMvp) => void;
  onClose: () => void;
  onAuthError?: (erro: unknown) => void;
}

type AcaoEmAndamento = "ABRIR" | "VOTAR" | "ENCERRAR" | null;

const TITULO_MAX = 60;

export default function VotacaoMvpModal(props: VotacaoMvpModalProps) {
  if (!props.aberto) return null;
  return <VotacaoMvpConteudo key={props.rachaId} {...props} />;
}

function mensagemErro(falha: unknown, padrao: string): string {
  return falha instanceof Error && falha.message ? falha.message : padrao;
}

function VotacaoMvpConteudo({
  token,
  rachaId,
  ehAdmin,
  candidatos,
  meuMemberId = null,
  estadoInicial = null,
  onEstadoAtualizado,
  onClose,
  onAuthError,
}: VotacaoMvpModalProps) {
  const [estado, setEstado] = useState<EstadoVotacaoMvp | null>(estadoInicial);
  const [carregando, setCarregando] = useState(estadoInicial === null);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [titulo, setTitulo] = useState("");
  const [selecionado, setSelecionado] = useState<string | null>(
    estadoInicial?.votacaoAberta?.meuVotoMemberId ?? null
  );
  const [acao, setAcao] = useState<AcaoEmAndamento>(null);
  const [confirmandoEncerrar, setConfirmandoEncerrar] = useState(false);
  const [acabouDeEncerrar, setAcabouDeEncerrar] = useState(false);

  useEffect(() => {
    let cancelado = false;

    obterEstadoVotacaoMvp(token, rachaId)
      .then((res) => {
        if (cancelado) return;
        setEstado(res);
        setSelecionado(
          (atual) => atual ?? res.votacaoAberta?.meuVotoMemberId ?? null
        );
        onEstadoAtualizado?.(res);
      })
      .catch((falha) => {
        if (cancelado) return;
        onAuthError?.(falha);
        setErro(
          mensagemErro(falha, "Não foi possível carregar a votação de MVP.")
        );
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [token, rachaId, onEstadoAtualizado, onAuthError]);

  const ocupado = acao !== null;
  const votacaoAberta = estado?.votacaoAberta ?? null;
  const ultimaEncerrada = estado?.ultimaVotacaoEncerrada ?? null;

  const aplicarEstado = (novo: EstadoVotacaoMvp) => {
    setEstado(novo);
    onEstadoAtualizado?.(novo);
  };

  const handleAbrir = async (e: FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    setAcao("ABRIR");
    setErro("");
    setSucesso("");
    try {
      const nova = await abrirVotacaoMvp(token, rachaId, titulo);
      aplicarEstado({
        votacaoAberta: nova,
        ultimaVotacaoEncerrada: ultimaEncerrada,
      });
      setTitulo("");
      setSelecionado(nova.meuVotoMemberId);
      setAcabouDeEncerrar(false);
      setSucesso("Votação de MVP aberta! Os membros já podem votar.");
    } catch (falha) {
      onAuthError?.(falha);
      setErro(mensagemErro(falha, "Não foi possível abrir a votação."));
    } finally {
      setAcao(null);
    }
  };

  const handleVotar = async () => {
    if (ocupado || !votacaoAberta || !selecionado) return;
    const alterando = votacaoAberta.jaVotei;
    setAcao("VOTAR");
    setErro("");
    setSucesso("");
    try {
      const atualizada = await votarMvp(
        token,
        rachaId,
        votacaoAberta.id,
        selecionado
      );
      aplicarEstado({
        votacaoAberta: atualizada,
        ultimaVotacaoEncerrada: ultimaEncerrada,
      });
      const nome =
        candidatos.find((c) => c.id === selecionado)?.nome ?? "o jogador";
      setSucesso(
        alterando
          ? `✓ Voto alterado para ${nome}!`
          : `✓ Voto registrado em ${nome}!`
      );
    } catch (falha) {
      onAuthError?.(falha);
      setErro(mensagemErro(falha, "Não foi possível registrar o voto."));
    } finally {
      setAcao(null);
    }
  };

  const handleEncerrar = async () => {
    if (ocupado || !votacaoAberta) return;
    if (votacaoAberta.totalVotos === 0 && !confirmandoEncerrar) {
      setConfirmandoEncerrar(true);
      return;
    }
    setAcao("ENCERRAR");
    setErro("");
    setSucesso("");
    try {
      const encerrada = await encerrarVotacaoMvp(
        token,
        rachaId,
        votacaoAberta.id
      );
      aplicarEstado({ votacaoAberta: null, ultimaVotacaoEncerrada: encerrada });
      setSelecionado(null);
      setConfirmandoEncerrar(false);
      setAcabouDeEncerrar(true);
    } catch (falha) {
      onAuthError?.(falha);
      setErro(mensagemErro(falha, "Não foi possível encerrar a votação."));
    } finally {
      setAcao(null);
    }
  };

  const renderConteudo = () => {
    if (carregando) {
      return <p className={styles.loadingText}>Carregando votação...</p>;
    }

    if (!estado) {
      // Erro no carregamento inicial: a mensagem já é exibida acima.
      return null;
    }

    if (votacaoAberta) {
      return renderVotacaoAberta(votacaoAberta);
    }

    return (
      <>
        {ultimaEncerrada && (
          <ResultadoMvp votacao={ultimaEncerrada} destaque={acabouDeEncerrar} />
        )}

        {ehAdmin ? (
          <form className={styles.abrirCard} onSubmit={handleAbrir}>
            <label htmlFor="mvp-titulo-input" className={styles.fieldLabel}>
              Título da votação <span className={styles.optional}>(opcional)</span>
            </label>
            <input
              id="mvp-titulo-input"
              type="text"
              className={styles.textInput}
              placeholder="Ex.: Pelada de Sexta"
              value={titulo}
              maxLength={TITULO_MAX}
              disabled={ocupado}
              onChange={(e) => setTitulo(e.target.value)}
            />
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={ocupado}
              id="btn-abrir-votacao-mvp"
            >
              {acao === "ABRIR" ? "Abrindo..." : "Abrir Votação de MVP"}
            </button>
          </form>
        ) : (
          <div className={styles.infoBox}>
            Nenhuma votação de MVP está aberta no momento. Somente o
            administrador do racha pode abrir uma nova votação.
          </div>
        )}
      </>
    );
  };

  const renderVotacaoAberta = (votacao: VotacaoMvp) => {
    const mudouVoto = selecionado !== null && selecionado !== votacao.meuVotoMemberId;
    const aberturaFmt = formatarDataHoraMvp(votacao.abertaEm);

    return (
      <>
        <div className={styles.votacaoHeader}>
          <div className={styles.votacaoHeaderInfo}>
            <span className={styles.statusPill}>
              <span className={styles.statusDot} aria-hidden="true" />
              Aberta
            </span>
            <h4 className={styles.votacaoTitulo}>
              {votacao.titulo || "Votação de MVP"}
            </h4>
            {(votacao.abertaPorNome || aberturaFmt) && (
              <p className={styles.metaText}>
                {votacao.abertaPorNome && <>Aberta por {votacao.abertaPorNome}</>}
                {votacao.abertaPorNome && aberturaFmt && " · "}
                {aberturaFmt}
              </p>
            )}
          </div>
          <div className={styles.totalVotos} aria-label="Total de votos">
            <strong>{votacao.totalVotos}</strong>
            <span>{votacao.totalVotos === 1 ? "voto" : "votos"}</span>
          </div>
        </div>

        <p className={styles.instrucao}>
          {votacao.jaVotei
            ? "Você já votou. Pode alterar seu voto enquanto a votação estiver aberta."
            : "Escolha quem foi o melhor jogador da partida (vale votar em si mesmo)."}
        </p>

        {candidatos.length === 0 ? (
          <div className={styles.infoBox}>Nenhum jogador cadastrado no racha.</div>
        ) : (
          <div
            className={styles.candidatosList}
            role="radiogroup"
            aria-label="Candidatos a MVP"
          >
            {candidatos.map((c) => {
              const ativo = selecionado === c.id;
              const meuVoto = votacao.meuVotoMemberId === c.id;
              const souEu = meuMemberId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  className={`${styles.candidatoCard} ${
                    ativo ? styles.candidatoAtivo : ""
                  }`}
                  onClick={() => {
                    setSelecionado(c.id);
                    setSucesso("");
                  }}
                  disabled={ocupado}
                  id={`mvp-candidato-${c.id}`}
                >
                  <span className={styles.avatar} aria-hidden="true">
                    {c.nome.charAt(0).toUpperCase() || "?"}
                  </span>
                  <span className={styles.candidatoInfo}>
                    <span className={styles.candidatoNomeRow}>
                      <span className={styles.candidatoNome}>{c.nome}</span>
                      {souEu && <span className={styles.tagVoce}>Você</span>}
                      {meuVoto && <span className={styles.tagMeuVoto}>Seu voto</span>}
                    </span>
                    <span className={styles.candidatoMeta}>
                      <PositionBadge posicao={c.posicao} />
                      <span className={styles.ovr}>★ {c.nota.toFixed(1)}</span>
                    </span>
                  </span>
                  <span
                    className={`${styles.radioMark} ${
                      ativo ? styles.radioMarkAtivo : ""
                    }`}
                    aria-hidden="true"
                  >
                    {ativo ? "✓" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          className={`${styles.btnPrimary} ${styles.btnFull}`}
          onClick={handleVotar}
          disabled={ocupado || !selecionado || (!mudouVoto && votacao.jaVotei)}
          id="btn-votar-mvp"
        >
          {acao === "VOTAR"
            ? "Registrando..."
            : votacao.jaVotei
              ? mudouVoto
                ? "Alterar meu voto"
                : "✓ Voto registrado"
              : "Confirmar voto"}
        </button>

        {ehAdmin && (
          <div className={styles.adminArea}>
            {confirmandoEncerrar ? (
              <div className={styles.confirmBox} role="alert">
                <p>
                  Nenhum voto foi computado ainda. Encerrar agora fará a
                  votação terminar <strong>sem MVP</strong>. Deseja continuar?
                </p>
                <div className={styles.confirmActions}>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={() => setConfirmandoEncerrar(false)}
                    disabled={ocupado}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className={styles.btnDanger}
                    onClick={handleEncerrar}
                    disabled={ocupado}
                    id="btn-confirmar-encerrar-mvp"
                  >
                    {acao === "ENCERRAR" ? "Encerrando..." : "Encerrar mesmo assim"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className={`${styles.btnGold} ${styles.btnFull}`}
                onClick={handleEncerrar}
                disabled={ocupado}
                id="btn-encerrar-votacao-mvp"
              >
                {acao === "ENCERRAR" ? "Apurando..." : "🏆 Encerrar Votação e Apurar MVP"}
              </button>
            )}
          </div>
        )}
      </>
    );
  };

  return (
    <div className={styles.modalOverlay} onClick={() => !ocupado && onClose()}>
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="votacao-mvp-title"
      >
        <div className={styles.header}>
          <h3 id="votacao-mvp-title" className={styles.title}>
            Votação de MVP
          </h3>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={ocupado}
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
        {sucesso && (
          <p className={styles.successBox} role="status">
            {sucesso}
          </p>
        )}

        {renderConteudo()}
      </div>
    </div>
  );
}

function ResultadoMvp({
  votacao,
  destaque,
}: {
  votacao: VotacaoMvp;
  destaque: boolean;
}) {
  const vencedor = votacao.vencedor;
  const encerradaFmt = formatarDataHoraMvp(votacao.encerradaEm);

  return (
    <section
      className={`${styles.resultadoCard} ${destaque ? styles.resultadoDestaque : ""}`}
      aria-label="Resultado da última votação de MVP"
    >
      <div className={styles.resultadoTopo}>
        <span className={styles.resultadoLabel}>
          {destaque ? "MVP eleito!" : "Último MVP"}
        </span>
        <span className={styles.metaText}>
          {votacao.titulo || "Votação de MVP"}
          {encerradaFmt ? ` · ${encerradaFmt}` : ""}
        </span>
      </div>

      {vencedor ? (
        <div className={styles.vencedorRow}>
          <span className={styles.trofeu} aria-hidden="true">
            🏆
          </span>
          <div className={styles.vencedorInfo}>
            <span className={styles.vencedorNome}>{vencedor.nomeJogador}</span>
            <span className={styles.candidatoMeta}>
              <PositionBadge posicao={vencedor.posicao} />
              <span className={styles.ovr}>★ {vencedor.nota.toFixed(1)}</span>
              <span className={styles.votosTag}>{pluralVotos(vencedor.votos)}</span>
            </span>
          </div>
        </div>
      ) : (
        <p className={styles.semVotos}>
          Votação encerrada sem votos — nenhum MVP foi eleito.
        </p>
      )}

      {votacao.apuracao.length > 0 && (
        <ol className={styles.apuracaoList} aria-label="Apuração">
          {votacao.apuracao.map((item, idx) => (
            <li
              key={item.memberId || idx}
              className={`${styles.apuracaoItem} ${
                idx === 0 && vencedor ? styles.apuracaoVencedor : ""
              }`}
            >
              <span className={styles.apuracaoPos}>{idx + 1}º</span>
              <span className={styles.apuracaoNome}>{item.nomeJogador}</span>
              <span className={styles.ovr}>★ {item.nota.toFixed(1)}</span>
              <span className={styles.apuracaoVotos}>{pluralVotos(item.votos)}</span>
            </li>
          ))}
        </ol>
      )}

      {votacao.apuracao.length > 1 && (
        <p className={styles.hintText}>
          Em caso de empate, vence o jogador com maior OVR.
        </p>
      )}
    </section>
  );
}
