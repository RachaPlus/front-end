/**
 * Gerador de matriz QR Code usando a biblioteca `qrcode`.
 * Retorna boolean[][] (true = módulo escuro) para renderização em SVG/Canvas.
 * Sem dependência de DOM — funciona no server e no client.
 */

import QRCode from "qrcode";

/**
 * Gera a matriz de módulos do QR Code para o texto dado.
 * Cada célula é `true` (módulo escuro/preto) ou `false` (módulo claro/branco).
 *
 * A quiet-zone (margem branca) NÃO é incluída na matriz — os componentes
 * que renderizam (SalaAoVivoPanel, ConviteModal) já adicionam `quiet` ao viewBox.
 */
export function gerarMatrizQrCode(texto: string): boolean[][] {
  // QRCode.create() é síncrono e retorna o objeto QR com a matriz de módulos
  const qr = QRCode.create(texto, {
    errorCorrectionLevel: "M",
  });

  const size = qr.modules.size; // quantidade de módulos por lado
  const data = qr.modules.data; // Uint8Array flat — 1 = escuro, 0 = claro

  const matrix: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(data[r * size + c] === 1);
    }
    matrix.push(row);
  }

  return matrix;
}
