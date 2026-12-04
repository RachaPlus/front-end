export function formatarDataHoraMvp(iso?: string | null): string {
  if (!iso) return "";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function pluralVotos(qtd: number): string {
  return `${qtd} ${qtd === 1 ? "voto" : "votos"}`;
}
