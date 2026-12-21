// Generates a realistic QR-code-style 25x25 matrix deterministic to a UPI payload string
export function generateQRMatrix(payload: string, size = 25): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (ox: number, oy: number) => {
    for (let y = -1; y <= 7; y++) {
      for (let x = -1; x <= 7; x++) {
        const gx = ox + x;
        const gy = oy + y;
        if (gx < 0 || gy < 0 || gx >= size || gy >= size) continue;
        reserved[gy][gx] = true;
        const inOuter = x >= 0 && x <= 6 && y >= 0 && y <= 6;
        const isBorder = x === 0 || x === 6 || y === 0 || y === 6;
        const isInner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[gy][gx] = inOuter && (isBorder || isInner);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(size - 7, 0);
  placeFinder(0, size - 7);

  // Alignment pattern (bottom-right)
  const ax = size - 9;
  const ay = size - 9;
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      reserved[ay + y][ax + x] = true;
      grid[ay + y][ax + x] = x === 0 || x === 4 || y === 0 || y === 4 || (x === 2 && y === 2);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    grid[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    grid[i][6] = i % 2 === 0;
  }

  // Hash payload into deterministic pseudo-random bits
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const nextBit = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash & 1) === 1;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!reserved[y][x]) {
        grid[y][x] = nextBit();
      }
    }
  }
  return grid;
}
