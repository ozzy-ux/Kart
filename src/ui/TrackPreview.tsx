import { getSpline, type TrackId } from '../track/defs';

export default function TrackPreview({ id }: { id: TrackId }) {
  const spline = getSpline(id);
  const pts = spline.samples.filter((_, i) => i % 4 === 0);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  pts.forEach((p) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  });
  const w = 160;
  const h = 90;
  const pad = 10;
  const s = Math.min((w - pad * 2) / Math.max(maxX - minX, 1), (h - pad * 2) / Math.max(maxZ - minZ, 1));
  const ox = (w - (maxX - minX) * s) / 2;
  const oz = (h - (maxZ - minZ) * s) / 2;
  const d = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${ox + (p.x - minX) * s} ${oz + (p.z - minZ) * s}`)
    .join(' ');
  return (
    <svg className="track-preview" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={`${d} Z`} fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}
