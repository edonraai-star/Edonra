import React, { useEffect, useRef } from 'react';

export type VoiceOrbState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface PremiumVoiceOrbProps {
  state: VoiceOrbState;
  audioLevel?: number; // 0 to 100 (from mic or speaker)
  frequencyData?: Uint8Array | null;
  size?: number; // diameter in pixels (default 260)
  onClick?: () => void;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  baseAlpha: number;
  angle: number;
  orbitRadius: number;
  speed: number;
  hue: number;
}

export const PremiumVoiceOrb: React.FC<PremiumVoiceOrbProps> = ({
  state = 'idle',
  audioLevel = 0,
  frequencyData,
  size = 260,
  onClick,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const audioLevelRef = useRef(audioLevel);
  const freqRef = useRef<Uint8Array | null>(frequencyData || null);
  const animFrameRef = useRef<number | null>(null);

  stateRef.current = state;
  audioLevelRef.current = audioLevel;
  freqRef.current = frequencyData || null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Handle high DPI displays
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const centerX = size / 2;
    const centerY = size / 2;
    const baseRadius = size * 0.36;

    // Initialize flowing particles
    const particleCount = 28;
    const particles: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const orbitRadius = Math.random() * (baseRadius * 0.75);
      particles.push({
        x: centerX + Math.cos(angle) * orbitRadius,
        y: centerY + Math.sin(angle) * orbitRadius,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: Math.random() * 1.8 + 0.8,
        alpha: Math.random() * 0.6 + 0.2,
        baseAlpha: Math.random() * 0.6 + 0.2,
        angle,
        orbitRadius,
        speed: (Math.random() * 0.015 + 0.005) * (Math.random() > 0.5 ? 1 : -1),
        hue: Math.random() * 40,
      });
    }

    let time = 0;
    let smoothLevel = 0;
    let rotationAngle = 0;

    const render = () => {
      time += 0.018;
      const currentState = stateRef.current;
      const targetLevel = audioLevelRef.current;
      
      // Smooth audio dampening
      smoothLevel += (targetLevel - smoothLevel) * 0.18;
      const normLevel = Math.min(1, Math.max(0, smoothLevel / 100));

      ctx.clearRect(0, 0, size, size);

      // Color themes according to state
      let primaryHue = 245; // Indigo (IDLE)
      let secondaryHue = 275; // Violet
      let tertiaryHue = 320; // Rose
      let speedMult = 1.0;
      let waveAmp = 4 + normLevel * 14;

      if (currentState === 'listening') {
        primaryHue = 160; // Emerald
        secondaryHue = 180; // Teal
        tertiaryHue = 200; // Cyan
        speedMult = 1.4;
        waveAmp = 6 + normLevel * 26;
      } else if (currentState === 'thinking') {
        primaryHue = 260; // Deep Violet
        secondaryHue = 290; // Magenta
        tertiaryHue = 230; // Royal Indigo
        speedMult = 2.2;
        waveAmp = 8;
        rotationAngle += 0.04;
      } else if (currentState === 'speaking') {
        primaryHue = 330; // Rose
        secondaryHue = 270; // Purple
        tertiaryHue = 220; // Indigo
        speedMult = 1.6;
        waveAmp = 7 + normLevel * 24;
      }

      // 1. Draw outer ambient atmospheric glow
      const glowRadius = baseRadius * (1.25 + normLevel * 0.28);
      const glowGrad = ctx.createRadialGradient(
        centerX,
        centerY,
        baseRadius * 0.4,
        centerX,
        centerY,
        glowRadius
      );
      glowGrad.addColorStop(0, `hsla(${primaryHue}, 85%, 65%, ${0.35 + normLevel * 0.3})`);
      glowGrad.addColorStop(0.5, `hsla(${secondaryHue}, 80%, 55%, ${0.18 + normLevel * 0.2})`);
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.beginPath();
      ctx.arc(centerX, centerY, glowRadius, 0, Math.PI * 2);
      ctx.fillStyle = glowGrad;
      ctx.fill();

      // 2. Multi-harmonic Fluid Wave Layers inside the Orb
      const numWaves = 3;
      for (let w = 0; w < numWaves; w++) {
        const waveOffset = (w * Math.PI) / 1.5;
        const currentWaveAmp = waveAmp * (1 - w * 0.2);
        const waveRadius = baseRadius * (0.92 + normLevel * 0.12 - w * 0.08);

        ctx.save();
        ctx.beginPath();

        const points = 60;
        for (let i = 0; i <= points; i++) {
          const theta = (i / points) * Math.PI * 2 + rotationAngle;
          
          // Harmonic wave distortion
          const wave1 = Math.sin(theta * 3 + time * speedMult * 2.5 + waveOffset);
          const wave2 = Math.cos(theta * 5 - time * speedMult * 1.8 + waveOffset);
          const r = waveRadius + (wave1 * 0.6 + wave2 * 0.4) * currentWaveAmp;

          const px = centerX + Math.cos(theta) * r;
          const py = centerY + Math.sin(theta) * r;

          if (i === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.closePath();

        const waveGrad = ctx.createRadialGradient(
          centerX - baseRadius * 0.2,
          centerY - baseRadius * 0.2,
          baseRadius * 0.1,
          centerX,
          centerY,
          waveRadius * 1.1
        );

        if (w === 0) {
          waveGrad.addColorStop(0, `hsla(${primaryHue + 20}, 90%, 75%, 0.85)`);
          waveGrad.addColorStop(0.4, `hsla(${primaryHue}, 85%, 55%, 0.6)`);
          waveGrad.addColorStop(0.8, `hsla(${secondaryHue}, 80%, 40%, 0.4)`);
          waveGrad.addColorStop(1, `hsla(${tertiaryHue}, 80%, 30%, 0.1)`);
        } else if (w === 1) {
          waveGrad.addColorStop(0, `hsla(${secondaryHue + 15}, 90%, 80%, 0.6)`);
          waveGrad.addColorStop(0.5, `hsla(${secondaryHue}, 75%, 50%, 0.35)`);
          waveGrad.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          waveGrad.addColorStop(0, `hsla(${tertiaryHue}, 95%, 85%, 0.5)`);
          waveGrad.addColorStop(0.6, `hsla(${primaryHue}, 70%, 45%, 0.2)`);
          waveGrad.addColorStop(1, 'rgba(0,0,0,0)');
        }

        ctx.fillStyle = waveGrad;
        ctx.fill();
        ctx.restore();
      }

      // 3. Flowing Internal Energy Particles
      particles.forEach((p) => {
        p.angle += p.speed * speedMult * (1 + normLevel * 1.5);
        p.x = centerX + Math.cos(p.angle) * p.orbitRadius;
        p.y = centerY + Math.sin(p.angle) * p.orbitRadius;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (1 + normLevel * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${primaryHue + p.hue}, 90%, 85%, ${p.alpha * (0.6 + normLevel * 0.4)})`;
        ctx.shadowColor = `hsla(${primaryHue}, 90%, 65%, 0.8)`;
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // 4. Central Radiant Core (Inner Heart of the AI)
      const coreRadius = baseRadius * (0.38 + normLevel * 0.2 + Math.sin(time * 2) * 0.03);
      const coreGrad = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        coreRadius
      );
      coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.85 + normLevel * 0.15})`);
      coreGrad.addColorStop(0.35, `hsla(${primaryHue - 15}, 90%, 80%, ${0.75 + normLevel * 0.2})`);
      coreGrad.addColorStop(0.7, `hsla(${secondaryHue}, 85%, 60%, ${0.4 + normLevel * 0.3})`);
      coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.beginPath();
      ctx.arc(centerX, centerY, coreRadius, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();

      // 5. Specular Crystal Perimeter Refraction Ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius * (1.02 + normLevel * 0.06), 0, Math.PI * 2);
      ctx.strokeStyle = `hsla(${primaryHue + 25}, 80%, 75%, ${0.45 + normLevel * 0.35})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Delicate inner caustic highlight arc
      ctx.beginPath();
      ctx.arc(
        centerX,
        centerY,
        baseRadius * 0.98,
        -Math.PI * 0.75 + rotationAngle * 0.3,
        -Math.PI * 0.25 + rotationAngle * 0.3
      );
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [size]);

  return (
    <div
      className={`relative flex items-center justify-center cursor-pointer select-none ${className}`}
      onClick={onClick}
      style={{ width: size, height: size }}
      title="LUNA Z Continuous Voice AI"
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="w-full h-full transform transition-transform duration-300 active:scale-95"
      />
    </div>
  );
};
