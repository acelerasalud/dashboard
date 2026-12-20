# Manifiesto de entorno · Dashboard de Dirección EVO

## Runtime

| Pieza | Valor |
| --- | --- |
| Node | 22.x |
| Package manager | npm |
| Framework | React 19 + TypeScript + Vite |
| Hosting | Netlify (`publish = dist`) |
| Datos / Auth | Supabase proyecto live `evo-dashboard-direccion` |

## Variables públicas (frontend)

Estas variables se inyectan en el build de Vite. No son secretos de servidor, pero tampoco se versionan valores reales.

| Variable | Uso |
| --- | --- |
| `VITE_SUPABASE_URL` | URL del proyecto Supabase (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`) o anon key legacy |

Copia `.env.example` a `.env` en local. En Netlify, configúralas en **Site configuration → Environment variables** y vuelve a desplegar: Vite las inlinea en el build.

## Variables prohibidas en el frontend

- `service_role`
- `sb_secret_…`
- Cualquier secreto de Stripe, Hotmart, Gmail o Nexus

La validación de arranque rechaza claves secretas y URLs inválidas.

## Comandos

```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

## Auth

1. El usuario entra con email + contraseña o Magic Link.
2. La app lee `dashboard_users` para el `auth.uid()`.
3. Roles permitidos: `ceo`, `direccion`.
4. El alta del CEO está cubierta por `0002_auth_allowlist_ceo.sql`.

## Redirect URLs de Supabase Auth

Añade en Authentication → URL configuration:

- `http://localhost:5173`
- La URL de producción y las Deploy Previews de Netlify
