import React, { useEffect, useRef } from 'react';

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export const LiquidGlassBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ripplesRef = useRef<Ripple[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      ripplesRef.current.push({
        x: clientX,
        y: clientY,
        radius: 0,
        maxRadius: Math.min(window.innerWidth, window.innerHeight) * 0.5,
        alpha: 0.75,
      });
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('touchstart', handlePointerDown, { passive: true });

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Render expanding liquid ripples
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const r = ripplesRef.current[i];
        r.radius += (r.maxRadius - r.radius) * 0.07 + 2;
        r.alpha *= 0.94;

        if (r.alpha < 0.01 || r.radius >= r.maxRadius) {
          ripplesRef.current.splice(i, 1);
          continue;
        }

        const grad = ctx.createRadialGradient(r.x, r.y, Math.max(0, r.radius - 24), r.x, r.y, r.radius);
        grad.addColorStop(0, `rgba(0, 220, 255, 0)`);
        grad.addColorStop(0.5, `rgba(0, 180, 255, ${r.alpha * 0.45})`);
        grad.addColorStop(0.85, `rgba(255, 255, 255, ${r.alpha * 0.7})`);
        grad.addColorStop(1, `rgba(0, 122, 255, 0)`);

        ctx.save();
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('touchstart', handlePointerDown);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none">
      {/* 1. Rich Atmospheric Luminous Orbs — Apple Liquid Glass Aurora */}
      <div
        className="absolute -top-[10%] -left-[10%] w-[80vw] h-[80vw] max-w-[600px] max-h-[600px] rounded-full opacity-60 dark:opacity-45 blur-[80px]"
        style={{
          background: 'radial-gradient(circle, #007AFF 0%, #00F0FF 40%, transparent 75%)',
        }}
      />
      <div
        className="absolute top-[25%] -right-[15%] w-[75vw] h-[75vw] max-w-[550px] max-h-[550px] rounded-full opacity-55 dark:opacity-40 blur-[85px]"
        style={{
          background: 'radial-gradient(circle, #8A2BE2 0%, #AF52DE 45%, transparent 75%)',
        }}
      />
      <div
        className="absolute top-[55%] -left-[15%] w-[70vw] h-[70vw] max-w-[500px] max-h-[500px] rounded-full opacity-50 dark:opacity-35 blur-[90px]"
        style={{
          background: 'radial-gradient(circle, #0051ba 0%, #34C759 45%, transparent 75%)',
        }}
      />
      <div
        className="absolute -bottom-[10%] right-[10%] w-[75vw] h-[75vw] max-w-[550px] max-h-[550px] rounded-full opacity-50 dark:opacity-35 blur-[95px]"
        style={{
          background: 'radial-gradient(circle, #FF2D55 0%, #FF9500 50%, transparent 75%)',
        }}
      />

      {/* 2. Interactive SIN Wave Ripples Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
};
