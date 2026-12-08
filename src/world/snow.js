// 下雪（spec 3）：雪花在鏡頭周圍的方塊裡落下，位置全部在 GPU 算
// 雪花在世界裡的位置固定（不會跟著鏡頭平移），離開方塊就從另一邊出現；參數在 world.js 的 snow
import * as THREE from 'three'
import { styleConfig } from '../config/style.js'
import { worldConfig } from '../config/world.js'
import { EFFECTS_LAYER } from './postprocess/paperPost.js'

const vertexShader = /* glsl */ `
  attribute float variation; // 每片雪的差異（0–1）：落下速度、飄動
  uniform float time;
  uniform vec3 center; // 鏡頭位置
  uniform vec3 boxSize; // 範圍：寬、高、深
  uniform float below;
  uniform float fallSpeed;
  uniform float speedVariation;
  uniform float drift;
  uniform float driftSpeed;
  uniform float size;
  uniform float pixelScale;
  uniform float edgeFade;
  uniform vec2 nearFade;
  varying float vFade;

  const float TAU = 6.2831853;
  const float DRIFT_Z_PHASE = 1.7; // 前後飄動和左右飄動錯開，軌跡才不會是斜線

  void main() {
    // position 是 0–1 的亂數，放大成範圍裡的起點，再依時間落下、左右飄
    float speed = fallSpeed * (1.0 + (variation * 2.0 - 1.0) * speedVariation);
    float phase = variation * TAU;
    vec3 p = position * boxSize;
    p.y -= time * speed;
    p.x += sin(time * driftSpeed + phase) * drift;
    p.z += cos(time * driftSpeed + phase * DRIFT_Z_PHASE) * drift;

    // 繞回鏡頭周圍的方塊
    vec3 boxMin = center - vec3(boxSize.x * 0.5, below, boxSize.z * 0.5);
    vec3 local = mod(p - boxMin, boxSize);

    // 水平四邊與上緣淡出（下緣在地面以下，不用淡出）
    vec2 side = min(local.xz, boxSize.xz - local.xz) / boxSize.xz;
    float top = (boxSize.y - local.y) / boxSize.y;
    vFade = smoothstep(0.0, edgeFade, min(min(side.x, side.y), top));

    vec4 mvPosition = viewMatrix * vec4(boxMin + local, 1.0);
    vFade *= smoothstep(nearFade.x, nearFade.y, -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = size * pixelScale / -mvPosition.z;
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 color;
  uniform float opacity;
  varying float vFade;

  const float SOFT_EDGE = 0.2; // 雪花從半徑的多少開始變透明（0.5 是邊緣）

  void main() {
    // 圓形、邊緣柔和
    float alpha = (1.0 - smoothstep(SOFT_EDGE, 0.5, length(gl_PointCoord - 0.5))) * opacity * vFade;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function createSnow() {
  const uniforms = {
    time: { value: 0 },
    center: { value: new THREE.Vector3() },
    boxSize: { value: new THREE.Vector3() },
    below: { value: 0 },
    fallSpeed: { value: 0 },
    speedVariation: { value: 0 },
    drift: { value: 0 },
    driftSpeed: { value: 0 },
    size: { value: 0 },
    pixelScale: { value: 1 },
    edgeFade: { value: 0 },
    nearFade: { value: new THREE.Vector2() },
    color: { value: new THREE.Color() },
    opacity: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  })
  const points = new THREE.Points(new THREE.BufferGeometry(), material)
  points.frustumCulled = false // 位置在 GPU 算，包圍球沒有意義
  points.layers.set(EFFECTS_LAYER)

  let amount = 1 // 畫質設定的雪量比例
  let elapsed = 0
  const bufferSize = new THREE.Vector2()

  /** 依 config 重新產生雪花 */
  function build() {
    const { count } = worldConfig.snow
    const positions = new Float32Array(count * 3)
    const variations = new Float32Array(count)
    for (let i = 0; i < positions.length; i++) positions[i] = Math.random()
    for (let i = 0; i < count; i++) variations[i] = Math.random()
    points.geometry.dispose()
    points.geometry = new THREE.BufferGeometry()
    points.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    points.geometry.setAttribute('variation', new THREE.BufferAttribute(variations, 1))
    setAmount(amount)
    applyStyle()
  }

  function applyStyle() {
    const s = worldConfig.snow
    uniforms.boxSize.value.set(s.area, s.height, s.area)
    uniforms.below.value = s.below
    uniforms.fallSpeed.value = s.fallSpeed
    uniforms.speedVariation.value = s.speedVariation
    uniforms.drift.value = s.drift
    uniforms.driftSpeed.value = s.driftSpeed
    uniforms.size.value = s.size
    uniforms.edgeFade.value = s.edgeFade
    uniforms.nearFade.value.set(s.nearFade.from, s.nearFade.to)
    uniforms.color.value.set(styleConfig.snowflakeColor)
    uniforms.opacity.value = styleConfig.snowflakeOpacity
  }

  /** 雪量比例（畫質設定）：只畫前面一部分的雪花 */
  function setAmount(value) {
    amount = value
    points.geometry.setDrawRange(0, Math.round(worldConfig.snow.count * amount))
  }

  /** 每格：時間往前、範圍跟著鏡頭；雪花大小換算成像素要用目前的解析度與視角 */
  function update(dt, camera, renderer) {
    elapsed += dt
    uniforms.time.value = elapsed
    uniforms.center.value.copy(camera.position)
    renderer.getDrawingBufferSize(bufferSize)
    uniforms.pixelScale.value = bufferSize.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
  }

  build()
  return { object: points, build, setAmount, update }
}
