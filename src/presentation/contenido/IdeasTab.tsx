import { useMemo, useState } from "react";
import type { ContentFathomIdea, FathomIdeaFilters } from "../../domain/contenido/entities";
import { DEFAULT_FATHOM_IDEA_FILTERS, FATHOM_IDEA_STATUSES } from "../../domain/contenido/entities";
import { filterFathomIdeas } from "../../domain/contenido/filters";
import {
  fathomIdeaFormatLabel,
  fathomIdeaSourceLabel,
  fathomIdeaStatusLabel,
  fathomIdeaStatusTone,
} from "../../domain/contenido/labels";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import { StatusBadge } from "../shared/StatusBadge";
import { FilterSelect } from "./FilterSelect";
import { formatIsoDayEs } from "./format";

type Props = {
  ideas: readonly ContentFathomIdea[];
  savingId: string | null;
  onStatus: (row: ContentFathomIdea, status: string) => void;
};

export function IdeasTab({ ideas, savingId, onStatus }: Props) {
  const [filters, setFilters] = useState<FathomIdeaFilters>(DEFAULT_FATHOM_IDEA_FILTERS);
  const visible = useMemo(() => filterFathomIdeas(ideas, filters), [ideas, filters]);

  return (
    <div className="card">
      <div className="ch">
        <div>
          <h3>Ideas desde Fathom</h3>
          <div className="sub">
            {formatNumberEs(visible.length)} de {formatNumberEs(ideas.length)} ideas extraídas de situaciones frustrantes reales
          </div>
        </div>
      </div>
      <div className="filter-bar">
        <FilterSelect
          label="Origen"
          value={filters.sourceType}
          onChange={(sourceType) => setFilters({ ...filters, sourceType: sourceType as FathomIdeaFilters["sourceType"] })}
          options={[
            ["all", "Todas"],
            ["fathom_alex", "Fathom Alex"],
            ["nexus_closer", "Closers vía Nexus"],
          ]}
        />
        <FilterSelect
          label="Formato"
          value={filters.suggestedFormat}
          onChange={(suggestedFormat) =>
            setFilters({ ...filters, suggestedFormat: suggestedFormat as FathomIdeaFilters["suggestedFormat"] })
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
          onChange={(status) => setFilters({ ...filters, status: status as FathomIdeaFilters["status"] })}
          options={[
            ["all", "Todos"],
            ["nueva", "Nueva"],
            ["en_guion", "En guion"],
            ["grabada", "Grabada"],
            ["descartada", "Descartada"],
          ]}
        />
      </div>
      <div className="lead-list">
        {visible.length === 0 ? <p className="empty">Sin ideas con estos filtros.</p> : null}
        {visible.map((idea) => (
          <article className="lead-card" key={idea.id}>
            <div className="lead-top">
              <div>
                <div className="nm">{idea.ideaTitle}</div>
                <div className="xs">
                  {idea.leadOrClientName ?? "Lead sin nombre"} · {idea.closerName ?? "Closer sin asignar"} ·{" "}
                  {formatIsoDayEs(idea.callDate)}
                </div>
              </div>
              <div className="lead-actions">
                <StatusBadge tone="info" label={fathomIdeaFormatLabel(idea.suggestedFormat)} />
                <StatusBadge tone="neutral" label={fathomIdeaSourceLabel(idea.sourceType)} />
                <StatusBadge tone={fathomIdeaStatusTone(idea.status)} label={fathomIdeaStatusLabel(idea.status)} />
                <select
                  className="status-select"
                  value={idea.status}
                  disabled={savingId === idea.id}
                  onChange={(event) => onStatus(idea, event.target.value)}
                >
                  {FATHOM_IDEA_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {fathomIdeaStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="lead-reason">
              <b>Gancho:</b> {idea.hook}
            </p>
            <p className="lead-reason">
              <b>Situación frustrante:</b> {idea.frustrationSummary}
            </p>
            {idea.verbatimQuote ? <blockquote className="lead-snippet">{idea.verbatimQuote}</blockquote> : null}
            {idea.fathomUrl ? (
              <div className="lead-actions" style={{ marginTop: 10 }}>
                <a className="btn" href={idea.fathomUrl} target="_blank" rel="noreferrer">
                  Abrir Fathom
                </a>
              </div>
            ) : (
              <p className="xs">Sin enlace de Fathom.</p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
