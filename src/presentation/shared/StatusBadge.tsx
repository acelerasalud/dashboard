import type { BadgeTone } from "../../domain/caja-ventas/entities";
import { funnelCssKey } from "../../domain/caja-ventas/formatters";

export function StatusBadge({ tone, label }: { tone: BadgeTone; label: string }) {
  return <span className={`pill p-${tone}`}>{label}</span>;
}

export function FunnelPill({ funnel, label }: { funnel: string; label: string }) {
  return <span className={`fn fn-${funnelCssKey(funnel, label)}`}>{label}</span>;
}
