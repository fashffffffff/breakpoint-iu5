import type { CSSProperties } from 'react';

interface ParticleBurstProps {
  burstKey: number;
}

const SPARK_COLORS = ['#18e09b', '#ffd447', '#f2f6fc'] as const;

const SPARKS = Array.from({ length: 16 }, (_, idx) => {
  const angle = (idx / 16) * Math.PI * 2;
  const dist = idx % 2 === 0 ? 84 : 56;
  const dx = Math.round(Math.cos(angle) * dist);
  const dy = Math.round(Math.sin(angle) * dist);
  const rot = Math.round((angle * 180) / Math.PI);
  const color = SPARK_COLORS[idx % SPARK_COLORS.length];
  return { idx, dx, dy, rot, color };
});

export function ParticleBurst({ burstKey }: ParticleBurstProps) {
  if (burstKey <= 0) return null;

  return (
    <div key={burstKey} className="particle-burst" aria-hidden="true">
      {SPARKS.map((spark) => (
        <span
          key={spark.idx}
          className="particle-burst__spark"
          style={
            {
              '--dx': `${spark.dx}px`,
              '--dy': `${spark.dy}px`,
              '--rot': `${spark.rot}deg`,
              '--spark-color': spark.color,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
