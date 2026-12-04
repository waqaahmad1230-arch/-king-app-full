import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CUBE200_COLOR_ORDER,
  CUBE200_LANE_MOVE_HALF_SPAN,
  CUBE200_PALETTE,
  CUBE200_SLOT_COUNT,
  CUBE200_SLOT_LANES_X,
  CUBE200_TARGET_BASE_Y,
  CUBE200_TARGET_CENTER_Z,
  CUBE200_TURRET_Y,
  CUBE200_TURRET_Z,
  CUBE200_VOXEL_SIZE,
  CUBE200_VOXEL_STEP,
  getSlotLanesForLevel,
} from '../config/cube200Config';
import {
  Cube200ActiveSlot,
  Cube200ColorId,
  Cube200ShotEvent,
  Cube200TargetCell,
} from '../types';

interface VoxelMeshEntry {
  group: THREE.Group;
  outerMesh: THREE.Mesh;
  wireEdge: THREE.LineSegments;
  innerMesh: THREE.Mesh | null;
  lastLayerIdx: number;
  flashTimer: number;
}

interface TurretVisual {
  slotRoot: THREE.Group; // Fixed at (laneCenterX, CUBE200_TURRET_Y, CUBE200_TURRET_Z)
  trackRailMesh: THREE.Mesh;
  cannonMover: THREE.Group; // Moves horizontally inside [-LANE_MOVE_HALF_SPAN, +LANE_MOVE_HALF_SPAN]
  bodyMesh: THREE.Mesh;
  aimHeadGroup: THREE.Group; // Rotates smoothly toward tracked target
  barrelGroup: THREE.Group; // Slides back for recoil animation
  laneBeam: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial;
  trimMat: THREE.MeshStandardMaterial;
  beamMat: THREE.MeshBasicMaterial;
  targetLocalX: number;
  targetAimYaw: number;
  recoilAmount: number;
  enterPopScale: number;
  wasOccupied: boolean;
}

interface LaserBolt {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  progress: number;
  duration: number;
}

interface PooledShard {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
}

interface PooledShardBurst {
  shards: PooledShard[];
  mat: THREE.MeshStandardMaterial;
  age: number;
  active: boolean;
}

const MAX_ACTIVE_BURSTS = 8;
const SHARDS_PER_BURST = 6;
const _tmpScale = new THREE.Vector3(1, 1, 1);

export class Cube200Scene {
  private container: HTMLDivElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private targetPivot!: THREE.Group;
  private voxelMap = new Map<string, VoxelMeshEntry>();
  private turrets: TurretVisual[] = [];
  private bolts: LaserBolt[] = [];
  private burstPool: PooledShardBurst[] = [];
  private burstCursor = 0;

  private sharedCubeGeo!: THREE.BoxGeometry;
  private sharedEdgeGeo!: THREE.EdgesGeometry;
  private sharedInnerGeo!: THREE.BoxGeometry;
  private sharedShardGeo!: THREE.BoxGeometry;
  private sharedBoltGeo!: THREE.CapsuleGeometry;

  private sharedTrackGeo!: THREE.CapsuleGeometry;
  private sharedChassisGeo!: THREE.CylinderGeometry;
  private sharedTrimRingGeo!: THREE.TorusGeometry;
  private sharedBodyGeo!: THREE.SphereGeometry;
  private sharedHeadDomeGeo!: THREE.SphereGeometry;
  private sharedVisorGeo!: THREE.CapsuleGeometry;
  private sharedBarrelGeo!: THREE.CylinderGeometry;
  private sharedMuzzleRingGeo!: THREE.TorusGeometry;
  private sharedBeamGeo!: THREE.BoxGeometry;

  private materialsByColor = new Map<Cube200ColorId, THREE.MeshStandardMaterial>();
  private boltMaterialsByColor = new Map<Cube200ColorId, THREE.MeshBasicMaterial>();
  private edgeMat!: THREE.LineBasicMaterial;
  private trackRailMat!: THREE.MeshStandardMaterial;
  private darkToyMetalMat!: THREE.MeshStandardMaterial;
  private sharedDisposables: Array<{ dispose: () => void }> = [];

  private minVoxelY = 0;
  private footprintSpanX = 4.2;
  private footprintSpanY = 3.2;
  private lastBoundsKey = '';
  private lastVoxelsVersionKey = '';

  private animFrameId: number | null = null;
  private isDisposed = false;
  private contextLostCallback?: () => void;

  constructor(container: HTMLDivElement, onContextLost?: () => void) {
    this.container = container;
    this.contextLostCallback = onContextLost;
    this.initScene();
    this.initLights();
    this.initSharedAssets();
    this.initTurrets();
    this.initBurstPool();
    this.bindEvents();
    this.startLoop();
  }

  private detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
    if (!gl) return false;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rawRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      return /SwiftShader|llvmpipe|Microsoft Basic Render|Software/i.test(rawRenderer);
    } catch {
      return false;
    }
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050811);
    this.scene.fog = new THREE.FogExp2(0x050811, 0.014);

    const width = this.container.clientWidth || 380;
    const height = this.container.clientHeight || 380;

    this.camera = new THREE.PerspectiveCamera(44, width / Math.max(1, height), 0.1, 100);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });

    const isSoftwareGl = this.detectSoftwareGl(this.renderer.getContext());
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Anchor targetPivot strictly at shared world coordinates matching physics simulation (NO pedestal or goal plate)
    this.targetPivot = new THREE.Group();
    this.targetPivot.position.set(0, CUBE200_TARGET_BASE_Y, CUBE200_TARGET_CENTER_Z);
    this.scene.add(this.targetPivot);

    this.updateCameraForAspect(width, height);
  }

  private initLights(): void {
    const hemi = new THREE.HemisphereLight(0xfff1c9, 0x0b1730, 1.18);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffaec, 1.9);
    key.position.set(5, 10, 8);
    key.castShadow = true;
    key.shadow.mapSize.width = 512;
    key.shadow.mapSize.height = 512;
    this.scene.add(key);

    const cyanRim = new THREE.DirectionalLight(0x22d3ee, 1.05);
    cyanRim.position.set(-6, 4, -5);
    this.scene.add(cyanRim);

    const goldRim = new THREE.DirectionalLight(0xfbbf24, 0.72);
    goldRim.position.set(5, -2, 6);
    this.scene.add(goldRim);
  }

  private initSharedAssets(): void {
    this.sharedCubeGeo = new THREE.BoxGeometry(
      CUBE200_VOXEL_SIZE,
      CUBE200_VOXEL_SIZE,
      CUBE200_VOXEL_SIZE
    );
    this.sharedEdgeGeo = new THREE.EdgesGeometry(this.sharedCubeGeo);
    this.sharedInnerGeo = new THREE.BoxGeometry(
      CUBE200_VOXEL_SIZE * 0.44,
      CUBE200_VOXEL_SIZE * 0.44,
      CUBE200_VOXEL_SIZE * 0.44
    );
    this.sharedShardGeo = new THREE.BoxGeometry(0.065, 0.065, 0.065);
    this.sharedBoltGeo = new THREE.CapsuleGeometry(0.042, 0.16, 4, 10);
    this.sharedBoltGeo.rotateX(Math.PI / 2);

    // Compact cartoon mini-cannon composite geometries sized cleanly inside 0.58 lane spacing
    const railLength = CUBE200_LANE_MOVE_HALF_SPAN * 2 + 0.06;
    this.sharedTrackGeo = new THREE.CapsuleGeometry(0.036, railLength, 6, 12);
    this.sharedTrackGeo.rotateZ(Math.PI / 2);

    this.sharedChassisGeo = new THREE.CylinderGeometry(0.115, 0.13, 0.055, 24);
    this.sharedTrimRingGeo = new THREE.TorusGeometry(0.115, 0.015, 10, 24);
    this.sharedTrimRingGeo.rotateX(Math.PI / 2);

    this.sharedBodyGeo = new THREE.SphereGeometry(0.11, 24, 18);
    this.sharedHeadDomeGeo = new THREE.SphereGeometry(0.072, 20, 14);
    this.sharedVisorGeo = new THREE.CapsuleGeometry(0.014, 0.044, 4, 10);
    this.sharedVisorGeo.rotateZ(Math.PI / 2);

    this.sharedBarrelGeo = new THREE.CylinderGeometry(0.036, 0.05, 0.145, 20);
    this.sharedBarrelGeo.rotateX(Math.PI / 2);
    this.sharedMuzzleRingGeo = new THREE.TorusGeometry(0.04, 0.012, 10, 20);

    this.sharedBeamGeo = new THREE.BoxGeometry(0.024, 0.016, 4.2);

    this.edgeMat = new THREE.LineBasicMaterial({
      color: 0x090d16,
      transparent: true,
      opacity: 0.78,
    });
    this.trackRailMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      roughness: 0.45,
      metalness: 0.65,
    });
    this.darkToyMetalMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.22,
      metalness: 0.78,
    });

    for (const colorId of CUBE200_COLOR_ORDER) {
      const def = CUBE200_PALETTE[colorId];
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(def.hex),
        emissive: new THREE.Color(def.emissiveHex),
        emissiveIntensity: 0.16,
        roughness: 0.34,
        metalness: 0.14,
      });
      const boltMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(def.hex),
      });
      this.materialsByColor.set(colorId, mat);
      this.boltMaterialsByColor.set(colorId, boltMat);
      this.sharedDisposables.push(mat, boltMat);
    }

    this.sharedDisposables.push(
      this.sharedCubeGeo,
      this.sharedEdgeGeo,
      this.sharedInnerGeo,
      this.sharedShardGeo,
      this.sharedBoltGeo,
      this.sharedTrackGeo,
      this.sharedChassisGeo,
      this.sharedTrimRingGeo,
      this.sharedBodyGeo,
      this.sharedHeadDomeGeo,
      this.sharedVisorGeo,
      this.sharedBarrelGeo,
      this.sharedMuzzleRingGeo,
      this.sharedBeamGeo,
      this.edgeMat,
      this.trackRailMat,
      this.darkToyMetalMat
    );
  }

  private initTurrets(): void {
    for (let i = 0; i < CUBE200_SLOT_COUNT; i++) {
      const laneX = CUBE200_SLOT_LANES_X[i];
      const slotRoot = new THREE.Group();
      slotRoot.position.set(laneX, CUBE200_TURRET_Y, CUBE200_TURRET_Z);

      const trackRailMesh = new THREE.Mesh(this.sharedTrackGeo, this.trackRailMat);
      trackRailMesh.position.set(0, -0.14, 0);
      slotRoot.add(trackRailMesh);

      const cannonMover = new THREE.Group();
      cannonMover.visible = false;
      slotRoot.add(cannonMover);

      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: 0x334155,
        emissive: 0x000000,
        emissiveIntensity: 0.2,
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
      });

      const trimMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.2,
        metalness: 0.8,
      });

      const chassisMesh = new THREE.Mesh(this.sharedChassisGeo, this.darkToyMetalMat);
      chassisMesh.position.set(0, -0.055, 0);
      cannonMover.add(chassisMesh);

      const collarMesh = new THREE.Mesh(this.sharedTrimRingGeo, trimMat);
      collarMesh.position.set(0, -0.015, 0);
      cannonMover.add(collarMesh);

      const bodyMesh = new THREE.Mesh(this.sharedBodyGeo, bodyMat);
      bodyMesh.position.set(0, 0.065, 0);
      bodyMesh.scale.set(1.06, 0.84, 1.06);
      cannonMover.add(bodyMesh);

      const aimHeadGroup = new THREE.Group();
      aimHeadGroup.position.set(0, 0.15, 0);
      cannonMover.add(aimHeadGroup);

      const headDomeMesh = new THREE.Mesh(this.sharedHeadDomeGeo, bodyMat);
      headDomeMesh.scale.set(1.0, 0.85, 1.0);
      aimHeadGroup.add(headDomeMesh);

      const visorMesh = new THREE.Mesh(this.sharedVisorGeo, this.darkToyMetalMat);
      visorMesh.position.set(0, 0.012, -0.068);
      aimHeadGroup.add(visorMesh);

      const barrelGroup = new THREE.Group();
      barrelGroup.position.set(0, 0.008, -0.095);
      aimHeadGroup.add(barrelGroup);

      const barrelTubeMesh = new THREE.Mesh(this.sharedBarrelGeo, this.darkToyMetalMat);
      barrelGroup.add(barrelTubeMesh);

      const muzzleRingMesh = new THREE.Mesh(this.sharedMuzzleRingGeo, bodyMat);
      muzzleRingMesh.position.set(0, 0, -0.076);
      barrelGroup.add(muzzleRingMesh);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.16,
      });
      const laneBeam = new THREE.Mesh(this.sharedBeamGeo, beamMat);
      laneBeam.position.set(0, 0.008, -2.2);
      laneBeam.visible = false;
      aimHeadGroup.add(laneBeam);

      this.scene.add(slotRoot);
      this.turrets.push({
        slotRoot,
        trackRailMesh,
        cannonMover,
        bodyMesh,
        aimHeadGroup,
        barrelGroup,
        laneBeam,
        bodyMat,
        trimMat,
        beamMat,
        targetLocalX: 0,
        targetAimYaw: 0,
        recoilAmount: 0,
        enterPopScale: 0.65,
        wasOccupied: false,
      });
    }
  }

  private initBurstPool(): void {
    for (let i = 0; i < MAX_ACTIVE_BURSTS; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x111111,
        emissiveIntensity: 0.25,
        roughness: 0.28,
        metalness: 0.12,
      });
      const shards: PooledShard[] = [];
      for (let s = 0; s < SHARDS_PER_BURST; s++) {
        const mesh = new THREE.Mesh(this.sharedShardGeo, mat);
        mesh.visible = false;
        this.scene.add(mesh);
        shards.push({ mesh, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0 });
      }
      this.burstPool.push({
        shards,
        mat,
        age: 0,
        active: false,
      });
    }
  }

  private updateCameraForAspect(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalf = Math.tan(vFovRad / 2);
    const safeAspect = Math.max(0.56, aspect);

    const targetReqWidth = Math.max(2.5, this.footprintSpanX + 0.85);
    const distFromTargetForW = targetReqWidth / (2 * tanHalf * safeAspect);
    const zForTargetW = CUBE200_TARGET_CENTER_Z + distFromTargetForW;

    const turretHalfSpan = 1.16 + CUBE200_LANE_MOVE_HALF_SPAN + 0.22;
    const distFromTurretForW = (turretHalfSpan * 2) / (2 * tanHalf * safeAspect);
    const zForTurretW = CUBE200_TURRET_Z + distFromTurretForW;

    const reqHeight = Math.max(4.6, this.footprintSpanY + 2.75);
    const distForH = reqHeight / (2 * tanHalf);
    const zForH = 0.65 + distForH;

    const zDist = Math.max(8.6, zForTargetW, zForTurretW, zForH);

    this.camera.position.set(0, 3.65, zDist);
    this.camera.lookAt(0, 0.08, 1.05);
    this.camera.updateProjectionMatrix();
  }

  public syncState(
    voxels: Cube200TargetCell[],
    slots: (Cube200ActiveSlot | null)[],
    targetYawRad: number,
    targetOffsetX: number,
    targetOffsetY = CUBE200_TARGET_BASE_Y,
    level = 1
  ): void {
    if (this.isDisposed) return;

    this.targetPivot.rotation.y = targetYawRad;
    this.targetPivot.position.set(targetOffsetX, targetOffsetY, CUBE200_TARGET_CENTER_Z);

    if (voxels.length > 0) {
      const firstId = voxels[0]?.id || '';
      const lastId = voxels[voxels.length - 1]?.id || '';
      const boundsKey = `${voxels.length}_${firstId}_${lastId}`;
      if (boundsKey !== this.lastBoundsKey) {
        this.lastBoundsKey = boundsKey;
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const v of voxels) {
          if (v.gx < minX) minX = v.gx;
          if (v.gx > maxX) maxX = v.gx;
          if (v.gy < minY) minY = v.gy;
          if (v.gy > maxY) maxY = v.gy;
        }
        this.minVoxelY = minY;
        this.footprintSpanX = Math.max(2.6, (maxX - minX + 1) * CUBE200_VOXEL_STEP);
        this.footprintSpanY = Math.max(1.9, (maxY - minY + 1) * CUBE200_VOXEL_STEP);
        this.updateCameraForAspect(
          this.container.clientWidth || 380,
          this.container.clientHeight || 380
        );
      }
    }

    let aliveHash = 0;
    for (let i = 0; i < voxels.length; i++) {
      const c = voxels[i];
      if (!c.destroyed) {
        aliveHash += (i + 1) * (c.activeLayerIdx + 1);
      }
    }
    const versionKey = `${this.lastBoundsKey}_${aliveHash}`;
    if (versionKey !== this.lastVoxelsVersionKey) {
      this.lastVoxelsVersionKey = versionKey;
      const activeIds = new Set<string>();

      for (const cell of voxels) {
        if (cell.destroyed || cell.activeLayerIdx >= cell.layers.length) {
          const existing = this.voxelMap.get(cell.id);
          if (existing) {
            this.targetPivot.remove(existing.group);
            this.voxelMap.delete(cell.id);
          }
          continue;
        }

        activeIds.add(cell.id);
        const currentLayer = cell.layers[cell.activeLayerIdx];
        const nextLayer =
          cell.activeLayerIdx + 1 < cell.layers.length ? cell.layers[cell.activeLayerIdx + 1] : null;
        const remainingLayers = cell.layers.length - cell.activeLayerIdx;

        let entry = this.voxelMap.get(cell.id);
        if (!entry) {
          const group = new THREE.Group();
          const lx = cell.gx * CUBE200_VOXEL_STEP;
          const ly = (cell.gy - this.minVoxelY) * CUBE200_VOXEL_STEP;
          const lz = cell.gz * CUBE200_VOXEL_STEP;
          group.position.set(lx, ly, lz);

          const outerMat = this.materialsByColor.get(currentLayer.color)!;
          const outerMesh = new THREE.Mesh(this.sharedCubeGeo, outerMat);
          outerMesh.castShadow = true;
          outerMesh.receiveShadow = true;
          group.add(outerMesh);

          const wireEdge = new THREE.LineSegments(this.sharedEdgeGeo, this.edgeMat);
          group.add(wireEdge);

          let innerMesh: THREE.Mesh | null = null;
          if (remainingLayers > 1 && nextLayer) {
            const innerMat = this.materialsByColor.get(nextLayer.color)!;
            innerMesh = new THREE.Mesh(this.sharedInnerGeo, innerMat);
            innerMesh.position.set(0, CUBE200_VOXEL_SIZE * 0.36, 0);
            group.add(innerMesh);
          }

          this.targetPivot.add(group);
          entry = {
            group,
            outerMesh,
            wireEdge,
            innerMesh,
            lastLayerIdx: cell.activeLayerIdx,
            flashTimer: 0,
          };
          this.voxelMap.set(cell.id, entry);
        } else if (entry.lastLayerIdx !== cell.activeLayerIdx) {
          entry.lastLayerIdx = cell.activeLayerIdx;
          entry.outerMesh.material = this.materialsByColor.get(currentLayer.color)!;
          if (entry.innerMesh) {
            if (nextLayer) {
              entry.innerMesh.material = this.materialsByColor.get(nextLayer.color)!;
              entry.innerMesh.visible = true;
            } else {
              entry.innerMesh.visible = false;
            }
          }
          entry.flashTimer = 0.11;
        }
      }

      for (const [id, entry] of this.voxelMap.entries()) {
        if (!activeIds.has(id)) {
          this.targetPivot.remove(entry.group);
          this.voxelMap.delete(id);
        }
      }
    }

    const lanes = getSlotLanesForLevel(level);
    const activeCount = Math.min(5, level);

    for (let i = 0; i < CUBE200_SLOT_COUNT; i++) {
      const turret = this.turrets[i];
      const slot = slots[i];
      if (!turret) continue;

      turret.slotRoot.visible = i < activeCount;
      const laneCenterX = lanes[i] ?? CUBE200_SLOT_LANES_X[i] ?? 0;
      turret.slotRoot.position.x = laneCenterX;

      if (i >= activeCount || !slot) {
        turret.cannonMover.visible = false;
        turret.laneBeam.visible = false;
        turret.wasOccupied = false;
        turret.targetLocalX = 0;
        turret.targetAimYaw = 0;
        continue;
      }

      if (!turret.wasOccupied) {
        turret.wasOccupied = true;
        turret.enterPopScale = 0.35;
        turret.cannonMover.position.x = 0;
      }

      const desiredLocalX = THREE.MathUtils.clamp(
        (slot.currentX ?? laneCenterX) - laneCenterX,
        -CUBE200_LANE_MOVE_HALF_SPAN,
        CUBE200_LANE_MOVE_HALF_SPAN
      );
      turret.targetLocalX = desiredLocalX;
      turret.targetAimYaw = slot.aimYawRad ?? 0;

      const def = CUBE200_PALETTE[slot.color];
      turret.cannonMover.visible = true;
      turret.bodyMat.color.set(def.hex);
      turret.bodyMat.emissive.set(def.emissiveHex);
      turret.bodyMat.emissiveIntensity = slot.status === 'firing' ? 0.45 : 0.16;

      turret.laneBeam.visible = true;
      if (slot.status === 'blocked') {
        turret.beamMat.color.setHex(0xf43f5e);
        turret.beamMat.opacity = 0.24;
        turret.laneBeam.scale.z = 0.48;
        turret.laneBeam.position.z = -1.1;
      } else if (slot.status === 'firing') {
        turret.beamMat.color.set(def.hex);
        turret.beamMat.opacity = 0.55;
        turret.laneBeam.scale.z = 1.0;
        turret.laneBeam.position.z = -2.2;
      } else {
        turret.beamMat.color.set(def.hex);
        turret.beamMat.opacity = 0.12;
        turret.laneBeam.scale.z = 0.72;
        turret.laneBeam.position.z = -1.6;
      }
    }
  }

  public triggerShots(shots: Cube200ShotEvent[]): void {
    if (this.isDisposed || shots.length === 0) return;
    for (const shot of shots) {
      const def = CUBE200_PALETTE[shot.color];
      const turret = this.turrets[shot.slotIndex];
      if (turret) {
        turret.recoilAmount = 1.0;
      }

      const turretX = shot.sourceWorldX ?? CUBE200_SLOT_LANES_X[shot.slotIndex] ?? 0;
      const startPos = new THREE.Vector3(turretX, CUBE200_TURRET_Y + 0.16, CUBE200_TURRET_Z - 0.18);
      const endPos = new THREE.Vector3(
        shot.targetWorldX,
        shot.targetWorldY,
        shot.targetWorldZ
      );

      const mat = this.boltMaterialsByColor.get(shot.color)!;
      const mesh = new THREE.Mesh(this.sharedBoltGeo, mat);
      mesh.position.copy(startPos);
      mesh.lookAt(endPos);
      this.scene.add(mesh);

      this.bolts.push({
        mesh,
        startPos,
        endPos,
        progress: 0,
        duration: 0.11,
      });

      this.spawnPooledBurst(endPos, def.hex, shot.cellDestroyed);
    }
  }

  private spawnPooledBurst(pos: THREE.Vector3, hex: string, shattered: boolean): void {
    const b = this.burstPool[this.burstCursor];
    this.burstCursor = (this.burstCursor + 1) % this.burstPool.length;
    if (!b) return;

    const spread = shattered ? 3.2 : 2.1;
    b.mat.color.set(hex);
    b.mat.emissive.set(hex);
    b.mat.emissiveIntensity = 0.22;

    for (let i = 0; i < b.shards.length; i++) {
      const shard = b.shards[i];
      shard.mesh.position.set(pos.x, pos.y, pos.z);
      shard.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      shard.mesh.scale.setScalar(shattered ? 1.05 : 0.78);
      shard.mesh.visible = true;
      shard.vx = (Math.random() - 0.5) * spread;
      shard.vy = Math.random() * 2.4 + 0.6;
      shard.vz = (Math.random() - 0.5) * spread;
      shard.rx = (Math.random() - 0.5) * 14;
      shard.ry = (Math.random() - 0.5) * 14;
    }

    b.age = 0;
    b.active = true;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
  }

  private handleResize = (): void => {
    if (this.isDisposed) return;
    const width = this.container.clientWidth || 380;
    const height = this.container.clientHeight || 380;
    this.renderer.setSize(width, height);
    this.updateCameraForAspect(width, height);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.contextLostCallback?.();
  };

  private handleContextRestored = (): void => {
    if (!this.isDisposed && this.animFrameId === null) {
      this.startLoop();
    }
  };

  private startLoop(): void {
    const animate = () => {
      if (this.isDisposed) return;
      this.animFrameId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, this.clock.getDelta());

      for (let i = 0; i < this.turrets.length; i++) {
        const turret = this.turrets[i];
        if (!turret.cannonMover.visible) continue;

        turret.enterPopScale = THREE.MathUtils.damp(turret.enterPopScale, 1.0, 14, dt);
        turret.cannonMover.position.x = THREE.MathUtils.damp(
          turret.cannonMover.position.x,
          turret.targetLocalX,
          16,
          dt
        );
        turret.aimHeadGroup.rotation.y = THREE.MathUtils.damp(
          turret.aimHeadGroup.rotation.y,
          turret.targetAimYaw,
          14,
          dt
        );

        if (turret.recoilAmount > 0.001) {
          turret.recoilAmount = THREE.MathUtils.damp(turret.recoilAmount, 0, 18, dt);
        } else {
          turret.recoilAmount = 0;
        }

        turret.barrelGroup.position.z = -0.095 + turret.recoilAmount * 0.06;
        const squash = turret.recoilAmount * 0.14;
        turret.bodyMesh.scale.set(1.06 + squash, 0.84 - squash * 0.85, 1.06 + squash);
        turret.cannonMover.scale.setScalar(turret.enterPopScale);
      }

      for (const entry of this.voxelMap.values()) {
        if (entry.flashTimer > 0) {
          entry.flashTimer = Math.max(0, entry.flashTimer - dt);
          const bump = 1 + entry.flashTimer * 1.4;
          _tmpScale.set(bump, bump, bump);
          entry.group.scale.copy(_tmpScale);
        } else if (entry.group.scale.x !== 1) {
          _tmpScale.set(1, 1, 1);
          entry.group.scale.copy(_tmpScale);
        }
      }

      for (let i = this.bolts.length - 1; i >= 0; i--) {
        const bolt = this.bolts[i];
        bolt.progress += dt / bolt.duration;
        if (bolt.progress >= 1) {
          this.scene.remove(bolt.mesh);
          this.bolts.splice(i, 1);
        } else {
          bolt.mesh.position.lerpVectors(bolt.startPos, bolt.endPos, bolt.progress);
        }
      }

      for (let i = 0; i < this.burstPool.length; i++) {
        const b = this.burstPool[i];
        if (!b.active) continue;
        b.age += dt;
        const life = 0.36;
        if (b.age >= life) {
          b.active = false;
          for (let s = 0; s < b.shards.length; s++) {
            b.shards[s].mesh.visible = false;
          }
        } else {
          const shrink = Math.max(0.05, 1 - b.age / life);
          for (let s = 0; s < b.shards.length; s++) {
            const shard = b.shards[s];
            shard.mesh.position.x += shard.vx * dt;
            shard.mesh.position.y += shard.vy * dt;
            shard.mesh.position.z += shard.vz * dt;
            shard.vy -= 7.8 * dt;
            shard.mesh.rotation.x += shard.rx * dt;
            shard.mesh.rotation.y += shard.ry * dt;
            shard.mesh.scale.setScalar(shrink);
          }
        }
      }

      this.renderer.render(this.scene, this.camera);
    };
    animate();
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    for (const bolt of this.bolts) {
      this.scene.remove(bolt.mesh);
    }
    this.bolts = [];

    for (const b of this.burstPool) {
      for (const s of b.shards) {
        this.scene.remove(s.mesh);
      }
      b.mat.dispose();
    }
    this.burstPool = [];

    for (const turret of this.turrets) {
      this.scene.remove(turret.slotRoot);
      turret.bodyMat.dispose();
      turret.trimMat.dispose();
      turret.beamMat.dispose();
    }
    this.turrets = [];

    for (const entry of this.voxelMap.values()) {
      this.targetPivot.remove(entry.group);
    }
    this.voxelMap.clear();

    for (const res of this.sharedDisposables) {
      res.dispose();
    }
    this.sharedDisposables = [];

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
