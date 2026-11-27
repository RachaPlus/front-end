"use client";

import { useId } from "react";
import { DEFAULT_AVATAR, type AvatarConfig } from "../../utils/avatar";

interface AvatarSvgProps {
  config?: Partial<AvatarConfig> | null;
  size?: number;
  showGlowRing?: boolean;
  showNumber?: boolean;
  className?: string;
}

export default function AvatarSvg({
  config,
  size = 160,
  showGlowRing = false,
  showNumber = true,
  className,
}: AvatarSvgProps) {
  const clipId = useId();
  const c: AvatarConfig = { ...DEFAULT_AVATAR, ...(config ?? {}) };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="80" cy="80" r="76" />
        </clipPath>
      </defs>

      {/* Círculo de fundo */}
      <circle cx="80" cy="80" r="76" fill="#1b211c" />

      <g clipPath={`url(#${clipId})`}>
        {/* Linhas sutis de quadra ao fundo */}
        <path
          d="M24 128 Q80 106 136 128"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="2"
          fill="none"
        />

        {/* Pescoço */}
        <rect x="68" y="92" width="24" height="24" rx="8" fill={c.pele} />
        <path
          d="M68 98 Q80 106 92 98 L92 106 Q80 112 68 106 Z"
          fill="rgba(0,0,0,0.14)"
        />

        {/* Uniforme / Ombros */}
        <path
          d={
            c.estiloUniforme === "regata"
              ? "M40 160 C42 122 56 110 80 110 C104 110 118 122 120 160 Z"
              : "M28 160 C32 118 52 108 80 108 C108 108 128 118 132 160 Z"
          }
          fill={c.corUniforme}
        />

        {/* Listras se estilo listrada */}
        {c.estiloUniforme === "listrada" && (
          <g opacity="0.22" fill="#0a0c0a">
            <rect x="48" y="108" width="8" height="52" />
            <rect x="68" y="108" width="8" height="52" />
            <rect x="88" y="108" width="8" height="52" />
            <rect x="108" y="108" width="8" height="52" />
          </g>
        )}

        {/* Gola do uniforme */}
        {c.estiloUniforme === "gola_v" ? (
          <path d="M65 109 L80 125 L95 109 Z" fill="#182019" />
        ) : (
          <path
            d="M64 109 Q80 121 96 109"
            stroke="#182019"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Número da camisa */}
        {showNumber && (
          <text
            x="80"
            y="145"
            textAnchor="middle"
            fill="#0d130e"
            fontSize="19"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {c.camisa}
          </text>
        )}

        {/* Orelhas */}
        <circle cx="49" cy="72" r="7.5" fill={c.pele} />
        <circle cx="49" cy="72" r="4" fill="rgba(0,0,0,0.12)" />
        <circle cx="111" cy="72" r="7.5" fill={c.pele} />
        <circle cx="111" cy="72" r="4" fill="rgba(0,0,0,0.12)" />

        {/* Rosto */}
        <rect x="52" y="40" width="56" height="58" rx="27" fill={c.pele} />

        {/* Barba */}
        {c.barba === "por_fazer" && (
          <path
            d="M54 74 C54 92 66 98 80 98 C94 98 106 92 106 74 L102 74 C100 88 91 93 80 93 C69 93 60 88 58 74 Z"
            fill={c.corCabelo}
            opacity="0.22"
          />
        )}
        {c.barba === "cavanhaque" && (
          <path
            d="M71 82 C71 94 75 97 80 97 C85 97 89 94 89 82"
            stroke={c.corCabelo}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
            opacity="0.85"
          />
        )}
        {c.barba === "cheia" && (
          <path
            d="M53 72 C53 93 65 99 80 99 C95 99 107 93 107 72 C101 78 93 80 80 80 C67 80 59 78 53 72 Z"
            fill={c.corCabelo}
            opacity="0.88"
          />
        )}

        {/* Cabelo */}
        {c.cabelo === "curto" && (
          <path
            d="M51 58 C51 37 64 31 80 31 C96 31 109 37 109 58 C103 49 93 46 80 46 C67 46 57 49 51 58 Z"
            fill={c.corCabelo}
          />
        )}
        {c.cabelo === "raspado" && (
          <path
            d="M53 56 C54 39 65 34 80 34 C95 34 106 39 107 56 C101 49 92 46 80 46 C68 46 59 49 53 56 Z"
            fill={c.corCabelo}
            opacity="0.65"
          />
        )}
        {c.cabelo === "cacheado" && (
          <g fill={c.corCabelo}>
            <circle cx="58" cy="44" r="10" />
            <circle cx="70" cy="37" r="11" />
            <circle cx="84" cy="36" r="11" />
            <circle cx="98" cy="42" r="10" />
            <circle cx="106" cy="51" r="8" />
            <circle cx="53" cy="52" r="8" />
          </g>
        )}
        {c.cabelo === "moicano" && (
          <path
            d="M71 24 C74 20 86 20 89 24 L92 47 L68 47 Z"
            fill={c.corCabelo}
          />
        )}
        {c.cabelo === "topete" && (
          <path
            d="M51 57 C51 36 66 26 88 28 C104 30 111 40 109 57 C102 47 90 43 76 44 C64 45 56 50 51 57 Z"
            fill={c.corCabelo}
          />
        )}

        {/* Boné para trás */}
        {c.acessorio === "bone" && (
          <g>
            <path
              d="M50 54 C50 35 63 29 80 29 C97 29 110 35 110 54 Z"
              fill={c.corAcessorio}
            />
            <rect
              x="98"
              y="48"
              width="20"
              height="6"
              rx="3"
              fill={c.corAcessorio}
            />
          </g>
        )}

        {/* Faixa esportiva na testa (como no protótipo!) */}
        {c.acessorio === "faixa" && (
          <rect
            x="50"
            y="48"
            width="60"
            height="7.5"
            rx="3.75"
            fill={c.corAcessorio}
          />
        )}

        {/* Sobrancelhas conforme expressão */}
        {c.expressao === "focado" ? (
          <>
            <path
              d="M62 59 L73 62"
              stroke="#2a1b12"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M98 59 L87 62"
              stroke="#2a1b12"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        ) : c.expressao === "marra" ? (
          <>
            <path
              d="M62 61 Q67 59 72 61"
              stroke="#2a1b12"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M87 58 Q93 54 99 58"
              stroke="#2a1b12"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M62 61 Q67 57 72 60"
              stroke="#2a1b12"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M88 60 Q93 57 98 61"
              stroke="#2a1b12"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Olhos */}
        {c.expressao === "resenha" ? (
          <>
            <path
              d="M64 68 Q68 64 72 68"
              stroke="#1f1610"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="92" cy="67" r="3.1" fill="#1f1610" />
          </>
        ) : (
          <>
            <circle cx="68" cy="67" r="3.1" fill="#1f1610" />
            <circle cx="92" cy="67" r="3.1" fill="#1f1610" />
          </>
        )}

        {/* Óculos esportivo */}
        {c.acessorio === "oculos" && (
          <g>
            <rect
              x="57"
              y="61"
              width="20"
              height="11"
              rx="4"
              fill="#0a0c0a"
              stroke={c.corAcessorio}
              strokeWidth="2"
            />
            <rect
              x="83"
              y="61"
              width="20"
              height="11"
              rx="4"
              fill="#0a0c0a"
              stroke={c.corAcessorio}
              strokeWidth="2"
            />
            <line
              x1="77"
              y1="66"
              x2="83"
              y2="66"
              stroke={c.corAcessorio}
              strokeWidth="2"
            />
          </g>
        )}

        {/* Nariz */}
        <path
          d="M80 68 L78 75 Q80 77 83 75"
          stroke="rgba(90,45,20,0.45)"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />

        {/* Boca conforme expressão */}
        {c.expressao === "focado" ? (
          <path
            d="M73 84 L87 84"
            stroke="#5a2618"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        ) : c.expressao === "resenha" ? (
          <path
            d="M71 82 Q80 92 89 82 Z"
            fill="#ffffff"
            stroke="#5a2618"
            strokeWidth="2.2"
          />
        ) : c.expressao === "marra" ? (
          <path
            d="M73 85 Q82 86 89 81"
            stroke="#5a2618"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M72 82 Q80 90 88 82"
            stroke={c.barba === "cheia" ? "#ffffff" : "#5a2618"}
            strokeWidth="3"
            strokeLinecap="round"
          />
        )}
      </g>

      {/* Anel externo */}
      <circle
        cx="80"
        cy="80"
        r="76"
        stroke={showGlowRing ? "#34d35a" : "rgba(255,255,255,0.1)"}
        strokeWidth={showGlowRing ? "3" : "2"}
      />
    </svg>
  );
}
