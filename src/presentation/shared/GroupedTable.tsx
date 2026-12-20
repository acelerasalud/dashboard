import type { ReactNode } from "react";
import type { WeekCode, WeekFilter } from "../../domain/caja-ventas/entities";
import { filterByWeek } from "../../domain/caja-ventas/rules";

const ORDER: WeekCode[] = ["S1", "S2", "S3", "S4", "S5", "SF"];

export type Column<T> = {
  header: string;
  align?: "r";
  className?: string;
  render: (row: T) => ReactNode;
};

type Props<T extends { weekCode: WeekCode }> = {
  rows: readonly T[];
  columns: readonly Column<T>[];
  weekFilter: WeekFilter;
  weekLabel: string;
  groupLabel: (week: WeekCode) => string;
  subtotal?: (rows: readonly T[], week: WeekCode) => ReactNode[];
  total?: (rows: readonly T[]) => ReactNode[];
};

export function GroupedTable<T extends { weekCode: WeekCode }>({
  rows,
  columns,
  weekFilter,
  weekLabel,
  groupLabel,
  subtotal,
  total,
}: Props<T>) {
  const visible = filterByWeek(rows, weekFilter);
  const body: ReactNode[] = [];

  for (const week of ORDER) {
    const group = visible.filter((row) => row.weekCode === week);
    if (group.length === 0) {
      continue;
    }
    body.push(
      <tr className="gh" key={`g-${week}`}>
        <td colSpan={columns.length}>{groupLabel(week)}</td>
      </tr>,
    );
    group.forEach((row, index) => {
      body.push(
        <tr key={`${week}-${index}`}>
          {columns.map((column) => (
            <td key={column.header} className={`${column.align ?? ""} ${column.className ?? ""}`.trim()}>
              {column.render(row)}
            </td>
          ))}
        </tr>,
      );
    });
    if (subtotal) {
      body.push(
        <tr className="st" key={`s-${week}`}>
          {subtotal(group, week).map((cell, index) => (
            <td key={`${week}-st-${index}`} className={columns[index]?.align ?? ""}>
              {cell}
            </td>
          ))}
        </tr>,
      );
    }
  }

  if (body.length === 0) {
    body.push(
      <tr key="empty">
        <td className="empty" colSpan={columns.length}>
          Sin registros en {weekLabel}.
        </td>
      </tr>,
    );
  } else if (total && visible.length > 0) {
    body.push(
      <tr className="tot" key="total">
        {total(visible).map((cell, index) => (
          <td key={`tot-${index}`} className={columns[index]?.align ?? ""}>
            {cell}
          </td>
        ))}
      </tr>,
    );
  }

  return (
    <div className="tw">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.header} className={column.align ?? ""}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{body}</tbody>
      </table>
    </div>
  );
}
