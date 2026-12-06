import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { getGlowTexture } from "./textures";

function DottedRing({
  radius,
  color,
  tilt,
  speed,
}: {
  radius: number;
  color: string;
  tilt: number;
  speed: number;
}) {
  const ref = useRef<THREE.Points>(null);
  const texture = getGlowTexture();
  const geometry = useMemo(() => {
    const count = Math.round(radius * 34);
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * radius;
      positions[i * 3 + 2] = Math.sin(a) * radius;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [radius]);

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * speed;
  });

  return (
    <points ref={ref} geometry={geometry} rotation={[tilt, 0, 0]}>
      <pointsMaterial
        size={0.07}
        map={texture}
        color={color}
        transparent
        opacity={0.55}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export function OrbitalRings() {
  return (
    <group>
      <DottedRing radius={3.4} color="#f5c451" tilt={0.05} speed={0.05} />
      <DottedRing radius={6.5} color="#67e8f9" tilt={-0.04} speed={-0.03} />
      <DottedRing radius={10.5} color="#67e8f9" tilt={0.03} speed={0.02} />
      <DottedRing radius={15} color="#a78bfa" tilt={-0.02} speed={-0.012} />
    </group>
  );
}
