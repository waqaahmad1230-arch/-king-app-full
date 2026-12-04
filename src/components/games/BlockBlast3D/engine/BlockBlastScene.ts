import * as THREE from 'three';
import {
  BoardGrid,
  CellCoord,
  ShapeMatrix,
  BlockColor,
  BLOCK_PALETTE,
  GRID_SIZE,
} from '../types';

export interface SceneCallbacks {
  onCellHover?: (row: number, col: number) => void;
  onCellClick?: (row: number, col: number) => void;
}

export class BlockBlast3DScene {
  private container: HTMLDivElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private planeGround!: THREE.Mesh;

  private isDisposed = false;
  private animFrameId: number | null = null;
  private callbacks: SceneCallbacks;

  // Visual Assets
  private gridBaseMeshes: THREE.Mesh[][] = [];
  private blockMeshes: (THREE.Mesh | null)[][] = [];
  private previewGhostMeshes: THREE.Mesh[] = [];
  private particles: {
    mesh: THREE.Points;
    velocities: Float32Array;
    alphas: Float32Array;
    createdAt: number;
  }[] = [];

  // Geometries & Materials Cache for Zero Leakage
  private sharedBoxGeo!: THREE.BoxGeometry;
  private sharedSlotGeo!: THREE.BoxGeometry;
  private sharedPreviewGeo!: THREE.BoxGeometry;
  private materialsCache = new Map<BlockColor, THREE.MeshStandardMaterial>();
  private ghostValidMat!: THREE.MeshBasicMaterial;
  private ghostInvalidMat!: THREE.MeshBasicMaterial;

  // Sizing Coordinates
  private readonly CELL_SIZE = 1.0;
  private readonly CELL_GAP = 0.08;
  private readonly BOARD_ORIGIN_X: number;
  private readonly BOARD_ORIGIN_Z: number;

  constructor(container: HTMLDivElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const totalWidth = GRID_SIZE * this.CELL_SIZE + (GRID_SIZE - 1) * this.CELL_GAP;
    this.BOARD_ORIGIN_X = -totalWidth / 2 + this.CELL_SIZE / 2;
    this.BOARD_ORIGIN_Z = -totalWidth / 2 + this.CELL_SIZE / 2;

    this.initScene();
    this.initLights();
    this.initMaterials();
    this.initBoardBase();
    this.bindEvents();
    this.startLoop();
  }

  private initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060913); // KING Deep Luxury Black/Navy

    const width = this.container.clientWidth || 400;
    const height = this.container.clientHeight || 400;

    // Camera tilted at ergonomic 58 degrees for 3D depth + 2D top-down clarity
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.updateCameraForAspect(width, height);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Invisible Raycast Floor Plane
    const planeGeo = new THREE.PlaneGeometry(30, 30);
    const planeMat = new THREE.MeshBasicMaterial({ visible: false });
    this.planeGround = new THREE.Mesh(planeGeo, planeMat);
    this.planeGround.rotation.x = -Math.PI / 2;
    this.scene.add(this.planeGround);
  }

  private updateCameraForAspect(width: number, height: number) {
    const aspect = width / height;
    this.camera.aspect = aspect;

    // Adapt camera distance based on mobile portrait vs landscape/desktop
    if (aspect < 0.8) {
      // Tall Mobile Phone
      this.camera.position.set(0, 13.8, 9.8);
    } else if (aspect < 1.2) {
      // Square / Tablet
      this.camera.position.set(0, 12.0, 8.5);
    } else {
      // Desktop Wide
      this.camera.position.set(0, 11.0, 7.8);
    }
    this.camera.lookAt(0, -0.2, 0.2);
    this.camera.updateProjectionMatrix();
  }

  private initLights() {
    // Warm Key Light with Crisp Shadows
    const dirLight = new THREE.DirectionalLight(0xfffaed, 2.0);
    dirLight.position.set(6, 15, 8);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);

    // Cool Cyan Rim Fill Light
    const fillLight = new THREE.DirectionalLight(0x00f0ff, 0.8);
    fillLight.position.set(-8, 8, -6);
    this.scene.add(fillLight);

    // Gold Ambient Hemisphere
    const hemiLight = new THREE.HemisphereLight(0xffe29a, 0x070c18, 1.2);
    this.scene.add(hemiLight);

    // Subtle Radial Pedestal Shadow Grounding
    const contactPlaneGeo = new THREE.PlaneGeometry(10.5, 10.5);
    const contactPlaneMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(contactPlaneGeo, contactPlaneMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.15;
    this.scene.add(contactShadow);
  }

  private initMaterials() {
    this.sharedBoxGeo = new THREE.BoxGeometry(
      this.CELL_SIZE * 0.95,
      this.CELL_SIZE * 0.45,
      this.CELL_SIZE * 0.95
    );
    this.sharedSlotGeo = new THREE.BoxGeometry(
      this.CELL_SIZE,
      0.1,
      this.CELL_SIZE
    );
    this.sharedPreviewGeo = new THREE.BoxGeometry(
      this.CELL_SIZE * 0.92,
      this.CELL_SIZE * 0.35,
      this.CELL_SIZE * 0.92
    );

    // Generate vibrant metallic PBR material for each KING block color
    Object.keys(BLOCK_PALETTE).forEach((key) => {
      const colorKey = key as BlockColor;
      const palette = BLOCK_PALETTE[colorKey];
      const mat = new THREE.MeshStandardMaterial({
        color: palette.hex,
        metalness: 0.35,
        roughness: 0.18,
        emissive: palette.hex,
        emissiveIntensity: 0.12,
      });
      this.materialsCache.set(colorKey, mat);
    });

    this.ghostValidMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });

    this.ghostInvalidMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
  }

  private getCellWorldPos(r: number, c: number): { x: number; z: number } {
    const x = this.BOARD_ORIGIN_X + c * (this.CELL_SIZE + this.CELL_GAP);
    const z = this.BOARD_ORIGIN_Z + r * (this.CELL_SIZE + this.CELL_GAP);
    return { x, z };
  }

  private initBoardBase() {
    // 8x8 Board Slots Base
    const slotMat = new THREE.MeshStandardMaterial({
      color: 0x0d1424,
      metalness: 0.7,
      roughness: 0.4,
    });

    const borderMat = new THREE.MeshBasicMaterial({
      color: 0x1f2c42,
      wireframe: false,
    });

    for (let r = 0; r < GRID_SIZE; r++) {
      this.gridBaseMeshes[r] = [];
      this.blockMeshes[r] = [];

      for (let c = 0; c < GRID_SIZE; c++) {
        const { x, z } = this.getCellWorldPos(r, c);

        const slotMesh = new THREE.Mesh(this.sharedSlotGeo, slotMat);
        slotMesh.position.set(x, -0.05, z);
        slotMesh.receiveShadow = true;
        this.scene.add(slotMesh);
        this.gridBaseMeshes[r][c] = slotMesh;
        this.blockMeshes[r][c] = null;

        // Subtle slot rim
        const edge = new THREE.LineSegments(
          new THREE.EdgesGeometry(this.sharedSlotGeo),
          borderMat
        );
        edge.position.set(x, -0.05, z);
        this.scene.add(edge);
      }
    }
  }

  public updateBoard(board: BoardGrid) {
    if (this.isDisposed) return;

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = board[r][c];
        const existingMesh = this.blockMeshes[r][c];

        if (cell && !existingMesh) {
          // Spawn 3D Block
          const mat = this.materialsCache.get(cell.color) || this.materialsCache.get('gold')!;
          const mesh = new THREE.Mesh(this.sharedBoxGeo, mat);
          const { x, z } = this.getCellWorldPos(r, c);
          mesh.position.set(x, 0.22, z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.scene.add(mesh);
          this.blockMeshes[r][c] = mesh;

          // Subtle spawn pop animation
          mesh.scale.set(0.1, 0.1, 0.1);
          const startTime = performance.now();
          const popAnim = () => {
            if (this.isDisposed || !mesh.parent) return;
            const progress = Math.min((performance.now() - startTime) / 120, 1);
            const s = THREE.MathUtils.lerp(0.1, 1.0, Math.sin((progress * Math.PI) / 2));
            mesh.scale.set(s, s, s);
            if (progress < 1) requestAnimationFrame(popAnim);
          };
          popAnim();
        } else if (!cell && existingMesh) {
          // Remove 3D Block
          this.scene.remove(existingMesh);
          this.blockMeshes[r][c] = null;
        } else if (cell && existingMesh) {
          // Existing block color consistency
          const mat = this.materialsCache.get(cell.color);
          if (mat && existingMesh.material !== mat) {
            existingMesh.material = mat;
          }
        }
      }
    }
  }

  public showPlacementGhost(
    shape: ShapeMatrix,
    startRow: number,
    startCol: number,
    isValid: boolean
  ) {
    this.clearPlacementGhost();
    if (this.isDisposed) return;

    const mat = isValid ? this.ghostValidMat : this.ghostInvalidMat;
    const shapeH = shape.length;
    const shapeW = shape[0].length;

    for (let r = 0; r < shapeH; r++) {
      for (let c = 0; c < shapeW; c++) {
        if (shape[r][c] === 1) {
          const boardR = startRow + r;
          const boardC = startCol + c;
          if (boardR >= 0 && boardR < GRID_SIZE && boardC >= 0 && boardC < GRID_SIZE) {
            const { x, z } = this.getCellWorldPos(boardR, boardC);
            const ghost = new THREE.Mesh(this.sharedPreviewGeo, mat);
            ghost.position.set(x, 0.2, z);
            this.scene.add(ghost);
            this.previewGhostMeshes.push(ghost);
          }
        }
      }
    }
  }

  public clearPlacementGhost() {
    for (const mesh of this.previewGhostMeshes) {
      this.scene.remove(mesh);
    }
    this.previewGhostMeshes = [];
  }

  public triggerBlastParticles(cells: CellCoord[], color: BlockColor = 'gold') {
    if (this.isDisposed || cells.length === 0) return;

    const countPerCell = 16;
    const totalParticles = cells.length * countPerCell;
    const positions = new Float32Array(totalParticles * 3);
    const velocities = new Float32Array(totalParticles * 3);
    const alphas = new Float32Array(totalParticles);

    let idx = 0;
    for (const cell of cells) {
      const { x, z } = this.getCellWorldPos(cell.row, cell.col);
      for (let i = 0; i < countPerCell; i++) {
        positions[idx * 3] = x + (Math.random() - 0.5) * 0.4;
        positions[idx * 3 + 1] = 0.25 + (Math.random() - 0.5) * 0.2;
        positions[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.4;

        // Radial burst velocity with vertical pop
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 2.5;
        velocities[idx * 3] = Math.cos(angle) * speed;
        velocities[idx * 3 + 1] = 2.0 + Math.random() * 3.0; // Upward pop
        velocities[idx * 3 + 2] = Math.sin(angle) * speed;

        alphas[idx] = 1.0;
        idx++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const palette = BLOCK_PALETTE[color] || BLOCK_PALETTE.gold;
    const mat = new THREE.PointsMaterial({
      color: palette.hex,
      size: 0.18,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const pointsMesh = new THREE.Points(geo, mat);
    this.scene.add(pointsMesh);

    this.particles.push({
      mesh: pointsMesh,
      velocities,
      alphas,
      createdAt: performance.now(),
    });
  }

  private handlePointerRaycast(e: PointerEvent): { row: number; col: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObject(this.planeGround);

    if (intersects.length > 0) {
      const pt = intersects[0].point;
      const totalStep = this.CELL_SIZE + this.CELL_GAP;

      const col = Math.round((pt.x - this.BOARD_ORIGIN_X) / totalStep);
      const row = Math.round((pt.z - this.BOARD_ORIGIN_Z) / totalStep);

      if (row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE) {
        return { row, col };
      }
    }
    return null;
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;

    const onPointerMove = (e: PointerEvent) => {
      const coord = this.handlePointerRaycast(e);
      if (coord && this.callbacks.onCellHover) {
        this.callbacks.onCellHover(coord.row, coord.col);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const coord = this.handlePointerRaycast(e);
      if (coord && this.callbacks.onCellClick) {
        this.callbacks.onCellClick(coord.row, coord.col);
      }
    };

    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerdown', onPointerDown, { passive: true });

    // WebGL Context Lost Resilience
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[3D Block Blast] WebGL context lost. Suspending loop.');
      if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    });

    canvas.addEventListener('webglcontextrestored', () => {
      console.log('[3D Block Blast] WebGL context restored. Rebuilding scene.');
      this.initMaterials();
      this.initBoardBase();
      this.startLoop();
    });
  }

  public handleResize() {
    if (this.isDisposed || !this.container) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;

    this.renderer.setSize(width, height);
    this.updateCameraForAspect(width, height);
  }

  private startLoop() {
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      if (this.isDisposed) return;
      const delta = Math.min((currentTime - lastTime) / 1000, 0.1);
      lastTime = currentTime;

      // Update particle physics
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        const age = (currentTime - p.createdAt) / 1000;
        const posAttr = p.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
        const posArray = posAttr.array as Float32Array;

        const count = posArray.length / 3;
        for (let j = 0; j < count; j++) {
          posArray[j * 3] += p.velocities[j * 3] * delta;
          p.velocities[j * 3 + 1] -= 9.8 * delta; // Gravity
          posArray[j * 3 + 1] += p.velocities[j * 3 + 1] * delta;
          posArray[j * 3 + 2] += p.velocities[j * 3 + 2] * delta;
        }
        posAttr.needsUpdate = true;

        const mat = p.mesh.material as THREE.PointsMaterial;
        mat.opacity = Math.max(0, 1 - age / 0.85);

        if (age >= 0.85) {
          this.scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          mat.dispose();
          this.particles.splice(i, 1);
        }
      }

      this.renderer.render(this.scene, this.camera);
      this.animFrameId = requestAnimationFrame(loop);
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  public dispose() {
    this.isDisposed = true;
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);

    // Dispose all particles
    this.particles.forEach((p) => {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];

    // Dispose placed blocks
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const mesh = this.blockMeshes[r]?.[c];
        if (mesh) {
          this.scene.remove(mesh);
        }
      }
    }

    // Dispose base grid
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const mesh = this.gridBaseMeshes[r]?.[c];
        if (mesh) this.scene.remove(mesh);
      }
    }

    this.clearPlacementGhost();

    // Dispose geometries & materials
    this.sharedBoxGeo?.dispose();
    this.sharedSlotGeo?.dispose();
    this.sharedPreviewGeo?.dispose();
    this.materialsCache.forEach((mat) => mat.dispose());
    this.ghostValidMat?.dispose();
    this.ghostInvalidMat?.dispose();

    this.renderer?.dispose();
    if (this.container) {
      this.container.innerHTML = '';
    }
  }
}
