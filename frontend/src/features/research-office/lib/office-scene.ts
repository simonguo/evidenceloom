import * as THREE from "three";
import { officeColors, type OfficeSeat } from "./office-model";
import { batchFixedFurniture } from "./fixed-furniture";

type Station = { person: THREE.Group; arms: THREE.Group; light: THREE.MeshBasicMaterial; ring: THREE.Mesh; state: OfficeSeat["state"] };

export function createOfficeScene(canvas: HTMLCanvasElement, seats: OfficeSeat[]) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  let releaseFurniture = () => {}, disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    const release = (operation: () => void) => { try { operation(); } catch { /* Continue releasing the remaining graphics resources. */ } };
    release(releaseFurniture);
    geometries.forEach(geometry => release(() => geometry.dispose()));
    materials.forEach(material => release(() => material.dispose()));
    release(() => renderer.dispose()); release(() => renderer.forceContextLoss());
  }
  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-12, 12, 10, -10, 0.1, 100);
    camera.position.set(12, 19, 22); camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xc9e8ff, 0x162336, 2.6));
    const light = new THREE.DirectionalLight(0xffffff, 3); light.position.set(-8, 14, 5); scene.add(light);
    const material = (color: string) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.15 }); materials.add(m); return m; };
    const dark = material("#152436"), desk = material("#35516b"), trim = material("#54738d"), skin = material("#d4a88a"), hair = material("#172435");
    const cyan = new THREE.MeshBasicMaterial({ color: "#32677b" }); materials.add(cyan);
    const boxGeometry = new THREE.BoxGeometry(1, 1, 1); geometries.add(boxGeometry);
    const fixedParents = new Set<THREE.Object3D>([scene]);
    const furniture: THREE.Mesh[] = [];
    function box(parent: THREE.Object3D, dimensions: [number, number, number], position: [number, number, number], mat: THREE.Material) {
      const mesh = new THREE.Mesh(boxGeometry, mat); mesh.scale.set(...dimensions); mesh.position.set(...position); parent.add(mesh);
      if (fixedParents.has(parent)) furniture.push(mesh);
      return mesh;
    }
    function sphere(parent: THREE.Object3D, radius: number, position: [number, number, number], mat: THREE.Material) {
      const geometry = new THREE.SphereGeometry(radius, 12, 8); geometries.add(geometry);
      const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(...position); parent.add(mesh); return mesh;
    }
    box(scene, [17, 0.3, 14], [0, -0.25, 0], dark);
    box(scene, [17, 0.08, 0.06], [0, -0.02, 6.8], cyan);
    box(scene, [0.06, 0.08, 13.6], [-8.4, -0.02, 0], cyan);
    box(scene, [17, 1.4, 0.18], [0, 0.55, -6.9], desk);
    for (let i = 0; i < 9; i++) box(scene, [0.035, 1.2, 0.04], [-7.8 + i * 1.9, 0.6, -6.78], cyan);
    // Open aisles connect the analysis, debate and risk work areas.
    for (const z of [-2.1, 1.9]) box(scene, [15.5, 0.025, 0.035], [0, -0.08, z], cyan);
    for (const x of [-7.7, 7.7]) {
      box(scene, [0.65, 0.5, 0.65], [x, 0.15, -5.9], trim);
      const leaves = material("#31675f"); sphere(scene, 0.5, [x, 0.85, -5.9], leaves); sphere(scene, 0.32, [x + 0.2, 1.25, -5.9], leaves);
    }
    const stations = new Map<string, Station>();
    const ringGeometry = new THREE.TorusGeometry(0.72, 0.025, 6, 32); geometries.add(ringGeometry);
    seats.forEach((seat, index) => {
      const station = new THREE.Group(); station.position.set(seat.x, 0, seat.z); scene.add(station);
      fixedParents.add(station);
      box(station, [2.5, 0.12, 1.25], [0, 0.9, -0.4], desk);
      for (const x of [-1, 1]) box(station, [0.12, 0.9, 0.9], [x, 0.4, -0.4], dark);
      box(station, [1.12, 0.73, 0.1], [0, 1.38, -0.78], dark);
      const screen = new THREE.MeshBasicMaterial({ color: officeColors[seat.state] }); materials.add(screen);
      box(station, [0.98, 0.57, 0.02], [0, 1.4, -0.714], screen);
      box(station, [0.07, 0.23, 0.07], [0, 1.07, -0.78], trim);
      box(station, [0.68, 0.045, 0.25], [0, 0.99, -0.05], dark);
      // Neutral bars suggest a workstation, never fabricated prices or research data.
      for (let b = 0; b < 4; b++) box(station, [0.09, 0.1 + b * 0.075, 0.025], [-0.3 + b * 0.2, 1.3, -0.69], dark);
      box(station, [0.75, 0.12, 0.7], [0, 0.51, 0.7], dark);
      box(station, [0.75, 0.8, 0.12], [0, 0.9, 1.03], dark);
      box(station, [0.12, 0.5, 0.12], [0, 0.23, 0.7], trim);
      const person = new THREE.Group(); station.add(person);
      const shirt = material(["#6b9cac", "#827fac", "#5b9f98", "#a8876a"][index % 4]);
      box(person, [0.56, 0.63, 0.35], [0, 0.94, 0.62], shirt);
      sphere(person, 0.24, [0, 1.53, 0.58], skin);
      const cap = sphere(person, 0.25, [0, 1.62, 0.6], hair); cap.scale.y = 0.6;
      for (const x of [-0.17, 0.17]) { box(person, [0.2, 0.43, 0.25], [x, 0.42, 0.37], dark); box(person, [0.22, 0.14, 0.4], [x, 0.18, 0.24], dark); }
      const arms = new THREE.Group(); person.add(arms);
      for (const x of [-0.35, 0.35]) { const arm = box(arms, [0.17, 0.17, 0.6], [x, 1.06, 0.26], shirt); arm.rotation.x = -0.12; sphere(arms, 0.09, [x, 1.05, -0.05], skin); }
      const ring = new THREE.Mesh(ringGeometry, screen); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.02, 0.67); station.add(ring);
      stations.set(seat.agent, { person, arms, light: screen, ring, state: seat.state });
    });
    releaseFurniture = batchFixedFurniture(scene, furniture);
    function update(next: OfficeSeat[], selected: string) {
      next.forEach(seat => {
        const station = stations.get(seat.agent)!;
        station.state = seat.state; station.person.visible = seat.state !== "not_selected";
        station.light.color.set(officeColors[seat.state]); station.ring.visible = selected === seat.agent;
        station.arms.rotation.x = 0; station.person.rotation.y = 0;
      });
    }
    return {
      update,
      resize(width: number, height: number) {
        renderer.setSize(width, height, false);
        const aspect = width / height, vertical = Math.max(9.5, 12 / aspect);
        camera.left = -vertical * aspect; camera.right = vertical * aspect; camera.top = vertical; camera.bottom = -vertical;
        camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        return seats.map(seat => { const point = new THREE.Vector3(seat.x, 2.35, seat.z + 0.6).project(camera); return { agent: seat.agent, left: (point.x + 1) * 50, top: (1 - point.y) * 50 }; });
      },
      render(time: number, animate: boolean) {
        stations.forEach((station, agent) => {
          const moving = animate && station.state === "in_progress";
          station.arms.rotation.x = moving ? Math.sin(time / 150 + agent.length) * 0.055 : 0;
          station.person.rotation.y = moving ? Math.sin(time / 1200 + agent.length) * 0.04 : 0;
        });
        renderer.render(scene, camera);
      },
      dispose,
    };
  } catch (error) { dispose(); throw error; }
}
