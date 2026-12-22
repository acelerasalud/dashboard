import { useMemo, useState } from "react";
import type { DeliveryClient } from "../../domain/entrega/entities";
import { searchDeliveryClients } from "../../domain/entrega/search";
import { deliveryStatusLabel } from "../../domain/entrega/labels";
import { ClientName } from "./ClientName";

type Props = {
  clients: readonly DeliveryClient[];
  onSelect: (client: DeliveryClient) => void;
};

export function ClientSearch({ clients, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchDeliveryClients(clients, query).slice(0, 8), [clients, query]);
  const open = query.trim().length > 0;

  return (
    <div className="entrega-search">
      <label htmlFor="entrega-search-input">Buscar nutricionista</label>
      <input
        id="entrega-search-input"
        type="search"
        value={query}
        placeholder="Nombre, mentor, programa o canal de Slack"
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
      />
      {open ? (
        <div className="entrega-search-results" role="listbox">
          {results.length === 0 ? (
            <div className="empty">Sin coincidencias</div>
          ) : (
            results.map((client) => (
              <button
                key={client.id}
                type="button"
                className="entrega-search-item"
                onClick={() => {
                  onSelect(client);
                  setQuery("");
                }}
              >
                <ClientName as="b" name={client.clientName} program={client.program} />
                <span>
                  {client.mentorName} · {client.program} · {deliveryStatusLabel(client.deliveryStatus)}
                  {client.slackChannelName ? ` · #${client.slackChannelName}` : ""}
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
