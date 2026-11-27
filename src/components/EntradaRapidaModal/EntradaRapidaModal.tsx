"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AvatarSvg from "../AvatarSvg/AvatarSvg";
import {
  CORES_UNIFORME,
  DEFAULT_AVATAR,
  obterAvatarLocal,
  salvarAvatarLocal,
  sortearAvatar,
  type AvatarConfig,
} from "../../utils/avatar";
import styles from "./EntradaRapidaModal.module.css";

interface EntradaRapidaModalProps {
  rachaId: string;
  rachaNome: string;
  esporte: string;
  formato: string;
  confirmadosCount: number;
  posicoesDisponiveis: string[];
  estaLogado: boolean;
  jaParticipa: boolean;
  apelidoInicial?: string;
  posicaoInicial?: string;
  avatarInicial?: AvatarConfig | null;
  loginRedirectUrl: string;
  salvando: boolean;
  erro?: string;
  onClose: () => void;
  onSubmit: (dados: {
    nome: string;
    posicao: string;
    avatar: AvatarConfig;
  }) => void;
}

export default function EntradaRapidaModal({
  rachaId,
  rachaNome,
  esporte,
  formato,
  confirmadosCount,
  posicoesDisponiveis,
  estaLogado,
  jaParticipa,
  apelidoInicial = "",
  posicaoInicial,
  avatarInicial,
  loginRedirectUrl,
  salvando,
  erro,
  onClose,
  onSubmit,
}: EntradaRapidaModalProps) {
  const router = useRouter();

  const [avatar, setAvatar] = useState<AvatarConfig>(() => {
    const salvo = avatarInicial ?? obterAvatarLocal();
    return {
      ...DEFAULT_AVATAR,
      ...(salvo ?? {}),
      apelido: apelidoInicial || salvo?.apelido || "",
    };
  });

  const [posicao, setPosicao] = useState<string>(
    posicaoInicial && posicoesDisponiveis.includes(posicaoInicial)
      ? posicaoInicial
      : posicoesDisponiveis[0] ?? "Meio-Campista"
  );

  const handleSortear = () => {
    setAvatar((prev) =>
      sortearAvatar({
        apelido: prev.apelido,
        camisa: prev.camisa,
        esporteFavorito: prev.esporteFavorito,
      })
    );
  };

  const abrirEstudioCompleto = () => {
    salvarAvatarLocal({
      ...avatar,
      posicaoFavorita: posicao,
    });
    const returnTo = `/racha?id=${rachaId}&convite=1`;
    router.push(
      `/avatar?rachaId=${encodeURIComponent(rachaId)}&esporte=${encodeURIComponent(
        esporte
      )}&posicao=${encodeURIComponent(posicao)}&returnTo=${encodeURIComponent(
        returnTo
      )}`
    );
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalAvatar: AvatarConfig = {
      ...avatar,
      apelido: avatar.apelido.trim(),
      posicaoFavorita: posicao,
    };
    salvarAvatarLocal(finalAvatar);
    onSubmit({
      nome: avatar.apelido.trim(),
      posicao,
      avatar: finalAvatar,
    });
  };

  return (
    <div className={styles.overlay} onClick={() => !salvando && onClose()}>
      <form
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleFormSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="entrada-rapida-titulo"
      >
        {/* Header estilo Entrada Rápida */}
        <div className={styles.header}>
          <div>
            <div className={styles.headerTopTags}>
              <span className={styles.rachaTag}>{esporte}</span>
              <span className={styles.formatTag}>{formato}</span>
            </div>
            <h2 id="entrada-rapida-titulo" className={styles.rachaTitle}>
              {rachaNome}
            </h2>
          </div>

          <div className={styles.headerRight}>
            <span className={styles.countPill}>
              ● {confirmadosCount}{" "}
              {confirmadosCount === 1 ? "confirmado" : "confirmados"}
            </span>
            <button
              type="button"
              className={styles.closeBtn}
              disabled={salvando}
              onClick={onClose}
              aria-label="Fechar"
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
        </div>

        {/* Box Seu Avatar */}
        <div className={styles.avatarBox}>
          <div className={styles.avatarBoxTop}>
            <span className={styles.avatarBoxLabel}>Seu Avatar</span>
            <div className={styles.avatarBoxBtns}>
              <button
                type="button"
                className={styles.smallOutlineBtn}
                onClick={handleSortear}
              >
                🔀 Sortear
              </button>
              <button
                type="button"
                className={styles.smallOutlineBtn}
                onClick={abrirEstudioCompleto}
              >
                🎨 Estúdio
              </button>
            </div>
          </div>

          <AvatarSvg config={avatar} size={138} showGlowRing />

          <div className={styles.quickSwatches}>
            {CORES_UNIFORME.slice(0, 5).map((cor) => (
              <button
                key={cor}
                type="button"
                className={`${styles.quickColorDot} ${
                  avatar.corUniforme === cor ? styles.quickColorDotActive : ""
                }`}
                style={{ backgroundColor: cor }}
                onClick={() =>
                  setAvatar((prev) => ({
                    ...prev,
                    corUniforme: cor,
                    corAcessorio: cor,
                  }))
                }
                aria-label={`Uniforme cor ${cor}`}
              />
            ))}
          </div>
        </div>

        {!estaLogado && (
          <div className={styles.guestHint}>
            Entrando sem conta: sua participação não ficará salva no histórico.{" "}
            <Link href={loginRedirectUrl} className={styles.guestLoginLink}>
              Entrar na conta
            </Link>
          </div>
        )}

        {erro && (
          <p className={styles.errorMsg} role="alert">
            {erro}
          </p>
        )}

        {/* Apelido + Camisa */}
        <div className={styles.inputsRow}>
          <div className={styles.fieldGroup}>
            <label htmlFor="rapida-apelido" className={styles.label}>
              Seu Apelido
            </label>
            <input
              id="rapida-apelido"
              type="text"
              maxLength={24}
              placeholder="Ex: demo_player"
              className={styles.input}
              value={avatar.apelido}
              disabled={salvando}
              onChange={(e) =>
                setAvatar((prev) => ({ ...prev, apelido: e.target.value }))
              }
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="rapida-camisa" className={styles.label}>
              Camisa
            </label>
            <input
              id="rapida-camisa"
              type="number"
              min={0}
              max={99}
              className={`${styles.input} ${styles.inputCenter}`}
              value={avatar.camisa}
              disabled={salvando}
              onChange={(e) =>
                setAvatar((prev) => ({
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

        {/* Sua Posição */}
        <div className={styles.fieldGroup}>
          <span className={styles.label}>Sua Posição</span>
          <div className={styles.positionsWrap}>
            {posicoesDisponiveis.map((pos) => (
              <button
                key={pos}
                type="button"
                disabled={salvando}
                className={`${styles.posPill} ${
                  posicao === pos ? styles.posPillActive : ""
                }`}
                onClick={() => setPosicao(pos)}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className={styles.ctaBtn}
          disabled={salvando}
          id="btn-confirmar-entrada-rapida"
        >
          {salvando
            ? "Salvando..."
            : jaParticipa
              ? "✓ Salvar Avatar e Posição"
              : "➔ Entrar no Racha"}
        </button>
      </form>
    </div>
  );
}
