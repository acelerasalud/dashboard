import { useEffect, useMemo, useRef, useState } from "react";
import {
  WEEKDAY_LABELS_MON_SUN,
  calendarGrid,
  formatMonthTitle,
  formatRangeLabel,
  fullMonthRange,
  isDateInRange,
  normalizeDateRange,
  parseIsoDate,
  shiftMonth,
  weeksOfMonth,
  type DateRange,
} from "../../domain/caja-ventas/dateRange";

type Props = {
  range: DateRange;
  onChange: (range: DateRange) => void;
};

export function DateRangePicker({ range, onChange }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const parsedEnd = parseIsoDate(range.end);
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(() => ({
    year: parsedEnd?.year ?? 2026,
    month: parsedEnd?.month ?? 12,
  }));
  const [draftStart, setDraftStart] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const end = parseIsoDate(range.end);
    if (end) {
      setVisible({ year: end.year, month: end.month });
    }
    setDraftStart(null);
    setHover(null);
  }, [open, range.end]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointer(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const cells = useMemo(() => calendarGrid(visible.year, visible.month), [visible]);
  const presets = useMemo(() => weeksOfMonth(visible.year, visible.month), [visible]);
  const preview = draftStart && hover ? normalizeDateRange(draftStart, hover) : range;

  function apply(next: DateRange) {
    onChange(next);
    setDraftStart(null);
    setHover(null);
    setOpen(false);
  }

  function onDayClick(iso: string) {
    if (!draftStart) {
      setDraftStart(iso);
      return;
    }
    apply(normalizeDateRange(draftStart, iso));
  }

  return (
    <div className="range-picker" ref={rootRef}>
      <button
        className="sel range-trigger"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Rango de fechas"
        onClick={() => setOpen((value) => !value)}
      >
        {formatRangeLabel(range)}
      </button>
      {open ? (
        <div className="range-pop" role="dialog" aria-label="Calendario de rango">
          <div className="range-cal">
            <div className="range-nav">
              <button
                className="btn"
                type="button"
                aria-label="Mes anterior"
                onClick={() => setVisible((current) => shiftMonth(current.year, current.month, -1))}
              >
                ‹
              </button>
              <b>{formatMonthTitle(visible.year, visible.month)}</b>
              <button
                className="btn"
                type="button"
                aria-label="Mes siguiente"
                onClick={() => setVisible((current) => shiftMonth(current.year, current.month, 1))}
              >
                ›
              </button>
            </div>
            <div className="range-dow">
              {WEEKDAY_LABELS_MON_SUN.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
            <div className="range-grid">
              {cells.map((cell) => {
                const selected = isDateInRange(cell.iso, preview);
                const isStart = cell.iso === preview.start;
                const isEnd = cell.iso === preview.end;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    className={[
                      "range-day",
                      cell.inMonth ? "" : "out",
                      selected ? "in" : "",
                      isStart || isEnd ? "edge" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onMouseEnter={() => setHover(cell.iso)}
                    onClick={() => onDayClick(cell.iso)}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
            <div className="range-hint">
              {draftStart ? "Elige la fecha de fin" : "Elige inicio y fin, o una preselección"}
            </div>
          </div>
          <div className="range-presets">
            <button
              className={`wk ${range.start === fullMonthRange(visible.year, visible.month).start && range.end === fullMonthRange(visible.year, visible.month).end ? "on" : ""}`}
              type="button"
              onClick={() => apply(fullMonthRange(visible.year, visible.month))}
            >
              Mes completo
            </button>
            {presets.map((week) => {
              const active = range.start === week.start && range.end === week.end;
              return (
                <button
                  key={`${week.start}-${week.end}`}
                  className={`wk ${active ? "on" : ""}`}
                  type="button"
                  onClick={() => apply({ start: week.start, end: week.end })}
                >
                  {week.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
