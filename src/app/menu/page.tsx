"use client";

import { useState, useEffect, useMemo, useCallback, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getToken, clearToken, getUsername, setUsername } from "../../services/tokenService";
import { ApiError } from "../../services/apiClient";
import { getCurrentUser } from "../../services/userService";
import { listarRachas, criarRacha, type Racha } from "../../services/rachaService";
import AvatarSvg from "../../components/AvatarSvg/AvatarSvg";
import { obterAvatarLocal, parseAvatarJson, type AvatarConfig } from "../../utils/avatar";
import styles from "./page.module.css";

type RachaComData = Racha & { data: string };

const ESPORTES = ["Futebol", "Basquete", "Vôlei"];

function EsporteIcon({ esporte }: { esporte: string }) {
  const props = {
    width: 28,
    height: 28,
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true,
  } as const;

  const traco = {
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;

  if (esporte === "Futebol") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="10" {...traco} />
        <path d="M12 8.5 15.3 10.9 14.1 14.8H9.9L8.7 10.9Z" {...traco} />
        <path d="M12 8.5V2M15.3 10.9l6.2-2M14.1 14.8 18 20M9.9 14.8 6 20M8.7 10.9l-6.2-2" {...traco} />
      </svg>
    );
  }

  if (esporte === "Basquete") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="10" {...traco} />
        <path d="M12 2v20M2 12h20" {...traco} />
        <path d="M4.9 4.9c3.5 3 3.5 11.2 0 14.2M19.1 4.9c-3.5 3-3.5 11.2 0 14.2" {...traco} />
      </svg>
    );
  }

  // Vôlei
  return (
    <svg {...props}>
      <circle cx="12" cy="12" r="10" {...traco} />
      <path d="M11.1 7.1a16.55 16.55 0 0 1 10.9 4" {...traco} />
      <path d="M12 12a12.6 12.6 0 0 1-8.7 5" {...traco} />
      <path d="M16.8 13.6a16.55 16.55 0 0 1-9 7.5" {...traco} />
      <path d="M20.7 17a12.8 12.8 0 0 0-8.7-5 13.3 13.3 0 0 1 0-10" {...traco} />
      <path d="M6.3 3.8a16.55 16.55 0 0 0 1.9 11.5" {...traco} />
    </svg>
  );
}

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toKey(ano: number, mes: number, dia: number) {
  return `${ano}-${pad(mes + 1)}-${pad(dia)}`;
}

function parseKey(key: string) {
  const [ano, mes, dia] = key.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

function formatData(key: string) {
  const d = parseKey(key);
  return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
}

// Remove acentos e deixa minúsculo, pra pesquisa ignorar "ô" vs "o", etc.
function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getIniciais(nome: string) {
  return nome
    .split(" ")
    .map((parte) => parte[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function MenuPage() {
  const router = useRouter();
  const [verificandoSessao, setVerificandoSessao] = useState(true);
  const [nomeUsuario, setNomeUsuario] = useState(() => getUsername() ?? "");
  const [meuAvatar, setMeuAvatar] = useState<AvatarConfig | null>(null);

  const [rachas, setRachas] = useState<Racha[]>([]);
  const [carregandoRachas, setCarregandoRachas] = useState(true);
  const [erroRachas, setErroRachas] = useState(false);

  const carregarRachas = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    setCarregandoRachas(true);
    setErroRachas(false);

    try {
      setRachas(await listarRachas(token));
    } catch (falha) {
      // Token inválido ou expirado: volta para o login
      if (falha instanceof ApiError && (falha.status === 401 || falha.status === 403)) {
        clearToken();
        router.replace("/login");
        return;
      }
      setErroRachas(true);
    } finally {
      setCarregandoRachas(false);
    }
  }, [router]);

  // ── Sessão: exige o token do login e valida com GET /api/v1/users/me ──
  useEffect(() => {
    const init = async () => {
      const token = getToken();
      if (!token) {
        router.replace("/login");
        return;
      }

      // Load rachas
      try {
        setCarregandoRachas(true);
        setErroRachas(false);
        const rachas = await listarRachas(token);
        setRachas(rachas);
      } catch (falha) {
        if (falha instanceof ApiError && (falha.status === 401 || falha.status === 403)) {
          clearToken();
          router.replace("/login");
          return;
        }
        setErroRachas(true);
      } finally {
        setCarregandoRachas(false);
      }

      const cancelado = false;
      setMeuAvatar(obterAvatarLocal());

      try {
        const usuario = await getCurrentUser(token);
        if (cancelado) return;
        const nomeExibicao = usuario.username || usuario.nome || "";
        if (nomeExibicao) {
          setNomeUsuario(nomeExibicao);
          setUsername(nomeExibicao);
        }
        const avatarRemoto = parseAvatarJson(usuario.avatarJson);
        if (avatarRemoto) {
          setMeuAvatar(avatarRemoto);
        }
        setVerificandoSessao(false);
      } catch (falha) {
        if (cancelado) return;
        if (falha instanceof ApiError && (falha.status === 401 || falha.status === 403)) {
          clearToken();
          router.replace("/login");
          return;
        }
        setVerificandoSessao(false);
      }
    };
    init();
    return () => {
      // cleanup if needed
    };
  }, [router]);

  const [busca, setBusca] = useState("");

  const [calendarioAberto, setCalendarioAberto] = useState(false);
  const [mesVisivel, setMesVisivel] = useState(() => {
    const hoje = new Date();
    return { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  });
  const [diaSelecionado, setDiaSelecionado] = useState<string | null>(null);

  const [criarAberto, setCriarAberto] = useState(false);
  const [nomeRacha, setNomeRacha] = useState("");
  const [descricaoRacha, setDescricaoRacha] = useState("");
  const [dataRacha, setDataRacha] = useState("");
  const [horarioRacha, setHorarioRacha] = useState("");
  const [esporteSelecionado, setEsporteSelecionado] = useState("");
  const [erroNome, setErroNome] = useState("");
  const [erroEsporte, setErroEsporte] = useState("");
  const [erroCriar, setErroCriar] = useState("");
  const [criando, setCriando] = useState(false);

  // ── Pesquisa ──
  const rachasFiltradas = useMemo(() => {
    const termo = normalizar(busca.trim());
    if (!termo) return rachas;
    return rachas.filter((r) =>
      normalizar(`${r.nome} ${r.esporte} ${r.descricao ?? ""} ${r.local ?? ""}`).includes(termo)
    );
  }, [busca, rachas]);

  // ── Calendário ──
  const rachasComData = useMemo(
    () => rachas.filter((r): r is RachaComData => Boolean(r.data)),
    [rachas]
  );

  const rachasPorDia = useMemo(() => {
    const mapa: Record<string, RachaComData[]> = {};
    rachasComData.forEach((r) => {
      if (!mapa[r.data]) mapa[r.data] = [];
      mapa[r.data].push(r);
    });
    return mapa;
  }, [rachasComData]);

  // ── Modais: fechar com Esc e travar o scroll da página ──
  const algumModalAberto = calendarioAberto || criarAberto;

  useEffect(() => {
    if (!algumModalAberto) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setCalendarioAberto(false);
        setCriarAberto(false);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflowAnterior;
    };
  }, [algumModalAberto]);

  function abrirCalendario() {
    const hoje = new Date();
    setMesVisivel({ ano: hoje.getFullYear(), mes: hoje.getMonth() });
    setDiaSelecionado(null);
    setCalendarioAberto(true);
  }

  function mudarMes(delta: number) {
    setMesVisivel(({ ano, mes }) => {
      const d = new Date(ano, mes + delta, 1);
      return { ano: d.getFullYear(), mes: d.getMonth() };
    });
    setDiaSelecionado(null);
  }

  function abrirCriar() {
    setNomeRacha("");
    setDescricaoRacha("");
    setDataRacha("");
    setHorarioRacha("");
    setEsporteSelecionado("");
    setErroNome("");
    setErroEsporte("");
    setErroCriar("");
    setCriando(false);
    setCriarAberto(true);
  }

  async function handleCriar(e: FormEvent) {
    e.preventDefault();
    setErroCriar("");

    const nome = nomeRacha.trim();
    let valido = true;

    if (!nome) {
      setErroNome("Informe o nome da racha");
      valido = false;
    }

    if (!esporteSelecionado) {
      setErroEsporte("Escolha um esporte");
      valido = false;
    }

    if (!valido) return;

    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setCriando(true);

    try {
      await criarRacha(token, {
        nome,
        descricao: descricaoRacha.trim(),
        esporte: esporteSelecionado,
        data: dataRacha || undefined,
        horario: horarioRacha || undefined,
      });
    } catch (falha) {
      if (falha instanceof ApiError && (falha.status === 401 || falha.status === 403)) {
        clearToken();
        router.replace("/login");
        return;
      }

      if (falha instanceof ApiError && falha.status === 0) {
        setErroCriar(falha.message);
      } else if (falha instanceof ApiError && falha.status === 400) {
        setErroCriar("Dados inválidos para criar a racha. Verifique os campos.");
      } else {
        setErroCriar("Não foi possível criar a racha. Tente novamente.");
      }

      setCriando(false);
      return;
    }

    setCriando(false);
    setBusca("");
    setCriarAberto(false);
    await carregarRachas();
  }

  function handleLogout() {
    clearToken();
    router.replace("/login");
  }

  const { ano, mes } = mesVisivel;
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const celulas: (number | null)[] = [
    ...Array<null>(primeiroDiaSemana).fill(null),
    ...Array.from({ length: diasNoMes }, (_, i) => i + 1),
  ];

  const hoje = new Date();
  const hojeKey = toKey(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());

  const prefixoMes = `${ano}-${pad(mes + 1)}`;
  const jogosDoMes = rachasComData.filter((r) => r.data.startsWith(prefixoMes));
  const jogosExibidos = (
    diaSelecionado ? (rachasPorDia[diaSelecionado] ?? []) : jogosDoMes
  )
    .slice()
    .sort((a, b) =>
      (a.data + (a.horario ?? "")).localeCompare(b.data + (b.horario ?? ""))
    );
  const tituloLista = diaSelecionado
    ? `Jogos em ${formatData(diaSelecionado)}`
    : `Jogos de ${MESES[mes]}`;

  // Evita mostrar o menu (e piscar dados) antes de confirmar que há usuário logado
  if (verificandoSessao) {
    return <div className={styles.page} />;
  }

  return (
    <div className={styles.page}>
      {/* ── Header ── */}
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <Link href="/menu" className={styles.logo} id="menu-logo">
            <span className={styles.logoIcon} aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M8 21h8M12 17v4M7 4H4a1 1 0 0 0-1 1v3c0 2.21 1.79 4 4 4h1M17 4h3a1 1 0 0 1 1 1v3c0 2.21-1.79 4-4 4h-1M7 4h10v8a5 5 0 0 1-10 0V4Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            Racha<span className={styles.logoPlus}>+</span>
          </Link>

          <div className={styles.userArea}>
            <Link
              href="/avatar"
              className={styles.avatarNavBtn}
              id="menu-criar-avatar-link"
              title="Criar ou personalizar seu Avatar"
            >
              {meuAvatar ? (
                <AvatarSvg config={meuAvatar} size={30} showNumber={false} />
              ) : (
                <div className={styles.avatar} aria-hidden="true">
                  {getIniciais(nomeUsuario) || "?"}
                </div>
              )}
              <span className={styles.userName}>{nomeUsuario}</span>
              <span className={styles.avatarEditPill}>Avatar</span>
            </Link>
            <button
              type="button"
              id="menu-logout-btn"
              className={styles.logoutBtn}
              onClick={handleLogout}
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      {/* ── Main ── */}
      <main className={styles.main}>
        <section className={styles.welcome}>
          <h1 className={styles.welcomeTitle}>
            Olá{nomeUsuario ? `, ${nomeUsuario}` : ""} 👋
          </h1>
          <p className={styles.welcomeSubtitle}>Pronto pra organizar sua próxima racha?</p>
        </section>

        <section className={styles.actionsRow}>
          <h2 className={styles.sectionTitle}>Minhas rachas</h2>
          <div className={styles.actionButtons}>
            <button
              type="button"
              id="menu-calendar-btn"
              className={styles.calendarBtn}
              onClick={abrirCalendario}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                <path d="M3 10h18M8 2v4M16 2v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Calendário
            </button>
            <button
              type="button"
              id="menu-criar-racha-btn"
              className={styles.createBtn}
              onClick={abrirCriar}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Criar racha
            </button>
          </div>
        </section>

        {/* ── Pesquisa ── */}
        {rachas.length > 0 && (
          <div className={styles.searchWrap}>
            <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
              <path d="m21 21-4.3-4.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              id="menu-search-input"
              type="search"
              placeholder="Pesquisar por nome, descrição, esporte ou local..."
              aria-label="Pesquisar rachas"
              autoComplete="off"
              className={styles.searchInput}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            {busca && (
              <button
                type="button"
                id="menu-search-clear"
                className={styles.searchClear}
                onClick={() => setBusca("")}
                aria-label="Limpar pesquisa"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
          </div>
        )}

        {carregandoRachas ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyText}>Carregando suas rachas...</p>
          </div>
        ) : erroRachas ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyText}>Não foi possível carregar suas rachas.</p>
            <button
              type="button"
              id="menu-retry-rachas"
              className={styles.emptyCreateLink}
              onClick={carregarRachas}
            >
              Tentar novamente
            </button>
          </div>
        ) : rachas.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon} aria-hidden="true">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                <path d="M3 10h18M8 2v4M16 2v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <p className={styles.emptyText}>Você ainda não tem nenhuma racha marcada.</p>
            <button
              type="button"
              id="menu-empty-criar-link"
              className={styles.emptyCreateLink}
              onClick={abrirCriar}
            >
              Criar minha primeira racha
            </button>
          </div>
        ) : rachasFiltradas.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon} aria-hidden="true">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
                <path d="m21 21-4.3-4.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <p className={styles.emptyText}>Nenhuma racha encontrada para “{busca}”.</p>
            <button
              type="button"
              id="menu-empty-clear-search"
              className={styles.emptyCreateLink}
              onClick={() => setBusca("")}
            >
              Limpar pesquisa
            </button>
          </div>
        ) : (
          <div className={styles.grid}>
            {rachasFiltradas.map((racha) => (
              <Link href={`/racha?id=${racha.id}`} key={racha.id} className={styles.card} id={`racha-card-${racha.id}`}>
                <div className={styles.cardHeader}>
                  <span className={styles.sportBadge}>{racha.esporte}</span>
                  {racha.status === "FINALIZADO" && (
                    <span className={styles.finishedBadge}>Histórico</span>
                  )}
                </div>

                <h3 className={styles.cardTitle}>{racha.nome}</h3>

                {racha.descricao && <p className={styles.cardDesc}>{racha.descricao}</p>}

                <div className={styles.cardInfo}>
                  <div className={styles.infoRow}>
                    <svg className={styles.infoIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                      <path d="M3 10h18M8 2v4M16 2v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    {racha.data
                      ? `${formatData(racha.data)}${racha.horario ? ` às ${racha.horario}` : ""}`
                      : "Data a definir"}
                  </div>
                  <div className={styles.infoRow}>
                    <svg className={styles.infoIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      <circle cx="12" cy="10" r="3" stroke="currentColor" strokeWidth="2" />
                    </svg>
                    {racha.local ?? "Local a definir"}
                  </div>
                </div>

                <div className={styles.progressWrap}>
                  {racha.vagas ? (
                    <>
                      <div className={styles.progressBar}>
                        <div
                          className={styles.progressFill}
                          style={{ width: `${(racha.confirmados / racha.vagas) * 100}%` }}
                        />
                      </div>
                      <span className={styles.progressText}>
                        {racha.confirmados}/{racha.vagas} confirmados
                      </span>
                    </>
                  ) : (
                    <span className={styles.progressText}>
                      {racha.confirmados} {racha.confirmados === 1 ? "confirmado" : "confirmados"}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {/* ── Modal de Criar Racha ── */}
      {criarAberto && (
        <div className={styles.overlay} onClick={() => setCriarAberto(false)}>
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="criar-racha-titulo"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 id="criar-racha-titulo" className={styles.modalTitle}>
                Criar nova racha
              </h2>
              <button
                type="button"
                id="criar-racha-close-btn"
                className={styles.closeBtn}
                onClick={() => setCriarAberto(false)}
                aria-label="Fechar"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <form className={styles.createForm} noValidate onSubmit={handleCriar}>
              {erroCriar && (
                <div className={styles.formGlobalError} role="alert">
                  {erroCriar}
                </div>
              )}

              {/* Nome */}
              <div className={styles.fieldGroup}>
                <label htmlFor="criar-racha-nome" className={styles.label}>
                  Nome da racha *
                </label>
                <input
                  id="criar-racha-nome"
                  type="text"
                  maxLength={40}
                  placeholder="Ex: Pelada de Quinta"
                  autoComplete="off"
                  autoFocus
                  disabled={criando}
                  className={`${styles.input} ${erroNome ? styles.inputError : ""}`}
                  value={nomeRacha}
                  onChange={(e) => {
                    setNomeRacha(e.target.value);
                    if (erroNome) setErroNome("");
                    if (erroCriar) setErroCriar("");
                  }}
                />
                {erroNome && <span className={styles.errorText}>{erroNome}</span>}
              </div>

              {/* Descrição */}
              <div className={styles.fieldGroup}>
                <label htmlFor="criar-racha-descricao" className={styles.label}>
                  Descrição (opcional)
                </label>
                <textarea
                  id="criar-racha-descricao"
                  maxLength={255}
                  placeholder="Ex: Futebol society toda quinta às 20h na Arena Central"
                  rows={3}
                  disabled={criando}
                  className={styles.textarea}
                  value={descricaoRacha}
                  onChange={(e) => {
                    setDescricaoRacha(e.target.value);
                    if (erroCriar) setErroCriar("");
                  }}
                />
              </div>

              {/* Data e Horário (opcionais) */}
              <div className={styles.dateTimeGrid}>
                <div className={styles.fieldGroup}>
                  <label htmlFor="criar-racha-data" className={styles.label}>
                    Data (opcional)
                  </label>
                  <input
                    id="criar-racha-data"
                    type="date"
                    disabled={criando}
                    className={styles.input}
                    value={dataRacha}
                    onChange={(e) => {
                      setDataRacha(e.target.value);
                      if (erroCriar) setErroCriar("");
                    }}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="criar-racha-horario" className={styles.label}>
                    Horário (opcional)
                  </label>
                  <input
                    id="criar-racha-horario"
                    type="time"
                    disabled={criando}
                    className={styles.input}
                    value={horarioRacha}
                    onChange={(e) => {
                      setHorarioRacha(e.target.value);
                      if (erroCriar) setErroCriar("");
                    }}
                  />
                </div>
              </div>

              {/* Esporte */}
              <fieldset className={styles.fieldset}>
                <legend className={styles.legend}>Esporte *</legend>
                <div className={styles.sportGrid}>
                  {ESPORTES.map((esporte) => (
                    <label key={esporte} className={styles.sportOption}>
                      <input
                        type="radio"
                        name="esporte"
                        value={esporte}
                        disabled={criando}
                        checked={esporteSelecionado === esporte}
                        onChange={() => {
                          setEsporteSelecionado(esporte);
                          if (erroEsporte) setErroEsporte("");
                          if (erroCriar) setErroCriar("");
                        }}
                        className={styles.sportRadio}
                      />
                      <span className={styles.sportChip}>
                        <EsporteIcon esporte={esporte} />
                        <span>{esporte}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {erroEsporte && <span className={styles.errorText}>{erroEsporte}</span>}
              </fieldset>

              <button
                type="submit"
                id="criar-racha-submit-btn"
                className={styles.submitBtn}
                disabled={criando}
              >
                {criando ? (
                  <>
                    <span className={styles.spinner} aria-hidden="true" />
                    <span>Criando racha...</span>
                  </>
                ) : (
                  "Criar racha"
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal do Calendário ── */}
      {calendarioAberto && (
        <div className={styles.overlay} onClick={() => setCalendarioAberto(false)}>
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendario-titulo"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 id="calendario-titulo" className={styles.modalTitle}>
                Calendário de jogos
              </h2>
              <button
                type="button"
                id="calendar-close-btn"
                className={styles.closeBtn}
                onClick={() => setCalendarioAberto(false)}
                aria-label="Fechar calendário"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <div className={styles.monthNav}>
              <button
                type="button"
                id="calendar-prev-btn"
                className={styles.navBtn}
                onClick={() => mudarMes(-1)}
                aria-label="Mês anterior"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <span className={styles.monthLabel}>
                {MESES[mes]} {ano}
              </span>
              <button
                type="button"
                id="calendar-next-btn"
                className={styles.navBtn}
                onClick={() => mudarMes(1)}
                aria-label="Próximo mês"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="m9 18 6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <div className={styles.weekdays} aria-hidden="true">
              {DIAS_SEMANA.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className={styles.daysGrid}>
              {celulas.map((dia, i) => {
                if (dia === null) return <span key={`vazio-${i}`} />;

                const key = toKey(ano, mes, dia);
                const jogos = rachasPorDia[key];
                const classes = [
                  styles.day,
                  jogos ? styles.dayHasGame : "",
                  key === hojeKey ? styles.dayToday : "",
                  key === diaSelecionado ? styles.daySelected : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    type="button"
                    key={key}
                    className={classes}
                    onClick={() => setDiaSelecionado((prev) => (prev === key ? null : key))}
                    aria-pressed={key === diaSelecionado}
                    aria-label={`${dia} de ${MESES[mes]}${jogos ? `, ${jogos.length} jogo(s)` : ""}`}
                  >
                    {dia}
                    {jogos && <span className={styles.dayDot} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <div className={styles.gamesList}>
              <h3 className={styles.gamesTitle}>{tituloLista}</h3>
              {jogosExibidos.length === 0 ? (
                <p className={styles.gamesEmpty}>Nenhum jogo marcado.</p>
              ) : (
                jogosExibidos.map((r) => (
                  <Link href={`/racha?id=${r.id}`} key={r.id} className={styles.gameItem}>
                    <span className={styles.gameTime}>{r.horario ?? "--:--"}</span>
                    <span className={styles.gameInfo}>
                      <span className={styles.gameName}>{r.nome}</span>
                      <span className={styles.gameLocal}>
                        {diaSelecionado
                          ? (r.local ?? "Local a definir")
                          : `${formatData(r.data)} · ${r.local ?? "Local a definir"}`}
                      </span>
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}