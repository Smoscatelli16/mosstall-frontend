    // utils/fingerprint.ts
'use client';

const FALLBACK_HASH_PREFIX = 'fp_fallback_';

const toHex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

// Fallback determinista en caso de entornos sin Web Crypto (ej. HTTP no-localhost)
const fallbackHash = (input: string): string => {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${FALLBACK_HASH_PREFIX}${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
};

const renderDeterministicCanvas = (): string => {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 120;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Fondo con gradiente lineal para exponer diferencias de rasterización de GPU
  const bgGradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  bgGradient.addColorStop(0, '#1a237e');
  bgGradient.addColorStop(0.5, '#3949ab');
  bgGradient.addColorStop(1, '#d50000');
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. Curvas Bézier superpuestas con blending y gradiente radial
  const radial = ctx.createRadialGradient(160, 60, 10, 160, 60, 120);
  radial.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  radial.addColorStop(0.6, 'rgba(0, 229, 255, 0.45)');
  radial.addColorStop(1, 'rgba(26, 35, 126, 0.05)');

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.moveTo(12, 95);
  ctx.bezierCurveTo(75, 10, 195, 115, 308, 22);
  ctx.bezierCurveTo(240, 110, 110, 15, 12, 95);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Texto con fuentes del sistema y sub-pixel antialiasing
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.font = '15px "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif';
  ctx.fillText('MissionVende.AR // 057-canvas-fp!', 14.3, 42.7);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.font = 'italic bold 13px Georgia, "Times New Roman", serif';
  ctx.fillText('Posadas · Misiones · #1a237e', 16.6, 68.4);

  // 4. Trazo fino con arco y curva cuadrática para sensibilidad de antialiasing
  ctx.strokeStyle = 'rgba(255, 214, 0, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(278.5, 82.5, 21.25, 0, Math.PI * 1.65);
  ctx.quadraticCurveTo(210, 112, 140, 88);
  ctx.stroke();

  return canvas.toDataURL('image/png');
};

export async function generateCanvasFingerprint(): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  try {
    const dataUrl = renderDeterministicCanvas();
    if (!dataUrl) return null;

    if (window.crypto?.subtle?.digest) {
      const encoded = new TextEncoder().encode(dataUrl);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
      return toHex(hashBuffer);
    }

    return fallbackHash(dataUrl);
  } catch {
    return null;
  }
}

export function scheduleCanvasFingerprint(onReady: (hash: string) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  let cancelled = false;

  const run = async () => {
    const hash = await generateCanvasFingerprint();
    if (!cancelled && hash) {
      onReady(hash);
    }
  };

  if (typeof window.requestIdleCallback === 'function') {
    const idleId = window.requestIdleCallback(
      () => {
        void run();
      },
      { timeout: 2500 }
    );
    return () => {
      cancelled = true;
      window.cancelIdleCallback(idleId);
    };
  }

  const timerId = window.setTimeout(() => {
    void run();
  }, 800);

  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
  };
}