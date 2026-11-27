"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PositionBadge from "../../components/PositionBadge/PositionBadge";
import {
  DEFINICOES_POSICOES,
  type EsporteRachaChave,
} from "../../constants/posicoes";
import {
  obterConvite,
  salvarRetornoPosAuth,
  solicitarEntrada,
  type ConviteDetalhesResponse,
} from "../../services/conviteService";
import { ApiError } from "../../services/apiClient";
import { clearToken, getToken, getUsername } from "../../services/tokenService";
import styles from "./page.module.css";

function identificarEsporte(valor?: string): EsporteRachaChave {
  const limpo = (valor ?? "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (limpo.includes("BASQUET")) return "BASQUETE";
  if (limpo.includes("VOLEI")) return "VOLEI";
  return "FUTEBOL";
}

function opcoesPosicaoPorEsporte(esporte: EsporteRachaChave) {
  return Object.values(DEFINICOES_POSICOES).filter(
    (def) => def.esporte === esporte
  );
}

export default function ConviteClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const codigo = searchParams.get("codigo")?.trim() || "";

  const [carregando, setCarregando] = useState(true);
  const [convite, setConvite] = useState<ConviteDetalhesResponse | null>(null);
  const [erroConvite, setErroConvite] = useState("");
  const [usernameLogado, setUsernameLogado] = useState("");

  const [aba, setAba] = useState<"REIVINDICAR" | "NOVO_PERFIL">("REIVINDICAR");
  const [perfilSelecionadoId, setPerfilSelecionadoId] = useState<string>("");

  const [novoNome, setNovoNome] = useState("");
  const [novaPosicao, setNovaPosicao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [enviadoComSucesso, setEnviadoComSucesso] = useState(false);

  useEffect(() => {
    let cancelado = false;

    async function inicializar() {
      const token = getToken();
      const retorno = codigo
        ? `/convite?codigo=${encodeURIComponent(codigo)}`
        : "/convite";

      if (!token) {
        salvarRetornoPosAuth(retorno);
        router.replace(`/login?redirect=${encodeURIComponent(retorno)}`);
        return;
      }

      const uname = getUsername() || "";
      if (!cancelado) {
        setUsernameLogado(uname);
        setNovoNome(uname);
      }

      if (!codigo) {
        if (!cancelado) {
          setErroConvite("Código de convite não informado na URL.");
          setCarregando(false);
        }
        return;
      }

      if (!cancelado) {
        setCarregando(true);
        setErroConvite("");
      }

      try {
        const dados = await obterConvite(token, codigo);
        if (cancelado) return;
        setConvite(dados);
        const esp = identificarEsporte(dados.esporte);
        const posicoes = opcoesPosicaoPorEsporte(esp);
        if (posicoes.length > 0) {
          setNovaPosicao(posicoes[0].codigo);
        }
        if (dados.perfisDisponiveis.length === 0) {
          setAba("NOVO_PERFIL");
        }
      } catch (falha) {
        if (cancelado) return;
        if (falha instanceof ApiError && falha.status === 401) {
          clearToken();
          salvarRetornoPosAuth(retorno);
          router.replace(`/login?redirect=${encodeURIComponent(retorno)}`);
          return;
        }
        setErroConvite(
          falha instanceof Error
            ? falha.message
            : "Convite inválido, expirado ou não encontrado."
        );
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }

    void inicializar();

    return () => {
      cancelado = true;
    };
  }, [codigo, router]);

  const esporteChave = identificarEsporte(convite?.esporte);
  const posicoesDisponiveis = opcoesPosicaoPorEsporte(esporteChave);

  const handleSolicitarReivindicacao = async () => {
    if (!perfilSelecionadoId || enviando || !codigo) return;
    const token = getToken();
    if (!token) return;

    setEnviando(true);
    setErroEnvio("");
    try {
      await solicitarEntrada(token, codigo, {
        tipo: "REIVINDICAR",
        memberId: perfilSelecionadoId,
      });
      setEnviadoComSucesso(true);
    } catch (falha) {
      setErroEnvio(
        falha instanceof Error
          ? falha.message
          : "Não foi possível enviar a solicitação."
      );
    } finally {
      setEnviando(false);
    }
  };

  const handleSolicitarNovoPerfil = async (e: FormEvent) => {
    e.preventDefault();
    const nomeLimpo = novoNome.trim();
    if (!nomeLimpo || !novaPosicao || enviando || !codigo) return;
    const token = getToken();
    if (!token) return;

    setEnviando(true);
    setErroEnvio("");
    try {
      await solicitarEntrada(token, codigo, {
        tipo: "NOVO_PERFIL",
        nome: nomeLimpo,
        posicao: novaPosicao,
      });
      setEnviadoComSucesso(true);
    } catch (falha) {
      setErroEnvio(
        falha instanceof Error
          ? falha.message
          : "Não foi possível enviar a solicitação."
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.topHeader}>
        <div className={styles.headerLeft}>
          <Link
            href="/menu"
            className={styles.backBtn}
            aria-label="Voltar para o Menu"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <div className={styles.brandGroup}>
            <span className={styles.brandIcon}>R+</span>
            <div>
              <h1 className={styles.brandTitle}>Racha+</h1>
              <span className={styles.brandSub}>Convite de Entrada</span>
            </div>
          </div>
        </div>

        <div className={styles.headerRight}>
          {usernameLogado && (
            <span className={styles.userPill}>
              <span className={styles.userDot} />
              {usernameLogado}
            </span>
          )}
          <Link href="/menu" className={styles.menuBtn}>
            Ir para o Menu
          </Link>
        </div>
      </header>

      <main className={styles.mainContent}>
        {carregando ? (
          <div className={styles.statusCard}>
            <p className={styles.statusText}>Carregando informações do convite...</p>
          </div>
        ) : erroConvite || !convite ? (
          <div className={styles.statusCard} id="convite-invalido-card">
            <span className={styles.statusBadgeError}>Convite Inválido</span>
            <h2 className={styles.statusTitle}>Convite não encontrado</h2>
            <p className={styles.statusText}>
              {erroConvite ||
                "Este link de convite é inválido ou foi desativado pelo organizador."}
            </p>
            <Link href="/menu" className={styles.btnPrimary}>
              Voltar para o Menu
            </Link>
          </div>
        ) : convite.jaEMembro ? (
          <div className={styles.statusCard} id="convite-ja-membro-card">
            <span className={styles.statusBadgeGreen}>Você já participa</span>
            <h2 className={styles.statusTitle}>{convite.nomeRacha}</h2>
            <p className={styles.statusText}>
              Sua conta já está vinculada a este racha. Você pode acessar a sala
              diretamente.
            </p>
            <Link
              href={`/racha?id=${encodeURIComponent(convite.rachaId)}`}
              className={styles.btnPrimary}
              id="btn-ir-para-racha"
            >
              Ir para o Racha
            </Link>
          </div>
        ) : convite.solicitacaoPendente || enviadoComSucesso ? (
          <div className={styles.statusCard} id="convite-pendente-card">
            <span className={styles.statusBadgeAmber}>
              Aguardando aprovação do Admin
            </span>
            <h2 className={styles.statusTitle}>
              {enviadoComSucesso
                ? "Solicitação enviada!"
                : "Solicitação pendente"}
            </h2>
            <p className={styles.statusText}>
              {enviadoComSucesso
                ? `Seu pedido para entrar em "${convite.nomeRacha}" foi enviado ao organizador para aprovação.`
                : `Você já possui uma solicitação pendente para "${convite.nomeRacha}". Assim que o Admin aprovar, o racha aparecerá no seu Menu.`}
            </p>
            <Link href="/menu" className={styles.btnPrimary}>
              Ir para o Menu
            </Link>
          </div>
        ) : (
          <div className={styles.inviteGrid}>
            {/* Card esquerdo: Resumo do Racha */}
            <aside className={styles.summaryCard}>
              <div className={styles.summaryTopRow}>
                <span className={styles.sportTag}>{esporteChave}</span>
                <span className={styles.codeTag}>#{codigo.slice(0, 10)}</span>
              </div>

              <span className={styles.summaryOverline}>
                VOCÊ FOI CONVIDADO PARA
              </span>
              <h2 className={styles.rachaName}>{convite.nomeRacha}</h2>
              <p className={styles.summaryDesc}>
                Escolha um perfil já cadastrado pelo organizador ou peça para
                entrar com um novo perfil.
              </p>

              <div className={styles.summaryMetaList}>
                <div className={styles.summaryMetaItem}>
                  <span className={styles.metaIcon}>✓</span>
                  <span>Entrada sujeita à aprovação do Admin</span>
                </div>
                <div className={styles.summaryMetaItem}>
                  <span className={styles.metaIcon}>👥</span>
                  <span>
                    {convite.perfisDisponiveis.length}{" "}
                    {convite.perfisDisponiveis.length === 1
                      ? "perfil virtual livre disponível"
                      : "perfis virtuais livres disponíveis"}
                  </span>
                </div>
              </div>
            </aside>

            {/* Card direito: Reivindicar ou Criar Novo Perfil */}
            <section className={styles.actionCard}>
              <div className={styles.tabsRow} role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={aba === "REIVINDICAR"}
                  className={`${styles.tabBtn} ${
                    aba === "REIVINDICAR" ? styles.tabBtnActive : ""
                  }`}
                  onClick={() => {
                    setAba("REIVINDICAR");
                    setErroEnvio("");
                  }}
                  id="tab-reivindicar-perfil"
                >
                  Reivindicar Perfil
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={aba === "NOVO_PERFIL"}
                  className={`${styles.tabBtn} ${
                    aba === "NOVO_PERFIL" ? styles.tabBtnActive : ""
                  }`}
                  onClick={() => {
                    setAba("NOVO_PERFIL");
                    setErroEnvio("");
                  }}
                  id="tab-novo-perfil"
                >
                  Não estou na lista — Criar novo perfil
                </button>
              </div>

              {aba === "REIVINDICAR" ? (
                <div className={styles.tabPanel}>
                  <div className={styles.panelHeader}>
                    <h3 className={styles.panelTitle}>
                      Perfis Virtuais Disponíveis
                    </h3>
                    <p className={styles.panelSub}>
                      Selecione o seu nome na lista para vincular à sua conta.
                    </p>
                  </div>

                  {convite.perfisDisponiveis.length === 0 ? (
                    <div className={styles.emptyProfiles}>
                      <p>
                        Não há perfis virtuais livres disponíveis neste racha.
                      </p>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => setAba("NOVO_PERFIL")}
                      >
                        Criar novo perfil
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className={styles.profilesGrid}>
                        {convite.perfisDisponiveis.map((perfil) => {
                          const selecionado =
                            perfilSelecionadoId === perfil.id;
                          return (
                            <button
                              key={perfil.id}
                              type="button"
                              className={`${styles.profileOption} ${
                                selecionado ? styles.profileOptionSelected : ""
                              }`}
                              onClick={() => setPerfilSelecionadoId(perfil.id)}
                              id={`perfil-option-${perfil.id}`}
                            >
                              <div className={styles.profileAvatar}>
                                {perfil.nomeJogador.charAt(0).toUpperCase()}
                              </div>
                              <div className={styles.profileInfo}>
                                <span className={styles.profileName}>
                                  {perfil.nomeJogador}
                                </span>
                                <div className={styles.profileMeta}>
                                  <PositionBadge posicao={perfil.posicao} />
                                  <span className={styles.profileNota}>
                                    {perfil.nota.toFixed(1)} ★
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`${styles.radioCircle} ${
                                  selecionado ? styles.radioCircleSelected : ""
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>

                      {erroEnvio && (
                        <p className={styles.errorMsg} role="alert">
                          {erroEnvio}
                        </p>
                      )}

                      <div className={styles.panelFooter}>
                        <span className={styles.footerHint}>
                          {perfilSelecionadoId
                            ? "Perfil selecionado"
                            : "Nenhum perfil selecionado"}
                        </span>
                        <button
                          type="button"
                          className={styles.btnPrimary}
                          disabled={!perfilSelecionadoId || enviando}
                          onClick={handleSolicitarReivindicacao}
                          id="btn-solicitar-perfil"
                        >
                          {enviando
                            ? "Enviando..."
                            : "Solicitar este perfil"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <form
                  onSubmit={handleSolicitarNovoPerfil}
                  className={styles.tabPanel}
                >
                  <div className={styles.panelHeader}>
                    <h3 className={styles.panelTitle}>Criar Novo Perfil</h3>
                    <p className={styles.panelSub}>
                      Informe seu nome e sua posição principal para este esporte.
                    </p>
                  </div>

                  <div className={styles.formFields}>
                    <div className={styles.fieldGroup}>
                      <label htmlFor="novo-perfil-nome" className={styles.label}>
                        Seu Nome no Racha
                      </label>
                      <input
                        id="novo-perfil-nome"
                        type="text"
                        className={styles.input}
                        value={novoNome}
                        onChange={(e) => setNovoNome(e.target.value)}
                        placeholder="Ex: Lucas"
                        disabled={enviando}
                        required
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label
                        htmlFor="novo-perfil-posicao"
                        className={styles.label}
                      >
                        Sua Posição ({esporteChave})
                      </label>
                      <select
                        id="novo-perfil-posicao"
                        className={styles.select}
                        value={novaPosicao}
                        onChange={(e) => setNovaPosicao(e.target.value)}
                        disabled={enviando}
                        required
                      >
                        {posicoesDisponiveis.map((pos) => (
                          <option key={pos.codigo} value={pos.codigo}>
                            {pos.rotulo}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {erroEnvio && (
                    <p className={styles.errorMsg} role="alert">
                      {erroEnvio}
                    </p>
                  )}

                  <div className={styles.panelFooter}>
                    <span className={styles.footerHint}>
                      O Admin aprovará sua entrada
                    </span>
                    <button
                      type="submit"
                      className={styles.btnPrimary}
                      disabled={enviando || !novoNome.trim()}
                      id="btn-solicitar-novo-perfil"
                    >
                      {enviando ? "Enviando..." : "Solicitar entrada"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
