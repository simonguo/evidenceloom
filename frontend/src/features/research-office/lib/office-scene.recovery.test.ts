import * as THREE from "three";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createOfficeScene } from "./office-scene";
import { officeRooms, officeSeats, type OfficeSeat } from "./office-model";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";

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

it.each([704, 960, 1088])("keeps named rooms and all station labels inside the %d px floor", width => {
  const task = createFictionalDemoTask("en");
  const scene = createOfficeScene(document.createElement("canvas"), officeSeats(task, "completed"));
  try {
    const anchors = scene.resize(width, 460);
    expect(anchors.filter(anchor => "team" in anchor)).toHaveLength(Object.keys(officeRooms).length);
    const stations = anchors.filter(anchor => "agent" in anchor);
    expect(stations).toHaveLength(12);
    for (const anchor of stations) {
      expect(anchor.left * width / 100 - anchor.width / 2).toBeGreaterThan(0);
      expect(anchor.left * width / 100 + anchor.width / 2).toBeLessThan(width);
      expect(anchor.top).toBeGreaterThan(0);
      expect(anchor.top * 4.6 + 54).toBeLessThan(460);
      const inSameRow = stations.filter(other => other !== anchor && other.top === anchor.top);
      for (const other of inSameRow) {
        expect(Math.abs(anchor.left - other.left) * width / 100).toBeGreaterThanOrEqual((anchor.width + other.width) / 2);
      }
    }
  } finally {
    scene.dispose();
  }
});
