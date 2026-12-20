# ADR 0003 · Llamadas, CAC y calendario de rango libre

## Estado

Aceptado · Control de caja y ventas

## Contexto

Dirección necesita leer, en el mismo periodo, cuántas llamadas de venta hubo, cuánto costó cada llamada y cuál fue el CAC, tanto en global como por embudo y por semana. El selector anterior de mes + semana (`S1`…`SF`) no permitía un rango libre ni cortes Lunes–Domingo independientes del mes de reporting.

La migración `0004_calls_cac_and_date_range.sql` ya está aplicada en el proyecto live. Expone `sales_calls`, `ad_spend_daily`, columnas de adquisición en las vistas de cohorte y tres RPCs de rango `[p_start, p_end]`.

## Decisión

### Criterio de llamada

Una llamada cuenta cuando `sales_calls.is_counted_call = true` y `call_date` cae dentro del rango seleccionado. El recuento global suma todos los embudos. El recuento por embudo filtra `vsl`, `social`, `webinar` o `backend`.

### Coste, CAC y relativos sobre 4.000 €

- **Coste por llamada** = `dinero_invertido_eur / llamadas_count`.
- **CAC** = `dinero_invertido_eur / cierres_count`.
- **Relativo** = `(importe / 4.000) × 100`, mostrado como `X,XX%` con el subtítulo «% sobre ticket de 4.000 €».

Si la inversión es 0 (Back-end) o el divisor es 0, el KPI y la celda muestran `—`. Los importes monetarios siguen el selector `EUR` / `USD`. Los porcentajes relativos y los ROAS no cambian con la divisa.

En `1. Cerrado` las tres tarjetas grandes siguen siendo Facturado → Recolectado de lo facturado → Recibido de anteriores. Debajo aparece la fila **Llamadas y adquisición global**. En cada embudo las seis tarjetas grandes se mantienen y debajo aparece **Llamadas y CAC del embudo**.

### Calendario Lunes–Domingo y RPCs de rango libre

El selector de mes y los botones de semana se sustituyen por un calendario Lunes–Domingo (`L M X J V S D`) con rango libre. Junto al mes visible se generan:

- `Mes completo`
- `Semana 1` … `Semana N`, recortadas al mes, con Lunes–Domingo (ejemplo: `Semana 1 (1–6 dic)` en diciembre 2026).

Al cambiar el rango, el frontend llama:

1. `get_cerrado_cohort_range`
2. `get_funnel_cohort_range`
3. `get_funnel_calls_weekly`

y filtra las tablas de ventas, operaciones y cash atrasado por `[startDate, endDate]`. La UI no consulta Supabase: el caso de uso `loadCajaVentasRange` habla con el puerto del repositorio.

## Consecuencias

- Las reglas de fechas, presets semanales, coste por llamada, CAC y relativos viven en `src/domain`.
- Un rango que cruza meses (p. ej. 28 nov – 4 dic) recalcula KPIs, embudos y la tabla semanal de llamadas contra las RPCs, sin depender de `week_code`.
- El ticket de referencia de 4.000 € es una constante de dominio (`TICKET_EUR`) alineada con las RPCs.
