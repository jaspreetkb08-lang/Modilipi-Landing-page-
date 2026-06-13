import React, { useEffect, useRef } from 'react';

const MODI_LETTERS = [
  '𑘀', '𑘁', '𑘂', '𑘃', '𑘄', '𑘅', '𑘎', '𑘏', '𑘐', '𑘑',
  '𑘓', '𑘔', '𑘕', '𑘖', '𑘘', '𑘙', '𑘚', '𑘛', '𑘝', '𑘞',
  '𑘟', '𑘠', '𑘡', '𑘢', '𑘣', '𑘤', '𑘥', '𑘦', '𑘧', '𑘨',
  '𑘩', '𑘪', '𑘫', '𑘭', '𑘮', '𑘯'
];

// RGB components matching the design system
const COLORS = [
  '34, 13, 80',   // var(--primary)
  '99, 6, 97',    // var(--secondary)
  '249, 171, 96'  // var(--accent)
];

export default function FloatingModiBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    let particles = [];
    const mouse = { x: -1000, y: -1000, active: false };

    const createParticle = (x, y, size) => {
      const char = MODI_LETTERS[Math.floor(Math.random() * MODI_LETTERS.length)];
      const colorRGB = COLORS[Math.floor(Math.random() * COLORS.length)];
      const angle = Math.random() * Math.PI * 2;
      const spin = (Math.random() - 0.5) * 0.0008; // extremely slow, soothing spin
      
      const dir = Math.random() * Math.PI * 2;
      const speed = 0.04 + Math.random() * 0.08;
      const vx = Math.cos(dir) * speed;
      const vy = Math.sin(dir) * speed;

      return {
        x,
        y,
        vx,
        vy,
        size,
        char,
        colorRGB,
        angle,
        spin,
        opacity: 0, // fade in from zero
        targetOpacity: 0.02 + Math.random() * 0.035, // subtle background opacity (2% to 5.5%)
        hoverState: 0 // transition state (0 to 1) for cursor interaction
      };
    };

    const initParticles = () => {
      const density = 45000; // 1 particle per 45,000 pixels
      const count = Math.min(40, Math.max(10, Math.floor((width * height) / density)));
      particles = [];

      for (let i = 0; i < count; i++) {
        let placed = false;
        for (let attempt = 0; attempt < 100; attempt++) {
          const size = 28 + Math.random() * 32;
          const x = Math.random() * (width - size * 2) + size;
          const y = Math.random() * (height - size * 2) + size;
          
          let overlap = false;
          const minDistBuffer = 80; // safe gap to prevent crowding
          for (const p of particles) {
            const d = Math.hypot(p.x - x, p.y - y);
            if (d < (p.size + size) * 0.8 + minDistBuffer) {
              overlap = true;
              break;
            }
          }

          if (!overlap) {
            particles.push(createParticle(x, y, size));
            placed = true;
            break;
          }
        }
        
        if (!placed) {
          const size = 28 + Math.random() * 32;
          particles.push(createParticle(Math.random() * width, Math.random() * height, size));
        }
      }
    };

    initParticles();

    const updateAndDraw = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Gentle Collision Avoidance between particles
      for (let i = 0; i < particles.length; i++) {
        const p1 = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const dist = Math.hypot(dx, dy);
          const minDist = (p1.size + p2.size) * 0.8 + 80;

          if (dist < minDist && dist > 0) {
            const force = (minDist - dist) * 0.0004;
            const ax = (dx / dist) * force;
            const ay = (dy / dist) * force;

            p1.vx -= ax;
            p1.vy -= ay;
            p2.vx += ax;
            p2.vy += ay;
          }
        }
      }

      // 2. Boundary Confinement, Cursor Interaction, and Movement Update
      particles.forEach((p) => {
        // Track hover state and mouse interaction
        let isHovered = false;
        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          const mouseRadius = 160; // interaction bubble

          if (dist < mouseRadius) {
            isHovered = true;
            
            // Cursor Repulsion: force is stronger closer to the cursor
            const force = (mouseRadius - dist) * 0.0025;
            const d = dist || 1;
            p.vx += (dx / d) * force;
            p.vy += (dy / d) * force;
            
            // Add a small rotation twist based on mouse interaction
            p.angle += (dx / d) * force * 0.08;
          }
        }

        // Interpolate hoverState smoothly (ease-out spring feel)
        if (isHovered) {
          p.hoverState += (1 - p.hoverState) * 0.08;
        } else {
          p.hoverState += (0 - p.hoverState) * 0.08;
        }

        // Soft brownian drift
        p.vx += (Math.random() - 0.5) * 0.002;
        p.vy += (Math.random() - 0.5) * 0.002;

        // Friction to damp acceleration spikes
        p.vx *= 0.98;
        p.vy *= 0.98;

        // Speed limit (slightly faster when interactive, very slow when drifting)
        const maxSpeed = isHovered ? 0.7 : 0.35;
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > maxSpeed) {
          p.vx = (p.vx / speed) * maxSpeed;
          p.vy = (p.vy / speed) * maxSpeed;
        }

        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;

        // Keep away from screen edges using soft containment fields
        const margin = 80;
        if (p.x < margin) p.vx += (margin - p.x) * 0.0003;
        if (p.x > width - margin) p.vx -= (p.x - (width - margin)) * 0.0003;
        if (p.y < margin) p.vy += (margin - p.y) * 0.0003;
        if (p.y > height - margin) p.vy -= (p.y - (height - margin)) * 0.0003;

        // Gradual fade in on mount
        if (p.opacity < p.targetOpacity) {
          p.opacity += 0.0005;
        }

        // Compute display values
        const displaySize = p.size * (1 + p.hoverState * 0.15); // Grow by up to 15%
        const displayOpacity = p.opacity + (0.16 - p.opacity) * p.hoverState; // Grow opacity up to 16%

        // Draw character
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        
        // Add soft drop shadow glow when hovered
        if (p.hoverState > 0.01) {
          ctx.shadowColor = `rgba(${p.colorRGB}, ${p.hoverState * 0.45})`;
          ctx.shadowBlur = p.hoverState * 10;
        }
        
        ctx.font = `${displaySize}px 'Noto Sans Modi', 'Noto Sans Devanagari', sans-serif`;
        ctx.fillStyle = `rgba(${p.colorRGB}, ${displayOpacity})`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.char, 0, 0);
        ctx.restore();
      });

      animationId = requestAnimationFrame(updateAndDraw);
    };

    updateAndDraw();

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      initParticles();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -1,
        pointerEvents: 'none',
        display: 'block'
      }}
    />
  );
}
