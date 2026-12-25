import {
  AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, MeshLambertMaterial, NotEqualStencilFunc, AlwaysStencilFunc, KeepStencilOp, ReplaceStencilOp,
  MeshBasicMaterial, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, type Texture,
} from 'three'

/** Values every furniture material reads: the sky seen through windows and how dark it is. */
export const skyUniforms = {
  uSkyTop: { value: new Color('#A9D0EA') },
  uSkyLow: { value: new Color('#FFE6CC') },
  uDark: { value: 0 },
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
      .replace('#include <common>', '#include <common>\nuniform float uOn;\nuniform vec3 uSkyTop;\nuniform vec3 uSkyLow;\nuniform float uDark;\nvarying vec3 vGlow;\nvarying vec2 vFx;\nvarying vec3 vLocal;')
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float lit = smoothstep(vFx.x * 0.8, vFx.x * 0.8 + 0.2, uOn);
        float glows = step(0.001, dot(vGlow, vec3(1.0)));
        totalEmissiveRadiance += vGlow * lit;
        diffuseColor.rgb *= 1.0 - 0.75 * lit * glows;
        if (vFx.y > 0.5) {
          vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(-0.8, 0.7, vLocal.y));
          // A small moon and a few stars drift into the top corner after dusk.
          float moon = smoothstep(0.17, 0.155, distance(vLocal.xy, vec2(0.45, 0.42)));
          float stars = 0.0;
          stars += smoothstep(0.035, 0.015, distance(vLocal.xy, vec2(-0.5, 0.6)));
          stars += smoothstep(0.03, 0.012, distance(vLocal.xy, vec2(-0.2, 0.22)));
          stars += smoothstep(0.03, 0.012, distance(vLocal.xy, vec2(-0.66, -0.05)));
          stars += smoothstep(0.03, 0.012, distance(vLocal.xy, vec2(0.95, 0.1)));
          stars += smoothstep(0.035, 0.015, distance(vLocal.xy, vec2(-1.02, 0.34)));
          float night = smoothstep(0.65, 1.0, uDark);
          sky = mix(sky, vec3(1.0, 0.93, 0.78), clamp(moon + stars * 0.8, 0.0, 1.0) * night);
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

/** Peach ring with a pale gap inside it, so it also reads on peach furniture. */
export const outlineRing = hull(0.96, 0.6, 0.44)
export const outlineGap = hull(1, 0.985, 0.96)
export const outlines = [outlineMask, outlineRing, outlineGap]

/** Rounded footprint patch: valid spots glow peach, blocked ones fade to mauve. */
export function markerMaterial() {
  return new ShaderMaterial({
    uniforms: { uSize: { value: new Vector2(1, 1) }, uColor: { value: new Vector3(0.96, 0.62, 0.46) }, uAlpha: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform vec2 uSize; uniform vec3 uColor; uniform float uAlpha;
      void main() {
        vec2 p = (vUv - 0.5) * uSize;
        float r = min(0.2, min(uSize.x, uSize.y) * 0.3);
        vec2 q = abs(p) - uSize * 0.5 + r + 0.04;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
        float aa = fwidth(d);
        float inside = 1.0 - smoothstep(-aa, aa, d);
        float edge = inside * smoothstep(-0.07 - aa, -0.07 + aa, d);
        gl_FragColor = vec4(uColor, uAlpha * (inside * 0.42 + edge * 0.5));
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
export const shadeColor = new Color('#8A5A48')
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

export const gridTexture = canvasTexture(128, (g, s) => {
  g.strokeStyle = 'rgba(255,255,255,.95)'
  g.lineWidth = s * 0.035
  g.beginPath()
  g.roundRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88, s * 0.16)
  g.stroke()
  g.fillStyle = 'rgba(255,255,255,.22)'
  g.fill()
})

export const HALO = { blending: AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false } as const
