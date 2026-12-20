import type { CajaVentasSnapshot } from "../../application/caja-ventas/dtos";
import type { SubtabCode, WeekFilter } from "../../domain/caja-ventas/entities";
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
  week: WeekFilter;
  subtab: SubtabCode;
  money: MoneyView;
};

export function CajaVentasPage({ snapshot, week, subtab, money }: Props) {
  switch (subtab) {
    case "cerrado":
      return <CerradoTab snapshot={snapshot} week={week} money={money} />;
    case "vsl":
      return <FunnelTab snapshot={snapshot} week={week} funnel="vsl" money={money} />;
    case "social":
      return <FunnelTab snapshot={snapshot} week={week} funnel="social" money={money} />;
    case "webinar":
      return <FunnelTab snapshot={snapshot} week={week} funnel="webinar" money={money} />;
    case "backend":
      return <BackendTab snapshot={snapshot} week={week} money={money} />;
    case "cash_atrasado":
      return <CashAtrasadoTab snapshot={snapshot} week={week} money={money} />;
    case "balance_100k":
      return <Balance100kTab snapshot={snapshot} week={week} money={money} />;
  }
}
