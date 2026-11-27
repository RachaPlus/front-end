"use client";

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getToken,
  clearToken,
  getUsername,
  isDemoToken,
} from "../../services/tokenService";
import { ApiError } from "../../services/apiClient";
import { getCurrentUser, salvarAvatarUsuario } from "../../services/userService";
import AvatarSvg from "../../components/AvatarSvg/AvatarSvg";
import PositionBadge from "../../components/PositionBadge/PositionBadge";
import EntradaRapidaModal from "../../components/EntradaRapidaModal/EntradaRapidaModal";
import SalaAoVivoPanel from "../../components/SalaAoVivoPanel/SalaAoVivoPanel";
import { POSICOES_POR_ESPORTE } from "../../constants/posicoes";
import {
  gerarAvatarDeterministico,
  parseAvatarJson,
  salvarAvatarLocal,
  type AvatarConfig,
} from "../../utils/avatar";
import {
  obterRacha,
  obterConviteRacha,
  obterEstadoRacha,
  entrarNoRacha,
  listarMembros,
  adicionarMembro,
  atualizarMembro,
  removerMembro,
  avaliarMembro,
  equilibrarTimes,
  iniciarPartidaRacha,
  executarAcaoPartidaRacha,
  finalizarRachaAPI,
  type MembroRacha,
  type EstadoRachaAPI,
  type PartidaAtivaAPI,
  type PartidaHistoricoAPI,
  type StatusRacha,
  type AvaliarMembroPayload,
  type TipoAvaliacao,
  type AtributoEsporteChave,
} from "../../services/rachaService";
import AvaliarJogadorModal from "../../components/AvaliarJogadorModal/AvaliarJogadorModal";
import ConviteModal from "../../components/ConviteModal/ConviteModal";
import CompartilharConviteModal from "../../components/Convite/CompartilharConviteModal";
import SolicitacoesModal from "../../components/Convite/SolicitacoesModal";
import VotacaoMvpModal from "../../components/Mvp/VotacaoMvpModal";
import RankingMvpModal from "../../components/Mvp/RankingMvpModal";
import PartidaLiveBar from "../../components/PartidaLiveBar/PartidaLiveBar";
import TimesPanel, {
  type TimeEquilibrado,
  type JogadorTime,
} from "../../components/TimesPanel/TimesPanel";
import styles from "./page.module.css";

export type EsporteChave = "FUTEBOL" | "BASQUETE" | "VOLEI";

export interface Player {
  id: string;
  name: string;
  position: string;
  rating: number; // 0.5 to 5.0
  minhaNota?: number | null;
  totalAvaliacoes?: number;
  meuTipoAvaliacao?: TipoAvaliacao | null;
  meusAtributos?: Partial<Record<AtributoEsporteChave, number>> | null;
  mediaAtributos?: Partial<Record<AtributoEsporteChave, number>>;
  confirmed: boolean;
  userId?: string;
  username?: string;
  papel?: "ADMIN" | "PLAYER";
  avatar?: AvatarConfig | null;
}

const FORMATOS_POR_ESPORTE: Record<
  EsporteChave,
  { opcoes: string[]; padrao: string }
> = {
  FUTEBOL: { opcoes: ["5x5", "6x6", "7x7", "8x8", "11x11"], padrao: "7x7" },
  BASQUETE: { opcoes: ["2x2", "3x3", "4x4", "5x5"], padrao: "5x5" },
  VOLEI: { opcoes: ["2x2", "4x4", "5x5", "6x6"], padrao: "6x6" },
};

const CORES_TIMES = [
  "#34d35a",
  "#3b82f6",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
];

function identificarEsporte(esporteBruto?: string): EsporteChave {
  const limpo = (esporteBruto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (limpo.includes("basquet")) return "BASQUETE";
  if (limpo.includes("volei")) return "VOLEI";
  return "FUTEBOL";
}

function assinarNada() {
  return () => {};
}

function snapshotServidorVazio() {
  return "";
}

function snapshotHidratadoCliente() {
  return true;
}

function snapshotHidratadoServidor() {
  return false;
}

function snapshotTokenCliente() {
  return getToken() ?? "";
}

function snapshotUsernameCliente() {
  return getUsername() ?? "";
}

function snapshotOriginCliente() {
  return typeof window === "undefined" ? "" : window.location.origin;
}

function membroParaPlayer(m: MembroRacha, confirmed = true): Player {
  return {
    id: m.id,
    name: m.nome,
    position: m.posicao || "Meio-Campista",
    rating: m.notaInicial,
    minhaNota: m.minhaNota ?? null,
    totalAvaliacoes: m.totalAvaliacoes ?? 0,
    meuTipoAvaliacao: m.meuTipoAvaliacao ?? null,
    meusAtributos: m.meusAtributos ?? null,
    mediaAtributos: m.mediaAtributos ?? {},
    confirmed,
    userId: m.userId,
    username: m.username,
    papel: m.papel,
    avatar: parseAvatarJson(m.avatarJson),
  };
}

export default function RachaDetailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rachaId = searchParams.get("id") || "";
  const isConvite = searchParams.get("convite") === "1";

  // Client session from localStorage / location. Server snapshot stays empty so SSR matches.
  const hidratado = useSyncExternalStore(
    assinarNada,
    snapshotHidratadoCliente,
    snapshotHidratadoServidor
  );
  const tokenSnapshot = useSyncExternalStore(
    assinarNada,
    snapshotTokenCliente,
    snapshotServidorVazio
  );
  const [sessaoInvalidada, setSessaoInvalidada] = useState(false);
  const estaLogado = !sessaoInvalidada && tokenSnapshot.length > 0;
  const ehModoDemo = !sessaoInvalidada && isDemoToken(tokenSnapshot);
  const usernameStorage = useSyncExternalStore(
    assinarNada,
    snapshotUsernameCliente,
    snapshotServidorVazio
  );
  const [usernameApi, setUsernameApi] = useState("");
  const usuarioLogadoUsername = usernameApi || usernameStorage;
  const [usuarioLogadoId, setUsuarioLogadoId] = useState<string>("");
  const guestMemberIdStorage = useSyncExternalStore(
    assinarNada,
    () => {
      if (!rachaId || typeof window === "undefined") return "";
      return localStorage.getItem(`rachaplus:guest:racha:${rachaId}`) || "";
    },
    snapshotServidorVazio
  );
  const [guestMemberIdLocal, setGuestMemberIdLocal] = useState("");
  const inviteOrigin = useSyncExternalStore(
    assinarNada,
    snapshotOriginCliente,
    snapshotServidorVazio
  );

  // Racha state
  const [rachaNome, setRachaNome] = useState("Carregando...");
  const [esporteChave, setEsporteChave] = useState<EsporteChave>("FUTEBOL");
  const [rachaStatus, setRachaStatus] = useState<StatusRacha>("ABERTO");
  const [carregandoParaId, setCarregandoParaId] = useState(rachaId);
  const [carregandoDados, setCarregandoDados] = useState(true);
  if (carregandoParaId !== rachaId) {
    setCarregandoParaId(rachaId);
    setCarregandoDados(true);
    setGuestMemberIdLocal("");
  }
  const guestMemberId = guestMemberIdLocal || guestMemberIdStorage;

  // Players, Balanced Teams & Live Match state
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<string>("7x7");
  const [teams, setTeams] = useState<TimeEquilibrado[]>([]);
  const [deFora, setDeFora] = useState<JogadorTime[]>([]);
  const [deForaMediaOvr, setDeForaMediaOvr] = useState<number>(0);
  const [abaPainelDireito, setAbaPainelDireito] = useState<"sala" | "times">("sala");
  const [partidaAtual, setPartidaAtual] = useState<PartidaAtivaAPI | null>(null);
  const [partidasHistorico, setPartidasHistorico] = useState<PartidaHistoricoAPI[]>([]);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);
  const [processandoPartida, setProcessandoPartida] = useState<boolean>(false);
  const [equilibrandoTimes, setEquilibrandoTimes] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showConviteModal, setShowConviteModal] = useState(false);
  const [showCompartilharConviteModal, setShowCompartilharConviteModal] =
    useState(false);
  const [showSolicitacoesModal, setShowSolicitacoesModal] = useState(false);
  const [showVotacaoMvpModal, setShowVotacaoMvpModal] = useState(false);
  const [showRankingMvpModal, setShowRankingMvpModal] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [showIniciarModal, setShowIniciarModal] = useState(false);
  const [timeASelecionado, setTimeASelecionado] = useState<number>(1);
  const [timeBSelecionado, setTimeBSelecionado] = useState<number>(2);
  const [duracaoMinutos, setDuracaoMinutos] = useState<number>(10);
  const [intervaloMinutos, setIntervaloMinutos] = useState<number>(2);
  const [metaPontos, setMetaPontos] = useState<number>(0);
  const [melhorDeSets, setMelhorDeSets] = useState<number>(3);
  const [usarCronometroPartida, setUsarCronometroPartida] =
    useState<boolean>(true);
  const [entrandoConvidado, setEntrandoConvidado] = useState(false);
  const [erroGuest, setErroGuest] = useState("");
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [avaliandoPlayer, setAvaliandoPlayer] = useState<Player | null>(null);

  // Form state for add/edit/rate player
  const [formName, setFormName] = useState("");
  const [formPosition, setFormPosition] = useState<string>("Goleiro");
  const [formRating, setFormRating] = useState<number>(4);
  const [salvandoJogador, setSalvandoJogador] = useState(false);
  const [salvandoAvaliacao, setSalvandoAvaliacao] = useState(false);
  const [erroModal, setErroModal] = useState("");
  const [erroAvaliacao, setErroAvaliacao] = useState("");

  const formatOptions = FORMATOS_POR_ESPORTE[esporteChave].opcoes;
  const posicoesDisponiveis = POSICOES_POR_ESPORTE[esporteChave];

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  const estadoInicialAplicadoRef = useRef(false);
  const partidaAtivaAnteriorRef = useRef(false);

  const aplicarEstadoRacha = useCallback((est: EstadoRachaAPI) => {
    setRachaStatus(est.status);
    setClockOffsetMs(est.servidorAgoraEpochMs - Date.now());
    setPartidaAtual(est.partidaAtual);
    setPartidasHistorico(est.partidas);
    if (est.formato) {
      setSelectedFormat(est.formato);
    }

    const ativaAgora = Boolean(est.partidaAtual?.ativa);
    const deveIrParaTimes =
      est.status === "FINALIZADO" ||
      (ativaAgora && !partidaAtivaAnteriorRef.current) ||
      (!estadoInicialAplicadoRef.current && est.times.length > 0);

    if (deveIrParaTimes) {
      setAbaPainelDireito("times");
    }

    estadoInicialAplicadoRef.current = true;
    partidaAtivaAnteriorRef.current = ativaAgora;

    if (est.times.length > 0) {
      setTeams(
        est.times.map((t, idx) => ({
          id: t.id || idx + 1,
          nome: t.nome || `Time ${idx + 1}`,
          cor: CORES_TIMES[idx % CORES_TIMES.length],
          mediaOvr: t.mediaOvr,
          jogadores: t.jogadores.map((j) => ({
            id: j.id,
            nome: j.nome,
            posicao: j.posicao,
            nota: j.notaInicial,
          })),
        }))
      );
      setDeFora(
        (est.deFora?.jogadores ?? []).map((j) => ({
          id: j.id,
          nome: j.nome,
          posicao: j.posicao,
          nota: j.notaInicial,
        }))
      );
      setDeForaMediaOvr(est.deFora?.mediaOvr ?? 0);
    }
  }, []);

  // Load racha details, members, and current user from API (supports logged-in and unlogged guests)
  useEffect(() => {
    const token = getToken();

    if (!rachaId) {
      router.replace(token ? "/menu" : "/login");
      return;
    }

    const salvoGuest =
      typeof window !== "undefined"
        ? localStorage.getItem(`rachaplus:guest:racha:${rachaId}`) || ""
        : "";

    let cancelado = false;

    if (token) {
      getCurrentUser(token)
        .then((u) => {
          if (cancelado) return;
          if (u.id) setUsuarioLogadoId(String(u.id));
          const uname = u.username || u.nome || "";
          if (uname) setUsernameApi(uname);
        })
        .catch(() => {
          // Ignora falha silenciosa na identificação secundária
        });
    }

    const carregar = async () => {
      if (!token) {
        const convite = await obterConviteRacha(rachaId, null);
        return [convite.racha, convite.membros] as const;
      }

      if (isConvite) {
        try {
          await entrarNoRacha(rachaId, token);
        } catch {
          // Segue para tentar carregar normalmente
        }
      }

      try {
        return await Promise.all([
          obterRacha(token, rachaId),
          listarMembros(token, rachaId),
        ]);
      } catch (falha) {
        if (falha instanceof ApiError && falha.status === 403) {
          await entrarNoRacha(rachaId, token);
          showToast("Você entrou no racha pelo convite!");
          return await Promise.all([
            obterRacha(token, rachaId),
            listarMembros(token, rachaId),
          ]);
        }
        throw falha;
      }
    };

    carregar()
      .then(([dadosRacha, listaMembros]) => {
        if (cancelado) return;
        const chave = identificarEsporte(dadosRacha.esporte);
        setRachaNome(dadosRacha.nome || "Detalhes do Racha");
        setEsporteChave(chave);
        setSelectedFormat(FORMATOS_POR_ESPORTE[chave].padrao);
        setPlayers(
          listaMembros.map((m) => ({
            id: m.id,
            name: m.nome,
            position: m.posicao || POSICOES_POR_ESPORTE[chave][0],
            rating: m.notaInicial,
            minhaNota: m.minhaNota ?? null,
            totalAvaliacoes: m.totalAvaliacoes ?? 0,
            meuTipoAvaliacao: m.meuTipoAvaliacao ?? null,
            meusAtributos: m.meusAtributos ?? null,
            mediaAtributos: m.mediaAtributos ?? {},
            confirmed: true,
            userId: m.userId,
            username: m.username,
            papel: m.papel,
            avatar: parseAvatarJson(m.avatarJson),
          }))
        );

        if (dadosRacha.status) {
          setRachaStatus(dadosRacha.status);
        }

        obterEstadoRacha(rachaId, token)
          .then((est) => {
            if (!cancelado) aplicarEstadoRacha(est);
          })
          .catch(() => {
            // Ignora falha silenciosa de estado inicial
          });

        if (!token && isConvite && !salvoGuest && dadosRacha.status !== "FINALIZADO") {
          setShowGuestModal(true);
        }
      })
      .catch((falha) => {
        if (cancelado) return;
        if (token && falha instanceof ApiError && falha.status === 401) {
          clearToken();
          setSessaoInvalidada(true);
          obterConviteRacha(rachaId, null)
            .then((convite) => {
              if (cancelado) return;
              const chave = identificarEsporte(convite.racha.esporte);
              setRachaNome(convite.racha.nome || "Detalhes do Racha");
              setEsporteChave(chave);
              setSelectedFormat(FORMATOS_POR_ESPORTE[chave].padrao);
              setPlayers(
                convite.membros.map((m) => ({
                  id: m.id,
                  name: m.nome,
                  position: m.posicao || POSICOES_POR_ESPORTE[chave][0],
                  rating: m.notaInicial,
                  confirmed: true,
                  userId: m.userId,
                  username: m.username,
                  papel: m.papel,
                }))
              );
            })
            .catch(() => {
              router.replace("/login");
            });
          return;
        }
        showToast(
          falha instanceof Error
            ? falha.message
            : "Não foi possível carregar os dados do racha."
        );
      })
      .finally(() => {
        if (!cancelado) setCarregandoDados(false);
      });

    return () => {
      cancelado = true;
    };
  }, [rachaId, isConvite, router, showToast, aplicarEstadoRacha]);

  // Live polling for scoreboard, timer, and drawn teams (every 4s while racha is active)
  useEffect(() => {
    if (!rachaId || ehModoDemo || rachaStatus === "FINALIZADO") return;
    const token = getToken();
    const intervalId = setInterval(() => {
      obterEstadoRacha(rachaId, token)
        .then((est) => aplicarEstadoRacha(est))
        .catch(() => {
          // Ignora falha transitória de rede
        });
    }, 4000);
    return () => clearInterval(intervalId);
  }, [rachaId, ehModoDemo, rachaStatus, aplicarEstadoRacha]);

  const confirmedCount = useMemo(
    () => players.filter((p) => p.confirmed).length,
    [players]
  );
  const totalCount = players.length;

  // Check if a player card belongs to the currently logged-in user
  const ehProprioUsuario = useCallback(
    (player: Player): boolean => {
      if (usuarioLogadoId && player.userId && player.userId === usuarioLogadoId) {
        return true;
      }
      if (usuarioLogadoUsername) {
        const alvo = usuarioLogadoUsername.trim().toLowerCase();
        if (player.username && player.username.trim().toLowerCase() === alvo) {
          return true;
        }
        if (player.name.trim().toLowerCase() === alvo) {
          return true;
        }
      }
      return false;
    },
    [usuarioLogadoId, usuarioLogadoUsername]
  );

  // Admin check: only the racha creator (ADMIN) can manage players, format, and team draw
  const ehAdmin = useMemo(() => {
    if (ehModoDemo) return true;
    if (!estaLogado) return false;
    return players.some((p) => p.papel === "ADMIN" && ehProprioUsuario(p));
  }, [ehModoDemo, estaLogado, players, ehProprioUsuario]);

  const ehFinalizado = rachaStatus === "FINALIZADO";
  const podeGerenciar = ehAdmin && !ehFinalizado;

  const meuJogadorId = useMemo(() => {
    if (estaLogado) {
      return players.find((p) => ehProprioUsuario(p))?.id;
    }
    return guestMemberId || undefined;
  }, [estaLogado, players, ehProprioUsuario, guestMemberId]);

  const jaParticipa = useMemo(() => {
    if (estaLogado) {
      return players.some((p) => ehProprioUsuario(p));
    }
    return Boolean(
      guestMemberId && players.some((p) => p.id === guestMemberId)
    );
  }, [estaLogado, players, ehProprioUsuario, guestMemberId]);

  const mapaAvatares = useMemo(() => {
    const map = new Map<string, AvatarConfig | null | undefined>();
    for (const p of players) {
      map.set(p.id, p.avatar);
    }
    return map;
  }, [players]);

  const timesComAvatares = useMemo(
    () =>
      teams.map((t) => ({
        ...t,
        jogadores: t.jogadores.map((j) => ({
          ...j,
          avatar: j.avatar ?? mapaAvatares.get(j.id) ?? null,
        })),
      })),
    [teams, mapaAvatares]
  );

  const deForaComAvatares = useMemo(
    () =>
      deFora.map((j) => ({
        ...j,
        avatar: j.avatar ?? mapaAvatares.get(j.id) ?? null,
      })),
    [deFora, mapaAvatares]
  );

  const totalNosTimes = useMemo(
    () => teams.reduce((acc, t) => acc + t.jogadores.length, 0),
    [teams]
  );

  const abrirModalConvidado = () => {
    setErroGuest("");
    setShowGuestModal(true);
  };

  const handleEntradaRapidaSubmit = async (dados: {
    nome: string;
    posicao: string;
    avatar: AvatarConfig;
  }) => {
    const nomeLimpo = dados.nome.trim();
    if (!nomeLimpo) {
      setErroGuest("Informe seu apelido para continuar.");
      return;
    }
    if (entrandoConvidado) return;

    setEntrandoConvidado(true);
    setErroGuest("");
    const token = getToken();
    const avatarJson = JSON.stringify(dados.avatar);
    salvarAvatarLocal(dados.avatar);

    try {
      if (token) {
        await salvarAvatarUsuario(token, dados.avatar).catch(() => {});
      }

      const salvo = await entrarNoRacha(rachaId, token, {
        nome: nomeLimpo,
        posicao: dados.posicao,
        avatarJson,
      });

      if (!token && typeof window !== "undefined" && salvo.id) {
        localStorage.setItem(`rachaplus:guest:racha:${rachaId}`, salvo.id);
        setGuestMemberIdLocal(salvo.id);
      }

      setPlayers((prev) => {
        const idx = prev.findIndex(
          (p) =>
            p.id === salvo.id ||
            (token && ehProprioUsuario(p)) ||
            (!token && guestMemberId && p.id === guestMemberId)
        );
        const atualizado = membroParaPlayer(
          {
            ...salvo,
            nome: salvo.nome || nomeLimpo,
            posicao: salvo.posicao || dados.posicao,
            avatarJson,
          },
          true
        );
        if (idx >= 0) {
          const copia = [...prev];
          copia[idx] = { ...copia[idx], ...atualizado };
          return copia;
        }
        return [...prev, atualizado];
      });

      setShowGuestModal(false);
      showToast(
        jaParticipa
          ? "Seu avatar e posição foram atualizados!"
          : "Presença e avatar confirmados no racha!"
      );
    } catch (falha) {
      setErroGuest(
        falha instanceof Error
          ? falha.message
          : "Não foi possível salvar sua participação."
      );
    } finally {
      setEntrandoConvidado(false);
    }
  };

  const loginRedirectUrl = rachaId
    ? `/login?redirect=${encodeURIComponent(`/racha?id=${rachaId}&convite=1`)}`
    : "/login";

  // Toggle player confirmed state (local attendance control)
  const toggleConfirmed = (id: string) => {
    setPlayers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, confirmed: !p.confirmed } : p))
    );
  };

  // Open add player modal
  const openAddModal = () => {
    setFormName("");
    setFormPosition(posicoesDisponiveis[0]);
    setFormRating(4);
    setErroModal("");
    setShowAddModal(true);
  };

  // Save new player via POST /api/v1/rachas/{id}/members
  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = formName.trim();
    if (!nomeLimpo || salvandoJogador) return;

    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setSalvandoJogador(true);
    setErroModal("");

    try {
      const criado = await adicionarMembro(token, rachaId, {
        nome: nomeLimpo,
        posicao: formPosition,
        notaInicial: Number(formRating),
      });

      if (criado.id) {
        const novoJogador = membroParaPlayer(
          {
            id: criado.id,
            nome: criado.nome || nomeLimpo,
            posicao: criado.posicao || formPosition,
            notaInicial: criado.notaInicial ?? Number(formRating),
            userId: criado.userId,
            username: criado.username,
          },
          true
        );
        setPlayers((prev) => [...prev, novoJogador]);
      } else {
        const atualizados = await listarMembros(token, rachaId);
        setPlayers((prev) => {
          const mapaConfirmados = new Map(prev.map((p) => [p.id, p.confirmed]));
          return atualizados.map((m) =>
            membroParaPlayer(m, mapaConfirmados.get(m.id) ?? true)
          );
        });
      }

      setShowAddModal(false);
      showToast(`Jogador "${nomeLimpo}" adicionado com sucesso!`);
    } catch (falha) {
      if (
        falha instanceof ApiError &&
        (falha.status === 401 || falha.status === 403)
      ) {
        clearToken();
        router.replace("/login");
        return;
      }
      setErroModal(
        falha instanceof Error
          ? falha.message
          : "Não foi possível adicionar o jogador."
      );
    } finally {
      setSalvandoJogador(false);
    }
  };

  // Open edit modal
  const openEditModal = (player: Player) => {
    setEditingPlayer(player);
    setFormName(player.name);
    setFormPosition(
      posicoesDisponiveis.includes(player.position)
        ? player.position
        : posicoesDisponiveis[0]
    );
    setFormRating(player.rating);
    setErroModal("");
    setShowEditModal(true);
  };

  // Save edited player via PUT /api/v1/rachas/{id}/members/{memberId}
  const handleEditPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = formName.trim();
    if (!editingPlayer || !nomeLimpo || salvandoJogador) return;

    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setSalvandoJogador(true);
    setErroModal("");

    try {
      const atualizado = await atualizarMembro(
        token,
        rachaId,
        editingPlayer.id,
        {
          nome: nomeLimpo,
          posicao: formPosition,
          notaInicial: Number(formRating),
        }
      );

      const novoNome = atualizado.nome || nomeLimpo;
      const novaPosicao = atualizado.posicao || formPosition;
      const novaNota = atualizado.notaInicial ?? Number(formRating);

      setPlayers((prev) =>
        prev.map((p) =>
          p.id === editingPlayer.id
            ? {
                ...p,
                name: novoNome,
                position: novaPosicao,
                rating: novaNota,
                minhaNota:
                  atualizado.minhaNota !== undefined
                    ? atualizado.minhaNota
                    : p.minhaNota,
                meuTipoAvaliacao:
                  atualizado.meuTipoAvaliacao !== undefined
                    ? atualizado.meuTipoAvaliacao
                    : p.meuTipoAvaliacao,
                meusAtributos:
                  atualizado.meusAtributos !== undefined
                    ? atualizado.meusAtributos
                    : p.meusAtributos,
                mediaAtributos:
                  atualizado.mediaAtributos !== undefined
                    ? atualizado.mediaAtributos
                    : p.mediaAtributos,
              }
            : p
        )
      );

      setShowEditModal(false);
      setEditingPlayer(null);
      showToast(`Jogador "${novoNome}" atualizado!`);
    } catch (falha) {
      if (
        falha instanceof ApiError &&
        (falha.status === 401 || falha.status === 403)
      ) {
        clearToken();
        router.replace("/login");
        return;
      }
      setErroModal(
        falha instanceof Error
          ? falha.message
          : "Não foi possível atualizar o jogador."
      );
    } finally {
      setSalvandoJogador(false);
    }
  };

  // Delete player via DELETE /api/v1/rachas/{id}/members/{memberId}
  const handleDeletePlayer = async (player: Player) => {
    if (salvandoJogador) return;

    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setSalvandoJogador(true);
    setErroModal("");

    try {
      await removerMembro(token, rachaId, player.id);

      setPlayers((prev) => prev.filter((p) => p.id !== player.id));

      if (showEditModal && editingPlayer?.id === player.id) {
        setShowEditModal(false);
        setEditingPlayer(null);
      }

      showToast(`Jogador "${player.name}" removido!`);
    } catch (falha) {
      if (
        falha instanceof ApiError &&
        (falha.status === 401 || falha.status === 403)
      ) {
        clearToken();
        router.replace("/login");
        return;
      }
      const msg =
        falha instanceof Error
          ? falha.message
          : "Não foi possível remover o jogador.";
      if (showEditModal) {
        setErroModal(msg);
      } else {
        showToast(msg);
      }
    } finally {
      setSalvandoJogador(false);
    }
  };

  // Open rating modal (AvaliarJogadorModal)
  const abrirModalAvaliacao = (player: Player) => {
    if (ehProprioUsuario(player)) return;
    setErroAvaliacao("");
    setAvaliandoPlayer(player);
  };

  // Confirm rating in AvaliarJogadorModal and immediately update OVR + attributes
  const handleConfirmarAvaliacao = async (dadosAvaliacao: AvaliarMembroPayload) => {
    if (!avaliandoPlayer || salvandoAvaliacao) return;

    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setSalvandoAvaliacao(true);
    setErroAvaliacao("");

    try {
      const membroAtualizado = await avaliarMembro(
        token,
        rachaId,
        avaliandoPlayer.id,
        dadosAvaliacao
      );

      // Update immediately in local state
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === avaliandoPlayer.id
            ? {
                ...p,
                rating: membroAtualizado.notaInicial,
                minhaNota: membroAtualizado.minhaNota ?? p.minhaNota,
                totalAvaliacoes:
                  membroAtualizado.totalAvaliacoes ??
                  Math.max(1, p.totalAvaliacoes ?? 0),
                meuTipoAvaliacao:
                  membroAtualizado.meuTipoAvaliacao ?? dadosAvaliacao.tipo,
                meusAtributos:
                  membroAtualizado.meusAtributos !== undefined
                    ? membroAtualizado.meusAtributos
                    : dadosAvaliacao.tipo === "AVANCADA"
                      ? dadosAvaliacao.atributos
                      : null,
                mediaAtributos:
                  membroAtualizado.mediaAtributos ?? p.mediaAtributos,
              }
            : p
        )
      );

      // Also sync with backend members list to reflect exact server-calculated OVR
      listarMembros(token, rachaId)
        .then((atualizados) => {
          setPlayers((prev) => {
            const mapaConfirmados = new Map(prev.map((p) => [p.id, p.confirmed]));
            return atualizados.map((m) =>
              membroParaPlayer(m, mapaConfirmados.get(m.id) ?? true)
            );
          });
        })
        .catch(() => {
          // Mantém o novoOvr já aplicado localmente
        });

      const nomeAvaliado = avaliandoPlayer.name;
      setAvaliandoPlayer(null);
      showToast(`Avaliação de "${nomeAvaliado}" registrada com sucesso!`);
    } catch (falha) {
      if (
        falha instanceof ApiError &&
        (falha.status === 401 || falha.status === 403)
      ) {
        clearToken();
        router.replace("/login");
        return;
      }
      setErroAvaliacao(
        falha instanceof Error
          ? falha.message
          : "Não foi possível registrar a avaliação."
      );
    } finally {
      setSalvandoAvaliacao(false);
    }
  };

  // Balance teams via POST /api/v1/rachas/{id}/equilibrar-times
  const handleFormarTimes = async () => {
    if (equilibrandoTimes) return;

    const jogadoresPorTime = parseInt(selectedFormat.split("x")[0], 10) || 5;
    const minimoExigido = jogadoresPorTime * 2;
    const confirmados = players.filter((p) => p.confirmed);

    if (confirmados.length < minimoExigido) {
      showToast(
        `São necessários pelo menos ${minimoExigido} jogadores confirmados para formar times no formato ${selectedFormat} (atual: ${confirmados.length}).`
      );
      return;
    }

    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setEquilibrandoTimes(true);

    try {
      const confirmadosIds = confirmados.map((p) => p.id);
      const resultado = await equilibrarTimes(
        token,
        rachaId,
        confirmadosIds,
        jogadoresPorTime,
        selectedFormat
      );

      const timesFormatados: TimeEquilibrado[] = resultado.times.map(
        (t, idx) => ({
          id: t.id || idx + 1,
          nome: t.nome || `Time ${idx + 1}`,
          cor: CORES_TIMES[idx % CORES_TIMES.length],
          mediaOvr: t.mediaOvr,
          jogadores: t.jogadores.map((j) => ({
            id: j.id,
            nome: j.nome,
            posicao: j.posicao,
            nota: j.notaInicial,
          })),
        })
      );

      const deForaFormatados: JogadorTime[] = (
        resultado.deFora?.jogadores ?? []
      ).map((j) => ({
        id: j.id,
        nome: j.nome,
        posicao: j.posicao,
        nota: j.notaInicial,
      }));

      setTeams(timesFormatados);
      setDeFora(deForaFormatados);
      setDeForaMediaOvr(resultado.deFora?.mediaOvr ?? 0);
      setAbaPainelDireito("times");
      showToast("Times equilibrados com sucesso!");
    } catch (falha) {
      if (
        falha instanceof ApiError &&
        (falha.status === 401 || falha.status === 403)
      ) {
        clearToken();
        router.replace("/login");
        return;
      }
      showToast(
        falha instanceof Error
          ? falha.message
          : "Não foi possível equilibrar os times. Tente novamente."
      );
    } finally {
      setEquilibrandoTimes(false);
    }
  };

  // Open invite modal (Link + QR Code)
  const handleShareLink = () => {
    setShowConviteModal(true);
  };

  const abrirModalIniciarPartida = () => {
    if (teams.length < 2) {
      showToast("Sorteie os times primeiro para iniciar a partida.");
      return;
    }
    setTimeASelecionado(teams[0].id);
    setTimeBSelecionado(teams[1].id);
    if (esporteChave === "VOLEI") {
      setMetaPontos(15);
      setMelhorDeSets(3);
      setUsarCronometroPartida(false);
      setIntervaloMinutos(0);
    } else if (esporteChave === "BASQUETE") {
      setDuracaoMinutos(10);
      setMetaPontos(21);
      setMelhorDeSets(0);
      setUsarCronometroPartida(true);
      setIntervaloMinutos(2);
    } else {
      setDuracaoMinutos(10);
      setMetaPontos(2);
      setMelhorDeSets(0);
      setUsarCronometroPartida(true);
      setIntervaloMinutos(2);
    }
    setShowIniciarModal(true);
  };

  const handleIniciarPartida = async (e: React.FormEvent) => {
    e.preventDefault();
    if (processandoPartida) return;
    if (timeASelecionado === timeBSelecionado) {
      showToast("Selecione dois times diferentes para iniciar a partida.");
      return;
    }
    const token = getToken();
    if (!token) return;

    setProcessandoPartida(true);
    try {
      const est = await iniciarPartidaRacha(token, rachaId, {
        timeAId: timeASelecionado,
        timeBId: timeBSelecionado,
        duracaoMinutos: Math.max(1, Number(duracaoMinutos) || 10),
        intervaloMinutos: Math.max(0, Number(intervaloMinutos) || 0),
        metaPontos: Math.max(0, Number(metaPontos) || 0),
        melhorDeSets: esporteChave === "VOLEI" ? melhorDeSets : 0,
        usarCronometro: usarCronometroPartida,
      });
      aplicarEstadoRacha(est);
      setAbaPainelDireito("times");
      setShowIniciarModal(false);
      showToast("Partida iniciada! Bom jogo!");
    } catch (falha) {
      showToast(
        falha instanceof Error
          ? falha.message
          : "Não foi possível iniciar a partida."
      );
    } finally {
      setProcessandoPartida(false);
    }
  };

  const handleAcaoPartida = async (dados: {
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
  }) => {
    const token = getToken();
    if (!token || processandoPartida) return;
    setProcessandoPartida(true);
    try {
      const est = await executarAcaoPartidaRacha(token, rachaId, dados);
      aplicarEstadoRacha(est);
      if (dados.acao === "ENCERRAR_PARTIDA") {
        showToast("Partida encerrada e registrada no placar!");
      } else if (dados.acao === "FECHAR_SET") {
        showToast(
          est.partidaAtual ? "Set confirmado! Próximo set iniciado." : "Partida encerrada por sets!"
        );
      }
    } catch (falha) {
      showToast(
        falha instanceof Error
          ? falha.message
          : "Não foi possível atualizar a partida."
      );
    } finally {
      setProcessandoPartida(false);
    }
  };

  const handleFinalizarRacha = async () => {
    if (processandoPartida || ehFinalizado) return;
    const confirmar =
      typeof window !== "undefined"
        ? window.confirm(
            "Deseja finalizar este racha? Após finalizar, nenhuma edição poderá ser feita e ele ficará salvo como histórico."
          )
        : true;
    if (!confirmar) return;

    const token = getToken();
    if (!token) return;
    setProcessandoPartida(true);
    try {
      const est = await finalizarRachaAPI(token, rachaId);
      aplicarEstadoRacha(est);
      showToast("Racha finalizado e salvo no histórico!");
    } catch (falha) {
      showToast(
        falha instanceof Error
          ? falha.message
          : "Não foi possível finalizar o racha."
      );
    } finally {
      setProcessandoPartida(false);
    }
  };

  const inviteUrl =
    inviteOrigin && rachaId
      ? `${inviteOrigin}/racha?id=${rachaId}&convite=1`
      : "";

  const jogadoresPorTimeAlvo = parseInt(selectedFormat.split("x")[0], 10) || 6;

  const copiarLinkDireto = async () => {
    const link =
      inviteUrl ||
      (typeof window !== "undefined"
        ? `${window.location.origin}/racha?id=${rachaId}&convite=1`
        : "");
    if (!link) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(link);
      } else {
        const input = document.createElement("input");
        input.value = link;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      showToast("Link de convite copiado!");
    } catch {
      setShowConviteModal(true);
    }
  };

  const renderPositionBadge = (pos: string) => <PositionBadge posicao={pos} />;

  return (
    <div className={styles.container}>
      {/* Toast Notification */}
      {toastMessage && <div className={styles.toast}>{toastMessage}</div>}

      {/* ── Top Header Navigation Bar ── */}
      <header className={styles.topHeader}>
        <div className={styles.headerLeft}>
          <Link
            href={!hidratado || estaLogado ? "/menu" : loginRedirectUrl}
            className={styles.backBtn}
            aria-label={
              !hidratado || estaLogado ? "Voltar para o Menu" : "Ir para Login"
            }
            id="racha-back-btn"
          >
            <svg
              width="20"
              height="20"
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
          <div className={styles.headerTitleGroup}>
            <h1 className={styles.rachaTitle}>{rachaNome}</h1>
            <span className={styles.rachaSubtitle}>
              {totalCount > confirmedCount
                ? `${confirmedCount} de ${totalCount} Confirmados`
                : `${confirmedCount} ${
                    confirmedCount === 1 ? "Confirmado" : "Confirmados"
                  }`}{" "}
              ·{" "}
              {ehFinalizado
                ? "Racha finalizado"
                : partidaAtual?.ativa
                  ? "Partida em andamento"
                  : "Sala aberta"}
            </span>
          </div>
        </div>

        <div className={styles.headerRight}>
          {/* Action Toolbar Pill Group (como no protótipo!) */}
          <div className={styles.toolbarCapsule}>
            {!ehFinalizado && (
              <>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={handleShareLink}
                  title="Convidar por Link ou QR Code"
                  aria-label="Convidar por Link ou QR Code"
                  id="btn-share-racha"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={styles.btnAvatarToolbar}
                  onClick={abrirModalConvidado}
                  title="Personalizar seu Avatar neste racha"
                  id="btn-meu-avatar-racha"
                >
                  Meu Avatar
                </button>
                {podeGerenciar && (
                  <>
                    <button
                      type="button"
                      className={styles.btnAvatarToolbar}
                      onClick={() => setShowCompartilharConviteModal(true)}
                      title="Gerar link único de convite"
                      id="btn-link-convite-admin"
                    >
                      Link Convite
                    </button>
                    <button
                      type="button"
                      className={styles.btnAvatarToolbar}
                      onClick={() => setShowSolicitacoesModal(true)}
                      title="Gerenciar solicitações de entrada"
                      id="btn-solicitacoes-admin"
                    >
                      Solicitações
                    </button>
                  </>
                )}
                {estaLogado && (
                  <>
                    <button
                      type="button"
                      className={styles.btnAvatarToolbar}
                      onClick={() => setShowVotacaoMvpModal(true)}
                      title="Votação de MVP do Racha"
                      id="btn-votacao-mvp"
                    >
                      🏆 MVP
                    </button>
                    <button
                      type="button"
                      className={styles.btnAvatarToolbar}
                      onClick={() => setShowRankingMvpModal(true)}
                      title="Ranking de MVPs"
                      id="btn-ranking-mvp"
                    >
                      Ranking
                    </button>
                  </>
                )}
              </>
            )}
            {podeGerenciar && (
              <button
                type="button"
                className={styles.btnFinishRacha}
                onClick={handleFinalizarRacha}
                disabled={processandoPartida}
                id="btn-finalizar-racha"
                title="Encerrar o racha e torná-lo histórico somente leitura"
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
                  <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                  <line x1="4" y1="22" x2="4" y2="15" />
                </svg>
                <span className={styles.finishDesktopText}>Finalizar Racha</span>
                <span className={styles.finishMobileText}>Finalizar</span>
              </button>
            )}
          </div>

          {/* Dynamic format selector pills (editable only by Admin while open) */}
          {podeGerenciar ? (
            <div
              className={styles.formatSelector}
              role="radiogroup"
              aria-label="Selecione o formato do racha"
            >
              {formatOptions.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={`${styles.formatPill} ${
                    selectedFormat === fmt ? styles.formatPillActive : ""
                  }`}
                  onClick={() => setSelectedFormat(fmt)}
                  id={`format-pill-${fmt}`}
                >
                  {fmt.replace("x", "×")}
                </button>
              ))}
            </div>
          ) : (
            <span className={styles.formatReadonlyBadge}>
              {selectedFormat.replace("x", "×")}
            </span>
          )}
        </div>
      </header>

      {/* ── Banner para Convidado sem Login ── */}
      {hidratado && !estaLogado && !ehFinalizado && (
        <div className={styles.guestBanner} role="region" aria-label="Aviso de convidado">
          <div className={styles.guestBannerText}>
            <strong>Modo Convidado (sem login):</strong> você pode entrar neste racha pelo convite, mas sua participação{" "}
            <strong>não ficará salva no histórico de partidas</strong>.
          </div>
          <div className={styles.guestBannerActions}>
            {!jaParticipa && (
              <button
                type="button"
                className={styles.btnPrimaryGreen}
                onClick={abrirModalConvidado}
                id="btn-participar-convidado"
              >
                Participar sem conta
              </button>
            )}
            <Link href={loginRedirectUrl} className={styles.btnSecondary} id="btn-entrar-conta-convite">
              Entrar na conta
            </Link>
          </div>
        </div>
      )}

      {/* ── Barra Ao Vivo: Status do Jogador, Cronômetro, Placar e Histórico de Partidas ── */}
      <PartidaLiveBar
        esporte={esporteChave}
        status={rachaStatus}
        ehAdmin={ehAdmin}
        meuJogadorId={meuJogadorId}
        times={timesComAvatares}
        deFora={deForaComAvatares}
        partidaAtual={partidaAtual}
        partidas={partidasHistorico}
        clockOffsetMs={clockOffsetMs}
        ocupado={processandoPartida}
        onAcaoPartida={handleAcaoPartida}
      />

      {/* ── Main Content: Full-Width Mosaico de Times quando na aba "times", ou 2 colunas na Sala ao Vivo ── */}
      {abaPainelDireito === "times" && teams.length > 0 ? (
        <main className={styles.mainGridFull}>
          <section
            className={styles.columnSection}
            aria-labelledby="sala-times-heading"
          >
            <div className={styles.sectionHeader}>
              <div className={styles.rightHeaderTitleGroup}>
                {partidaAtual?.ativa ? (
                  <>
                    <h2 id="sala-times-heading" className={styles.columnTitle}>
                      <span className={styles.desktopMosaicTitle}>
                        Mosaico Ativo em Quadra
                      </span>
                      <span className={styles.mobileMosaicTitle}>
                        Mosaico Ativo
                      </span>
                    </h2>
                    <span className={styles.activeMosaicSubtitle}>
                      {totalNosTimes} jogadores divididos em {teams.length} times
                    </span>
                  </>
                ) : (
                  <h2 id="sala-times-heading" className={styles.columnTitle}>
                    Times
                  </h2>
                )}

                {!ehFinalizado && (
                  <div className={styles.viewModeSwitch}>
                    <button
                      type="button"
                      className={styles.viewModeBtn}
                      onClick={() => setAbaPainelDireito("sala")}
                    >
                      Mosaico
                    </button>
                    <button
                      type="button"
                      className={`${styles.viewModeBtn} ${styles.viewModeBtnActive}`}
                      onClick={() => setAbaPainelDireito("times")}
                    >
                      Times ({teams.length})
                    </button>
                  </div>
                )}
              </div>

              <div className={styles.timesHeaderActions}>
                {podeGerenciar ? (
                  <>
                    {!partidaAtual?.ativa && (
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={openAddModal}
                        id="btn-adicionar-jogador-times"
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
                          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                          <circle cx="8.5" cy="7" r="4" />
                          <line x1="20" y1="8" x2="20" y2="14" />
                          <line x1="23" y1="11" x2="17" y2="11" />
                        </svg>
                        Adicionar
                      </button>
                    )}

                    {teams.length >= 2 && !partidaAtual?.ativa && (
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={abrirModalIniciarPartida}
                        disabled={processandoPartida}
                        id="btn-iniciar-partida"
                      >
                        ▶ Iniciar Partida
                      </button>
                    )}

                    <button
                      type="button"
                      className={styles.btnPrimaryGreen}
                      onClick={handleFormarTimes}
                      disabled={equilibrandoTimes}
                      id="btn-formar-times"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="16 3 21 3 21 8" />
                        <line x1="4" y1="20" x2="21" y2="3" />
                        <polyline points="21 16 21 21 16 21" />
                        <line x1="15" y1="15" x2="21" y2="21" />
                        <line x1="4" y1="4" x2="9" y2="9" />
                      </svg>
                      <span className={styles.desktopResortearText}>
                        {equilibrandoTimes ? "Formando..." : "Resortear Times"}
                      </span>
                      <span className={styles.mobileResortearText}>
                        {equilibrandoTimes ? "..." : "Resortear"}
                      </span>
                    </button>
                  </>
                ) : (
                  <span className={styles.readonlyHint}>
                    {ehFinalizado
                      ? "Racha finalizado (histórico)"
                      : "Sorteio e partidas gerenciados pelo admin"}
                  </span>
                )}
              </div>
            </div>

            <TimesPanel
              times={timesComAvatares}
              deFora={
                deForaComAvatares.length > 0
                  ? {
                      nome: "De fora",
                      mediaOvr: deForaMediaOvr,
                      jogadores: deForaComAvatares,
                    }
                  : null
              }
              carregando={equilibrandoTimes}
              jogandoAgoraIds={
                partidaAtual?.ativa
                  ? [partidaAtual.timeAId, partidaAtual.timeBId]
                  : []
              }
              meuJogadorId={meuJogadorId}
              renderPositionBadge={renderPositionBadge}
            />
          </section>
        </main>
      ) : (
        <main className={styles.mainGrid}>
          {/* Left Column: Jogadores */}
          <section
            className={styles.columnSection}
            aria-labelledby="jogadores-heading"
          >
            <div className={styles.sectionHeader}>
              <h2 id="jogadores-heading" className={styles.columnTitle}>
                Jogadores
              </h2>
              {podeGerenciar ? (
                <button
                  type="button"
                  className={styles.btnPrimaryGreen}
                  onClick={openAddModal}
                  id="btn-adicionar-jogador"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Adicionar
                </button>
              ) : hidratado && !estaLogado && !jaParticipa && !ehFinalizado ? (
                <button
                  type="button"
                  className={styles.btnPrimaryGreen}
                  onClick={abrirModalConvidado}
                  id="btn-participar-lista"
                >
                  + Participar
                </button>
              ) : null}
            </div>

            <div className={styles.playersList}>
              {carregandoDados ? (
                <div className={styles.emptyPlayersText}>
                  Carregando jogadores...
                </div>
              ) : players.length === 0 ? (
                <div className={styles.emptyPlayersText}>
                  {podeGerenciar ? (
                    <>
                      Nenhum jogador cadastrado ainda. Clique em{" "}
                      <strong>Adicionar</strong> para incluir o primeiro!
                    </>
                  ) : (
                    "Nenhum jogador confirmado ainda."
                  )}
                </div>
              ) : (
                players.map((player) => {
                  const proprioUsuario =
                    ehProprioUsuario(player) ||
                    (!estaLogado &&
                      Boolean(guestMemberId) &&
                      player.id === guestMemberId);
                  const avatarCard =
                    player.avatar ??
                    gerarAvatarDeterministico(
                      player.id || player.name,
                      player.name
                    );

                  return (
                    <div
                      key={player.id}
                      className={`${styles.playerCard} ${
                        proprioUsuario ? styles.playerCardSelf : ""
                      } ${!player.confirmed ? styles.playerCardUnconfirmed : ""}`}
                      id={`player-card-${player.id}`}
                    >
                      {/* Attendance toggle checkbox */}
                      <button
                        type="button"
                        className={`${styles.checkCircleBtn} ${
                          player.confirmed ? styles.checkCircleActive : ""
                        }`}
                        onClick={() =>
                          podeGerenciar && toggleConfirmed(player.id)
                        }
                        disabled={!podeGerenciar}
                        title={
                          !podeGerenciar
                            ? player.confirmed
                              ? "Confirmado"
                              : "Não confirmado"
                            : player.confirmed
                              ? "Desmarcar presença"
                              : "Confirmar presença"
                        }
                        aria-label={`Presença de ${player.name}`}
                        id={`check-player-${player.id}`}
                      >
                        {player.confirmed && (
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>

                      {/* Avatar vetorial sempre visível */}
                      <AvatarSvg
                        config={avatarCard}
                        size={38}
                        showNumber={false}
                        className={styles.playerCustomAvatar}
                      />

                      {/* Player details */}
                      <div className={styles.playerInfo}>
                        <div className={styles.playerNameRow}>
                          <span
                            className={styles.playerName}
                            title={player.name}
                          >
                            {player.name}
                          </span>
                          {player.papel === "ADMIN" && (
                            <span
                              className={styles.adminCrown}
                              title="Admin do racha"
                            >
                              👑
                            </span>
                          )}
                          {podeGerenciar && (
                            <span className={styles.cardInlineActions}>
                              <button
                                type="button"
                                className={styles.editBtn}
                                onClick={() => openEditModal(player)}
                                title="Editar jogador"
                                aria-label={`Editar ${player.name}`}
                                id={`edit-player-${player.id}`}
                              >
                                <svg
                                  width="13"
                                  height="13"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                </svg>
                              </button>
                              {player.papel !== "ADMIN" && (
                                <button
                                  type="button"
                                  className={styles.deleteBtn}
                                  onClick={() => handleDeletePlayer(player)}
                                  disabled={salvandoJogador}
                                  title="Excluir jogador"
                                  aria-label={`Excluir ${player.name}`}
                                  id={`delete-player-${player.id}`}
                                >
                                  <svg
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                  </svg>
                                </button>
                              )}
                            </span>
                          )}
                        </div>

                        {renderPositionBadge(player.position)}
                      </div>

                      {/* Nota compacta ★ 4.5 (clicável para avaliar!) */}
                      {estaLogado && !ehFinalizado && !proprioUsuario ? (
                        <button
                          type="button"
                          className={styles.compactRatingBtn}
                          onClick={() => abrirModalAvaliacao(player)}
                          title={`Avaliar ${player.name}`}
                          aria-label={`Avaliar ${player.name} (nota atual ${player.rating.toFixed(1)})`}
                          id={`rate-player-${player.id}`}
                        >
                          ★ {player.rating.toFixed(1)}
                        </button>
                      ) : (
                        <span
                          className={styles.compactRatingStatic}
                          title={
                            proprioUsuario
                              ? "Sua média OVR atual"
                              : "Média OVR do jogador"
                          }
                        >
                          ★ {player.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Column: Sala ao Vivo (Mosaico + QR) */}
          <section
            className={styles.columnSection}
            aria-labelledby="sala-times-heading"
          >
            <div className={styles.sectionHeader}>
              <div className={styles.rightHeaderTitleGroup}>
                <h2 id="sala-times-heading" className={styles.columnTitle}>
                  Sala ao Vivo
                </h2>

                {!ehFinalizado && (
                  <span className={styles.qrEntryBadge}>
                    ENTRADA POR QR CODE
                  </span>
                )}

                {teams.length > 0 && (
                  <div className={styles.viewModeSwitch}>
                    <button
                      type="button"
                      className={`${styles.viewModeBtn} ${styles.viewModeBtnActive}`}
                      onClick={() => setAbaPainelDireito("sala")}
                    >
                      Mosaico
                    </button>
                    <button
                      type="button"
                      className={styles.viewModeBtn}
                      onClick={() => setAbaPainelDireito("times")}
                    >
                      Times ({teams.length})
                    </button>
                  </div>
                )}
              </div>

              <div className={styles.timesHeaderActions}>
                {podeGerenciar ? (
                  <>
                    {teams.length >= 2 && !partidaAtual?.ativa && (
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={abrirModalIniciarPartida}
                        disabled={processandoPartida}
                        id="btn-iniciar-partida"
                      >
                        ▶ Iniciar Partida
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.btnPrimaryGreen}
                      onClick={handleFormarTimes}
                      disabled={equilibrandoTimes}
                      id="btn-formar-times"
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                      {equilibrandoTimes
                        ? "Formando..."
                        : teams.length > 0
                          ? "Resortear Times"
                          : "Formar Times"}
                    </button>
                  </>
                ) : (
                  <span className={styles.readonlyHint}>
                    {ehFinalizado
                      ? "Racha finalizado (histórico)"
                      : "Sorteio e partidas gerenciados pelo admin"}
                  </span>
                )}
              </div>
            </div>

            <SalaAoVivoPanel
              rachaId={rachaId}
              inviteUrl={inviteUrl}
              jogadores={players}
              jogadoresPorTime={jogadoresPorTimeAlvo}
              formato={selectedFormat}
              meuJogadorId={meuJogadorId}
              renderPositionBadge={renderPositionBadge}
              onOpenQrModal={handleShareLink}
              onCopyLink={copiarLinkDireto}
              onSlotClick={
                ehFinalizado
                  ? undefined
                  : podeGerenciar
                    ? openAddModal
                    : abrirModalConvidado
              }
            />
          </section>
        </main>
      )}

      {/* ── Avaliar Jogador Modal ── */}
      <AvaliarJogadorModal
        aberto={Boolean(avaliandoPlayer)}
        esporte={esporteChave}
        jogador={
          avaliandoPlayer
            ? {
                id: avaliandoPlayer.id,
                nome: avaliandoPlayer.name,
                posicao: avaliandoPlayer.position,
                notaAtual: avaliandoPlayer.rating,
                minhaNota: avaliandoPlayer.minhaNota,
                totalAvaliacoes: avaliandoPlayer.totalAvaliacoes,
                meuTipoAvaliacao: avaliandoPlayer.meuTipoAvaliacao,
                meusAtributos: avaliandoPlayer.meusAtributos,
                mediaAtributos: avaliandoPlayer.mediaAtributos,
                avatar: avaliandoPlayer.avatar,
              }
            : null
        }
        salvando={salvandoAvaliacao}
        erro={erroAvaliacao}
        onClose={() => setAvaliandoPlayer(null)}
        onConfirmar={handleConfirmarAvaliacao}
      />

      {/* ── Add Player Modal ── */}
      {showAddModal && (
        <div
          className={styles.modalOverlay}
          onClick={() => !salvandoJogador && setShowAddModal(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className={styles.modalTitle}>Adicionar Jogador</h3>
            <form onSubmit={handleAddPlayer} className={styles.modalForm}>
              <div className={styles.inputGroup}>
                <label htmlFor="add-name">Nome do Jogador</label>
                <input
                  id="add-name"
                  type="text"
                  placeholder="Ex: Yuri Melo"
                  value={formName}
                  disabled={salvandoJogador}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="add-pos">Posição</label>
                <select
                  id="add-pos"
                  value={formPosition}
                  disabled={salvandoJogador}
                  onChange={(e) => setFormPosition(e.target.value)}
                >
                  {posicoesDisponiveis.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="add-rating">
                  Nível Inicial (0.5 a 5.0 estrelas): {formRating.toFixed(1)}★
                </label>
                <input
                  id="add-rating"
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.5"
                  value={formRating}
                  disabled={salvandoJogador}
                  onChange={(e) => setFormRating(parseFloat(e.target.value))}
                />
              </div>

              {erroModal && (
                <p className={styles.modalError} role="alert">
                  {erroModal}
                </p>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  disabled={salvandoJogador}
                  onClick={() => setShowAddModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={styles.btnPrimaryGreen}
                  disabled={salvandoJogador}
                >
                  {salvandoJogador ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit Player Modal ── */}
      {showEditModal && editingPlayer && (
        <div
          className={styles.modalOverlay}
          onClick={() => !salvandoJogador && setShowEditModal(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className={styles.modalTitle}>Editar Jogador</h3>
            <form onSubmit={handleEditPlayer} className={styles.modalForm}>
              <div className={styles.inputGroup}>
                <label htmlFor="edit-name">Nome</label>
                <input
                  id="edit-name"
                  type="text"
                  value={formName}
                  disabled={salvandoJogador}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="edit-pos">Posição</label>
                <select
                  id="edit-pos"
                  value={formPosition}
                  disabled={salvandoJogador}
                  onChange={(e) => setFormPosition(e.target.value)}
                >
                  {posicoesDisponiveis.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="edit-rating">
                  Nível (1 a 5 estrelas): {formRating}★
                </label>
                <input
                  id="edit-rating"
                  type="range"
                  min="1"
                  max="5"
                  step="1"
                  value={formRating}
                  disabled={salvandoJogador}
                  onChange={(e) => setFormRating(parseFloat(e.target.value))}
                />
              </div>

              {erroModal && (
                <p className={styles.modalError} role="alert">
                  {erroModal}
                </p>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.btnDanger}
                  disabled={salvandoJogador}
                  onClick={() => handleDeletePlayer(editingPlayer)}
                  id="btn-excluir-jogador"
                >
                  Excluir
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  disabled={salvandoJogador}
                  onClick={() => setShowEditModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={styles.btnPrimaryGreen}
                  disabled={salvandoJogador}
                >
                  {salvandoJogador ? "Atualizando..." : "Atualizar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal de Convite (Link + QR Code) ── */}
      {showConviteModal && inviteUrl && (
        <ConviteModal
          rachaNome={rachaNome}
          inviteUrl={inviteUrl}
          onClose={() => setShowConviteModal(false)}
          onNotify={showToast}
        />
      )}

      {/* ── Modal de Iniciar Partida (Tempo e Intervalo) ── */}
      {showIniciarModal && podeGerenciar && (
        <div
          className={styles.modalOverlay}
          onClick={() => !processandoPartida && setShowIniciarModal(false)}
        >
          <div
            className={`${styles.modalCard} ${styles.startMatchModal}`}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-iniciar-partida-title"
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderInfo}>
                <div className={styles.modalIconBadge} aria-hidden="true">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="13" r="8" />
                    <path d="M12 9v4l2.5 2.5" />
                    <path d="M9 2h6" />
                  </svg>
                </div>
                <div>
                  <h3
                    id="modal-iniciar-partida-title"
                    className={styles.modalHeaderTitle}
                  >
                    Iniciar Partida
                  </h3>
                  <p className={styles.modalSubtitle}>
                    Escolha os times em quadra, o tempo de jogo e o intervalo
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                disabled={processandoPartida}
                onClick={() => setShowIniciarModal(false)}
                aria-label="Fechar modal"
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
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleIniciarPartida} className={styles.modalForm}>
              {/* Confronto Time A x Time B */}
              <div className={styles.matchupSection}>
                <span className={styles.sectionMiniLabel}>Confronto agora</span>
                <div className={styles.matchupGrid}>
                  {/* Card Time A */}
                  {(() => {
                    const teamObj = teams.find((t) => t.id === timeASelecionado);
                    return (
                      <div className={styles.matchupTeamBox}>
                        <div className={styles.matchupTeamTop}>
                          <span
                            className={styles.matchupDot}
                            style={{ backgroundColor: teamObj?.cor ?? "#34d35a" }}
                          />
                          <span className={styles.matchupRoleTag}>Mandante</span>
                          {teamObj && (
                            <span className={styles.matchupOvr}>
                              {teamObj.mediaOvr}★
                            </span>
                          )}
                        </div>
                        <select
                          id="select-time-a"
                          aria-label="Time A em quadra"
                          className={styles.formSelect}
                          value={timeASelecionado}
                          disabled={processandoPartida}
                          onChange={(e) =>
                            setTimeASelecionado(Number(e.target.value))
                          }
                        >
                          {teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.nome}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })()}

                  <div className={styles.vsBadge} aria-hidden="true">
                    VS
                  </div>

                  {/* Card Time B */}
                  {(() => {
                    const teamObj = teams.find((t) => t.id === timeBSelecionado);
                    return (
                      <div className={styles.matchupTeamBox}>
                        <div className={styles.matchupTeamTop}>
                          <span
                            className={styles.matchupDot}
                            style={{ backgroundColor: teamObj?.cor ?? "#3b82f6" }}
                          />
                          <span className={styles.matchupRoleTag}>Visitante</span>
                          {teamObj && (
                            <span className={styles.matchupOvr}>
                              {teamObj.mediaOvr}★
                            </span>
                          )}
                        </div>
                        <select
                          id="select-time-b"
                          aria-label="Time B em quadra"
                          className={styles.formSelect}
                          value={timeBSelecionado}
                          disabled={processandoPartida}
                          onChange={(e) =>
                            setTimeBSelecionado(Number(e.target.value))
                          }
                        >
                          {teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.nome}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })()}
                </div>

                {timeASelecionado === timeBSelecionado && (
                  <p className={styles.modalError} role="alert">
                    Selecione dois times diferentes para iniciar o confronto.
                  </p>
                )}
              </div>

              {/* Regras específicas por Esporte */}
              {esporteChave === "VOLEI" ? (
                <>
                  {/* Sets do Vôlei */}
                  <div className={styles.timeConfigBlock}>
                    <div className={styles.timeConfigHeader}>
                      <span className={styles.formLabel}>Formato de sets</span>
                    </div>
                    <div className={styles.presetChipsRow}>
                      {[
                        { label: "Set único", val: 1 },
                        { label: "Melhor de 3 sets", val: 3 },
                        { label: "Melhor de 5 sets", val: 5 },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          disabled={processandoPartida}
                          className={`${styles.presetChip} ${
                            melhorDeSets === opt.val
                              ? styles.presetChipActive
                              : ""
                          }`}
                          onClick={() => setMelhorDeSets(opt.val)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Pontos por Set (vai a 2) */}
                  <div className={styles.timeConfigBlock}>
                    <div className={styles.timeConfigHeader}>
                      <label htmlFor="input-meta-volei" className={styles.formLabel}>
                        Pontos para fechar o set (vai a 2)
                      </label>
                      <div className={styles.stepperControl}>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={processandoPartida || metaPontos <= 5}
                          onClick={() => setMetaPontos((v) => Math.max(5, v - 1))}
                          aria-label="Diminuir pontos do set"
                        >
                          −
                        </button>
                        <input
                          id="input-meta-volei"
                          type="number"
                          min={5}
                          max={50}
                          className={styles.stepperInput}
                          value={metaPontos}
                          disabled={processandoPartida}
                          onChange={(e) =>
                            setMetaPontos(Math.max(5, Number(e.target.value) || 15))
                          }
                          required
                        />
                        <span className={styles.stepperUnit}>pts</span>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={processandoPartida || metaPontos >= 50}
                          onClick={() => setMetaPontos((v) => Math.min(50, v + 1))}
                          aria-label="Aumentar pontos do set"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className={styles.presetChipsRow}>
                      {[12, 15, 18, 21, 25].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          disabled={processandoPartida}
                          className={`${styles.presetChip} ${
                            metaPontos === pts ? styles.presetChipActive : ""
                          }`}
                          onClick={() => setMetaPontos(pts)}
                        >
                          {pts} pts
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Tempo de Partida (Futebol / Basquete) */}
                  <div className={styles.timeConfigBlock}>
                    <div className={styles.timeConfigHeader}>
                      <label
                        htmlFor="input-duracao-min"
                        className={styles.formLabel}
                      >
                        Tempo de partida
                      </label>
                      <div className={styles.stepperControl}>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={processandoPartida || duracaoMinutos <= 1}
                          onClick={() =>
                            setDuracaoMinutos((v) => Math.max(1, v - 1))
                          }
                          aria-label="Diminuir 1 minuto"
                        >
                          −
                        </button>
                        <input
                          id="input-duracao-min"
                          type="number"
                          min={1}
                          max={120}
                          className={styles.stepperInput}
                          value={duracaoMinutos}
                          disabled={processandoPartida}
                          onChange={(e) =>
                            setDuracaoMinutos(
                              Math.max(1, Number(e.target.value) || 1)
                            )
                          }
                          required
                        />
                        <span className={styles.stepperUnit}>min</span>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={processandoPartida || duracaoMinutos >= 120}
                          onClick={() =>
                            setDuracaoMinutos((v) => Math.min(120, v + 1))
                          }
                          aria-label="Aumentar 1 minuto"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className={styles.presetChipsRow}>
                      {[5, 7, 10, 12, 15, 20].map((min) => (
                        <button
                          key={min}
                          type="button"
                          disabled={processandoPartida}
                          className={`${styles.presetChip} ${
                            duracaoMinutos === min ? styles.presetChipActive : ""
                          }`}
                          onClick={() => setDuracaoMinutos(min)}
                        >
                          {min} min
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Meta de Gols (Futebol) ou Cestas/Pontos (Basquete) */}
                  <div className={styles.timeConfigBlock}>
                    <div className={styles.timeConfigHeader}>
                      <label htmlFor="input-meta-esporte" className={styles.formLabel}>
                        {esporteChave === "FUTEBOL"
                          ? "Limite de gols"
                          : "Meta de pontos"}
                      </label>
                      <div className={styles.stepperControl}>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={processandoPartida || metaPontos <= 0}
                          onClick={() => setMetaPontos((v) => Math.max(0, v - 1))}
                          aria-label="Diminuir meta"
                        >
                          −
                        </button>
                        <input
                          id="input-meta-esporte"
                          type="number"
                          min={0}
                          max={200}
                          className={styles.stepperInput}
                          value={metaPontos}
                          disabled={processandoPartida}
                          onChange={(e) =>
                            setMetaPontos(Math.max(0, Number(e.target.value) || 0))
                          }
                        />
                        <span className={styles.stepperUnit}>
                          {esporteChave === "FUTEBOL" ? "gols" : "pts"}
                        </span>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={processandoPartida || metaPontos >= 200}
                          onClick={() =>
                            setMetaPontos((v) => Math.min(200, v + 1))
                          }
                          aria-label="Aumentar meta"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className={styles.presetChipsRow}>
                      {(esporteChave === "FUTEBOL"
                        ? [
                            { label: "Sem limite", val: 0 },
                            { label: "2 gols", val: 2 },
                            { label: "3 gols", val: 3 },
                            { label: "5 gols", val: 5 },
                          ]
                        : [
                            { label: "Sem limite", val: 0 },
                            { label: "11 pts", val: 11 },
                            { label: "15 pts", val: 15 },
                            { label: "21 pts", val: 21 },
                            { label: "30 pts", val: 30 },
                          ]
                      ).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          disabled={processandoPartida}
                          className={`${styles.presetChip} ${
                            metaPontos === opt.val ? styles.presetChipActive : ""
                          }`}
                          onClick={() => setMetaPontos(opt.val)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tempo de Intervalo */}
                  <div className={styles.timeConfigBlock}>
                    <div className={styles.timeConfigHeader}>
                      <label
                        htmlFor="input-intervalo-min"
                        className={styles.formLabel}
                      >
                        Intervalo
                      </label>
                      <div className={styles.stepperControl}>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={processandoPartida || intervaloMinutos <= 0}
                          onClick={() =>
                            setIntervaloMinutos((v) => Math.max(0, v - 1))
                          }
                          aria-label="Diminuir intervalo"
                        >
                          −
                        </button>
                        <input
                          id="input-intervalo-min"
                          type="number"
                          min={0}
                          max={60}
                          className={styles.stepperInput}
                          value={intervaloMinutos}
                          disabled={processandoPartida}
                          onChange={(e) =>
                            setIntervaloMinutos(
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          required
                        />
                        <span className={styles.stepperUnit}>min</span>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          disabled={processandoPartida || intervaloMinutos >= 60}
                          onClick={() =>
                            setIntervaloMinutos((v) => Math.min(60, v + 1))
                          }
                          aria-label="Aumentar intervalo"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className={styles.presetChipsRow}>
                      {[
                        { label: "Sem intervalo", val: 0 },
                        { label: "2 min", val: 2 },
                        { label: "5 min", val: 5 },
                        { label: "10 min", val: 10 },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          disabled={processandoPartida}
                          className={`${styles.presetChip} ${
                            intervaloMinutos === opt.val
                              ? styles.presetChipActive
                              : ""
                          }`}
                          onClick={() => setIntervaloMinutos(opt.val)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  disabled={processandoPartida}
                  onClick={() => setShowIniciarModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`${styles.btnPrimaryGreen} ${styles.btnStartGameCta}`}
                  disabled={
                    processandoPartida || timeASelecionado === timeBSelecionado
                  }
                  id="btn-confirmar-inicio-partida"
                >
                  {processandoPartida ? "Iniciando..." : "▶ Começar Jogo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modais de Convite por Código e Solicitações Pendentes (Admin) ── */}
      {podeGerenciar && (
        <>
          <CompartilharConviteModal
            aberto={showCompartilharConviteModal}
            rachaId={rachaId}
            rachaNome={rachaNome}
            token={getToken() || ""}
            onClose={() => setShowCompartilharConviteModal(false)}
          />
          <SolicitacoesModal
            aberto={showSolicitacoesModal}
            rachaId={rachaId}
            rachaNome={rachaNome}
            token={getToken() || ""}
            onClose={() => setShowSolicitacoesModal(false)}
            onAtualizado={() => {
              const t = getToken();
              if (!t) return;
              listarMembros(t, rachaId)
                .then((atualizados) => {
                  setPlayers((prev) => {
                    const mapaConfirmados = new Map(
                      prev.map((p) => [p.id, p.confirmed])
                    );
                    return atualizados.map((m) =>
                      membroParaPlayer(m, mapaConfirmados.get(m.id) ?? true)
                    );
                  });
                })
                .catch(() => {});
            }}
          />
        </>
      )}

      {/* ── Modais de Votação e Ranking de MVP ── */}
      {estaLogado && (
        <>
          <VotacaoMvpModal
            aberto={showVotacaoMvpModal}
            rachaId={rachaId}
            token={getToken() || ""}
            ehAdmin={ehAdmin}
            meuJogadorId={meuJogadorId}
            jogadores={players}
            onClose={() => setShowVotacaoMvpModal(false)}
          />
          <RankingMvpModal
            aberto={showRankingMvpModal}
            rachaId={rachaId}
            token={getToken() || ""}
            meuNome={usuarioLogadoUsername}
            onClose={() => setShowRankingMvpModal(false)}
          />
        </>
      )}

      {/* ── Modal Entrada Rápida + Avatar (para Usuário Logado ou Convidado sem Login) ── */}
      {showGuestModal && !ehFinalizado && (
        <EntradaRapidaModal
          rachaId={rachaId}
          rachaNome={rachaNome}
          esporte={
            esporteChave === "VOLEI"
              ? "Vôlei"
              : esporteChave === "BASQUETE"
                ? "Basquete"
                : "Futebol"
          }
          formato={selectedFormat}
          confirmadosCount={confirmedCount}
          posicoesDisponiveis={posicoesDisponiveis}
          estaLogado={estaLogado}
          jaParticipa={jaParticipa}
          apelidoInicial={
            players.find((p) => p.id === meuJogadorId)?.name ||
            usuarioLogadoUsername ||
            ""
          }
          posicaoInicial={
            players.find((p) => p.id === meuJogadorId)?.position ||
            posicoesDisponiveis[0]
          }
          avatarInicial={
            players.find((p) => p.id === meuJogadorId)?.avatar ?? null
          }
          loginRedirectUrl={loginRedirectUrl}
          salvando={entrandoConvidado}
          erro={erroGuest}
          onClose={() => setShowGuestModal(false)}
          onSubmit={handleEntradaRapidaSubmit}
        />
      )}
    </div>
  );
}
