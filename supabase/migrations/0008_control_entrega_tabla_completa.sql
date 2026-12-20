-- =============================================================================
-- 0008_control_entrega_tabla_completa.sql
-- Dashboard de Dirección EVO — Control de entrega: tabla completa de métricas
-- semana a semana y mes por mes con regla de ticket por defecto (500 €)
-- y semáforo de 4 colores (Protocolo 5 EVO: blue, green, yellow, red).
--
-- Referencia del esquema ya aplicado en el proyecto live lwjrvgvdtbvnvlgbknpu.
-- El frontend no reaplica esta migración.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Ticket del cliente en delivery_clients (si no se conoce, 500 € por defecto)
-- -----------------------------------------------------------------------------
ALTER TABLE public.delivery_clients
  ADD COLUMN IF NOT EXISTS ticket_eur numeric CHECK (ticket_eur IS NULL OR ticket_eur > 0),
  ADD COLUMN IF NOT EXISTS default_ticket_eur numeric NOT NULL DEFAULT 500 CHECK (default_ticket_eur > 0);

COMMENT ON COLUMN public.delivery_clients.ticket_eur IS
  'Ticket real conocido del servicio del nutricionista en EUR (NULL si no consta).';
COMMENT ON COLUMN public.delivery_clients.default_ticket_eur IS
  'Ticket por defecto en EUR (500 €) usado para CPLL relativo y CAC relativo cuando ticket_eur es NULL.';

-- -----------------------------------------------------------------------------
-- 2. Vista mensual agregada por cliente: public.v_delivery_client_monthly_metrics
--    SECURITY INVOKER, anon revocado, SELECT para authenticated.
--    Agrega delivery_client_weekly_metrics mes por mes (YYYY-MM) y recalcula
--    tasas ponderadas y semáforo de 4 colores según delivery_metric_benchmarks.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_delivery_client_monthly_metrics
WITH (security_invoker = true) AS
WITH base AS (
  SELECT
    m.client_id,
    to_char(date_trunc('month', m.week_start), 'YYYY-MM') AS month_key,
    date_trunc('month', m.week_start)::date AS month_start,
    COUNT(*)::int AS weeks_count,
    -- Ticket real si alguna semana del mes lo trajo no por defecto, o si consta en delivery_clients; si no, 500 €
    COALESCE(
      AVG(NULLIF((m.metrics->>'ticket_eur')::numeric, 0))
        FILTER (WHERE COALESCE((m.metrics->>'ticket_is_default')::boolean, true) = false),
      c.ticket_eur,
      c.default_ticket_eur,
      500::numeric
    ) AS raw_ticket_eur,
    (
      AVG(NULLIF((m.metrics->>'ticket_eur')::numeric, 0))
        FILTER (WHERE COALESCE((m.metrics->>'ticket_is_default')::boolean, true) = false) IS NULL
      AND c.ticket_eur IS NULL
    ) AS ticket_is_default,
    ROUND(COALESCE(SUM((m.metrics->>'inversion_eur')::numeric), 0), 2) AS inversion_eur,
    COALESCE(SUM((m.metrics->>'nuevos_seguidores')::numeric), 0)::int AS nuevos_seguidores,
    COALESCE(SUM((m.metrics->>'visitas_perfil')::numeric), 0)::int AS visitas_perfil,
    COALESCE(SUM((m.metrics->>'ofertas_llamada')::numeric), 0)::int AS ofertas_llamada,
    CASE
      WHEN COUNT(*) FILTER (WHERE m.metrics ? 'ofertas_aceptadas' AND m.metrics->>'ofertas_aceptadas' IS NOT NULL) > 0
      THEN COALESCE(SUM((m.metrics->>'ofertas_aceptadas')::numeric), 0)::int
      ELSE NULL
    END AS ofertas_aceptadas,
    COALESCE(SUM((m.metrics->>'llamadas')::numeric), 0)::int AS llamadas,
    COALESCE(SUM((m.metrics->>'ventas')::numeric), 0)::int AS ventas
  FROM public.delivery_client_weekly_metrics m
  JOIN public.delivery_clients c ON c.id = m.client_id
  GROUP BY
    m.client_id,
    date_trunc('month', m.week_start),
    c.ticket_eur,
    c.default_ticket_eur
),
calc AS (
  SELECT
    b.client_id,
    b.month_key,
    b.month_start,
    b.weeks_count,
    ROUND(b.raw_ticket_eur, 2) AS ticket_eur,
    b.ticket_is_default,
    b.inversion_eur,
    b.nuevos_seguidores,
    b.visitas_perfil,
    b.ofertas_llamada,
    b.ofertas_aceptadas,
    b.llamadas,
    b.ventas,
    CASE WHEN b.nuevos_seguidores > 0 AND b.inversion_eur > 0
      THEN ROUND(b.inversion_eur / b.nuevos_seguidores, 2)
      ELSE NULL END AS coste_seguidor,
    CASE WHEN b.visitas_perfil > 0 AND b.inversion_eur > 0
      THEN ROUND(b.inversion_eur / b.visitas_perfil, 2)
      ELSE NULL END AS coste_visitante,
    CASE WHEN b.visitas_perfil > 0
      THEN ROUND((b.nuevos_seguidores::numeric / b.visitas_perfil) * 100, 2)
      ELSE NULL END AS pct_visita_seguidor,
    CASE WHEN b.nuevos_seguidores > 0
      THEN ROUND((b.ofertas_llamada::numeric / b.nuevos_seguidores) * 100, 2)
      ELSE NULL END AS tasa_oferta,
    CASE WHEN b.ofertas_llamada > 0
      THEN ROUND((COALESCE(b.ofertas_aceptadas, b.llamadas)::numeric / b.ofertas_llamada) * 100, 2)
      ELSE NULL END AS tasa_aceptacion,
    CASE WHEN b.llamadas > 0
      THEN ROUND((b.ventas::numeric / b.llamadas) * 100, 2)
      ELSE NULL END AS tasa_cierre,
    CASE WHEN b.llamadas > 0 AND b.inversion_eur > 0
      THEN ROUND(b.inversion_eur / b.llamadas, 2)
      ELSE NULL END AS coste_llamada,
    CASE WHEN b.llamadas > 0 AND b.inversion_eur > 0 AND b.raw_ticket_eur > 0
      THEN ROUND(((b.inversion_eur / b.llamadas) / b.raw_ticket_eur) * 100, 2)
      ELSE NULL END AS cpll_relativo,
    CASE WHEN b.ventas > 0 AND b.inversion_eur > 0 AND b.raw_ticket_eur > 0
      THEN ROUND(((b.inversion_eur / b.ventas) / b.raw_ticket_eur) * 100, 2)
      ELSE NULL END AS cac_relativo
  FROM base b
),
scored AS (
  SELECT
    c.*,
    CASE
      WHEN c.coste_seguidor IS NULL THEN NULL
      WHEN c.coste_seguidor < b_cs.blue_limit THEN 'blue'
      WHEN c.coste_seguidor <= b_cs.green_limit THEN 'green'
      WHEN c.coste_seguidor <= b_cs.yellow_limit THEN 'yellow'
      ELSE 'red'
    END AS status_coste_seguidor,
    CASE
      WHEN c.pct_visita_seguidor IS NULL THEN NULL
      WHEN c.pct_visita_seguidor > b_pvs.blue_limit THEN 'blue'
      WHEN c.pct_visita_seguidor >= b_pvs.green_limit THEN 'green'
      WHEN c.pct_visita_seguidor >= b_pvs.yellow_limit THEN 'yellow'
      ELSE 'red'
    END AS status_pct_visita_seguidor,
    CASE
      WHEN c.tasa_oferta IS NULL THEN NULL
      WHEN c.tasa_oferta > b_to.blue_limit THEN 'blue'
      WHEN c.tasa_oferta >= b_to.green_limit THEN 'green'
      WHEN c.tasa_oferta >= b_to.yellow_limit THEN 'yellow'
      ELSE 'red'
    END AS status_tasa_oferta,
    CASE
      WHEN c.tasa_aceptacion IS NULL THEN NULL
      WHEN c.tasa_aceptacion > b_ta.blue_limit THEN 'blue'
      WHEN c.tasa_aceptacion >= b_ta.green_limit THEN 'green'
      WHEN c.tasa_aceptacion >= b_ta.yellow_limit THEN 'yellow'
      ELSE 'red'
    END AS status_tasa_aceptacion,
    CASE
      WHEN c.tasa_cierre IS NULL THEN NULL
      WHEN c.tasa_cierre > b_tc.blue_limit THEN 'blue'
      WHEN c.tasa_cierre >= b_tc.green_limit THEN 'green'
      WHEN c.tasa_cierre >= b_tc.yellow_limit THEN 'yellow'
      ELSE 'red'
    END AS status_tasa_cierre,
    CASE
      WHEN c.cpll_relativo IS NULL THEN NULL
      WHEN c.cpll_relativo < b_cpll.blue_limit THEN 'blue'
      WHEN c.cpll_relativo <= b_cpll.green_limit THEN 'green'
      WHEN c.cpll_relativo <= b_cpll.yellow_limit THEN 'yellow'
      ELSE 'red'
    END AS status_cpll_relativo,
    CASE
      WHEN c.cac_relativo IS NULL THEN NULL
      WHEN c.cac_relativo < b_cac.blue_limit THEN 'blue'
      WHEN c.cac_relativo <= b_cac.green_limit THEN 'green'
      WHEN c.cac_relativo <= b_cac.yellow_limit THEN 'yellow'
      ELSE 'red'
    END AS status_cac_relativo
  FROM calc c
  LEFT JOIN public.delivery_metric_benchmarks b_cs ON b_cs.metric_key = 'coste_seguidor'
  LEFT JOIN public.delivery_metric_benchmarks b_pvs ON b_pvs.metric_key = 'pct_visita_seguidor'
  LEFT JOIN public.delivery_metric_benchmarks b_to ON b_to.metric_key = 'tasa_oferta'
  LEFT JOIN public.delivery_metric_benchmarks b_ta ON b_ta.metric_key = 'tasa_aceptacion'
  LEFT JOIN public.delivery_metric_benchmarks b_tc ON b_tc.metric_key = 'tasa_cierre'
  LEFT JOIN public.delivery_metric_benchmarks b_cpll ON b_cpll.metric_key = 'cpll_relativo'
  LEFT JOIN public.delivery_metric_benchmarks b_cac ON b_cac.metric_key = 'cac_relativo'
)
SELECT
  client_id,
  month_key,
  month_start,
  weeks_count,
  ticket_eur,
  ticket_is_default,
  inversion_eur,
  nuevos_seguidores,
  coste_seguidor,
  visitas_perfil,
  coste_visitante,
  pct_visita_seguidor,
  ofertas_llamada,
  tasa_oferta,
  ofertas_aceptadas,
  tasa_aceptacion,
  llamadas,
  coste_llamada,
  cpll_relativo,
  ventas,
  tasa_cierre,
  cac_relativo,
  status_coste_seguidor,
  status_pct_visita_seguidor,
  status_tasa_oferta,
  status_tasa_aceptacion,
  status_tasa_cierre,
  status_cpll_relativo,
  status_cac_relativo,
  jsonb_build_object(
    'coste_seguidor', status_coste_seguidor,
    'pct_visita_seguidor', status_pct_visita_seguidor,
    'tasa_oferta', status_tasa_oferta,
    'tasa_aceptacion', status_tasa_aceptacion,
    'tasa_cierre', status_tasa_cierre,
    'cpll_relativo', status_cpll_relativo,
    'cac_relativo', status_cac_relativo
  ) AS statuses
FROM scored;

REVOKE ALL ON public.v_delivery_client_monthly_metrics FROM anon;
GRANT SELECT ON public.v_delivery_client_monthly_metrics TO authenticated;
