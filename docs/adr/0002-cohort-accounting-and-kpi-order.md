# ADR 0002 · Contabilidad por cohortes y orden de KPIs

## Estado

Aceptado · permanente para Control de caja y ventas

## Contexto

Hasta ahora el dashboard mezclaba dos lecturas distintas del dinero:

- **Facturado** de las ventas cerradas en el periodo.
- **Cash** según la fecha en la que el cobro entra en caja.

Cuando un cliente paga más tarde una venta que constaba como facturada y no recolectada, el cobro desaparecía del mes de la venta y solo aparecía como cash atrasado. Dirección no podía ver, en el mismo cuadro, cuánto de lo facturado ya se había cobrado ni cuánto de la caja del mes venía de ventas anteriores.

La migración `0003_cohort_accounting_rules.sql` (ya aplicada en el proyecto live) separa la **fecha de facturación** (`sale_date`, `sale_month_key`, `sale_week_code`) de la **fecha de cobro** (`payment_date`, `month_key`, `week_code`) y expone las vistas de cohorte.

## Decisión

### Norma contable de cohortes (permanente)

Si un cliente paga posteriormente una venta que constaba como facturada no recolectada:

1. Ese pago **pasa directamente a `Recolectado de lo facturado`** en el mes y la semana **donde se facturó la venta**. El pendiente de esa venta y del periodo de facturación se reduce.
2. Al mismo tiempo, ese pago aparece en **`Recibido de anteriores`** en el periodo **donde entra el dinero en caja**, porque la fecha de venta es anterior al rango seleccionado.

`Recolectado de lo facturado` nunca incluye cobros de ventas anteriores. `Recibido de anteriores` nunca se suma al ROAS del embudo.

El detalle de cada venta en `1. Cerrado` se lee de `v_cerrado_sales_cohort`: cobro acumulado de la cohorte, cobrado en meses posteriores, pendiente actualizado y fecha del último cobro.

### Orden obligatorio de tarjetas KPI

Las tarjetas principales se muestran siempre en grande y con el mismo protagonismo. `Facturado` es una tarjeta grande, nunca un subtítulo.

**`1. Cerrado` (mensual y semanal), de izquierda a derecha:**

1. Facturado
2. Recolectado de lo facturado
3. Recibido de anteriores

El pendiente de lo facturado queda como dato secundario bajo la fila o en la tabla.

**`2. VSL`, `3. Social Media Funnel`, `4. Webinar` y `5. Back-end` (mensual y semanal):**

1. Dinero invertido
2. Facturado
3. Recolectado de lo facturado
4. Recibido de anteriores
5. ROAS facturado (`facturado / inversión`, o `—` si la inversión es 0)
6. Cash Collected ROAS (`recolectado de lo facturado / inversión`, o `—` si la inversión es 0)

`6. CASH atrasado` y `7. Balance 100k` conservan su lógica: objetivo 100.000 USD/mes y 25.000 USD/semana, y cero doble conteo entre cash nuevo y cash atrasado. Los selectores de mes y de semana (`Mes completo`, `S1`, `S2`, `S3`, `S4`, `SF`) siguen filtrando estas vistas.

### Divisa de visualización

Un selector global `EUR` / `USD` (por defecto `EUR`, persistido en `localStorage`) cambia la divisa de las tarjetas KPI y de las tablas. Se usan los campos nativos `*_eur` / `*_usd` cuando existen. Los importes que solo vienen en una divisa se convierten con la tasa `fx_eur_usd` del mes, con fallback a `1,08`. Los ROAS son adimensionales y no cambian. En Balance 100k el objetivo permanece visible en USD y, si la vista está en EUR, también convertido.

## Consecuencias

- El frontend consume `v_cerrado_cohort_monthly`, `v_cerrado_cohort_weekly`, `v_funnel_cohort_monthly`, `v_funnel_cohort_weekly` y `v_cerrado_sales_cohort`.
- Las reglas de atribución, el orden de KPIs, el ROAS y la conversión de divisa viven en `src/domain`. La UI no consulta Supabase.
- Un cobro tardío actualiza a la vez la cohorte de la venta y la caja del mes de cobro, sin duplicar el importe dentro de un mismo KPI.
