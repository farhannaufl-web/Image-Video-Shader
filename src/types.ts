/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DitherPattern = 'Bayer 4x4' | 'Bayer 8x8' | 'Random';
export type CharSet = 'Standard (@#*+.)' | 'Binary (01)' | 'Minimal (X.)';
export type Palette = 'Classic Thermal' | 'Ironbow';

export interface BitmapParams {
  pixelSize: number;
  ditherPattern: DitherPattern;
  contrast: number;
}

export interface AsciiParams {
  fontSize: number;
  charSet: CharSet;
  colorMode: 'Original Color' | 'Monochrome';
}

export interface HalftoneParams {
  dotSize: number;
  angle: number;
  smoothing: number;
}

export interface GlitchParams {
  glitchFrequency: number;
  scanlineIntensity: number;
  dispersion: number;
}

export interface RgbShiftParams {
  shiftAmount: number;
  shiftAngle: number;
}

export interface ChromaticAberrationParams {
  falloff: number;
  blurAmount: number;
}

export interface EdgeDetectionParams {
  threshold: number;
  edgeColor: string;
  backgroundColor: string;
}

export interface HeatVisionParams {
  palette: Palette;
  thermalBoost: number;
}

export interface ShaderStates {
  bitmap: { enabled: boolean; params: BitmapParams };
  ascii: { enabled: boolean; params: AsciiParams };
  halftone: { enabled: boolean; params: HalftoneParams };
  glitch: { enabled: boolean; params: GlitchParams };
  rgbShift: { enabled: boolean; params: RgbShiftParams };
  chromatic: { enabled: boolean; params: ChromaticAberrationParams };
  edge: { enabled: boolean; params: EdgeDetectionParams };
  heat: { enabled: boolean; params: HeatVisionParams };
}

export const INITIAL_SHADER_STATES: ShaderStates = {
  bitmap: {
    enabled: false,
    params: {
      pixelSize: 8,
      ditherPattern: 'Bayer 4x4',
      contrast: 1.0,
    },
  },
  ascii: {
    enabled: false,
    params: {
      fontSize: 12,
      charSet: 'Standard (@#*+.)',
      colorMode: 'Original Color',
    },
  },
  halftone: {
    enabled: false,
    params: {
      dotSize: 6.0,
      angle: 45,
      smoothing: 0.1,
    },
  },
  glitch: {
    enabled: false,
    params: {
      glitchFrequency: 0.15,
      scanlineIntensity: 0.3,
      dispersion: 0.05,
    },
  },
  rgbShift: {
    enabled: false,
    params: {
      shiftAmount: 0.015,
      shiftAngle: 90,
    },
  },
  chromatic: {
    enabled: false,
    params: {
      falloff: 1.0,
      blurAmount: 0.3,
    },
  },
  edge: {
    enabled: false,
    params: {
      threshold: 0.2,
      edgeColor: '#FFFFFF',
      backgroundColor: '#000000',
    },
  },
  heat: {
    enabled: false,
    params: {
      palette: 'Classic Thermal',
      thermalBoost: 1.2,
    },
  },
};
