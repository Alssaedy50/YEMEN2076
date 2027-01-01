import * as THREE from 'three';

const ARABIC_FONT = '"Segoe UI Arabic", "Noto Sans Arabic", "Geeza Pro", "Tahoma", "Arial", sans-serif';
const LATIN_FONT = '"Bahnschrift", "DIN Alternate", "Segoe UI", "Arial", sans-serif';

function seededRand(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates crisp bilingual (Arabic RTL + English LTR) HTML5 Canvas textures
 * for highway arches, billboards, shop signs, and PBR road/building maps.
 * 100% offline procedural — zero external assets.
 */
export class CanvasSignGenerator {
  private readonly textures: THREE.Texture[] = [];
  private readonly maxAnisotropy: number;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  }

  private register(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  /**
   * Bilingual highway/gate banner texture (e.g. Hizyaz Smart Gate, Bab Al-Yemen Finish).
   */
  public createLandmarkBanner(
    textAr: string,
    textEn: string,
    accentHex: string,
    bgHex = '#10131c',
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Dark brushed metallic backing
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#090b10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    // Outer luminous border frame
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 236);

    // Corner Yemeni geometric accents
    ctx.fillStyle = accentHex;
    ctx.fillRect(22, 22, 34, 8);
    ctx.fillRect(22, 22, 8, 34);
    ctx.fillRect(968, 22, 34, 8);
    ctx.fillRect(994, 22, 8, 34);
    ctx.fillRect(22, 226, 34, 8);
    ctx.fillRect(22, 200, 8, 34);
    ctx.fillRect(968, 226, 34, 8);
    ctx.fillRect(994, 200, 8, 34);

    // Subtle divider line
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(140, 138, 744, 3);
    ctx.globalAlpha = 1;

    // Arabic primary text (RTL)
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff9ee';
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 18;
    ctx.font = `700 66px ${ARABIC_FONT}`;
    ctx.fillText(textAr, 512, 86);
    ctx.restore();

    // English secondary text (LTR)
    ctx.save();
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentHex;
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 10;
    ctx.font = `700 38px ${LATIN_FONT}`;
    ctx.fillText(textEn.toUpperCase(), 512, 186);
    ctx.restore();

    return this.register(canvas, 1, 1, true);
  }

  /**
   * Compact bilingual neon shop sign texture.
   */
  public createShopSign(
    textAr: string,
    textEn: string,
    accentHex: string,
    bgHex: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 176);

    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 512, 10);

    // Arabic
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fffaf0';
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 12;
    ctx.font = `700 48px ${ARABIC_FONT}`;
    ctx.fillText(textAr, 256, 72);
    ctx.restore();

    // English
    ctx.save();
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentHex;
    ctx.font = `700 26px ${LATIN_FONT}`;
    ctx.fillText(textEn, 256, 138);
    ctx.restore();

    return this.register(canvas, 1, 1, true);
  }

  /**
   * Smart solar highway asphalt texture with micro-grain aggregate,
   * embedded cyan induction strips, subtle solar cells, and glowing amber edges.
   */
  public createSolarRoadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Deep graphite-slate asphalt base with subtle wear sheen across lanes
    const baseGrad = ctx.createLinearGradient(0, 0, 512, 0);
    baseGrad.addColorStop(0, '#181c24');
    baseGrad.addColorStop(0.18, '#232833');
    baseGrad.addColorStop(0.5, '#1d222c');
    baseGrad.addColorStop(0.82, '#232833');
    baseGrad.addColorStop(1, '#181c24');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Fine asphalt micro-grain
    const rand = seededRand(207611);
    for (let i = 0; i < 6500; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const v = 22 + Math.floor(rand() * 32);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 7})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle solar grid cells embedded in smart induction lanes
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(42, y);
      ctx.lineTo(470, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    for (let x = 80; x <= 432; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }

    // Outer shoulder amber LED lines with soft halo
    ctx.save();
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(14, 0, 9, 512);
    ctx.fillRect(489, 0, 9, 512);
    ctx.restore();

    // Inner lane glowing dashed lines (4-lane highway)
    ctx.fillStyle = 'rgba(248, 243, 232, 0.78)';
    for (let y = 20; y < 512; y += 128) {
      ctx.fillRect(132, y, 6, 70);
      ctx.fillRect(374, y, 6, 70);
    }

    // Center median double glowing cyan solar charging strip
    ctx.save();
    ctx.shadowColor = '#06b6d4';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(247, 0, 5, 512);
    ctx.fillRect(260, 0, 5, 512);
    ctx.restore();

    const tex = this.register(canvas, 1, 90, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  /**
   * Procedural roughness map giving tire-worn lanes subtle specular sheen
   * to reflect sunset gold and neon Qamariyah twilight.
   */
  public createRoadRoughnessTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Rough edges (brighter = rougher), subtly satin tire tracks (never mirror-glossy!)
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, '#ededed');
    grad.addColorStop(0.18, '#cfcfcf');
    grad.addColorStop(0.32, '#dedede');
    grad.addColorStop(0.5, '#c4c4c4');
    grad.addColorStop(0.68, '#dedede');
    grad.addColorStop(0.82, '#cfcfcf');
    grad.addColorStop(1.0, '#ededed');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const rRand = seededRand(207622);
    for (let i = 0; i < 3600; i++) {
      const g = 185 + Math.floor(rRand() * 60);
      ctx.fillStyle = `rgba(${g},${g},${g},0.3)`;
      ctx.fillRect(rRand() * 256, rRand() * 256, 2, 2);
    }
    const tex = this.register(canvas, 1, 90, false);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  /**
   * Procedural bump map for asphalt micro-relief.
   */
  public createRoadBumpTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    const bRand = seededRand(207633);
    for (let i = 0; i < 6000; i++) {
      const g = 90 + Math.floor(bRand() * 80);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(bRand() * 256, bRand() * 256, 2, 2);
    }
    return this.register(canvas, 1, 90, false);
  }

  /**
   * Soft glowing radial dot for golden sunset dust & ambient light motes.
   */
  public createSoftParticleTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 250, 232, 1)');
    grad.addColorStop(0.35, 'rgba(255, 214, 130, 0.65)');
    grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    return this.register(canvas, 1, 1, true);
  }

  /**
   * Authentic Sanaa Neo-Heritage tower facade texture:
   * Warm basalt stone base, terracotta brick upper levels, intricate white gypsum
   * Al-Qadad (القَضاض) friezes, and recessed glowing stained-glass Qamariyah arches.
   */
  public createSanaaFacadeTexture(variant: 'stone' | 'terracotta' | 'glass_neo' = 'stone'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    if (variant === 'stone') {
      ctx.fillStyle = '#a89276';
      ctx.fillRect(0, 0, 256, 512);
      // Basalt lower masonry podium
      ctx.fillStyle = '#4e453f';
      ctx.fillRect(0, 360, 256, 152);
      ctx.strokeStyle = 'rgba(24, 18, 15, 0.35)';
      ctx.lineWidth = 2;
      for (let by = 376; by < 512; by += 20) {
        ctx.beginPath();
        ctx.moveTo(0, by);
        ctx.lineTo(256, by);
        ctx.stroke();
        const off = ((by / 20) % 2) * 20;
        for (let bx = off; bx < 256; bx += 40) {
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx, by + 20);
          ctx.stroke();
        }
      }
    } else if (variant === 'terracotta') {
      ctx.fillStyle = '#9f573b';
      ctx.fillRect(0, 0, 256, 512);
      // Brick coursing lines
      ctx.fillStyle = 'rgba(65, 28, 18, 0.22)';
      for (let by = 0; by < 380; by += 14) {
        ctx.fillRect(0, by, 256, 2);
      }
      ctx.fillStyle = '#623d30';
      ctx.fillRect(0, 380, 256, 132);
    } else {
      const neoGrad = ctx.createLinearGradient(0, 0, 0, 512);
      neoGrad.addColorStop(0, '#17253d');
      neoGrad.addColorStop(0.72, '#243652');
      neoGrad.addColorStop(1, '#6f523d');
      ctx.fillStyle = neoGrad;
      ctx.fillRect(0, 0, 256, 512);
      // Subtle vertical gold/cyan mullions
      ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.fillRect(84, 0, 3, 400);
      ctx.fillRect(170, 0, 3, 400);
    }

    // Horizontal white gypsum (Al-Qadad / القَضاض) Yemeni geometric bands
    ctx.fillStyle = variant === 'glass_neo' ? '#38bdf8' : '#f4ebdb';
    for (let y = 38; y < 382; y += 84) {
      ctx.fillRect(0, y, 256, 8);
      // Sawtooth diamond frieze with recessed accent shadow
      ctx.fillStyle = 'rgba(20, 14, 10, 0.24)';
      ctx.fillRect(0, y + 8, 256, 3);
      ctx.fillStyle = variant === 'glass_neo' ? '#38bdf8' : '#f4ebdb';
      for (let x = 6; x < 256; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, y + 8);
        ctx.lineTo(x + 8, y + 19);
        ctx.lineTo(x + 16, y + 8);
        ctx.fill();
      }
    }

    // Recessed arched glowing Qamariyah windows per floor
    const cols = [42, 128, 214];
    const rows = [92, 176, 260, 344];
    const colors = ['#fbbf24', '#38bdf8', '#f59e0b', '#fb7185'];

    rows.forEach((ry, rIdx) => {
      cols.forEach((cx, cIdx) => {
        // Deep shadow reveal behind arch
        ctx.fillStyle = 'rgba(18, 12, 8, 0.42)';
        ctx.beginPath();
        ctx.arc(cx + 2, ry - 6, 24, Math.PI, 0, false);
        ctx.lineTo(cx + 26, ry + 29);
        ctx.lineTo(cx - 22, ry + 29);
        ctx.closePath();
        ctx.fill();

        // White gypsum window arch frame
        ctx.fillStyle = variant === 'glass_neo' ? '#0ea5e9' : '#f5edde';
        ctx.beginPath();
        ctx.arc(cx, ry - 8, 22, Math.PI, 0, false);
        ctx.lineTo(cx + 22, ry + 26);
        ctx.lineTo(cx - 22, ry + 26);
        ctx.closePath();
        ctx.fill();

        // Warm interior glowing rectangular lower pane
        ctx.fillStyle = variant === 'glass_neo' ? '#bae6fd' : '#ffd275';
        ctx.fillRect(cx - 14, ry - 4, 28, 25);

        // Stained-glass Qamariyah semicircle
        ctx.fillStyle = colors[(rIdx + cIdx) % colors.length];
        ctx.beginPath();
        ctx.arc(cx, ry - 8, 15, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();

        // Delicate radial filigree ribs inside Qamariyah
        ctx.strokeStyle = '#1f1612';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, ry - 8, 8, Math.PI, 0, false);
        ctx.moveTo(cx, ry - 8);
        ctx.lineTo(cx, ry - 23);
        ctx.moveTo(cx - 10, ry - 18);
        ctx.lineTo(cx + 10, ry - 18);
        ctx.stroke();
      });
    });

    // Warm architectural uplighting gradient along the lower heritage base
    if (variant !== 'glass_neo') {
      const upGrad = ctx.createLinearGradient(0, 512, 0, 385);
      upGrad.addColorStop(0, 'rgba(255, 194, 92, 0.28)');
      upGrad.addColorStop(1, 'rgba(255, 194, 92, 0)');
      ctx.fillStyle = upGrad;
      ctx.fillRect(0, 385, 256, 127);
    }

    return this.register(canvas, 1, 1, true);
  }

  /**
   * Street-level Sanaani storefront podium texture (basalt stone arches, warm glowing shopfronts,
   * dark timber doors, and subtle cyan smart-city accents) to replace flat untextured tower bases.
   */
  public createGroundStorefrontTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;

    // Dark volcanic basalt stone masonry base
    ctx.fillStyle = '#3b332f';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = 'rgba(18, 13, 10, 0.45)';
    ctx.lineWidth = 2;
    for (let y = 24; y < 192; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const off = ((y / 24) % 2) * 24;
      for (let x = off; x < 512; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 24);
        ctx.stroke();
      }
    }

    // White gypsum Al-Qadad top belt trim
    ctx.fillStyle = '#ece2d0';
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.fillRect(0, 10, 512, 4);

    // Three arched street-level shopfronts with warm interior glow
    const bays = [86, 256, 426];
    const awnings = ['#f59e0b', '#06b6d4', '#d97706'];
    bays.forEach((cx, i) => {
      // Recessed stone arch frame
      ctx.fillStyle = '#efe5d4';
      ctx.beginPath();
      ctx.arc(cx, 88, 52, Math.PI, 0, false);
      ctx.lineTo(cx + 52, 192);
      ctx.lineTo(cx - 52, 192);
      ctx.closePath();
      ctx.fill();

      // Warm lit interior glass / doorway
      const glow = ctx.createLinearGradient(cx, 50, cx, 192);
      glow.addColorStop(0, '#ffd480');
      glow.addColorStop(0.55, '#a8672e');
      glow.addColorStop(1, '#261812');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, 92, 44, Math.PI, 0, false);
      ctx.lineTo(cx + 44, 192);
      ctx.lineTo(cx - 44, 192);
      ctx.closePath();
      ctx.fill();

      // Mullions & door divider
      ctx.fillStyle = '#241b17';
      ctx.fillRect(cx - 2, 92, 4, 100);
      ctx.fillRect(cx - 44, 118, 88, 4);

      // Subtle glowing storefront awning strip
      ctx.fillStyle = awnings[i % awnings.length];
      ctx.fillRect(cx - 56, 86, 112, 7);
    });

    return this.register(canvas, 1, 1, true);
  }

  /**
   * Soft radial contact shadow disc for grounding vehicles and props.
   */
  public createContactShadowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.94)');
    grad.addColorStop(0.52, 'rgba(0, 0, 0, 0.62)');
    grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return this.register(canvas, 1, 1, true);
  }

  /**
   * Animated chevron arrow pattern for the Al-Misbahi Nitro jump ramp.
   */
  public createRampChevronTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#121826';
    ctx.fillRect(0, 0, 256, 512);

    for (let y = 0; y < 512; y += 96) {
      ctx.strokeStyle = y % 192 === 0 ? '#06b6d4' : '#f59e0b';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(36, y + 72);
      ctx.lineTo(128, y + 18);
      ctx.lineTo(220, y + 72);
      ctx.stroke();
    }
    return this.register(canvas, 1, 2, true);
  }

  /**
   * Finish line checkerboard with gold trim.
   */
  public createFinishLineTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const sq = 32;
    for (let y = 0; y < 128; y += sq) {
      for (let x = 0; x < 512; x += sq) {
        ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#f8f3e6' : '#141720';
        ctx.fillRect(x, y, sq, sq);
      }
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 512, 8);
    ctx.fillRect(0, 120, 512, 8);
    return this.register(canvas, 1, 1, true);
  }

  public dispose(): void {
    for (const tex of this.textures) {
      tex.dispose();
    }
    this.textures.length = 0;
  }
}
