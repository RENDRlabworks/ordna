import {
  AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, MeshStandardMaterial, NotEqualStencilFunc, AlwaysStencilFunc, KeepStencilOp, ReplaceStencilOp,
  MeshBasicMaterial, ShaderChunk, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, type Texture,
} from 'three'
import type { Kit } from './surfaces'

/**
 * Photographic response for the whole app: colours stay exactly as mixed until
 * they get bright, then roll off softly. The stock curves either crush the dark
 * paints or wash everything out. Used through three's custom tone mapping slot.
 */
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure;
    float lift = min( color.r, min( color.g, color.b ) );
    color -= lift < 0.04 ? lift * 0.25 : 0.01;
    float peak = max( color.r, max( color.g, color.b ) );
    const float start = 0.72;
    if ( peak < start ) return max( color, 0.0 );
    float d = 1.0 - start;
    float soft = 1.0 - d * d / ( peak + d - start );
    color *= soft / peak;
    float wash = 1.0 - 1.0 / ( 0.18 * ( peak - soft ) + 1.0 );
    return mix( color, vec3( soft ), wash );
  }`,
)

/** The sky seen through windows and in mirrors, shared by all furniture. */
export const skyUniforms = {
  uSkyTop: { value: new Color('#A9BCC6') },
  uSkyLow: { value: new Color('#E8E4DA') },
}

/** Brightness of the unseen studio around the room, which polished things reflect. Follows the time of day. */
export const studioUniforms = {
  uKey: { value: new Color('#FFFFFF') },
  uFill: { value: new Color('#B8AFA3') },
}

const VARYINGS = /* glsl */ `
  varying vec2 vGrain;
  varying vec3 vAt;`

/** Where a point sits in the room, as seen from the camera, so that reflections shift across a flat top. */
const PLACE = /* glsl */ `#include <project_vertex>
  vAt = mat3(viewMatrix) * (modelMatrix * vec4(transformed, 1.0)).xyz;`

/**
 * The studio is a formula rather than a picture: a tall window to the left, a
 * soft panel overhead and a darker floor. It is fixed to the camera, like the
 * sun, and gets blurrier with roughness.
 */
const STUDIO = /* glsl */ `
  uniform vec3 uKey;
  uniform vec3 uFill;
  float pane(vec2 p, vec2 half_, float soft) {
    vec2 q = smoothstep(half_ + soft, half_ - soft, abs(p));
    return q.x * q.y;
  }
  vec3 studio(vec3 dir, float rough, float metal) {
    vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    vec3 back = cross(vec3(1.0, 0.0, 0.0), up);
    vec3 d = normalize(vec3(dir.x, dot(dir, up), dot(dir, back)) * 9.0 + vec3(vAt.x, dot(vAt, up) - 2.0, dot(vAt, back)));
    float soft = 0.05 + 0.55 * rough;
    float level = mix(0.5, 1.0, smoothstep(-0.5 - rough, 0.7 + rough, d.y));
    // The window: two panes, seen around the left-hand side.
    vec2 w = vec2(d.z * 0.8 + 0.1, d.y - 0.42);
    float left = smoothstep(-0.1 + soft, -0.45 - soft * 0.4, d.x);
    float window_ = left * (pane(w - vec2(0.24, 0.0), vec2(0.19, 0.36), soft * 0.5) + pane(w + vec2(0.2, 0.0), vec2(0.19, 0.36), soft * 0.5));
    // Daylight from beyond the back corner, which gives floors and tops their sheen.
    float sheen = step(d.z, 0.0) * pane(vec2(d.x + 0.06, d.y - 0.6), vec2(0.17, 0.2), 0.1 + soft * 0.75);
    float panel = smoothstep(0.72 - soft * 0.7, 0.86 + soft * 0.5, d.y) * 0.7;
    return uFill * level + uKey * (window_ * 1.9 + panel + sheen * mix(3.6, 0.5, metal)) * mix(1.0, 0.42, rough);
  }`

/** Tilts the normal by a texture value, working out the texture's direction from its own slope on screen. */
const TILT = /* glsl */ `
  vec3 tilt(vec3 n, vec2 uv, vec2 by) {
    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
    vec2 ux = dFdx(uv), uy = dFdy(uv);
    vec3 a = cross(py, n), b = cross(n, px);
    vec3 t = a * ux.x + b * uy.x, s = a * ux.y + b * uy.y;
    float k = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-12));
    return normalize(n + k * (t * by.x + s * by.y));
  }`

/** Reflections come from the studio formula. The soft light from all around is the hemisphere light's job. */
const REFLECT = /* glsl */ `
  vec3 bounce = reflect(-geometryViewDir, geometryNormal);
  bounce = normalize(mix(bounce, geometryNormal, pow4(material.roughness)));
  radiance += studio(bounce, material.roughness, metalnessFactor);`

/**
 * One shader for all furniture. Each vertex carries its colour, what it is made
 * of and what it emits, so a single draw can hold oak, brass and linen.
 */
export function furnitureMaterial(kit: Kit) {
  const m = new MeshStandardMaterial({ vertexColors: true })
  const on = { value: 0 }
  m.userData.on = on
  m.onBeforeCompile = (s) => {
    s.uniforms.uOn = on
    s.uniforms.uStuff = kit.stuff
    Object.assign(s.uniforms, skyUniforms, studioUniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aGlow;
        attribute vec2 aFx;
        attribute vec4 aSurf;
        varying vec3 vGlow;
        varying vec2 vFx;
        varying vec3 vLocal;
        flat varying vec4 vSurf;
        ${VARYINGS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;\nvFx = aFx;\nvLocal = position;\nvSurf = aSurf;\nvGrain = uv;')
      .replace('#include <project_vertex>', PLACE)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uOn;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyLow;
        uniform sampler2DArray uStuff;
        varying vec3 vGlow;
        varying vec2 vFx;
        varying vec3 vLocal;
        flat varying vec4 vSurf;
        ${VARYINGS}
        ${STUDIO}`)
      .replace('void main() {', `${TILT}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float layer = floor(vSurf.x * 255.0 + 0.5);
        vec4 weft = texture(uStuff, vec3(vGrain, layer));
        // Darker grain is also warmer, as it is in timber and hide.
        diffuseColor.rgb *= pow(vec3(weft.r * 2.0), layer == 1.0 || layer == 4.0 ? vec3(0.85, 1.05, 1.3) : vec3(1.0));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.y * weft.a * 2.0, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        normal = tilt(normal, vGrain, (weft.gb * 2.0 - 1.0) * vSurf.w);
        // Loose fibres catch light along the edges of cloth, wool and fur.
        if (layer == 2.0 || layer == 3.0 || layer == 10.0) {
          float graze = 1.0 - saturate(dot(normalize(vViewPosition), normal));
          diffuseColor.rgb *= 0.94 + 0.55 * graze * graze * graze;
        }`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        float lit = smoothstep(vFx.x * 0.8, vFx.x * 0.8 + 0.2, uOn);
        float glows = step(0.001, dot(vGlow, vec3(1.0)));
        totalEmissiveRadiance += vGlow * lit * mix(1.0, weft.r * 2.0, 0.6);
        diffuseColor.rgb *= 1.0 - 0.75 * lit * glows;
        if (vFx.y > 0.5) {
          vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(-0.8, 0.7, vLocal.y));
          totalEmissiveRadiance += sky;
          diffuseColor.rgb = vec3(0.0);
          roughnessFactor = 0.05;
          metalnessFactor = 0.0;
        }`)
      .replace('#include <lights_fragment_maps>', REFLECT)
  }
  return m
}

/** Walls and floors: a painted surface laid in tiles, tinted with the chosen colour. */
export function finishMaterial(map: Texture, color: string, repeat: [number, number]) {
  const m = new MeshStandardMaterial({ color })
  const uniforms = { uFinish: { value: map }, uRepeat: { value: new Vector2(...repeat) } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, studioUniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform vec2 uRepeat;\n${VARYINGS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = uv * uRepeat;')
      .replace('#include <project_vertex>', PLACE)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2DArray uFinish;\n${VARYINGS}\n${STUDIO}`)
      .replace('void main() {', `${TILT}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 pigment = texture(uFinish, vec3(vGrain, 0.0)).rgb;
        vec4 skin = texture(uFinish, vec3(vGrain, 1.0));
        diffuseColor.rgb *= pigment * pigment * 2.0;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(skin.b, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', 'normal = tilt(normal, vGrain, skin.rg * 2.0 - 1.0);')
      .replace('#include <lights_fragment_maps>', REFLECT)
  }
  return m
}

const outlineVertex = /* glsl */ `
  attribute vec3 aHull;
  uniform float uWidth;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position + aHull * uWidth, 1.0);
  }`

/** Marks the selected item's pixels, so the outline only shows around its silhouette. */
export const outlineMask = new ShaderMaterial({
  uniforms: { uWidth: { value: 0 } },
  vertexShader: outlineVertex,
  fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
  colorWrite: false, depthWrite: false, depthTest: false, side: DoubleSide,
  stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp, stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp,
})

const hull = (r: number, g: number, b: number) =>
  new ShaderMaterial({
    uniforms: { uWidth: { value: 0.05 }, uColor: { value: new Vector3(r, g, b) } },
    vertexShader: outlineVertex,
    fragmentShader: 'uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }',
    depthWrite: false, depthTest: false, side: BackSide, transparent: true,
    stencilWrite: true, stencilRef: 1, stencilFunc: NotEqualStencilFunc, stencilZPass: KeepStencilOp, stencilFail: KeepStencilOp, stencilZFail: KeepStencilOp,
  })

/** An ink line around a pale one, so the pair reads on any furniture by day or night. */
export const outlineRing = hull(0.145, 0.145, 0.118)
export const outlineGap = hull(0.98, 0.96, 0.925)
export const outlines = [outlineMask, outlineRing, outlineGap]

/** Footprint patch: a hairline rectangle with a light wash inside it. */
export function markerMaterial() {
  return new ShaderMaterial({
    uniforms: { uSize: { value: new Vector2(1, 1) }, uColor: { value: new Vector3(1, 1, 1) }, uAlpha: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform vec2 uSize; uniform vec3 uColor; uniform float uAlpha;
      void main() {
        vec2 p = (vUv - 0.5) * uSize;
        float r = 0.03;
        vec2 q = abs(p) - uSize * 0.5 + r + 0.02;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
        float aa = fwidth(d);
        float inside = 1.0 - smoothstep(-aa, aa, d);
        float edge = inside * smoothstep(-0.035 - aa, -0.035 + aa, d);
        gl_FragColor = vec4(uColor, uAlpha * (inside * 0.26 + edge * 0.7));
      }`,
    transparent: true, depthWrite: false,
  })
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d')!, size)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** Soft rounded blob for contact shadows. */
export const blobTexture = canvasTexture(128, (g, s) => {
  const img = g.createImageData(s, s)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const [px, py] = [Math.abs(x / (s - 1) - 0.5) * 2, Math.abs(y / (s - 1) - 0.5) * 2]
    const q = [Math.max(px - 0.52, 0), Math.max(py - 0.52, 0)]
    const d = Math.min(1, Math.hypot(q[0], q[1]) / 0.48)
    const a = 1 - d
    const i = (y * s + x) * 4
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
    img.data[i + 3] = 255 * a * a * (3 - 2 * a)
  }
  g.putImageData(img, 0, 0)
})

export const haloTexture = canvasTexture(256, (g, s) => {
  const img = g.createImageData(s, s)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const d = Math.min(1, Math.hypot(x / (s - 1) - 0.5, y / (s - 1) - 0.5) * 2)
    const a = Math.pow(1 - d, 2.4) * (0.5 + 0.5 * Math.min(1, d * 3))
    const i = (y * s + x) * 4
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
    img.data[i + 3] = 255 * a
  }
  g.putImageData(img, 0, 0)
})

/** Every painted shadow shares this colour, which follows the time of day. */
export const shadeColor = new Color('#3A3027')
export function shadeMaterial(map: Texture) {
  const m = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })
  m.color = shadeColor
  return m
}

/** Fades from dark at the bottom edge to clear at the top, for corners and seams. */
export const seamTexture = canvasTexture(64, (g, s) => {
  const grad = g.createLinearGradient(0, s, 0, 0)
  for (let i = 0; i <= 8; i++) grad.addColorStop(i / 8, `rgba(255,255,255,${Math.pow(1 - i / 8, 2.2)})`)
  g.fillStyle = grad
  g.fillRect(0, 0, s, s)
})

/** Contact shadow for the room itself: tight at the edge, then a long soft falloff. */
export const GROUND_SPREAD = 1.7
export const groundTexture = canvasTexture(256, (g, s) => {
  const img = g.createImageData(s, s)
  const edge = 1 / GROUND_SPREAD
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const px = Math.max(Math.abs(x / (s - 1) - 0.5) * 2 - edge + 0.04, 0)
    const py = Math.max(Math.abs(y / (s - 1) - 0.5) * 2 - edge + 0.04, 0)
    const a = Math.max(0, 1 - Math.hypot(px, py) / (1 - edge))
    const i = (y * s + x) * 4
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
    img.data[i + 3] = 255 * (0.62 * a * a * a + 0.38 * Math.pow(a, 14))
  }
  g.putImageData(img, 0, 0)
})

/** One hairline cell of the placement grid. */
export const gridTexture = canvasTexture(128, (g, s) => {
  g.fillStyle = 'rgba(255,255,255,1)'
  const w = s * 0.022
  g.fillRect(0, 0, s, w / 2)
  g.fillRect(0, s - w / 2, s, w / 2)
  g.fillRect(0, 0, w / 2, s)
  g.fillRect(s - w / 2, 0, w / 2, s)
})

export const HALO = { blending: AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false } as const
