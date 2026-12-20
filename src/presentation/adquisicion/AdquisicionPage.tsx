import { useMemo, useState } from "react";
import type { AdquisicionSnapshot } from "../../application/adquisicion/dtos";
import {
  updateCallFollowupStatus,
  updateZeroChatsStatus,
} from "../../application/adquisicion/updateFollowupStatus";
import type { AdquisicionRepository } from "../../application/adquisicion/ports";
import {
  CALL_FOLLOWUP_STATUSES,
  DEFAULT_CALL_FOLLOWUP_FILTERS,
  DEFAULT_ZEROCHATS_FILTERS,
  ZEROCHATS_STATUSES,
  type AdquisicionSubtab,
  type CallFollowup,
  type CallFollowupFilters,
  type ZeroChatsFilters,
  type ZeroChatsLead,
} from "../../domain/adquisicion/entities";
import {
  computeAcquisitionSummary,
  filterCallFollowups,
  filterZeroChatsLeads,
  inFollowupTotal,
  pendingCallsWithFathom,
} from "../../domain/adquisicion/filters";
import { callFollowupStatusLabel, zeroChatsStatusLabel } from "../../domain/adquisicion/status";
import { formatFunnelLabel, formatNumberEs } from "../../domain/caja-ventas/formatters";
import { KpiCard } from "../shared/KpiCard";
import { SectionHead } from "../shared/SectionHead";
import { FunnelPill, StatusBadge } from "../shared/StatusBadge";
import { formatDateTimeEs, formatIsoDayEs, priorityLabel, priorityTone } from "./format";

export const ADQUISICION_SUBTAB_ITEMS: { id: AdquisicionSubtab; label: string }[] = [
  { id: "zerochats", label: "ZeroChats · Llevar a llamada" },
  { id: "llamadas", label: "Nexus + Fathom · Llamadas sin compra" },
];

type Props = {
  snapshot: AdquisicionSnapshot;
  subtab: AdquisicionSubtab;
  repository: AdquisicionRepository;
  onSnapshotChange: (snapshot: AdquisicionSnapshot) => void;
};

export function AdquisicionPage({ snapshot, subtab, repository, onSnapshotChange }: Props) {
  const [zeroFilters, setZeroFilters] = useState<ZeroChatsFilters>(DEFAULT_ZEROCHATS_FILTERS);
  const [callFilters, setCallFilters] = useState<CallFollowupFilters>(DEFAULT_CALL_FOLLOWUP_FILTERS);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const summary = snapshot.summary;
  const visibleLeads = useMemo(
    () => filterZeroChatsLeads(snapshot.zerochats, zeroFilters),
    [snapshot.zerochats, zeroFilters],
  );
  const visibleCalls = useMemo(
    () => filterCallFollowups(snapshot.calls, callFilters),
    [snapshot.calls, callFilters],
  );

  function replaceSnapshot(next: AdquisicionSnapshot) {
    onSnapshotChange({
      ...next,
      summary: computeAcquisitionSummary(next.zerochats, next.calls, next.summary.lastSyncedAt),
    });
  }

  async function changeZeroStatus(lead: ZeroChatsLead, next: string) {
    const previous = snapshot;
    setStatusError(null);
    setSavingId(lead.id);
    replaceSnapshot({
      ...snapshot,
      zerochats: snapshot.zerochats.map((item) =>
        item.id === lead.id ? { ...item, status: next as ZeroChatsLead["status"] } : item,
      ),
    });
    const result = await updateZeroChatsStatus(repository, { id: lead.id, from: lead.status, to: next });
    setSavingId(null);
    if (!result.ok) {
      onSnapshotChange(previous);
      setStatusError(result.error.message);
    }
  }

  async function changeCallStatus(row: CallFollowup, next: string) {
    const previous = snapshot;
    setStatusError(null);
    setSavingId(row.id);
    replaceSnapshot({
      ...snapshot,
      calls: snapshot.calls.map((item) =>
        item.id === row.id ? { ...item, followupStatus: next as CallFollowup["followupStatus"] } : item,
      ),
    });
    const result = await updateCallFollowupStatus(repository, {
      id: row.id,
      from: row.followupStatus,
      to: next,
    });
    setSavingId(null);
    if (!result.ok) {
      onSnapshotChange(previous);
      setStatusError(result.error.message);
    }
  }

  return (
    <div className="fade">
      <SectionHead
        section="Adquisición"
        number="03"
        eyebrow="ZeroChats · Nexus · Fathom"
        title={
          <>
            Leads y llamadas <em>sin compra</em>
          </>
        }
        meta={
          summary.lastSyncedAt
            ? `Última sincronización · ${formatDateTimeEs(summary.lastSyncedAt)}`
            : "Seguimiento operativo de dirección"
        }
      />

      <div className="kpis kpis-3">
        <KpiCard
          label="ZeroChats pendientes"
          value={formatNumberEs(summary.zerochatsPendientes)}
          subtitle={`${formatNumberEs(summary.zerochatsAlta)} de prioridad alta aún abiertos`}
          tone="amber"
        />
        <KpiCard
          label="Llamadas no cerradas pendientes"
          value={formatNumberEs(summary.callsPendientes)}
          subtitle={`${formatNumberEs(pendingCallsWithFathom(snapshot.calls))} con Fathom vinculado`}
        />
        <KpiCard
          label="En seguimiento / reagendados"
          value={formatNumberEs(inFollowupTotal(summary))}
          subtitle={`${formatNumberEs(summary.zerochatsEnSeguimiento)} ZeroChats en seguimiento · ${formatNumberEs(summary.callsReagendados)} llamadas reagendadas`}
          tone="teal"
        />
      </div>

      {statusError ? <div className="alert" style={{ marginTop: 16 }}>{statusError}</div> : null}

      {subtab === "zerochats" ? (
        <ZeroChatsBlock
          leads={visibleLeads}
          total={snapshot.zerochats.length}
          filters={zeroFilters}
          savingId={savingId}
          onFilters={setZeroFilters}
          onStatus={(lead, status) => void changeZeroStatus(lead, status)}
        />
      ) : (
        <CallsBlock
          rows={visibleCalls}
          total={snapshot.calls.length}
          filters={callFilters}
          savingId={savingId}
          onFilters={setCallFilters}
          onStatus={(row, status) => void changeCallStatus(row, status)}
        />
      )}
    </div>
  );
}

function ZeroChatsBlock({
  leads,
  total,
  filters,
  savingId,
  onFilters,
  onStatus,
}: {
  leads: readonly ZeroChatsLead[];
  total: number;
  filters: ZeroChatsFilters;
  savingId: string | null;
  onFilters: (filters: ZeroChatsFilters) => void;
  onStatus: (lead: ZeroChatsLead, status: string) => void;
}) {
  return (
    <div className="card">
      <div className="ch">
        <div>
          <h3>ZeroChats · Llevar a llamada</h3>
          <div className="sub">
            {formatNumberEs(leads.length)} de {formatNumberEs(total)} leads · filtra por prioridad, estado o @handle
          </div>
        </div>
      </div>
      <div className="filter-bar">
        <FilterSelect
          label="Prioridad"
          value={filters.priority}
          onChange={(priority) => onFilters({ ...filters, priority: priority as ZeroChatsFilters["priority"] })}
          options={[
            ["all", "Todas"],
            ["alta", "Alta"],
            ["media", "Media"],
            ["baja", "Baja"],
          ]}
        />
        <FilterSelect
          label="Estado"
          value={filters.status}
          onChange={(status) => onFilters({ ...filters, status: status as ZeroChatsFilters["status"] })}
          options={[
            ["all", "Todos"],
            ["pendiente", "Pendiente"],
            ["en_seguimiento", "En seguimiento"],
            ["agendado", "Agendado"],
            ["descartado", "Descartado"],
          ]}
        />
        <label className="filter-search">
          <span>Buscar</span>
          <input
            value={filters.query}
            onChange={(event) => onFilters({ ...filters, query: event.target.value })}
            placeholder="Nombre o @handle"
          />
        </label>
      </div>
      <div className="lead-list">
        {leads.length === 0 ? <p className="empty">Sin leads con estos filtros.</p> : null}
        {leads.map((lead) => (
          <article className="lead-card" key={lead.id}>
            <div className="lead-top">
              <div>
                <div className="nm">{lead.contactName}</div>
                <div className="xs">
                  {lead.instagramHandle ?? "Sin handle"} · {formatDateTimeEs(lead.lastInteractionAt)}
                </div>
              </div>
              <div className="lead-actions">
                <StatusBadge tone={priorityTone(lead.priority)} label={priorityLabel(lead.priority)} />
                <select
                  className="status-select"
                  value={lead.status}
                  disabled={savingId === lead.id}
                  onChange={(event) => onStatus(lead, event.target.value)}
                >
                  {ZEROCHATS_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {zeroChatsStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="names">
              {lead.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <p className="lead-reason">{lead.followupReason}</p>
            {lead.conversationSnippet ? <blockquote className="lead-snippet">{lead.conversationSnippet}</blockquote> : null}
          </article>
        ))}
      </div>
    </div>
  );
}

function CallsBlock({
  rows,
  total,
  filters,
  savingId,
  onFilters,
  onStatus,
}: {
  rows: readonly CallFollowup[];
  total: number;
  filters: CallFollowupFilters;
  savingId: string | null;
  onFilters: (filters: CallFollowupFilters) => void;
  onStatus: (row: CallFollowup, status: string) => void;
}) {
  return (
    <div className="card">
      <div className="ch">
        <div>
          <h3>Nexus + Fathom · Llamadas sin compra</h3>
          <div className="sub">
            {formatNumberEs(rows.length)} de {formatNumberEs(total)} llamadas · objeción, ángulo y grabación
          </div>
        </div>
      </div>
      <div className="filter-bar">
        <FilterSelect
          label="Embudo"
          value={filters.funnel}
          onChange={(funnel) => onFilters({ ...filters, funnel: funnel as CallFollowupFilters["funnel"] })}
          options={[
            ["all", "Todos"],
            ["vsl", "VSL"],
            ["social", "Social"],
            ["webinar", "Webinar"],
          ]}
        />
        <FilterSelect
          label="Closer"
          value={filters.closer}
          onChange={(closer) => onFilters({ ...filters, closer: closer as CallFollowupFilters["closer"] })}
          options={[
            ["all", "Todos"],
            ["alex", "Alex"],
            ["andrea", "Andrea"],
            ["ruben", "Rubén"],
            ["sin_asignar", "Sin asignar"],
          ]}
        />
        <FilterSelect
          label="Prioridad"
          value={filters.priority}
          onChange={(priority) => onFilters({ ...filters, priority: priority as CallFollowupFilters["priority"] })}
          options={[
            ["all", "Todas"],
            ["alta", "Alta"],
            ["media", "Media"],
            ["baja", "Baja"],
          ]}
        />
        <FilterSelect
          label="Estado"
          value={filters.status}
          onChange={(status) => onFilters({ ...filters, status: status as CallFollowupFilters["status"] })}
          options={[
            ["all", "Todos"],
            ["pendiente", "Pendiente"],
            ["contactado", "Contactado"],
            ["reagendado", "Reagendado"],
            ["descartado", "Descartado"],
          ]}
        />
        <label className="filter-check">
          <input
            type="checkbox"
            checked={filters.onlyWithFathom}
            onChange={(event) => onFilters({ ...filters, onlyWithFathom: event.target.checked })}
          />
          Solo con Fathom
        </label>
        <label className="filter-search">
          <span>Buscar</span>
          <input
            value={filters.query}
            onChange={(event) => onFilters({ ...filters, query: event.target.value })}
            placeholder="Nombre, email o teléfono"
          />
        </label>
      </div>
      <div className="lead-list">
        {rows.length === 0 ? <p className="empty">Sin llamadas con estos filtros.</p> : null}
        {rows.map((row) => (
          <details className="lead-card call-card" key={row.id}>
            <summary>
              <div className="lead-top">
                <div>
                  <div className="nm">{row.contactName}</div>
                  <div className="xs">
                    {formatIsoDayEs(row.callDate)} · {row.closerName} · {row.contactEmail ?? "sin email"} ·{" "}
                    {row.contactPhone ?? "sin teléfono"}
                  </div>
                </div>
                <div className="lead-actions">
                  <FunnelPill funnel={row.funnel} label={formatFunnelLabel(row.funnel)} />
                  <StatusBadge tone={priorityTone(row.priority)} label={priorityLabel(row.priority)} />
                  {row.hasFathom ? <StatusBadge tone="info" label="Fathom" /> : <StatusBadge tone="neutral" label="Sin Fathom" />}
                </div>
              </div>
            </summary>
            <div className="call-body">
              <p>
                <b>Objeción principal:</b> {row.mainObjection ?? "—"}
              </p>
              <p>
                <b>Ángulo de seguimiento:</b> {row.recommendedFollowup ?? "—"}
              </p>
              {row.fathomSummary ? (
                <details className="foot">
                  <summary>Resumen de Fathom</summary>
                  <p>{row.fathomSummary}</p>
                </details>
              ) : (
                <p className="xs">Sin resumen de Fathom.</p>
              )}
              <div className="lead-actions">
                {row.fathomUrl ? (
                  <a className="btn" href={row.fathomUrl} target="_blank" rel="noreferrer">
                    Abrir Fathom
                  </a>
                ) : null}
                <select
                  className="status-select"
                  value={row.followupStatus}
                  disabled={savingId === row.id}
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => onStatus(row, event.target.value)}
                >
                  {CALL_FOLLOWUP_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {callFollowupStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (readonly [string, string])[];
}) {
  return (
    <label className="filter-select">
      <span>{label}</span>
      <select className="sel" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
