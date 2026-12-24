import { formatCompact } from "../../domain/caja-ventas/formatters";

export type ChartSeries = {
  name: string;
  color: string;
  values: readonly (number | null)[];
};

type Props = {
  cats: readonly string[];
  series: readonly ChartSeries[];
  stacked?: boolean;
  refValue?: number | null;
  refLabel?: string;
  highlight?: string | null;
  formatValue?: (value: number) => string;
  subtitle?: (index: number) => string[];
  height?: number;
};

export function BarChart({
  cats,
  series,
  stacked = false,
  refValue = null,
  refLabel = "",
  highlight = null,
  formatValue = (value) => formatCompact(value),
  subtitle,
  height = 260,
}: Props) {
  const width = 640;
  const pl = 46;
  const pr = 12;
  const pt = 26;
  const pb = subtitle ? 64 : 34;
  const ih = height - pt - pb;
  const iw = width - pl - pr;
  const n = Math.max(cats.length, 1);
  const gw = iw / n;
  const numeric = (value: number | null | undefined): number | null =>
    typeof value === "number" && Number.isFinite(value) ? value : null;
  const totals = cats.map((_, index) =>
    stacked
      ? series.reduce((sum, item) => sum + (numeric(item.values[index]) ?? 0), 0)
      : Math.max(...series.map((item) => numeric(item.values[index]) ?? 0), 0),
  );
  let max = Math.max(...totals, refValue ?? 0) * 1.15 || 1;
  const step = 10 ** Math.floor(Math.log10(max / 4) || 0);
  const nice = Math.ceil(max / 4 / step) * step;
  max = nice * 4;
  const y = (value: number) => pt + ih - (value / max) * ih;

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img">
      {Array.from({ length: 5 }, (_, tick) => {
        const value = nice * tick;
        const yy = y(value);
        return (
          <g key={`grid-${tick}`}>
            <line x1={pl} x2={width - pr} y1={yy} y2={yy} stroke="rgba(255,255,255,.06)" />
            <text x={pl - 8} y={yy + 3.5} textAnchor="end" fontSize="10" fill="#688d8c">
              {formatCompact(value)}
            </text>
          </g>
        );
      })}
      {cats.map((cat, index) => {
        const opacity = highlight && highlight !== cat ? 0.28 : 1;
        const x0 = pl + gw * index;
        const nodes = [];
        if (stacked) {
          const bw = Math.min(gw * 0.52, 74);
          const bx = x0 + (gw - bw) / 2;
          let acc = 0;
          series.forEach((item) => {
            const value = numeric(item.values[index]) ?? 0;
            if (value > 0) {
              const y1 = y(acc + value);
              const y2 = y(acc);
              nodes.push(
                <rect
                  key={`${cat}-${item.name}`}
                  x={bx}
                  y={y1}
                  width={bw}
                  height={Math.max(y2 - y1, 0)}
                  fill={item.color}
                  opacity={opacity}
                  rx={2}
                >
                  <title>{`${cat} · ${item.name}: ${formatValue(value)}`}</title>
                </rect>,
              );
            }
            acc += value;
          });
          nodes.push(
            <text key={`${cat}-total`} x={bx + bw / 2} y={y(acc) - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" opacity={opacity}>
              {formatValue(acc)}
            </text>,
          );
        } else {
          const k = Math.max(series.length, 1);
          const bw = Math.min((gw * 0.6) / k, 64);
          const start = x0 + (gw - bw * k - 4 * (k - 1)) / 2;
          series.forEach((item, seriesIndex) => {
            const raw = numeric(item.values[index]);
            const bx = start + seriesIndex * (bw + 4);
            if (raw === null) {
              nodes.push(
                <title key={`${cat}-${item.name}-gap`}>{`${cat} · ${item.name}: Sin dato`}</title>,
              );
              return;
            }
            const value = raw;
            nodes.push(
              <rect
                key={`${cat}-${item.name}`}
                x={bx}
                y={y(value)}
                width={bw}
                height={Math.max(pt + ih - y(value), value ? 1 : 0)}
                fill={item.color}
                opacity={opacity}
                rx={3}
              >
                <title>{`${cat} · ${item.name}: ${formatValue(value)}`}</title>
              </rect>,
            );
            nodes.push(
              <text key={`${cat}-${item.name}-lbl`} x={bx + bw / 2} y={y(value) - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" opacity={opacity}>
                {formatValue(value)}
              </text>,
            );
          });
        }
        nodes.push(
          <text
            key={`${cat}-label`}
            x={x0 + gw / 2}
            y={pt + ih + 20}
            textAnchor="middle"
            fontSize="12"
            fontWeight="800"
            fill={highlight === cat ? "#38e0d0" : "#c3d1d0"}
            opacity={highlight && highlight !== cat ? 0.5 : 1}
          >
            {cat}
          </text>,
        );
        subtitle?.(index).forEach((line, lineIndex) => {
          nodes.push(
            <text
              key={`${cat}-sub-${lineIndex}`}
              x={x0 + gw / 2}
              y={pt + ih + 38 + lineIndex * 14}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#688d8c"
              opacity={highlight && highlight !== cat ? 0.5 : 1}
            >
              {line}
            </text>,
          );
        });
        return <g key={cat}>{nodes}</g>;
      })}
      {refValue ? (
        <>
          <line x1={pl} x2={width - pr} y1={y(refValue)} y2={y(refValue)} stroke="#38e0d0" strokeDasharray="5 4" strokeWidth="1.4" />
          <rect x={width - pr - 150} y={y(refValue) - 19} width="150" height="16" rx="8" fill="#0a1416" />
          <text x={width - pr - 6} y={y(refValue) - 7} textAnchor="end" fontSize="10.5" fontWeight="800" fill="#38e0d0">
            {refLabel}
          </text>
        </>
      ) : null}
      <line x1={pl} x2={width - pr} y1={pt + ih} y2={pt + ih} stroke="rgba(56,224,208,.3)" />
    </svg>
  );
}
