import { useMemo, useState, type FormEvent } from "react";
import type { ConocimientosSnapshot } from "../../application/conocimientos/dtos";
import { addKnowledgeResource, archiveKnowledgeResource } from "../../application/conocimientos/manageKnowledge";
import { loadConocimientos } from "../../application/conocimientos/loadConocimientos";
import type { ConocimientosRepository } from "../../application/conocimientos/ports";
import {
  DEFAULT_KNOWLEDGE_FILTERS,
  KNOWLEDGE_PLATFORMS,
  type KnowledgeCategoryFilter,
  type KnowledgeFilters,
  type KnowledgeResource,
} from "../../domain/conocimientos/entities";
import {
  computeKnowledgeSummary,
  countKnowledgeByCategory,
  filterKnowledgeResources,
  uniqueKnowledgePlatforms,
  uniqueKnowledgeSubcategories,
} from "../../domain/conocimientos/filters";
import {
  knowledgeCategoryLabel,
  knowledgePlatformLabel,
  knowledgeSubcategoryLabel,
} from "../../domain/conocimientos/labels";
import { inferKnowledgePlatform, type KnowledgeDraft } from "../../domain/conocimientos/url";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import { KpiCard } from "../shared/KpiCard";
import { SectionHead } from "../shared/SectionHead";
import { StatusBadge } from "../shared/StatusBadge";
import { formatKnowledgeDateEs } from "./format";

type Props = {
  snapshot: ConocimientosSnapshot;
  repository: ConocimientosRepository;
  onSnapshotChange: (snapshot: ConocimientosSnapshot) => void;
};

const EMPTY_DRAFT: KnowledgeDraft = {
  title: "",
  category: "informe",
  url: "",
  platform: "web",
  authorOrSource: "",
  subcategory: "",
  publishedDate: "",
  summary: "",
};

export function ConocimientosPage({ snapshot, repository, onSnapshotChange }: Props) {
  const [filters, setFilters] = useState<KnowledgeFilters>(DEFAULT_KNOWLEDGE_FILTERS);
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<KnowledgeDraft>(EMPTY_DRAFT);
  const [platformTouched, setPlatformTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const counts = useMemo(() => countKnowledgeByCategory(snapshot.resources), [snapshot.resources]);
  const platforms = useMemo(
    () => uniqueKnowledgePlatforms(snapshot.resources, filters.category),
    [snapshot.resources, filters.category],
  );
  const subcategories = useMemo(
    () => uniqueKnowledgeSubcategories(snapshot.resources, filters.category),
    [snapshot.resources, filters.category],
  );
  const visible = useMemo(
    () => filterKnowledgeResources(snapshot.resources, filters),
    [snapshot.resources, filters],
  );
  const latestDate = formatKnowledgeDateEs(snapshot.summary.latestPublishedDate);

  function changeCategory(category: KnowledgeCategoryFilter) {
    setFilters((current) => ({
      ...current,
      category,
      platform: "all",
      subcategory: "all",
    }));
  }

  function updateDraft<K extends keyof KnowledgeDraft>(key: K, value: KnowledgeDraft[K]) {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (key === "url" && !platformTouched) {
        next.platform = inferKnowledgePlatform(String(value));
      }
      return next;
    });
  }

  async function refreshSnapshot() {
    const loaded = await loadConocimientos(repository);
    if (loaded.ok) {
      onSnapshotChange(loaded.value);
    }
    return loaded;
  }

  async function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
    const result = await addKnowledgeResource(repository, draft);
    setSaving(false);
    if (!result.ok) {
      setFormError(result.error.message);
      return;
    }
    setDraft(EMPTY_DRAFT);
    setPlatformTouched(false);
    setFormOpen(false);
    const loaded = await refreshSnapshot();
    if (!loaded.ok) {
      onSnapshotChange({
        resources: [result.value, ...snapshot.resources],
        summary: computeKnowledgeSummary([result.value, ...snapshot.resources]),
      });
    }
  }

  async function archiveResource(resource: KnowledgeResource) {
    const confirmed = window.confirm(
      `¿Archivar «${resource.title}»? El enlace dejará de aparecer en el listado activo.`,
    );
    if (!confirmed) return;
    const previous = snapshot;
    setActionError(null);
    setArchivingId(resource.id);
    const remaining = snapshot.resources.filter((item) => item.id !== resource.id);
    onSnapshotChange({
      resources: remaining,
      summary: computeKnowledgeSummary(remaining),
    });
    const result = await archiveKnowledgeResource(repository, resource.id);
    setArchivingId(null);
    if (!result.ok) {
      onSnapshotChange(previous);
      setActionError(result.error.message);
    }
  }

  return (
    <div className="fade">
      <SectionHead
        section="Conocimientos"
        number="05"
        eyebrow="Libros · Informes · Manuales EVO"
        title={
          <>
            Biblioteca de <em>enlaces reales</em>
          </>
        }
        meta={
          latestDate
            ? `Último recurso · ${latestDate}`
            : "Libros e informes activos del dashboard"
        }
        area="Dirección"
      />

      <div className="kpis kpis-4-conocimientos">
        <KpiCard
          label="Total recursos"
          value={formatNumberEs(snapshot.summary.totalResources)}
          subtitle="enlaces activos"
        />
        <KpiCard
          label="Libros"
          value={formatNumberEs(snapshot.summary.totalLibros)}
          subtitle="categoría libro"
          tone="teal"
        />
        <KpiCard
          label="Informes"
          value={formatNumberEs(snapshot.summary.totalInformes)}
          subtitle="categoría informe"
        />
        <KpiCard
          label="Último recurso"
          value={latestDate ?? "—"}
          subtitle="fecha de publicación más reciente"
        />
      </div>

      {actionError ? <div className="alert" style={{ marginTop: 16 }}>{actionError}</div> : null}

      <div className="card knowledge-board">
        <div className="ch">
          <div>
            <h3>Enlaces activos</h3>
            <div className="sub">
              {formatNumberEs(visible.length)} de {formatNumberEs(snapshot.resources.length)} recursos
            </div>
          </div>
          <button className="btn primary" type="button" onClick={() => setFormOpen((open) => !open)}>
            {formOpen ? "Cerrar" : "+ Añadir enlace"}
          </button>
        </div>

        {formOpen ? (
          <form className="knowledge-form" onSubmit={(event) => void submitDraft(event)}>
            <label>
              <span>Título</span>
              <input
                value={draft.title}
                onChange={(event) => updateDraft("title", event.target.value)}
                required
              />
            </label>
            <label>
              <span>Categoría</span>
              <select
                className="sel"
                value={draft.category}
                onChange={(event) => updateDraft("category", event.target.value)}
              >
                <option value="libro">Libro</option>
                <option value="informe">Informe</option>
              </select>
            </label>
            <label className="knowledge-form-wide">
              <span>URL</span>
              <input
                value={draft.url}
                onChange={(event) => updateDraft("url", event.target.value)}
                placeholder="https://"
                required
              />
            </label>
            <label>
              <span>Plataforma</span>
              <select
                className="sel"
                value={draft.platform}
                onChange={(event) => {
                  setPlatformTouched(true);
                  updateDraft("platform", event.target.value);
                }}
              >
                {KNOWLEDGE_PLATFORMS.map((platform) => (
                  <option key={platform} value={platform}>
                    {knowledgePlatformLabel(platform)}
                  </option>
                ))}
                {draft.platform && !(KNOWLEDGE_PLATFORMS as readonly string[]).includes(draft.platform) ? (
                  <option value={draft.platform}>{knowledgePlatformLabel(draft.platform)}</option>
                ) : null}
              </select>
            </label>
            <label>
              <span>Autor / fuente</span>
              <input
                value={draft.authorOrSource}
                onChange={(event) => updateDraft("authorOrSource", event.target.value)}
              />
            </label>
            <label>
              <span>Subcategoría</span>
              <input
                value={draft.subcategory}
                onChange={(event) => updateDraft("subcategory", event.target.value)}
              />
            </label>
            <label>
              <span>Fecha</span>
              <input
                type="date"
                value={draft.publishedDate}
                onChange={(event) => updateDraft("publishedDate", event.target.value)}
              />
            </label>
            <label className="knowledge-form-wide">
              <span>Resumen</span>
              <textarea
                value={draft.summary}
                onChange={(event) => updateDraft("summary", event.target.value)}
                rows={3}
              />
            </label>
            {formError ? <div className="alert knowledge-form-wide">{formError}</div> : null}
            <div className="knowledge-form-actions knowledge-form-wide">
              <button className="btn primary" type="submit" disabled={saving}>
                {saving ? "Guardando…" : "Guardar enlace"}
              </button>
            </div>
          </form>
        ) : null}

        <div className="knowledge-cats" role="tablist" aria-label="Categoría">
          {(
            [
              ["all", "Todos", counts.all],
              ["libro", "Libros", counts.libro],
              ["informe", "Informes", counts.informe],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              className={`subtab ${filters.category === id ? "on" : ""}`}
              type="button"
              onClick={() => changeCategory(id)}
            >
              {label} · {formatNumberEs(count)}
            </button>
          ))}
        </div>

        <div className="filter-bar">
          <label className="filter-search knowledge-search">
            <span>Buscar</span>
            <input
              value={filters.query}
              onChange={(event) => setFilters({ ...filters, query: event.target.value })}
              placeholder="Título, autor, resumen o etiqueta"
            />
          </label>
          {platforms.length > 0 ? (
            <label className="filter-select">
              <span>Plataforma</span>
              <select
                className="sel"
                value={filters.platform}
                onChange={(event) => setFilters({ ...filters, platform: event.target.value })}
              >
                <option value="all">Todas</option>
                {platforms.map((platform) => (
                  <option key={platform} value={platform}>
                    {knowledgePlatformLabel(platform)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {subcategories.length > 0 ? (
            <label className="filter-select">
              <span>Subcategoría</span>
              <select
                className="sel"
                value={filters.subcategory}
                onChange={(event) => setFilters({ ...filters, subcategory: event.target.value })}
              >
                <option value="all">Todas</option>
                {subcategories.map((subcategory) => (
                  <option key={subcategory} value={subcategory}>
                    {knowledgeSubcategoryLabel(subcategory)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {visible.length === 0 ? (
          <div className="empty-panel">
            <h3>Sin resultados</h3>
            <p>No hay enlaces activos que coincidan con este filtro o esta búsqueda.</p>
          </div>
        ) : (
          <div className="knowledge-list">
            {visible.map((resource) => (
              <KnowledgeRow
                key={resource.id}
                resource={resource}
                archiving={archivingId === resource.id}
                onArchive={() => void archiveResource(resource)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function KnowledgeRow({
  resource,
  archiving,
  onArchive,
}: {
  resource: KnowledgeResource;
  archiving: boolean;
  onArchive: () => void;
}) {
  const dateLabel = formatKnowledgeDateEs(resource.publishedDate);
  return (
    <article className={`knowledge-row ${resource.isFeatured ? "featured" : ""}`.trim()}>
      <div className="knowledge-row-main">
        <div className="knowledge-row-top">
          {resource.isFeatured ? <span className="knowledge-featured">Destacado</span> : null}
          <StatusBadge
            tone={resource.category === "libro" ? "info" : "neutral"}
            label={knowledgeCategoryLabel(resource.category)}
          />
          {resource.subcategory ? (
            <span className="knowledge-chip">{knowledgeSubcategoryLabel(resource.subcategory)}</span>
          ) : null}
          <span className="knowledge-chip">{knowledgePlatformLabel(resource.platform)}</span>
        </div>
        <h4>{resource.title}</h4>
        <div className="knowledge-meta">
          {resource.authorOrSource ? <span>{resource.authorOrSource}</span> : null}
          {dateLabel ? <span>{dateLabel}</span> : null}
        </div>
        {resource.summary ? <p className="knowledge-summary">{resource.summary}</p> : null}
      </div>
      <div className="knowledge-row-actions">
        <a className="btn primary" href={resource.url} target="_blank" rel="noopener noreferrer">
          Abrir ↗
        </a>
        <button className="btn knowledge-archive" type="button" onClick={onArchive} disabled={archiving}>
          {archiving ? "Archivando…" : "Archivar"}
        </button>
      </div>
    </article>
  );
}
