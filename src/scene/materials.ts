import {
  AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, MeshLambertMaterial, NotEqualStencilFunc, AlwaysStencilFunc, KeepStencilOp, ReplaceStencilOp,
  MeshBasicMaterial, ShaderChunk, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, type Texture,
} from 'three'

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

/** Matte, vertex-coloured, with a per-item switch-on uniform. One shader program for all furniture. */
export function furnitureMaterial() {
  const m = new MeshLambertMaterial({ vertexColors: true })
  const on = { value: 0 }
  m.userData.on = on
  m.onBeforeCompile = (s) => {
    s.uniforms.uOn = on
    Object.assign(s.uniforms, skyUniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aGlow;\nattribute vec2 aFx;\nvarying vec3 vGlow;\nvarying vec2 vFx;\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;\nvFx = aFx;\nvLocal = position;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uOn;\nuniform vec3 uSkyTop;\nuniform vec3 uSkyLow;\nvarying vec3 vGlow;\nvarying vec2 vFx;\nvarying vec3 vLocal;')
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float lit = smoothstep(vFx.x * 0.8, vFx.x * 0.8 + 0.2, uOn);
        float glows = step(0.001, dot(vGlow, vec3(1.0)));
        totalEmissiveRadiance += vGlow * lit;
        diffuseColor.rgb *= 1.0 - 0.75 * lit * glows;
        if (vFx.y > 0.5) {
          vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(-0.8, 0.7, vLocal.y));
          totalEmissiveRadiance += sky;
          diffuseColor.rgb = vec3(0.0);
        }`,
      )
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
