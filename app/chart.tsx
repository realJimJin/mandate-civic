import { useState } from "react";
export function Activity({ series }: { series: number[] }) {
  const [idx, set] = useState<number | null>(null);
  const max = Math.max(4, Math.ceil(Math.max(...series) / 4) * 4);
  const points = series.map((n, i) => [
    (i * 600) / (series.length - 1),
    156 - (150 * n) / max,
  ]);
  const path = points
    .map(([x, y], i) => {
      if (!i) return "M0 " + y;
      const [px, py] = points[i - 1],
        d = (x - px) * 0.37;
      return "C" + [px + d, py, x - d, y, x, y].join(" ");
    })
    .join(" ");
  return (
    <div className="plot" onMouseLeave={() => set(null)}>
      {Array.from({ length: 5 }, (_, i) => (
        <div className="gridline" style={{ top: 6 + i * 37.5 + "px" }} key={i}>
          <span>{max - (i * max) / 4}</span>
        </div>
      ))}
      <svg
        viewBox="0 0 600 156"
        preserveAspectRatio="none"
        width="100%"
        height="156"
        aria-hidden
      >
        <defs>
          <linearGradient id="fill" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".22" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
          </linearGradient>
        </defs>
        <path d={path + " L600 156 H0Z"} fill="url(#fill)" />
        <path
          d={path}
          stroke="currentColor"
          strokeWidth="2.5"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {series.map((n, i) => {
        const label = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(
          " ",
        )[i];
        return (
          <button
            key={i}
            className="point"
            aria-label={label + " " + n + " votes"}
            style={{ left: (i * 100) / (series.length - 1) + "%" }}
            onMouseEnter={() => set(i)}
            onFocus={() => set(i)}
            onBlur={() => set(null)}
            onClick={() => set(i)}
          >
            <span>{label}</span>
            {(idx === i || i === series.length - 1) && (
              <i style={{ top: points[i][1] - 5 }} />
            )}
            {idx === i && <b style={{ top: points[i][1] - 39 }}>{n}</b>}
          </button>
        );
      })}
    </div>
  );
}
