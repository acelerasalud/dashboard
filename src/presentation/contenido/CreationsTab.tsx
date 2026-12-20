import { useMemo, useState } from "react";
import type { BotCreationFilters, ContentBotCreation } from "../../domain/contenido/entities";
import { BOT_CREATION_STATUSES, DEFAULT_BOT_CREATION_FILTERS } from "../../domain/contenido/entities";
import { filterBotCreations } from "../../domain/contenido/filters";
import {
  botCreationStatusLabel,
  botCreationStatusTone,
  botCreationTypeLabel,
  sourceBotLabel,
} from "../../domain/contenido/labels";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import { StatusBadge } from "../shared/StatusBadge";
import { FilterSelect } from "./FilterSelect";
import { formatIsoDayEs } from "./format";

type Props = {
  creations: readonly ContentBotCreation[];
  savingId: string | null;
  onStatus: (row: ContentBotCreation, status: string) => void;
};

export function CreationsTab({ creations, savingId, onStatus }: Props) {
  const [filters, setFilters] = useState<BotCreationFilters>(DEFAULT_BOT_CREATION_FILTERS);
  const visible = useMemo(() => filterBotCreations(creations, filters), [creations, filters]);

  return (
    <div className="card">
      <div className="ch">
        <div>
          <h3>Creado por @CONTENIDO</h3>
          <div className="sub">
            {formatNumberEs(visible.length)} de {formatNumberEs(creations.length)} piezas de @CONTENIDO, @Carruseles y @Reels
          </div>
        </div>
      </div>
      <div className="filter-bar">
        <FilterSelect
          label="Bot origen"
          value={filters.sourceBot}
          onChange={(sourceBot) => setFilters({ ...filters, sourceBot: sourceBot as BotCreationFilters["sourceBot"] })}
          options={[
            ["all", "Todos"],
            ["CONTENIDO", "@CONTENIDO"],
            ["Carruseles", "@Carruseles"],
            ["Reels", "@Reels"],
          ]}
        />
        <FilterSelect
          label="Tipo"
          value={filters.creationType}
          onChange={(creationType) =>
            setFilters({ ...filters, creationType: creationType as BotCreationFilters["creationType"] })
          }
          options={[
            ["all", "Todos"],
            ["carrusel", "Carrusel"],
            ["reel", "Reel"],
            ["video_editado", "Vídeo editado"],
            ["guion", "Guion"],
            ["historia", "Historia"],
            ["otro", "Otro"],
          ]}
        />
        <FilterSelect
          label="Estado"
          value={filters.status}
          onChange={(status) => setFilters({ ...filters, status: status as BotCreationFilters["status"] })}
          options={[
            ["all", "Todos"],
            ["borrador", "Borrador"],
            ["listo_revision", "Listo para revisión"],
            ["aprobado", "Aprobado"],
            ["publicado", "Publicado"],
          ]}
        />
      </div>
      <div className="lead-list">
        {visible.length === 0 ? <p className="empty">Sin creaciones con estos filtros.</p> : null}
        {visible.map((row) => (
          <article className="lead-card" key={row.id}>
            <div className="lead-top">
              <div>
                <div className="nm">{row.title}</div>
                <div className="xs">
                  {sourceBotLabel(row.sourceBot)} · {botCreationTypeLabel(row.creationType)} · {formatIsoDayEs(row.createdDate)}
                </div>
              </div>
              <div className="lead-actions">
                <StatusBadge tone={botCreationStatusTone(row.status)} label={botCreationStatusLabel(row.status)} />
                <select
                  className="status-select"
                  value={row.status}
                  disabled={savingId === row.id}
                  onChange={(event) => onStatus(row, event.target.value)}
                >
                  {BOT_CREATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {botCreationStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {row.summary ? <p className="lead-reason">{row.summary}</p> : null}
            {row.assetUrl ? (
              <div className="lead-actions" style={{ marginTop: 10 }}>
                <a className="btn" href={row.assetUrl} target="_blank" rel="noreferrer">
                  Abrir entregable
                </a>
              </div>
            ) : (
              <p className="xs">Sin enlace de entregable.</p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
