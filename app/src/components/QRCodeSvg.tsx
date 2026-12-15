import { useMemo } from 'react';

interface QRCodeSvgProps {
  value: string;
  size?: number;
  label?: string;
  className?: string;
}

interface VersionSpec {
  version: number;
  maxBytes: number;
  align: number[];
  blocks: Array<[count: number, dataCodewords: number, ecCodewords: number]>;
}

// ISO/IEC 18004 EC Level M specifications for Versions 1..9 (Byte mode)
const VERSION_SPECS_M: VersionSpec[] = [
  { version: 1, maxBytes: 14, align: [], blocks: [[1, 16, 10]] },
  { version: 2, maxBytes: 26, align: [6, 18], blocks: [[1, 28, 16]] },
  { version: 3, maxBytes: 42, align: [6, 22], blocks: [[1, 44, 26]] },
  { version: 4, maxBytes: 62, align: [6, 26], blocks: [[2, 32, 18]] },
  { version: 5, maxBytes: 84, align: [6, 30], blocks: [[2, 43, 24]] },
  { version: 6, maxBytes: 106, align: [6, 34], blocks: [[4, 27, 16]] },
  { version: 7, maxBytes: 122, align: [6, 22, 38], blocks: [[4, 31, 18]] },
  {
    version: 8,
    maxBytes: 152,
    align: [6, 24, 42],
    blocks: [
      [2, 38, 22],
      [2, 39, 22],
    ],
  },
  {
    version: 9,
    maxBytes: 180,
    align: [6, 26, 46],
    blocks: [
      [3, 36, 22],
      [2, 37, 22],
    ],
  },
];

// Precompute GF(256) tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const buf = new Array<number>(data.length + ecCount).fill(0);
  for (let i = 0; i < data.length; i += 1) {
    buf[i] = data[i];
  }
  for (let i = 0; i < data.length; i += 1) {
    const factor = buf[i];
    if (factor === 0) continue;
    for (let j = 0; j < gen.length; j += 1) {
      buf[i + j] ^= gfMul(gen[j], factor);
    }
  }
  return buf.slice(data.length);
}

function computeFormatBits(maskPattern: number): number {
  // EC Level M = 00
  const data = maskPattern & 0x07;
  let rem = data << 10;
  const poly = 0x537;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((rem >> bit) & 1) {
      rem ^= poly << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let bit = 17; bit >= 12; bit -= 1) {
    if ((rem >> bit) & 1) {
      rem ^= poly << (bit - 12);
    }
  }
  return (version << 12) | rem;
}

function maskCondition(maskId: number, r: number, c: number): boolean {
  switch (maskId) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function scoreMatrix(mat: number[][]): number {
  const n = mat.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in rows/cols
  for (let r = 0; r < n; r += 1) {
    let runRow = 1;
    let runCol = 1;
    for (let i = 1; i < n; i += 1) {
      if (mat[r][i] === mat[r][i - 1]) {
        runRow += 1;
        if (runRow === 5) penalty += 3;
        else if (runRow > 5) penalty += 1;
      } else {
        runRow = 1;
      }

      if (mat[i][r] === mat[i - 1][r]) {
        runCol += 1;
        if (runCol === 5) penalty += 3;
        else if (runCol > 5) penalty += 1;
      } else {
        runCol = 1;
      }
    }
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = mat[r][c];
      if (mat[r][c + 1] === v && mat[r + 1][c] === v && mat[r + 1][c + 1] === v) {
        penalty += 3;
      }
    }
  }

  // Rule 3: 1:1:3:1:1 patterns
  const matchPattern = (arr: number[], idx: number): boolean => {
    const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    let ok1 = true;
    let ok2 = true;
    for (let k = 0; k < 11; k += 1) {
      if (arr[idx + k] !== p1[k]) ok1 = false;
      if (arr[idx + k] !== p2[k]) ok2 = false;
    }
    return ok1 || ok2;
  };

  for (let r = 0; r < n; r += 1) {
    const colArr = mat.map((row) => row[r]);
    for (let i = 0; i <= n - 11; i += 1) {
      if (matchPattern(mat[r], i)) penalty += 40;
      if (matchPattern(colArr, i)) penalty += 40;
    }
  }

  // Rule 4: dark/light balance
  let dark = 0;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (mat[r][c] === 1) dark += 1;
    }
  }
  const pct = (dark * 100) / (n * n);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

function encodeQrMatrix(text: string): number[][] {
  const encoder = new TextEncoder();
  let bytes = Array.from(encoder.encode(text));
  const maxSupported = VERSION_SPECS_M[VERSION_SPECS_M.length - 1].maxBytes;
  if (bytes.length > maxSupported) {
    bytes = bytes.slice(0, maxSupported);
  }

  const spec =
    VERSION_SPECS_M.find((s) => bytes.length <= s.maxBytes) ??
    VERSION_SPECS_M[VERSION_SPECS_M.length - 1];

  const totalDataCodewords = spec.blocks.reduce(
    (sum, [count, dataCw]) => sum + count * dataCw,
    0
  );

  // Build bit stream: Byte mode (0100), 8-bit length, payload, terminator, padding
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  const maxDataBits = totalDataCodewords * 8;
  const terminatorLen = Math.min(4, maxDataBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) {
      byte = (byte << 1) | bits[i + j];
    }
    dataCodewords.push(byte);
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCodewords.length < totalDataCodewords) {
    dataCodewords.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  // Split into RS blocks & interleave
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  let maxDataBlockLen = 0;
  let ecLen = 0;

  for (const [count, dataCw, ecCw] of spec.blocks) {
    ecLen = ecCw;
    maxDataBlockLen = Math.max(maxDataBlockLen, dataCw);
    for (let i = 0; i < count; i += 1) {
      const slice = dataCodewords.slice(offset, offset + dataCw);
      offset += dataCw;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, ecCw));
    }
  }

  const finalCodewords: number[] = [];
  for (let i = 0; i < maxDataBlockLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) finalCodewords.push(blk[i]);
    }
  }
  for (let i = 0; i < ecLen; i += 1) {
    for (const blk of ecBlocks) {
      finalCodewords.push(blk[i]);
    }
  }

  const finalBits: number[] = [];
  for (const cw of finalCodewords) {
    for (let b = 7; b >= 0; b -= 1) {
      finalBits.push((cw >> b) & 1);
    }
  }

  const size = 17 + 4 * spec.version;
  const base = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const isFunc = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  const setFunc = (r: number, c: number, val: number) => {
    base[r][c] = val;
    isFunc[r][c] = true;
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (isBorder || isCenter) ? 1 : 0);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    const bit = i % 2 === 0 ? 1 : 0;
    setFunc(6, i, bit);
    setFunc(i, 6, bit);
  }

  // Alignment patterns
  const centers = spec.align;
  for (const rCenter of centers) {
    for (const cCenter of centers) {
      // Skip finder overlaps
      const overlapsFinder =
        (rCenter <= 8 && cCenter <= 8) ||
        (rCenter <= 8 && cCenter >= size - 9) ||
        (rCenter >= size - 9 && cCenter <= 8);
      if (overlapsFinder) continue;

      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const isEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2;
          const isDot = dr === 0 && dc === 0;
          setFunc(rCenter + dr, cCenter + dc, isEdge || isDot ? 1 : 0);
        }
      }
    }
  }

  // Reserve format info & dark module
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      isFunc[8][i] = true;
      isFunc[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    isFunc[8][i] = true;
    isFunc[i][8] = true;
  }
  setFunc(size - 8, 8, 1);

  // Version info for Version >= 7
  if (spec.version >= 7) {
    const vBits = computeVersionBits(spec.version);
    for (let i = 0; i < 18; i += 1) {
      const bit = (vBits >> i) & 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  const placeFormat = (mat: number[][], maskId: number) => {
    const fmt = computeFormatBits(maskId);
    for (let i = 0; i <= 5; i += 1) {
      mat[8][i] = (fmt >> (14 - i)) & 1;
      mat[i][8] = (fmt >> i) & 1;
    }
    mat[8][7] = (fmt >> 8) & 1;
    mat[8][8] = (fmt >> 7) & 1;
    mat[7][8] = (fmt >> 6) & 1;

    for (let i = 0; i < 7; i += 1) {
      mat[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
    }
    for (let i = 0; i < 8; i += 1) {
      mat[8][size - 8 + i] = (fmt >> (7 - i)) & 1;
    }
  };

  // Try all 8 masks and choose lowest penalty
  let bestMatrix = base;
  let bestScore = Infinity;

  for (let maskId = 0; maskId < 8; maskId += 1) {
    const candidate = base.map((row) => [...row]);
    let bitIdx = 0;
    let dir = -1;
    let col = size - 1;

    while (col > 0) {
      if (col === 6) col -= 1;
      let row = dir === -1 ? size - 1 : 0;
      while (row >= 0 && row < size) {
        for (let cOff = 0; cOff < 2; cOff += 1) {
          const c = col - cOff;
          if (!isFunc[row][c]) {
            const rawBit = bitIdx < finalBits.length ? finalBits[bitIdx] : 0;
            bitIdx += 1;
            candidate[row][c] = rawBit ^ (maskCondition(maskId, row, c) ? 1 : 0);
          }
        }
        row += dir;
      }
      dir = -dir;
      col -= 2;
    }

    placeFormat(candidate, maskId);
    const score = scoreMatrix(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}

export function QRCodeSvg({
  value,
  size = 176,
  label = 'QR-код ссылки на БРЕЙКПОИНТ',
  className = '',
}: QRCodeSvgProps) {
  const { modules, viewSize, pathD } = useMemo(() => {
    const matrix = encodeQrMatrix(value || 'https://breakpoint.local');
    const quiet = 4;
    const total = matrix.length + quiet * 2;
    const parts: string[] = [];

    for (let r = 0; r < matrix.length; r += 1) {
      for (let c = 0; c < matrix.length; c += 1) {
        if (matrix[r][c] === 1) {
          parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }

    return {
      modules: matrix.length,
      viewSize: total,
      pathD: parts.join(''),
    };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={`${label} (${modules}×${modules})`}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={className}
      style={{
        display: 'block',
        background: '#F2F6FC',
        borderRadius: '6px',
        border: '2.5px solid #050E1F',
        boxShadow: '4px 4px 0 #050E1F',
      }}
    >
      <rect width={viewSize} height={viewSize} fill="#F2F6FC" />
      <path d={pathD} fill="#09172E" />
    </svg>
  );
}
