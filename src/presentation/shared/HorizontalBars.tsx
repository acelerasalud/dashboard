type Item = {
  key: string;
  label: string;
  value: number;
  color: string;
  display: string;
  subtitle?: string;
};

export function HorizontalBars({ items, max }: { items: readonly Item[]; max: number }) {
  const safeMax = Math.max(max, 1);
  return (
    <>
      {items.map((item) => (
        <div className="hb" key={item.key}>
          <div className="l">{item.label}</div>
          <div className="t">
            <i style={{ width: `${Math.max(2, (item.value / safeMax) * 100)}%`, background: item.color }} />
          </div>
          <div className="v">
            {item.display}
            {item.subtitle ? <small>{item.subtitle}</small> : null}
          </div>
        </div>
      ))}
    </>
  );
}
