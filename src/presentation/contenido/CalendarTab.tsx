import { useMemo, useState } from "react";
import type { ContentCalendarItem, ContentCalendarSummary, CalendarItemFilters } from "../../domain/contenido/entities";
import { DEFAULT_CALENDAR_FILTERS } from "../../domain/contenido/entities";
import { filterCalendarItems } from "../../domain/contenido/filters";
import {
  buildCalendarMonth,
  buildRecordingForecast,
  formatMonthLabelEs,
  monthKeyFromIso,
  shiftMonthKey,
} from "../../domain/contenido/forecast";
import {
  calendarChipKind,
  calendarChipLabel,
  calendarStatusLabel,
  calendarStatusTone,
  contentTypeLabel,
} from "../../domain/contenido/labels";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import { StatusBadge } from "../shared/StatusBadge";
import { FilterSelect } from "./FilterSelect";
import { formatIsoDayEs } from "./format";

const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"] as const;

type Props = {
  summary: ContentCalendarSummary;
  items: readonly ContentCalendarItem[];
};

export function CalendarTab({ summary, items }: Props) {
  const forecast = useMemo(() => buildRecordingForecast(summary, items), [summary, items]);
  const [monthKey, setMonthKey] = useState(() => monthKeyFromIso(summary.referenceDate));
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [filters, setFilters] = useState<CalendarItemFilters>(DEFAULT_CALENDAR_FILTERS);
  const visibleItems = useMemo(() => filterCalendarItems(items, filters), [items, filters]);
  const monthCells = useMemo(() => buildCalendarMonth(monthKey, visibleItems), [monthKey, visibleItems]);

  return (
    <>
      <div className="forecast-grid">
        <article className={`forecast-card tone-${forecast.coverageTone}`}>
          <span className="forecast-kicker">1 · Cobertura continua</span>
          <h3>¿Hasta cuándo tengo material grabado sin huecos?</h3>
          <div className="forecast-value">
            {forecast.coverageUntil ? formatIsoDayEs(forecast.coverageUntil) : "Sin racha"}
          </div>
          <p>
            {formatNumberEs(forecast.continuousDaysCovered)} días cubiertos desde el{" "}
            {formatIsoDayEs(summary.referenceDate)}.
          </p>
          <p className="forecast-answer">{forecast.coverageAnswer}</p>
        </article>
        <article className={`forecast-card tone-${forecast.gapTone}`}>
          <span className="forecast-kicker">2 · Primer hueco</span>
          <h3>¿Cuándo se me agota el material?</h3>
          <div className="forecast-value">
            {forecast.firstMissingReelDate ? formatIsoDayEs(forecast.firstMissingReelDate) : "Sin hueco"}
          </div>
          <p>
            Último reel listo · {formatIsoDayEs(forecast.lastReadyReelDate)} ·{" "}
            {formatNumberEs(forecast.reelsToRecordNext30d)} huecos en 30 días
          </p>
          <p className="forecast-answer">{forecast.gapAnswer}</p>
        </article>
        <article className={`forecast-card tone-${forecast.actionTone}`}>
          <span className="forecast-kicker">3 · Qué grabar o revisar ahora</span>
          <h3>Próximos huecos y carruseles</h3>
          <div className="forecast-value">{formatNumberEs(forecast.nextGaps.length)}</div>
          <p>
            {formatNumberEs(summary.carouselsPendingReview)} carruseles pendientes de revisión ·{" "}
            {formatNumberEs(summary.futureReelsInEditor)} reels en editor
          </p>
          <p className="forecast-answer">{forecast.actionAnswer}</p>
        </article>
      </div>

      <div className="card">
        <div className="ch">
          <div>
            <h3>Huecos Falta material</h3>
            <div className="sub">Próximos reels sin material grabado, con fecha y código de Notion</div>
          </div>
        </div>
        {forecast.nextGaps.length === 0 ? (
          <p className="empty">No hay reels futuros marcados como Falta material.</p>
        ) : (
          <ul className="gap-list">
            {forecast.nextGaps.map((item) => (
              <li key={item.id}>
                <div>
                  <b>{item.title}</b>
                  <span>
                    {formatIsoDayEs(item.plannedDate)} · {calendarChipLabel(item.status)}
                  </span>
                </div>
                {item.notionUrl ? (
                  <a className="btn" href={item.notionUrl} target="_blank" rel="noreferrer">
                    Abrir Notion
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {summary.carouselsPendingReview > 0 ? (
          <p className="forecast-note">
            Aviso: hay {formatNumberEs(summary.carouselsPendingReview)} carruseles en pendiente de revisión.
          </p>
        ) : null}
      </div>

      <div className="card">
        <div className="ch">
          <div>
            <h3>Calendario de contenido</h3>
            <div className="sub">
              {formatNumberEs(visibleItems.length)} de {formatNumberEs(items.length)} piezas · chips por tipo y estado
            </div>
          </div>
          <div className="calendar-toolbar">
            <button className="btn" type="button" onClick={() => setMonthKey((current) => shiftMonthKey(current, -1))}>
              Mes anterior
            </button>
            <b>{formatMonthLabelEs(monthKey)}</b>
            <button className="btn" type="button" onClick={() => setMonthKey((current) => shiftMonthKey(current, 1))}>
              Mes siguiente
            </button>
            <button
              className={`wk ${view === "calendar" ? "on" : ""}`}
              type="button"
              onClick={() => setView("calendar")}
            >
              Calendario
            </button>
            <button className={`wk ${view === "list" ? "on" : ""}`} type="button" onClick={() => setView("list")}>
              Lista
            </button>
          </div>
        </div>

        <div className="legend content-legend">
          <span><i className="chip-reel" /> Reel</span>
          <span><i className="chip-carrusel" /> Carrusel</span>
          <span><i className="chip-historia" /> Historia</span>
          <span><i className="st-programado" /> Programado</span>
          <span><i className="st-enviado_editor" /> Enviado editor</span>
          <span><i className="st-falta_material" /> Falta material</span>
          <span><i className="st-pendiente_revision" /> Pendiente de revisión</span>
        </div>

        {view === "list" ? (
          <div className="filter-bar">
            <FilterSelect
              label="Tipo"
              value={filters.contentType}
              onChange={(contentType) =>
                setFilters({ ...filters, contentType: contentType as CalendarItemFilters["contentType"] })
              }
              options={[
                ["all", "Todos"],
                ["reel", "Reel"],
                ["carrusel", "Carrusel"],
                ["historia", "Historia"],
              ]}
            />
            <FilterSelect
              label="Estado"
              value={filters.status}
              onChange={(status) => setFilters({ ...filters, status: status as CalendarItemFilters["status"] })}
              options={[
                ["all", "Todos"],
                ["programado", "Programado"],
                ["editado", "Enviado editor"],
                ["pendiente_grabar", "Falta material"],
                ["pendiente_revision", "Pendiente de revisión"],
                ["publicado", "Publicado"],
                ["sin_estado", "Sin estado"],
              ]}
            />
            <label className="filter-search">
              <span>Buscar</span>
              <input
                value={filters.query}
                onChange={(event) => setFilters({ ...filters, query: event.target.value })}
                placeholder="Título o código"
              />
            </label>
          </div>
        ) : null}

        {view === "calendar" ? (
          <div className="content-cal">
            <div className="content-cal-dow">
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="content-cal-grid">
              {monthCells.map((cell) => (
                <div
                  key={cell.date}
                  className={`content-cal-day ${cell.inMonth ? "" : "out"} ${cell.date === summary.referenceDate ? "today" : ""}`}
                >
                  <span className="content-cal-num">{cell.date.slice(8)}</span>
                  <div className="content-cal-chips">
                    {cell.items.slice(0, 4).map((item) =>
                      item.notionUrl ? (
                        <a
                          key={item.id}
                          className={`content-chip type-${item.contentType} st-${calendarChipKind(item.status)}`}
                          href={item.notionUrl}
                          target="_blank"
                          rel="noreferrer"
                          title={`${item.title} · ${contentTypeLabel(item.contentType)} · ${calendarChipLabel(item.status)}`}
                        >
                          {item.title}
                        </a>
                      ) : (
                        <span
                          key={item.id}
                          className={`content-chip type-${item.contentType} st-${calendarChipKind(item.status)}`}
                          title={`${item.title} · ${contentTypeLabel(item.contentType)} · ${calendarChipLabel(item.status)}`}
                        >
                          {item.title}
                        </span>
                      ),
                    )}
                    {cell.items.length > 4 ? <span className="content-chip more">+{cell.items.length - 4}</span> : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="lead-list">
            {visibleItems.length === 0 ? <p className="empty">Sin piezas con estos filtros.</p> : null}
            {visibleItems.map((item) => (
              <article className="lead-card" key={item.id}>
                <div className="lead-top">
                  <div>
                    <div className="nm">{item.title}</div>
                    <div className="xs">
                      {formatIsoDayEs(item.plannedDate)} · {contentTypeLabel(item.contentType)}
                      {item.notionStatusRaw ? ` · ${item.notionStatusRaw}` : ""}
                    </div>
                  </div>
                  <div className="lead-actions">
                    <StatusBadge tone="info" label={contentTypeLabel(item.contentType)} />
                    <StatusBadge tone={calendarStatusTone(item.status)} label={calendarStatusLabel(item.status)} />
                    {item.notionUrl ? (
                      <a className="btn" href={item.notionUrl} target="_blank" rel="noreferrer">
                        Abrir Notion
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
