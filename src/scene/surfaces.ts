import {
  LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, WebGLArrayRenderTarget,
  type Texture, type WebGLRenderer,
} from 'three'

/**
 * Every material in the room is painted by code: small shaders draw wood,
 * cloth, stone and so on into textures once, on the graphics chip. Nothing is
 * downloaded, and the room itself only has to read the results.
 *
 * Each surface is a function of a point that returns its colour (or tone),
 * height and roughness. Height becomes a normal, which is what lets light
 * catch a thread or a groove. All noise wraps, so every texture tiles.
 */
const NOISE = /* glsl */ `
  precision highp float;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  // Soft noise from about -1 to 1 that repeats every "per" units.
  float noise(vec2 p, vec2 per) {
    vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define G(o) dot(hash2(mod(i + o, per) + 7.0) * 2.0 - 1.0, f - o)
    return 1.5 * mix(mix(G(vec2(0, 0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p, vec2 per) {
    float s = 0.0, a = 0.55;
    for (int i = 0; i < 4; i++) { s += a * noise(p, per); p = p * 2.0; per *= 2.0; a *= 0.5; }
    return s;
  }
  // Distance to the nearest and second nearest of a scatter of points.
  vec2 cells(vec2 p, vec2 per) {
    vec2 i = floor(p), f = fract(p), d = vec2(9.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(x, y);
      vec2 r = o + 0.15 + 0.7 * hash2(mod(i + o, per) + 3.0) - f;
      float l = dot(r, r);
      if (l < d.x) d = vec2(l, d.x); else if (l < d.y) d.y = l;
    }
    return sqrt(d);
  }
  struct Surf { vec3 col; float h; float rough; };

  // Timber with the grain along x. "p" spans 0 to 1 and wraps. "rings" sets how busy the figure is.
  Surf timber(vec2 p, float rings) {
    float bend = 0.34 * noise(p * vec2(1.0, 2.0) + 3.1, vec2(1.0, 2.0)) + 0.1 * noise(p * vec2(2.0, 7.0), vec2(2.0, 7.0)) + 0.05 * noise(p * vec2(6.0, 30.0), vec2(6.0, 30.0));
    float d = p.y * rings + bend * rings * 0.34;
    float f = fract(d);
    float late = smoothstep(0.1, 0.86, f) * (1.0 - smoothstep(0.9, 1.0, f));
    late *= 0.55 + 0.45 * hash(vec2(mod(floor(d), rings), 5.0));
    float fibre = noise(p * vec2(5.0, 150.0), vec2(5.0, 150.0));
    float pore = smoothstep(0.3, 0.62, noise(p * vec2(18.0, 210.0) + 9.0, vec2(18.0, 210.0)));
    float broad = noise(p * vec2(1.0, 3.0) + 17.0, vec2(1.0, 3.0));
    float t = 1.06 - 0.17 * late - 0.07 * fibre - 0.17 * pore * (0.45 + late) + 0.06 * broad;
    return Surf(vec3(t), -0.7 * pore - 0.25 * late + 0.12 * fibre, 1.0 + 0.22 * pore + 0.1 * late - 0.08 * broad);
  }

  // Polished stone with a few soft veins. Returns how strongly a point is veined.
  float veins(vec2 p, vec2 per) {
    vec2 w = p + 0.55 * vec2(fbm(p + 4.0, per), fbm(p + 11.0, per));
    float a = 1.0 - abs(noise(w * 1.0 + 2.0, per)) * 2.2;
    float b = 1.0 - abs(noise(w * 2.0 + 8.0, per * 2.0)) * 2.6;
    return 0.75 * pow(max(a, 0.0), 12.0) + 0.3 * pow(max(b, 0.0), 9.0);
  }
`

/** Textures for furniture. Order matches the layers in model/stuff.ts. "relief" is how steep the height map is. */
const LAYERS: { body: string; relief: number }[] = [
  // Plain painted or fired surfaces
  { relief: 0.008, body: `float n = fbm(p * 8.0, vec2(8.0)); float g = noise(p * 110.0, vec2(110.0));
    return Surf(vec3(1.0 + 0.05 * n + 0.035 * g), 0.6 * g + 0.5 * noise(p * 46.0, vec2(46.0)), 1.0 + 0.16 * n);` },
  // Wood
  { relief: 0.006, body: 'return timber(p, 17.0);' },
  // Woven cloth
  { relief: 0.02, body: `vec2 q = p * 30.0, i = floor(q), f = fract(q) - 0.5;
    f += 0.07 * vec2(noise(q * 0.5, vec2(15.0)), noise(q * 0.5 + 5.0, vec2(15.0)));
    float over = mod(i.x + i.y, 2.0);
    float hx = sqrt(max(0.0, 1.0 - 3.6 * f.x * f.x)) * (0.55 + 0.45 * cos(3.1416 * f.y));
    float hy = sqrt(max(0.0, 1.0 - 3.6 * f.y * f.y)) * (0.55 + 0.45 * cos(3.1416 * f.x));
    float h = over > 0.5 ? hx : hy;
    float dye = over > 0.5 ? hash(vec2(i.x, 1.0)) + 0.5 * noise(vec2(i.x, q.y * 0.4), vec2(30.0, 12.0)) : hash(vec2(i.y, 2.0)) + 0.5 * noise(vec2(q.x * 0.4, i.y), vec2(12.0, 30.0));
    return Surf(vec3(0.72 + 0.32 * h + 0.17 * (dye - 0.5) + 0.07 * fbm(p * 3.0, vec2(3.0))), h, 1.0);` },
  // Looped wool
  { relief: 0.034, body: `vec2 q = p * 26.0 + 0.9 * vec2(noise(p * 13.0, vec2(13.0)), noise(p * 13.0 + 4.0, vec2(13.0)));
    vec2 c = cells(q, vec2(26.0)); float fuzz = noise(p * 90.0, vec2(90.0)); float curl = 0.5 + 0.5 * cos(c.x * 11.0);
    float h = 0.62 * exp(-2.4 * c.x * c.x) + 0.3 * curl * exp(-1.5 * c.x) + 0.2 * fuzz;
    return Surf(vec3(0.74 + 0.4 * h + 0.09 * fuzz + 0.1 * fbm(p * 4.0, vec2(4.0))), h, 1.0);` },
  // Leather
  { relief: 0.012, body: `vec2 c = cells(p * 34.0, vec2(34.0)); float h = smoothstep(0.0, 0.3, c.y - c.x);
    float wear = fbm(p * 3.0, vec2(3.0)); float crease = pow(max(0.0, 1.0 - abs(noise(p * 5.0 + 0.4 * wear, vec2(5.0))) * 3.0), 6.0);
    return Surf(vec3(0.93 + 0.09 * h + 0.24 * wear - 0.12 * crease), h * 0.7 - 0.8 * crease, 1.0 - 0.35 * wear + 0.15 * (1.0 - h));` },
  // Glazed ceramic
  { relief: 0.012, body: `float n = fbm(p * 5.0, vec2(5.0)); float speck = smoothstep(0.5, 0.62, noise(p * 64.0, vec2(64.0)));
    return Surf(vec3(1.0 + 0.13 * n - 0.2 * speck), 0.5 * n, 1.0 + 0.5 * n + 0.6 * speck);` },
  // Travertine
  { relief: 0.02, body: `float b = fbm(p * vec2(2.0, 9.0) + 0.3 * noise(p * 3.0, vec2(3.0)), vec2(2.0, 9.0));
    float fine = noise(p * vec2(5.0, 58.0), vec2(5.0, 58.0));
    float pit = smoothstep(0.26, 0.5, noise(p * vec2(22.0, 54.0), vec2(22.0, 54.0))) * smoothstep(-0.05, 0.3, b);
    return Surf(vec3(1.02 + 0.2 * b + 0.07 * fine - 0.32 * pit), -pit + 0.1 * fine, 1.0 + 0.9 * pit - 0.2 * b);` },
  // Marble
  { relief: 0.002, body: `float v = veins(p * 2.0, vec2(2.0)); float n = fbm(p * 4.0, vec2(4.0));
    return Surf(vec3(1.03 - 0.4 * v + 0.05 * n), 0.0, 1.0 + 0.5 * v + 0.2 * n);` },
  // Brushed metal
  { relief: 0.004, body: `float s = noise(p * vec2(4.0, 230.0), vec2(4.0, 230.0)); float n = fbm(p * 3.0, vec2(3.0));
    return Surf(vec3(1.0 + 0.07 * s + 0.05 * n), s, 1.0 + 0.45 * s + 0.35 * n);` },
  // A single leaf, stem at x = 0
  { relief: 0.02, body: `float e = abs(p.y - 0.5); float rib = 1.0 - smoothstep(0.012, 0.045, e);
    float side = abs(fract((p.x - e * 0.8) * 8.0) - 0.5) * 2.0; float vein = smoothstep(0.8, 1.0, side) * (1.0 - rib);
    return Surf(vec3(0.94 + 0.5 * rib + 0.17 * vein + 0.16 * fbm(p * 5.0, vec2(5.0)) - 0.1 * smoothstep(0.35, 0.5, e)), -rib - 0.6 * vein, 1.0 + 0.4 * vein);` },
  // Fur
  { relief: 0.02, body: `float w = 0.5 * noise(p * 4.0, vec2(4.0)); float s = noise(p * vec2(16.0, 84.0) + w, vec2(16.0, 84.0));
    float band = fbm(p * vec2(6.0, 2.0) + 2.0, vec2(6.0, 2.0));
    return Surf(vec3(0.98 + 0.2 * s + 0.3 * band), s, 1.0);` },
]

export type SurfaceName = keyof typeof FINISH

/**
 * Surfaces for walls and floors. Here p runs in floor tiles and wraps after
 * "T" of them. Those marked tinted return a tone that multiplies the chosen
 * colour, the rest bring their own colours.
 */
const FINISH = {
  paint: { T: 3, relief: 0.0011, tinted: true, body: `float n = noise(p * 34.0, vec2(T * 34.0)); float r = fbm(p * 2.0, vec2(T * 2.0));
    return Surf(vec3(1.0 + 0.02 * r + 0.012 * n), n + 0.6 * noise(p * 15.0, vec2(T * 15.0)), 0.9 + 0.05 * r);` },
  limewash: { T: 5, relief: 0.0028, tinted: true, body: `vec2 w = vec2(fbm(p, vec2(T)), fbm(p + 9.0, vec2(T)));
    float cloud = fbm(p * 1.0 + 1.3 * w, vec2(T)); vec2 q = p + 0.3 * w;
    float a = noise(vec2(q.x + q.y, (q.x - q.y) * 7.0), vec2(T, T * 7.0)); float b = noise(vec2(q.x - q.y, (q.x + q.y) * 7.0) + 31.0, vec2(T, T * 7.0));
    float strokes = mix(a, b, smoothstep(-0.25, 0.25, noise(p * 2.0, vec2(T * 2.0))));
    return Surf(vec3(1.0 + 0.13 * cloud + 0.05 * strokes), strokes + 0.15 * noise(p * 26.0, vec2(T * 26.0)), 0.95);` },
  plaster: { T: 5, relief: 0.007, tinted: true, body: `vec2 w = vec2(fbm(p * 2.0, vec2(T * 2.0)), fbm(p * 2.0 + 5.0, vec2(T * 2.0)));
    float sweep = fbm(p + 0.8 * w, vec2(T)); float ridge = 1.0 - abs(noise(p * 2.0 + w, vec2(T * 2.0)));
    return Surf(vec3(1.0 + 0.11 * sweep - 0.04 * pow(ridge, 8.0)), 1.6 * sweep - 0.5 * pow(ridge, 10.0) + 0.15 * noise(p * 40.0, vec2(T * 40.0)), 0.74 + 0.16 * sweep);` },
  pinstripe: { T: 2, relief: 0.002, tinted: true, body: `float n = noise(p * vec2(80.0, 30.0), vec2(T * 80.0, T * 30.0)); float x = abs(fract(p.x * 4.0) - 0.5) / 4.0;
    float line = 1.0 - smoothstep(0.007, 0.011, x + 0.0015 * noise(p * vec2(1.0, 40.0), vec2(T, T * 40.0)));
    return Surf(mix(vec3(1.0 + 0.025 * n), vec3(0.4, 0.37, 0.35), 0.8 * line), n, 0.92 - 0.2 * line);` },
  grasscloth: { T: 3, relief: 0.012, tinted: true, body: `float rows = 26.0; float y = p.y * rows + 0.35 * noise(p * vec2(2.0, 8.0), vec2(T * 2.0, T * 8.0)); float id = mod(floor(y), rows * T); float f = fract(y) - 0.5;
    float thick = 0.8 + 0.5 * noise(vec2(p.x * 2.0, id), vec2(T * 2.0, rows * T)); float h = sqrt(max(0.0, 1.0 - 4.0 * f * f / (thick * thick)));
    float knot = smoothstep(0.42, 0.6, noise(vec2(p.x * 3.0, id * 1.0) + 0.5, vec2(T * 3.0, rows * T))); float thread = 1.0 - smoothstep(0.02, 0.06, abs(fract(p.x * 5.0) - 0.5));
    float dye = hash(vec2(id, 4.0)) - 0.5 + 0.7 * noise(vec2(p.x * 1.0, id), vec2(T, rows * T));
    return Surf(vec3(0.76 + 0.26 * h + 0.24 * dye - 0.14 * knot + 0.05 * thread), h + 0.5 * knot + 0.4 * thread, 0.86);` },
  slats: { T: 2, relief: 0.05, tinted: true, body: `float n = 8.0; float x = p.x * n; float id = mod(floor(x), n * T); float f = fract(x);
    float on = smoothstep(0.03, 0.07, f) * (1.0 - smoothstep(0.75, 0.79, f));
    Surf w = timber(fract(vec2(p.y / T, f * 0.1 + hash(vec2(id, 1.0)))), 7.0); float t = w.col.x * (0.92 + 0.16 * hash(vec2(id, 2.0)));
    return Surf(mix(vec3(0.16, 0.14, 0.13), vec3(t), on), 1.7 * on + 0.1 * w.h, mix(0.95, 0.5 * w.rough, on));` },
  zellige: { T: 4, relief: 0.05, tinted: true, body: `vec2 q = p * 3.5, id = mod(floor(q), 3.5 * T), f = fract(q) - 0.5; float k = hash(id + 1.0);
    vec2 e = 0.5 - abs(f) - 0.012 - 0.01 * noise(p * 9.0, vec2(T * 9.0)); float edge = min(e.x, e.y); float on = smoothstep(0.0, 0.022, edge);
    float wave = fbm(p * 3.0 + k * 3.0, vec2(T * 3.0)); vec2 lean = hash2(id + 4.0) - 0.5; float chip = smoothstep(0.5, 0.62, noise(p * 22.0, vec2(T * 22.0))) * (1.0 - smoothstep(0.02, 0.07, edge));
    float t = 0.99 + 0.17 * (k - 0.5) + 0.1 * wave - 0.16 * (1.0 - smoothstep(0.0, 0.09, edge)) - 0.1 * chip;
    return Surf(mix(vec3(0.74, 0.71, 0.66), vec3(t), on), on * (0.8 + 0.5 * wave + 1.5 * dot(f, lean) - 0.4 * chip), mix(0.95, 0.13 + 0.05 * wave + 0.5 * chip, on));` },
  planks: { T: 6, relief: 0.012, tinted: true, body: `float rows = 2.5; float y = p.y * rows; float row = mod(floor(y), rows * T); float fy = fract(y);
    float x = p.x / T + hash(vec2(row, 3.0)); float cut = 0.36 + 0.28 * hash(vec2(row, 8.0)); float fx = fract(x); float second = step(cut, fx);
    float len = mix(cut, 1.0 - cut, second); float ax = mix(fx, fx - cut, second); vec2 id = vec2(row, second); float k = hash(id + 2.0);
    Surf w = timber(fract(vec2(p.x / T * 2.0 + k * 7.0, fy * 0.2 + hash(id + 5.0))), 8.0);
    float gap = min(min(fy, 1.0 - fy) / rows, min(ax, len - ax) * T); float on = smoothstep(0.003, 0.012, gap);
    float t = w.col.x * (0.88 + 0.23 * k); vec3 hue = mix(vec3(1.03, 1.0, 0.95), vec3(0.98, 1.0, 1.03), hash(id + 9.0));
    return Surf(hue * t * mix(0.42, 1.0, on), 1.2 * smoothstep(0.0, 0.018, gap) + 0.12 * w.h, mix(0.9, 0.4 * w.rough + 0.08 * (k - 0.5), on));` },
  herringbone: { T: 4, relief: 0.012, tinted: true, body: `vec2 q = p * 4.0, c = floor(q); float m = mod(c.x - c.y, 8.0); bool lying = m < 3.5;
    vec2 o = lying ? vec2(c.x - m, c.y) : vec2(c.x, c.y - (7.0 - m)); vec2 l = q - o; vec2 b = lying ? l : l.yx; vec2 id = mod(o, vec2(4.0 * T)) + (lying ? 0.0 : 50.0);
    float k = hash(id + 2.0); Surf w = timber(fract(vec2(b.x * 0.12 + k * 5.0, b.y * 0.17 + hash(id + 6.0))), 8.0);
    float gap = min(min(b.x, 4.0 - b.x), min(b.y, 1.0 - b.y)) / 4.0; float on = smoothstep(0.002, 0.01, gap);
    float t = w.col.x * (0.87 + 0.25 * k) * (lying ? 1.02 : 0.97);
    return Surf(vec3(t * mix(0.42, 1.0, on)), 1.2 * smoothstep(0.0, 0.016, gap) + 0.12 * w.h, mix(0.9, 0.38 * w.rough + 0.08 * (k - 0.5), on));` },
  marblecheck: { T: 4, relief: 0.02, tinted: false, body: `vec2 id = floor(p), f = fract(p) - 0.5; float dark = mod(id.x + id.y, 2.0); vec2 s = p * 0.5 + floor(hash2(id + 3.0) * 4.0);
    float turn = hash(id + 7.0); if (turn > 0.5) s = s.yx; float v = veins(s, vec2(T * 0.5)); float n = fbm(p * 3.0, vec2(T * 3.0));
    vec3 col = mix(vec3(0.74, 0.70, 0.62) * (1.0 - 0.42 * v + 0.05 * n), vec3(0.05, 0.047, 0.043) * (1.0 + 0.5 * n) + 0.15 * v, dark);
    float edge = 0.5 - max(abs(f.x), abs(f.y)); float on = smoothstep(0.004, 0.012, edge);
    return Surf(mix(vec3(0.2, 0.185, 0.165), col, on), smoothstep(0.0, 0.02, edge), mix(0.9, 0.15 + 0.1 * v + 0.05 * n, on));` },
  terracotta: { T: 4, relief: 0.016, tinted: true, body: `vec2 q = p * 2.0, id = mod(floor(q), 2.0 * T), f = fract(q) - 0.5; float k = hash(id + 1.0);
    vec2 a = abs(f) - 0.44; float edge = -(length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - 0.035) + 0.01 * noise(p * 7.0, vec2(T * 7.0)); float on = smoothstep(0.0, 0.02, edge);
    float cloud = fbm(p * 3.0 + k * 9.0, vec2(T * 3.0)); float grit = noise(p * 60.0, vec2(T * 60.0)); float t = 0.97 + 0.26 * (k - 0.5) + 0.22 * cloud + 0.05 * grit;
    return Surf(mix(vec3(0.86, 1.08, 1.2), vec3(t, t * (0.98 + 0.05 * cloud), t), on), on * (0.9 + 0.35 * cloud) + 0.12 * grit, mix(0.95, 0.56 - 0.14 * cloud, on));` },
  concrete: { T: 6, relief: 0.018, tinted: true, body: `float a = fbm(p + 0.7 * fbm(p * 1.0 + 4.0, vec2(T)), vec2(T)); float b = fbm(p * 5.0, vec2(T * 5.0)); float hole = smoothstep(0.52, 0.66, noise(p * 13.0, vec2(T * 13.0)));
    float joint = min(abs(fract(p.x / 3.0 + 0.5) - 0.5), abs(fract(p.y / 3.0 + 0.5) - 0.5)) * 3.0; float on = smoothstep(0.004, 0.014, joint); float t = 1.0 + 0.17 * a + 0.07 * b - 0.22 * hole;
    return Surf(vec3(t * mix(0.45, 1.0, on)), on + 0.2 * b - 0.6 * hole, mix(0.9, 0.44 - 0.2 * a + 0.3 * hole, on));` },
  wool: { T: 3, relief: 0.03, tinted: true, body: `vec2 q = p * 15.0; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 id = mod(floor(q), 15.0 * T), f = fract(q) - 0.5; f += 0.22 * (hash2(id + 2.0) - 0.5);
    float h = sqrt(max(0.0, 1.0 - 3.4 * dot(f * vec2(0.85, 1.0), f * vec2(0.85, 1.0)))); float fuzz = noise(p * 90.0, vec2(T * 90.0));
    return Surf(vec3(0.68 + 0.38 * h + 0.2 * (hash(id + 5.0) - 0.5) + 0.06 * fuzz + 0.06 * fbm(p, vec2(T))), h + 0.15 * fuzz, 1.0);` },
} satisfies Record<string, { T: number; relief: number; tinted: boolean; body: string }>

/** Tiles covered by one repeat of a wall or floor surface. */
export const spanOf = (name: SurfaceName) => FINISH[name].T
export const isTinted = (name: SurfaceName) => FINISH[name].tinted

const VERTEX = 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

/** Furniture packs a tone, the normal and the roughness into one layer. */
const furnitureShader = NOISE + LAYERS.map((l, i) => `Surf layer${i}(vec2 p) { ${l.body} }`).join('\n') + /* glsl */ `
  varying vec2 vAt; uniform int uLayer; uniform float uTexel;
  Surf at(vec2 p) { ${LAYERS.map((_, i) => `if (uLayer == ${i}) return layer${i}(p);`).join(' ')} return layer0(p); }
  float relief() { ${LAYERS.map((l, i) => `if (uLayer == ${i}) return ${l.relief.toFixed(4)};`).join(' ')} return 0.0; }
  void main() {
    Surf s = at(vAt);
    vec2 n = vec2(s.h - at(fract(vAt + vec2(uTexel, 0.0))).h, s.h - at(fract(vAt + vec2(0.0, uTexel))).h) * relief() / uTexel;
    n /= sqrt(1.0 + dot(n, n));
    gl_FragColor = vec4(s.col.x * 0.5, n * 0.5 + 0.5, s.rough * 0.5);
  }`

/** Walls and floors use two layers: colour, then normal and roughness. */
const finishShader = (name: SurfaceName) => NOISE + /* glsl */ `
  varying vec2 vAt; uniform int uLayer; uniform float uTexel;
  const float T = ${FINISH[name].T.toFixed(1)};
  Surf at(vec2 p) { ${FINISH[name].body} }
  void main() {
    vec2 p = vAt * T;
    Surf s = at(p);
    if (uLayer == 0) { gl_FragColor = vec4(sqrt(clamp(s.col * 0.5, 0.0, 1.0)), 1.0); return; }
    float e = uTexel * T;
    vec2 n = vec2(s.h - at(mod(p + vec2(e, 0.0), T)).h, s.h - at(mod(p + vec2(0.0, e), T)).h) * ${FINISH[name].relief.toFixed(4)} / e;
    n /= sqrt(1.0 + dot(n, n));
    gl_FragColor = vec4(n * 0.5 + 0.5, s.rough, 1.0);
  }`

interface Bake {
  target: WebGLArrayRenderTarget
  paint: () => void
}

/** The painted textures belonging to one renderer. */
export interface Kit {
  /** Shared by all furniture. */
  stuff: { value: Texture }
  finish: (name: SurfaceName) => Texture
  /** Paints everything again, after the browser has dropped the graphics memory. */
  repaint: () => void
  dispose: () => void
}

function makeKit(gl: WebGLRenderer, keep: number): Kit {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new Mesh(new PlaneGeometry(2, 2))
  quad.frustumCulled = false
  scene.add(quad)

  const bake = (size: number, layers: number, fragmentShader: string): Bake => {
    const target = new WebGLArrayRenderTarget(size, size, layers, {
      wrapS: RepeatWrapping, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter,
      generateMipmaps: true, depthBuffer: false, anisotropy: Math.min(8, gl.capabilities.getMaxAnisotropy()),
    })
    const paint = () => {
      const material = new ShaderMaterial({
        vertexShader: VERTEX, fragmentShader, uniforms: { uLayer: { value: 0 }, uTexel: { value: 1 / size } },
        depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false,
      })
      quad.material = material
      const before = gl.getRenderTarget()
      for (let i = 0; i < layers; i++) {
        material.uniforms.uLayer.value = i
        // Smaller copies for distance are made once, after the last layer.
        target.texture.mipmapsAutoUpdate = i === layers - 1
        gl.setRenderTarget(target, i)
        gl.render(scene, camera)
      }
      gl.setRenderTarget(before)
      material.dispose()
    }
    paint()
    return { target, paint }
  }

  const furniture = bake(512, LAYERS.length, furnitureShader)
  const finishes = new Map<SurfaceName, Bake>()
  return {
    stuff: { value: furniture.target.texture },
    finish: (name) => {
      const made = finishes.get(name) ?? bake(1024, 2, finishShader(name))
      // Most recent last, so the first entry is always the one to let go.
      finishes.delete(name)
      finishes.set(name, made)
      if (finishes.size > keep) {
        const [old, b] = finishes.entries().next().value!
        b.target.dispose()
        finishes.delete(old)
      }
      return made.target.texture
    },
    repaint: () => [furniture, ...finishes.values()].forEach((b) => b.paint()),
    dispose: () => {
      for (const b of [furniture, ...finishes.values()]) b.target.dispose()
      quad.geometry.dispose()
    },
  }
}

const kits = new WeakMap<WebGLRenderer, Kit>()
/** `keep` is how many wall and floor surfaces stay in memory. The room needs two at a time, plus a few to flick between. */
export function kitFor(gl: WebGLRenderer, keep = 5): Kit {
  let kit = kits.get(gl)
  if (!kit) kits.set(gl, (kit = makeKit(gl, keep)))
  return kit
}
