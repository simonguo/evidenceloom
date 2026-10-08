import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Scene, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { batchFixedFurniture } from "./fixed-furniture";

it("preserves fixed furniture placement and material identity without capturing moving figures", () => {
  const scene = new Scene(), geometry = new BoxGeometry(), material = new MeshBasicMaterial();
  const room = new Group(); room.position.set(2, 0, -3); room.rotation.y = 0.4; scene.add(room);
  const boxes = [new Mesh(geometry, material), new Mesh(geometry, material)];
  boxes.forEach((box, i) => { box.position.set(i * 4, 1, -2); box.scale.set(2.5, 0.12, 1.25); room.add(box); });
  const figure = new Mesh(geometry, material); room.add(figure);
  scene.updateMatrixWorld(true);
  const transforms = boxes.map(box => box.matrixWorld.clone());
  const release = batchFixedFurniture(scene, boxes);
  const batch = scene.children.find(child => child instanceof InstancedMesh) as InstancedMesh;
  expect(batch.count).toBe(2); expect(batch.material).toBe(material); expect(batch.geometry).toBe(geometry);
  expect(figure.parent).toBe(room);
  expect(boxes.every(box => box.parent === null)).toBe(true);
  transforms.forEach((expected, index) => {
    const actual = new Matrix4(); batch.getMatrixAt(index, actual);
    actual.elements.forEach((value, i) => expect(value).toBeCloseTo(expected.elements[i], 5));
    expect(batch.boundingSphere!.containsPoint(new Vector3().setFromMatrixPosition(actual))).toBe(true);
  });
  const dispose = vi.fn(); batch.addEventListener("dispose", dispose);
  const geometryDisposal = vi.spyOn(geometry, "dispose"), materialDisposal = vi.spyOn(material, "dispose");
  release();
  expect(dispose).toHaveBeenCalledOnce(); expect(batch.parent).toBeNull();
  expect(geometryDisposal).not.toHaveBeenCalled(); expect(materialDisposal).not.toHaveBeenCalled();
  geometry.dispose(); material.dispose();
});

it("keeps separate workstation colors independent and leaves singletons intact", () => {
  const scene = new Scene(), geometry = new BoxGeometry();
  const screen = new MeshBasicMaterial({ color: "cyan" }), desk = new MeshBasicMaterial({ color: "blue" });
  const boxes = [new Mesh(geometry, screen), new Mesh(geometry, desk), new Mesh(geometry, desk)];
  boxes.forEach(box => scene.add(box));
  const release = batchFixedFurniture(scene, boxes);
  const batch = scene.children.find(child => child instanceof InstancedMesh) as InstancedMesh;
  expect(boxes[0].parent).toBe(scene); expect(batch.count).toBe(2); expect(batch.material).toBe(desk);
  screen.color.set("green");
  expect((batch.material as MeshBasicMaterial).color.getHexString()).toBe("0000ff");
  release(); geometry.dispose(); screen.dispose(); desk.dispose();
});
