// React Bits LightTunnel, adapted for a single homepage entrance.
(() => {
const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform float uScale;
uniform float uRatio;
uniform float uTime;
uniform float uDrift;
uniform vec2 uSteer;
uniform float uBend;
uniform float uCount;
uniform float uSwing;
uniform float uWave;
uniform float uWidth;
uniform float uPulseWidth;
uniform float uHead;
uniform float uTail;
uniform float uChance;
uniform float uSpacing;
uniform float uPulseSpeed;
uniform float uFlow;
uniform float uHalo;
uniform float uGlow;
uniform float uBrightness;
uniform float uVariance;
uniform float uBody;
uniform float uFadeNear;
uniform float uFadeFar;
uniform vec3 uCable;
uniform vec3 uPulse;
uniform vec3 uTunnel;
uniform vec3 uSurge;
uniform float uReveal;
uniform float uGrain;
uniform float uSeed;
uniform float uLight;
uniform float uOpacity;
out vec4 outColor;

const float TAU = 6.2831853;

vec3 inkOf(vec3 color, float depthOfInk) {
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float peak = max(color.r, max(color.g, color.b));
  float chroma = (peak - min(color.r, min(color.g, color.b))) / max(peak, 0.001);
  return color * min(1.0, mix(depthOfInk, depthOfInk * 1.7, chroma) / max(luma, 0.001));
}

float hash(float n) {
  return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453);
}

vec2 bendAt(float depth) {
  float reach = 1.0 - exp(-max(depth, 0.0) * 0.55);
  vec2 wobble = vec2(sin(uDrift * 0.37 + depth * 0.31), cos(uDrift * 0.29 + depth * 0.23)) * uBend;
  return (wobble + uSteer) * reach;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution - uCenter) / uScale;
  float depth = -log(max(length(p), 1e-5));
  vec2 q = p;
  for (int i = 0; i < 4; i++) {
    q = p - bendAt(depth);
    depth = -log(max(length(q), 1e-5));
  }
  float r = length(q);
  float px = r * uScale;
  float turn = atan(q.y, q.x) / TAU;
  float s = turn - uSwing - uWave * sin(depth * 1.2 + uDrift * 0.5);
  float cell = floor(s * uCount);
  float spacing = TAU * px / uCount;
  float near = smoothstep(0.55, 1.25, r);
  float width = uWidth * (1.0 + near * 1.2);
  float soft = uRatio * (0.55 + near * 0.9);
  float tight = uRatio * uHalo * (1.0 + near);
  float wide = tight * 4.5;

  float lines = 0.0;
  float body = 0.0;
  vec3 glow = vec3(0.0);
  float strokes = 0.0;
  for (int k = -3; k <= 3; k++) {
    float i = cell + float(k);
    float id = mod(i, uCount);
    float h1 = hash(id);
    float h2 = hash(id + 17.0);
    float h3 = hash(id + 41.0);
    float h4 = hash(id + 73.0);
    float center = (i + 0.5 + (h1 - 0.5) * 0.55) / uCount;
    center += 0.12 * sin(depth * (0.8 + h2 * 0.9) + uDrift * (0.4 + h3 * 0.5) + h4 * TAU) / uCount;
    float d = abs(s - center) * TAU * px;
    float shade = 1.0 + uVariance * (h3 - 0.5) * 0.9;
    float reach = smoothstep(spacing * 2.4, spacing * 1.4, d);

    lines += smoothstep(width + soft, width - soft, d) * shade;
    body += exp(-d / max(spacing * 0.22, 0.001)) * shade * reach;

    float x = depth * uSpacing + uTime * uPulseSpeed * (0.55 + h2 * 0.6) * uFlow + h4 * 7.0;
    float lead = (fract(x) - 0.5) / uSpacing * uFlow;
    float lit = step(hash(id * 3.7 + floor(x) * 13.1), uChance);
    float limit = 0.5 / uSpacing;
    float head = exp(-pow(max(-lead, 0.0) / uHead, 2.0)) * smoothstep(-limit, -limit * 0.8, lead);
    float tail = exp(-max(lead, 0.0) / uTail) * smoothstep(limit, limit * 0.55, lead);
    float pulse = (lead < 0.0 ? head : tail) * lit;
    float ring = uSurge.y * exp(-pow(abs(depth - uSurge.x) / uSurge.z, 2.0));
    pulse = max(pulse, ring);
    float hot = pulse * (lead < 0.0 ? 1.0 : exp(-max(lead, 0.0) / (uTail * 0.35)));

    float core = uPulseWidth * width + 0.35 * uRatio;
    float stroke = smoothstep(core + soft, core - soft, d);
    float bloom = (exp(-d / tight) * 0.7 + exp(-d / wide) * 0.18) * uGlow * reach;
    vec3 tint = mix(uPulse, vec3(1.0), hot * 0.55 * (1.0 - uLight));
    glow += tint * pulse * (stroke * 1.5 + bloom) * shade;
    strokes += pulse * stroke * shade;
  }

  float lod = smoothstep(4.0, 1.2, spacing);
  float average = min(2.0 * uWidth / max(spacing, 0.001), 1.0);
  lines = mix(lines, average, lod);
  glow = mix(glow, uPulse * average * 0.6 * uChance, lod);
  strokes = mix(strokes, average * 0.6 * uChance, lod);
  body = mix(body, 1.0, lod) * uBody;

  float rr = r * 0.25;
  float fade = smoothstep(0.0, uFadeNear, rr) * smoothstep(uFadeFar, uFadeFar * 0.55, rr);
  fade *= smoothstep(uReveal - 0.6, uReveal, depth);

  float grain = 1.0;
  if (uGrain > 0.0) {
    grain += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTime * 7.0) * 43758.5453) - 0.5) * uGrain * 4.0;
  }

  if (uLight > 0.5) {
    float hairline = clamp(lines * 0.26 + body * 0.2, 0.0, 1.0);
    float stroke = clamp(strokes * 1.6, 0.0, 1.0);
    float haze = clamp(length(glow) * 0.12, 0.0, 0.25);
    float ink = clamp(hairline + stroke + haze, 0.0, 1.0) * fade * uOpacity * grain;
    vec3 tone = mix(inkOf(uCable, 0.3), inkOf(uPulse, 0.16), clamp(stroke + haze * 2.0, 0.0, 1.0));
    tone = mix(tone, inkOf(uTunnel, 0.3), clamp(body * uBody, 0.0, 1.0) * 0.5);
    outColor = vec4(tone * ink, ink);
    return;
  }

  vec3 light = (uCable * lines * 0.12 + uTunnel * body * 0.35 + glow) * uBrightness * fade * grain;
  vec3 mapped = (1.0 - exp(-light * 1.4)) * uOpacity;
  outColor = vec4(mapped, max(mapped.r, max(mapped.g, mapped.b)));
}`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
};

const link = gl => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'aPosition');
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
};


const root = document.documentElement;
const template = document.querySelector('#opening');
template.remove();
let stopOpening;
function runOpening(preview=false){
stopOpening?.();
const config=window.openingSettings;
clearTimeout(window.openingFallback);
if(config.mode==='off'){
  root.classList.remove('entering');
  root.classList.add('entered');
  return;
}
if(preview){
  window.scrollTo({top:0,behavior:'instant'});
  root.classList.add('entering','previewing');
}
const cover = template.cloneNode(true);
document.body.prepend(cover);
let ascii;
const duration=config.duration;
const veil = cover.firstElementChild;
const canvas = cover.querySelector('canvas');
const film = document.querySelector('#film');
let focusIn;
const reduce = matchMedia('(prefers-reduced-motion:reduce)');
const events = new AbortController();
const arrivals = preview ? [] : document.querySelector('#cards').getAnimations({subtree:true});
arrivals.forEach(a=>a.pause());
let gl, shader, buffer, raf, start, finished = false, revealing = false;
const smooth = (x,a,b) => {
  const t=clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
};

function init(){
  if(config.mode==='ascii'){
    ascii=window.createGradientASCII(cover,canvas,{
      shape:config.shape,colors:config.colors,cellSize:config.cellSize,density:config.density/100,
      characters:config.characters,speed:config.speed,mouseInteraction:false,clickEffect:'none',
      dpr:Math.min(devicePixelRatio,1.5,Math.sqrt(1350000/(innerWidth*innerHeight)))
    });
    if(ascii) return;
  }
  gl = canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});
  if(!gl || !(shader=link(gl))) return;
  gl.useProgram(shader.program);
  buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const u=shader.uniforms;
  const params={
    uBend:.055,uCount:56,uWave:.033,uPulseWidth:1.55,uHead:.08,uTail:.36,
    uChance:.68,uSpacing:.4,uPulseSpeed:1.08,uFlow:1,uHalo:3.2,uGlow:1.2,
    uBrightness:1.25,uVariance:1,uBody:.38,uFadeNear:.22,uFadeFar:2,
    uSeed:4,uOpacity:1
  };
  for(const [key,value] of Object.entries(params)) gl.uniform1f(u[key],value);
  gl.uniform3f(u.uCable,.35,.66,1);
  gl.uniform3f(u.uPulse,.75,.96,1);
  gl.uniform3f(u.uTunnel,.12,.32,.75);
  const ratio = Math.min(devicePixelRatio,1.5,Math.sqrt(1100000/(innerWidth*innerHeight)));
  canvas.width=Math.round(innerWidth*ratio);
  canvas.height=Math.round(innerHeight*ratio);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.uniform2f(u.uResolution,canvas.width,canvas.height);
  gl.uniform1f(u.uRatio,Math.max(.75,ratio));
  gl.uniform1f(u.uWidth,Math.max(.75,ratio)*.88);
}
function draw(t,travel){
  if(ascii){
    ascii.render(t,t/1.32);
    canvas.style.opacity=1-smooth(t,.44,1.32);
    return;
  }
  if(!shader) return;
  const u=shader.uniforms;
  const surge=smooth(t,.06,.3)*(1-smooth(t,.54,.92));
  gl.uniform1f(u.uScale,Math.min(canvas.width,canvas.height)*(.44+.28*travel));
  gl.uniform1f(u.uTime,t*.52+t*t*.22);
  gl.uniform1f(u.uDrift,t*.64);
  gl.uniform1f(u.uSwing,Math.sin(t*.8)*.028);
  gl.uniform3f(u.uSurge,2.25-t*4.1,surge*.56,.34);
  gl.uniform1f(u.uReveal,.88-3.2*smooth(t,0,.58));
  gl.uniform1f(u.uOpacity,1-smooth(t,.42,1.32));
  gl.drawArrays(gl.TRIANGLES,0,3);
}
function reveal(){
  if(revealing) return;
  revealing=true;
  root.classList.add('revealing');
  for(const anim of arrivals){
    anim.playbackRate=1.5;
    anim.play();
  }
  for(const [selector,delay,duration] of [['.intro h1',0,1240],['.intro p',100,1170],['#home nav',80,780],['.controls',140,750]]){
    document.querySelector(selector).animate([{opacity:0},{opacity:1}],
      {delay,duration,easing:'cubic-bezier(.33,0,.22,1)',fill:'backwards'});
  }
}
function finish(skip=true){
  if(finished) return;
  finished=true;
  cancelAnimationFrame(raf);
  focusIn?.cancel();
  events.abort();
  if(skip){
    arrivals.forEach(a=>a.cancel());
    if(revealing) document.querySelectorAll('.intro h1,.intro p,#home nav,.controls').forEach(el=>{
      el.getAnimations().forEach(a=>a.cancel());
    });
  }
  root.classList.add('entered');
  root.classList.remove('entering','revealing','previewing');
  stopOpening=null;
  cover.remove();
  ascii?.dispose();
  if(buffer) gl.deleteBuffer(buffer);
  if(shader) gl.deleteProgram(shader.program);
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
}
function play(){
  if(scrollY>1 || (reduce.matches && !preview) || !root.classList.contains('entering')) return finish();
  init();
  focusIn=film.animate([
    {transform:'scale(1.055)',filter:'blur(6px)'},
    {transform:'scale(1)',filter:'blur(0px)'}
  ],{duration:duration*940,easing:'cubic-bezier(.35,0,.25,1)'});
  function render(now){
    if(finished) return;
    if(!root.classList.contains('entering')) return finish();
    start ??= now;
    const t=(now-start)/1000*1.32/duration;
    if(t>=.34) reveal();
    if(t>=1.32) return finish(false);
    veil.style.opacity=1-smooth(t,.08,1.08);
    try {draw(t,smooth(t,.15,1.32))}
    catch(error){finish();console.warn('Opening',error);return}
    raf=requestAnimationFrame(render);
  }
  render(performance.now());
}
for(const event of ['pointerdown','wheel','keydown','pagehide','resize','scroll']){
  window.addEventListener(event,()=>{if(event!=='scroll'||scrollY>1)finish()},{passive:true,signal:events.signal});
}
reduce.addEventListener('change',()=>finish(),{signal:events.signal});
stopOpening=finish;
try {play()} catch(error){finish();console.warn('Opening',error)}
}
window.addEventListener('preview-opening',()=>runOpening(true));
if(root.classList.contains('entering')) runOpening();
})();
