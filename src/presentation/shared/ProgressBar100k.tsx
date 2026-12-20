import type { BalanceSummary } from "../../domain/caja-ventas/entities";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import { progressBalance100k } from "../../domain/caja-ventas/rules";
import { displayUsd, goalReference, type MoneyView } from "../caja-ventas/money";

export function ProgressBar100k({ summary, money }: { summary: BalanceSummary; money: MoneyView }) {
  const progress = progressBalance100k(summary);
  return (
    <div className="prog">
      <div className="row1">
        <div>
          <span className="pilltag">Juego a 100k</span>
          <div className="big">
            {formatNumberEs(progress.pctGoal, 1)}
            <em>%</em>
          </div>
        </div>
        <div className="of">
          <b>{displayUsd(money, summary.totalCashUsd)}</b> / {displayUsd(money, summary.goalUsd)}
          <br />
          <span style={{ color: "var(--muted)", fontSize: 12.5 }}>
            Objetivo {goalReference(money, summary.goalUsd, "mes")} · semana {goalReference(money, summary.weeklyGoalUsd, "semana")}
          </span>
          <br />
          <span style={{ color: "var(--muted)", fontSize: 12.5 }}>
            Faltan <b style={{ color: "var(--amber)" }}>{displayUsd(money, progress.remainingUsd)}</b> · quedan {summary.daysRemaining} días
          </span>
        </div>
      </div>
      <div className="bar">
        <div className="seg s1" style={{ width: `${progress.newSharePct}%` }} />
        <div className="seg s2" style={{ left: `${progress.newSharePct}%`, width: `${progress.delayedSharePct}%` }} />
        {[25, 50, 75].map((tick) => (
          <div className="tick" key={tick} style={{ left: `${tick}%` }} />
        ))}
      </div>
      <div className="scale">
        <span>0</span>
        <span>25k</span>
        <span>50k</span>
        <span>75k</span>
        <span>100k</span>
      </div>
      <div className="legend" style={{ marginTop: 14 }}>
        <span>
          <i style={{ background: "#38e0d0" }} />
          Ventas nuevas · <b style={{ color: "#fff" }}>{displayUsd(money, summary.cashNewUsd)}</b>
        </span>
        <span>
          <i style={{ background: "#5b7f95" }} />
          Cash atrasado · <b style={{ color: "#fff" }}>{displayUsd(money, summary.cashDelayedUsd)}</b>
        </span>
      </div>
    </div>
  );
}
