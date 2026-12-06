import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { capsuleOrbit, type Capsule } from "@/lib/capsules";
import { COSMIC_EFFECTS } from "@/lib/cosmic-effects";
import { LAUNCH } from "@/lib/launch";
import { getAssets, HALF, RADIUS, tierScale } from "./capsule-mesh";
import { getGlowTexture, getLockTexture, getScrollTexture } from "./textures";

const ANCHOR_DISTANCE = 2.1;
const CHASE_DISTANCE = 1.55;
const CHASE_SIDE = 0.7;
const OPEN_OFFSET = HALF * 1.5;
const SHEET_W = HALF * 0.9;
const SHEET_H = 0.34;
const SHEET_X = RADIUS + 0.06;
const SCROLL_Y = HALF * 0.5;
const TUBE_RADIUS = RADIUS * 0.5;
const CAPSULE_LENGTH = HALF * 2 + RADIUS * 2;
const TRAIL = 34;
const SPEED_LINE_COUNT = 36;
const UP = new THREE.Vector3(0, 1, 0);
const ROLL_Z = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function makeSpeedLines(count: number) {
  let seed = 19;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const lines = Array.from({ length: count }, () => {
    const angle = rand() * Math.PI * 2;
    const radius = 0.32 + rand() * 1.25;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      phase: rand() * 4,
      length: 0.22 + rand() * 0.85,
      speed: 5 + rand() * 7,
    };
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 6), 3));
  return { geometry, lines };
}

export function LaunchSequence({ capsule, onDone }: { capsule: Capsule; onDone: () => void }) {
  const { geometry, material } = getAssets();
  const tier = capsule.tier;
  const cosmic = tier === "cosmic";
  const glowStrength = cosmic ? COSMIC_EFFECTS.glow : 1;
  const trailCount = cosmic ? COSMIC_EFFECTS.launchTrail : TRAIL;
  const accent = tier === "cosmic" ? "#bfe9ff" : tier === "vip" ? "#ffc53d" : "#2ee6ff";
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const orbit = useMemo(() => capsuleOrbit(capsule.id, tier), [capsule.id, tier]);
  const glow = getGlowTexture();
  const lock = getLockTexture();
  const scrollTex = getScrollTexture(tier);
  const flashColor = useMemo(
    () => new THREE.Color(accent).multiplyScalar(6 * glowStrength),
    [accent, glowStrength],
  );
  const speedLines = useMemo(
    () => makeSpeedLines(cosmic ? COSMIC_EFFECTS.speedLines : SPEED_LINE_COUNT),
    [cosmic],
  );

  const root = useRef<THREE.Group>(null);
  const glassHalf = useRef<THREE.Group>(null);
  const sheet = useRef<THREE.Mesh>(null);
  const tube = useRef<THREE.Mesh>(null);
  const seamFlash = useRef<THREE.Sprite>(null);
  const lockSprite = useRef<THREE.Sprite>(null);
  const ring = useRef<THREE.Mesh>(null);
  const flame = useRef<THREE.Group>(null);
  const shockwave = useRef<THREE.Mesh>(null);
  const streaks = useRef<THREE.LineSegments>(null);
  const streakMaterial = useRef<THREE.LineBasicMaterial>(null);
  const trailRefs = useRef<(THREE.Sprite | null)[]>([]);

  const state = useRef({
    started: -1,
    done: false,
    launchFrom: new THREE.Vector3(),
    launchScale: 1,
    trail: Array.from({ length: trailCount }, () => new THREE.Vector3()),
    trailCount: 0,
    tmp: {
      forward: new THREE.Vector3(),
      target: new THREE.Vector3(),
      ctrl: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      prev: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      side: new THREE.Vector3(),
      desired: new THREE.Vector3(),
      look: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      cameraQuat: new THREE.Quaternion(),
      lookMatrix: new THREE.Matrix4(),
    },
  });

  useEffect(() => {
    if (controls) controls.enabled = false;
    return () => {
      if (controls) controls.enabled = true;
    };
  }, [controls]);

  useEffect(() => () => speedLines.geometry.dispose(), [speedLines]);

  const visibleScale = () => {
    const persp = camera as THREE.PerspectiveCamera;
    const visH = 2 * ANCHOR_DISTANCE * Math.tan(THREE.MathUtils.degToRad(persp.fov / 2));
    const visW = visH * (size.width / size.height);
    return (Math.min(visW * 0.5, visH * 0.42) / CAPSULE_LENGTH) * (cosmic ? 0.8 : 1);
  };

  const orbitTarget = (t: number, out: THREE.Vector3) => {
    const angle = orbit.angle + t * orbit.speed;
    return out.set(
      Math.cos(angle) * orbit.radius,
      orbit.height + Math.sin(t * 0.7 + orbit.phase) * 0.08,
      Math.sin(angle) * orbit.radius,
    );
  };

  useFrame(({ clock }, delta) => {
    const g = root.current;
    if (!g) return;
    const s = state.current;
    const now = clock.elapsedTime;
    if (s.started < 0) s.started = now;
    const t = now - s.started;
    const dt = Math.min(delta, 0.05);
    const {
      forward,
      target,
      ctrl,
      pos,
      prev,
      dir,
      side,
      desired,
      look,
      quat,
      cameraQuat,
      lookMatrix,
    } = s.tmp;

    if (t < LAUNCH.ignite) {
      camera.getWorldDirection(forward);
      g.position.copy(camera.position).addScaledVector(forward, ANCHOR_DISTANCE);
      g.quaternion.copy(camera.quaternion).multiply(ROLL_Z);
      const scale = visibleScale() * (0.6 + 0.4 * easeOut(span(t, 0, LAUNCH.appearEnd)));
      g.scale.setScalar(scale);
      s.launchFrom.copy(g.position);
      s.launchScale = scale;
    } else {
      const f = span(t, LAUNCH.ignite, LAUNCH.arrive);
      const e = easeInOut(f);
      const zoom = easeInOut(span(t, LAUNCH.arrive - 0.8, LAUNCH.finish));
      orbitTarget(now, target);
      ctrl.copy(s.launchFrom).lerp(target, 0.5);
      ctrl.y += 4;
      prev.copy(g.position);
      const inv = 1 - e;
      pos
        .copy(s.launchFrom)
        .multiplyScalar(inv * inv)
        .addScaledVector(ctrl, 2 * inv * e)
        .addScaledVector(target, e * e);
      g.position.copy(pos);
      g.scale.setScalar(
        THREE.MathUtils.lerp(s.launchScale, tierScale(tier), easeOut(span(f, 0.45, 1))),
      );
      dir.copy(pos).sub(prev);
      if (dir.lengthSq() > 1e-8) forward.copy(dir).normalize();
      else forward.copy(target).sub(s.launchFrom).normalize();
      quat.setFromUnitVectors(UP, forward);
      g.quaternion.slerp(quat, 1 - Math.exp(-dt * 12));

      side.crossVectors(forward, UP);
      if (side.lengthSq() < 0.001) side.set(1, 0, 0);
      else side.normalize();
      const chaseDistance = THREE.MathUtils.lerp(CHASE_DISTANCE, 6.2, zoom);
      const sideDistance = THREE.MathUtils.lerp(CHASE_SIDE, 2.4, zoom);
      desired
        .copy(pos)
        .addScaledVector(forward, -chaseDistance)
        .addScaledVector(side, sideDistance);
      desired.y += THREE.MathUtils.lerp(0.25, 1.1, zoom);
      camera.position.lerp(desired, 1 - Math.exp(-dt * 9));

      const ignitionShake = span(t, LAUNCH.ignite, LAUNCH.ignite + 0.22);
      const shake = (1 - zoom) * ignitionShake * 0.055;
      camera.position.addScaledVector(side, Math.sin(now * 83) * shake);
      camera.position.y += Math.sin(now * 67) * shake * 0.65;
      look.copy(pos).addScaledVector(forward, 0.35);
      lookMatrix.lookAt(camera.position, look, UP);
      cameraQuat.setFromRotationMatrix(lookMatrix);
      camera.quaternion.slerp(cameraQuat, 1 - Math.exp(-dt * 11));
      camera.rotateZ(Math.sin(now * 59) * shake * 0.45);

      const trailFade = 1 - span(t, LAUNCH.arrive, LAUNCH.finish);
      const oldest = s.trail.pop();
      if (oldest) s.trail.unshift(oldest.copy(pos));
      s.trailCount = Math.min(trailCount, s.trailCount + 1);
      trailRefs.current.forEach((sprite, i) => {
        if (!sprite) return;
        const visible = i < s.trailCount && trailFade > 0;
        sprite.visible = visible;
        if (!visible) return;
        const pt = s.trail[i];
        if (pt) sprite.position.copy(pt);
        const k = 1 - i / trailCount;
        const sc = g.scale.x * 0.55 * k * (1 - f * 0.4);
        sprite.scale.set(sc, sc, 1);
        (sprite.material as THREE.SpriteMaterial).opacity = 0.75 * k * trailFade * glowStrength;
      });

      if (streaks.current && streakMaterial.current) {
        const streakFade = span(t, LAUNCH.ignite, LAUNCH.ignite + 0.25) * (1 - zoom);
        streaks.current.visible = streakFade > 0.01;
        streaks.current.position.copy(camera.position);
        streaks.current.quaternion.copy(camera.quaternion);
        streakMaterial.current.opacity = streakFade * 0.72 * glowStrength;
        const attribute = speedLines.geometry.getAttribute("position") as THREE.BufferAttribute;
        const values = attribute.array as Float32Array;
        speedLines.lines.forEach((line, i) => {
          const z = -0.8 - ((now * line.speed + line.phase) % 4);
          values[i * 6] = line.x;
          values[i * 6 + 1] = line.y;
          values[i * 6 + 2] = z;
          values[i * 6 + 3] = line.x * 1.04;
          values[i * 6 + 4] = line.y * 1.04;
          values[i * 6 + 5] = z - line.length;
        });
        attribute.needsUpdate = true;
      }

      if (t >= LAUNCH.finish && !s.done) {
        s.done = true;
        onDone();
      }
    }

    if (glassHalf.current) {
      const close = easeInOut(span(t, LAUNCH.insertEnd, LAUNCH.closeEnd));
      glassHalf.current.position.y = OPEN_OFFSET * (1 - close);
    }

    const roll = easeInOut(span(t, LAUNCH.appearEnd, LAUNCH.rollEnd));
    if (sheet.current) {
      const h = SHEET_H * (1 - roll);
      sheet.current.visible = roll < 0.999;
      sheet.current.scale.set(Math.max(h, 0.0001), SHEET_W, 1);
      sheet.current.position.set(SHEET_X + h / 2, SCROLL_Y, 0);
      (sheet.current.material as THREE.MeshBasicMaterial).opacity = easeOut(
        span(t, 0, LAUNCH.appearEnd),
      );
    }
    if (tube.current) {
      const insert = easeInOut(span(t, LAUNCH.rollEnd, LAUNCH.insertEnd));
      const radius = THREE.MathUtils.lerp(0.012, TUBE_RADIUS, roll);
      tube.current.scale.set(radius / TUBE_RADIUS, 1, radius / TUBE_RADIUS);
      tube.current.position.set(
        THREE.MathUtils.lerp(SHEET_X + SHEET_H * (1 - roll), 0, insert),
        SCROLL_Y,
        0,
      );
    }

    const flash = span(t, LAUNCH.closeEnd, LAUNCH.closeEnd + 0.6);
    const flashOn = t >= LAUNCH.closeEnd && flash < 1;
    if (seamFlash.current) {
      seamFlash.current.visible = flashOn;
      const sc = 0.4 + easeOut(flash) * 1.6;
      seamFlash.current.scale.set(sc, sc, 1);
      (seamFlash.current.material as THREE.SpriteMaterial).opacity = (1 - flash) * glowStrength;
    }
    if (ring.current)
      ring.current.scale.setScalar(flashOn ? 1 + Math.sin(flash * Math.PI) * 0.5 : 1);
    if (lockSprite.current) {
      const l = span(t, LAUNCH.closeEnd, LAUNCH.ignite + 0.2);
      lockSprite.current.visible = t >= LAUNCH.closeEnd && l < 1;
      const sc = 0.16 + easeOut(Math.min(1, l * 3)) * 0.1;
      lockSprite.current.scale.set(sc, sc, 1);
      (lockSprite.current.material as THREE.SpriteMaterial).opacity =
        l < 0.7 ? 1 : 1 - (l - 0.7) / 0.3;
    }

    if (flame.current) {
      const ign = span(t, LAUNCH.ignite - 0.35, LAUNCH.ignite + 0.2);
      flame.current.visible = ign > 0;
      const fade = 1 - span(t, LAUNCH.arrive - 0.8, LAUNCH.finish - 0.2);
      flame.current.scale.setScalar(ign * fade * (0.95 + Math.sin(now * 40) * 0.14));
    }

    if (shockwave.current) {
      const w = span(t, LAUNCH.ignite, LAUNCH.ignite + 1.3);
      shockwave.current.visible = tier !== "standard" && t >= LAUNCH.ignite && w < 1;
      shockwave.current.position.copy(s.launchFrom);
      shockwave.current.quaternion.copy(camera.quaternion);
      shockwave.current.scale.setScalar(0.3 + easeOut(w) * 9);
      (shockwave.current.material as THREE.MeshBasicMaterial).opacity =
        0.9 * (1 - w) * glowStrength;
    }
  });

  return (
    <>
      <group ref={root}>
        <mesh
          geometry={geometry.cylinder}
          material={material.metal[tier]}
          position={[0, -HALF / 2, 0]}
        />
        <mesh
          geometry={geometry.bottomCap}
          material={material.metal[tier]}
          position={[0, -HALF, 0]}
        />
        <mesh
          geometry={geometry.seal}
          material={material.seal[tier]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <group ref={glassHalf} position={[0, OPEN_OFFSET, 0]}>
          <mesh
            geometry={geometry.cylinder}
            material={material.glass[tier]}
            position={[0, HALF / 2, 0]}
          />
          <mesh
            geometry={geometry.topCap}
            material={material.glass[tier]}
            position={[0, HALF, 0]}
          />
        </group>
        <mesh
          ref={ring}
          geometry={geometry.ring}
          material={material.ring[tier]}
          rotation={[Math.PI / 2, 0, 0]}
        />

        <mesh ref={sheet} position={[SHEET_X + SHEET_H / 2, SCROLL_Y, 0]} rotation={[0, 0, 0]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={scrollTex}
            transparent
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={tube} position={[SHEET_X + SHEET_H, SCROLL_Y, 0]}>
          <cylinderGeometry args={[TUBE_RADIUS, TUBE_RADIUS, SHEET_W, 24]} />
          <meshBasicMaterial map={scrollTex} toneMapped={false} />
        </mesh>

        <sprite ref={seamFlash} visible={false}>
          <spriteMaterial
            map={glow}
            color={flashColor}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        <sprite ref={lockSprite} visible={false} position={[0, 0, RADIUS * 1.6]} renderOrder={10}>
          <spriteMaterial
            map={lock}
            color={flashColor}
            transparent
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>

        <group ref={flame} position={[0, -HALF - RADIUS, 0]} visible={false}>
          <pointLight color={accent} intensity={7 * glowStrength} distance={4} decay={2} />
          <mesh position={[0, -0.28, 0]}>
            <coneGeometry args={[0.16, 0.65, 24, 1, true]} />
            <meshBasicMaterial
              color={accent}
              transparent
              opacity={0.38 * glowStrength}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
          <sprite position={[0, -0.05, 0]} scale={[0.28, 0.28, 1]}>
            <spriteMaterial
              map={glow}
              color="#ffffff"
              opacity={glowStrength}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
          <sprite position={[0, -0.2, 0]} scale={[0.44, 0.5, 1]}>
            <spriteMaterial
              map={glow}
              color={accent}
              transparent
              opacity={0.95 * glowStrength}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
          <sprite position={[0, -0.48, 0]} scale={[0.58, 0.72, 1]}>
            <spriteMaterial
              map={glow}
              color={tier === "cosmic" ? "#93c5fd" : tier === "vip" ? "#ff8a1f" : "#3b82f6"}
              transparent
              opacity={0.78 * glowStrength}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        </group>
      </group>

      {Array.from({ length: trailCount }, (_, i) => (
        <sprite
          key={i}
          visible={false}
          ref={(el) => {
            trailRefs.current[i] = el;
          }}
        >
          <spriteMaterial
            map={glow}
            color={accent}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      ))}

      <lineSegments
        ref={streaks}
        geometry={speedLines.geometry}
        visible={false}
        frustumCulled={false}
        renderOrder={20}
      >
        <lineBasicMaterial
          ref={streakMaterial}
          color={accent}
          transparent
          opacity={0}
          depthTest={false}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </lineSegments>

      <mesh ref={shockwave} visible={false}>
        <ringGeometry args={[0.9, 1, 96]} />
        <meshBasicMaterial
          color={flashColor}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}
