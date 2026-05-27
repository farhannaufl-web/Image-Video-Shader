/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ShaderStates, DitherPattern, CharSet, Palette } from '../types';

// Standard quad vertex shader
const VERTEX_SHADER_SOURCE = `
  attribute vec2 position;
  varying vec2 v_texCoord;
  void main() {
    v_texCoord = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

// Shaders sources for each effect
const BASE_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  void main() {
    gl_FragColor = texture2D(u_image, v_texCoord);
  }
`;

const BITMAP_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_pixelSize;
  uniform float u_contrast;
  uniform float u_pattern; // 0.0 = Bayer 4x4, 1.0 = Bayer 8x8, 2.0 = Random

  float getBayer4(vec2 p) {
    int x = int(mod(p.x, 4.0));
    int y = int(mod(p.y, 4.0));
    int index = y * 4 + x;
    if (index == 0) return 0.0 / 16.0;
    if (index == 1) return 8.0 / 16.0;
    if (index == 2) return 2.0 / 16.0;
    if (index == 3) return 10.0 / 16.0;
    if (index == 4) return 12.0 / 16.0;
    if (index == 5) return 4.0 / 16.0;
    if (index == 6) return 14.0 / 16.0;
    if (index == 7) return 6.0 / 16.0;
    if (index == 8) return 3.0 / 16.0;
    if (index == 9) return 11.0 / 16.0;
    if (index == 10) return 1.0 / 16.0;
    if (index == 11) return 9.0 / 16.0;
    if (index == 12) return 15.0 / 16.0;
    if (index == 13) return 7.0 / 16.0;
    if (index == 14) return 13.0 / 16.0;
    return 5.0 / 16.0;
  }

  float getBayer8(vec2 p) {
    vec2 m = mod(p, 8.0);
    int x = int(m.x);
    int y = int(m.y);
    if (y == 0) {
      if (x == 0) return 0.0/64.0; if (x == 1) return 48.0/64.0; if (x == 2) return 12.0/64.0; if (x == 3) return 60.0/64.0;
      if (x == 4) return 3.0/64.0; if (x == 5) return 51.0/64.0; if (x == 6) return 15.0/64.0; return 63.0/64.0;
    }
    if (y == 1) {
      if (x == 0) return 32.0/64.0; if (x == 1) return 16.0/64.0; if (x == 2) return 44.0/64.0; if (x == 3) return 28.0/64.0;
      if (x == 4) return 35.0/64.0; if (x == 5) return 19.0/64.0; if (x == 6) return 47.0/64.0; return 31.0/64.0;
    }
    if (y == 2) {
      if (x == 0) return 8.0/64.0; if (x == 1) return 56.0/64.0; if (x == 2) return 4.0/64.0; if (x == 3) return 52.0/64.0;
      if (x == 4) return 11.0/64.0; if (x == 5) return 59.0/64.0; if (x == 6) return 7.0/64.0; return 55.0/64.0;
    }
    if (y == 3) {
      if (x == 0) return 40.0/64.0; if (x == 1) return 24.0/64.0; if (x == 2) return 36.0/64.0; if (x == 3) return 20.0/64.0;
      if (x == 4) return 43.0/64.0; if (x == 5) return 27.0/64.0; if (x == 6) return 39.0/64.0; return 23.0/64.0;
    }
    if (y == 4) {
      if (x == 0) return 2.0/64.0; if (x == 1) return 50.0/64.0; if (x == 2) return 14.0/64.0; if (x == 3) return 62.0/64.0;
      if (x == 4) return 1.0/64.0; if (x == 5) return 49.0/64.0; if (x == 6) return 13.0/64.0; return 61.0/64.0;
    }
    if (y == 5) {
      if (x == 0) return 34.0/64.0; if (x == 1) return 18.0/64.0; if (x == 2) return 46.0/64.0; if (x == 3) return 30.0/64.0;
      if (x == 4) return 33.0/64.0; if (x == 5) return 17.0/64.0; if (x == 6) return 45.0/64.0; return 29.0/64.0;
    }
    if (y == 6) {
      if (x == 0) return 10.0/64.0; if (x == 1) return 58.0/64.0; if (x == 2) return 6.0/64.0; if (x == 3) return 54.0/64.0;
      if (x == 4) return 9.0/64.0; if (x == 5) return 57.0/64.0; if (x == 6) return 5.0/64.0; return 53.0/64.0;
    }
    // y == 7
    if (x == 0) return 42.0/64.0; if (x == 1) return 26.0/64.0; if (x == 2) return 38.0/64.0; if (x == 3) return 22.0/64.0;
    if (x == 4) return 41.0/64.0; if (x == 5) return 25.0/64.0; if (x == 6) return 37.0/64.0; return 21.0/64.0;
  }

  float getRandom(vec2 co) {
    return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 pixelCoord = v_texCoord * u_resolution;
    vec2 blockCoord = floor(pixelCoord / u_pixelSize) * u_pixelSize;
    vec2 sampleCoord = (blockCoord + u_pixelSize * 0.5) / u_resolution;
    
    vec3 color = texture2D(u_image, clamp(sampleCoord, 0.0, 1.0)).rgb;
    
    // Apply contrast
    color = (color - 0.5) * u_contrast + 0.5;
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    
    float thresh = 0.5;
    if (u_pattern < 0.5) {
      thresh = getBayer4(pixelCoord);
    } else if (u_pattern < 1.5) {
      thresh = getBayer8(pixelCoord);
    } else {
      thresh = getRandom(blockCoord);
    }
    
    float outputVal = luma > thresh ? 1.0 : 0.0;
    gl_FragColor = vec4(vec3(outputVal), 1.0);
  }
`;

const ASCII_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform sampler2D u_asciiAtlas;
  uniform vec2 u_resolution;
  uniform float u_fontSize;
  uniform float u_charCount;
  uniform float u_colorMode; // 0.0 = green monochrome, 1.0 = original color

  void main() {
    // Cell coordinate
    vec2 cell = floor(v_texCoord * u_resolution / u_fontSize);
    // Center sample coordinate for the cell
    vec2 sampleCoord = (cell * u_fontSize + u_fontSize * 0.5) / u_resolution;
    vec3 pixelColor = texture2D(u_image, clamp(sampleCoord, 0.0, 1.0)).rgb;
    
    // Calculate average luma
    float luma = dot(pixelColor, vec3(0.299, 0.587, 0.114));
    
    // Select specific character slot in Atlas
    float charIndex = floor(luma * (u_charCount - 0.001));
    
    // Coordinate relative to this cell [0.0, 1.0]
    vec2 cellUv = fract(v_texCoord * u_resolution / u_fontSize);
    
    // Invert y inside cell because text in canvas renders downwards
    cellUv.y = 1.0 - cellUv.y;
    
    // Map cellUv to atlas spot
    vec2 atlasUv = vec2((charIndex + cellUv.x) / u_charCount, cellUv.y);
    float charVal = texture2D(u_asciiAtlas, clamp(atlasUv, 0.0, 1.0)).r;
    
    vec3 finalColor;
    if (u_colorMode < 0.5) {
      finalColor = vec3(0.0, 1.0, 0.4) * charVal; // Cyber Neon Matrix Green
    } else {
      finalColor = pixelColor * charVal;
    }
    
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

const HALFTONE_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_dotSize;
  uniform float u_angle;
  uniform float u_smoothing;

  vec2 rotate(vec2 p, float angleDegrees) {
    float r = radians(angleDegrees);
    float s = sin(r);
    float c = cos(r);
    return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  }

  void main() {
    vec2 pixelCoord = v_texCoord * u_resolution;
    vec2 centroidOffset = u_resolution * 0.5;
    
    // Rotate pixel coords to sample along halftone grid angles
    vec2 rotCoord = rotate(pixelCoord - centroidOffset, u_angle) + centroidOffset;
    
    vec2 gridCoord = floor(rotCoord / u_dotSize);
    vec2 localCoord = fract(rotCoord / u_dotSize) - 0.5; // [-0.5, 0.5]
    
    // Rotate back the grid center to sample the source image perfectly
    vec2 cellCentroidRotated = (gridCoord + 0.5) * u_dotSize;
    vec2 cellCentroid = rotate(cellCentroidRotated - centroidOffset, -u_angle) + centroidOffset;
    vec2 sampleCoord = cellCentroid / u_resolution;
    
    sampleCoord = clamp(sampleCoord, 0.0, 1.0);
    vec3 color = texture2D(u_image, sampleCoord).rgb;
    
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    
    float dist = length(localCoord);
    float maxRadius = 0.5 * 1.414;
    float radius = luma * maxRadius;
    
    // Dot mask
    float blur = u_smoothing * maxRadius + 0.01;
    float alpha = smoothstep(radius, radius - blur, dist);
    
    gl_FragColor = vec4(color * alpha, 1.0);
  }
`;

const GLITCH_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_glitchFrequency;
  uniform float u_scanlineIntensity;
  uniform float u_dispersion;

  float noise(float p) {
    return fract(sin(p * 1234.5678) * 43758.5453);
  }

  void main() {
    vec2 uv = v_texCoord;
    float glitchThreshold = 1.0 - u_glitchFrequency;
    
    // Horizontal tracking slice slices
    float sliceY = floor(uv.y * 35.0);
    float sliceNoise = noise(sliceY + floor(u_time * 6.0));
    
    float shiftX = 0.0;
    if (sliceNoise > glitchThreshold) {
      shiftX = (noise(sliceY + 2.1) - 0.5) * 0.05 * u_glitchFrequency;
    }
    
    // Fine-grain horizontal glitches
    float microY = floor(uv.y * 120.0);
    float microNoise = noise(microY + floor(u_time * 20.0));
    if (microNoise > (glitchThreshold + 0.06)) {
      shiftX += (noise(microY + 4.9) - 0.5) * 0.012 * u_glitchFrequency;
    }
    
    vec2 uvShifted = vec2(uv.x + shiftX, uv.y);
    uvShifted = clamp(uvShifted, 0.0, 1.0);
    
    // Chromatic dispersion during horizontal jitter
    float disp = u_dispersion * 0.015 * (0.5 + 0.5 * sin(u_time * 12.0));
    vec3 color;
    color.r = texture2D(u_image, clamp(vec2(uvShifted.x + disp, uvShifted.y), 0.0, 1.0)).r;
    color.g = texture2D(u_image, uvShifted).g;
    color.b = texture2D(u_image, clamp(vec2(uvShifted.x - disp, uvShifted.y), 0.0, 1.0)).b;
    
    // Add analog scanlines
    float scanline = sin(uv.y * u_resolution.y * 1.5) * 0.5 + 0.5;
    color *= 1.0 - u_scanlineIntensity * scanline * 0.6;
    
    gl_FragColor = vec4(color, 1.0);
  }
`;

const RGBSHIFT_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform float u_shiftAmount;
  uniform float u_shiftAngle;

  void main() {
    float r = radians(u_shiftAngle);
    vec2 offset = vec2(cos(r), sin(r)) * u_shiftAmount;
    
    float red = texture2D(u_image, clamp(v_texCoord + offset, 0.0, 1.0)).r;
    float green = texture2D(u_image, v_texCoord).g;
    float blue = texture2D(u_image, clamp(v_texCoord - offset, 0.0, 1.0)).b;
    
    gl_FragColor = vec4(red, green, blue, 1.0);
  }
`;

const CHROMATIC_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform float u_falloff;
  uniform float u_blurAmount;

  void main() {
    vec2 toCenter = v_texCoord - 0.5;
    float dist = length(toCenter);
    
    // Displacement scales as distance to center powered by 'falloff' factor
    float rFactor = pow(dist * 2.0, u_falloff) * u_blurAmount * 0.06;
    
    vec2 redUv = v_texCoord + normalize(toCenter) * rFactor;
    vec2 blueUv = v_texCoord - normalize(toCenter) * rFactor;
    
    float r = texture2D(u_image, clamp(redUv, 0.0, 1.0)).r;
    float g = texture2D(u_image, v_texCoord).g;
    float b = texture2D(u_image, clamp(blueUv, 0.0, 1.0)).b;
    
    gl_FragColor = vec4(r, g, b, 1.0);
  }
`;

const EDGE_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_threshold;
  uniform vec3 u_edgeColor;
  uniform vec3 u_backgroundColor;

  float getLuma(vec2 uv) {
    vec3 c = texture2D(u_image, clamp(uv, 0.0, 1.0)).rgb;
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    vec2 d = vec2(1.0) / u_resolution;
    
    float m00 = getLuma(v_texCoord + vec2(-d.x, -d.y));
    float m10 = getLuma(v_texCoord + vec2(0.0, -d.y));
    float m20 = getLuma(v_texCoord + vec2(d.x, -d.y));
    
    float m01 = getLuma(v_texCoord + vec2(-d.x, 0.0));
    float m21 = getLuma(v_texCoord + vec2(d.x, 0.0));
    
    float m02 = getLuma(v_texCoord + vec2(-d.x, d.y));
    float m12 = getLuma(v_texCoord + vec2(0.0, d.y));
    float m22 = getLuma(v_texCoord + vec2(d.x, d.y));
    
    float gx = m00 + 2.0 * m01 + m02 - m20 - 2.0 * m21 - m22;
    float gy = m00 + 2.0 * m10 + m20 - m02 - 2.0 * m12 - m22;
    
    float grad = length(vec2(gx, gy));
    
    vec3 color;
    if (grad > u_threshold) {
      color = u_edgeColor;
    } else {
      color = u_backgroundColor;
    }
    
    gl_FragColor = vec4(color, 1.0);
  }
`;

const HEAT_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform float u_thermalBoost;
  uniform float u_palette; // 0.0 = Classic, 1.0 = Ironbow

  vec3 getClassicThermal(float val) {
    if (val < 0.25) {
      return mix(vec3(0.0, 0.0, 0.5), vec3(0.0, 0.5, 1.0), val / 0.25);
    } else if (val < 0.5) {
      return mix(vec3(0.0, 0.5, 1.0), vec3(1.0, 0.5, 0.0), (val - 0.25) / 0.25);
    } else if (val < 0.75) {
      return mix(vec3(1.0, 0.5, 0.0), vec3(1.0, 0.0, 0.0), (val - 0.5) / 0.25);
    } else if (val < 0.9) {
      return mix(vec3(1.0, 0.0, 0.0), vec3(1.0, 1.0, 0.0), (val - 0.75) / 0.15);
    } else {
      return mix(vec3(1.0, 1.0, 0.0), vec3(1.0, 1.0, 1.0), (val - 0.9) / 0.1);
    }
  }

  vec3 getIronbow(float val) {
    if (val < 0.2) {
      return mix(vec3(0.05, 0.0, 0.15), vec3(0.2, 0.0, 0.35), val / 0.2);
    } else if (val < 0.5) {
      return mix(vec3(0.2, 0.0, 0.35), vec3(0.85, 0.2, 0.2), (val - 0.2) / 0.3);
    } else if (val < 0.8) {
      return mix(vec3(0.85, 0.2, 0.2), vec3(0.95, 0.8, 0.1), (val - 0.5) / 0.3);
    } else {
      return mix(vec3(0.95, 0.8, 0.1), vec3(1.0, 1.0, 1.0), (val - 0.8) / 0.2);
    }
  }

  void main() {
    vec3 rawColor = texture2D(u_image, v_texCoord).rgb;
    float luma = dot(rawColor, vec3(0.299, 0.587, 0.114));
    float heatValue = clamp(luma * u_thermalBoost, 0.0, 1.0);
    
    vec3 thermalColor;
    if (u_palette < 0.5) {
      thermalColor = getClassicThermal(heatValue);
    } else {
      thermalColor = getIronbow(heatValue);
    }
    
    gl_FragColor = vec4(thermalColor, 1.0);
  }
`;

// Helper to compile a shader stage
function createShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create WebGL Shader object.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error('Shader compilation error: ' + log);
  }
  return shader;
}

// Helper to create program
function createProgram(gl: WebGLRenderingContext, vertexSrc: string, fragmentSrc: string): WebGLProgram {
  const vs = createShader(gl, gl.VERTEX_SHADER, vertexSrc);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fragmentSrc);
  const program = gl.createProgram();
  if (!program) throw new Error('Could not create WebGL Program.');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error('WebGL Program link error: ' + gl.getProgramInfoLog(program));
  }
  return program;
}

// Map edge colors fromhex to normalized rgb array
function hexToNormalizedRGB(hex: string): [number, number, number] {
  const cleanHex = hex.replace('#', '');
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
  return [isNaN(r) ? 1.0 : r, isNaN(g) ? 1.0 : g, isNaN(b) ? 1.0 : b];
}

export class WebGLPipeline {
  private gl: WebGLRenderingContext | null = null;
  private canvas: HTMLCanvasElement | null = null;
  
  // Pipeline Programs
  private baseProgram: WebGLProgram | null = null;
  private bitmapProgram: WebGLProgram | null = null;
  private asciiProgram: WebGLProgram | null = null;
  private halftoneProgram: WebGLProgram | null = null;
  private glitchProgram: WebGLProgram | null = null;
  private rgbShiftProgram: WebGLProgram | null = null;
  private chromaticProgram: WebGLProgram | null = null;
  private edgeProgram: WebGLProgram | null = null;
  private heatProgram: WebGLProgram | null = null;

  // Geometry
  private vertexBuffer: WebGLBuffer | null = null;

  // Framebuffers and ping-pong textures
  private fboTextures: [WebGLTexture | null, WebGLTexture | null] = [null, null];
  private fbos: [WebGLFramebuffer | null, WebGLFramebuffer | null] = [null, null];
  private lastFboSize = { w: 0, h: 0 };
  
  // Input Texture
  private mediaTexture: WebGLTexture | null = null;

  // Character atlas canvas texture for ASCII filter
  private asciiAtlasTexture: WebGLTexture | null = null;
  private currentAsciiSet: CharSet | null = null;

  init(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', {
      alpha: false,
      depth: false,
      antialias: false,
      preserveDrawingBuffer: true, // Crucial for getting snapshots and toDataURL
    });
    
    if (!gl) {
      throw new Error('WebGL not supported on this browser.');
    }
    this.gl = gl;

    // Initialize all programs
    this.baseProgram = createProgram(gl, VERTEX_SHADER_SOURCE, BASE_FRAGMENT_SHADER);
    this.bitmapProgram = createProgram(gl, VERTEX_SHADER_SOURCE, BITMAP_FRAGMENT_SHADER);
    this.asciiProgram = createProgram(gl, VERTEX_SHADER_SOURCE, ASCII_FRAGMENT_SHADER);
    this.halftoneProgram = createProgram(gl, VERTEX_SHADER_SOURCE, HALFTONE_FRAGMENT_SHADER);
    this.glitchProgram = createProgram(gl, VERTEX_SHADER_SOURCE, GLITCH_FRAGMENT_SHADER);
    this.rgbShiftProgram = createProgram(gl, VERTEX_SHADER_SOURCE, RGBSHIFT_FRAGMENT_SHADER);
    this.chromaticProgram = createProgram(gl, VERTEX_SHADER_SOURCE, CHROMATIC_FRAGMENT_SHADER);
    this.edgeProgram = createProgram(gl, VERTEX_SHADER_SOURCE, EDGE_FRAGMENT_SHADER);
    this.heatProgram = createProgram(gl, VERTEX_SHADER_SOURCE, HEAT_FRAGMENT_SHADER);

    // Setup full screen clip-space quad
    const vertices = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
      -1,  1,
       1, -1,
       1,  1,
    ]);
    this.vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    // Create persistent source media texture
    this.mediaTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.mediaTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  // Create or refresh ping-pong FBOs depending on active size
  private resizeFramebuffers(width: number, height: number) {
    if (!this.gl) return;
    const gl = this.gl;

    if (this.lastFboSize.w === width && this.lastFboSize.h === height) return;

    // Delete existing
    for (let i = 0; i < 2; i++) {
      if (this.fboTextures[i]) gl.deleteTexture(this.fboTextures[i]);
      if (this.fbos[i]) gl.deleteFramebuffer(this.fbos[i]);
      
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

      this.fboTextures[i] = texture;
      this.fbos[i] = fbo;
    }

    this.lastFboSize = { w: width, h: height };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Build the ASCII glyph atlas canvas texture
  private updateAsciiAtlas(charSet: CharSet) {
    if (!this.gl) return;
    if (this.asciiAtlasTexture && this.currentAsciiSet === charSet) return; // Cached

    const gl = this.gl;
    const chars = charSet === 'Binary (01)' ? [' ', '0', '1']
                : charSet === 'Minimal (X.)' ? [' ', '.', 'X']
                : [' ', '.', '+', '*', '#', '@'];
    
    const charWidth = 16;
    const charHeight = 24;
    
    const count = chars.length;
    const textCanvas = document.createElement('canvas');
    textCanvas.width = charWidth * count;
    textCanvas.height = charHeight;

    const ctx = textCanvas.getContext('2d')!;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, textCanvas.width, textCanvas.height);
    
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    chars.forEach((char, index) => {
      ctx.fillText(char, index * charWidth + charWidth / 2, charHeight / 2);
    });

    if (this.asciiAtlasTexture) {
      gl.deleteTexture(this.asciiAtlasTexture);
    }

    this.asciiAtlasTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.asciiAtlasTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    this.currentAsciiSet = charSet;
  }

  uploadSource(source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement) {
    if (!this.gl || !this.mediaTexture) return;
    const gl = this.gl;
    
    gl.bindTexture(gl.TEXTURE_2D, this.mediaTexture);
    
    // Check if video is loaded and ready
    if (source instanceof HTMLVideoElement && source.readyState < source.HAVE_CURRENT_DATA) {
      return;
    }
    
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); // Keep original textures upright
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); // Restore
  }

  render(states: ShaderStates, width: number, height: number, timeSeconds: number) {
    if (!this.gl || !this.canvas || !this.mediaTexture) return;
    const gl = this.gl;

    // Direct binding for full display pipeline
    gl.viewport(0, 0, width, height);

    // Filter pipeline build list
    const activePipeline: { program: WebGLProgram; configure: (p: WebGLProgram) => void }[] = [];

    // 1. Bitmap/Dither
    if (states.bitmap.enabled) {
      activePipeline.push({
        program: this.bitmapProgram!,
        configure: (p) => {
          const params = states.bitmap.params;
          const patternVal = params.ditherPattern === 'Bayer 4x4' ? 0.0
                           : params.ditherPattern === 'Bayer 8x8' ? 1.0
                           : 2.0;

          gl.uniform2f(gl.getUniformLocation(p, 'u_resolution'), width, height);
          gl.uniform1f(gl.getUniformLocation(p, 'u_pixelSize'), params.pixelSize);
          gl.uniform1f(gl.getUniformLocation(p, 'u_contrast'), params.contrast);
          gl.uniform1f(gl.getUniformLocation(p, 'u_pattern'), patternVal);
        }
      });
    }

    // 2. ASCII Art
    if (states.ascii.enabled) {
      this.updateAsciiAtlas(states.ascii.params.charSet);
      activePipeline.push({
        program: this.asciiProgram!,
        configure: (p) => {
          const params = states.ascii.params;
          const charsCount = params.charSet === 'Binary (01)' ? 3.0
                           : params.charSet === 'Minimal (X.)' ? 3.0
                           : 6.0;
          const cMode = params.colorMode === 'Monochrome' ? 0.0 : 1.0;

          gl.uniform2f(gl.getUniformLocation(p, 'u_resolution'), width, height);
          gl.uniform1f(gl.getUniformLocation(p, 'u_fontSize'), params.fontSize);
          gl.uniform1f(gl.getUniformLocation(p, 'u_charCount'), charsCount);
          gl.uniform1f(gl.getUniformLocation(p, 'u_colorMode'), cMode);

          // Bind font atlas texture as UNIT 1
          const atlasLoc = gl.getUniformLocation(p, 'u_asciiAtlas');
          gl.uniform1i(atlasLoc, 1);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, this.asciiAtlasTexture);
        }
      });
    }

    // 3. Halftone
    if (states.halftone.enabled) {
      activePipeline.push({
        program: this.halftoneProgram!,
        configure: (p) => {
          const params = states.halftone.params;
          gl.uniform2f(gl.getUniformLocation(p, 'u_resolution'), width, height);
          gl.uniform1f(gl.getUniformLocation(p, 'u_dotSize'), params.dotSize);
          gl.uniform1f(gl.getUniformLocation(p, 'u_angle'), params.angle);
          gl.uniform1f(gl.getUniformLocation(p, 'u_smoothing'), params.smoothing);
        }
      });
    }

    // 4. Glitch
    if (states.glitch.enabled) {
      activePipeline.push({
        program: this.glitchProgram!,
        configure: (p) => {
          const params = states.glitch.params;
          gl.uniform2f(gl.getUniformLocation(p, 'u_resolution'), width, height);
          gl.uniform1f(gl.getUniformLocation(p, 'u_time'), timeSeconds);
          gl.uniform1f(gl.getUniformLocation(p, 'u_glitchFrequency'), params.glitchFrequency);
          gl.uniform1f(gl.getUniformLocation(p, 'u_scanlineIntensity'), params.scanlineIntensity);
          gl.uniform1f(gl.getUniformLocation(p, 'u_dispersion'), params.dispersion);
        }
      });
    }

    // 5. RGB Shift
    if (states.rgbShift.enabled) {
      activePipeline.push({
        program: this.rgbShiftProgram!,
        configure: (p) => {
          const params = states.rgbShift.params;
          gl.uniform1f(gl.getUniformLocation(p, 'u_shiftAmount'), params.shiftAmount);
          gl.uniform1f(gl.getUniformLocation(p, 'u_shiftAngle'), params.shiftAngle);
        }
      });
    }

    // 6. Chromatic Aberration
    if (states.chromatic.enabled) {
      activePipeline.push({
        program: this.chromaticProgram!,
        configure: (p) => {
          const params = states.chromatic.params;
          gl.uniform1f(gl.getUniformLocation(p, 'u_falloff'), params.falloff);
          gl.uniform1f(gl.getUniformLocation(p, 'u_blurAmount'), params.blurAmount);
        }
      });
    }

    // 7. Edge Detection
    if (states.edge.enabled) {
      activePipeline.push({
        program: this.edgeProgram!,
        configure: (p) => {
          const params = states.edge.params;
          const [er, eg, eb] = hexToNormalizedRGB(params.edgeColor);
          const [br, bg, bb] = hexToNormalizedRGB(params.backgroundColor);

          gl.uniform2f(gl.getUniformLocation(p, 'u_resolution'), width, height);
          gl.uniform1f(gl.getUniformLocation(p, 'u_threshold'), params.threshold);
          gl.uniform3f(gl.getUniformLocation(p, 'u_edgeColor'), er, eg, eb);
          gl.uniform3f(gl.getUniformLocation(p, 'u_backgroundColor'), br, bg, bb);
        }
      });
    }

    // 8. Heat Vision
    if (states.heat.enabled) {
      activePipeline.push({
        program: this.heatProgram!,
        configure: (p) => {
          const params = states.heat.params;
          const pVal = params.palette === 'Classic Thermal' ? 0.0 : 1.0;
          gl.uniform1f(gl.getUniformLocation(p, 'u_thermalBoost'), params.thermalBoost);
          gl.uniform1f(gl.getUniformLocation(p, 'u_palette'), pVal);
        }
      });
    }

    // Bind vertices array
    const positionLoc = gl.getAttribLocation(this.baseProgram!, 'position');
    gl.enableVertexAttribArray(positionLoc);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    // If no effects enabled, just copy the base input texture to the screen
    if (activePipeline.length === 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(this.baseProgram);
      
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.mediaTexture);
      gl.uniform1i(gl.getUniformLocation(this.baseProgram!, 'u_image'), 0);
      
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return;
    }

    // Re-initialize dynamic FBO sizes if needed
    this.resizeFramebuffers(width, height);

    // Draw media texture onto our Framebuffer 0 texture using a simple copy pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos[0]);
    gl.useProgram(this.baseProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.mediaTexture);
    gl.uniform1i(gl.getUniformLocation(this.baseProgram!, 'u_image'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    let currentInputIdx = 0;

    // Ping-pong rendering chain
    for (let i = 0; i < activePipeline.length; i++) {
      const isLast = (i === activePipeline.length - 1);
      const stage = activePipeline[i];
      
      // Bind compile destination: last effect goes directly to screen
      const destFbo = isLast ? null : this.fbos[1 - currentInputIdx];
      gl.bindFramebuffer(gl.FRAMEBUFFER, destFbo);
      gl.useProgram(stage.program);

      // Bind input source texture from the previous framebuffer slice (Unit 0)
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fboTextures[currentInputIdx]);
      gl.uniform1i(gl.getUniformLocation(stage.program, 'u_image'), 0);

      // Feed custom uniforms
      stage.configure(stage.program);

      // Re-fetch position location for this active shader program
      const pLoc = gl.getAttribLocation(stage.program, 'position');
      gl.enableVertexAttribArray(pLoc);
      gl.vertexAttribPointer(pLoc, 2, gl.FLOAT, false, 0, 0);

      // Draw
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // Swapping target pointers
      currentInputIdx = 1 - currentInputIdx;
    }

    // Restore WebGL defaults
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // True size snapshot export helper
  // It resizes canvas temporarily, renders the snapshot in high resolutuon, captures URL, and restores.
  renderTrueSize(
    source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    states: ShaderStates,
    nativeWidth: number,
    nativeHeight: number,
    timeSeconds: number
  ): string {
    if (!this.gl || !this.canvas) return '';

    const gl = this.gl;
    const oldWidth = this.canvas.width;
    const oldHeight = this.canvas.height;

    // Resize viewport drawing canvas buffer
    this.canvas.width = nativeWidth;
    this.canvas.height = nativeHeight;

    // Render pipeline on full native size
    this.uploadSource(source);
    this.render(states, nativeWidth, nativeHeight, timeSeconds);

    // Get true size DataURL buffer snapshot at maximum quality index
    const dataUrl = this.canvas.toDataURL('image/jpeg', 0.95);

    // Revert to original user screen/layout size
    this.canvas.width = oldWidth;
    this.canvas.height = oldHeight;

    return dataUrl;
  }

  // Clean-up shader allocations
  destroy() {
    const gl = this.gl;
    if (!gl) return;

    if (this.baseProgram) gl.deleteProgram(this.baseProgram);
    if (this.bitmapProgram) gl.deleteProgram(this.bitmapProgram);
    if (this.asciiProgram) gl.deleteProgram(this.asciiProgram);
    if (this.halftoneProgram) gl.deleteProgram(this.halftoneProgram);
    if (this.glitchProgram) gl.deleteProgram(this.glitchProgram);
    if (this.rgbShiftProgram) gl.deleteProgram(this.rgbShiftProgram);
    if (this.chromaticProgram) gl.deleteProgram(this.chromaticProgram);
    if (this.edgeProgram) gl.deleteProgram(this.edgeProgram);
    if (this.heatProgram) gl.deleteProgram(this.heatProgram);

    if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
    if (this.mediaTexture) gl.deleteTexture(this.mediaTexture);
    if (this.asciiAtlasTexture) gl.deleteTexture(this.asciiAtlasTexture);

    for (let i = 0; i < 2; i++) {
      if (this.fboTextures[i]) gl.deleteTexture(this.fboTextures[i]);
      if (this.fbos[i]) gl.deleteFramebuffer(this.fbos[i]);
    }
  }
}
