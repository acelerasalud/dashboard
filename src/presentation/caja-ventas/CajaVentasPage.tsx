import type { CajaVentasSnapshot } from "../../application/caja-ventas/dtos";
import type { SubtabCode } from "../../domain/caja-ventas/entities";
import type { MoneyView } from "./money";
import { BackendTab } from "./tabs/BackendTab";
import { Balance100kTab } from "./tabs/Balance100kTab";
import { CashAtrasadoTab } from "./tabs/CashAtrasadoTab";
import { CerradoTab } from "./tabs/CerradoTab";
import { FunnelTab } from "./tabs/FunnelTab";

export const CAJA_SUBTABS: { id: SubtabCode; label: string }[] = [
  { id: "cerrado", label: "1. Cerrado" },
  { id: "vsl", label: "2. VSL" },
  { id: "social", label: "3. Social Media Funnel" },
  { id: "webinar", label: "4. Webinar" },
  { id: "backend", label: "5. Back-end" },
  { id: "cash_atrasado", label: "6. CASH atrasado" },
  { id: "balance_100k", label: "7. Balance 100k" },
];

type Props = {
  snapshot: CajaVentasSnapshot;
  subtab: SubtabCode;
  money: MoneyView;
};

export function CajaVentasPage({ snapshot, subtab, money }: Props) {
  switch (subtab) {
    case "cerrado":
      return <CerradoTab snapshot={snapshot} money={money} />;
    case "vsl":
      return <FunnelTab snapshot={snapshot} funnel="vsl" money={money} />;
    case "social":
      return <FunnelTab snapshot={snapshot} funnel="social" money={money} />;
    case "webinar":
      return <FunnelTab snapshot={snapshot} funnel="webinar" money={money} />;
    case "backend":
      return <BackendTab snapshot={snapshot} money={money} />;
    case "cash_atrasado":
      return <CashAtrasadoTab snapshot={snapshot} week="all" money={money} />;
    case "balance_100k":
      return <Balance100kTab snapshot={snapshot} week="all" money={money} />;
  }
}
