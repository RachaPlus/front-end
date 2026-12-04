"use client";

import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import styles from "./StarRatingInput.module.css";

export interface StarRatingInputProps {
  /** Nota atual: 0.5 a 5.0, em passos de 0.5. */
  value: number;
  onChange: (nota: number) => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  id?: string;
  ariaLabel?: string;
}

const NOTA_MIN = 0.5;
const NOTA_MAX = 5;
const PASSO = 0.5;

const STAR_PATH =
  "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z";

const CLASSE_TAMANHO = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
} as const;

function limitarNota(nota: number): number {
  return Math.min(NOTA_MAX, Math.max(NOTA_MIN, Math.round(nota * 2) / 2));
}

/** Posição horizontal do ponteiro → nota (metade esquerda da 1ª estrela = 0.5). */
function notaPelaPosicao(clientX: number, rect: DOMRect): number {
  if (rect.width <= 0) return NOTA_MIN;
  const ratio = (clientX - rect.left) / rect.width;
  const clamped = Math.min(1, Math.max(0, ratio));
  return Math.min(NOTA_MAX, Math.max(NOTA_MIN, Math.ceil(clamped * 10) / 2));
}

export default function StarRatingInput({
  value,
  onChange,
  disabled = false,
  size = "md",
  id,
  ariaLabel = "Nota de 0.5 a 5.0 estrelas",
}: StarRatingInputProps) {
  const gradientePrefixo = useId();
  const arrastandoRef = useRef(false);
  const [arrastando, setArrastando] = useState(false);
  const [notaHover, setNotaHover] = useState<number | null>(null);

  // Durante o hover (mouse) mostra a prévia; no arraste o valor real já muda
  const notaExibida = notaHover ?? value;

  const emitir = (nota: number) => {
    if (nota !== value) onChange(nota);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Captura indisponível: o arraste segue enquanto o ponteiro estiver sobre as estrelas
    }
    arrastandoRef.current = true;
    setArrastando(true);
    setNotaHover(null);
    emitir(notaPelaPosicao(e.clientX, e.currentTarget.getBoundingClientRect()));
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const nota = notaPelaPosicao(e.clientX, e.currentTarget.getBoundingClientRect());
    if (arrastandoRef.current) {
      emitir(nota);
    } else if (e.pointerType === "mouse") {
      setNotaHover(nota);
    }
  };

  const encerrarArraste = (e: PointerEvent<HTMLDivElement>) => {
    if (!arrastandoRef.current) return;
    arrastandoRef.current = false;
    setArrastando(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const atual = limitarNota(value || NOTA_MIN);
    let proxima: number | null = null;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        proxima = Math.min(NOTA_MAX, atual + PASSO);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        proxima = Math.max(NOTA_MIN, atual - PASSO);
        break;
      case "Home":
        proxima = NOTA_MIN;
        break;
      case "End":
        proxima = NOTA_MAX;
        break;
      default:
        return;
    }
    e.preventDefault();
    emitir(proxima);
  };

  // Estrela "em foco" durante a interação ganha um leve destaque
  const estrelaAtiva =
    arrastando || notaHover !== null ? Math.ceil(notaExibida) : 0;

  return (
    <div
      id={id}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={NOTA_MIN}
      aria-valuemax={NOTA_MAX}
      aria-valuenow={value}
      aria-valuetext={`${value.toFixed(1)} de 5 estrelas`}
      aria-disabled={disabled}
      className={[
        styles.container,
        CLASSE_TAMANHO[size],
        arrastando ? styles.arrastando : "",
        notaHover !== null ? styles.hover : "",
        disabled ? styles.disabled : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={encerrarArraste}
      onPointerCancel={encerrarArraste}
      onLostPointerCapture={() => {
        arrastandoRef.current = false;
        setArrastando(false);
      }}
      onPointerLeave={() => setNotaHover(null)}
      onKeyDown={handleKeyDown}
    >
      {[1, 2, 3, 4, 5].map((i) => {
        const cheia = notaExibida >= i;
        const meia = !cheia && notaExibida >= i - 0.5;
        const gradId = `${gradientePrefixo}-meia-${i}`;
        return (
          <span
            key={i}
            className={`${styles.star} ${i === estrelaAtiva ? styles.starAtiva : ""}`}
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" focusable="false">
              {meia && (
                <defs>
                  <linearGradient id={gradId}>
                    <stop offset="50%" stopColor="#facc15" />
                    <stop offset="50%" stopColor="#374151" />
                  </linearGradient>
                </defs>
              )}
              <path
                d={STAR_PATH}
                fill={cheia ? "#facc15" : meia ? `url(#${gradId})` : "#374151"}
              />
            </svg>
          </span>
        );
      })}
    </div>
  );
}
