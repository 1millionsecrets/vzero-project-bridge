import { Sparkles } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { capsuleOrbit, capsuleSocials, type Capsule, type Tier } from "@/lib/capsules";
import { COSMIC_EFFECTS } from "@/lib/cosmic-effects";
import {
  getBrushedTexture,
  getGlowTexture,
  getOwnerTexture,
  getPremiumTexture,
  getSocialTexture,
} from "./textures";

export const RADIUS = 0.13;
export const HALF = 0.2;
export const VIP_SCALE = 1.35;
export const COSMIC_SCALE = COSMIC_EFFECTS.scale;
const COSMIC_TRAIL = COSMIC_EFFECTS.orbitTrail;

export function tierScale(tier: Tier) {
  return tier === "cosmic" ? COSMIC_SCALE : tier === "vip" ? VIP_SCALE : 1;
}

type Assets = ReturnType<typeof createAssets>;
let assets: Assets | null = null;

function tintedMetal(
  brushed: THREE.Texture,
  color: string,
  emissive: string,
  { emissiveIntensity = 0.85, metalness = 0.55, roughness = 0.32 } = {},
) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    metalness,
    roughness,
    map: brushed,
    roughnessMap: brushed,
  });
}

function createAssets() {
  const brushed = getBrushedTexture();
  const cyan = new THREE.Color("#2ee6ff");
  const gold = new THREE.Color("#ffc53d");
  const diamond = new THREE.Color("#dff6ff");
  const diamondGlow = new THREE.Color("#bfe9ff");

  const glass = (color: THREE.Color, intensity: number) =>
    new THREE.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: intensity,
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.6,
    });

  const glowCore = (color: THREE.Color, boost: number) =>
    new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(boost), toneMapped: false });

  const crystal = new THREE.MeshPhysicalMaterial({
    color: "#dff6ff",
    emissive: "#7fbff2",
    emissiveIntensity: 0.62 * COSMIC_EFFECTS.glow,
    metalness: 0.08,
    roughness: 0.045,
    transmission: 0,
    thickness: 0.7,
    ior: 2.1,
    clearcoat: 1,
    clearcoatRoughness: 0.025,
    iridescence: 0,
    iridescenceIOR: 1.8,
    transparent: true,
    opacity: 0.94,
    flatShading: true,
  });

  return {
    geometry: {
      cylinder: new THREE.CylinderGeometry(RADIUS, RADIUS, HALF, 40, 1, true),
      topCap: new THREE.SphereGeometry(RADIUS, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
      bottomCap: new THREE.SphereGeometry(RADIUS, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      inner: new THREE.CapsuleGeometry(RADIUS * 0.45, HALF * 0.7, 8, 16),
      ring: new THREE.TorusGeometry(RADIUS * 1.04, RADIUS * 0.13, 12, 56),
      hit: new THREE.SphereGeometry(0.5, 12, 12),
      seal: new THREE.CircleGeometry(RADIUS, 40),
    },
    material: {
      metal: {
        standard: tintedMetal(brushed, "#3fe4ff", "#0a8fb0"),
        vip: tintedMetal(brushed, "#ffe08a", "#e0a10f", {
          emissiveIntensity: 1.25,
          metalness: 0.9,
          roughness: 0.16,
        }),
        cosmic: crystal,
      },
      glass: {
        standard: glass(cyan, 0.35),
        vip: glass(gold, 0.85),
        cosmic: new THREE.MeshPhysicalMaterial({
          color: "#eafaff",
          emissive: "#a5d8ff",
          emissiveIntensity: 0.85 * COSMIC_EFFECTS.glow,
          roughness: 0.025,
          metalness: 0,
          transmission: 0,
          thickness: 0.9,
          ior: 2.2,
          clearcoat: 1,
          iridescence: 0,
          iridescenceIOR: 1.9,
          transparent: true,
          opacity: 0.78,
          flatShading: true,
        }),
      },
      inner: {
        standard: glowCore(cyan, 1.6),
        vip: glowCore(gold, 3.2),
        cosmic: glowCore(diamond, 4.5 * COSMIC_EFFECTS.glow),
      },
      ring: {
        standard: glowCore(cyan, 3.2),
        vip: glowCore(gold, 7),
        cosmic: glowCore(diamondGlow, 8 * COSMIC_EFFECTS.glow),
      },
      seal: {
        standard: new THREE.MeshStandardMaterial({
          color: "#0b6f88",
          metalness: 1,
          roughness: 0.4,
          side: THREE.DoubleSide,
        }),
        vip: new THREE.MeshStandardMaterial({
          color: "#8f630a",
          metalness: 1,
          roughness: 0.4,
          side: THREE.DoubleSide,
        }),
        cosmic: new THREE.MeshPhysicalMaterial({
          color: "#c8ecff",
          emissive: "#77b9e8",
          emissiveIntensity: 0.7 * COSMIC_EFFECTS.glow,
          metalness: 0.25,
          roughness: 0.08,
          clearcoat: 1,
          flatShading: true,
          side: THREE.DoubleSide,
        }),
      },
      hit: new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      }),
    },
  };
}

export function getAssets() {
  if (!assets) assets = createAssets();
  return assets;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export function CapsuleMesh({
  capsule,
  isNew,
  isFocused,
  onSelect,
  register,
}: {
  capsule: Capsule;
  isNew: boolean;
  isFocused: boolean;
  onSelect: (id: number) => void;
  register: (id: number, obj: THREE.Object3D | null) => void;
}) {
  const { geometry, material } = getAssets();
  const tier = capsule.tier;
  const baseScale = tierScale(tier);
  const orbit = useMemo(() => capsuleOrbit(capsule.id, tier), [capsule.id, tier]);
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Sprite>(null);
  const light = useRef<THREE.PointLight>(null);
  const trail = useRef<(THREE.Sprite | null)[]>([]);
  const progress = useRef(isNew ? 0 : 1);
  const focusScale = useRef(1);
  const glow = getGlowTexture();
  const ownerTexture = getOwnerTexture(capsule.ownerName, tier, capsule.isDemo === true);
  const platforms = capsuleSocials(capsule).map((social) => social.platform);
  const socialTexture = platforms.length > 0 ? getSocialTexture(platforms, tier) : null;
  const premiumTexture = tier === "cosmic" ? getPremiumTexture() : null;

  useFrame(({ clock }, delta) => {
    if (!group.current || !body.current) return;
    const t = clock.elapsedTime;
    if (progress.current < 1) progress.current = Math.min(1, progress.current + delta / 2.6);
    const p = easeOut(progress.current);
    const angle = orbit.angle + t * orbit.speed - (1 - p) * 4;
    const r = orbit.radius * p;
    group.current.position.set(
      Math.cos(angle) * r,
      orbit.height * p + Math.sin(t * 0.7 + orbit.phase) * 0.08,
      Math.sin(angle) * r,
    );
    focusScale.current = THREE.MathUtils.damp(focusScale.current, isFocused ? 1.15 : 1, 6, delta);
    group.current.scale.setScalar(baseScale * focusScale.current * (0.15 + 0.85 * p));
    body.current.rotation.set(Math.PI / 2 + orbit.tilt, t * 0.35 + orbit.phase, -angle);

    if (tier === "cosmic") {
      trail.current.forEach((sprite, i) => {
        if (!sprite) return;
        const offset = (i + 1) * 0.11;
        const k = 1 - i / COSMIC_TRAIL;
        sprite.position.set(Math.sin(angle) * offset, -i * 0.008, -Math.cos(angle) * offset);
        sprite.scale.set(0.24 * k, 0.24 * k, 1);
        (sprite.material as THREE.SpriteMaterial).opacity = 0.68 * k * COSMIC_EFFECTS.glow;
      });
    }

    if (halo.current) {
      const baseHalo = tier === "cosmic" ? 1.2 : tier === "vip" ? 2 : 1;
      const target = isFocused ? baseHalo * 1.25 : baseHalo;
      const s = THREE.MathUtils.damp(halo.current.scale.x, target, 6, delta);
      halo.current.scale.set(s, s, 1);
      const haloMaterial = halo.current.material;
      const baseOpacity =
        tier === "cosmic" ? 0.45 * COSMIC_EFFECTS.glow : tier === "vip" ? 0.7 : 0.3;
      haloMaterial.opacity = THREE.MathUtils.damp(
        haloMaterial.opacity,
        isFocused ? Math.min(baseOpacity * 2, 0.95) : baseOpacity,
        6,
        delta,
      );
    }
    if (light.current) {
      light.current.intensity = THREE.MathUtils.damp(
        light.current.intensity,
        isFocused ? (tier === "cosmic" ? 2.2 * COSMIC_EFFECTS.glow : 1.5) : 0,
        6,
        delta,
      );
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 8) return;
    onSelect(capsule.id);
  };

  return (
    <group
      ref={(obj) => {
        group.current = obj;
        register(capsule.id, obj);
      }}
    >
      <group ref={body}>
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
          geometry={geometry.cylinder}
          material={material.glass[tier]}
          position={[0, HALF / 2, 0]}
        />
        <mesh geometry={geometry.topCap} material={material.glass[tier]} position={[0, HALF, 0]} />
        <mesh
          geometry={geometry.inner}
          material={material.inner[tier]}
          position={[0, HALF * 0.6, 0]}
          scale={[1, 0.55, 1]}
        />
        <mesh
          geometry={geometry.seal}
          material={material.seal[tier]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <mesh
          geometry={geometry.ring}
          material={material.ring[tier]}
          rotation={[Math.PI / 2, 0, 0]}
        />
      </group>

      {tier === "cosmic" && (
        <>
          <Sparkles
            count={COSMIC_EFFECTS.sparkles}
            scale={[0.55, 0.85, 0.55]}
            size={4}
            speed={0.45}
            opacity={0.9 * COSMIC_EFFECTS.glow}
            color="#e8f8ff"
          />
          {premiumTexture && (
            <sprite position={[0, 0.93, 0]} scale={[1.05, 0.32, 1]} renderOrder={5}>
              <spriteMaterial
                map={premiumTexture}
                transparent
                depthWrite={false}
                toneMapped={false}
              />
            </sprite>
          )}
          {Array.from({ length: COSMIC_TRAIL }, (_, i) => (
            <sprite
              key={i}
              ref={(obj) => {
                trail.current[i] = obj;
              }}
              renderOrder={2}
            >
              <spriteMaterial
                map={glow}
                color={i % 3 === 0 ? "#ffffff" : "#8fd7ff"}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          ))}
        </>
      )}

      <sprite
        position={[0, tier === "cosmic" ? 0.7 : 0.62, 0]}
        scale={tier === "cosmic" ? [0.8, 0.2, 1] : [1.6, 0.4, 1]}
        renderOrder={4}
      >
        <spriteMaterial map={ownerTexture} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      {socialTexture && (
        <sprite
          position={[0, tier === "cosmic" ? 0.53 : 0.43, 0]}
          scale={tier === "cosmic" ? [0.65, 0.13, 1] : [0.85, 0.17, 1]}
          renderOrder={4}
        >
          <spriteMaterial map={socialTexture} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      )}
      <pointLight
        ref={light}
        intensity={0}
        distance={3}
        decay={2}
        color={tier === "cosmic" ? "#dff6ff" : tier === "vip" ? "#ffd56b" : "#7cf0ff"}
      />
      <sprite ref={halo} scale={1}>
        <spriteMaterial
          map={glow}
          color={tier === "cosmic" ? "#bfe9ff" : tier === "vip" ? "#ffc53d" : "#2ee6ff"}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <mesh
        geometry={geometry.hit}
        material={material.hit}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      />
    </group>
  );
}
