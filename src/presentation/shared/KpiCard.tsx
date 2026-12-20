type Tone = "" | "teal" | "amber" | "red";

type Props = {
  label: string;
  value: string;
  subtitle?: string;
  tone?: Tone;
  tag?: string;
};

export function KpiCard({ label, value, subtitle = "", tone = "", tag = "" }: Props) {
  return (
    <div className={`kpi ${tone}`.trim()}>
      <div className="kl">
        <span>{label}</span>
        {tag ? <span className="tg">{tag}</span> : null}
      </div>
      <div className="kv">{value}</div>
      <div className="ks">{subtitle}</div>
    </div>
  );
}
