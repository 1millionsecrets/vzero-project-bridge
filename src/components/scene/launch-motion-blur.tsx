import { createEffectComponent } from "@react-three/postprocessing";
import { Effect } from "postprocessing";
import { Uniform } from "three";

const fragmentShader = /* glsl */ `
  uniform float strength;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 direction = (uv - vec2(0.5)) * strength;
    vec4 color = inputColor * 0.4;
    color += texture2D(inputBuffer, uv - direction * 0.35) * 0.15;
    color += texture2D(inputBuffer, uv - direction * 0.7) * 0.15;
    color += texture2D(inputBuffer, uv + direction * 0.35) * 0.15;
    color += texture2D(inputBuffer, uv + direction * 0.7) * 0.15;
    outputColor = color;
  }
`;

class LaunchMotionBlurEffect extends Effect {
  private readonly strengthUniform: Uniform<number>;

  constructor() {
    const strength = new Uniform(0.024);
    super("LaunchMotionBlurEffect", fragmentShader, {
      uniforms: new Map<string, Uniform<number>>([["strength", strength]]),
    });
    this.strengthUniform = strength;
  }

  get strength() {
    return this.strengthUniform.value;
  }

  set strength(value: number) {
    this.strengthUniform.value = value;
  }
}

const MotionBlurImpl = createEffectComponent<typeof LaunchMotionBlurEffect, { strength?: number }>(
  LaunchMotionBlurEffect,
);

export function LaunchMotionBlur() {
  return <MotionBlurImpl strength={0.024} />;
}
