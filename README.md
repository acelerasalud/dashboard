# Dashboard de Dirección EVO

Aplicación React + TypeScript + Vite para el control de caja y ventas, lista para Netlify y conectada a Supabase.

## Arranque local

```bash
cp .env.example .env
# Completa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev
```

## Calidad

```bash
npm run typecheck
npm test
npm run build
```

## Arquitectura

Ver `docs/adr/0001-arquitectura-dashboard-evo.md` y `docs/environment-manifest.md`.

Las migraciones ya aplicadas en el proyecto live están en `supabase/migrations/`.
