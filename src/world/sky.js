// 天空：跟著鏡頭的大球，地平線到天頂的漸層，夜晚有星星（spec 3）
// 天空不寫入深度，後製可以靠「深度是最遠」認出哪裡是天空
import * as THREE from 'three'
import { styleConfig } from '../config/style.js'
import { EFFECTS_LAYER } from './postprocess/paperPost.js'

const SPHERE_WIDTH_SEGMENTS = 32
const SPHERE_HEIGHT_SEGMENTS = 16

const vertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 horizonColor;
  uniform vec3 bottomColor;
  uniform float curve;
  uniform float stars;
  uniform float starDensity;
  uniform float starChance;
  uniform float starSize;
  uniform float starHorizonFade;
  uniform vec3 starColor;
  varying vec3 vDirection;

  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }

  void main() {
    vec3 dir = normalize(vDirection);
    float h = dir.y;
    vec3 color = h > 0.0
      ? mix(horizonColor, topColor, smoothstep(0.0, curve, h))
      : mix(horizonColor, bottomColor, smoothstep(0.0, curve, -h));

    // 星星：把方向切成小格，部分格子放一顆
    if (stars > 0.0) {
      vec3 p = dir * starDensity;
      vec3 cell = floor(p);
      float pick = hash(cell);
      if (pick > 1.0 - starChance) {
        vec3 center = cell + 0.5 + (vec3(hash(cell + 1.0), hash(cell + 2.0), hash(cell + 3.0)) - 0.5) * 0.6;
        float glow = smoothstep(starSize, 0.0, length(p - center));
        float brightness = 0.5 + 0.5 * hash(cell + 7.0);
        color += starColor * glow * brightness * stars * smoothstep(0.0, starHorizonFade, h);
      }
    }

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function createSky() {
  const uniforms = {
    topColor: { value: new THREE.Color() },
    horizonColor: { value: new THREE.Color() },
    bottomColor: { value: new THREE.Color() },
    curve: { value: 0 },
    stars: { value: 0 },
    starDensity: { value: 0 },
    starChance: { value: 0 },
    starSize: { value: 0 },
    starHorizonFade: { value: 0 },
    starColor: { value: new THREE.Color() },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, SPHERE_WIDTH_SEGMENTS, SPHERE_HEIGHT_SEGMENTS), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1 // 最先畫
  mesh.layers.set(EFFECTS_LAYER) // 後製的墨線不描天空

  function applyStyle() {
    const { sky, stars } = styleConfig
    mesh.scale.setScalar(sky.radius)
    uniforms.curve.value = sky.curve
    uniforms.starDensity.value = stars.density
    uniforms.starChance.value = stars.chance
    uniforms.starSize.value = stars.size
    uniforms.starHorizonFade.value = stars.horizonFade
    uniforms.starColor.value.set(stars.color)
  }

  /** 天空球永遠以鏡頭為中心 */
  function follow(camera) {
    mesh.position.copy(camera.position)
  }

  return { object: mesh, uniforms, applyStyle, follow }
}
