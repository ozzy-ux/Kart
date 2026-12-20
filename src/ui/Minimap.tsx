import { useEffect, useRef } from 'react';

type Props = {
  path: { x: number; z: number }[];
  dots: { x: number; z: number; player: boolean; color: number }[];
};

export default function Minimap({ path, dots }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || path.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    path.forEach((p) => {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    });
    const pad = 14;
    const sx = (w - pad * 2) / Math.max(maxX - minX, 1);
    const sz = (h - pad * 2) / Math.max(maxZ - minZ, 1);
    const s = Math.min(sx, sz);
    const ox = (w - (maxX - minX) * s) / 2;
    const oz = (h - (maxZ - minZ) * s) / 2;
    const map = (x: number, z: number) => [ox + (x - minX) * s, oz + (z - minZ) * s] as const;

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    path.forEach((p, i) => {
      const [x, y] = map(p.x, p.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();

    dots.forEach((d) => {
      const [x, y] = map(d.x, d.z);
      ctx.beginPath();
      ctx.fillStyle = d.player ? '#fff4c2' : `#${d.color.toString(16).padStart(6, '0')}`;
      ctx.arc(x, y, d.player ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (d.player) {
        ctx.strokeStyle = '#1b2233';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });
  }, [path, dots]);

  return <canvas ref={ref} className="minimap" width={168} height={168} aria-label="Race minimap" />;
}
