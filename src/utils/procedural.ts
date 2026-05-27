/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Draws a highly polished cybertech / synthwave test pattern on an offscreen canvas
 * to act as a 60fps real-time dynamic source.
 */
export function drawDemoPattern(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, time: number) {
  const w = canvas.width;
  const h = canvas.height;

  // Clear background with dark technical grid color
  ctx.fillStyle = '#0a0a0c';
  ctx.fillRect(0, 0, w, h);

  // 1. Perspective Grid (Synthwave style)
  ctx.strokeStyle = '#1e1b29';
  ctx.lineWidth = 1.5;
  const gridLines = 36;
  const horizonY = h * 0.45;

  // Horizontal lines with perspective ratio
  for (let i = 0; i < gridLines; i++) {
    const ratio = i / gridLines;
    const y = horizonY + (h - horizonY) * Math.pow(ratio, 2.5);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Vanishing lines (radiating outwards)
  const vanishingPointX = w * 0.5;
  const vanishingPointY = horizonY;
  for (let x = -w * 0.5; x <= w * 1.5; x += w / 16) {
    ctx.beginPath();
    ctx.moveTo(vanishingPointX, vanishingPointY);
    ctx.lineTo(x + Math.sin(time * 0.1) * 30, h);
    ctx.stroke();
  }

  // 2. High-Tech Cyber Target sweeping radar
  const centerX = w * 0.5;
  const centerY = h * 0.42;

  // Pulsating Outer Rings
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(236, 72, 153, 0.15)'; // Neon Pink
  const maxR = Math.min(w, h) * 0.35;
  for (let r = maxR * 0.2; r < maxR; r += maxR * 0.25) {
    const scale = 1.0 + 0.05 * Math.sin(time * 2.0 + r);
    ctx.beginPath();
    ctx.arc(centerX + Math.cos(time) * 10, centerY, r * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Main Neon Sun / Sphere with rotating matrix lines
  const sunRadius = Math.min(w, h) * 0.18;
  const sunGradient = ctx.createRadialGradient(
    centerX, centerY, sunRadius * 0.2,
    centerX, centerY, sunRadius
  );
  sunGradient.addColorStop(0, '#f43f5e'); // Rose
  sunGradient.addColorStop(0.5, '#ec4899'); // Fuchsia
  sunGradient.addColorStop(1, '#8b5cf6'); // Purple
  
  ctx.fillStyle = sunGradient;
  ctx.shadowColor = '#ec4899';
  ctx.shadowBlur = 20;

  ctx.beginPath();
  ctx.arc(centerX, centerY, sunRadius, 0, Math.PI * 2);
  ctx.fill();
  
  // Disable shadow blur for drawing grid details
  ctx.shadowBlur = 0;

  // Intersecting sci-fi solar scanning line
  ctx.strokeStyle = '#00f5ff'; // Aqua cyan
  ctx.lineWidth = 3;
  const scanY = centerY - sunRadius + (sunRadius * 2) * (0.5 + 0.5 * Math.sin(time * 1.5));
  
  // Draw scanline inside clipping area of sun
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, sunRadius, 0, Math.PI * 2);
  ctx.clip();
  
  ctx.beginPath();
  ctx.moveTo(centerX - sunRadius, scanY);
  ctx.lineTo(centerX + sunRadius, scanY);
  ctx.stroke();
  
  // Custom synthwave lines drawn in sun
  ctx.fillStyle = '#0a0a0c';
  for (let cutY = centerY + sunRadius * 0.2; cutY < centerY + sunRadius; cutY += 16) {
    const thickness = 2 + 6 * ((cutY - centerY) / sunRadius);
    ctx.fillRect(centerX - sunRadius, cutY, sunRadius * 2, thickness);
  }
  ctx.restore();

  // 3. Floating Neon Quantum Spheres / Atoms (particles)
  const sphereCount = 5;
  for (let i = 0; i < sphereCount; i++) {
    const angle = time * 0.8 + (i * Math.PI * 2) / sphereCount;
    // Orbit size
    const orbitalRx = sunRadius * (1.6 + 0.2 * Math.sin(time + i));
    const orbitalRy = sunRadius * (0.6 + 0.1 * Math.cos(time - i));
    const px = centerX + Math.cos(angle) * orbitalRx;
    const py = centerY + Math.sin(angle) * orbitalRy;

    const size = 12 + 6 * Math.sin(time * 3 + i);
    
    // Orbit line
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, orbitalRx, orbitalRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Orb body
    const orbGrad = ctx.createRadialGradient(px, py, size * 0.1, px, py, size);
    orbGrad.addColorStop(0, '#ffffff');
    if (i % 2 === 0) {
      orbGrad.addColorStop(0.5, '#00f5ff'); // Cyan
      orbGrad.addColorStop(1, '#092540');
    } else {
      orbGrad.addColorStop(0.5, '#ffd700'); // Gold Amber
      orbGrad.addColorStop(1, '#3b2000');
    }
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(px, py, size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Matrix Style floating technical status overlay
  ctx.fillStyle = 'rgba(0, 245, 255, 0.75)'; // Aqua Cyan
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  
  // Simulated stats readout list
  ctx.fillText('SIGNAL: CORE_PROCEDURAL_GEN_V1.1', 30, h - 140);
  ctx.fillText(`TIME_STAMP: ${time.toFixed(3)}s`, 30, h - 120);
  ctx.fillText(`FRAME_INDEX: ${Math.floor(time * 60)}`, 30, h - 100);
  
  ctx.fillStyle = 'rgba(236, 72, 153, 0.75)'; // Pink
  ctx.fillText('RESOLUTION: 1920 x 1080 (HD)', 30, h - 80);
  ctx.fillText('CHANNELS: RGBA_8888_SINK', 30, h - 60);

  // Right aligned readout
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillText('SHADERLAB CALIBRATION GRID', w - 30, h - 120);
  ctx.fillText('STATUS: SYNTHESIZER_ONLINE', w - 30, h - 100);
  
  ctx.fillStyle = 'rgba(0, 245, 255, 0.6)';
  ctx.fillText('● SYSTEM ACTIVE', w - 30, h - 80);
}
