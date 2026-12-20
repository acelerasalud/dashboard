import type { ClientStatusFilter, DeliveryClient } from "./entities";

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

export function clientSearchHaystack(client: DeliveryClient): string {
  return normalizeSearchText(
    [
      client.clientName,
      client.mentorName,
      client.mentorCode,
      client.program,
      client.slackChannelName ?? "",
      client.slackChannelId ?? "",
    ].join(" "),
  );
}

export function searchDeliveryClients(clients: readonly DeliveryClient[], query: string): DeliveryClient[] {
  const needle = normalizeSearchText(query);
  if (!needle) {
    return [];
  }
  return clients.filter((client) => clientSearchHaystack(client).includes(needle));
}

export function filterClientsByMentorAndStatus(
  clients: readonly DeliveryClient[],
  mentorCode: string,
  status: ClientStatusFilter,
): DeliveryClient[] {
  return clients.filter((client) => {
    if (client.mentorCode !== mentorCode) {
      return false;
    }
    if (status === "todos") {
      return true;
    }
    return client.deliveryStatus === status;
  });
}
