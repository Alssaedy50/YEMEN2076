import * as THREE from 'three';

export interface MosqueBuilderDeps {
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  emissiveMaterials: THREE.MeshStandardMaterial[];
  stoneMap?: THREE.Texture | null;
  stoneNormal?: THREE.Texture | null;
  signTexture?: THREE.Texture | null;
}

/**
 * Modular 3D Architectural Builder for Al-Saleh Mosque 2076 (جامع الصالح 2076)
 * Positioned along the Al-Sabeen Corridor (~980m, east side facing the boulevard).
 * Features the iconic 6 minarets, grand central dome + 4 corner domes,
 * illuminated Yemeni Qamariyah arches, and warm gold 2076 heritage uplighting.
 */
export function buildAlSalehMosque2076(deps: MosqueBuilderDeps): THREE.Group {
  const { trackGeo, trackMat, emissiveMaterials, stoneMap, stoneNormal, signTexture } = deps;
  const group = new THREE.Group();
  group.name = 'AlSalehMosque2076';

  const limestoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e8dcc4',
      map: stoneMap ?? undefined,
      normalMap: stoneNormal ?? undefined,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.72,
      metalness: 0.06,
    }),
  );

  const basaltBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3b342d',
      roughness: 0.82,
      metalness: 0.12,
    }),
  );

  const domeStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f3ead6',
      roughness: 0.42,
      metalness: 0.18,
    }),
  );

  const goldAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.65,
      metalness: 0.88,
      roughness: 0.22,
    }),
  );
  emissiveMaterials.push(goldAccentMat);

  const qamariyahGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fbbf24',
      emissiveIntensity: 0.92,
      roughness: 0.2,
    }),
  );
  emissiveMaterials.push(qamariyahGlowMat);

  const solarRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0e7490',
      emissive: '#22d3ee',
      emissiveIntensity: 0.55,
      metalness: 0.65,
      roughness: 0.2,
    }),
  );
  emissiveMaterials.push(solarRingMat);

  // 1. Stepped marble & limestone plaza plinth
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(58, 2.2, 66)), limestoneMat);
  plinth.position.set(0, 1.1, 0);
  plinth.receiveShadow = true;
  group.add(plinth);

  const plinthTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(59, 0.45, 67)), basaltBandMat);
  plinthTrim.position.set(0, 2.25, 0);
  group.add(plinthTrim);

  // 2. Main prayer hall with Yemeni basalt-and-limestone ablaq bands
  const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(42, 16, 48)), limestoneMat);
  hall.position.set(0, 10.2, 0);
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  for (const bandY of [5.4, 10.8, 16.4]) {
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(42.5, 0.9, 48.5)), basaltBandMat);
    band.position.set(0, bandY, 0);
    group.add(band);
  }

  // Crown parapet & warm gold architectural cornice
  const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(43.2, 0.7, 49.2)), goldAccentMat);
  cornice.position.set(0, 18.4, 0);
  group.add(cornice);

  // Illuminated Qamariyah arched windows along the boulevard-facing west facade
  const archGeo = trackGeo(new THREE.BoxGeometry(0.4, 4.4, 2.2));
  const semiGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 0.42, 12, 1, false, 0, Math.PI));
  semiGeo.rotateZ(Math.PI * 0.5);
  for (let i = -3; i <= 3; i++) {
    const wz = i * 6.0;
    const win = new THREE.Mesh(archGeo, qamariyahGlowMat);
    win.position.set(-21.15, 11.4, wz);
    group.add(win);

    const topArch = new THREE.Mesh(semiGeo, qamariyahGlowMat);
    topArch.position.set(-21.16, 13.6, wz);
    group.add(topArch);
  }

  // 3. Grand Central Dome + 4 Corner Domes with golden crescent finials
  const drumGeo = trackGeo(new THREE.CylinderGeometry(10.8, 11.4, 5.2, 24));
  const centralDrum = new THREE.Mesh(drumGeo, limestoneMat);
  centralDrum.position.set(0, 20.6, 0);
  group.add(centralDrum);

  const drumGlow = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(11.1, 11.1, 0.75, 24)), qamariyahGlowMat);
  drumGlow.position.set(0, 21.6, 0);
  group.add(drumGlow);

  const centralDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(10.6, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    domeStoneMat,
  );
  centralDome.position.set(0, 23.0, 0);
  group.add(centralDome);

  const spireGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.45, 5.4, 8));
  const centralSpire = new THREE.Mesh(spireGeo, goldAccentMat);
  centralSpire.position.set(0, 35.8, 0);
  group.add(centralSpire);

  const crescentGeo = trackGeo(new THREE.TorusGeometry(0.85, 0.16, 8, 16, Math.PI * 1.45));
  const centralCrescent = new THREE.Mesh(crescentGeo, goldAccentMat);
  centralCrescent.position.set(0, 38.9, 0);
  centralCrescent.rotation.z = Math.PI * 0.3;
  group.add(centralCrescent);

  const subDomeGeo = trackGeo(new THREE.SphereGeometry(4.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const subDrumGeo = trackGeo(new THREE.CylinderGeometry(4.5, 4.8, 2.6, 16));
  const subSpireGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.28, 2.6, 6));
  const subDomeOffsets: [number, number][] = [
    [-13.5, -15.5],
    [13.5, -15.5],
    [-13.5, 15.5],
    [13.5, 15.5],
  ];
  for (const [dx, dz] of subDomeOffsets) {
    const sd = new THREE.Mesh(subDrumGeo, limestoneMat);
    sd.position.set(dx, 19.5, dz);
    group.add(sd);

    const dom = new THREE.Mesh(subDomeGeo, domeStoneMat);
    dom.position.set(dx, 20.6, dz);
    group.add(dom);

    const sp = new THREE.Mesh(subSpireGeo, goldAccentMat);
    sp.position.set(dx, 26.0, dz);
    group.add(sp);
  }

  // 4. Iconic 6 Towering Yemeni Stone Minarets (4 main tall + 2 flanking entrance)
  const minaretSpecs: { x: number; z: number; h: number; r: number }[] = [
    { x: -24.5, z: -26.5, h: 48, r: 2.3 },
    { x: 24.5, z: -26.5, h: 48, r: 2.3 },
    { x: -24.5, z: 26.5, h: 48, r: 2.3 },
    { x: 24.5, z: 26.5, h: 48, r: 2.3 },
    { x: -24.5, z: -10.5, h: 36, r: 1.85 },
    { x: -24.5, z: 10.5, h: 36, r: 1.85 },
  ];

  const minBaseGeo = trackGeo(new THREE.BoxGeometry(5.2, 12, 5.2));
  const minShaftGeo = trackGeo(new THREE.CylinderGeometry(1, 1.15, 1, 12));
  const minBalconyGeo = trackGeo(new THREE.CylinderGeometry(1.42, 1.25, 1.2, 12));
  const minCapGeo = trackGeo(new THREE.SphereGeometry(1.0, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6));
  const minSolarGeo = trackGeo(new THREE.TorusGeometry(1.18, 0.14, 6, 16));
  minSolarGeo.rotateX(Math.PI * 0.5);

  for (const m of minaretSpecs) {
    const mGroup = new THREE.Group();
    mGroup.position.set(m.x, 2.2, m.z);

    const base = new THREE.Mesh(minBaseGeo, limestoneMat);
    base.scale.set(m.r / 2.2, 1, m.r / 2.2);
    base.position.y = 6;
    mGroup.add(base);

    const shaftH = m.h - 12;
    const shaft = new THREE.Mesh(minShaftGeo, limestoneMat);
    shaft.scale.set(m.r, shaftH, m.r);
    shaft.position.y = 12 + shaftH * 0.5;
    mGroup.add(shaft);

    // Two carved Yemeni stone galleries + warm architectural uplight bands
    for (const frac of [0.58, 0.84]) {
      const by = m.h * frac;
      const bal = new THREE.Mesh(minBalconyGeo, basaltBandMat);
      bal.scale.set(m.r, 1, m.r);
      bal.position.y = by;
      mGroup.add(bal);

      const glowRing = new THREE.Mesh(minSolarGeo, frac > 0.7 ? goldAccentMat : solarRingMat);
      glowRing.scale.set(m.r * 1.12, m.r * 1.12, 1);
      glowRing.position.y = by + 0.75;
      mGroup.add(glowRing);
    }

    const cap = new THREE.Mesh(minCapGeo, domeStoneMat);
    cap.scale.set(m.r * 0.92, m.r * 1.2, m.r * 0.92);
    cap.position.y = m.h;
    mGroup.add(cap);

    const mSpire = new THREE.Mesh(subSpireGeo, goldAccentMat);
    mSpire.position.y = m.h + m.r * 1.1 + 1.2;
    mGroup.add(mSpire);

    group.add(mGroup);
  }

  // 5. Boulevard-facing bilingual architectural monument sign
  if (signTexture) {
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: signTexture,
        emissive: '#fbbf24',
        emissiveMap: signTexture,
        emissiveIntensity: 0.72,
        roughness: 0.28,
      }),
    );
    const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 3.2, 13.5)), [
      signMat,
      signMat,
      basaltBandMat,
      basaltBandMat,
      basaltBandMat,
      basaltBandMat,
    ]);
    signBoard.position.set(-29.2, 5.2, 0);
    group.add(signBoard);
  }

  return group;
}
