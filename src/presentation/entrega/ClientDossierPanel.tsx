import type { ReactNode } from "react";
import {
  SIN_DATO_LABEL,
  dossierChartLabels,
  dossierChartPartialFlags,
  dossierChartValues,
  formatDossierMetric,
  type ClientDossier,
  type DossierBlock,
  type DossierLoadState,
} from "../../domain/entrega/dossier";
import { BarChart } from "../shared/BarChart";

type Props = {
  dossier: ClientDossier | null;
  dossierState: DossierLoadState;
  dossierError: string | null;
};

function Fold({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="dossier-fold" open={open}>
      <summary>{title}</summary>
      <div className="dossier-fold-body">{children}</div>
    </details>
  );
}

function BlockMessage({ block, empty }: { block: DossierBlock<unknown>; empty: string }) {
  if (block.status === "empty") {
    return <div className="empty">{empty}</div>;
  }
  if (block.status === "unexpected") {
    return <div className="empty">Este bloque tiene una forma inesperada y no se puede mostrar. El resto de la ficha sigue disponible.</div>;
  }
  return null;
}

function LongText({ value }: { value: string }) {
  return <p className="dossier-text">{value || SIN_DATO_LABEL}</p>;
}

function ExternalLink({ href, label }: { href: string | null; label: string }) {
  if (!href) {
    return null;
  }
  return (
    <a className="btn" href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  );
}

export function ClientDossierPanel({ dossier, dossierState, dossierError }: Props) {
  if (dossierState === "error") {
    return (
      <div className="card">
        <div className="ch">
          <div>
            <h3>Expediente</h3>
            <div className="sub">No se pudo leer el expediente</div>
          </div>
        </div>
        <div className="alert">{dossierError ?? "Error al leer el expediente."}</div>
      </div>
    );
  }

  if (dossierState === "missing" || !dossier) {
    return (
      <div className="card">
        <div className="ch">
          <div>
            <h3>Expediente</h3>
            <div className="sub">Propuesta, objetivos, métricas y plan de acción</div>
          </div>
        </div>
        <div className="empty">Este cliente todavía no tiene expediente cargado. El resto de la ficha se muestra igual.</div>
      </div>
    );
  }

  const metrics = dossier.metrics.status === "ok" ? dossier.metrics.value : null;
  const chartLabels = metrics ? dossierChartLabels(metrics.months) : [];
  const partialFlags = metrics ? dossierChartPartialFlags(metrics.months) : [];
  const chartSubtitle = (index: number) => (partialFlags[index] ? ["parcial"] : []);

  return (
    <div className="card dossier-card">
      <div className="ch">
        <div>
          <h3>Expediente</h3>
          <div className="sub">
            {dossier.schemaVersion ? `Versión ${dossier.schemaVersion}` : "Sin versión"}
            {dossier.generatedAt ? ` · Generado ${dossier.generatedAt}` : ""}
          </div>
        </div>
        <ExternalLink href={dossier.bookUrl} label="Abrir el Libro" />
      </div>

      <div className="chips">
        <span className="chip">
          Estado de cartera <b>{dossier.portfolioStatus}</b>
        </span>
      </div>

      <Fold title="Propuesta de entrada y objetivos" open>
        <h4>Propuesta de entrada</h4>
        <LongText value={dossier.entryProposal} />
        {dossier.goals.status !== "ok" ? (
          <BlockMessage block={dossier.goals} empty="No hay objetivos en el expediente." />
        ) : (
          <>
            <h4>Fuente de la propuesta</h4>
            <LongText value={dossier.goals.value.source} />
            <h4>Objetivos pactados</h4>
            {dossier.goals.value.objectives.length === 0 ? (
              <div className="empty">{SIN_DATO_LABEL}</div>
            ) : (
              <ul className="dossier-list">
                {dossier.goals.value.objectives.map((item, index) => (
                  <li key={`obj-${index}`}>{item}</li>
                ))}
              </ul>
            )}
            <h4>Garantía o condiciones</h4>
            <LongText value={dossier.goals.value.guarantee} />
          </>
        )}
      </Fold>

      <Fold title="Histórico y pilares">
        {dossier.history.status !== "ok" ? (
          <BlockMessage block={dossier.history} empty="No hay histórico ni pilares en el expediente." />
        ) : (
          <>
            <LongText value={dossier.history.value.summary} />
            {dossier.history.value.pillars.length === 0 ? (
              <div className="empty">No hay pilares registrados.</div>
            ) : (
              <ul className="dossier-pillars">
                {dossier.history.value.pillars.map((pillar) => (
                  <li key={pillar.key}>
                    <b>{pillar.label}</b>
                    <span className="dossier-status">Estado: {pillar.status}</span>
                    <LongText value={pillar.detail} />
                    {pillar.done ? <p className="dossier-text">Hecho: {pillar.done}</p> : null}
                    {pillar.notDone ? <p className="dossier-text">No hecho: {pillar.notDone}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Fold>

      <Fold title="Métricas y evolución mensual">
        {dossier.metrics.status !== "ok" ? (
          <BlockMessage block={dossier.metrics} empty="No hay métricas en el expediente." />
        ) : metrics && metrics.months.length === 0 ? (
          <div className="empty">No hay serie mensual para graficar.</div>
        ) : metrics ? (
          <>
            <div className="dossier-charts">
              <div>
                <h4>Inversión</h4>
                <BarChart
                  cats={chartLabels}
                  series={[{ name: "Inversión", color: "#38e0d0", values: dossierChartValues(metrics.months, "inversion") }]}
                  formatValue={(value) => formatDossierMetric(value, "eur")}
                  subtitle={chartSubtitle}
                />
              </div>
              <div>
                <h4>Seguidores</h4>
                <BarChart
                  cats={chartLabels}
                  series={[{ name: "Seguidores", color: "#78e8e0", values: dossierChartValues(metrics.months, "followers") }]}
                  subtitle={chartSubtitle}
                />
              </div>
              <div>
                <h4>Llamadas</h4>
                <BarChart
                  cats={chartLabels}
                  series={[{ name: "Llamadas", color: "#6f8fa6", values: dossierChartValues(metrics.months, "calls") }]}
                  subtitle={chartSubtitle}
                />
              </div>
              <div>
                <h4>Ventas</h4>
                <BarChart
                  cats={chartLabels}
                  series={[{ name: "Ventas", color: "#f5e06a", values: dossierChartValues(metrics.months, "sales") }]}
                  subtitle={chartSubtitle}
                />
              </div>
              {metrics.hasCacRelative ? (
                <div>
                  <h4>CAC relativo</h4>
                  <BarChart
                    cats={chartLabels}
                    series={[{ name: "CAC relativo", color: "#e0b040", values: dossierChartValues(metrics.months, "cacRelative") }]}
                    formatValue={(value) => formatDossierMetric(value, "pct")}
                    subtitle={chartSubtitle}
                  />
                </div>
              ) : null}
              {metrics.hasRevenue ? (
                <div>
                  <h4>Facturación</h4>
                  <BarChart
                    cats={chartLabels}
                    series={[{ name: "Facturación", color: "#2dd4bf", values: dossierChartValues(metrics.months, "revenue") }]}
                    formatValue={(value) => formatDossierMetric(value, "eur")}
                    subtitle={chartSubtitle}
                  />
                </div>
              ) : null}
            </div>
            <p className="xs">Los meses parciales se marcan como parcial. Un hueco en la gráfica es «Sin dato», no un cero.</p>
            {metrics.weeks.length === 0 ? (
              <div className="empty">No hay detalle semanal.</div>
            ) : (
              <div className="metrics-sheet">
                <table className="metrics-table dossier-week-table">
                  <thead>
                    <tr>
                      <th>Mes</th>
                      <th>Semana</th>
                      <th>Inversión</th>
                      <th>Seguidores</th>
                      <th>Llamadas</th>
                      <th>Ventas</th>
                      <th>CAC relativo</th>
                      <th>Facturación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.weeks.map((week, index) => (
                      <tr key={`${week.monthKey}-${week.weekLabel}-${index}`}>
                        <td>{week.monthLabel}</td>
                        <td>
                          <span className="nm">{week.weekLabel}</span>
                          {week.dates !== SIN_DATO_LABEL ? <span className="xs">{week.dates}</span> : null}
                          {week.note ? <span className="xs">{week.note}</span> : null}
                        </td>
                        <td>{formatDossierMetric(week.inversion, "eur")}</td>
                        <td>{formatDossierMetric(week.followers)}</td>
                        <td>{formatDossierMetric(week.calls)}</td>
                        <td>{formatDossierMetric(week.sales)}</td>
                        <td>{formatDossierMetric(week.cacRelative, "pct")}</td>
                        <td>{formatDossierMetric(week.revenue, "eur")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : null}
      </Fold>

      <Fold title="Debate con Claude">
        {dossier.debate.status !== "ok" ? (
          <BlockMessage block={dossier.debate} empty="No hay debate con Claude en el expediente." />
        ) : (
          <>
            <h4>Interpretación</h4>
            <LongText value={dossier.debate.value.interpretation} />
            <h4>Cuellos de botella</h4>
            {dossier.debate.value.bottlenecks.length === 0 ? (
              <div className="empty">{SIN_DATO_LABEL}</div>
            ) : (
              <ul className="dossier-list">
                {dossier.debate.value.bottlenecks.map((item) => (
                  <li key={item.id}>
                    <b>{item.title}</b>
                    {item.priority !== SIN_DATO_LABEL ? <span className="xs">Prioridad {item.priority}</span> : null}
                    <LongText value={item.explanation} />
                  </li>
                ))}
              </ul>
            )}
            <h4>Siguientes pasos</h4>
            {dossier.debate.value.nextSteps.length === 0 ? (
              <div className="empty">{SIN_DATO_LABEL}</div>
            ) : (
              <ul className="dossier-list">
                {dossier.debate.value.nextSteps.map((item, index) => (
                  <li key={`paso-${index}`}>{item}</li>
                ))}
              </ul>
            )}
            <ExternalLink href={dossier.debate.value.url} label="Abrir debate con Claude" />
          </>
        )}
      </Fold>

      <Fold title="Checklist de acciones">
        {dossier.checklist.status !== "ok" ? (
          <BlockMessage block={dossier.checklist} empty="No hay checklist en el expediente." />
        ) : dossier.checklist.value.length === 0 ? (
          <div className="empty">El checklist está vacío.</div>
        ) : (
          <div className="metrics-sheet">
            <table className="metrics-table dossier-week-table">
              <thead>
                <tr>
                  <th>Prioridad</th>
                  <th>Acción</th>
                  <th>Plazo</th>
                  <th>Métrica de éxito</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {dossier.checklist.value.map((item) => (
                  <tr key={item.id}>
                    <td>{item.priority}</td>
                    <td className="dossier-wrap">{item.action}</td>
                    <td className="dossier-wrap">{item.deadline}</td>
                    <td className="dossier-wrap">{item.successMetric}</td>
                    <td>{item.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Fold>

      <Fold title="Auditoría de Instagram y Meta">
        {dossier.igMetaAudit.status !== "ok" ? (
          <BlockMessage block={dossier.igMetaAudit} empty="No hay auditoría de Instagram/Meta." />
        ) : (
          <>
            <h4>Instagram</h4>
            <LongText value={dossier.igMetaAudit.value.instagramSummary} />
            <h4>Meta Ads</h4>
            <LongText value={dossier.igMetaAudit.value.metaAdsSummary} />
            <ExternalLink href={dossier.igMetaAudit.value.libraryUrl} label="Abrir biblioteca" />
            {dossier.igMetaAudit.value.verifiedCaptures.length > 0 ? (
              <>
                <h4>Capturas verificadas</h4>
                <ul className="dossier-list">
                  {dossier.igMetaAudit.value.verifiedCaptures.map((item, index) => (
                    <li key={`cap-${index}`}>{item}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        )}
      </Fold>

      <Fold title="Datos que faltan">
        {dossier.missingData.status !== "ok" ? (
          <BlockMessage block={dossier.missingData} empty="No hay lista de datos faltantes." />
        ) : dossier.missingData.value.length === 0 ? (
          <div className="empty">No hay datos faltantes registrados.</div>
        ) : (
          <ul className="dossier-list">
            {dossier.missingData.value.map((item, index) => (
              <li key={`falta-${index}`}>{item}</li>
            ))}
          </ul>
        )}
      </Fold>
    </div>
  );
}
