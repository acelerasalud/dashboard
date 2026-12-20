import type { FunnelCallsWeeklyRow, FunnelType } from "../../domain/caja-ventas/entities";
import { formatFunnelLabel, formatNumberEs, formatRelativePct } from "../../domain/caja-ventas/formatters";
import { formatWeekDaysLabel } from "../../domain/caja-ventas/dateRange";
import { resolveAcquisitionMetrics } from "../../domain/caja-ventas/acquisition";
import { FunnelPill } from "../shared/StatusBadge";
import { displayEur, type MoneyView } from "./money";

const FUNNEL_ORDER: FunnelType[] = ["vsl", "social", "webinar", "backend"];

type WeekGroup = {
  readonly weekStart: string;
  readonly weekEnd: string;
  readonly rows: FunnelCallsWeeklyRow[];
};

function groupWeeks(rows: readonly FunnelCallsWeeklyRow[]): WeekGroup[] {
  const groups = new Map<string, WeekGroup>();
  for (const row of rows) {
    const current = groups.get(row.weekStart);
    if (current) {
      current.rows.push(row);
    } else {
      groups.set(row.weekStart, { weekStart: row.weekStart, weekEnd: row.weekEnd, rows: [row] });
    }
  }
  return [...groups.values()].sort((left, right) => left.weekStart.localeCompare(right.weekStart));
}

function totalOf(rows: readonly FunnelCallsWeeklyRow[]) {
  const llamadasCount = rows.reduce((sum, row) => sum + row.llamadasCount, 0);
  const cierresCount = rows.reduce((sum, row) => sum + row.cierresCount, 0);
  const dineroInvertidoEur = rows.reduce((sum, row) => sum + row.dineroInvertidoEur, 0);
  return resolveAcquisitionMetrics({ llamadasCount, cierresCount, dineroInvertidoEur });
}

function moneyOrDash(money: MoneyView, value: number | null): string {
  return value == null ? "—" : displayEur(money, value, 2);
}

export function CallsWeeklyTable({
  rows,
  money,
  funnel,
  title,
}: {
  rows: readonly FunnelCallsWeeklyRow[];
  money: MoneyView;
  funnel?: FunnelType;
  title: string;
}) {
  const visible = funnel ? rows.filter((row) => row.funnel === funnel) : rows;
  const weeks = groupWeeks(visible);

  return (
    <div className="card">
      <div className="ch">
        <div>
          <h3>{title}</h3>
          <div className="sub">Semanas Lunes–Domingo del rango · importes en {money.currency}</div>
        </div>
      </div>
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>Semana</th>
              {funnel ? null : <th>Embudo</th>}
              <th className="r">Llamadas</th>
              <th className="r">Inversión</th>
              <th className="r">Coste / llamada</th>
              <th className="r">Coste / llamada %</th>
              <th className="r">Cierres</th>
              <th className="r">CAC</th>
              <th className="r">CAC %</th>
            </tr>
          </thead>
          <tbody>
            {weeks.length === 0 ? (
              <tr>
                <td className="empty" colSpan={funnel ? 8 : 9}>
                  Sin llamadas en el rango seleccionado.
                </td>
              </tr>
            ) : (
              weeks.flatMap((week) => {
                const ordered = FUNNEL_ORDER.map((code) => week.rows.find((row) => row.funnel === code)).filter(
                  (row): row is FunnelCallsWeeklyRow => Boolean(row),
                );
                const body = (funnel ? week.rows : ordered).map((row) => (
                  <tr key={`${week.weekStart}-${row.funnel}`}>
                    <td>{formatWeekDaysLabel(week.weekStart, week.weekEnd)}</td>
                    {funnel ? null : (
                      <td>
                        <FunnelPill funnel={row.funnel} label={formatFunnelLabel(row.funnel)} />
                      </td>
                    )}
                    <td className="r">{formatNumberEs(row.llamadasCount)}</td>
                    <td className="r">{displayEur(money, row.dineroInvertidoEur, 2)}</td>
                    <td className="r">{moneyOrDash(money, row.costePorLlamadaEur)}</td>
                    <td className="r">{formatRelativePct(row.costePorLlamadaRelativoPct)}</td>
                    <td className="r">{formatNumberEs(row.cierresCount)}</td>
                    <td className="r">{moneyOrDash(money, row.cacEur)}</td>
                    <td className="r">{formatRelativePct(row.cacRelativoPct)}</td>
                  </tr>
                ));
                if (funnel) {
                  return body;
                }
                const total = totalOf(week.rows);
                return [
                  ...body,
                  <tr className="st" key={`${week.weekStart}-total`}>
                    <td>
                      <span className="lbl">Total semanal</span>
                    </td>
                    <td />
                    <td className="r">{formatNumberEs(total.llamadasCount)}</td>
                    <td className="r">{displayEur(money, total.dineroInvertidoEur, 2)}</td>
                    <td className="r">{moneyOrDash(money, total.costePorLlamadaEur)}</td>
                    <td className="r">{formatRelativePct(total.costePorLlamadaRelativoPct)}</td>
                    <td className="r">{formatNumberEs(total.cierresCount)}</td>
                    <td className="r">{moneyOrDash(money, total.cacEur)}</td>
                    <td className="r">{formatRelativePct(total.cacRelativoPct)}</td>
                  </tr>,
                ];
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
