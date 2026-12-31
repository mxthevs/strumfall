// The five frets at the strikeline. A pressed one rises and lights up. An open note lifts all of them a little less, and
// turns their centers yellow.
import * as THREE from "three";
import { FRETS } from "../../chart/chart";
import type { HighwayMoment } from "./highway-state";
import { laneX } from "./lanes";
import { lathe } from "./shapes";
import { paintOf } from "./theme";

export function createFrets(scene: THREE.Scene) {
  const ring = lathe([
    [0.4, 0],
    [0.475, 0],
    [0.485, 0.03],
    [0.46, 0.065],
    [0.41, 0.07],
    [0.4, 0.03],
  ]);
  const well = new THREE.CircleGeometry(0.41, 40).rotateX(-Math.PI / 2);
  const rim = lathe([
    [0.27, 0.05],
    [0.385, 0.03],
    [0.395, 0.07],
    [0.37, 0.115],
    [0.29, 0.13],
    [0.27, 0.11],
  ]);
  const inset = lathe([
    [0.235, 0.1],
    [0.27, 0.115],
    [0.275, 0.1],
  ]);
  const button = lathe([
    [0.24, 0.09],
    [0.2, 0.12],
    [0.12, 0.143],
    [0, 0.15],
  ]);
  const stem = new THREE.CylinderGeometry(0.31, 0.33, 0.5, 32, 1, true).translate(0, -0.19, 0);
  const chrome = new THREE.MeshStandardMaterial({
    color: "#dfe4e3",
    metalness: 1,
    roughness: 0.3,
    envMapIntensity: 0.42,
  });
  const black = new THREE.MeshStandardMaterial({ color: "#060707", roughness: 0.6 });
  const gray = new THREE.MeshStandardMaterial({ color: "#3a3f40", metalness: 0.9, roughness: 0.4 });
  const yellow = new THREE.Color("#ffee10");

  const all = FRETS.map((lane) => {
    const color = paintOf(lane);
    const paint = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.45,
      clearcoat: 0.3,
      envMapIntensity: 0.35,
      emissive: color,
      emissiveIntensity: 0.06,
    });
    const lamp = new THREE.MeshStandardMaterial({
      color: "#3d4344",
      metalness: 0.75,
      roughness: 0.35,
      envMapIntensity: 0.6,
      emissive: color,
      emissiveIntensity: 0,
    });
    const head = new THREE.Group();
    head.add(
      new THREE.Mesh(rim, chrome),
      new THREE.Mesh(inset, paint),
      new THREE.Mesh(button, lamp),
      new THREE.Mesh(stem, gray),
    );
    const floor = new THREE.Mesh(well, black);
    floor.position.y = 0.012;
    const group = new THREE.Group();
    group.add(new THREE.Mesh(ring, paint), floor, head);
    group.position.y = 0.045;
    scene.add(group);
    return { lane, group, head, paint, lamp, press: 0, core: 0 };
  });

  return {
    /** Moves the frets on by `step` seconds. Gives how far each one is up, from 0 to 1. */
    draw({ song, held }: HighwayMoment, isLifted: boolean, step: number) {
      return all.map((fret) => {
        const goal = held[fret.lane - 1] ? 1 : isLifted ? 0.65 : 0;
        const toCore = isLifted ? 45 : 14;
        fret.core += (Number(isLifted) - fret.core) * Math.min(1, step * toCore);
        fret.press += (goal - fret.press) * Math.min(1, step * (goal ? 38 : 20));
        fret.group.position.x = laneX(fret.lane, song.isMirrored);
        fret.head.position.y = 0.2 * fret.press;
        fret.lamp.emissive.copy(paintOf(fret.lane)).lerp(yellow, fret.core);
        fret.lamp.emissiveIntensity = fret.press * 0.85 + fret.core * 1.35;
        fret.paint.emissiveIntensity = 0.06 + fret.press * 0.2;
        return fret.press;
      });
    },
  };
}
