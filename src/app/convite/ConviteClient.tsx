"use client";

import { useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  clearToken,
  getToken,
  getUsername,
  savePendingRedirect,
} from "../../services/tokenService";
import { ApiError } from "../../services/apiClient";
import { getCurrentUser } from "../../services/userService";
import {
  obterConvite,
  solicitarEntrada,
  type ConviteDetalhes,
} from "../../services/conviteService";
import {
  POSICOES_POR_ESPORTE,
  identificarEsporte,
} from "../../constants/posicoes";
import PositionBadge from "../../components/PositionBadge/PositionBadge";
import styles from "./page.module.css";

const ESPORTE_LABEL: Record<string, string> = {
  FUTEBOL: "Futebol",
  BASQUETE: "Basquete",
  VOLEI: "Vôlei",
};

export default function ConviteClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const codigo = searchParams.get("codigo")?.trim() || "";

  const [carregando, setCarregando] = useState(true);
  const [detalhes, setDetalhes] = useState<ConviteDetalhes | null>(null);
  const [erroCarga, setErroCarga] = useState("");
  const [aba, setAba] = useState<"REIVINDICAR" | "NOVO_PERFIL">("REIVINDICAR");
  const [perfilSelecionadoId, setPerfilSelecionadoId] = useState("");
  const [nomeNovoPerfil, setNomeNovoPerfil] = useState(
    () => getUsername() ?? ""
  );
  const [posicaoSelecionada, setPosicaoSelecionada] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [solicitacaoEnviada, setSolicitacaoEnviada] = useState(false);

  useEffect(() => {
    let cancelado = false;

    Promise.resolve().then(async () => {
      if (cancelado) return;

      const destinoRetorno = codigo
        ? `/convite?codigo=${encodeURIComponent(codigo)}`
        : "/convite";

      const token = getToken();
      if (!token) {
        if (codigo) {
          savePendingRedirect(destinoRetorno);
        }
        router.replace("/cadastro");
        return;
      }

      if (!codigo) {
        setErroCarga("Link de convite inválido ou sem código.");
        setCarregando(false);
        return;
      }

      setCarregando(true);
      setErroCarga("");

      if (!getUsername()) {
        getCurrentUser(token)
          .then((u) => {
            if (cancelado) return;
            const uname = u.username || u.nome || "";
            if (uname) setNomeNovoPerfil((prev) => prev || uname);
          })
          .catch(() => {
            // Identificação secundária
          });
      }

      try {
        const res = await obterConvite(token, codigo);
        if (cancelado) return;
        setDetalhes(res);

        const esporte = identificarEsporte(res.esporte);
        const posicoes = POSICOES_POR_ESPORTE[esporte];
        setPosicaoSelecionada(posicoes[0]?.codigo ?? "");

        if (res.perfisDisponiveis.length > 0) {
          setAba("REIVINDICAR");
          setPerfilSelecionadoId(res.perfisDisponiveis[0].id);
        } else {
          setAba("NOVO_PERFIL");
          setPerfilSelecionadoId("");
        }
      } catch (falha) {
        if (cancelado) return;
        if (falha instanceof ApiError && falha.status === 401) {
          savePendingRedirect(destinoRetorno);
          clearToken();
          router.replace("/login");
          return;
        }
        setErroCarga(
          falha instanceof Error
            ? falha.message
            : "Convite inválido ou não encontrado."
        );
      } finally {
        if (!cancelado) setCarregando(false);
      }
    });

    return () => {
      cancelado = true;
    };
  }, [codigo, router]);

  const esporteChave = identificarEsporte(detalhes?.esporte);
  const posicoesDisponiveis = POSICOES_POR_ESPORTE[esporteChave];

  const handleSolicitarReivindicacao = async () => {
    if (!perfilSelecionadoId || enviando) return;
    const token = getToken();
    if (!token) {
      savePendingRedirect(`/convite?codigo=${encodeURIComponent(codigo)}`);
      router.replace("/login");
      return;
    }

    setEnviando(true);
    setErroEnvio("");

    try {
      await solicitarEntrada(token, codigo, {
        tipo: "REIVINDICAR",
        memberId: perfilSelecionadoId,
      });
      setSolicitacaoEnviada(true);
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 401) {
        savePendingRedirect(`/convite?codigo=${encodeURIComponent(codigo)}`);
        clearToken();
        router.replace("/login");
        return;
      }
      setErroEnvio(
        falha instanceof Error
          ? falha.message
          : "Não foi possível enviar sua solicitação."
      );
    } finally {
      setEnviando(false);
    }
  };

  const handleSolicitarNovoPerfil = async (e: FormEvent) => {
    e.preventDefault();
    if (!posicaoSelecionada || enviando) return;
    const token = getToken();
    if (!token) {
      savePendingRedirect(`/convite?codigo=${encodeURIComponent(codigo)}`);
      router.replace("/login");
      return;
    }

    setEnviando(true);
    setErroEnvio("");

    try {
      await solicitarEntrada(token, codigo, {
        tipo: "NOVO_PERFIL",
        ...(nomeNovoPerfil.trim() ? { nome: nomeNovoPerfil.trim() } : {}),
        posicao: posicaoSelecionada,
      });
      setSolicitacaoEnviada(true);
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 401) {
        savePendingRedirect(`/convite?codigo=${encodeURIComponent(codigo)}`);
        clearToken();
        router.replace("/login");
        return;
      }
      setErroEnvio(
        falha instanceof Error
          ? falha.message
          : "Não foi possível enviar sua solicitação."
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.brandHeader}>
          <span className={styles.logo}>
            Racha<span className={styles.logoPlus}>+</span>
          </span>
          <Link href="/menu" className={styles.backLink}>
            Ir para o Menu
          </Link>
        </div>

        {carregando ? (
          <div className={styles.statusBox}>
            <p className={styles.statusText}>Carregando convite...</p>
          </div>
        ) : erroCarga || !detalhes ? (
          <div className={styles.statusBox}>
            <div className={`${styles.statusIcon} ${styles.statusIconError}`}>
              !
            </div>
            <h1 className={styles.statusTitle}>Convite não encontrado</h1>
            <p className={styles.statusText}>
              {erroCarga || "Este link de convite é inválido ou foi substituído."}
            </p>
            <Link href="/menu" className={styles.btnSecondaryLink}>
              Ir para o Menu
            </Link>
          </div>
        ) : (
          <>
            <div className={styles.rachaBanner}>
              <div className={styles.rachaMeta}>
                <span className={styles.conviteLabel}>Convite para o racha</span>
                <h1 className={styles.rachaNome}>{detalhes.nomeRacha}</h1>
              </div>
              <span className={styles.sportPill}>
                {ESPORTE_LABEL[esporteChave] ?? detalhes.esporte}
              </span>
            </div>

            {detalhes.jaEMembro ? (
              <div className={styles.statusBox}>
                <div className={styles.statusIcon}>✓</div>
                <h2 className={styles.statusTitle}>Você já é membro!</h2>
                <p className={styles.statusText}>
                  Sua conta já está vinculada a este racha. Você pode abrir o
                  racha direto.
                </p>
                <Link
                  href={`/racha?id=${detalhes.rachaId}`}
                  className={styles.btnPrimary}
                  id="btn-ir-para-racha"
                >
                  Ir para o Racha
                </Link>
              </div>
            ) : detalhes.solicitacaoPendente || solicitacaoEnviada ? (
              <div className={styles.statusBox}>
                <div
                  className={`${styles.statusIcon} ${styles.statusIconWarning}`}
                >
                  ⏳
                </div>
                <h2 className={styles.statusTitle}>
                  Aguardando aprovação do Admin
                </h2>
                <p className={styles.statusText}>
                  Sua solicitação foi enviada para o organizador de{" "}
                  <strong>{detalhes.nomeRacha}</strong>. Assim que ele aprovar, o
                  racha aparecerá no seu menu.
                </p>
                <Link
                  href="/menu"
                  className={styles.btnSecondaryLink}
                  id="btn-voltar-menu-convite"
                >
                  Ir para o Menu
                </Link>
              </div>
            ) : (
              <>
                <div
                  className={styles.tabsBar}
                  role="tablist"
                  aria-label="Como deseja entrar"
                >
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
                    disabled={enviando}
                    id="tab-reivindicar-perfil"
                  >
                    Reivindicar perfil ({detalhes.perfisDisponiveis.length})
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
                    disabled={enviando}
                    id="tab-novo-perfil"
                  >
                    Criar novo perfil
                  </button>
                </div>

                {aba === "REIVINDICAR" ? (
                  <>
                    <p className={styles.sectionHint}>
                      Se o organizador já cadastrou seu nome avulso no racha,
                      selecione-o abaixo para vincular à sua conta e manter seu
                      histórico de OVR e avaliações.
                    </p>

                    {detalhes.perfisDisponiveis.length === 0 ? (
                      <div className={styles.emptyProfiles}>
                        Não há perfis virtuais livres no momento. Clique em{" "}
                        <strong>Criar novo perfil</strong> acima para entrar com
                        sua conta.
                      </div>
                    ) : (
                      <>
                        <div className={styles.profilesList}>
                          {detalhes.perfisDisponiveis.map((perfil) => {
                            const selecionado =
                              perfilSelecionadoId === perfil.id;
                            return (
                              <button
                                key={perfil.id}
                                type="button"
                                className={`${styles.profileOption} ${
                                  selecionado
                                    ? styles.profileOptionSelected
                                    : ""
                                }`}
                                onClick={() => setPerfilSelecionadoId(perfil.id)}
                                disabled={enviando}
                                id={`perfil-disponivel-${perfil.id}`}
                              >
                                <div className={styles.profileAvatar}>
                                  {perfil.nomeJogador.charAt(0).toUpperCase()}
                                </div>
                                <div className={styles.profileInfo}>
                                  <span className={styles.profileName}>
                                    {perfil.nomeJogador}
                                  </span>
                                  <PositionBadge posicao={perfil.posicao} />
                                </div>
                                <span className={styles.profileOvr}>
                                  {perfil.nota.toFixed(1)}★
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {erroEnvio && (
                          <p className={styles.errorBox} role="alert">
                            {erroEnvio}
                          </p>
                        )}

                        <button
                          type="button"
                          className={styles.btnPrimary}
                          onClick={handleSolicitarReivindicacao}
                          disabled={!perfilSelecionadoId || enviando}
                          id="btn-solicitar-reivindicacao"
                        >
                          {enviando
                            ? "Enviando solicitação..."
                            : "Solicitar este perfil"}
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <form
                    onSubmit={handleSolicitarNovoPerfil}
                    className={styles.form}
                  >
                    <p className={styles.sectionHint}>
                      Não encontrou seu nome na lista? Escolha sua posição para
                      enviar seu pedido de entrada ao Admin.
                    </p>

                    <div className={styles.fieldGroup}>
                      <label htmlFor="novo-perfil-nome" className={styles.label}>
                        Nome de usuário
                      </label>
                      <input
                        id="novo-perfil-nome"
                        type="text"
                        value={nomeNovoPerfil}
                        onChange={(e) => setNomeNovoPerfil(e.target.value)}
                        placeholder="Seu nome de usuário"
                        disabled={enviando}
                        className={styles.input}
                      />
                      <p className={styles.fieldHint}>
                        Sua conta será identificada pelo seu nome de usuário no
                        racha.
                      </p>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label
                        htmlFor="novo-perfil-posicao"
                        className={styles.label}
                      >
                        Posição ({ESPORTE_LABEL[esporteChave]})
                      </label>
                      <select
                        id="novo-perfil-posicao"
                        value={posicaoSelecionada}
                        onChange={(e) => setPosicaoSelecionada(e.target.value)}
                        disabled={enviando}
                        className={styles.select}
                      >
                        {posicoesDisponiveis.map((pos) => (
                          <option key={pos.codigo} value={pos.codigo}>
                            {pos.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {erroEnvio && (
                      <p className={styles.errorBox} role="alert">
                        {erroEnvio}
                      </p>
                    )}

                    <button
                      type="submit"
                      className={styles.btnPrimary}
                      disabled={!posicaoSelecionada || enviando}
                      id="btn-solicitar-novo-perfil"
                    >
                      {enviando
                        ? "Enviando solicitação..."
                        : "Solicitar entrada no racha"}
                    </button>
                  </form>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
