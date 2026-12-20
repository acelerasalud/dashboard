import { useMemo, useState } from "react";
import type { ContentIgWinner, IgWinnerTypeFilter } from "../../domain/contenido/entities";
import { filterIgWinners } from "../../domain/contenido/filters";
import { contentTypeLabel } from "../../domain/contenido/labels";
import { rankIgWinners } from "../../domain/contenido/winners";
import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import { formatDateTimeEs } from "./format";

type Props = {
  winners: readonly ContentIgWinner[];
};

export function WinnersTab({ winners }: Props) {
  const [type, setType] = useState<IgWinnerTypeFilter>("all");
  const ranked = useMemo(() => rankIgWinners(filterIgWinners(winners, type)), [winners, type]);

  return (
    <div className="card">
      <div className="ch">
        <div>
          <h3>Ganadores IG · @soyalexgarlo</h3>
          <div className="sub">Ranking por guardados + compartidos. Comentarios en segundo plano; likes y alcance discretos.</div>
        </div>
      </div>
      <div className="filter-pills">
        {(
          [
            ["all", "Todos"],
            ["reel", "Reels"],
            ["carrusel", "Carruseles"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} className={`wk ${type === id ? "on" : ""}`} type="button" onClick={() => setType(id)}>
            {label}
          </button>
        ))}
      </div>

      {winners.length === 0 ? (
        <div className="empty-panel">
          <span className="eyebrow">Metricool pendiente</span>
          <h3>La vista de ganadores ya está lista</h3>
          <p>
            Todavía no hay filas en <code>v_content_ig_winners</code>. En cuanto se sincronice Metricool, este ranking se
            poblará solo con reels y carruseles reales de @soyalexgarlo. No se muestran cifras de ejemplo.
          </p>
        </div>
      ) : ranked.length === 0 ? (
        <p className="empty">Sin piezas de este tipo en el ranking.</p>
      ) : (
        <div className="winner-list">
          {ranked.map((winner, index) => (
            <article className="winner-card" key={winner.id}>
              <div className="winner-rank">{index + 1}</div>
              {winner.thumbnailUrl ? (
                <img className="winner-thumb" src={winner.thumbnailUrl} alt="" />
              ) : (
                <div className="winner-thumb placeholder">{contentTypeLabel(winner.contentType)}</div>
              )}
              <div className="winner-body">
                <div className="lead-top">
                  <div>
                    <div className="nm">{winner.caption?.trim() || `${contentTypeLabel(winner.contentType)} sin caption`}</div>
                    <div className="xs">
                      {contentTypeLabel(winner.contentType)} · {formatDateTimeEs(winner.publishedAt)}
                    </div>
                  </div>
                  {winner.permalink ? (
                    <a className="btn" href={winner.permalink} target="_blank" rel="noreferrer">
                      Abrir Instagram
                    </a>
                  ) : null}
                </div>
                <div className="winner-core">
                  <div>
                    <span>Guardados</span>
                    <b>{formatNumberEs(winner.saves)}</b>
                  </div>
                  <div>
                    <span>Compartidos</span>
                    <b>{formatNumberEs(winner.shares)}</b>
                  </div>
                  <div className="secondary">
                    <span>Comentarios</span>
                    <b>{formatNumberEs(winner.comments)}</b>
                  </div>
                </div>
                <div className="winner-quiet">
                  Likes {formatNumberEs(winner.likes)} · Alcance {formatNumberEs(winner.reach)} · Impresiones{" "}
                  {formatNumberEs(winner.impressions)}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
