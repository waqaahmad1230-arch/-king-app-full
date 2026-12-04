import * as THREE from 'three';
import type { KingCubeCell } from '../types';

export class KingCubeScene {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private pivot: THREE.Group;
  private animationId = 0;
  private disposed = false;
  private cubeMeshes = new Map<string, THREE.Mesh>();

  constructor(private container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050812');

    this.camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    );

    this.camera.position.set(6, 5, 8);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
    });

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 1.75),
    );

    this.renderer.setSize(
      container.clientWidth,
      container.clientHeight,
    );

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    container.appendChild(this.renderer.domElement);

    this.scene.add(
      new THREE.AmbientLight(0xffffff, 1.8),
    );

    const keyLight = new THREE.DirectionalLight(0xffffff, 3);
    keyLight.position.set(5, 8, 6);
    this.scene.add(keyLight);

    const blueLight = new THREE.PointLight(0x00bfff, 35, 20);
    blueLight.position.set(-5, 2, -4);
    this.scene.add(blueLight);

    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.4, 0.18, 64),
      new THREE.MeshStandardMaterial({
        color: 0x111b2c,
        metalness: 0.8,
        roughness: 0.3,
      }),
    );

    ground.position.y = -2.1;
    this.scene.add(ground);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.15, 0.035, 12, 100),
      new THREE.MeshBasicMaterial({ color: 0x00d9ff }),
    );

    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.98;
    this.scene.add(ring);

    this.animate();
    window.addEventListener('resize', this.handleResize);
  }

  setCells(cells: KingCubeCell[]) {
    const activeIds = new Set(
      cells.filter((cell) => !cell.destroyed).map((cell) => cell.id),
    );

    for (const [id, mesh] of this.cubeMeshes) {
      if (!activeIds.has(id)) {
        this.pivot.remove(mesh);
        mesh.geometry.dispose();

        const material = mesh.material as THREE.Material;
        material.dispose();

        this.cubeMeshes.delete(id);
      }
    }

    for (const cell of cells) {
      if (cell.destroyed || this.cubeMeshes.has(cell.id)) {
        continue;
      }

      const material = new THREE.MeshStandardMaterial({
        color: cell.color,
        metalness: 0.35,
        roughness: 0.25,
        emissive: new THREE.Color(cell.color),
        emissiveIntensity: 0.12,
      });

      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.92, 0.92),
        material,
      );

      mesh.position.set(
        cell.x - 1,
        cell.y - 1,
        cell.z - 1,
      );

      this.pivot.add(mesh);
      this.cubeMeshes.set(cell.id, mesh);
    }
  }

  private handleResize = () => {
    if (this.disposed) return;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    if (!width || !height) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private animate = () => {
    if (this.disposed) return;

    this.animationId = requestAnimationFrame(this.animate);

    this.pivot.rotation.y += 0.003;
    this.pivot.rotation.x = Math.sin(Date.now() * 0.00025) * 0.08;

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    if (this.disposed) return;

    this.disposed = true;
    cancelAnimationFrame(this.animationId);
    window.removeEventListener('resize', this.handleResize);

    this.pivot.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();

        if (Array.isArray(object.material)) {
          object.material.forEach((material) => material.dispose());
        } else {
          object.material.dispose();
        }
      }
    });

    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
