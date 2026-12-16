# frontend_bufete: Angular 21

Angular 21 standalone · signals · OnPush · rutas lazy · builder `application` (esbuild) · lucide-angular · TypeScript 5.9 estricto. Consume la API de `../backend_bufete` (`environment.apiUrl`).
Reglas del espacio de trabajo, roles y política de modelos: `../CLAUDE.md`.

## Estructura
- `src/app/core/`: `services/` (un servicio HTTP por dominio + `storage.service.ts`), `guards/` (funcionales), `interceptors/`, `models/`.
- `src/app/features/<dominio>/<pantalla>/`: componentes por pantalla (p. ej. `casos/casos-list`, `caso-form`, `caso-detalle`).
- `src/app/layouts/`, `src/app/shared/` (iconos con `provideAppIcons()` en `shared/icons.ts`).
- `src/styles.css`: sistema de diseño global (tokens CSS y clases `.btn`, `.card`, `.badge`, `.form-control`, `.table`). Tema oscuro con `[data-theme="dark"]`.

## Skills
- `bufete-angular`: convenciones obligatorias de este proyecto (manda sobre las genéricas).
- `bufete-ui`: cómo pulir pantallas respetando el sistema de diseño existente.
- `angular-developer`: referencia oficial del equipo de Angular (consultar el archivo de `references/` que toque, no todos).
- Plugin `frontend-design`: ideas de pulido visual, siempre filtradas por `bufete-ui` (no cambiar paleta, tipografía ni estilo).

## Verificación (antes de cada commit)
1. `npx ng build` sin errores ni advertencias nuevas.
2. `node ../infra/audit-angular21.js` → 0 criterios OBLIGATORIOS incumplidos.
3. Pantallas tocadas: `npx ng serve` y recorrerlas en el navegador (consola sin errores en rojo, claro y oscuro, móvil y escritorio). Usar Playwright o el navegador integrado.
`ng test` (Karma) existe pero no hay pruebas mantenidas; no se usa como criterio por ahora.

## Despliegue (Vercel, desde `main`)
`main` tiene ajustes que esta rama no tiene; conservarlos al fusionar:
- `angular.json` → configuración `production` con `fileReplacements` (environment.ts → environment.prod.ts) y presupuestos ampliados. **Sin esto el build de producción usa la URL de desarrollo.**
- `environment.prod.ts` → `apiUrl` de Railway.
- `vercel.json` con el rewrite SPA a `/index.html`.

## Pendientes conocidos
- Quitar restos del rol `asistente_legal` (`core/services/auth.service.ts`, `usuarios.service.ts`, `features/dashboard/admin-dashboard`).
- Backlog del plan: `CommonModule` → imports individuales, `takeUntilDestroyed`, plantillas de más de 250 líneas, migrar a `@lucide/angular`, token en cookie `httpOnly`.
