"use client";

import { useState, type FormEvent } from "react";
import {
  atualizarRacha,
  excluirRacha,
  alterarPapelMembro,
  type MembroRacha,
  type PapelMembro,
  type Racha,
} from "../../services/rachaService";
import styles from "./ConfiguracoesRachaModal.module.css";

export interface MembroGestao {
  id: string;
  nome: string;
  papel?: string;
  userId?: string;
  username?: string;
}

export interface ConfiguracoesRachaModalProps {
  aberto: boolean;
  token: string;
  rachaId: string;
  nome: string;
  descricao?: string;
  esporte: string;
  membros: MembroGestao[];
  meuMemberId?: string | null;
  onRachaAtualizado: (racha: Racha) => void;
  onPapelAlterado: (membro: MembroRacha) => void;
  onRachaExcluido: () => void;
  onClose: () => void;
  onAuthError?: (erro: unknown) => void;
}

const NOME_MAX = 40;
const DESCRICAO_MAX = 255;

type Ocupado = "SALVAR" | "EXCLUIR" | `PAPEL:${string}` | null;

export default function ConfiguracoesRachaModal(
  props: ConfiguracoesRachaModalProps
) {
  if (!props.aberto) return null;
  return <ConfiguracoesRachaConteudo key={props.rachaId} {...props} />;
}

function mensagemErro(falha: unknown, padrao: string): string {
  return falha instanceof Error && falha.message ? falha.message : padrao;
}

function ConfiguracoesRachaConteudo({
  token,
  rachaId,
  nome,
  descricao = "",
  esporte,
  membros,
  meuMemberId = null,
  onRachaAtualizado,
  onPapelAlterado,
  onRachaExcluido,
  onClose,
  onAuthError,
}: ConfiguracoesRachaModalProps) {
  const [formNome, setFormNome] = useState(nome);
  const [formDescricao, setFormDescricao] = useState(descricao);
  const [ocupado, setOcupado] = useState<Ocupado>(null);
  const [erroEdicao, setErroEdicao] = useState("");
  const [sucessoEdicao, setSucessoEdicao] = useState("");
  const [erroAdmins, setErroAdmins] = useState("");
  const [confirmarAutoRebaixar, setConfirmarAutoRebaixar] = useState(false);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [textoConfirmacao, setTextoConfirmacao] = useState("");
  const [erroExclusao, setErroExclusao] = useState("");

  const algoEmAndamento = ocupado !== null;
  const nomeLimpo = formNome.trim();
  const houveAlteracao =
    nomeLimpo !== nome.trim() || formDescricao.trim() !== descricao.trim();

  const comConta = membros.filter((m) => Boolean(m.userId));
  const totalVirtuais = membros.length - comConta.length;
  const totalAdmins = membros.filter((m) => m.papel === "ADMIN").length;
  const ultimoAdmin = totalAdmins <= 1;

  const adminsPrimeiro = [...comConta].sort((a, b) => {
    const pa = a.papel === "ADMIN" ? 0 : 1;
    const pb = b.papel === "ADMIN" ? 0 : 1;
    return pa - pb || a.nome.localeCompare(b.nome, "pt-BR");
  });

  const nomeConfirmaExclusao =
    textoConfirmacao.trim().toLowerCase() === nome.trim().toLowerCase();

  const handleSalvar = async (e: FormEvent) => {
    e.preventDefault();
    if (algoEmAndamento) return;
    if (!nomeLimpo) {
      setErroEdicao("Informe o nome do racha.");
      return;
    }
    setOcupado("SALVAR");
    setErroEdicao("");
    setSucessoEdicao("");
    try {
      const atualizado = await atualizarRacha(token, rachaId, {
        nome: nomeLimpo,
        descricao: formDescricao.trim() || null,
      });
      onRachaAtualizado(atualizado);
      setFormNome(atualizado.nome);
      setFormDescricao(atualizado.descricao ?? "");
      setSucessoEdicao("✓ Alterações salvas!");
    } catch (falha) {
      onAuthError?.(falha);
      setErroEdicao(mensagemErro(falha, "Não foi possível salvar as alterações."));
    } finally {
      setOcupado(null);
    }
  };

  const handleAlterarPapel = async (membro: MembroGestao, papel: PapelMembro) => {
    if (algoEmAndamento) return;
    const souEu = membro.id === meuMemberId;
    if (papel === "PLAYER" && souEu && !confirmarAutoRebaixar) {
      setConfirmarAutoRebaixar(true);
      return;
    }
    setOcupado(`PAPEL:${membro.id}`);
    setErroAdmins("");
    try {
      const atualizado = await alterarPapelMembro(token, rachaId, membro.id, papel);
      setConfirmarAutoRebaixar(false);
      // Se o próprio usuário se rebaixou, o pai fecha o modal (desmonta este componente).
      onPapelAlterado(atualizado);
    } catch (falha) {
      onAuthError?.(falha);
      setErroAdmins(mensagemErro(falha, "Não foi possível alterar o papel."));
    } finally {
      setOcupado(null);
    }
  };

  const handleExcluir = async () => {
    if (algoEmAndamento || !nomeConfirmaExclusao) return;
    setOcupado("EXCLUIR");
    setErroExclusao("");
    try {
      await excluirRacha(token, rachaId);
      onRachaExcluido();
    } catch (falha) {
      onAuthError?.(falha);
      setErroExclusao(mensagemErro(falha, "Não foi possível excluir o racha."));
      setOcupado(null);
    }
  };

  return (
    <div
      className={styles.modalOverlay}
      onClick={() => !algoEmAndamento && onClose()}
    >
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="config-racha-title"
      >
        <div className={styles.header}>
          <h3 id="config-racha-title" className={styles.title}>
            Configurações do Racha
          </h3>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={algoEmAndamento}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        {/* ── Editar racha ── */}
        <section className={styles.section} aria-labelledby="config-editar-title">
          <h4 id="config-editar-title" className={styles.sectionTitle}>
            Editar Racha
          </h4>
          <form className={styles.form} onSubmit={handleSalvar}>
            <div className={styles.field}>
              <label htmlFor="config-racha-nome" className={styles.label}>
                Nome
              </label>
              <input
                id="config-racha-nome"
                type="text"
                className={styles.input}
                value={formNome}
                maxLength={NOME_MAX}
                required
                disabled={algoEmAndamento}
                onChange={(e) => {
                  setFormNome(e.target.value);
                  setSucessoEdicao("");
                }}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="config-racha-descricao" className={styles.label}>
                Descrição <span className={styles.optional}>(opcional)</span>
              </label>
              <textarea
                id="config-racha-descricao"
                className={styles.textarea}
                value={formDescricao}
                maxLength={DESCRICAO_MAX}
                rows={3}
                placeholder="Ex.: Society semanal na Arena Parque"
                disabled={algoEmAndamento}
                onChange={(e) => {
                  setFormDescricao(e.target.value);
                  setSucessoEdicao("");
                }}
              />
              <span className={styles.counter}>
                {formDescricao.length}/{DESCRICAO_MAX}
              </span>
            </div>

            <div className={styles.readonlyRow}>
              <span className={styles.label}>Esporte</span>
              <span className={styles.readonlyValue}>{esporte || "—"}</span>
              <span className={styles.readonlyHint}>não pode ser alterado</span>
            </div>

            {erroEdicao && (
              <p className={styles.errorBox} role="alert">
                {erroEdicao}
              </p>
            )}
            {sucessoEdicao && (
              <p className={styles.successBox} role="status">
                {sucessoEdicao}
              </p>
            )}

            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={algoEmAndamento || !nomeLimpo || !houveAlteracao}
              id="btn-salvar-racha"
            >
              {ocupado === "SALVAR" ? "Salvando..." : "Salvar alterações"}
            </button>
          </form>
        </section>

        {/* ── Administradores ── */}
        <section className={styles.section} aria-labelledby="config-admins-title">
          <div className={styles.sectionHeaderRow}>
            <h4 id="config-admins-title" className={styles.sectionTitle}>
              Administradores
            </h4>
            <span className={styles.countPill}>
              {totalAdmins} {totalAdmins === 1 ? "admin" : "admins"}
            </span>
          </div>
          <p className={styles.sectionHint}>
            Somente jogadores com conta vinculada podem ser administradores.
            {totalVirtuais > 0 &&
              ` ${totalVirtuais} ${
                totalVirtuais === 1 ? "perfil virtual não aparece" : "perfis virtuais não aparecem"
              } aqui.`}
          </p>

          {erroAdmins && (
            <p className={styles.errorBox} role="alert">
              {erroAdmins}
            </p>
          )}

          {confirmarAutoRebaixar && (
            <div className={styles.warnBox} role="alert">
              <p>
                Você vai deixar de ser administrador e perderá acesso a estas
                configurações. Deseja continuar?
              </p>
              <div className={styles.inlineActions}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setConfirmarAutoRebaixar(false)}
                  disabled={algoEmAndamento}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={styles.btnDangerOutline}
                  onClick={() => {
                    const eu = comConta.find((m) => m.id === meuMemberId);
                    if (eu) handleAlterarPapel(eu, "PLAYER");
                  }}
                  disabled={algoEmAndamento}
                  id="btn-confirmar-auto-rebaixar"
                >
                  {ocupado === `PAPEL:${meuMemberId}` ? "Removendo..." : "Sim, deixar de ser admin"}
                </button>
              </div>
            </div>
          )}

          {adminsPrimeiro.length === 0 ? (
            <div className={styles.emptyBox}>
              Nenhum jogador com conta vinculada neste racha.
            </div>
          ) : (
            <ul className={styles.memberList}>
              {adminsPrimeiro.map((m) => {
                const ehAdmin = m.papel === "ADMIN";
                const souEu = m.id === meuMemberId;
                const carregandoEste = ocupado === `PAPEL:${m.id}`;
                const bloqueado = ehAdmin && ultimoAdmin;
                return (
                  <li
                    key={m.id}
                    className={`${styles.memberItem} ${ehAdmin ? styles.memberAdmin : ""}`}
                    id={`config-membro-${m.id}`}
                  >
                    <span className={styles.avatar} aria-hidden="true">
                      {m.nome.charAt(0).toUpperCase() || "?"}
                    </span>
                    <span className={styles.memberInfo}>
                      <span className={styles.memberNameRow}>
                        <span className={styles.memberName} title={m.nome}>
                          {m.nome}
                        </span>
                        {souEu && <span className={styles.tagVoce}>Você</span>}
                      </span>
                      <span className={ehAdmin ? styles.roleAdmin : styles.rolePlayer}>
                        {ehAdmin ? "👑 Admin" : "Jogador"}
                      </span>
                    </span>
                    {ehAdmin ? (
                      <button
                        type="button"
                        className={styles.btnDangerOutline}
                        onClick={() => handleAlterarPapel(m, "PLAYER")}
                        disabled={algoEmAndamento || bloqueado}
                        title={
                          bloqueado
                            ? "O racha precisa ter pelo menos 1 administrador"
                            : `Remover ${m.nome} dos administradores`
                        }
                        id={`btn-remover-admin-${m.id}`}
                      >
                        {carregandoEste ? "..." : "Remover Admin"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={styles.btnOutline}
                        onClick={() => handleAlterarPapel(m, "ADMIN")}
                        disabled={algoEmAndamento}
                        id={`btn-tornar-admin-${m.id}`}
                      >
                        {carregandoEste ? "..." : "Tornar Admin"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {ultimoAdmin && (
            <p className={styles.sectionHint}>
              ⚠ Você é o único administrador. Promova outro jogador antes de
              deixar de ser admin.
            </p>
          )}
        </section>

        {/* ── Zona de perigo ── */}
        <section
          className={`${styles.section} ${styles.dangerZone}`}
          aria-labelledby="config-perigo-title"
        >
          <h4 id="config-perigo-title" className={styles.dangerTitle}>
            Zona de Perigo
          </h4>
          <p className={styles.sectionHint}>
            Excluir o racha remove permanentemente jogadores, avaliações e
            convites. Esta ação não pode ser desfeita.
          </p>

          {erroExclusao && (
            <p className={styles.errorBox} role="alert">
              {erroExclusao}
            </p>
          )}

          {confirmandoExclusao ? (
            <div className={styles.confirmDelete}>
              <label htmlFor="config-confirmar-exclusao" className={styles.confirmLabel}>
                Para confirmar, digite o nome do racha: <strong>{nome}</strong>
              </label>
              <input
                id="config-confirmar-exclusao"
                type="text"
                className={styles.input}
                value={textoConfirmacao}
                autoComplete="off"
                disabled={algoEmAndamento}
                onChange={(e) => setTextoConfirmacao(e.target.value)}
              />
              <div className={styles.inlineActions}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => {
                    setConfirmandoExclusao(false);
                    setTextoConfirmacao("");
                  }}
                  disabled={algoEmAndamento}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={styles.btnDanger}
                  onClick={handleExcluir}
                  disabled={algoEmAndamento || !nomeConfirmaExclusao}
                  id="btn-confirmar-excluir-racha"
                >
                  {ocupado === "EXCLUIR" ? "Excluindo..." : "Excluir definitivamente"}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className={styles.btnDanger}
              onClick={() => setConfirmandoExclusao(true)}
              disabled={algoEmAndamento}
              id="btn-excluir-racha"
            >
              Excluir Racha
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
