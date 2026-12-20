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
  groupId?: (row: T) => string;
  groupTitle?: (id: string, rows: readonly T[]) => string;
  subtotal?: (rows: readonly T[], week: WeekCode) => ReactNode[];
  total?: (rows: readonly T[]) => ReactNode[];
};

export function GroupedTable<T extends { weekCode: WeekCode }>({
  rows,
  columns,
  weekFilter,
  weekLabel,
  groupLabel,
  groupId,
  groupTitle,
  subtotal,
  total,
}: Props<T>) {
  const visible = filterByWeek(rows, weekFilter);
  const body: ReactNode[] = [];

  const groups: { id: string; title: string; rows: T[] }[] = [];
  if (groupId) {
    const seen = new Map<string, T[]>();
    for (const row of visible) {
      const id = groupId(row);
      const list = seen.get(id);
      if (list) {
        list.push(row);
      } else {
        seen.set(id, [row]);
      }
    }
    for (const [id, groupRows] of [...seen.entries()].sort(([left], [right]) => left.localeCompare(right))) {
      groups.push({
        id,
        title: groupTitle ? groupTitle(id, groupRows) : id,
        rows: groupRows,
      });
    }
  } else {
    for (const week of ORDER) {
      const group = visible.filter((row) => row.weekCode === week);
      if (group.length === 0) {
        continue;
      }
      groups.push({ id: week, title: groupLabel(week), rows: group });
    }
  }

  for (const group of groups) {
    body.push(
      <tr className="gh" key={`g-${group.id}`}>
        <td colSpan={columns.length}>{group.title}</td>
      </tr>,
    );
    group.rows.forEach((row, index) => {
      body.push(
        <tr key={`${group.id}-${index}`}>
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
        <tr className="st" key={`s-${group.id}`}>
          {subtotal(group.rows, (group.rows[0]?.weekCode ?? "S1") as WeekCode).map((cell, index) => (
            <td key={`${group.id}-st-${index}`} className={columns[index]?.align ?? ""}>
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
