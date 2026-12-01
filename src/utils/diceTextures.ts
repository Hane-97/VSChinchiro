import * as THREE from 'three';

/**
 * Creates lightweight procedural textures for dice faces.
 * Minimal data overhead, cached globally.
 */
export function createDiceFaceCanvas(face: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Pure clean ivory/white surface
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle border bevel
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);

  const drawPip = (x: number, y: number, r: number, isRed: boolean) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = isRed ? '#dc2626' : '#0f172a';
    ctx.fill();
  };

  const c = 64;
  const l = 34;
  const r = 94;
  const t = 34;
  const b = 94;
  const pipR = 10;

  switch (face) {
    case 1:
      drawPip(c, c, 22, true);
      break;
    case 2:
      drawPip(l, t, pipR, false);
      drawPip(r, b, pipR, false);
      break;
    case 3:
      drawPip(l, t, pipR, false);
      drawPip(c, c, pipR, false);
      drawPip(r, b, pipR, false);
      break;
    case 4:
      drawPip(l, t, pipR, false);
      drawPip(r, t, pipR, false);
      drawPip(l, b, pipR, false);
      drawPip(r, b, pipR, false);
      break;
    case 5:
      drawPip(l, t, pipR, false);
      drawPip(r, t, pipR, false);
      drawPip(c, c, pipR, false);
      drawPip(l, b, pipR, false);
      drawPip(r, b, pipR, false);
      break;
    case 6:
      const midY = 64;
      drawPip(l + 2, 30, pipR, false);
      drawPip(l + 2, midY, pipR, false);
      drawPip(l + 2, 98, pipR, false);
      drawPip(r - 2, 30, pipR, false);
      drawPip(r - 2, midY, pipR, false);
      drawPip(r - 2, 98, pipR, false);
      break;
  }

  return canvas;
}

let cachedMaterials: THREE.MeshStandardMaterial[] | null = null;

/**
 * Returns 6 procedural MeshStandardMaterials for standard BoxGeometry.
 * Order: +X(1), -X(6), +Y(2), -Y(5), +Z(3), -Z(4)
 */
export function createDiceMaterials(): THREE.MeshStandardMaterial[] {
  if (cachedMaterials) {
    return cachedMaterials.map((m) => m.clone());
  }

  const faces = [1, 6, 2, 5, 3, 4];
  cachedMaterials = faces.map((face) => {
    const canvas = createDiceFaceCanvas(face);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 2;

    return new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.3,
      metalness: 0.05,
    });
  });

  return cachedMaterials.map((m) => m.clone());
}

/**
 * Returns 6 materials where EVERY face is the same number (for イカサマサイコロ).
 * The die will visually and physically show that number on all 6 faces!
 */
export function createRiggedDiceMaterials(value: number): THREE.MeshStandardMaterial[] {
  const canvas = createDiceFaceCanvas(value);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.3,
    metalness: 0.05,
  });

  return [mat, mat, mat, mat, mat, mat];
}

/**
 * Procedural face canvas for blinded/blackened dice (目潰し / 盲目):
 * Pitch black cubic face with a bold, distinct white question mark ("?") in the center.
 */
export function createQuestionMarkCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Deep pitch black surface
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle dark charcoal border bevel
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);

  // Draw clean, glowing white question mark in the center
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 80px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.4)';
  ctx.shadowBlur = 8;
  ctx.fillText('?', 64, 66);

  return canvas;
}

let cachedQuestionMarkMaterials: THREE.MeshStandardMaterial[] | null = null;
export function createQuestionMarkMaterials(): THREE.MeshStandardMaterial[] {
  if (cachedQuestionMarkMaterials) {
    return cachedQuestionMarkMaterials.map((m) => m.clone());
  }
  const canvas = createQuestionMarkCanvas();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.85,
    metalness: 0.1,
  });

  cachedQuestionMarkMaterials = [mat, mat, mat, mat, mat, mat];
  return cachedQuestionMarkMaterials.map((m) => m.clone());
}

/**
 * Procedural face canvas for "かっこいいサイコロ" (COOL_DICE):
 * Supports 3 distinctive aesthetic styles, cycled upon each acquisition:
 * 0: 漆黒ゴールド (Obsidian Gold & Ruby Ace)
 * 1: サイバーネオン (Cyberpunk Neon Cyan/Magenta on Deep Midnight)
 * 2: 竜血クリムゾン (Crimson Dragon Gold & Golden Embers)
 *
 * Hidden synergy (かっこいいサイコロ + 限定サイコロ):
 * When glowPips is true, the dots/pips emit vibrant luminous bloom!
 */
/**
 * Procedural emissive map canvas for "かっこいいサイコロ" (COOL_DICE) when glowing with 限定サイコロ:
 * Background is pure black (#000000 = zero body emission),
 * while each pip has a soft, multi-tier gaussian-like radial gradient halo
 * that makes only the dots glow softly and ethereally ("目がぽわーっと光る").
 */
export function createCoolDiceEmissiveCanvas(
  face: number,
  style: number = 0
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Pure black background: zero light emitted from cube face
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 128, 128);

  const styleIdx = Math.abs(style) % 3;

  const drawEmissivePip = (x: number, y: number, r: number, isAce: boolean) => {
    ctx.save();

    // 1. Wide ethereal soft bloom halo (radius r * 2.5)
    const outerHalo = ctx.createRadialGradient(x, y, 0, x, y, r * 2.5);
    if (styleIdx === 0) {
      // Obsidian Gold: warm golden lantern bloom / ruby ace
      outerHalo.addColorStop(0, isAce ? 'rgba(239, 68, 68, 0.85)' : 'rgba(251, 191, 36, 0.85)');
      outerHalo.addColorStop(0.35, isAce ? 'rgba(185, 28, 28, 0.45)' : 'rgba(217, 119, 6, 0.45)');
      outerHalo.addColorStop(0.7, isAce ? 'rgba(127, 29, 29, 0.15)' : 'rgba(146, 64, 14, 0.15)');
      outerHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else if (styleIdx === 1) {
      // Cyber Neon: soft ethereal cyan bloom / magenta ace
      outerHalo.addColorStop(0, isAce ? 'rgba(244, 63, 94, 0.9)' : 'rgba(34, 211, 238, 0.9)');
      outerHalo.addColorStop(0.35, isAce ? 'rgba(190, 24, 93, 0.5)' : 'rgba(14, 165, 233, 0.5)');
      outerHalo.addColorStop(0.7, isAce ? 'rgba(131, 24, 67, 0.18)' : 'rgba(3, 105, 161, 0.18)');
      outerHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      // Crimson Dragon: warm incandescent golden embers / dragon flame
      outerHalo.addColorStop(0, isAce ? 'rgba(253, 224, 71, 0.9)' : 'rgba(244, 63, 94, 0.85)');
      outerHalo.addColorStop(0.35, isAce ? 'rgba(202, 138, 4, 0.5)' : 'rgba(190, 18, 60, 0.45)');
      outerHalo.addColorStop(0.7, isAce ? 'rgba(113, 63, 18, 0.18)' : 'rgba(136, 19, 55, 0.15)');
      outerHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = outerHalo;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 2. Luminous pip core with soft feathered light
    const coreGrad = ctx.createRadialGradient(x, y, 0, x, y, r);
    coreGrad.addColorStop(0, '#ffffff'); // pure white-hot inner source
    if (styleIdx === 0) {
      coreGrad.addColorStop(0.4, isAce ? '#fca5a5' : '#fef08a');
      coreGrad.addColorStop(0.75, isAce ? '#ef4444' : '#fbbf24');
      coreGrad.addColorStop(1, isAce ? '#dc2626' : '#f59e0b');
    } else if (styleIdx === 1) {
      coreGrad.addColorStop(0.4, isAce ? '#fbcfe8' : '#a5f3fc');
      coreGrad.addColorStop(0.75, isAce ? '#f43f5e' : '#38bdf8');
      coreGrad.addColorStop(1, isAce ? '#e11d48' : '#0284c7');
    } else {
      coreGrad.addColorStop(0.4, isAce ? '#fef9c3' : '#fecdd3');
      coreGrad.addColorStop(0.75, isAce ? '#fde047' : '#fb7185');
      coreGrad.addColorStop(1, isAce ? '#eab308' : '#e11d48');
    }
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  drawPipsForFace(ctx, face, drawEmissivePip);
  return canvas;
}

/**
 * Procedural face canvas for "かっこいいサイコロ" (COOL_DICE):
 * Supports 3 distinctive aesthetic styles, cycled upon each acquisition:
 * 0: 漆黒ゴールド (Obsidian Gold & Ruby Ace)
 * 1: サイバーネオン (Cyberpunk Neon Cyan/Magenta on Deep Midnight)
 * 2: 竜血クリムゾン (Crimson Dragon Gold & Golden Embers)
 *
 * Hidden synergy (かっこいいサイコロ + 限定サイコロ):
 * When glowPips is true, the dots have soft, ethereal optical bloom ("ぽわーっと光る")
 * without tacky hard white outlines.
 */
export function createCoolDiceFaceCanvas(
  face: number,
  style: number = 0,
  glowPips: boolean = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const styleIdx = Math.abs(style) % 3;

  if (styleIdx === 0) {
    // Style 0: 漆黒ゴールド (Obsidian Gold)
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 122, 122);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 8, 112, 112);

    const drawPip = (x: number, y: number, r: number, isAce: boolean) => {
      ctx.save();

      if (glowPips) {
        // Soft ethereal ambient glow behind the pip
        const softBloom = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
        softBloom.addColorStop(0, isAce ? 'rgba(239, 68, 68, 0.5)' : 'rgba(251, 191, 36, 0.5)');
        softBloom.addColorStop(0.5, isAce ? 'rgba(185, 28, 28, 0.2)' : 'rgba(217, 119, 6, 0.2)');
        softBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = softBloom;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Radiant jewel pip core (no harsh white stroke)
        const pipGrad = ctx.createRadialGradient(x - r * 0.15, y - r * 0.15, 0, x, y, r);
        pipGrad.addColorStop(0, isAce ? '#fee2e2' : '#fef9c3');
        pipGrad.addColorStop(0.4, isAce ? '#ef4444' : '#fde047');
        pipGrad.addColorStop(0.8, isAce ? '#b91c1c' : '#f59e0b');
        pipGrad.addColorStop(1, isAce ? '#7f1d1d' : '#b45309');
        ctx.fillStyle = pipGrad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isAce ? '#ef4444' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isAce ? '#fbbf24' : '#d97706';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    };

    drawPipsForFace(ctx, face, drawPip);
  } else if (styleIdx === 1) {
    // Style 1: サイバーネオン (Cyberpunk Neon Cyan & Magenta)
    ctx.fillStyle = '#060913';
    ctx.fillRect(0, 0, 128, 128);

    // Deep Cyan border
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 122, 122);

    // Inner grid corners
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 8, 112, 112);

    const drawPip = (x: number, y: number, r: number, isAce: boolean) => {
      ctx.save();

      if (glowPips) {
        // Soft neon aura behind the pip
        const softBloom = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
        softBloom.addColorStop(0, isAce ? 'rgba(244, 63, 94, 0.55)' : 'rgba(34, 211, 238, 0.55)');
        softBloom.addColorStop(0.5, isAce ? 'rgba(190, 24, 93, 0.22)' : 'rgba(14, 165, 233, 0.22)');
        softBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = softBloom;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Luminous cyber jewel core
        const pipGrad = ctx.createRadialGradient(x - r * 0.15, y - r * 0.15, 0, x, y, r);
        pipGrad.addColorStop(0, isAce ? '#fdf2f8' : '#ecfeff');
        pipGrad.addColorStop(0.4, isAce ? '#f43f5e' : '#22d3ee');
        pipGrad.addColorStop(0.8, isAce ? '#be185d' : '#0284c7');
        pipGrad.addColorStop(1, isAce ? '#881337' : '#0369a1');
        ctx.fillStyle = pipGrad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isAce ? '#ec4899' : '#22d3ee';
        ctx.shadowColor = isAce ? '#f43f5e' : '#06b6d4';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = isAce ? '#fda4af' : '#a5f3fc';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    };

    drawPipsForFace(ctx, face, drawPip);
  } else {
    // Style 2: 竜血クリムゾン (Crimson Dragon Gold)
    ctx.fillStyle = '#1c0709';
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 122, 122);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 8, 112, 112);

    const drawPip = (x: number, y: number, r: number, isAce: boolean) => {
      ctx.save();

      if (glowPips) {
        // Soft dragon ember aura behind the pip
        const softBloom = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
        softBloom.addColorStop(0, isAce ? 'rgba(253, 224, 71, 0.55)' : 'rgba(244, 63, 94, 0.5)');
        softBloom.addColorStop(0.5, isAce ? 'rgba(202, 138, 4, 0.22)' : 'rgba(190, 18, 60, 0.2)');
        softBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = softBloom;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Incandescent molten jewel core
        const pipGrad = ctx.createRadialGradient(x - r * 0.15, y - r * 0.15, 0, x, y, r);
        pipGrad.addColorStop(0, isAce ? '#fef9c3' : '#ffe4e6');
        pipGrad.addColorStop(0.4, isAce ? '#fde047' : '#fb7185');
        pipGrad.addColorStop(0.8, isAce ? '#eab308' : '#e11d48');
        pipGrad.addColorStop(1, isAce ? '#a16207' : '#9f1239');
        ctx.fillStyle = pipGrad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isAce ? '#fde047' : '#f43f5e';
        ctx.shadowColor = isAce ? '#eab308' : '#be123c';
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    };

    drawPipsForFace(ctx, face, drawPip);
  }

  return canvas;
}

function drawPipsForFace(
  ctx: CanvasRenderingContext2D,
  face: number,
  drawPip: (x: number, y: number, r: number, isAce: boolean) => void
) {
  const c = 64;
  const l = 34;
  const r = 94;
  const t = 34;
  const b = 94;
  const pipR = 10;

  switch (face) {
    case 1:
      drawPip(c, c, 22, true);
      break;
    case 2:
      drawPip(l, t, pipR, false);
      drawPip(r, b, pipR, false);
      break;
    case 3:
      drawPip(l, t, pipR, false);
      drawPip(c, c, pipR, false);
      drawPip(r, b, pipR, false);
      break;
    case 4:
      drawPip(l, t, pipR, false);
      drawPip(r, t, pipR, false);
      drawPip(l, b, pipR, false);
      drawPip(r, b, pipR, false);
      break;
    case 5:
      drawPip(l, t, pipR, false);
      drawPip(r, t, pipR, false);
      drawPip(c, c, pipR, false);
      drawPip(l, b, pipR, false);
      drawPip(r, b, pipR, false);
      break;
    case 6:
      const midY = 64;
      drawPip(l + 2, 30, pipR, false);
      drawPip(l + 2, midY, pipR, false);
      drawPip(l + 2, 98, pipR, false);
      drawPip(r - 2, 30, pipR, false);
      drawPip(r - 2, midY, pipR, false);
      drawPip(r - 2, 98, pipR, false);
      break;
  }
}

/**
 * Returns 6 materials for "かっこいいサイコロ"
 */
export function createCoolDiceMaterials(
  style: number = 0,
  glowPips: boolean = false
): THREE.MeshStandardMaterial[] {
  const faces = [1, 6, 2, 5, 3, 4];
  const styleIdx = Math.abs(style) % 3;

  return faces.map((face) => {
    const canvas = createCoolDiceFaceCanvas(face, styleIdx, glowPips);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 2;

    const emissiveCanvas = glowPips ? createCoolDiceEmissiveCanvas(face, styleIdx) : null;
    let emissiveTex: THREE.CanvasTexture | null = null;
    if (emissiveCanvas) {
      emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
      emissiveTex.colorSpace = THREE.SRGBColorSpace;
      emissiveTex.anisotropy = 2;
    }

    return new THREE.MeshStandardMaterial({
      map: texture,
      roughness: styleIdx === 1 ? 0.15 : 0.22,
      metalness: styleIdx === 1 ? 0.6 : 0.45,
      emissiveMap: emissiveTex,
      emissive: glowPips ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveIntensity: glowPips ? 1.4 : 0,
    });
  });
}

/**
 * Returns 6 materials for cool rigged dice
 */
export function createCoolRiggedDiceMaterials(
  value: number,
  style: number = 0,
  glowPips: boolean = false
): THREE.MeshStandardMaterial[] {
  const styleIdx = Math.abs(style) % 3;
  const canvas = createCoolDiceFaceCanvas(value, styleIdx, glowPips);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;

  const emissiveCanvas = glowPips ? createCoolDiceEmissiveCanvas(value, styleIdx) : null;
  let emissiveTex: THREE.CanvasTexture | null = null;
  if (emissiveCanvas) {
    emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
    emissiveTex.colorSpace = THREE.SRGBColorSpace;
    emissiveTex.anisotropy = 2;
  }

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: styleIdx === 1 ? 0.15 : 0.22,
    metalness: styleIdx === 1 ? 0.6 : 0.45,
    emissiveMap: emissiveTex,
    emissive: glowPips ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
    emissiveIntensity: glowPips ? 1.4 : 0,
  });

  return [mat, mat, mat, mat, mat, mat];
}

/**
 * Creates a glowing, high-contrast 4-point diamond star sparkle texture
 * for the enhanced "限定サイコロ" sparkling particle aura effects.
 */
let cachedSparkleTexture: THREE.CanvasTexture | null = null;
export function createSparkleTexture(): THREE.CanvasTexture {
  if (cachedSparkleTexture) return cachedSparkleTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Smooth luminous radial glow in background
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.2, 'rgba(255, 255, 255, 0.7)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.2)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // High-intensity sharp 4-pointed diamond star
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(64, 4);
  ctx.quadraticCurveTo(64, 64, 124, 64);
  ctx.quadraticCurveTo(64, 64, 64, 124);
  ctx.quadraticCurveTo(64, 64, 4, 64);
  ctx.quadraticCurveTo(64, 64, 64, 4);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fill();

  // Secondary smaller cross star rotated 45 deg
  ctx.translate(64, 64);
  ctx.rotate(Math.PI / 4);
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.quadraticCurveTo(0, 0, 32, 0);
  ctx.quadraticCurveTo(0, 0, 0, 32);
  ctx.quadraticCurveTo(0, 0, -32, 0);
  ctx.quadraticCurveTo(0, 0, 0, -32);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fill();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  cachedSparkleTexture = texture;
  return texture;
}
