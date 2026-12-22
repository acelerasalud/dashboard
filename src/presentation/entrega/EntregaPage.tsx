import { useEffect, useState } from "react";
import type { EntregaSnapshot } from "../../application/entrega/dtos";
import { loadEntregaClientDetail } from "../../application/entrega/loadEntrega";
import type { EntregaRepository } from "../../application/entrega/ports";
import { updateDeliveryAlertStatus } from "../../application/entrega/updateAlertStatus";
import type {
  AlertStatus,
  DeliveryAlert,
  DeliveryClient,
  DeliveryClientDetail,
  EntregaSubtab,
} from "../../domain/entrega/entities";
import { computeDeliverySummary, computeMentorSummaries } from "../../domain/entrega/metrics";
import { AlertsTab } from "./AlertsTab";
import { ClientFile } from "./ClientFile";
import { EscalaLegend } from "./ClientName";
import { ClientSearch } from "./ClientSearch";
import { GlobalTab } from "./GlobalTab";
import { MentorTab } from "./MentorTab";

export const ENTREGA_SUBTAB_ITEMS: { id: EntregaSubtab; label: string }[] = [
  { id: "global", label: "1. Visión global" },
  { id: "mentor", label: "2. Por mentor" },
  { id: "alertas", label: "3. Alertas" },
];

type Props = {
  snapshot: EntregaSnapshot;
  subtab: EntregaSubtab;
  repository: EntregaRepository;
  requestedBy: string;
  selectedClientId: string | null;
  selectedMentor: string;
  onSnapshotChange: (snapshot: EntregaSnapshot) => void;
  onOpenClient: (clientId: string, mentorCode?: string) => void;
  onCloseClient: () => void;
  onMentorChange: (mentorCode: string) => void;
};

export function EntregaPage({
  snapshot,
  subtab,
  repository,
  requestedBy,
  selectedClientId,
  selectedMentor,
  onSnapshotChange,
  onOpenClient,
  onCloseClient,
  onMentorChange,
}: Props) {
  const [detail, setDetail] = useState<DeliveryClientDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedClientId) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      setDetailLoading(true);
      setDetailError(null);
      const loaded = await loadEntregaClientDetail(repository, selectedClientId);
      if (cancelled) return;
      if (!loaded.ok) {
        setDetail(null);
        setDetailError(loaded.error.message);
      } else {
        setDetail(loaded.value);
      }
      setDetailLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [repository, selectedClientId]);

  function openClient(client: DeliveryClient) {
    onOpenClient(client.id, client.mentorCode);
  }

  async function changeAlertStatus(alert: DeliveryAlert, next: AlertStatus) {
    const previous = snapshot;
    setStatusError(null);
    setSavingId(alert.id);
    const nextAlerts = snapshot.alerts.map((item) => (item.id === alert.id ? { ...item, status: next } : item));
    onSnapshotChange({
      ...snapshot,
      alerts: nextAlerts,
      summary: computeDeliverySummary(snapshot.clients, nextAlerts, snapshot.summary.lastSyncedAt),
      mentors: computeMentorSummaries(snapshot.mentors, snapshot.clients, nextAlerts),
    });
    const result = await updateDeliveryAlertStatus(repository, { id: alert.id, from: alert.status, to: next });
    setSavingId(null);
    if (!result.ok) {
      onSnapshotChange(previous);
      setStatusError(result.error.message);
    }
  }

  return (
    <div>
      <div className="entrega-toolbar">
        <ClientSearch clients={snapshot.clients} onSelect={openClient} />
        <EscalaLegend />
      </div>

      {selectedClientId ? (
        detailLoading ? (
          <div className="state-card"><h1>Cargando ficha…</h1></div>
        ) : detailError ? (
          <div className="state-card">
            <h1>No se pudo abrir la ficha</h1>
            <p>{detailError}</p>
            <button className="btn" type="button" onClick={onCloseClient}>Volver</button>
          </div>
        ) : detail ? (
          <ClientFile
            detail={detail}
            requestedBy={requestedBy}
            repository={repository}
            onClose={onCloseClient}
            onDetailChange={setDetail}
          />
        ) : null
      ) : subtab === "global" ? (
        <GlobalTab snapshot={snapshot} />
      ) : subtab === "mentor" ? (
        <MentorTab
          snapshot={snapshot}
          selectedMentor={selectedMentor}
          onMentorChange={onMentorChange}
          onOpenClient={openClient}
        />
      ) : (
        <AlertsTab
          snapshot={snapshot}
          savingId={savingId}
          statusError={statusError}
          onOpenClient={(clientId) => onOpenClient(clientId)}
          onStatusChange={(alert, next) => void changeAlertStatus(alert, next)}
        />
      )}
    </div>
  );
}
