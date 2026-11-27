"use client";

import { useState, FormEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ApiError } from "../../services/apiClient";
import { registerUser } from "../../services/userService";
import { loginUser } from "../../services/authService";
import {
  setToken,
  setUsername,
  DEMO_TOKEN,
  DEMO_USERNAME,
} from "../../services/tokenService";
import { consumirRetornoPosAuth } from "../../services/conviteService";
import styles from "./page.module.css";

interface FormData {
  username: string;
  email: string;
  senha: string;
  confirmarSenha: string;
}

interface FormErrors {
  username?: string;
  email?: string;
  senha?: string;
  confirmarSenha?: string;
}

export default function CadastroPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    username: "",
    email: "",
    senha: "",
    confirmarSenha: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [erroApi, setErroApi] = useState("");
  const [carregando, setCarregando] = useState(false);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    // Limpa o erro do campo assim que o usuário volta a digitar nele
    if (errors[name as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  function validate(): boolean {
    const newErrors: FormErrors = {};
    const username = formData.username.trim();
    const email = formData.email.trim();
    const senhaBytes = new TextEncoder().encode(formData.senha).length;

    if (!username) {
      newErrors.username = "Informe um nome de usuário";
    } else if (username.length < 4 || username.length > 16) {
      newErrors.username = "O nome de usuário deve ter entre 4 e 16 caracteres";
    } else if (!/^[A-Za-z0-9_]+$/.test(username)) {
      newErrors.username = "Use apenas letras, números e _ (sem espaços e sem ponto .)";
    }

    if (!email) {
      newErrors.email = "Informe seu email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Digite um email válido";
    }

    if (!formData.senha) {
      newErrors.senha = "Informe uma senha";
    } else if (formData.senha.length < 8) {
      newErrors.senha = "A senha deve ter pelo menos 8 caracteres";
    } else if (formData.senha.length > 72 || senhaBytes > 72) {
      newErrors.senha = "A senha deve ter no máximo 72 caracteres";
    } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/.test(formData.senha)) {
      newErrors.senha = "A senha deve conter pelo menos uma letra maiúscula, uma minúscula e um número";
    }

    if (!formData.confirmarSenha) {
      newErrors.confirmarSenha = "Confirme sua senha";
    } else if (formData.confirmarSenha !== formData.senha) {
      newErrors.confirmarSenha = "As senhas não coincidem";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErroApi("");

    if (!validate()) return;

    const username = formData.username.trim();
    const email = formData.email.trim();

    setCarregando(true);

    try {
      await registerUser({ username, email, senha: formData.senha });
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 400 && falha.fieldErrors) {
        const mappedErrors: FormErrors = {};
        const unmappedMessages: string[] = [];

        for (const [campo, mensagem] of Object.entries(falha.fieldErrors)) {
          if (
            campo === "username" ||
            campo === "email" ||
            campo === "senha" ||
            campo === "confirmarSenha"
          ) {
            mappedErrors[campo] = mensagem;
          } else {
            unmappedMessages.push(`${campo}: ${mensagem}`);
          }
        }

        if (Object.keys(mappedErrors).length > 0) {
          setErrors((prev) => ({ ...prev, ...mappedErrors }));
        }
        if (unmappedMessages.length > 0 || Object.keys(mappedErrors).length === 0) {
          setErroApi(unmappedMessages.join(", ") || falha.message);
        }
      } else {
        setErroApi(
          falha instanceof Error
            ? falha.message
            : "Não foi possível criar a conta. Tente novamente."
        );
      }
      setCarregando(false);
      return;
    }

    try {
      const loginResp = await loginUser({ email, senha: formData.senha });
      setToken(loginResp.token);
      const userToSave = loginResp.usuario?.username ?? loginResp.user?.username ?? username;
      if (userToSave) {
        setUsername(userToSave);
      }
      router.push(getRedirectTarget());
    } catch {
      // Conta criada, mas o login automático falhou: segue para o login manual
      router.push("/login");
    }
  }

  function getRedirectTarget(): string {
    return consumirRetornoPosAuth() ?? "/menu";
  }

  function handleDemoLogin() {
    setToken(DEMO_TOKEN);
    setUsername(DEMO_USERNAME);
    router.push(getRedirectTarget());
  }

  return (
    <div className={styles.container}>
      {/* ── Left: Sports Photo ── */}
      <div className={styles.photoSide} aria-hidden="true">
        <Image
          src="/basketball-court.jpg"
          alt="Quadra de basquete"
          fill
          priority
          sizes="50vw"
          className={styles.photo}
        />
        <div className={styles.photoOverlay} />
      </div>

      {/* ── Right: Register Form ── */}
      <div className={styles.formSide}>
        <div className={styles.card}>
          {/* Icon */}
          <div className={styles.iconWrap} aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx="8.5"
                cy="7"
                r="4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M20 8v6M23 11h-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div className={styles.header}>
            <h1 className={styles.title}>Criar conta</h1>
            <p className={styles.subtitle}>Cadastre-se para organizar suas rachas</p>
          </div>

          <form className={styles.form} noValidate onSubmit={handleSubmit}>
            {/* Username */}
            <div className={styles.fieldGroup}>
              <label htmlFor="cadastro-username" className={styles.label}>
                Nome de usuário
              </label>
              <input
                id="cadastro-username"
                name="username"
                type="text"
                placeholder="ex: yuri_melo"
                autoComplete="username"
                className={`${styles.input} ${errors.username ? styles.inputError : ""}`}
                value={formData.username}
                onChange={handleChange}
              />
              {errors.username && <span className={styles.errorText}>{errors.username}</span>}
            </div>

            {/* Email */}
            <div className={styles.fieldGroup}>
              <label htmlFor="cadastro-email" className={styles.label}>
                Email
              </label>
              <input
                id="cadastro-email"
                name="email"
                type="email"
                placeholder="seu@email.com"
                autoComplete="email"
                className={`${styles.input} ${errors.email ? styles.inputError : ""}`}
                value={formData.email}
                onChange={handleChange}
              />
              {errors.email && <span className={styles.errorText}>{errors.email}</span>}
            </div>

            {/* Senha */}
            <div className={styles.fieldGroup}>
              <label htmlFor="cadastro-senha" className={styles.label}>
                Senha
              </label>
              <div className={styles.inputWrapper}>
                <input
                  id="cadastro-senha"
                  name="senha"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className={`${styles.input} ${errors.senha ? styles.inputError : ""}`}
                  value={formData.senha}
                  onChange={handleChange}
                />
                <button
                  type="button"
                  id="toggle-password"
                  className={styles.eyeBtn}
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path
                        d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path
                        d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  )}
                </button>
              </div>
              {errors.senha && <span className={styles.errorText}>{errors.senha}</span>}
            </div>

            {/* Confirmar Senha */}
            <div className={styles.fieldGroup}>
              <label htmlFor="cadastro-confirmar-senha" className={styles.label}>
                Confirmar senha
              </label>
              <div className={styles.inputWrapper}>
                <input
                  id="cadastro-confirmar-senha"
                  name="confirmarSenha"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className={`${styles.input} ${errors.confirmarSenha ? styles.inputError : ""}`}
                  value={formData.confirmarSenha}
                  onChange={handleChange}
                />
                <button
                  type="button"
                  id="toggle-confirm-password"
                  className={styles.eyeBtn}
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showConfirmPassword ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path
                        d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path
                        d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  )}
                </button>
              </div>
              {errors.confirmarSenha && <span className={styles.errorText}>{errors.confirmarSenha}</span>}
            </div>

            {erroApi && (
              <p className={styles.apiError} role="alert">
                {erroApi}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              id="cadastro-submit-btn"
              className={styles.submitBtn}
              disabled={carregando}
            >
              {carregando ? "Criando conta..." : "Criar conta"}
            </button>

            <button
              type="button"
              id="cadastro-demo-btn"
              className={styles.demoBtn}
              onClick={handleDemoLogin}
            >
              ⚡ Entrar no Modo Demo
            </button>
          </form>

          <p className={styles.loginText}>
            Já tem conta?{" "}
            <Link href="/login" className={styles.loginLink} id="cadastro-login-link">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}