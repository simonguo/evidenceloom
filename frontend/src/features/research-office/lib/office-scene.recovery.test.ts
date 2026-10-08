import * as THREE from "three";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createOfficeScene } from "./office-scene";
import type { OfficeSeat } from "./office-model";

const controls = vi.hoisted(() => ({ construct: vi.fn(), failGeometry: false }));
vi.mock("three", async original => {
  const actual = await original<typeof import("three")>();
  return { ...actual, WebGLRenderer: controls.construct, TorusGeometry: class extends actual.TorusGeometry {
    constructor(...args: ConstructorParameters<typeof actual.TorusGeometry>) {
      if (controls.failGeometry) throw new Error("Owned geometry failure");
      super(...args);
    }
  } };
});
const renderer = { setPixelRatio: vi.fn(), setSize: vi.fn(), render: vi.fn(), dispose: vi.fn(), forceContextLoss: vi.fn(), outputColorSpace: "" };
const seats: OfficeSeat[] = [{ agent: "Market Analyst", team: "Analyst Team", number: 1, x: 0, z: 0, state: "in_progress" }];
beforeEach(() => {
  controls.failGeometry = false;
  for (const mock of [renderer.setPixelRatio, renderer.setSize, renderer.render, renderer.dispose, renderer.forceContextLoss]) mock.mockReset();
  controls.construct.mockReset().mockImplementation(function () { return renderer; });
});
afterEach(() => vi.restoreAllMocks());

it.each(["renderer setup", "geometry setup"])("releases the allocated renderer when %s fails before returning a scene", stage => {
  const geometry = vi.spyOn(THREE.BufferGeometry.prototype, "dispose"), material = vi.spyOn(THREE.Material.prototype, "dispose");
  if (stage === "renderer setup") renderer.setPixelRatio.mockImplementationOnce(() => { throw new Error("Owned renderer setup failure"); });
  else controls.failGeometry = true;
  expect(() => createOfficeScene(document.createElement("canvas"), seats)).toThrow(/Owned/);
  expect(renderer.dispose).toHaveBeenCalledTimes(1);
  expect(renderer.forceContextLoss).toHaveBeenCalledTimes(1);
  if (stage === "geometry setup") { expect(geometry).toHaveBeenCalled(); expect(material).toHaveBeenCalled(); }
});

it("continues cleanup after individual disposal errors and releases each scene only once", () => {
  const geometry = vi.spyOn(THREE.BufferGeometry.prototype, "dispose").mockImplementationOnce(() => { throw new Error("Owned buffer disposal failure"); });
  const material = vi.spyOn(THREE.Material.prototype, "dispose");
  renderer.dispose.mockImplementationOnce(() => { throw new Error("Owned renderer disposal failure"); });
  const office = createOfficeScene(document.createElement("canvas"), seats);
  expect(() => office.dispose()).not.toThrow();
  expect(geometry.mock.calls.length).toBeGreaterThan(1); expect(material).toHaveBeenCalled();
  expect(renderer.forceContextLoss).toHaveBeenCalledTimes(1);
  const released = [geometry.mock.calls.length, material.mock.calls.length];
  office.dispose();
  expect([geometry.mock.calls.length, material.mock.calls.length]).toEqual(released);
  expect(renderer.dispose).toHaveBeenCalledTimes(1);
});
