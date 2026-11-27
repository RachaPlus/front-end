"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AvatarSvg from "../../components/AvatarSvg/AvatarSvg";
import {
  CORES_CABELO,
  CORES_UNIFORME,
  DEFAULT_AVATAR,
  TONS_PELE,
  obterAvatarLocal,
  parseAvatarJson,
  salvarAvatarLocal,
  sortearAvatar,
  type AcessorioAvatar,
  type AvatarConfig,
  type BarbaAvatar,
  type CabeloAvatar,
  type EsporteFavoritoAvatar,
  type EstiloUniformeAvatar,
  type ExpressaoAvatar,
} from "../../utils/avatar";
import { getToken, getUsername, setUsername } from "../../services/tokenService";
import { getCurrentUser, salvarAvatarUsuario } from "../../services/userService";
import { entrarNoRacha } from "../../services/rachaService";
import styles from "./page.module.css";

type AbaEstudio = "rosto" | "cabelo" | "uniforme" | "acessorios";

const POSICAO_PADRAO_POR_ESPORTE: Record<EsporteFavoritoAvatar, string> = {
  Vôlei: "Levantador",
  Futebol: "Meio-Campista",
  Basquete: "Armador",
  Beach: "Ponteiro",
};

const ICONE_ESPORTE: Record<EsporteFavoritoAvatar, string> = {
  Vôlei: "🏐",
  Futebol: "⚽",
  Basquete: "🏀",
  Beach: "🎾",
};

export default function AvatarStudioClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rachaId = searchParams.get("rachaId") || "";
  const returnTo = searchParams.get("returnTo") || "";
  const posicaoQuery = searchParams.get("posicao") || "";
  const esporteQuery = searchParams.get("esporte") || "";

  const [aba, setAba] = useState<AbaEstudio>("rosto");
  const [config, setConfig] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [salvando, setSalvando] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [backHref, setBackHref] = useState<string>("/menu");

  useEffect(() => {
    const init = async () => {
      const token = getToken();
      const uname = getUsername() ?? "";
      const destinoPadrao =
        returnTo && returnTo.startsWith("/")
          ? returnTo
          : rachaId
            ? `/racha?id=${rachaId}`
            : token
              ? "/menu"
              : "/login";
      setBackHref(destinoPadrao);

      const local = obterAvatarLocal();
      const base: AvatarConfig = {
        ...DEFAULT_AVATAR,
        ...(local ?? {}),
        apelido: local?.apelido || uname || "jogador",
      };

      if (esporteQuery) {
        const esp = esporteQuery.toLowerCase();
        if (esp.includes("vol")) base.esporteFavorito = "Vôlei";
        else if (esp.includes("basq")) base.esporteFavorito = "Basquete";
        else if (esp.includes("fut")) base.esporteFavorito = "Futebol";
      }
      if (posicaoQuery) {
        base.posicaoFavorita = posicaoQuery;
      }

      setConfig(base);

      if (token) {
        try {
          const u = await getCurrentUser(token);
          const remoto = parseAvatarJson(u.avatarJson);
          if (remoto) {
            setConfig((prev) => ({
              ...prev,
              ...remoto,
              apelido: remoto.apelido || u.username || prev.apelido,
              posicaoFavorita: posicaoQuery || remoto.posicaoFavorita || prev.posicaoFavorita,
            }));
          } else if (u.username) {
            setConfig((prev) => ({
              ...prev,
              apelido: prev.apelido === "jogador" ? u.username : prev.apelido,
            }));
          }
        } catch {
          // Mantém avatar local
        }
      }
    };
    init();
  }, [rachaId, returnTo, posicaoQuery, esporteQuery]);

  const posicaoExibida =
    config.posicaoFavorita ||
    POSICAO_PADRAO_POR_ESPORTE[config.esporteFavorito];

  const handleSortear = () => {
    setConfig((prev) =>
      sortearAvatar({
        apelido: prev.apelido,
        camisa: prev.camisa,
        esporteFavorito: prev.esporteFavorito,
        posicaoFavorita: prev.posicaoFavorita,
      })
    );
  };

  const handleSalvar = async () => {
    if (salvando) return;
    setSalvando(true);

    const apelidoFinal = config.apelido.trim() || "Jogador";
    const avatarFinal: AvatarConfig = {
      ...config,
      apelido: apelidoFinal,
      posicaoFavorita: posicaoExibida,
    };

    salvarAvatarLocal(avatarFinal);
    const token = getToken();

    try {
      if (token) {
        await salvarAvatarUsuario(token, avatarFinal);
        if (apelidoFinal) {
          setUsername(apelidoFinal);
        }
      }

      // Se veio de um racha e o usuário já está logado (ou convidado já confirmado), sincroniza no racha também
      if (rachaId) {
        const guestId =
          typeof window !== "undefined"
            ? localStorage.getItem(`rachaplus:guest:racha:${rachaId}`)
            : null;
        if (token || guestId) {
          try {
            const m = await entrarNoRacha(rachaId, token, {
              nome: apelidoFinal,
              posicao: posicaoExibida,
              avatarJson: JSON.stringify(avatarFinal),
            });
            if (!token && m.id && typeof window !== "undefined") {
              localStorage.setItem(`rachaplus:guest:racha:${rachaId}`, m.id);
            }
          } catch {
            // Se não for membro ainda ou racha finalizado, mantém salvo no perfil/local
          }
        }
      }

      setToast("Avatar salvo com sucesso!");
      setTimeout(() => {
        router.push(backHref);
      }, 650);
    } catch {
      setToast("Avatar salvo localmente neste dispositivo!");
      setTimeout(() => {
        router.push(backHref);
      }, 800);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className={styles.page}>
      {toast && <div className={styles.toast}>{toast}</div>}

      <div className={styles.container}>
        {/* ── Top Bar ── */}
        <header className={styles.topBar}>
          <div className={styles.topLeft}>
            <Link
              href={backHref}
              className={styles.backBtn}
              aria-label="Voltar"
              id="avatar-back-btn"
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
            <div>
              <h1 className={styles.pageTitle}>Criar Avatar</h1>
              <p className={styles.pageSubtitle}>
                Personalize seu personagem e uniforme para os rachas
              </p>
            </div>
          </div>

          <div className={styles.topActions}>
            <button
              type="button"
              className={styles.btnRandomize}
              onClick={handleSortear}
              id="btn-sortear-avatar"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="16 3 21 3 21 8" />
                <line x1="4" y1="20" x2="21" y2="3" />
                <polyline points="21 16 21 21 16 21" />
                <line x1="15" y1="15" x2="21" y2="21" />
                <line x1="4" y1="4" x2="9" y2="9" />
              </svg>
              Sortear Visual
            </button>

            <button
              type="button"
              className={`${styles.btnSave} ${styles.desktopSaveBtn}`}
              disabled={salvando}
              onClick={handleSalvar}
              id="btn-salvar-avatar"
            >
              ✓ {salvando ? "Salvando..." : "Salvar Avatar"}
            </button>
          </div>
        </header>

        {/* ── Identidade no Racha Banner ── */}
        <section className={styles.identityBanner} aria-label="Identidade no racha">
          <div className={styles.identityLeft}>
            <span className={styles.identityOverline}>IDENTIDADE NO RACHA</span>
            <div className={styles.identityMainRow}>
              <span className={styles.greenDot} />
              <span>{config.apelido.trim() || "Jogador"}</span>
              <span className={styles.identityDotSep}>·</span>
              <span className={styles.identityShirt}>Camisa #{config.camisa}</span>
            </div>
          </div>

          <span className={styles.sportRolePill}>
            <span>{ICONE_ESPORTE[config.esporteFavorito]}</span>
            <span>
              {config.esporteFavorito} · {posicaoExibida}
            </span>
          </span>
        </section>

        {/* ── Main 2-Column Studio Grid ── */}
        <main className={styles.studioGrid}>
          {/* Left Column: Preview ao Vivo */}
          <section className={styles.panelCard} aria-labelledby="preview-heading">
            <div className={styles.panelHeader}>
              <div>
                <h2 id="preview-heading" className={styles.panelTitle}>
                  Preview ao Vivo
                </h2>
                <p className={styles.panelSubtitle}>
                  Visual exibido nas escalações e placares
                </p>
              </div>
              <span className={styles.livePill}>AO VIVO</span>
            </div>

            <div className={styles.stageCard}>
              <AvatarSvg config={config} size={208} showGlowRing />

              <div className={styles.stageFooter}>
                <div className={styles.stagePlayerLeft}>
                  <span className={styles.stageCheckCircle}>✓</span>
                  <div className={styles.stagePlayerText}>
                    <div className={styles.stageNameRow}>
                      <span className={styles.stageName}>
                        {config.apelido.trim() || "Jogador"}
                      </span>
                      <span className={styles.youBadge}>Você</span>
                    </div>
                    <span className={styles.stageMeta}>
                      {config.esporteFavorito} · {posicaoExibida}
                    </span>
                  </div>
                </div>
                <span className={styles.stageNumberTag}>#{config.camisa}</span>
              </div>
            </div>

            <div className={styles.identityInputsRow}>
              <div className={styles.fieldGroup}>
                <label htmlFor="avatar-apelido" className={styles.fieldLabel}>
                  Apelido no Racha
                </label>
                <input
                  id="avatar-apelido"
                  type="text"
                  maxLength={24}
                  placeholder="Ex: demo_player"
                  className={styles.textInput}
                  value={config.apelido}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, apelido: e.target.value }))
                  }
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="avatar-camisa" className={styles.fieldLabel}>
                  Camisa
                </label>
                <div className={styles.shirtInputWrap}>
                  <span className={styles.shirtHash}>#</span>
                  <input
                    id="avatar-camisa"
                    type="number"
                    min={0}
                    max={99}
                    className={styles.shirtInput}
                    value={config.camisa}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        camisa: Math.max(
                          0,
                          Math.min(99, Number(e.target.value) || 0)
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Esporte Favorito</span>
              <div className={styles.sportChipsRow}>
                {(
                  ["Vôlei", "Futebol", "Basquete", "Beach"] as EsporteFavoritoAvatar[]
                ).map((esp) => (
                  <button
                    key={esp}
                    type="button"
                    className={`${styles.sportChipBtn} ${
                      config.esporteFavorito === esp ? styles.sportChipActive : ""
                    }`}
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        esporteFavorito: esp,
                        posicaoFavorita: POSICAO_PADRAO_POR_ESPORTE[esp],
                      }))
                    }
                  >
                    {ICONE_ESPORTE[esp]} {esp}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Right Column: Estúdio do Personagem */}
          <section className={styles.panelCard} aria-labelledby="estudio-heading">
            <div className={styles.panelHeader}>
              <div>
                <h2 id="estudio-heading" className={styles.panelTitle}>
                  Estúdio do Personagem
                </h2>
                <p className={styles.panelSubtitle}>
                  Escolha os traços, cores e uniforme do seu avatar
                </p>
              </div>
            </div>

            {/* 4 Abas */}
            <div className={styles.tabsBar} role="tablist">
              {(
                [
                  { id: "rosto", label: "😊 Rosto" },
                  { id: "cabelo", label: "💇 Cabelo" },
                  { id: "uniforme", label: "👕 Uniforme" },
                  { id: "acessorios", label: "🏃 Acessórios" },
                ] as { id: AbaEstudio; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={aba === t.id}
                  className={`${styles.tabBtn} ${
                    aba === t.id ? styles.tabBtnActive : ""
                  }`}
                  onClick={() => setAba(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {aba === "rosto" && (
              <>
                <div className={styles.traitSection}>
                  <span className={styles.traitTitle}>Tom de Pele</span>
                  <div className={styles.swatchesRow}>
                    {TONS_PELE.map((cor) => (
                      <button
                        key={cor}
                        type="button"
                        className={`${styles.swatchBtn} ${
                          config.pele === cor ? styles.swatchBtnActive : ""
                        }`}
                        style={{ backgroundColor: cor }}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, pele: cor }))
                        }
                        aria-label={`Tom de pele ${cor}`}
                      />
                    ))}
                  </div>
                </div>

                <div className={styles.traitSection}>
                  <span className={styles.traitTitle}>Expressão</span>
                  <div className={styles.optionsGrid4}>
                    {(
                      [
                        { id: "confiante", label: "Confiante", emoji: "😊" },
                        { id: "focado", label: "Focado", emoji: "😤" },
                        { id: "resenha", label: "Resenha", emoji: "😉" },
                        { id: "marra", label: "Marra", emoji: "😏" },
                      ] as {
                        id: ExpressaoAvatar;
                        label: string;
                        emoji: string;
                      }[]
                    ).map((exp) => (
                      <button
                        key={exp.id}
                        type="button"
                        className={`${styles.optionCardBtn} ${
                          config.expressao === exp.id
                            ? styles.optionCardActive
                            : ""
                        }`}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, expressao: exp.id }))
                        }
                      >
                        <span className={styles.optionEmoji}>{exp.emoji}</span>
                        <span>{exp.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.traitSection}>
                  <span className={styles.traitTitle}>Barba</span>
                  <div className={styles.optionsGrid4}>
                    {(
                      [
                        { id: "nenhuma", label: "Sem barba" },
                        { id: "por_fazer", label: "Por fazer" },
                        { id: "cavanhaque", label: "Cavanhaque" },
                        { id: "cheia", label: "Cheia" },
                      ] as { id: BarbaAvatar; label: string }[]
                    ).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`${styles.optionCardBtn} ${
                          config.barba === b.id ? styles.optionCardActive : ""
                        }`}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, barba: b.id }))
                        }
                      >
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {aba === "cabelo" && (
              <>
                <div className={styles.traitSection}>
                  <span className={styles.traitTitle}>Estilo de Cabelo</span>
                  <div className={styles.optionsGrid3}>
                    {(
                      [
                        { id: "curto", label: "Curto" },
                        { id: "topete", label: "Topete" },
                        { id: "cacheado", label: "Cacheado" },
                        { id: "moicano", label: "Moicano" },
                        { id: "raspado", label: "Raspado" },
                        { id: "careca", label: "Careca" },
                      ] as { id: CabeloAvatar; label: string }[]
                    ).map((cab) => (
                      <button
                        key={cab.id}
                        type="button"
                        className={`${styles.optionCardBtn} ${
                          config.cabelo === cab.id ? styles.optionCardActive : ""
                        }`}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, cabelo: cab.id }))
                        }
                      >
                        <span>{cab.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.traitSection}>
                  <span className={styles.traitTitle}>Cor do Cabelo</span>
                  <div className={styles.swatchesRow}>
                    {CORES_CABELO.map((cor) => (
                      <button
                        key={cor}
                        type="button"
                        className={`${styles.swatchBtn} ${
                          config.corCabelo === cor ? styles.swatchBtnActive : ""
                        }`}
                        style={{ backgroundColor: cor }}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, corCabelo: cor }))
                        }
                        aria-label={`Cor do cabelo ${cor}`}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {aba === "uniforme" && (
              <>
                <div className={styles.traitSection}>
                  <span className={styles.traitTitle}>Cor do Uniforme</span>
                  <div className={styles.swatchesRow}>
                    {CORES_UNIFORME.map((cor) => (
                      <button
                        key={cor}
                        type="button"
                        className={`${styles.swatchBtn} ${
                          config.corUniforme === cor
                            ? styles.swatchBtnActive
                            : ""
                        }`}
                        style={{ backgroundColor: cor }}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, corUniforme: cor }))
                        }
                        aria-label={`Cor do uniforme ${cor}`}
                      />
                    ))}
                  </div>
                </div>

                <div className={styles.traitSection}>
                  <span className={styles.traitTitle}>Modelo da Camisa</span>
                  <div className={styles.optionsGrid4}>
                    {(
                      [
                        { id: "gola_v", label: "Gola V" },
                        { id: "classica", label: "Clássica" },
                        { id: "listrada", label: "Listrada" },
                        { id: "regata", label: "Regata" },
                      ] as { id: EstiloUniformeAvatar; label: string }[]
                    ).map((est) => (
                      <button
                        key={est.id}
                        type="button"
                        className={`${styles.optionCardBtn} ${
                          config.estiloUniforme === est.id
                            ? styles.optionCardActive
                            : ""
                        }`}
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            estiloUniforme: est.id,
                          }))
                        }
                      >
                        <span>{est.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {aba === "acessorios" && (
              <>
                <div className={styles.traitSection}>
                  <span className={styles.traitTitle}>Item Esportivo</span>
                  <div className={styles.optionsGrid4}>
                    {(
                      [
                        { id: "faixa", label: "Faixa na testa" },
                        { id: "nenhum", label: "Sem acessório" },
                        { id: "oculos", label: "Óculos esportivo" },
                        { id: "bone", label: "Boné p/ trás" },
                      ] as { id: AcessorioAvatar; label: string }[]
                    ).map((ac) => (
                      <button
                        key={ac.id}
                        type="button"
                        className={`${styles.optionCardBtn} ${
                          config.acessorio === ac.id
                            ? styles.optionCardActive
                            : ""
                        }`}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, acessorio: ac.id }))
                        }
                      >
                        <span>{ac.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {config.acessorio !== "nenhum" && (
                  <div className={styles.traitSection}>
                    <span className={styles.traitTitle}>Cor do Acessório</span>
                    <div className={styles.swatchesRow}>
                      {CORES_UNIFORME.map((cor) => (
                        <button
                          key={cor}
                          type="button"
                          className={`${styles.swatchBtn} ${
                            config.corAcessorio === cor
                              ? styles.swatchBtnActive
                              : ""
                          }`}
                          style={{ backgroundColor: cor }}
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              corAcessorio: cor,
                            }))
                          }
                          aria-label={`Cor do acessório ${cor}`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </main>
      </div>

      {/* Barra fixa inferior no Mobile (igual ao protótipo Mobile!) */}
      <div className={styles.mobileStickyBar}>
        <button
          type="button"
          className={styles.btnSave}
          disabled={salvando}
          onClick={handleSalvar}
        >
          ✓ {salvando ? "Salvando..." : "Salvar Avatar"}
        </button>
      </div>
    </div>
  );
}
