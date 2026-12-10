// 風格後製（spec 3、17.5）：色調映射、細墨線（深度＋法線的邊緣）、紙張顆粒、飽和度、四角變暗
// 天空（深度是最遠的像素）只加紙紋；參數在 style.js 目前風格預設的 post（紙上雪光有墨線和紙紋，明亮玩具鎮都沒有）
// 換風格時換掉這裡和 style.js，不用改模型
import * as THREE from 'three'
import { stylePreset } from '../stylePreset.js'

// 光暈、雪、天空、地面暖光放在這一層：主畫面會畫，法線圖不畫（才不會描出墨線）
export const EFFECTS_LAYER = 1

// 自己發光的材質（窗戶、燈、燈串、招牌、星星）：不做色調映射，有沒有後製都保持設定的顏色
// 做法：寫入 alpha = 0 當記號（NoBlending 才會把 alpha 原樣寫進去；畫到螢幕時 alpha 沒有作用）
export const SELF_LIT = { toneMapped: false, blending: THREE.NoBlending, opacity: 0 }

const NORMAL_CLEAR = new THREE.Color(0.5, 0.5, 1) // 法線圖的底色（朝向鏡頭）

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  #include <packing>
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform sampler2D tNormal;
  uniform bool useNormals;
  uniform vec2 resolution;
  uniform float cameraNear;
  uniform float cameraFar;
  uniform float exposure;
  uniform bool neutralToneMapping; // 色調映射：true 用 Neutral（明亮玩具鎮）、false 用 ACES（紙上雪光）
  uniform vec3 inkColor;
  uniform float inkAmount;
  uniform float inkWidth;
  uniform float inkBreakup;
  uniform vec2 depthEdge;
  uniform vec2 normalEdge;
  uniform vec2 inkFade;
  uniform float saturation;
  uniform float grain;
  uniform float mottle;
  uniform float vignette;
  varying vec2 vUv;

  const float INK_NOISE_SCALE = 3.0; // 墨線斷續的疏密（像素）
  const float GRAIN_FINE_SCALE = 1.5; // 紙紋：細顆粒的大小（像素）
  const float GRAIN_COARSE_SCALE = 6.0; // 紙紋：粗顆粒的大小（像素）
  const float GRAIN_FINE_WEIGHT = 0.6; // 紙紋：細顆粒佔的比例（其餘是粗顆粒）
  const float MOTTLE_SCALE = 90.0; // 大片深淺的大小（像素）
  const vec2 VIGNETTE_RANGE = vec2(0.5, 1.1); // 四角變暗：從離中心多遠開始到多遠最暗
  const float VIGNETTE_STRETCH = 1.5; // 四角變暗的距離放大倍數

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  // 離鏡頭多遠（公尺）
  float viewDistance(vec2 uv) {
    return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar);
  }

  vec3 viewNormal(vec2 uv) {
    return texture2D(tNormal, uv).xyz * 2.0 - 1.0;
  }

  // 墨線：深度看「二次差分」（平坦的地面接近 0，物體邊緣才大）；法線看相鄰像素的轉折
  float edge(vec2 uv, float center) {
    vec2 o = inkWidth / resolution;
    float left = viewDistance(uv - vec2(o.x, 0.0));
    float right = viewDistance(uv + vec2(o.x, 0.0));
    float down = viewDistance(uv - vec2(0.0, o.y));
    float up = viewDistance(uv + vec2(0.0, o.y));
    float jump = (abs(left + right - 2.0 * center) + abs(up + down - 2.0 * center)) / center;
    float line = smoothstep(depthEdge.x, depthEdge.y, jump);
    if (useNormals) {
      vec3 n = viewNormal(uv);
      float bend = 4.0
        - dot(n, viewNormal(uv - vec2(o.x, 0.0))) - dot(n, viewNormal(uv + vec2(o.x, 0.0)))
        - dot(n, viewNormal(uv - vec2(0.0, o.y))) - dot(n, viewNormal(uv + vec2(0.0, o.y)));
      line = max(line, smoothstep(normalEdge.x, normalEdge.y, bend));
    }
    return line;
  }

  // 和 three.js 的 ACESFilmicToneMapping 相同（沒有後製時由各材質自己做，兩邊才會一致）
  vec3 rrtAndOdtFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }
  vec3 acesFilmic(vec3 color) {
    const mat3 inputMatrix = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 outputMatrix = mat3(
      vec3(1.60475, -0.10208, -0.00327),
      vec3(-0.53108, 1.10813, -0.07276),
      vec3(-0.07367, -0.00605, 1.07602)
    );
    color *= exposure / 0.6;
    color = outputMatrix * rrtAndOdtFit(inputMatrix * color);
    return clamp(color, 0.0, 1.0);
  }
  // 和 three.js 的 NeutralToneMapping 相同（Khronos PBR Neutral）：亮的地方才壓，顏色比較不會變淡
  vec3 neutral(vec3 color) {
    const float startCompression = 0.8 - 0.04;
    const float desaturation = 0.15;
    color *= exposure;
    float x = min(color.r, min(color.g, color.b));
    float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
    color -= offset;
    float peak = max(color.r, max(color.g, color.b));
    if (peak < startCompression) return color;
    float d = 1.0 - startCompression;
    float newPeak = 1.0 - d * d / (peak + d - startCompression);
    color *= newPeak / peak;
    float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
    return mix(color, vec3(newPeak), g);
  }
  vec3 toSRGB(vec3 c) {
    return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
  }

  void main() {
    vec2 px = vUv * resolution;
    // 色調映射：自己發光的材質（alpha = 0）不做，和沒有後製時一樣
    vec4 scene = texture2D(tColor, vUv);
    vec3 mapped = neutralToneMapping ? neutral(scene.rgb) : acesFilmic(scene.rgb);
    vec3 color = toSRGB(mix(clamp(scene.rgb, 0.0, 1.0), clamp(mapped, 0.0, 1.0), clamp(scene.a, 0.0, 1.0)));

    if (texture2D(tDepth, vUv).x < 1.0) {
      // 天空以外：提高飽和度、畫墨線（越遠越淡）
      float luminance = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(vec3(luminance), color, saturation);
      if (inkAmount > 0.0) {
        float center = viewDistance(vUv);
        float ink = edge(vUv, center) * (1.0 - inkBreakup + inkBreakup * noise(px / INK_NOISE_SCALE));
        ink *= 1.0 - smoothstep(inkFade.x, inkFade.y, center);
        color = mix(color, inkColor, ink * inkAmount);
      }
    }

    // 紙張：細顆粒、大片深淺、四角變暗
    float paper = mix(noise(px / GRAIN_COARSE_SCALE), noise(px / GRAIN_FINE_SCALE), GRAIN_FINE_WEIGHT);
    color *= 1.0 - grain * 0.5 + grain * paper;
    color += (noise(px / MOTTLE_SCALE) - 0.5) * mottle;
    color *= 1.0 - vignette * smoothstep(VIGNETTE_RANGE.x, VIGNETTE_RANGE.y, length(vUv - 0.5) * VIGNETTE_STRETCH);
    gl_FragColor = vec4(color, 1.0);
  }
`

/**
 * 建立後製；有後製時每格改用 render() 畫畫面
 * @param {THREE.WebGLRenderer} renderer
 */
export function createPaperPost(renderer) {
  // 主畫面先畫到這裡（線性、未做色調映射；可以的話用半精度浮點，燈光才能比 1 亮）
  const canHalfFloat = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
  const colorTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthTexture: new THREE.DepthTexture(1, 1),
  })
  // 法線圖（高畫質才畫）
  const normalTarget = new THREE.WebGLRenderTarget(1, 1)
  const normalMaterial = new THREE.MeshNormalMaterial()

  const uniforms = {
    tColor: { value: colorTarget.texture },
    tDepth: { value: colorTarget.depthTexture },
    tNormal: { value: normalTarget.texture },
    useNormals: { value: false },
    resolution: { value: new THREE.Vector2(1, 1) },
    cameraNear: { value: 1 },
    cameraFar: { value: 1 },
    exposure: { value: 1 },
    neutralToneMapping: { value: false },
    inkColor: { value: new THREE.Vector3() },
    inkAmount: { value: 0 },
    inkWidth: { value: 1 },
    inkBreakup: { value: 0 },
    depthEdge: { value: new THREE.Vector2() },
    normalEdge: { value: new THREE.Vector2() },
    inkFade: { value: new THREE.Vector2() },
    saturation: { value: 1 },
    grain: { value: 0 },
    mottle: { value: 0 },
    vignette: { value: 0 },
  }
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }),
  )
  quad.frustumCulled = false
  const postScene = new THREE.Scene()
  postScene.add(quad)
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  const size = new THREE.Vector2()
  const ink = new THREE.Color()
  const savedClear = new THREE.Color()

  /** 畫面大小或解析度變了：跟著改（用實際的像素大小） */
  function setSize() {
    renderer.getDrawingBufferSize(size)
    colorTarget.setSize(size.x, size.y)
    normalTarget.setSize(size.x, size.y)
    uniforms.resolution.value.copy(size)
  }

  /** 反鋸齒取樣數（畫質設定）；改了要重建 */
  function setSamples(samples) {
    if (colorTarget.samples === samples) return
    colorTarget.samples = samples
    colorTarget.dispose()
  }

  function applyStyle(camera) {
    const preset = stylePreset()
    const p = preset.post
    uniforms.neutralToneMapping.value = preset.toneMapping === 'neutral'
    uniforms.inkColor.value.set(...ink.set(p.ink).getRGB(ink, THREE.SRGBColorSpace).toArray())
    uniforms.inkAmount.value = p.inkAmount
    uniforms.inkWidth.value = p.inkWidth * renderer.getPixelRatio()
    uniforms.inkBreakup.value = p.inkBreakup
    uniforms.depthEdge.value.set(p.depthEdge.from, p.depthEdge.to)
    uniforms.normalEdge.value.set(p.normalEdge.from, p.normalEdge.to)
    uniforms.inkFade.value.set(p.inkFade.from, p.inkFade.to)
    uniforms.saturation.value = p.saturation
    uniforms.grain.value = p.grain
    uniforms.mottle.value = p.mottle
    uniforms.vignette.value = p.vignette
    uniforms.cameraNear.value = camera.near
    uniforms.cameraFar.value = camera.far
    uniforms.exposure.value = renderer.toneMappingExposure
  }

  /**
   * 畫一格：主畫面 →（法線圖）→ 後製到螢幕
   * @param {{ normals: boolean }} options normals：墨線也看法線（多畫一次場景；目前的風格不畫墨線就不畫）
   */
  function render(scene, camera, options) {
    const normals = options.normals && stylePreset().post.inkAmount > 0
    renderer.setRenderTarget(colorTarget)
    renderer.render(scene, camera)

    uniforms.useNormals.value = normals
    if (normals) {
      const layers = camera.layers.mask
      const clearAlpha = renderer.getClearAlpha()
      renderer.getClearColor(savedClear)
      const shadowAutoUpdate = renderer.shadowMap.autoUpdate
      camera.layers.set(0)
      scene.overrideMaterial = normalMaterial
      renderer.shadowMap.autoUpdate = false // 陰影剛才畫主畫面時更新過了
      renderer.setClearColor(NORMAL_CLEAR, 1)
      renderer.setRenderTarget(normalTarget)
      renderer.render(scene, camera)
      scene.overrideMaterial = null
      camera.layers.mask = layers
      renderer.shadowMap.autoUpdate = shadowAutoUpdate
      renderer.setClearColor(savedClear, clearAlpha)
    }

    applyStyle(camera)
    renderer.setRenderTarget(null)
    renderer.render(postScene, postCamera)
  }

  return { render, setSize, setSamples }
}
