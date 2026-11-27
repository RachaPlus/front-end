/**
 * Gerador leve e autossuficiente de matriz QR Code (Byte mode, ECC Level M, Versões 1 a 10).
 * Sem dependências externas — compatível com exportação estática (output: "export").
 */

const EXP_TABLE = new Uint8Array(256);
const LOG_TABLE = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP_TABLE[i] = x;
    LOG_TABLE[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  EXP_TABLE[255] = EXP_TABLE[0];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP_TABLE[(LOG_TABLE[a] + LOG_TABLE[b]) % 255];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = EXP_TABLE[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

interface VersionSpec {
  version: number;
  dataBytes: number;
  ecPerBlock: number;
  groups: [number, number][]; // [numBlocks, dataBytesPerBlock]
  alignment: number[];
}

// Especificação oficial QR Code Level M (Versões 1 a 10)
const VERSION_SPECS: VersionSpec[] = [
  { version: 1, dataBytes: 16, ecPerBlock: 10, groups: [[1, 16]], alignment: [] },
  { version: 2, dataBytes: 28, ecPerBlock: 16, groups: [[1, 28]], alignment: [6, 18] },
  { version: 3, dataBytes: 44, ecPerBlock: 26, groups: [[1, 44]], alignment: [6, 22] },
  { version: 4, dataBytes: 64, ecPerBlock: 18, groups: [[2, 32]], alignment: [6, 26] },
  { version: 5, dataBytes: 86, ecPerBlock: 24, groups: [[2, 43]], alignment: [6, 30] },
  { version: 6, dataBytes: 108, ecPerBlock: 16, groups: [[4, 27]], alignment: [6, 34] },
  { version: 7, dataBytes: 124, ecPerBlock: 18, groups: [[4, 31]], alignment: [6, 22, 38] },
  { version: 8, dataBytes: 154, ecPerBlock: 22, groups: [[2, 38], [2, 39]], alignment: [6, 24, 42] },
  { version: 9, dataBytes: 182, ecPerBlock: 22, groups: [[3, 36], [2, 37]], alignment: [6, 26, 46] },
  { version: 10, dataBytes: 216, ecPerBlock: 26, groups: [[4, 43], [1, 44]], alignment: [6, 28, 50] },
];

function selectVersion(byteLen: number): VersionSpec {
  for (const spec of VERSION_SPECS) {
    const headerBits = spec.version <= 9 ? 4 + 8 : 4 + 16;
    const capacityBits = spec.dataBytes * 8;
    if (headerBits + byteLen * 8 <= capacityBits) {
      return spec;
    }
  }
  return VERSION_SPECS[VERSION_SPECS.length - 1];
}

function buildCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode: Byte (0100)
  pushBits(0b0100, 4);
  const countBits = spec.version <= 9 ? 8 : 16;
  const maxBytes = Math.min(bytes.length, spec.dataBytes - (spec.version <= 9 ? 2 : 3));
  pushBits(maxBytes, countBits);
  for (let i = 0; i < maxBytes; i++) {
    pushBits(bytes[i], 8);
  }

  // Terminator (até 4 zeros)
  const totalDataBits = spec.dataBytes * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);

  // Alinha ao byte
  while (bits.length % 8 !== 0) bits.push(0);

  // Pad bytes alternados 0xEC, 0x11
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < totalDataBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  const data = new Uint8Array(spec.dataBytes);
  for (let i = 0; i < spec.dataBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    data[i] = b;
  }

  // Divide em blocos e gera ECC
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const [count, size] of spec.groups) {
    for (let i = 0; i < count; i++) {
      const block = data.slice(offset, offset + size);
      dataBlocks.push(block);
      ecBlocks.push(rsEncode(block, spec.ecPerBlock));
      offset += size;
    }
  }

  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  const out: number[] = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (const b of dataBlocks) {
      if (i < b.length) out.push(b[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const b of ecBlocks) {
      out.push(b[i]);
    }
  }
  return new Uint8Array(out);
}

function bchFormatInfo(mask: number): number {
  // ECC Level M = 00
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function bchVersionInfo(version: number): number {
  let rem = version << 12;
  const poly = 0b1111100100101;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) rem ^= poly << (i - 12);
  }
  return (version << 12) | rem;
}

function applyMask(
  matrix: number[][],
  reserved: boolean[][],
  mask: number
): number[][] {
  const size = matrix.length;
  const out = matrix.map((row) => [...row]);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      let flip = false;
      switch (mask) {
        case 0:
          flip = (r + c) % 2 === 0;
          break;
        case 1:
          flip = r % 2 === 0;
          break;
        case 2:
          flip = c % 3 === 0;
          break;
        case 3:
          flip = (r + c) % 3 === 0;
          break;
        case 4:
          flip = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
          break;
        case 5:
          flip = ((r * c) % 2) + ((r * c) % 3) === 0;
          break;
        case 6:
          flip = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
          break;
        case 7:
          flip = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
          break;
      }
      if (flip) out[r][c] ^= 1;
    }
  }
  return out;
}

function penaltyScore(m: number[][]): number {
  const size = m.length;
  let score = 0;

  // Regra 1: 5+ módulos seguidos da mesma cor
  for (let r = 0; r < size; r++) {
    let runRow = 1;
    let runCol = 1;
    for (let c = 1; c < size; c++) {
      if (m[r][c] === m[r][c - 1]) runRow++;
      else {
        if (runRow >= 5) score += 3 + (runRow - 5);
        runRow = 1;
      }
      if (m[c][r] === m[c - 1][r]) runCol++;
      else {
        if (runCol >= 5) score += 3 + (runCol - 5);
        runCol = 1;
      }
    }
    if (runRow >= 5) score += 3 + (runRow - 5);
    if (runCol >= 5) score += 3 + (runCol - 5);
  }

  // Regra 2: blocos 2x2 da mesma cor
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  return score;
}

export function gerarMatrizQrCode(texto: string): boolean[][] {
  const bytes = new TextEncoder().encode(texto);
  const spec = selectVersion(bytes.length);
  const size = spec.version * 4 + 17;

  const matrix: number[][] = Array.from({ length: size }, () =>
    Array<number>(size).fill(0)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );

  const setFixed = (r: number, c: number, val: number) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = val;
      reserved[r][c] = true;
    }
  };

  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inBorder = r === -1 || r === 7 || c === -1 || c === 7;
        const val =
          inBorder
            ? 0
            : r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)
              ? 1
              : 0;
        setFixed(rr, cc, val);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const pos = spec.alignment;
  for (const r of pos) {
    for (const c of pos) {
      if (reserved[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const val =
            Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)
              ? 1
              : 0;
          setFixed(r + dr, c + dc, val);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const val = i % 2 === 0 ? 1 : 0;
    if (!reserved[6][i]) setFixed(6, i, val);
    if (!reserved[i][6]) setFixed(i, 6, val);
  }

  // Dark module
  setFixed(size - 8, 8, 1);

  // Reserve format info areas
  for (let i = 0; i <= 8; i++) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
    if (i < 8) {
      if (!reserved[8][size - 1 - i]) reserved[8][size - 1 - i] = true;
      if (!reserved[size - 1 - i][8]) reserved[size - 1 - i][8] = true;
    }
  }

  // Version info (>= 7)
  if (spec.version >= 7) {
    const vInfo = bchVersionInfo(spec.version);
    for (let i = 0; i < 18; i++) {
      const bit = (vInfo >> i) & 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setFixed(r, c, bit);
      setFixed(c, r, bit);
    }
  }

  // Place data bits in zig-zag
  const codewords = buildCodewords(bytes, spec);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--; // skip timing column
    for (let i = 0; i < size; i++) {
      const r = upward ? size - 1 - i : i;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (reserved[r][c]) continue;
        if (bitIdx < totalBits) {
          const byteVal = codewords[bitIdx >> 3];
          const bit = (byteVal >> (7 - (bitIdx & 7))) & 1;
          matrix[r][c] = bit;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  // Find best mask
  let bestMask = 0;
  let bestScore = Infinity;
  let bestMatrix = matrix;

  for (let mask = 0; mask < 8; mask++) {
    const masked = applyMask(matrix, reserved, mask);
    const fmt = bchFormatInfo(mask);
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      // Horizontal
      if (i < 6) masked[8][i] = bit;
      else if (i === 6) masked[8][7] = bit;
      else if (i === 7) masked[8][8] = bit;
      else masked[8][size - 15 + i] = bit;

      // Vertical
      if (i < 7) masked[size - 1 - i][8] = bit;
      else if (i === 7) masked[8][8] = bit;
      else if (i === 8) masked[7][8] = bit;
      else masked[14 - i][8] = bit;
    }

    const score = penaltyScore(masked);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      bestMatrix = masked;
    }
  }

  void bestMask;
  return bestMatrix.map((row) => row.map((cell) => cell === 1));
}
