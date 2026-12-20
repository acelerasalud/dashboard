type Segment = {
  readonly key: string;
  readonly label: string;
  readonly value: number;
  readonly color: string;
};

export function StackedShareBar({ segments, total }: { segments: readonly Segment[]; total: number }) {
  const safeTotal = Math.max(total, 0);
  return (
    <div className="share-bar" role="img" aria-label={segments.map((item) => `${item.label}: ${item.value}`).join(", ")}>
      {safeTotal === 0 ? <i className="share-empty" /> : null}
      {segments.map((segment) => {
        const width = safeTotal > 0 ? (segment.value / safeTotal) * 100 : 0;
        if (width <= 0) return null;
        return (
          <i
            key={segment.key}
            title={`${segment.label}: ${segment.value}`}
            style={{ width: `${width}%`, background: segment.color }}
          />
        );
      })}
    </div>
  );
}
