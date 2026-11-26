import * as THREE from "three";
import { officeColors, officeRoomDepth, officeRooms, type OfficeSeat } from "./office-model";
import { batchFixedFurniture } from "./fixed-furniture";

type Station = { person: THREE.Group; arms: THREE.Group; light: THREE.MeshBasicMaterial; ring: THREE.Mesh; halo: THREE.Mesh; state: OfficeSeat["state"] };
export type OfficeAnchor = { left: number; top: number } & ({ agent: string; width: number } | { team: string });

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
    camera.position.set(0, 29, 23);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xc6dfff, 0x18241e, 2.1));
    const light = new THREE.DirectionalLight(0xffe4c5, 2.4);
    light.position.set(-9, 15, 5);
    scene.add(light);
    const material = (color: string) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.15 }); materials.add(m); return m; };
    const dark = material("#202c33"), desk = material("#94785f"), trim = material("#7b8b8f");
    const hair = material("#242632");
    const glass = new THREE.MeshStandardMaterial({
      color: "#82aabf", roughness: 0.24, metalness: 0.1, transparent: true, opacity: 0.35, depthWrite: false,
    });
    materials.add(glass);
    const floor = material("#38404b");
    const leaves = material("#417866"), leafTips = material("#6e9673"), planter = material("#ad9f8a");
    const skins = ["#d5a07c", "#97674b", "#e2b391", "#bf8868"].map(material);
    const shirts = ["#8ba6c1", "#8b9c91", "#a59aba", "#ba9781"].map(material);
    const darkShadow = new THREE.MeshBasicMaterial({ color: "#13191d", opacity: 0.24, transparent: true, depthWrite: false });
    materials.add(darkShadow);
    const boxGeometry = new THREE.BoxGeometry(1, 1, 1); geometries.add(boxGeometry);
    const fixedParents = new Set<THREE.Object3D>([scene]);
    const furniture: THREE.Mesh[] = [];
    function box(parent: THREE.Object3D, dimensions: [number, number, number], position: [number, number, number], mat: THREE.Material) {
      const mesh = new THREE.Mesh(boxGeometry, mat); mesh.scale.set(...dimensions); mesh.position.set(...position); parent.add(mesh);
      if (fixedParents.has(parent) && !mat.transparent) furniture.push(mesh);
      return mesh;
    }
    function sphere(parent: THREE.Object3D, radius: number, position: [number, number, number], mat: THREE.Material) {
      const geometry = new THREE.SphereGeometry(radius, 12, 8); geometries.add(geometry);
      const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(...position); parent.add(mesh); return mesh;
    }
    box(scene, [27.8, 0.45, 16.2], [0, -0.31, 0.12], dark);
    box(scene, [27.65, 0.08, 16.04], [0, -0.075, 0.12], floor);
    box(scene, [27.7, 0.08, 0.07], [0, -0.23, 8.22], trim);

    // The window wall and low glass partitions leave the desks readable from above.
    box(scene, [27.6, 0.1, 0.17], [0, 1.53, -7.88], dark);
    for (let column = 0; column < 10; column++) {
      const x = -12.42 + column * 2.76;
      box(scene, [2.7, 1.43, 0.06], [x, 0.76, -7.88], glass);
      box(scene, [0.06, 1.52, 0.13], [x - 1.36, 0.76, -7.88], trim);
    }
    for (const room of Object.values(officeRooms)) {
      const flooring = material(room.flooring);
      const edge = material(room.accent);
      box(scene, [room.width, 0.045, officeRoomDepth], [room.x, -0.015, room.z], flooring);
      for (const direction of [-1, 1]) {
        const x = room.x + direction * room.width / 2;
        box(scene, [0.06, 0.035, officeRoomDepth], [x, 0.009, room.z], edge);
        box(scene, [0.06, 0.72, 2.3], [x, 0.36, room.z - 1.0], glass);
        for (const z of [room.z - 2.15, room.z + 0.15]) {
          box(scene, [0.07, 0.72, 0.07], [x, 0.36, z], trim);
        }
      }
      box(scene, [room.width, 0.035, 0.06], [room.x, 0.009, room.z + officeRoomDepth / 2], edge);
      box(scene, [room.width, 0.035, 0.06], [room.x, 0.009, room.z - officeRoomDepth / 2], edge);
    }
    function plant(x: number, z: number) {
      box(scene, [0.45, 0.42, 0.45], [x, 0.21, z], planter);
      sphere(scene, 0.29, [x, 0.61, z], leaves);
      sphere(scene, 0.19, [x - 0.14, 0.87, z + 0.06], leafTips);
      sphere(scene, 0.22, [x + 0.14, 0.76, z - 0.13], leaves);
    }
    plant(-12.6, -5.85);
    plant(12.58, -5.8);
    plant(-12.8, 5.78);
    plant(12.73, 4.95);

    // The trading wall and review whiteboard identify rooms without fake price data.
    box(scene, [2.1, 1.0, 0.12], [11.35, 0.9, -6.65], dark);
    const display = material("#466d7a"), paper = material("#d1c0a4");
    for (const x of [10.7, 11.35, 12.0]) box(scene, [0.43, 0.53, 0.03], [x, 0.94, -6.57], display);
    box(scene, [1.65, 0.85, 0.09], [-11.5, 0.72, 1.45], paper);
    for (const x of [-9.52, 4.7, 8.29]) box(scene, [0.45, 0.42, 0.92], [x, 0.23, 5.9], desk);
    const stations = new Map<string, Station>();
    const ringGeometry = new THREE.TorusGeometry(0.72, 0.042, 6, 32); geometries.add(ringGeometry);
    const haloGeometry = new THREE.CircleGeometry(1.18, 32); geometries.add(haloGeometry);
    const workGlow = new THREE.MeshBasicMaterial({ color: officeColors.in_progress, transparent: true, opacity: 0.24, depthWrite: false }); materials.add(workGlow);
    seats.forEach((seat, index) => {
      const station = new THREE.Group(); station.position.set(seat.x, 0, seat.z); scene.add(station);
      fixedParents.add(station);
      box(station, [2.38, 0.023, 2.3], [0.04, 0.023, 0.14], darkShadow);
      box(station, [2.37, 0.12, 1.25], [0, 0.9, -0.4], desk);
      for (const x of [-1, 1]) box(station, [0.12, 0.9, 0.9], [x, 0.4, -0.4], dark);
      box(station, [1.12, 0.73, 0.1], [0, 1.38, -0.78], dark);
      const screen = new THREE.MeshBasicMaterial({ color: officeColors[seat.state] }); materials.add(screen);
      box(station, [0.98, 0.57, 0.02], [0, 1.4, -0.714], screen);
      box(station, [0.07, 0.23, 0.07], [0, 1.07, -0.78], trim);
      box(station, [0.68, 0.045, 0.25], [0, 0.99, -0.05], dark);
      box(station, [0.28, 0.023, 0.36], [-0.78, 0.98, -0.28], paper);
      box(station, [0.13, 0.17, 0.14], [0.86, 1.02, -0.43], trim);
      // Neutral bars suggest a workstation, never fabricated prices or research data.
      for (let b = 0; b < 4; b++) box(station, [0.09, 0.1 + b * 0.075, 0.025], [-0.3 + b * 0.2, 1.3, -0.69], dark);
      box(station, [0.75, 0.12, 0.7], [0, 0.51, 0.7], dark);
      box(station, [0.75, 0.8, 0.12], [0, 0.9, 1.03], dark);
      box(station, [0.12, 0.5, 0.12], [0, 0.23, 0.7], trim);
      const person = new THREE.Group(); station.add(person);
      const shirt = shirts[index % shirts.length], skin = skins[(index + Math.floor(index / 3)) % skins.length];
      box(person, [0.56, 0.63, 0.35], [0, 0.94, 0.62], shirt);
      sphere(person, 0.24, [0, 1.53, 0.58], skin);
      const cap = sphere(person, 0.25, [0, 1.62, 0.6], hair); cap.scale.y = 0.6;
      for (const x of [-0.17, 0.17]) { box(person, [0.2, 0.43, 0.25], [x, 0.42, 0.37], dark); box(person, [0.22, 0.14, 0.4], [x, 0.18, 0.24], dark); }
      const arms = new THREE.Group(); person.add(arms);
      for (const x of [-0.35, 0.35]) { const arm = box(arms, [0.17, 0.17, 0.6], [x, 1.06, 0.26], shirt); arm.rotation.x = -0.12; sphere(arms, 0.09, [x, 1.05, -0.05], skin); }
      const ring = new THREE.Mesh(ringGeometry, screen); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.045, 0.67); station.add(ring);
      const halo = new THREE.Mesh(haloGeometry, workGlow); halo.rotation.x = -Math.PI / 2; halo.position.set(0, 0.04, 0.67); station.add(halo);
      stations.set(seat.agent, { person, arms, light: screen, ring, halo, state: seat.state });
    });
    releaseFurniture = batchFixedFurniture(scene, furniture);
    function update(next: OfficeSeat[], selected: string) {
      next.forEach(seat => {
        const station = stations.get(seat.agent)!;
        station.state = seat.state; station.person.visible = seat.state !== "not_selected";
        station.light.color.set(officeColors[seat.state]);
        if (seat.state === "not_selected") station.light.color.multiplyScalar(0.4);
        station.halo.visible = seat.state === "in_progress";
        station.ring.visible = selected === seat.agent || station.halo.visible;
        station.arms.rotation.x = 0; station.person.rotation.y = 0;
      });
    }
    return {
      update,
      resize(width: number, height: number): OfficeAnchor[] {
        renderer.setSize(width, height, false);
        const aspect = width / height;
        const vertical = Math.max(7.8, 14.65 / aspect);
        const horizontal = vertical * aspect;
        camera.left = -horizontal; camera.right = horizontal; camera.top = vertical; camera.bottom = -vertical;
        camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        const project = (x: number, y: number, z: number) => {
          const point = new THREE.Vector3(x, y, z).project(camera);
          return { left: (point.x + 1) * 50, top: (1 - point.y) * 50 };
        };
        return [
          ...seats.map(seat => ({
            agent: seat.agent, ...project(seat.x, 0.2, seat.z + 1.4),
            width: Math.min(146, 0.91 * (officeRooms[seat.team].spacing || 4.7) * width / (2 * horizontal)),
          })),
          ...Object.entries(officeRooms).map(([team, room]) => ({
            team, ...project(room.x - room.width / 2 + 0.3, 0.55, room.z - 2.54),
          })),
        ];
      },
      render(time: number, animate: boolean) {
        stations.forEach((station, agent) => {
          const moving = animate && station.state === "in_progress";
          const pulse = moving ? Math.sin(time / 280 + agent.length) * 0.14 : 0;
          station.ring.scale.setScalar(station.halo.visible ? 1.42 + pulse : 1);
          station.halo.scale.setScalar(1 + pulse);
          station.arms.rotation.x = moving ? Math.sin(time / 125 + agent.length) * 0.14 : 0;
          station.person.rotation.y = moving ? Math.sin(time / 700 + agent.length) * 0.075 : 0;
        });
        renderer.render(scene, camera);
      },
      dispose,
    };
  } catch (error) { dispose(); throw error; }
}
