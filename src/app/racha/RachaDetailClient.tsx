"use client";

import { useState, useEffect, useMemo, useCallback, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getToken, clearToken, getUsername } from "../../services/tokenService";
import { ApiError } from "../../services/apiClient";
import { getCurrentUser } from "../../services/userService";
import {
  obterRacha,
  listarMembros,
  adicionarMembro,
  atualizarMembro,
  removerMembro,
  avaliarMembro,
  equilibrarTimes,
  type MembroRacha,
  type Racha,
  type PayloadAvaliacao,
  type PrioridadeEquilibrio,
  type TipoAvaliacao,
} from "../../services/rachaService";
import {
  listarSolicitacoesPendentes,
  aprovarSolicitacao,
  recusarSolicitacao,
  type SolicitacaoEntrada,
} from "../../services/conviteService";
import {
  POSICOES_POR_ESPORTE,
  identificarEsporte,
  ehPosicaoValidaParaEsporte,
  type EsporteChave,
} from "../../constants/posicoes";
import PositionBadge from "../../components/PositionBadge/PositionBadge";
import AvaliarJogadorModal from "../../components/AvaliarJogadorModal/AvaliarJogadorModal";
import CompartilharConviteModal from "../../components/Convite/CompartilharConviteModal";
import SolicitacoesModal from "../../components/Convite/SolicitacoesModal";
import ConfiguracoesRachaModal from "../../components/Racha/ConfiguracoesRachaModal";
import VotacaoMvpModal, {
  type CandidatoMvp,
} from "../../components/Mvp/VotacaoMvpModal";
import RankingMvpModal from "../../components/Mvp/RankingMvpModal";
import {
  obterEstadoVotacaoMvp,
  type EstadoVotacaoMvp,
} from "../../services/mvpService";
import TimesPanel, {
  type TimeEquilibrado,
  type GrupoDeFora,
} from "../../components/TimesPanel/TimesPanel";
import styles from "./page.module.css";

export interface Player {
  id: string;
  name: string;
  position: string;
  rating: number;
  minhaNota?: number;
  meuTipoAvaliacao?: TipoAvaliacao;
  meusAtributos?: Record<string, number>;
  mediaAtributos?: Record<string, number>;
  totalAvaliacoes?: number;
  papel?: string;
  confirmed: boolean;
  userId?: string;
  username?: string;
}

const FORMATOS_POR_ESPORTE: Record<
  EsporteChave,
  { opcoes: string[]; padrao: string }
> = {
  FUTEBOL: { opcoes: ["5x5", "6x6", "7x7", "8x8", "11x11"], padrao: "7x7" },
  BASQUETE: { opcoes: ["2x2", "3x3", "4x4", "5x5"], padrao: "5x5" },
  VOLEI: { opcoes: ["2x2", "4x4", "5x5", "6x6"], padrao: "6x6" },
};

function membroParaPlayer(m: MembroRacha, confirmed = true): Player {
  return {
    id: m.id,
    name: m.nome,
    position: m.posicao,
    rating: m.notaInicial,
    minhaNota: m.minhaNota,
    meuTipoAvaliacao: m.meuTipoAvaliacao,
    meusAtributos: m.meusAtributos,
    mediaAtributos: m.mediaAtributos,
    totalAvaliacoes: m.totalAvaliacoes,
    papel: m.papel,
    confirmed,
    userId: m.userId,
    username: m.username,
  };
}

export default function RachaDetailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rachaId = searchParams.get("id") || "";

  const [usuarioLogadoId, setUsuarioLogadoId] = useState<string>("");
  const [usuarioLogadoUsername, setUsuarioLogadoUsername] = useState<string>(
    () => getUsername() ?? ""
  );

  // Racha state
  const [rachaNome, setRachaNome] = useState("Carregando...");
  const [rachaDescricao, setRachaDescricao] = useState("");
  const [rachaEsporte, setRachaEsporte] = useState("");
  const [esporteChave, setEsporteChave] = useState<EsporteChave>("FUTEBOL");
  const [carregandoDados, setCarregandoDados] = useState(true);

  // Players & Balanced Teams state
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<string>("7x7");
  const [prioridadeEquilibrio, setPrioridadeEquilibrio] =
    useState<PrioridadeEquilibrio>("POSICAO_E_NOTA");
  const [teams, setTeams] = useState<TimeEquilibrado[]>([]);
  const [deFora, setDeFora] = useState<GrupoDeFora | null>(null);
  const [equilibrandoTimes, setEquilibrandoTimes] = useState(false);
  const [abaMobile, setAbaMobile] = useState<"JOGADORES" | "TIMES">("JOGADORES");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [avaliandoPlayer, setAvaliandoPlayer] = useState<Player | null>(null);
  const [avaliandoSomenteLeitura, setAvaliandoSomenteLeitura] = useState(false);
  const [showConviteModal, setShowConviteModal] = useState(false);
  const [showSolicitacoesModal, setShowSolicitacoesModal] = useState(false);
  const [solicitacoesPendentes, setSolicitacoesPendentes] = useState<
    SolicitacaoEntrada[]
  >([]);
  const [processandoSolicitacaoId, setProcessandoSolicitacaoId] = useState<
    string | null
  >(null);
  const [erroSolicitacoes, setErroSolicitacoes] = useState("");
  const [showConfigModal, setShowConfigModal] = useState(false);

  // MVP state
  const [estadoMvp, setEstadoMvp] = useState<EstadoVotacaoMvp | null>(null);
  const [showVotacaoMvpModal, setShowVotacaoMvpModal] = useState(false);
  const [showRankingMvpModal, setShowRankingMvpModal] = useState(false);

  // Form state for add/edit/rate player
  const [formName, setFormName] = useState("");
  const [formPosition, setFormPosition] = useState<string>("GOLEIRO");
  const [formRating, setFormRating] = useState<number>(3.0);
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

  const tratarErroAuth = useCallback(
    (falha: unknown): boolean => {
      if (falha instanceof ApiError && falha.status === 401) {
        clearToken();
        router.replace("/login");
        return true;
      }
      return false;
    },
    [router]
  );

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    if (!rachaId) {
      router.replace("/menu");
      return;
    }

    let cancelado = false;

    Promise.resolve()
      .then(() => {
        if (cancelado) return;
        setCarregandoDados(true);

        getCurrentUser(token)
          .then((u) => {
            if (cancelado) return;
            if (u.id) setUsuarioLogadoId(String(u.id));
            const uname = u.username || u.nome || "";
            if (uname) setUsuarioLogadoUsername(uname);
          })
          .catch(() => {
            // Identificação secundária
          });

        return Promise.all([
          obterRacha(token, rachaId),
          listarMembros(token, rachaId),
        ]);
      })
      .then((res) => {
        if (cancelado || !res) return;
        const [dadosRacha, listaMembros] = res;
        const chave = identificarEsporte(dadosRacha.esporte);
        setRachaNome(dadosRacha.nome || "Detalhes do Racha");
        setRachaDescricao(dadosRacha.descricao ?? "");
        setRachaEsporte(dadosRacha.esporte ?? "");
        setEsporteChave(chave);
        setSelectedFormat(FORMATOS_POR_ESPORTE[chave].padrao);
        setPlayers(listaMembros.map((m) => membroParaPlayer(m, true)));
      })
      .catch((falha) => {
        if (cancelado) return;
        if (tratarErroAuth(falha)) return;
        if (falha instanceof ApiError && falha.status === 403) {
          showToast(
            falha.message || "Você não tem permissão para acessar este racha."
          );
          router.replace("/menu");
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
  }, [rachaId, router, showToast, tratarErroAuth]);

  const confirmedCount = useMemo(
    () => players.filter((p) => p.confirmed).length,
    [players]
  );
  const totalCount = players.length;

  const ehProprioUsuario = useCallback(
    (player: Player): boolean => {
      if (usuarioLogadoId && player.userId) {
        return player.userId === usuarioLogadoId;
      }
      if (usuarioLogadoUsername && player.userId) {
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

  const ehAdminDoRacha = useMemo(() => {
    const meuMembro = players.find((p) => ehProprioUsuario(p));
    return meuMembro?.papel === "ADMIN";
  }, [players, ehProprioUsuario]);

  useEffect(() => {
    if (!ehAdminDoRacha || !rachaId) return;
    const token = getToken();
    if (!token) return;

    let cancelado = false;
    listarSolicitacoesPendentes(token, rachaId)
      .then((lista) => {
        if (!cancelado) setSolicitacoesPendentes(lista);
      })
      .catch(() => {
        // Atualização de badge não bloqueia a tela
      });

    return () => {
      cancelado = true;
    };
  }, [ehAdminDoRacha, rachaId]);

  useEffect(() => {
    if (!rachaId) return;
    const token = getToken();
    if (!token) return;

    let cancelado = false;
    obterEstadoVotacaoMvp(token, rachaId)
      .then((estado) => {
        if (!cancelado) setEstadoMvp(estado);
      })
      .catch(() => {
        // Indicador de MVP é secundário: falha não bloqueia a tela
      });

    return () => {
      cancelado = true;
    };
  }, [rachaId]);

  const meuMemberId = useMemo(
    () => players.find((p) => ehProprioUsuario(p))?.id ?? null,
    [players, ehProprioUsuario]
  );

  const membrosGestao = useMemo(
    () =>
      players.map((p) => ({
        id: p.id,
        nome: p.name,
        papel: p.papel,
        userId: p.userId,
        username: p.username,
      })),
    [players]
  );

  const candidatosMvp = useMemo<CandidatoMvp[]>(
    () =>
      players.map((p) => ({
        id: p.id,
        nome: p.name,
        posicao: p.position,
        nota: p.rating,
      })),
    [players]
  );

  const handleRachaAtualizado = (racha: Racha) => {
    setRachaNome(racha.nome);
    setRachaDescricao(racha.descricao ?? "");
    // Feedback de sucesso já é exibido dentro do modal
  };

  const handlePapelAlterado = (membro: MembroRacha) => {
    const novoPapel = membro.papel ?? "PLAYER";
    setPlayers((prev) =>
      prev.map((p) => (p.id === membro.id ? { ...p, papel: novoPapel } : p))
    );

    if (membro.id === meuMemberId && novoPapel !== "ADMIN") {
      setShowConfigModal(false);
      setShowConviteModal(false);
      setShowSolicitacoesModal(false);
      showToast("Você deixou de ser administrador deste racha.");
      return;
    }

    const nome = players.find((p) => p.id === membro.id)?.name ?? "Jogador";
    showToast(
      novoPapel === "ADMIN"
        ? `${nome} agora é administrador!`
        : `${nome} deixou de ser administrador.`
    );
  };

  const handleRachaExcluido = () => {
    setShowConfigModal(false);
    router.replace("/menu");
  };

  const votacaoMvpAberta = estadoMvp?.votacaoAberta ?? null;
  const votoMvpPendente = Boolean(votacaoMvpAberta && !votacaoMvpAberta.jaVotei);

  const toggleConfirmed = (id: string) => {
    setPlayers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, confirmed: !p.confirmed } : p))
    );
  };

  const handleSelectFormat = (fmt: string) => {
    setSelectedFormat(fmt);
    setTeams((prev) =>
      prev.some((t) => t.travado)
        ? prev.map((t) => ({ ...t, travado: false }))
        : prev
    );
  };

  const handleToggleTravarTime = (teamId: number) => {
    setTeams((prev) =>
      prev.map((t) => (t.id === teamId ? { ...t, travado: !t.travado } : t))
    );
  };

  const openAddModal = () => {
    setFormName("");
    setFormPosition(posicoesDisponiveis[0].codigo);
    setFormRating(3.0);
    setErroModal("");
    setShowAddModal(true);
  };

  const handleAddPlayer = async (e: FormEvent) => {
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
        setPlayers((prev) => [...prev, membroParaPlayer(criado, true)]);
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
      if (tratarErroAuth(falha)) return;
      setErroModal(
        falha instanceof Error
          ? falha.message
          : "Não foi possível adicionar o jogador."
      );
    } finally {
      setSalvandoJogador(false);
    }
  };

  const openEditModal = (player: Player) => {
    setEditingPlayer(player);
    setFormName(player.name);
    setFormPosition(
      ehPosicaoValidaParaEsporte(player.position, esporteChave)
        ? player.position
        : posicoesDisponiveis[0].codigo
    );
    setErroModal("");
    setShowEditModal(true);
  };

  const handleEditPlayer = async (e: FormEvent) => {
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
        }
      );

      const playerAtualizado = membroParaPlayer(
        atualizado,
        editingPlayer.confirmed
      );

      setPlayers((prev) =>
        prev.map((p) =>
          p.id === editingPlayer.id
            ? {
                ...p,
                ...playerAtualizado,
                name: playerAtualizado.name || nomeLimpo,
                position: playerAtualizado.position || formPosition,
              }
            : p
        )
      );

      setShowEditModal(false);
      setEditingPlayer(null);
      showToast(`Jogador "${playerAtualizado.name || nomeLimpo}" atualizado!`);
    } catch (falha) {
      if (tratarErroAuth(falha)) return;
      setErroModal(
        falha instanceof Error
          ? falha.message
          : "Não foi possível atualizar o jogador."
      );
    } finally {
      setSalvandoJogador(false);
    }
  };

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
      setTeams((prev) =>
        prev.map((t) => ({
          ...t,
          travado:
            t.travado && !t.jogadores.some((j) => j.id === player.id),
          jogadores: t.jogadores.filter((j) => j.id !== player.id),
        }))
      );
      setDeFora((prev) =>
        prev
          ? {
              ...prev,
              jogadores: prev.jogadores.filter((j) => j.id !== player.id),
            }
          : null
      );

      if (showEditModal && editingPlayer?.id === player.id) {
        setShowEditModal(false);
        setEditingPlayer(null);
      }

      showToast(`Jogador "${player.name}" removido!`);
    } catch (falha) {
      if (tratarErroAuth(falha)) return;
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

  const abrirModalAvaliacao = (player: Player, somenteLeitura = false) => {
    if (!somenteLeitura && ehProprioUsuario(player)) return;
    setErroAvaliacao("");
    setAvaliandoSomenteLeitura(somenteLeitura);
    setAvaliandoPlayer(player);
  };

  const handleConfirmarAvaliacao = async (payload: PayloadAvaliacao) => {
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
        payload
      );

      const playerAtualizado = membroParaPlayer(
        membroAtualizado,
        avaliandoPlayer.confirmed
      );

      setPlayers((prev) =>
        prev.map((p) =>
          p.id === avaliandoPlayer.id ? { ...p, ...playerAtualizado } : p
        )
      );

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
          // Mantém o estado recém-retornado pelo PUT
        });

      const nomeAvaliado = avaliandoPlayer.name;
      setAvaliandoPlayer(null);
      showToast(`Avaliação de "${nomeAvaliado}" registrada com sucesso!`);
    } catch (falha) {
      if (tratarErroAuth(falha)) return;
      setErroAvaliacao(
        falha instanceof Error
          ? falha.message
          : "Não foi possível registrar a avaliação."
      );
    } finally {
      setSalvandoAvaliacao(false);
    }
  };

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
      const confirmadosSet = new Set(confirmadosIds);

      const idsJaTravados = new Set<string>();
      const timesTravados: string[][] = [];

      for (const team of teams) {
        if (!team.travado) continue;
        if (team.jogadores.length !== jogadoresPorTime) continue;
        const ids = team.jogadores.map((j) => j.id);
        if (ids.some((id) => !confirmadosSet.has(id) || idsJaTravados.has(id))) {
          continue;
        }
        ids.forEach((id) => idsJaTravados.add(id));
        timesTravados.push(ids);
      }

      const resultado = await equilibrarTimes(
        token,
        rachaId,
        confirmadosIds,
        jogadoresPorTime,
        {
          prioridadeEquilibrio,
          ...(timesTravados.length > 0 ? { timesTravados } : {}),
        }
      );

      const timesFormatados: TimeEquilibrado[] = resultado.times.map(
        (t, idx) => ({
          id: t.id || idx + 1,
          nome: t.nome || `Time ${idx + 1}`,
          mediaOvr: t.mediaOvr,
          travado: t.travado,
          jogadores: t.jogadores.map((j) => ({
            id: j.id,
            nome: j.nome,
            posicao: j.posicao,
            nota: j.notaInicial,
          })),
        })
      );

      const deForaFormatado: GrupoDeFora | null =
        resultado.deFora && resultado.deFora.jogadores.length > 0
          ? {
              nome: resultado.deFora.nome || "De fora",
              mediaOvr: resultado.deFora.mediaOvr,
              jogadores: resultado.deFora.jogadores.map((j) => ({
                id: j.id,
                nome: j.nome,
                posicao: j.posicao,
                nota: j.notaInicial,
              })),
            }
          : null;

      setTeams(timesFormatados);
      setDeFora(deForaFormatado);
      setAbaMobile("TIMES");
      showToast("Times equilibrados com sucesso!");
    } catch (falha) {
      if (tratarErroAuth(falha)) return;
      showToast(
        falha instanceof Error
          ? falha.message
          : "Não foi possível equilibrar os times. Tente novamente."
      );
    } finally {
      setEquilibrandoTimes(false);
    }
  };

  const handleShareLink = () => {
    if (ehAdminDoRacha) {
      setShowConviteModal(true);
      return;
    }
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      showToast("Link do racha copiado para a área de transferência!");
    }
  };

  const abrirModalSolicitacoes = async () => {
    setErroSolicitacoes("");
    setShowSolicitacoesModal(true);
    const token = getToken();
    if (!token || !rachaId) return;
    try {
      const lista = await listarSolicitacoesPendentes(token, rachaId);
      setSolicitacoesPendentes(lista);
    } catch (falha) {
      if (tratarErroAuth(falha)) return;
      setErroSolicitacoes(
        falha instanceof Error
          ? falha.message
          : "Não foi possível carregar as solicitações."
      );
    }
  };

  const handleAprovarSolicitacao = async (sol: SolicitacaoEntrada) => {
    if (processandoSolicitacaoId) return;
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setProcessandoSolicitacaoId(sol.id);
    setErroSolicitacoes("");
    try {
      await aprovarSolicitacao(token, rachaId, sol.id);
      const [membrosAtualizados, pendentesRestantes] = await Promise.all([
        listarMembros(token, rachaId),
        listarSolicitacoesPendentes(token, rachaId),
      ]);
      setPlayers((prev) => {
        const mapaConfirmados = new Map(prev.map((p) => [p.id, p.confirmed]));
        return membrosAtualizados.map((m) =>
          membroParaPlayer(m, mapaConfirmados.get(m.id) ?? true)
        );
      });
      setSolicitacoesPendentes(pendentesRestantes);
      showToast(`${sol.usernameSolicitante} aprovado no racha!`);
    } catch (falha) {
      if (tratarErroAuth(falha)) return;
      setErroSolicitacoes(
        falha instanceof Error
          ? falha.message
          : "Não foi possível aprovar a solicitação."
      );
    } finally {
      setProcessandoSolicitacaoId(null);
    }
  };

  const handleRecusarSolicitacao = async (sol: SolicitacaoEntrada) => {
    if (processandoSolicitacaoId) return;
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setProcessandoSolicitacaoId(sol.id);
    setErroSolicitacoes("");
    try {
      await recusarSolicitacao(token, rachaId, sol.id);
      setSolicitacoesPendentes((prev) => prev.filter((s) => s.id !== sol.id));
      showToast(`Solicitação de ${sol.usernameSolicitante} recusada.`);
    } catch (falha) {
      if (tratarErroAuth(falha)) return;
      setErroSolicitacoes(
        falha instanceof Error
          ? falha.message
          : "Não foi possível recusar a solicitação."
      );
    } finally {
      setProcessandoSolicitacaoId(null);
    }
  };

  const renderStars = (rating: number, playerId: string) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      if (rating >= i) {
        stars.push(
          <svg
            key={i}
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="#facc15"
            stroke="none"
          >
            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
          </svg>
        );
      } else if (rating >= i - 0.5) {
        const gradId = `racha-half-star-${playerId}-${i}`;
        stars.push(
          <svg key={i} width="14" height="14" viewBox="0 0 24 24" fill="none">
            <defs>
              <linearGradient id={gradId}>
                <stop offset="50%" stopColor="#facc15" />
                <stop offset="50%" stopColor="#374151" />
              </linearGradient>
            </defs>
            <path
              fill={`url(#${gradId})`}
              d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"
            />
          </svg>
        );
      } else {
        stars.push(
          <svg
            key={i}
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="#374151"
            stroke="none"
          >
            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
          </svg>
        );
      }
    }
    return (
      <div className={styles.starRating}>
        {stars}
        <span className={styles.ovrLabel}>{rating.toFixed(1)}</span>
      </div>
    );
  };

  return (
    <div className={styles.container}>
      {toastMessage && <div className={styles.toast}>{toastMessage}</div>}

      {/* ── Top Header Navigation Bar ── */}
      <header className={styles.topHeader}>
        <div className={styles.headerLeft}>
          <Link
            href="/menu"
            className={styles.backBtn}
            aria-label="Voltar para o Menu"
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
            <h1 className={styles.rachaTitle} title={rachaNome}>
              {rachaNome}
            </h1>
            {rachaDescricao && (
              <p
                className={styles.rachaDescricao}
                title={rachaDescricao}
                id="racha-descricao"
              >
                {rachaDescricao}
              </p>
            )}
            <span className={styles.rachaSubtitle}>
              {confirmedCount}/{totalCount} Confirmados
            </span>
          </div>
        </div>

        <div className={styles.toolbarIcons}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={handleShareLink}
            title={ehAdminDoRacha ? "Convidar jogadores" : "Compartilhar Racha"}
            aria-label={ehAdminDoRacha ? "Convidar jogadores" : "Compartilhar Racha"}
            id="btn-share-racha"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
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
          {ehAdminDoRacha && (
            <button
              type="button"
              className={styles.iconBtn}
              onClick={abrirModalSolicitacoes}
              title="Solicitações de entrada"
              aria-label="Solicitações de entrada"
              id="btn-solicitacoes-racha"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <polyline points="17 11 19 13 23 9" />
              </svg>
              {solicitacoesPendentes.length > 0 && (
                <span
                  className={styles.toolbarBadge}
                  id="badge-solicitacoes-pendentes"
                >
                  {solicitacoesPendentes.length}
                </span>
              )}
            </button>
          )}
          {ehAdminDoRacha && (
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setShowConfigModal(true)}
              title="Configurações do racha"
              aria-label="Configurações do racha"
              id="btn-config-racha"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          )}

          <button
            type="button"
            className={`${styles.iconBtn} ${
              votacaoMvpAberta ? styles.iconBtnMvpAtivo : ""
            }`}
            onClick={() => setShowVotacaoMvpModal(true)}
            title={
              votoMvpPendente
                ? "Votação de MVP aberta — vote agora!"
                : "Votação de MVP"
            }
            aria-label={
              votoMvpPendente
                ? "Votação de MVP aberta, você ainda não votou"
                : "Votação de MVP"
            }
            id="btn-votacao-mvp"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="8" r="6" />
              <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
            </svg>
            {votoMvpPendente && (
              <span
                className={styles.toolbarDot}
                id="badge-votacao-mvp-pendente"
                aria-hidden="true"
              />
            )}
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setShowRankingMvpModal(true)}
            title="Ranking de MVPs"
            aria-label="Ranking de MVPs"
            id="btn-ranking-mvp"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
              <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
              <path d="M4 22h16" />
              <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
              <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
              <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
          </button>
        </div>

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
              onClick={() => handleSelectFormat(fmt)}
              id={`format-pill-${fmt}`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </header>

      {/* ── Aviso de votação de MVP pendente ── */}
      {votoMvpPendente && votacaoMvpAberta && (
        <button
          type="button"
          className={styles.mvpBanner}
          onClick={() => setShowVotacaoMvpModal(true)}
          id="banner-votacao-mvp"
        >
          <span className={styles.mvpBannerDot} aria-hidden="true" />
          <span className={styles.mvpBannerText}>
            <strong>Votação de MVP aberta</strong>
            {votacaoMvpAberta.titulo ? ` · ${votacaoMvpAberta.titulo}` : ""}
            <span className={styles.mvpBannerCta}> — toque para votar</span>
          </span>
          <span className={styles.mvpBannerArrow} aria-hidden="true">
            →
          </span>
        </button>
      )}

      {/* ── Mobile Tabs (Jogadores | Times) ── */}
      <div
        className={styles.mobileTabsBar}
        role="tablist"
        aria-label="Seções do racha"
      >
        <button
          type="button"
          role="tab"
          aria-selected={abaMobile === "JOGADORES"}
          className={`${styles.mobileTabBtn} ${
            abaMobile === "JOGADORES" ? styles.mobileTabBtnActive : ""
          }`}
          onClick={() => setAbaMobile("JOGADORES")}
          id="mobile-tab-jogadores"
        >
          Jogadores ({totalCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={abaMobile === "TIMES"}
          className={`${styles.mobileTabBtn} ${
            abaMobile === "TIMES" ? styles.mobileTabBtnActive : ""
          }`}
          onClick={() => setAbaMobile("TIMES")}
          id="mobile-tab-times"
        >
          {teams.length > 0 ? `Times (${teams.length})` : "Times"}
        </button>
      </div>

      {/* ── Main Content Grid (Jogadores vs Times) ── */}
      <main className={styles.mainGrid}>
        {/* Left Column: Jogadores */}
        <section
          className={`${styles.columnSection} ${
            abaMobile !== "JOGADORES" ? styles.mobileHidden : ""
          }`}
          aria-labelledby="jogadores-heading"
        >
          <div className={styles.sectionHeader}>
            <h2 id="jogadores-heading" className={styles.columnTitle}>
              Jogadores
            </h2>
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
          </div>

          <div className={styles.playersList}>
            {carregandoDados ? (
              <div className={styles.emptyPlayersText}>
                Carregando jogadores...
              </div>
            ) : players.length === 0 ? (
              <div className={styles.emptyPlayersText}>
                Nenhum jogador cadastrado ainda. Clique em{" "}
                <strong>Adicionar</strong> para incluir o primeiro!
              </div>
            ) : (
              players.map((player) => {
                const proprioUsuario = ehProprioUsuario(player);
                const temMediaAtributos = Boolean(
                  player.mediaAtributos &&
                    Object.keys(player.mediaAtributos).length > 0
                );

                return (
                  <div
                    key={player.id}
                    className={`${styles.playerCard} ${
                      !player.confirmed ? styles.playerCardUnconfirmed : ""
                    }`}
                    id={`player-card-${player.id}`}
                  >
                    <button
                      type="button"
                      className={`${styles.checkCircleBtn} ${
                        player.confirmed ? styles.checkCircleActive : ""
                      }`}
                      onClick={() => toggleConfirmed(player.id)}
                      title={
                        player.confirmed
                          ? "Desmarcar presença"
                          : "Confirmar presença"
                      }
                      aria-label={`Confirmar presença de ${player.name}`}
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

                    <div className={styles.playerAvatar}>
                      {player.name.charAt(0).toUpperCase()}
                    </div>

                    <div className={styles.playerInfo}>
                      <div className={styles.playerTopRow}>
                        <span
                          className={styles.playerName}
                          title={player.name}
                        >
                          {player.name}
                        </span>
                        <div className={styles.playerActions}>
                          <button
                            type="button"
                            className={styles.rateBtn}
                            onClick={() => abrirModalAvaliacao(player, false)}
                            disabled={proprioUsuario}
                            title={
                              proprioUsuario
                                ? "Você não pode avaliar a si mesmo"
                                : `Avaliar ${player.name}`
                            }
                            aria-label={`Avaliar ${player.name}`}
                            id={`rate-player-${player.id}`}
                          >
                            ★ Avaliar
                          </button>
                          {proprioUsuario && temMediaAtributos && (
                            <button
                              type="button"
                              className={styles.attrViewBtn}
                              onClick={() => abrirModalAvaliacao(player, true)}
                              title="Ver seus atributos médios"
                              aria-label={`Ver atributos de ${player.name}`}
                              id={`view-attrs-${player.id}`}
                            >
                              Atributos
                            </button>
                          )}
                          <button
                            type="button"
                            className={styles.editBtn}
                            onClick={() => openEditModal(player)}
                            title="Editar jogador"
                            aria-label={`Editar ${player.name}`}
                            id={`edit-player-${player.id}`}
                          >
                            <svg
                              width="14"
                              height="14"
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
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6M14 11v6" />
                              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      <div className={styles.playerBottomRow}>
                        <span className={styles.playerBadges}>
                          <PositionBadge posicao={player.position} />
                          {player.papel === "ADMIN" && (
                            <span
                              className={styles.adminBadge}
                              title="Administrador do racha"
                              id={`admin-badge-${player.id}`}
                            >
                              👑 Admin
                            </span>
                          )}
                        </span>
                        {renderStars(player.rating, player.id)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Times */}
        <section
          className={`${styles.columnSection} ${
            abaMobile !== "TIMES" ? styles.mobileHidden : ""
          }`}
          aria-labelledby="times-heading"
        >
          <div className={styles.sectionHeader}>
            <h2 id="times-heading" className={styles.columnTitle}>
              Times
            </h2>
            <div className={styles.timesHeaderActions}>
              <div
                className={styles.prioritySelector}
                role="radiogroup"
                aria-label="Prioridade de equilíbrio"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={prioridadeEquilibrio === "POSICAO_E_NOTA"}
                  className={`${styles.priorityPill} ${
                    prioridadeEquilibrio === "POSICAO_E_NOTA"
                      ? styles.priorityPillActive
                      : ""
                  }`}
                  onClick={() => setPrioridadeEquilibrio("POSICAO_E_NOTA")}
                  disabled={equilibrandoTimes}
                  id="prioridade-posicao-nota"
                >
                  Posição + Nota
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={prioridadeEquilibrio === "APENAS_NOTA"}
                  className={`${styles.priorityPill} ${
                    prioridadeEquilibrio === "APENAS_NOTA"
                      ? styles.priorityPillActive
                      : ""
                  }`}
                  onClick={() => setPrioridadeEquilibrio("APENAS_NOTA")}
                  disabled={equilibrandoTimes}
                  id="prioridade-apenas-nota"
                >
                  Apenas Nota
                </button>
              </div>
              <button
                type="button"
                className={styles.btnPrimaryGreen}
                onClick={handleFormarTimes}
                disabled={equilibrandoTimes}
                id="btn-formar-times"
              >
                {equilibrandoTimes ? "Formando..." : "Formar Times"}
              </button>
            </div>
          </div>

          <TimesPanel
            times={teams}
            deFora={deFora}
            carregando={equilibrandoTimes}
            onToggleTravarTime={handleToggleTravarTime}
          />
        </section>
      </main>

      {/* ── Avaliar Jogador Modal ── */}
      <AvaliarJogadorModal
        aberto={Boolean(avaliandoPlayer)}
        esporte={esporteChave}
        somenteLeitura={avaliandoSomenteLeitura}
        jogador={
          avaliandoPlayer
            ? {
                id: avaliandoPlayer.id,
                nome: avaliandoPlayer.name,
                posicao: avaliandoPlayer.position,
                notaAtual: avaliandoPlayer.rating,
                minhaNota: avaliandoPlayer.minhaNota,
                meuTipoAvaliacao: avaliandoPlayer.meuTipoAvaliacao,
                meusAtributos: avaliandoPlayer.meusAtributos,
                mediaAtributos: avaliandoPlayer.mediaAtributos,
                totalAvaliacoes: avaliandoPlayer.totalAvaliacoes,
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
                    <option key={pos.codigo} value={pos.codigo}>
                      {pos.label}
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
                    <option key={pos.codigo} value={pos.codigo}>
                      {pos.label}
                    </option>
                  ))}
                </select>
              </div>

              <p className={styles.editHintText}>
                Alterar a posição recalcula automaticamente o OVR das avaliações
                avançadas recebidas pelo jogador.
              </p>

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

      {/* ── Modais de Convite e Solicitações (Admin) ── */}
      <CompartilharConviteModal
        aberto={showConviteModal}
        token={getToken() ?? ""}
        rachaId={rachaId}
        rachaNome={rachaNome}
        onClose={() => setShowConviteModal(false)}
        onAuthError={tratarErroAuth}
      />

      <SolicitacoesModal
        aberto={showSolicitacoesModal}
        solicitacoes={solicitacoesPendentes}
        processandoId={processandoSolicitacaoId}
        erro={erroSolicitacoes}
        onAprovar={handleAprovarSolicitacao}
        onRecusar={handleRecusarSolicitacao}
        onClose={() => setShowSolicitacoesModal(false)}
      />

      {/* ── Configurações do Racha (Admin) ── */}
      <ConfiguracoesRachaModal
        aberto={showConfigModal && ehAdminDoRacha}
        token={getToken() ?? ""}
        rachaId={rachaId}
        nome={rachaNome}
        descricao={rachaDescricao}
        esporte={rachaEsporte}
        membros={membrosGestao}
        meuMemberId={meuMemberId}
        onRachaAtualizado={handleRachaAtualizado}
        onPapelAlterado={handlePapelAlterado}
        onRachaExcluido={handleRachaExcluido}
        onClose={() => setShowConfigModal(false)}
        onAuthError={tratarErroAuth}
      />

      {/* ── Modais de MVP ── */}
      <VotacaoMvpModal
        aberto={showVotacaoMvpModal}
        token={getToken() ?? ""}
        rachaId={rachaId}
        ehAdmin={ehAdminDoRacha}
        candidatos={candidatosMvp}
        meuMemberId={meuMemberId}
        estadoInicial={estadoMvp}
        onEstadoAtualizado={setEstadoMvp}
        onClose={() => setShowVotacaoMvpModal(false)}
        onAuthError={tratarErroAuth}
      />

      <RankingMvpModal
        aberto={showRankingMvpModal}
        token={getToken() ?? ""}
        rachaId={rachaId}
        rachaNome={rachaNome}
        meuMemberId={meuMemberId}
        onClose={() => setShowRankingMvpModal(false)}
        onAuthError={tratarErroAuth}
      />
    </div>
  );
}
