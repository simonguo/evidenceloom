import { InstancedMesh, type Material, type Mesh, type Scene } from "three";

/** Only fixed, opaque boxes sharing the office's unit geometry belong here. */
export function batchFixedFurniture(scene: Scene, boxes: Mesh[]) {
  const groups = new Map<Material | Material[], Mesh[]>();
  for (const box of boxes) {
    const group = groups.get(box.material) ?? [];
    group.push(box);
    groups.set(box.material, group);
  }
  scene.updateMatrixWorld(true);
  const batches: InstancedMesh[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const batch = new InstancedMesh(group[0].geometry, group[0].material, group.length);
    group.forEach((box, index) => {
      batch.setMatrixAt(index, box.matrixWorld);
      box.removeFromParent();
    });
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
    scene.add(batch);
    batches.push(batch);
  }
  return () => batches.forEach(batch => { batch.removeFromParent(); batch.dispose(); });
}
