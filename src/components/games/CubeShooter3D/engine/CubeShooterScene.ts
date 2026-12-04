import * as THREE from 'three';
import { CUBE_PALETTE, DEFAULT_CUBE_SHOOTER_CONFIG } from '../config/cubeShooterConfig';
import { CubeColorId, SalvoHitRecord, TargetVoxelCell } from '../types';

interface ActiveVoxelVisual {
  group: THREE.Group;
  outerMesh: THREE.Mesh;
  wireEdge: THREE.LineSegments;
  innerPreviewMesh: THREE.Mesh | null;
  lastLayerIdx: number;
  lastHp: number;
  flashTimer: number;
}

interface FlyingProjectile {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  progress: number;
  duration: number;
  hitRecord: SalvoHitRecord;
  impacted: boolean;
}

interface BurstParticle {
  points: THREE.Points;
  velocities: Float32Array;
  createdAt: number;
}

// Pre-allocated vectors reused every animation frame to prevent GC pressure on mobile
const UNIT_SCALE = new THREE.Vector3(1, 1, 1);

export class CubeShooter3DScene {
  private container: HTMLDivElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();

  private targetPivot!: THREE.Group;
  private groundPlateGroup!: THREE.Group;
  private pedestalGroup!: THREE.Group;
  private pedestalRing!: THREE.Mesh;
  private voxelVisuals = new Map<string, ActiveVoxelVisual>();
  private projectiles: FlyingProjectile[] = [];
  private particles: BurstParticle[] = [];

  private sharedOuterGeo!: THREE.BoxGeometry;
  private sharedOuterEdgeGeo!: THREE.EdgesGeometry;
  private sharedInnerGeo!: THREE.BoxGeometry;
  private sharedProjectileGeo!: THREE.BoxGeometry;
  private materialsByColor = new Map<CubeColorId, THREE.MeshStandardMaterial>();
  private flashMat!: THREE.MeshBasicMaterial;
  private edgeMat!: THREE.LineBasicMaterial;
  private groundPlateGeos: THREE.BufferGeometry[] = [];
  private groundPlateMats: THREE.Material[] = [];
  private pedestalMats: THREE.Material[] = [];
  private pedestalGeos: THREE.BufferGeometry[] = [];

  private isDisposed = false;
  private animFrameId: number | null = null;
  private rotationSpeed: number;
  private targetBaseY = 0;
  private footprintSpanX = 6.2;
  private footprintSpanY = 5.2;
  private lastTargetBoundsKey = '';

  // Target cubes & shooter projectile cubes share matching visible dimensions
  private readonly VOXEL_SIZE = DEFAULT_CUBE_SHOOTER_CONFIG.targetVoxelSize;
  private readonly VOXEL_STEP = DEFAULT_CUBE_SHOOTER_CONFIG.targetVoxelStep;
  private readonly SHOOTER_CUBE_SIZE = DEFAULT_CUBE_SHOOTER_CONFIG.shooterCubeSize;

  constructor(
    container: HTMLDivElement,
    rotationSpeed = DEFAULT_CUBE_SHOOTER_CONFIG.rotationSpeedRadPerSec
  ) {
    this.container = container;
    this.rotationSpeed = rotationSpeed;

    this.initScene();
    this.initLights();
    this.initSharedResources();
    this.initPedestal();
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
    this.scene.fog = new THREE.FogExp2(0x050811, 0.02);

    const width = this.container.clientWidth || 400;
    const height = this.container.clientHeight || 400;

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);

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
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.targetPivot = new THREE.Group();
    this.targetPivot.position.set(0, 0, 0);
    this.scene.add(this.targetPivot);

    this.groundPlateGroup = new THREE.Group();
    this.targetPivot.add(this.groundPlateGroup);

    this.updateCameraForAspect(width, height);
  }

  private updateCameraForAspect(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;

    // Fit wide sculptures (e.g. 13-wide x 11-high dog) + ground plate comfortably on mobile & desktop
    const reqWidth = Math.max(6.8, this.footprintSpanX + 2.0);
    const reqHeight = Math.max(5.8, this.footprintSpanY + 2.0);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const distForHeight = reqHeight / (2 * Math.tan(vFovRad / 2));
    const distForWidth = reqWidth / (2 * Math.tan(vFovRad / 2) * Math.max(0.55, aspect));
    const zDist = Math.max(8.4, distForHeight, distForWidth);

    this.camera.position.set(0, 2.35, zDist);
    this.camera.lookAt(0, -0.1, 0);
    this.camera.updateProjectionMatrix();
  }

  private initLights(): void {
    const hemi = new THREE.HemisphereLight(0xfff1c9, 0x091329, 1.18);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaec, 2.15);
    keyLight.position.set(6, 11, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0004;
    this.scene.add(keyLight);

    const rimCyan = new THREE.DirectionalLight(0x00f0ff, 1.05);
    rimCyan.position.set(-7, 4, -6);
    this.scene.add(rimCyan);

    const rimGold = new THREE.PointLight(0xffd700, 1.25, 18);
    rimGold.position.set(0, -1.8, 4.0);
    this.scene.add(rimGold);
  }

  private initSharedResources(): void {
    const s = this.VOXEL_SIZE;
    const inner = Number((s * 0.58).toFixed(3));
    const pSize = this.SHOOTER_CUBE_SIZE;

    this.sharedOuterGeo = new THREE.BoxGeometry(s, s, s);
    this.sharedOuterEdgeGeo = new THREE.EdgesGeometry(this.sharedOuterGeo);
    this.sharedInnerGeo = new THREE.BoxGeometry(inner, inner, inner);
    this.sharedProjectileGeo = new THREE.BoxGeometry(pSize, pSize, pSize);

    (Object.keys(CUBE_PALETTE) as CubeColorId[]).forEach((colorId) => {
      const spec = CUBE_PALETTE[colorId];
      const mat = new THREE.MeshStandardMaterial({
        color: spec.hex,
        metalness: 0.28,
        roughness: 0.24,
        emissive: spec.hex,
        emissiveIntensity: 0.12,
      });
      this.materialsByColor.set(colorId, mat);
    });

    this.flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });

    this.edgeMat = new THREE.LineBasicMaterial({
      color: 0x050a14,
      transparent: true,
      opacity: 0.68,
    });
  }

  private initPedestal(): void {
    // Luxury turntable deck sitting below the indestructible green ground plate
    this.pedestalGroup = new THREE.Group();
    this.pedestalGroup.position.set(0, -3.1, 0);

    const baseGeo = new THREE.CylinderGeometry(3.8, 4.2, 0.3, 36);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0d1526,
      metalness: 0.8,
      roughness: 0.28,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.receiveShadow = true;

    const rimGeo = new THREE.TorusGeometry(3.95, 0.06, 12, 48);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.85,
      roughness: 0.18,
      emissive: 0xffd700,
      emissiveIntensity: 0.28,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.16;

    const ringGeo = new THREE.RingGeometry(3.15, 3.35, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    this.pedestalRing = new THREE.Mesh(ringGeo, ringMat);
    this.pedestalRing.rotation.x = -Math.PI / 2;
    this.pedestalRing.position.y = 0.17;

    this.pedestalGeos.push(baseGeo, rimGeo, ringGeo);
    this.pedestalMats.push(baseMat, rimMat, ringMat);

    this.pedestalGroup.add(baseMesh, rimMesh, this.pedestalRing);
    this.scene.add(this.pedestalGroup);
  }

  /**
   * Builds/refreshes the separate indestructible green ground plate directly beneath the voxel target.
   * Never part of TargetVoxelCell[], never damaged or destroyed.
   */
  private rebuildIndestructibleGreenPlate(
    minGx: number,
    maxGx: number,
    minGy: number,
    minGz: number,
    maxGz: number
  ): void {
    this.groundPlateGroup.clear();
    this.groundPlateGeos.forEach((g) => g.dispose());
    this.groundPlateMats.forEach((m) => m.dispose());
    this.groundPlateGeos = [];
    this.groundPlateMats = [];

    const spanX = (maxGx - minGx + 1) * this.VOXEL_STEP;
    const spanZ = (maxGz - minGz + 1) * this.VOXEL_STEP;
    const plateWidth = Math.max(spanX + 1.0, 3.6);
    const plateDepth = Math.max(spanZ + 1.4, 2.8);
    const plateHeight = 0.24;

    const plateCenterX = ((minGx + maxGx) * 0.5) * this.VOXEL_STEP;
    const plateCenterZ = ((minGz + maxGz) * 0.5) * this.VOXEL_STEP;
    const bottomFaceY = (minGy - 0.5) * this.VOXEL_STEP;

    // Top vibrant grass-green slab
    const topGeo = new THREE.BoxGeometry(plateWidth, plateHeight, plateDepth);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      metalness: 0.12,
      roughness: 0.48,
      emissive: 0x14532d,
      emissiveIntensity: 0.25,
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.receiveShadow = true;
    topMesh.castShadow = false;
    topMesh.position.set(plateCenterX, bottomFaceY - plateHeight * 0.5 - 0.01, plateCenterZ);

    const edgeGeo = new THREE.EdgesGeometry(topGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x052e16,
      transparent: true,
      opacity: 0.85,
    });
    const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
    edgeLines.position.copy(topMesh.position);

    // Underside solid forest-green + subtle gold trim sub-plate
    const baseTrimGeo = new THREE.BoxGeometry(plateWidth + 0.14, 0.09, plateDepth + 0.14);
    const baseTrimMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      metalness: 0.22,
      roughness: 0.38,
    });
    const baseTrimMesh = new THREE.Mesh(baseTrimGeo, baseTrimMat);
    baseTrimMesh.position.set(
      plateCenterX,
      bottomFaceY - plateHeight - 0.055,
      plateCenterZ
    );

    this.groundPlateGeos.push(topGeo, edgeGeo, baseTrimGeo);
    this.groundPlateMats.push(topMat, edgeMat, baseTrimMat);
    this.groundPlateGroup.add(topMesh, edgeLines, baseTrimMesh);
  }

  private getVoxelLocalPos(cell: TargetVoxelCell): THREE.Vector3 {
    return new THREE.Vector3(
      cell.gx * this.VOXEL_STEP,
      cell.gy * this.VOXEL_STEP,
      cell.gz * this.VOXEL_STEP
    );
  }

  /**
   * Synchronizes the 3D rotating sculpture with all target cells and their active nested layer.
   */
  public syncTargetCells(cells: TargetVoxelCell[]): void {
    if (this.isDisposed) return;

    // On full target rebuild / level switch, compute bounding box for ground plate & centered framing
    if (cells.length > 0) {
      let minGx = Infinity;
      let maxGx = -Infinity;
      let minGy = Infinity;
      let maxGy = -Infinity;
      let minGz = Infinity;
      let maxGz = -Infinity;

      for (const c of cells) {
        if (c.gx < minGx) minGx = c.gx;
        if (c.gx > maxGx) maxGx = c.gx;
        if (c.gy < minGy) minGy = c.gy;
        if (c.gy > maxGy) maxGy = c.gy;
        if (c.gz < minGz) minGz = c.gz;
        if (c.gz > maxGz) maxGz = c.gz;
      }

      const boundsKey = `${minGx},${maxGx},${minGy},${maxGy},${minGz},${maxGz}`;
      if (this.voxelVisuals.size === 0 || boundsKey !== this.lastTargetBoundsKey) {
        this.lastTargetBoundsKey = boundsKey;
        this.footprintSpanX = (maxGx - minGx + 1) * this.VOXEL_STEP;
        this.footprintSpanY = (maxGy - minGy + 1) * this.VOXEL_STEP;

        this.rebuildIndestructibleGreenPlate(minGx, maxGx, minGy, minGz, maxGz);

        const centerYLocal = ((minGy + maxGy) * 0.5) * this.VOXEL_STEP;
        this.targetBaseY = -centerYLocal + 0.15;
        this.targetPivot.position.y = this.targetBaseY;

        const bottomWorldY = this.targetBaseY + (minGy - 0.5) * this.VOXEL_STEP - 0.52;
        this.pedestalGroup.position.y = bottomWorldY;

        const w = this.container.clientWidth || 400;
        const h = this.container.clientHeight || 400;
        this.updateCameraForAspect(w, h);
      }
    }

    const activeIds = new Set<string>();

    for (const cell of cells) {
      if (cell.destroyed || cell.currentLayerIdx >= cell.layers.length) {
        const existing = this.voxelVisuals.get(cell.id);
        if (existing) {
          this.targetPivot.remove(existing.group);
          this.voxelVisuals.delete(cell.id);
        }
        continue;
      }

      activeIds.add(cell.id);
      const activeLayer = cell.layers[cell.currentLayerIdx];
      const nextLayer =
        cell.currentLayerIdx + 1 < cell.layers.length
          ? cell.layers[cell.currentLayerIdx + 1]
          : null;

      let vis = this.voxelVisuals.get(cell.id);

      if (!vis) {
        const group = new THREE.Group();
        group.position.copy(this.getVoxelLocalPos(cell));

        const mat =
          this.materialsByColor.get(activeLayer.color) || this.materialsByColor.get('gold')!;
        const outerMesh = new THREE.Mesh(this.sharedOuterGeo, mat);
        outerMesh.userData.colorId = activeLayer.color;
        outerMesh.castShadow = true;
        outerMesh.receiveShadow = true;

        const wireEdge = new THREE.LineSegments(this.sharedOuterEdgeGeo, this.edgeMat);

        let innerPreviewMesh: THREE.Mesh | null = null;
        if (nextLayer) {
          const innerMat =
            this.materialsByColor.get(nextLayer.color) || this.materialsByColor.get('cyan')!;
          innerPreviewMesh = new THREE.Mesh(this.sharedInnerGeo, innerMat);
          group.add(innerPreviewMesh);
        }

        group.add(outerMesh, wireEdge);
        this.targetPivot.add(group);

        vis = {
          group,
          outerMesh,
          wireEdge,
          innerPreviewMesh,
          lastLayerIdx: cell.currentLayerIdx,
          lastHp: activeLayer.hp,
          flashTimer: 0,
        };
        this.voxelVisuals.set(cell.id, vis);
      } else {
        // Check if outer layer broke and inner layer got revealed!
        if (vis.lastLayerIdx !== cell.currentLayerIdx) {
          const newMat =
            this.materialsByColor.get(activeLayer.color) || this.materialsByColor.get('gold')!;
          vis.outerMesh.material = newMat;
          vis.outerMesh.userData.colorId = activeLayer.color;
          vis.lastLayerIdx = cell.currentLayerIdx;
          vis.lastHp = activeLayer.hp;
          vis.flashTimer = 0.22;
          vis.group.scale.set(0.55, 0.55, 0.55);

          if (vis.innerPreviewMesh) {
            if (nextLayer) {
              vis.innerPreviewMesh.material =
                this.materialsByColor.get(nextLayer.color) || this.materialsByColor.get('cyan')!;
            } else {
              vis.group.remove(vis.innerPreviewMesh);
              vis.innerPreviewMesh = null;
            }
          }
        } else if (vis.lastHp !== activeLayer.hp) {
          vis.lastHp = activeLayer.hp;
          vis.flashTimer = 0.14;
        }
      }

      // Subtle HP scale wear while keeping individual cube boundaries clear
      const hpRatio = Math.max(0.65, activeLayer.hp / Math.max(1, activeLayer.maxHp));
      const baseScale = 0.8 + hpRatio * 0.2;
      vis.outerMesh.scale.setScalar(baseScale);
      vis.wireEdge.scale.setScalar(baseScale);
    }

    // Remove any orphaned visuals
    for (const [id, vis] of this.voxelVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.targetPivot.remove(vis.group);
        this.voxelVisuals.delete(id);
      }
    }
  }

  /**
   * Launches up to 5 simultaneous weapon cube projectiles matching the target voxel scale.
   */
  public launchSalvoProjectiles(hits: SalvoHitRecord[]): void {
    if (this.isDisposed || hits.length === 0) return;

    const slotSpacing = 1.1;
    const startOffset = -((Math.min(5, hits.length) - 1) * slotSpacing) / 2;

    hits.forEach((hit, idx) => {
      const mat =
        this.materialsByColor.get(hit.weaponColor) || this.materialsByColor.get('gold')!;
      const projMesh = new THREE.Mesh(this.sharedProjectileGeo, mat);

      const startPos = new THREE.Vector3(startOffset + (idx % 5) * slotSpacing, -3.1, 4.8);
      projMesh.position.copy(startPos);

      const vis = this.voxelVisuals.get(hit.targetCellId);
      const targetPos = new THREE.Vector3(0, 0, 0);
      if (vis) {
        vis.group.getWorldPosition(targetPos);
      }

      this.scene.add(projMesh);
      this.projectiles.push({
        mesh: projMesh,
        startPos,
        targetPos,
        progress: 0,
        duration: 0.3 + (idx % 5) * 0.025,
        hitRecord: hit,
        impacted: false,
      });
    });
  }

  public spawnBurstParticles(worldPos: THREE.Vector3, colorId: CubeColorId): void {
    if (this.isDisposed) return;

    const count = 16;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = worldPos.x;
      positions[i * 3 + 1] = worldPos.y;
      positions[i * 3 + 2] = worldPos.z;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const speed = 1.6 + Math.random() * 2.6;
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.abs(Math.cos(phi)) * speed + 1.0;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const palette = CUBE_PALETTE[colorId] || CUBE_PALETTE.gold;
    const mat = new THREE.PointsMaterial({
      color: palette.hex,
      size: 0.16,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.particles.push({
      points,
      velocities,
      createdAt: performance.now(),
    });
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.animFrameId !== null) {
        cancelAnimationFrame(this.animFrameId);
        this.animFrameId = null;
      }
    });

    canvas.addEventListener('webglcontextrestored', () => {
      this.initSharedResources();
      this.startLoop();
    });
  }

  public handleResize(): void {
    if (this.isDisposed || !this.container) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    this.renderer.setSize(width, height);
    this.updateCameraForAspect(width, height);
  }

  private startLoop(): void {
    this.clock.start();

    const animate = () => {
      if (this.isDisposed) return;

      // Clamp delta cleanly to avoid sudden rotation spikes on tab-resume
      const delta = Math.min(this.clock.getDelta(), 0.05);

      // Slow, smooth, steady continuous rotation (no vertical jitter or sudden acceleration)
      this.targetPivot.rotation.y = (this.targetPivot.rotation.y + delta * this.rotationSpeed) % (Math.PI * 2);
      this.pedestalRing.rotation.z -= delta * 0.25;

      // Smooth scale recovery & hit flash on voxel visuals
      for (const vis of this.voxelVisuals.values()) {
        if (vis.group.scale.x < 0.995) {
          vis.group.scale.lerp(UNIT_SCALE, Math.min(1, delta * 12));
        }
        if (vis.flashTimer > 0) {
          vis.flashTimer -= delta;
          vis.outerMesh.material = this.flashMat;
          if (vis.flashTimer <= 0) {
            const colorHexMat = this.materialsByColor.get(
              (vis.outerMesh.userData?.colorId as CubeColorId) || 'gold'
            );
            if (colorHexMat) vis.outerMesh.material = colorHexMat;
          }
        }
      }

      // Advance flying projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        proj.progress += delta / proj.duration;

        if (proj.progress >= 1) {
          if (!proj.impacted) {
            proj.impacted = true;
            this.spawnBurstParticles(proj.targetPos, proj.hitRecord.hitLayerColor);
          }
          this.scene.remove(proj.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }

        const t = proj.progress;
        proj.mesh.position.lerpVectors(proj.startPos, proj.targetPos, t);
        proj.mesh.position.y += Math.sin(t * Math.PI) * 0.9;
        proj.mesh.rotation.x += delta * 10;
        proj.mesh.rotation.y += delta * 8;
      }

      // Advance burst particles
      const nowMs = performance.now();
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        const ageSec = (nowMs - p.createdAt) / 1000;
        const posAttr = p.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const count = arr.length / 3;

        for (let j = 0; j < count; j++) {
          arr[j * 3] += p.velocities[j * 3] * delta;
          p.velocities[j * 3 + 1] -= 8.5 * delta;
          arr[j * 3 + 1] += p.velocities[j * 3 + 1] * delta;
          arr[j * 3 + 2] += p.velocities[j * 3 + 2] * delta;
        }
        posAttr.needsUpdate = true;

        const mat = p.points.material as THREE.PointsMaterial;
        mat.opacity = Math.max(0, 1 - ageSec / 0.65);

        if (ageSec >= 0.65) {
          this.scene.remove(p.points);
          p.points.geometry.dispose();
          mat.dispose();
          this.particles.splice(i, 1);
        }
      }

      this.renderer.render(this.scene, this.camera);
      this.animFrameId = requestAnimationFrame(animate);
    };

    this.animFrameId = requestAnimationFrame(animate);
  }

  public dispose(): void {
    this.isDisposed = true;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];

    this.particles.forEach((p) => {
      this.scene.remove(p.points);
      p.points.geometry.dispose();
      (p.points.material as THREE.Material).dispose();
    });
    this.particles = [];

    this.voxelVisuals.forEach((v) => this.targetPivot.remove(v.group));
    this.voxelVisuals.clear();

    this.groundPlateGroup?.clear();
    this.groundPlateGeos.forEach((g) => g.dispose());
    this.groundPlateMats.forEach((m) => m.dispose());
    this.groundPlateGeos = [];
    this.groundPlateMats = [];

    this.sharedOuterGeo?.dispose();
    this.sharedOuterEdgeGeo?.dispose();
    this.sharedInnerGeo?.dispose();
    this.sharedProjectileGeo?.dispose();
    this.pedestalGeos.forEach((g) => g.dispose());
    this.pedestalMats.forEach((m) => m.dispose());
    this.materialsByColor.forEach((m) => m.dispose());
    this.flashMat?.dispose();
    this.edgeMat?.dispose();

    this.renderer?.dispose();
    if (this.container) {
      this.container.innerHTML = '';
    }
  }
}
