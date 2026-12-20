import { useState } from "react";
import type { ContenidoSnapshot } from "../../application/contenido/dtos";
import type { ContenidoRepository } from "../../application/contenido/ports";
import {
  updateBotCreationStatus,
  updateFathomIdeaStatus,
} from "../../application/contenido/updateContenidoStatus";
import type {
  ContentBotCreation,
  ContentFathomIdea,
  ContenidoSubtab,
} from "../../domain/contenido/entities";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import { KpiCard } from "../shared/KpiCard";
import { SectionHead } from "../shared/SectionHead";
import { CalendarTab } from "./CalendarTab";
import { CreationsTab } from "./CreationsTab";
import { IdeasTab } from "./IdeasTab";
import { WinnersTab } from "./WinnersTab";
import { formatDateTimeEs } from "./format";

export const CONTENIDO_SUBTAB_ITEMS: { id: ContenidoSubtab; label: string }[] = [
  { id: "calendario", label: "Calendario y previsión" },
  { id: "ganadores", label: "Ganadores IG (Metricool)" },
  { id: "creaciones", label: "Creado por @CONTENIDO" },
  { id: "ideas", label: "Ideas desde Fathom" },
];

type Props = {
  snapshot: ContenidoSnapshot;
  subtab: ContenidoSubtab;
  repository: ContenidoRepository;
  onSnapshotChange: (snapshot: ContenidoSnapshot) => void;
};

export function ContenidoPage({ snapshot, subtab, repository, onSnapshotChange }: Props) {
  const [statusError, setStatusError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const summary = snapshot.summary;

  async function changeCreationStatus(row: ContentBotCreation, next: string) {
    const previous = snapshot;
    setStatusError(null);
    setSavingId(row.id);
    onSnapshotChange({
      ...snapshot,
      botCreations: snapshot.botCreations.map((item) =>
        item.id === row.id ? { ...item, status: next as ContentBotCreation["status"] } : item,
      ),
    });
    const result = await updateBotCreationStatus(repository, { id: row.id, from: row.status, to: next });
    setSavingId(null);
    if (!result.ok) {
      onSnapshotChange(previous);
      setStatusError(result.error.message);
    }
  }

  async function changeIdeaStatus(row: ContentFathomIdea, next: string) {
    const previous = snapshot;
    setStatusError(null);
    setSavingId(row.id);
    onSnapshotChange({
      ...snapshot,
      fathomIdeas: snapshot.fathomIdeas.map((item) =>
        item.id === row.id ? { ...item, status: next as ContentFathomIdea["status"] } : item,
      ),
    });
    const result = await updateFathomIdeaStatus(repository, { id: row.id, from: row.status, to: next });
    setSavingId(null);
    if (!result.ok) {
      onSnapshotChange(previous);
      setStatusError(result.error.message);
    }
  }

  return (
    <div className="fade">
      <SectionHead
        section="Contenido"
        number="04"
        eyebrow="Notion · Metricool · @CONTENIDO · Fathom"
        title={
          <>
            Calendario, ganadores e <em>ideas reales</em>
          </>
        }
        meta={
          summary.lastSyncedAt
            ? `Última sincronización · ${formatDateTimeEs(summary.lastSyncedAt)}`
            : "Previsión de grabación y pipeline de contenido"
        }
        area="Contenido"
      />

      <div className="kpis kpis-4-contenido">
        <KpiCard
          label="Piezas cargadas"
          value={formatNumberEs(summary.totalItemsLoaded)}
          subtitle={`${formatNumberEs(summary.upcomingItemsTotal)} próximas en calendario`}
        />
        <KpiCard
          label="Cobertura continua"
          value={formatNumberEs(summary.continuousDaysCovered)}
          subtitle="días con reels listos sin huecos"
          tone="teal"
        />
        <KpiCard
          label="Reels por grabar · 30 días"
          value={formatNumberEs(summary.reelsToRecordNext30d)}
          subtitle={`${formatNumberEs(summary.futureReelsMissing)} reels futuros sin material`}
          tone={summary.reelsToRecordNext30d > 0 ? "amber" : "teal"}
        />
        <KpiCard
          label="Carruseles en revisión"
          value={formatNumberEs(summary.carouselsPendingReview)}
          subtitle={`${formatNumberEs(snapshot.fathomIdeas.length)} ideas Fathom · ${formatNumberEs(snapshot.botCreations.length)} creaciones`}
        />
      </div>

      {statusError ? <div className="alert" style={{ marginTop: 16 }}>{statusError}</div> : null}

      {subtab === "calendario" ? <CalendarTab summary={summary} items={snapshot.calendarItems} /> : null}
      {subtab === "ganadores" ? <WinnersTab winners={snapshot.igWinners} /> : null}
      {subtab === "creaciones" ? (
        <CreationsTab
          creations={snapshot.botCreations}
          savingId={savingId}
          onStatus={(row, status) => void changeCreationStatus(row, status)}
        />
      ) : null}
      {subtab === "ideas" ? (
        <IdeasTab
          ideas={snapshot.fathomIdeas}
          savingId={savingId}
          onStatus={(row, status) => void changeIdeaStatus(row, status)}
        />
      ) : null}
    </div>
  );
}
