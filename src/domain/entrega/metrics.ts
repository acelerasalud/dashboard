import type {
  DeliveryAlert,
  DeliveryClient,
  DeliveryGlobalSummary,
  DeliveryMentorSummary,
} from "./entities";

export function roundPct1(part: number, whole: number): number {
  if (whole <= 0) {
    return 0;
  }
  return Math.round((part / whole) * 1000) / 10;
}

export function isOpenAlert(alert: Pick<DeliveryAlert, "status">): boolean {
  return alert.status === "abierta" || alert.status === "en_curso";
}

export function computeDeliverySummary(
  clients: readonly DeliveryClient[],
  alerts: readonly DeliveryAlert[],
  lastSyncedAt: string | null = null,
): DeliveryGlobalSummary {
  const totalActiveClients = clients.length;
  const sinLanzarCount = clients.filter((client) => !client.hasLaunched).length;
  const launched = clients.filter((client) => client.hasLaunched);
  const enMercadoCount = launched.length;
  const vendiendoCount = launched.filter((client) => client.deliveryStatus === "vendiendo").length;
  const estancadoCount = launched.filter((client) => client.deliveryStatus === "estancado").length;
  const inactivoCount = launched.filter((client) => client.deliveryStatus === "inactivo").length;
  const openAlerts = alerts.filter(isOpenAlert);

  return {
    totalActiveClients,
    sinLanzarCount,
    sinLanzarPctTotal: roundPct1(sinLanzarCount, totalActiveClients),
    enMercadoCount,
    enMercadoPctTotal: roundPct1(enMercadoCount, totalActiveClients),
    vendiendoCount,
    vendiendoPctMercado: roundPct1(vendiendoCount, enMercadoCount),
    estancadoCount,
    estancadoPctMercado: roundPct1(estancadoCount, enMercadoCount),
    inactivoCount,
    inactivoPctMercado: roundPct1(inactivoCount, enMercadoCount),
    escalaCount: clients.filter((client) => client.program === "Escala").length,
    clientsWithSheetCount: clients.filter((client) => Boolean(client.driveSheetId)).length,
    totalSalesReported: clients.reduce((sum, client) => sum + client.salesReportedCount, 0),
    openAlertsCount: openAlerts.length,
    criticalAlertsCount: openAlerts.filter((alert) => alert.severity === "critica").length,
    highAlertsCount: openAlerts.filter((alert) => alert.severity === "alta").length,
    mediumAlertsCount: openAlerts.filter((alert) => alert.severity === "media").length,
    lastSyncedAt,
  };
}

export function computeMentorSummaries(
  mentors: readonly DeliveryMentorSummary[],
  clients: readonly DeliveryClient[],
  alerts: readonly DeliveryAlert[],
): DeliveryMentorSummary[] {
  return mentors
    .filter((mentor) => mentor.isActive)
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder || left.mentorName.localeCompare(right.mentorName, "es"))
    .map((mentor) => {
      const roster = clients.filter((client) => client.mentorCode === mentor.mentorCode);
      const launched = roster.filter((client) => client.hasLaunched);
      const openAlerts = alerts.filter((alert) => alert.mentorCode === mentor.mentorCode && isOpenAlert(alert));
      const vendiendoCount = launched.filter((client) => client.deliveryStatus === "vendiendo").length;
      const estancadoCount = launched.filter((client) => client.deliveryStatus === "estancado").length;
      const inactivoCount = launched.filter((client) => client.deliveryStatus === "inactivo").length;
      return {
        ...mentor,
        totalActiveClients: roster.length,
        sinLanzarCount: roster.filter((client) => !client.hasLaunched).length,
        enMercadoCount: launched.length,
        vendiendoCount,
        vendiendoPctMercado: roundPct1(vendiendoCount, launched.length),
        estancadoCount,
        estancadoPctMercado: roundPct1(estancadoCount, launched.length),
        inactivoCount,
        inactivoPctMercado: roundPct1(inactivoCount, launched.length),
        totalSalesReported: roster.reduce((sum, client) => sum + client.salesReportedCount, 0),
        openAlertsCount: openAlerts.length,
        criticalAlertsCount: openAlerts.filter((alert) => alert.severity === "critica").length,
      };
    });
}

export function stackedShare(count: number, total: number): number {
  if (total <= 0 || count <= 0) {
    return 0;
  }
  return (count / total) * 100;
}
