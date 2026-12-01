import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {
  createDiceMaterials,
  createRiggedDiceMaterials,
  createCoolDiceMaterials,
  createCoolRiggedDiceMaterials,
  createQuestionMarkMaterials,
  createSparkleTexture,
} from '../utils/diceTextures';
import { soundManager } from '../utils/audio';

interface DiceBowlCanvasProps {
  playerId: 'p1' | 'p2';
  theme: 'red' | 'blue';
  roundNumber?: number;
  isRolling?: boolean;
  rollTrigger: number;
  diceCount: number; // 3 to 6
  blindedIndices: number[]; // Indices of dice blackened by 目潰し / 盲目
  shonbenIndices: number[]; // Indices of dice blown away by ホームラン / 乱暴
  riggedDiceValues?: number[]; // Values for rigged dice (全面その目)
  rerollIndices?: number[] | null; // For チェンジ: which dice to toss (null = toss all)
  obstacleTrigger?: number; // お邪魔立方体 drop trigger
  homerunBallTrigger?: number; // ホームランボール drop trigger
  expelliarmusTrigger?: number; // エクスペリアームズ！ upward blast trigger
  destinyBondTrigger?: number; // みちづれ spontaneous hop to 1, 2, 3 trigger
  isDestinyBondVictim?: boolean; // If cursed by みちづれ
  hasCoolDice?: boolean; // かっこいいサイコロ skin
  coolDiceStyle?: number; // 0, 1, 2
  hasLimitedDice?: boolean; // 限定サイコロ aura
  limitedDiceStyle?: number; // 0, 1, 2
  tofuExplosionChance?: number; // 爆発四散大豆加工製品豆腐 chance (0.0 - 1.0)
  onTofuExplosion?: () => void;
  onMovingChange?: (isMoving: boolean) => void;
  onRollComplete: (dice: number[]) => void;
  onBowlClick?: () => void;
  canRoll: boolean;
}

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

export const DiceBowlCanvas: React.FC<DiceBowlCanvasProps> = ({
  theme,
  roundNumber = 1,
  isRolling = false,
  rollTrigger,
  diceCount = 3,
  blindedIndices = [],
  shonbenIndices = [],
  riggedDiceValues = [],
  rerollIndices = null,
  obstacleTrigger = 0,
  homerunBallTrigger = 0,
  expelliarmusTrigger = 0,
  destinyBondTrigger = 0,
  isDestinyBondVictim = false,
  hasCoolDice = false,
  coolDiceStyle = 0,
  hasLimitedDice = false,
  limitedDiceStyle = 0,
  tofuExplosionChance = 0,
  onTofuExplosion,
  onMovingChange,
  onRollComplete,
  onBowlClick,
  canRoll,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const onRollCompleteRef = useRef(onRollComplete);
  onRollCompleteRef.current = onRollComplete;

  const onMovingChangeRef = useRef(onMovingChange);
  onMovingChangeRef.current = onMovingChange;

  const onTofuExplosionRef = useRef(onTofuExplosion);
  onTofuExplosionRef.current = onTofuExplosion;

  const isDestinyBondVictimRef = useRef(isDestinyBondVictim);
  isDestinyBondVictimRef.current = isDestinyBondVictim;

  const blindedIndicesRef = useRef(blindedIndices);
  blindedIndicesRef.current = blindedIndices;

  const shonbenIndicesRef = useRef(shonbenIndices);
  shonbenIndicesRef.current = shonbenIndices;

  const riggedDiceValuesRef = useRef(riggedDiceValues);
  riggedDiceValuesRef.current = riggedDiceValues;

  const rerollIndicesRef = useRef(rerollIndices);
  rerollIndicesRef.current = rerollIndices;

  const hasCoolDiceRef = useRef(hasCoolDice);
  hasCoolDiceRef.current = hasCoolDice;

  const coolDiceStyleRef = useRef(coolDiceStyle);
  coolDiceStyleRef.current = coolDiceStyle;

  const hasLimitedDiceRef = useRef(hasLimitedDice);
  hasLimitedDiceRef.current = hasLimitedDice;

  const limitedDiceStyleRef = useRef(limitedDiceStyle);
  limitedDiceStyleRef.current = limitedDiceStyle;

  const tofuExplosionChanceRef = useRef(tofuExplosionChance);
  tofuExplosionChanceRef.current = tofuExplosionChance;

  const diceMeshesRef = useRef<THREE.Mesh[]>([]);
  const normalDiceMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const blackDiceMaterialRef = useRef<THREE.MeshStandardMaterial[]>([]);

  const tossFunctionRef = useRef<((indicesToReroll: number[] | null) => void) | null>(null);
  const dropObstacleCubeRef = useRef<(() => void) | null>(null);
  const clearObstaclesRef = useRef<(() => void) | null>(null);
  const dropHomerunBallRef = useRef<(() => void) | null>(null);
  const clearHomerunDiceRef = useRef<(() => void) | null>(null);
  const blastExpelliarmusRef = useRef<(() => void) | null>(null);
  const destinyBondHopRef = useRef<((onDone?: () => void) => void) | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // --- Three.js Scene Setup ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme === 'red' ? 0x140f11 : 0x0f131a);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      50
    );
    camera.position.set(0, 10.2, 5.0);
    camera.lookAt(0, 0, 0.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.95);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.2);
    dirLight.position.set(5, 14, 7);
    if (!isSoftwareGl) {
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 1024;
      dirLight.shadow.mapSize.height = 1024;
      dirLight.shadow.camera.near = 1;
      dirLight.shadow.camera.far = 30;
      dirLight.shadow.camera.left = -7;
      dirLight.shadow.camera.right = 7;
      dirLight.shadow.camera.top = 7;
      dirLight.shadow.camera.bottom = -7;
      dirLight.shadow.bias = -0.0005;
    }
    scene.add(dirLight);

    // Eerie purple curse light for Destiny Bond (みちづれ)
    const curseLight = new THREE.PointLight(0xa855f7, 0, 16);
    curseLight.position.set(0, 3.5, 0);
    scene.add(curseLight);

    // Dazzling Aura light for Limited Dice (限定サイコロ) - significantly boosted for vivid presence
    const auraLight = new THREE.PointLight(
      limitedDiceStyle === 0 ? 0xfbbf24 : limitedDiceStyle === 1 ? 0xc084fc : 0x38bdf8,
      hasLimitedDice ? 6.5 : 0,
      14
    );
    auraLight.position.set(0, 2.2, 0);
    scene.add(auraLight);

    // --- Flat Ground ---
    const groundGeo = new THREE.PlaneGeometry(32, 32);
    const groundMat = new THREE.MeshStandardMaterial({
      color: theme === 'red' ? 0x1a1214 : 0x111622,
      roughness: 0.85,
      metalness: 0.05,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0;
    groundMesh.receiveShadow = !isSoftwareGl;
    scene.add(groundMesh);

    // Subtle arena line
    const ringGeo = new THREE.RingGeometry(3.0, 3.05, 40);
    const ringMat = new THREE.MeshBasicMaterial({
      color: theme === 'red' ? 0xef4444 : 0x3b82f6,
      opacity: 0.15,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.005;
    scene.add(ringMesh);

    // --- Limited Dice (限定サイコロ) Surface Shimmer Aura (サイコロの表面に煌めくオーラ) ---
    // Zero bulk / no enlarged outer shell: fits exactly on the die faces (scale 1.002 to avoid z-fighting)
    const diceSurfaceShimmers: THREE.Mesh[] = [];

    const attachDiceSurfaceShimmer = (parentMesh: THREE.Mesh) => {
      const shimmerGeo = new THREE.BoxGeometry(1.004, 1.004, 1.004);
      const shimmerMat = new THREE.MeshBasicMaterial({
        color: limitedDiceStyle === 0 ? 0xfbbf24 : limitedDiceStyle === 1 ? 0xc084fc : 0x38bdf8,
        transparent: true,
        opacity: hasLimitedDice ? 0.32 : 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shimmerMesh = new THREE.Mesh(shimmerGeo, shimmerMat);
      shimmerMesh.visible = hasLimitedDice;
      parentMesh.add(shimmerMesh);
      diceSurfaceShimmers.push(shimmerMesh);
    };

    // --- Limited Dice (限定サイコロ) Trajectory Dispersal Stars (星のエフェクトが軌道上に散らばって消える) ---
    const sparkleCount = 96;
    const sparkleGeo = new THREE.BufferGeometry();
    const sparklePositions = new Float32Array(sparkleCount * 3);
    const sparkleColors = new Float32Array(sparkleCount * 3);

    interface StarParticle {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      life: number;
      maxLife: number;
      dieIndex: number;
    }

    const starParticles: StarParticle[] = [];
    for (let i = 0; i < sparkleCount; i++) {
      starParticles.push({
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: Math.random(),
        maxLife: 550 + Math.random() * 450,
        dieIndex: i % 3,
      });
      sparklePositions[i * 3 + 0] = 0;
      sparklePositions[i * 3 + 1] = -10;
      sparklePositions[i * 3 + 2] = 0;

      sparkleColors[i * 3 + 0] = 1.0;
      sparkleColors[i * 3 + 1] = 0.85;
      sparkleColors[i * 3 + 2] = 0.3;
    }

    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
    sparkleGeo.setAttribute('color', new THREE.BufferAttribute(sparkleColors, 3));

    const sparkleMat = new THREE.PointsMaterial({
      size: 0.65,
      map: createSparkleTexture(),
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.95,
    });
    const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
    sparklePoints.visible = hasLimitedDice;
    scene.add(sparklePoints);

    // --- Cannon Physics: Flat Ground & Bounds ---
    const world = new CANNON.World();
    world.gravity.set(0, -16, 0);

    const defaultMaterial = new CANNON.Material('default');
    const contactMat = new CANNON.ContactMaterial(defaultMaterial, defaultMaterial, {
      friction: 0.22,
      restitution: 0.58,
    });
    world.addContactMaterial(contactMat);

    const floorBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      material: defaultMaterial,
    });
    floorBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    world.addBody(floorBody);

    const boundX = 4.8;
    const boundZ = 3.8;

    [-boundX, boundX].forEach((x) => {
      const wall = new CANNON.Body({
        type: CANNON.Body.STATIC,
        material: defaultMaterial,
        shape: new CANNON.Box(new CANNON.Vec3(0.5, 4, boundZ * 2)),
      });
      wall.position.set(x + (x > 0 ? 0.5 : -0.5), 2, 0);
      world.addBody(wall);
    });

    [-boundZ, boundZ].forEach((z) => {
      const wall = new CANNON.Body({
        type: CANNON.Body.STATIC,
        material: defaultMaterial,
        shape: new CANNON.Box(new CANNON.Vec3(boundX * 2, 4, 0.5)),
      });
      wall.position.set(0, 2, z + (z > 0 ? 0.5 : -0.5));
      world.addBody(wall);
    });

    // --- Dice Meshes & Physics Bodies ---
    const diceMeshes: THREE.Mesh[] = [];
    const diceBodies: CANNON.Body[] = [];
    const normalDiceMaterials = hasCoolDice
      ? createCoolDiceMaterials(coolDiceStyle)
      : createDiceMaterials();
    const blackDiceMaterial = createQuestionMarkMaterials();
    blackDiceMaterialRef.current = blackDiceMaterial;
    normalDiceMaterialsRef.current = normalDiceMaterials;

    const dieSize = 1.0;
    const dieGeo = new THREE.BoxGeometry(dieSize, dieSize, dieSize);

    let lastSoundTime = 0;
    const actualCount = Math.max(3, Math.min(6, diceCount));

    for (let i = 0; i < actualCount; i++) {
      const isBlinded = blindedIndices.includes(i);
      const isRigged = i < riggedDiceValues.length;
      const riggedVal = isRigged ? riggedDiceValues[i] : null;

      let dieMats: THREE.MeshStandardMaterial[];
      if (isBlinded) {
        dieMats = blackDiceMaterial;
      } else if (isRigged && riggedVal !== null) {
        dieMats = hasCoolDice
          ? createCoolRiggedDiceMaterials(riggedVal, coolDiceStyle)
          : createRiggedDiceMaterials(riggedVal);
      } else {
        dieMats = normalDiceMaterials;
      }

      const mesh = new THREE.Mesh(dieGeo, dieMats);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      scene.add(mesh);
      diceMeshes.push(mesh);
      attachDiceSurfaceShimmer(mesh);

      const body = new CANNON.Body({
        mass: 1.0,
        shape: new CANNON.Box(new CANNON.Vec3(dieSize / 2, dieSize / 2, dieSize / 2)),
        material: defaultMaterial,
        linearDamping: 0.025,
        angularDamping: 0.025,
      });

      const initialOffset = (i - (actualCount - 1) / 2) * 1.4;
      body.position.set(initialOffset, dieSize / 2, 0);
      world.addBody(body);
      diceBodies.push(body);

      body.addEventListener('collide', (e: { contact: { getImpactVelocityAlongNormal: () => number } }) => {
        const now = performance.now();
        if (now - lastSoundTime < 30) return;
        try {
          const vel = Math.abs(e.contact.getImpactVelocityAlongNormal());
          if (vel > 0.6) {
            lastSoundTime = now;
            soundManager.playDiceImpact(Math.min(1.0, vel / 6.0));
          }
        } catch {
          // ignore
        }
      });
    }

    diceMeshesRef.current = diceMeshes;
    normalDiceMaterialsRef.current = normalDiceMaterials;
    blackDiceMaterialRef.current = blackDiceMaterial;

    // Dynamic obstacle cubes container with tofu explosion tracking
    interface ObstacleCubeItem {
      body: CANNON.Body;
      mesh: THREE.Mesh;
      spawnTime: number;
      settleFrames: number;
      hasExploded: boolean;
    }
    const obstacleItems: ObstacleCubeItem[] = [];

    // Face orientation detection
    const faceDirections = [
      { dir: new THREE.Vector3(1, 0, 0), face: 1 },
      { dir: new THREE.Vector3(-1, 0, 0), face: 6 },
      { dir: new THREE.Vector3(0, 1, 0), face: 2 },
      { dir: new THREE.Vector3(0, -1, 0), face: 5 },
      { dir: new THREE.Vector3(0, 0, 1), face: 3 },
      { dir: new THREE.Vector3(0, 0, -1), face: 4 },
    ];

    const getTopFace = (quaternion: THREE.Quaternion): number => {
      let maxDot = -Infinity;
      let topFace = 1;
      for (const item of faceDirections) {
        const worldDir = item.dir.clone().applyQuaternion(quaternion);
        if (worldDir.y > maxDot) {
          maxDot = worldDir.y;
          topFace = item.face;
        }
      }
      return topFace;
    };

    // --- Toss Mechanism ---
    let rollStartTime = 0;
    let isSettling = false;
    let stableFrames = 0;
    let tossActive = false;

    const tossDice = (indicesToReroll: number[] | null = null) => {
      tossActive = true;
      isSettling = false;
      stableFrames = 0;
      rollStartTime = performance.now();
      soundManager.playDiceThrow();

      diceBodies.forEach((body, i) => {
        // If チェンジ is active and this die is KEPT, do not re-toss!
        // It stays completely resting on the ground where it landed
        if (indicesToReroll !== null && !indicesToReroll.includes(i)) {
          body.velocity.set(0, 0, 0);
          body.angularVelocity.set(0, 0, 0);
          if (body.position.y < dieSize / 2) {
            body.position.y = dieSize / 2;
          }
          // High damping so falling dice cannot launch kept dice out of bounds
          body.linearDamping = 0.85;
          body.angularDamping = 0.85;
          return;
        }

        // Rerolled die: standard physics damping & ensure Cannon body is awake!
        body.wakeUp();
        body.linearDamping = 0.025;
        body.angularDamping = 0.025;

        // Check if this rerolled die is blasted by ホームラン!
        if (shonbenIndicesRef.current.includes(i)) {
          // Launch high from above the arena so it never crashes downward into resting kept dice
          const blastX = (i - (actualCount - 1) / 2) * 1.8;
          body.position.set(blastX, 6.0, 0);
          body.velocity.set(
            (blastX >= 0 ? 1 : -1) * (50 + Math.random() * 20),
            40 + Math.random() * 20,
            (Math.random() - 0.5) * 35
          );
          body.angularVelocity.set(50, 50, 50);
          body.wakeUp();
          return;
        }

        const x = (i - (actualCount - 1) / 2) * 1.8 + (Math.random() - 0.5) * 0.8;
        const z = (Math.random() - 0.5) * 1.8;
        const y = 4.2 + Math.random() * 0.9;

        body.position.set(x, y, z);

        const throwVx = (Math.random() - 0.5) * 11;
        const throwVz = (Math.random() - 0.5) * 11;
        const throwVy = -4.0 - Math.random() * 4.0;
        body.velocity.set(throwVx, throwVy, throwVz);

        const spin = 65;
        body.angularVelocity.set(
          (Math.random() - 0.5) * spin,
          (Math.random() - 0.5) * spin,
          (Math.random() - 0.5) * spin
        );

        body.quaternion.setFromEuler(
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2
        );
        body.wakeUp();
      });
    };

    tossFunctionRef.current = tossDice;

    // Dynamic shockwave bursts for explosions
    interface ShockwaveItem {
      mesh: THREE.Mesh;
      startTime: number;
    }
    const shockwaveItems: ShockwaveItem[] = [];

    // --- お邪魔立方体 (Obstacle Cube) & 爆発四散大豆加工製品豆腐 Trigger ---
    const triggerTofuExplosion = (sourceItem: ObstacleCubeItem) => {
      soundManager.playTaikoBoom(1.0, 0.45);
      curseLight.color.setHex(0xf59e0b); // bright explosion burst
      curseLight.intensity = 14.0;

      const blastPos = sourceItem.body.position.clone();

      // Create expanding floor shockwave ring
      const swGeo = new THREE.RingGeometry(0.2, 0.5, 32);
      const swMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const swMesh = new THREE.Mesh(swGeo, swMat);
      swMesh.rotation.x = -Math.PI / 2;
      swMesh.position.set(blastPos.x, 0.02, blastPos.z);
      scene.add(swMesh);
      shockwaveItems.push({ mesh: swMesh, startTime: performance.now() });

      // Notify parent app of explosion event
      try {
        if (onTofuExplosionRef.current) {
          onTofuExplosionRef.current();
        }
      } catch {}

      // Blast all dice in expanded radius (up to 12.0 units)
      diceBodies.forEach((body) => {
        const diff = body.position.vsub(blastPos);
        const dist = Math.max(0.4, diff.length());
        if (dist < 12.0) {
          body.wakeUp();
          body.linearDamping = 0.025;
          body.angularDamping = 0.025;
          const power = (12.0 - dist) * 4.0 + 13.0;
          body.velocity.set(
            (diff.x / dist) * power + (Math.random() - 0.5) * 6,
            16.0 + Math.random() * 6,
            (diff.z / dist) * power + (Math.random() - 0.5) * 6
          );
          body.angularVelocity.set(
            (Math.random() - 0.5) * 80,
            (Math.random() - 0.5) * 80,
            (Math.random() - 0.5) * 80
          );
        }
      });

      // Blast other obstacle cubes and allow chain reaction explosion across wide radius
      obstacleItems.forEach((other) => {
        if (other !== sourceItem) {
          const diff = other.body.position.vsub(blastPos);
          const dist = Math.max(0.4, diff.length());
          if (dist < 12.0) {
            other.body.wakeUp();
            other.body.velocity.set(
              (diff.x / dist) * 15 + (Math.random() - 0.5) * 6,
              15.0 + Math.random() * 6,
              (diff.z / dist) * 15 + (Math.random() - 0.5) * 6
            );
            other.hasExploded = false;
            other.settleFrames = 0;
            other.spawnTime = performance.now();
          }
        }
      });

      // Remove exploded tofu cube
      scene.remove(sourceItem.mesh);
      sourceItem.mesh.geometry.dispose();
      if (Array.isArray(sourceItem.mesh.material)) {
        sourceItem.mesh.material.forEach((m) => m.dispose());
      } else {
        sourceItem.mesh.material.dispose();
      }
      try {
        world.removeBody(sourceItem.body);
      } catch {}

      const idx = obstacleItems.indexOf(sourceItem);
      if (idx !== -1) obstacleItems.splice(idx, 1);

      // Re-trigger settling check since dice were blown into the air
      tossActive = true;
      rollStartTime = performance.now();
      stableFrames = 0;
    };

    const dropObstacleCube = () => {
      soundManager.playDiceImpact(1.0);
      const cubeSize = 1.15;
      const cubeGeo = new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize);
      // Pure blank white cube with high reflectivity (tofu style)
      const cubeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.15,
        metalness: 0.1,
      });
      const mesh = new THREE.Mesh(cubeGeo, cubeMat);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      scene.add(mesh);

      const body = new CANNON.Body({
        mass: 1.5,
        shape: new CANNON.Box(new CANNON.Vec3(cubeSize / 2, cubeSize / 2, cubeSize / 2)),
        material: defaultMaterial,
        linearDamping: 0.05,
        angularDamping: 0.05,
      });

      // Drop from above with intense spinning
      body.position.set((Math.random() - 0.5) * 1.5, 5.5, (Math.random() - 0.5) * 1.5);
      body.velocity.set((Math.random() - 0.5) * 4, -8, (Math.random() - 0.5) * 4);
      body.angularVelocity.set(
        (Math.random() - 0.5) * 70,
        (Math.random() - 0.5) * 70,
        (Math.random() - 0.5) * 70
      );
      world.addBody(body);

      obstacleItems.push({
        body,
        mesh,
        spawnTime: performance.now(),
        settleFrames: 0,
        hasExploded: false,
      });

      // Re-trigger settling check since physics was disturbed
      tossActive = true;
      rollStartTime = performance.now();
      stableFrames = 0;
    };
    dropObstacleCubeRef.current = dropObstacleCube;

    const clearObstacles = () => {
      obstacleItems.forEach((item) => {
        scene.remove(item.mesh);
        item.mesh.geometry.dispose();
        if (Array.isArray(item.mesh.material)) {
          item.mesh.material.forEach((m) => m.dispose());
        } else {
          item.mesh.material.dispose();
        }
        try {
          world.removeBody(item.body);
        } catch {}
      });
      obstacleItems.length = 0;
    };
    clearObstaclesRef.current = clearObstacles;

    // --- ホームランボール (Homerun Ball) Real-time Drop from Opponent Side ---
    const dropHomerunBall = () => {
      if (diceBodies.length >= 6) return;
      soundManager.playDiceThrow();

      const glowPips = Boolean(hasCoolDiceRef.current && hasLimitedDiceRef.current);
      const dieMats = hasCoolDiceRef.current
        ? createCoolDiceMaterials(coolDiceStyleRef.current, glowPips)
        : normalDiceMaterialsRef.current;

      const mesh = new THREE.Mesh(dieGeo, dieMats);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      scene.add(mesh);
      diceMeshes.push(mesh);
      attachDiceSurfaceShimmer(mesh);

      const body = new CANNON.Body({
        mass: 1.0,
        shape: new CANNON.Box(new CANNON.Vec3(dieSize / 2, dieSize / 2, dieSize / 2)),
        material: defaultMaterial,
        linearDamping: 0.025,
        angularDamping: 0.025,
      });

      // Fly in dynamically from opponent side!
      const fromX = theme === 'red' ? 4.5 : -4.5;
      const targetVx = theme === 'red' ? -5.5 - Math.random() * 2 : 5.5 + Math.random() * 2;
      body.position.set(fromX, 5.0, (Math.random() - 0.5) * 1.5);
      body.velocity.set(targetVx, -3.8 - Math.random() * 2, (Math.random() - 0.5) * 3);
      body.angularVelocity.set(
        (Math.random() - 0.5) * 60,
        (Math.random() - 0.5) * 60,
        (Math.random() - 0.5) * 60
      );

      body.addEventListener('collide', (e: { contact: { getImpactVelocityAlongNormal: () => number } }) => {
        const now = performance.now();
        if (now - lastSoundTime < 30) return;
        try {
          const vel = Math.abs(e.contact.getImpactVelocityAlongNormal());
          if (vel > 0.6) {
            lastSoundTime = now;
            soundManager.playDiceImpact(Math.min(1.0, vel / 6.0));
          }
        } catch {}
      });

      world.addBody(body);
      diceBodies.push(body);
      diceMeshesRef.current = diceMeshes;

      // Re-trigger settling loop without resetting existing resting dice
      diceBodies.forEach((b) => {
        b.wakeUp();
        b.linearDamping = 0.025;
        b.angularDamping = 0.025;
      });
      tossActive = true;
      rollStartTime = performance.now();
      stableFrames = 0;
    };
    dropHomerunBallRef.current = dropHomerunBall;

    const clearExtraHomerunDice = () => {
      while (diceMeshes.length > actualCount) {
        const m = diceMeshes.pop();
        if (m) {
          scene.remove(m);
        }
        const b = diceBodies.pop();
        if (b) {
          try {
            world.removeBody(b);
          } catch {}
        }
        if (diceSurfaceShimmers.length > actualCount) {
          const shimmer = diceSurfaceShimmers.pop();
          if (shimmer) {
            shimmer.geometry.dispose();
            (shimmer.material as THREE.Material).dispose();
          }
        }
      }
      diceMeshesRef.current = diceMeshes;
    };
    clearHomerunDiceRef.current = clearExtraHomerunDice;

    // --- エクスペリアームズ！ (Expelliarmus) Trigger ---
    const blastExpelliarmus = () => {
      soundManager.playSpecialFanfare(2.5);
      // Blast all dice upward into the air!
      diceBodies.forEach((body) => {
        body.wakeUp();
        body.linearDamping = 0.025;
        body.angularDamping = 0.025;
        body.velocity.set(
          (Math.random() - 0.5) * 10,
          15 + Math.random() * 4,
          (Math.random() - 0.5) * 10
        );
        body.angularVelocity.set(
          (Math.random() - 0.5) * 50,
          (Math.random() - 0.5) * 50,
          (Math.random() - 0.5) * 50
        );
        body.wakeUp();
      });
      tossActive = true;
      rollStartTime = performance.now();
      stableFrames = 0;
    };
    blastExpelliarmusRef.current = blastExpelliarmus;

    // --- みちづれ (Destiny Bond) Hop to Hifumi (1-2-3) ---
    let isDestinyHopping = false;
    let destinyHopStartTime = 0;
    let destinyTargetQs: THREE.Quaternion[] = [];
    let destinyCallback: (() => void) | null = null;

    const startDestinyBondHop = (onDone?: () => void) => {
      if (diceBodies.length < 3) return;
      isDestinyHopping = true;
      destinyHopStartTime = performance.now();
      destinyCallback = onDone || null;

      soundManager.playDestinyBondHop();

      // Face vectors in local coordinate space:
      // Face 1: (1, 0, 0)
      // Face 2: (0, 1, 0)
      // Face 3: (0, 0, 1)
      const faceDirs = [
        new THREE.Vector3(1, 0, 0), // Face 1
        new THREE.Vector3(0, 1, 0), // Face 2
        new THREE.Vector3(0, 0, 1), // Face 3
      ];

      destinyTargetQs = faceDirs.map((dir) => {
        const baseQ = new THREE.Quaternion().setFromUnitVectors(dir, new THREE.Vector3(0, 1, 0));
        // Add random yaw around Y axis so dice have a natural varied resting angle
        const yaw = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          (Math.random() - 0.5) * 1.4
        );
        return yaw.multiply(baseQ);
      });

      // Jump impulse for dice 0, 1, 2
      for (let i = 0; i < 3; i++) {
        const b = diceBodies[i];
        b.wakeUp();
        b.linearDamping = 0.05;
        b.angularDamping = 0.05;

        const jumpY = 6.2 + Math.random() * 1.4;
        const jumpX = (Math.random() - 0.5) * 1.6;
        const jumpZ = (Math.random() - 0.5) * 1.6;
        b.velocity.set(jumpX, jumpY, jumpZ);

        const spin = 14;
        b.angularVelocity.set(
          (Math.random() - 0.5) * spin,
          (Math.random() - 0.5) * spin,
          (Math.random() - 0.5) * spin
        );
      }
    };
    destinyBondHopRef.current = startDestinyBondHop;

    // --- Animation & Physics Loop ---
    let animationFrameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          animationFrameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          animationFrameId = window.setTimeout(cb, 80);
        }
      };
      animationFrameId = window.setTimeout(poll, 5);
    }

    let prevBusy = false;

    const animate = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      world.step(1 / 60, dt, 3);

      let allSettled = true;

      // Update dice
      for (let i = 0; i < diceBodies.length; i++) {
        const body = diceBodies[i];
        const mesh = diceMeshes[i];

        const isRerolled = rerollIndicesRef.current === null || rerollIndicesRef.current.includes(i);
        const isShonben = isRerolled && shonbenIndicesRef.current.includes(i);

        if (isShonben) {
          // If homerun die is out of bounds, let it fly away
          mesh.position.copy(body.position as unknown as THREE.Vector3);
          mesh.quaternion.copy(body.quaternion as unknown as THREE.Quaternion);
          continue;
        }

        // Kept dice: extra boundary safety to keep them strictly in-bounds
        if (!isRerolled) {
          body.position.x = Math.max(-boundX + 0.6, Math.min(boundX - 0.6, body.position.x));
          body.position.z = Math.max(-boundZ + 0.6, Math.min(boundZ - 0.6, body.position.z));
        } else {
          if (Math.abs(body.position.x) > boundX) {
            body.position.x = Math.sign(body.position.x) * boundX;
            body.velocity.x *= -0.5;
          }
          if (Math.abs(body.position.z) > boundZ) {
            body.position.z = Math.sign(body.position.z) * boundZ;
            body.velocity.z *= -0.5;
          }
        }

        if (body.position.y < dieSize / 2) {
          body.position.y = dieSize / 2;
          body.velocity.y = Math.max(0, body.velocity.y);
        }

        mesh.position.copy(body.position as unknown as THREE.Vector3);
        mesh.quaternion.copy(body.quaternion as unknown as THREE.Quaternion);

        const vLen = body.velocity.length();
        const wLen = body.angularVelocity.length();
        if (vLen > 0.08 || wLen > 0.12) {
          allSettled = false;
        }
      }

      // Update obstacle cubes & check 爆発四散大豆加工製品豆腐
      for (let i = obstacleItems.length - 1; i >= 0; i--) {
        const item = obstacleItems[i];
        const obody = item.body;
        const omesh = item.mesh;

        if (Math.abs(obody.position.x) > boundX) {
          obody.position.x = Math.sign(obody.position.x) * boundX;
          obody.velocity.x *= -0.5;
        }
        if (Math.abs(obody.position.z) > boundZ) {
          obody.position.z = Math.sign(obody.position.z) * boundZ;
          obody.velocity.z *= -0.5;
        }
        omesh.position.copy(obody.position as unknown as THREE.Vector3);
        omesh.quaternion.copy(obody.quaternion as unknown as THREE.Quaternion);

        // Check if obstacle cube has settled - permissive velocity + timeout fallback
        const ovLen = obody.velocity.length();
        const owLen = obody.angularVelocity.length();
        const oElapsed = now - item.spawnTime;
        if (
          ovLen > 0.15 ||
          owLen > 0.2 ||
          (!item.hasExploded && tofuExplosionChanceRef.current > 0 && oElapsed < 1900)
        ) {
          allSettled = false;
        }

        if ((ovLen < 0.35 && owLen < 0.45 && oElapsed > 700) || oElapsed > 1800) {
          item.settleFrames++;
        } else {
          item.settleFrames = 0;
        }

        // If settled and hasn't exploded yet, test explosion chance
        if (item.settleFrames >= 6 && !item.hasExploded && oElapsed > 800) {
          item.hasExploded = true;
          const explodeChance = tofuExplosionChanceRef.current;
          if (explodeChance > 0 && Math.random() < explodeChance) {
            triggerTofuExplosion(item);
          }
        }
      }

      // Update explosion shockwave rings
      if (shockwaveItems.length > 0) {
        allSettled = false;
      }
      for (let i = shockwaveItems.length - 1; i >= 0; i--) {
        const sw = shockwaveItems[i];
        const elapsed = now - sw.startTime;
        if (elapsed > 450) {
          scene.remove(sw.mesh);
          sw.mesh.geometry.dispose();
          (sw.mesh.material as THREE.Material).dispose();
          shockwaveItems.splice(i, 1);
        } else {
          const progress = elapsed / 450;
          const scale = 1 + progress * 8.5;
          sw.mesh.scale.set(scale, scale, 1);
          (sw.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - progress);
        }
      }

      // Handle spontaneous destiny bond hop
      if (isDestinyHopping) {
        allSettled = false;
        const hopElapsed = now - destinyHopStartTime;
        curseLight.intensity = Math.max(0, 5.0 * (1 - hopElapsed / 750));

        // When dice reach apex and descend (elapsed > 180ms), guide rotation towards face 1, 2, 3
        if (hopElapsed > 180) {
          for (let i = 0; i < Math.min(3, diceBodies.length); i++) {
            const b = diceBodies[i];
            const targetQ = destinyTargetQs[i];
            if (targetQ) {
              const currentQ = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
              currentQ.slerp(targetQ, 0.22);
              b.quaternion.set(currentQ.x, currentQ.y, currentQ.z, currentQ.w);
              b.angularVelocity.scale(0.85, b.angularVelocity);
            }
          }
        }

        // When firmly settled (elapsed > 720ms)
        if (hopElapsed > 720) {
          isDestinyHopping = false;
          curseLight.intensity = 0;
          for (let i = 0; i < Math.min(3, diceBodies.length); i++) {
            const b = diceBodies[i];
            const targetQ = destinyTargetQs[i];
            if (targetQ) {
              b.position.y = dieSize / 2;
              b.velocity.set(0, 0, 0);
              b.angularVelocity.set(0, 0, 0);
              b.linearDamping = 0.85;
              b.angularDamping = 0.85;
              b.quaternion.set(targetQ.x, targetQ.y, targetQ.z, targetQ.w);
              diceMeshes[i].position.copy(b.position as unknown as THREE.Vector3);
              diceMeshes[i].quaternion.copy(targetQ);
            }
          }
          soundManager.playDiceImpact(0.8);

          if (destinyCallback) {
            const cb = destinyCallback;
            destinyCallback = null;
            cb();
          }
        }
      }

      if (tossActive && !isDestinyHopping) {
        const elapsed = now - rollStartTime;
        if (allSettled && elapsed > 1000) {
          stableFrames++;
        } else {
          stableFrames = 0;
        }

        if (stableFrames >= 12 || elapsed > 3400) {
          tossActive = false;
          isSettling = true;

          // Strictly dampen resting dice so Cannon has zero micro-drift!
          diceBodies.forEach((b) => {
            b.linearDamping = 0.85;
            b.angularDamping = 0.85;
            b.velocity.set(0, 0, 0);
            b.angularVelocity.set(0, 0, 0);
          });

          const rolledValues = diceMeshes.map((mesh, i) => {
            if (i < riggedDiceValuesRef.current.length) {
              return riggedDiceValuesRef.current[i];
            }
            return getTopFace(mesh.quaternion);
          });
          onRollCompleteRef.current(rolledValues);
        }
      }

      // Check if any dice are actively flying in the air (e.g. from explosion, toss, or homerun)
      let anyDieFlying = false;
      if (!tossActive && !isDestinyHopping) {
        for (let i = 0; i < diceBodies.length; i++) {
          const b = diceBodies[i];
          if (b.velocity.length() > 0.35 || b.angularVelocity.length() > 0.5) {
            anyDieFlying = true;
            break;
          }
        }
      }

      // Report real-time moving / unsettled state (blocks round advance during physics action)
      const isCurrentlyMoving = tossActive || isDestinyHopping || anyDieFlying;
      if (isCurrentlyMoving !== prevBusy) {
        prevBusy = isCurrentlyMoving;
        onMovingChangeRef.current?.(isCurrentlyMoving);
      }

      if (hasLimitedDiceRef.current) {
        sparklePoints.visible = true;
        const style = limitedDiceStyleRef.current;

        // 1. Surface Shimmer Aura (サイコロの表面に煌めくオーラ)
        for (let i = 0; i < diceSurfaceShimmers.length; i++) {
          const shimmer = diceSurfaceShimmers[i];
          shimmer.visible = true;
          const shimmerMat = shimmer.material as THREE.MeshBasicMaterial;

          if (style === 0) {
            shimmerMat.color.setHex(0xfbbf24);
            shimmerMat.opacity = 0.28 + 0.12 * Math.sin(now * 0.006 + i);
          } else if (style === 1) {
            shimmerMat.color.setHex(0xc084fc);
            shimmerMat.opacity = 0.30 + 0.12 * Math.sin(now * 0.007 + i);
          } else {
            const prismHue = ((now * 0.0003) + (i / Math.max(1, diceSurfaceShimmers.length))) % 1;
            shimmerMat.color.setHSL(prismHue, 1.0, 0.6);
            shimmerMat.opacity = 0.32 + 0.12 * Math.sin(now * 0.006 + i);
          }
        }

        // Hidden Synergy: Soft ethereal breathing pip luminescence ("目がぽわーっと光る")
        if (hasCoolDiceRef.current) {
          const pipPulse = 1.35 + 0.45 * Math.sin(now * 0.0032);
          for (let i = 0; i < diceMeshes.length; i++) {
            const m = diceMeshes[i].material;
            if (Array.isArray(m)) {
              for (let j = 0; j < m.length; j++) {
                const mat = m[j] as THREE.MeshStandardMaterial;
                if (mat.emissiveMap) {
                  mat.emissiveIntensity = pipPulse;
                }
              }
            } else {
              const mat = m as THREE.MeshStandardMaterial;
              if (mat.emissiveMap) {
                mat.emissiveIntensity = pipPulse;
              }
            }
          }
        }

        // 2. Trajectory Dispersal Stars (星のエフェクトが軌道上に散らばって消える)
        const posAttr = sparkleGeo.getAttribute('position') as THREE.BufferAttribute;
        const colAttr = sparkleGeo.getAttribute('color') as THREE.BufferAttribute;
        const positions = posAttr.array as Float32Array;
        const colors = colAttr.array as Float32Array;
        const numDice = Math.max(1, diceMeshes.length);
        const dtSeconds = dt / 1000;

        for (let i = 0; i < sparkleCount; i++) {
          const p = starParticles[i];
          const dieIdx = p.dieIndex % numDice;
          const targetDie = diceMeshes[dieIdx];
          const targetBody = diceBodies[dieIdx];
          if (!targetDie) continue;

          p.life += dt / p.maxLife;

          if (p.life >= 1.0) {
            p.life = 0;
            p.maxLife = 500 + Math.random() * 450;
            p.x = targetDie.position.x + (Math.random() - 0.5) * 0.45;
            p.y = targetDie.position.y + (Math.random() - 0.5) * 0.45;
            p.z = targetDie.position.z + (Math.random() - 0.5) * 0.45;

            const isMoving = targetBody && targetBody.velocity.length() > 0.25;
            if (isMoving) {
              p.vx = -targetBody.velocity.x * 0.22 + (Math.random() - 0.5) * 1.5;
              p.vy = 0.6 + Math.random() * 1.2;
              p.vz = -targetBody.velocity.z * 0.22 + (Math.random() - 0.5) * 1.5;
            } else {
              const angle = Math.random() * Math.PI * 2;
              const spd = 0.4 + Math.random() * 0.8;
              p.vx = Math.cos(angle) * spd;
              p.vy = 0.4 + Math.random() * 0.7;
              p.vz = Math.sin(angle) * spd;
            }
          } else {
            p.x += p.vx * dtSeconds;
            p.y += p.vy * dtSeconds;
            p.z += p.vz * dtSeconds;
          }

          positions[i * 3 + 0] = p.x;
          positions[i * 3 + 1] = p.y;
          positions[i * 3 + 2] = p.z;

          // Fade out to zero as life -> 1.0 (散らばって消える)
          const fade = Math.max(0, 1.0 - p.life);
          const twinkle = 0.6 + 0.4 * Math.sin(p.life * Math.PI * 4 + i);
          const bright = fade * twinkle;

          if (style === 0) {
            colors[i * 3 + 0] = 1.0 * bright;
            colors[i * 3 + 1] = 0.84 * bright;
            colors[i * 3 + 2] = 0.22 * bright;
          } else if (style === 1) {
            const isMagenta = i % 2 === 0;
            if (isMagenta) {
              colors[i * 3 + 0] = 1.0 * bright;
              colors[i * 3 + 1] = 0.2 * bright;
              colors[i * 3 + 2] = 0.9 * bright;
            } else {
              colors[i * 3 + 0] = 0.6 * bright;
              colors[i * 3 + 1] = 0.25 * bright;
              colors[i * 3 + 2] = 1.0 * bright;
            }
          } else {
            const hue = ((now * 0.0003) + (i / sparkleCount) + p.life * 0.3) % 1;
            const c = new THREE.Color().setHSL(hue, 1.0, 0.65 * bright);
            colors[i * 3 + 0] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
          }
        }

        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;

        // 3. Aura Light Follows Dice Centroid Directly
        let sumX = 0, sumY = 0, sumZ = 0;
        for (let i = 0; i < diceMeshes.length; i++) {
          sumX += diceMeshes[i].position.x;
          sumY += diceMeshes[i].position.y;
          sumZ += diceMeshes[i].position.z;
        }
        const cnt = Math.max(1, diceMeshes.length);
        auraLight.position.set(sumX / cnt, sumY / cnt + 1.2, sumZ / cnt);

        if (style === 0) {
          auraLight.color.setHex(0xfbbf24);
          auraLight.intensity = 4.5 + Math.sin(now * 0.005) * 1.0;
        } else if (style === 1) {
          auraLight.color.setHex(0xc084fc);
          auraLight.intensity = 4.8 + Math.sin(now * 0.006) * 1.0;
        } else {
          const prismHue = (now * 0.0003) % 1;
          auraLight.color.setHSL(prismHue, 0.95, 0.65);
          auraLight.intensity = 4.5 + Math.sin(now * 0.007) * 1.0;
        }
      } else {
        sparklePoints.visible = false;
        diceSurfaceShimmers.forEach((shimmer) => {
          shimmer.visible = false;
        });
        auraLight.intensity = 0;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    if (isSoftwareGl) {
      afterDraw(animate);
    } else {
      animationFrameId = requestAnimationFrame(animate);
    }

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (isSoftwareGl) {
        clearTimeout(animationFrameId);
      } else {
        cancelAnimationFrame(animationFrameId);
      }
      renderer.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      sparkleGeo.dispose();
      sparkleMat.dispose();
      dieGeo.dispose();
      normalDiceMaterials.forEach((m) => m.dispose());
      obstacleItems.forEach((item) => {
        item.mesh.geometry.dispose();
        if (Array.isArray(item.mesh.material)) {
          item.mesh.material.forEach((m) => m.dispose());
        } else {
          item.mesh.material.dispose();
        }
      });
      diceSurfaceShimmers.forEach((shimmer) => {
        shimmer.geometry.dispose();
        (shimmer.material as THREE.Material).dispose();
      });
      onMovingChangeRef.current?.(false);
      shockwaveItems.forEach((sw) => {
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
      });
      diceMeshesRef.current = [];
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [theme, diceCount]);

  // Dynamically update materials without recreating the Three.js scene or Cannon world
  useEffect(() => {
    if (diceMeshesRef.current.length === 0) return;
    const glowPips = Boolean(hasCoolDice && hasLimitedDice);
    diceMeshesRef.current.forEach((mesh, i) => {
      const isBlinded = blindedIndices.includes(i);
      const isRigged = i < riggedDiceValues.length;
      const riggedVal = isRigged ? riggedDiceValues[i] : null;

      if (isBlinded) {
        mesh.material = blackDiceMaterialRef.current;
      } else if (isRigged && riggedVal !== null) {
        mesh.material = hasCoolDice
          ? createCoolRiggedDiceMaterials(riggedVal, coolDiceStyle, glowPips)
          : createRiggedDiceMaterials(riggedVal);
      } else {
        mesh.material = hasCoolDice
          ? createCoolDiceMaterials(coolDiceStyle, glowPips)
          : normalDiceMaterialsRef.current;
      }
    });
  }, [blindedIndices, JSON.stringify(riggedDiceValues), hasCoolDice, coolDiceStyle, hasLimitedDice]);

  // Handle toss triggers
  const prevTriggerRef = useRef(rollTrigger);
  useEffect(() => {
    if (rollTrigger > 0 && rollTrigger !== prevTriggerRef.current) {
      if (tossFunctionRef.current) {
        tossFunctionRef.current(rerollIndicesRef.current);
      }
    }
    prevTriggerRef.current = rollTrigger;
  }, [rollTrigger]);

  // Clear obstacle cubes and extra homerun dice when round changes or when obstacleTrigger resets to 0
  const prevRoundRef = useRef(roundNumber);
  useEffect(() => {
    if (roundNumber !== prevRoundRef.current) {
      prevRoundRef.current = roundNumber;
      if (clearObstaclesRef.current) {
        clearObstaclesRef.current();
      }
      if (clearHomerunDiceRef.current) {
        clearHomerunDiceRef.current();
      }
    }
  }, [roundNumber]);

  useEffect(() => {
    if (obstacleTrigger === 0 && clearObstaclesRef.current) {
      clearObstaclesRef.current();
    }
  }, [obstacleTrigger]);

  // Handle homerun ball drop from opponent side
  const prevHomerunRef = useRef(homerunBallTrigger);
  useEffect(() => {
    if (homerunBallTrigger > 0 && homerunBallTrigger !== prevHomerunRef.current) {
      if (dropHomerunBallRef.current) {
        dropHomerunBallRef.current();
      }
    }
    prevHomerunRef.current = homerunBallTrigger;
  }, [homerunBallTrigger]);

  // Handle obstacle cube drop (fix: always update prevObstacleRef.current so reset to 0 doesn't cause stale skips)
  const prevObstacleRef = useRef(obstacleTrigger);
  useEffect(() => {
    if (obstacleTrigger > 0 && obstacleTrigger !== prevObstacleRef.current) {
      if (dropObstacleCubeRef.current) {
        dropObstacleCubeRef.current();
      }
    }
    prevObstacleRef.current = obstacleTrigger;
  }, [obstacleTrigger]);

  // Handle expelliarmus blast
  const prevExpelliarmusRef = useRef(expelliarmusTrigger);
  useEffect(() => {
    if (expelliarmusTrigger > 0 && expelliarmusTrigger !== prevExpelliarmusRef.current) {
      if (blastExpelliarmusRef.current) {
        blastExpelliarmusRef.current();
      }
    }
    prevExpelliarmusRef.current = expelliarmusTrigger;
  }, [expelliarmusTrigger]);

  // Handle みちづれ (Destiny Bond) spontaneous hop trigger
  const prevDestinyBondRef = useRef(destinyBondTrigger);
  useEffect(() => {
    if (destinyBondTrigger > 0 && destinyBondTrigger !== prevDestinyBondRef.current) {
      if (destinyBondHopRef.current) {
        destinyBondHopRef.current();
      }
    }
    prevDestinyBondRef.current = destinyBondTrigger;
  }, [destinyBondTrigger]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full cursor-pointer select-none overflow-hidden touch-none"
      onClick={() => {
        if (canRoll && !isRolling && onBowlClick) {
          onBowlClick();
        }
      }}
      title={canRoll && !isRolling ? 'クリック / タップで振る' : ''}
    />
  );
};
