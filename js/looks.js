// Light effects and engraving for the live model. Both are small additions to the standard three.js material shaders.
import { product } from './config.js';

export const EFFECTS = { off: 0, steady: 1, breathe: 2, wave: 3, spectrum: 4 };
const { breatheSeconds, waveSeconds } = product.motion;

// vyGlow returns the light at a point of the body. pos is in centimetres, z runs from nose to tail.
const GLOW = `
uniform float uTime; uniform int uMode; uniform vec3 uGlow;
vec3 vyHue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
vec3 vyGlow(vec3 pos){
  if (uMode == 0) return vec3(0.);
  if (uMode == 2) return uGlow * (.12 + .88 * pow(.5 - .5 * cos(uTime * ${(2 * Math.PI / breatheSeconds).toFixed(4)}), 1.6));
  if (uMode == 3) { float d = fract(uTime / ${waveSeconds.toFixed(2)} - (pos.z + 6.4) / 12.8); return uGlow * (.1 + 1.25 * exp(-pow((d - .5) * 5., 2.))); }
  if (uMode == 4) { vec3 c = vyHue(fract(uTime * .16 - atan(pos.z, pos.x) / 6.28318)); return c * c; }
  return uGlow;
}`;

export function makeLooks(T, renderer) {
  const u = { uTime: { value: .85 }, uMode: { value: 1 }, uGlow: { value: new T.Color('#1f6dff') }, uName: { value: null }, uNameOn: { value: 0 }, uNameInk: { value: new T.Color('#8d929c') }, uBody: { value: new T.Matrix4() } };
  const place = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = `uniform mat4 uBody; varying vec3 vBody;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBody = (uBody * modelMatrix * vec4(transformed, 1.)).xyz;');
  };

  // Emissive parts: material.emissiveIntensity stays the strength, the colour comes from vyGlow.
  function light(m) {
    m.onBeforeCompile = s => { place(s); s.fragmentShader = `varying vec3 vBody;\n${GLOW}\n${s.fragmentShader}`.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vyGlow(vBody);'); };
    m.customProgramCacheKey = () => 'vyro-light';
  }

  // The name is projected straight down onto the palm: 3.9 cm wide, 0.6 cm tall, readable from behind the mouse.
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 158;
  const tex = new T.CanvasTexture(cv); tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); u.uName.value = tex;
  function engrave(m) {
    m.onBeforeCompile = s => {
      place(s);
      s.fragmentShader = `varying vec3 vBody; uniform sampler2D uName; uniform float uNameOn; uniform vec3 uNameInk; float vyCut = 0.;\n${s.fragmentShader}`
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 vyUv = vec2(vBody.x / 3.9 + .5, (4.68 - vBody.z) / .6 + .5);
          if (uNameOn > .5 && vBody.y > 1.8 && all(greaterThan(vyUv, vec2(0.))) && all(lessThan(vyUv, vec2(1.)))) vyCut = texture2D(uName, vyUv).a;
          diffuseColor.rgb = mix(diffuseColor.rgb, uNameInk, vyCut);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .62, vyCut);');
    };
    m.customProgramCacheKey = () => 'vyro-engrave';
  }
  function setName(text) {
    const c = cv.getContext('2d'); c.clearRect(0, 0, 1024, 158); u.uNameOn.value = text ? 1 : 0;
    if (text) {
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '6px';
      let size = 128; do { c.font = `700 ${size}px Sora, sans-serif`; size -= 4; } while (c.measureText(text).width > 990 && size > 40);
      c.fillText(text, 515, 86);
    }
    tex.needsUpdate = true;
  }

  // Underglow: light on the desk around the body. It adds to whatever the page shows behind it.
  const pool = new T.Mesh(new T.PlaneGeometry(26, 30), new T.ShaderMaterial({
    uniforms: { ...u, uPower: { value: 0 } }, transparent: true, depthWrite: false,
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: 'varying vec3 vBody; void main(){ vBody = vec3(position.x, 0., -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vBody; uniform float uPower; ${GLOW}
      void main(){ vec2 q = abs(vBody.xz) - vec2(1.5, 4.2); float d = length(max(q, 0.)) - 1.6; float a = exp(-max(d, 0.) * .72) * smoothstep(8.5, 3., d); gl_FragColor = vec4(vyGlow(vBody) * a * uPower, 0.); }`
  }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = -.05; pool.visible = false;

  return { u, light, engrave, setName, pool, moving: () => u.uMode.value >= 2 };
}
