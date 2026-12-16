---
name: bufete-angular
description: Convenciones obligatorias del frontend Angular 21 del Bufete Genesis (standalone, signals, OnPush, control flow, inject, guards funcionales, sin any ni console). Úsala siempre que crees o modifiques componentes, servicios, rutas, guards o plantillas en frontend_bufete. Prevalece sobre las recomendaciones genéricas de angular-developer.
---

# Angular en el Bufete Genesis

Estas reglas son las que comprueba `node ../infra/audit-angular21.js`. OBLIGATORIO = el audit falla; RECOMENDADO = excepción solo justificada por escrito.

## Componentes
- OBLIGATORIO: standalone (sin `@NgModule`, sin `standalone: false`), `changeDetection: ChangeDetectionStrategy.OnPush`.
- OBLIGATORIO: `inject()` en vez de parámetros de constructor; `input()`, `output()`, `model()`, `viewChild()` en vez de decoradores.
- OBLIGATORIO: control flow `@if`, `@for`, `@switch` (nada de `*ngIf`/`*ngFor`).
- RECOMENDADO: `[class.x]`/`[style.x]` en vez de `ngClass`/`ngStyle`; `track` por id (no `$index` salvo listas estáticas); `host: {}` en vez de `@HostListener`; sin `CommonModule` (importar solo lo usado).
- Estado local con `signal()` y derivado con `computed()`. Nada de `detectChanges()`/`markForCheck()` manuales.
- Suscripciones: `toSignal()` o `takeUntilDestroyed()`. Sin `OnDestroy` + `Subscription` manual.
- Tamaño: `.ts` ≤ 300 líneas, plantilla ≤ 250 líneas; si crece, partir en componentes hijos.

## Estructura y nombres
- Pantalla nueva: `src/app/features/<dominio>/<pantalla>/<pantalla>.component.{ts,html,css}`. Ruta lazy con `loadComponent`/`loadChildren` en `app.routes.ts`.
- Servicio HTTP por dominio en `core/services/<dominio>.service.ts` usando `environment.apiUrl`. Tipos en `core/models/`.
- Guards e interceptores funcionales (`CanActivateFn`, `HttpInterceptorFn`). Roles con `role.guard.ts`: solo `admin` y `abogado`.
- `localStorage`/`sessionStorage` solo a través de `core/services/storage.service.ts`.
- Iconos: registrarlos en `shared/icons.ts` antes de usarlos en una plantilla.

## TypeScript
- OBLIGATORIO: sin `any` (también `as any`, `<any>`), sin `console.*`, sin `@ts-ignore`/`@ts-nocheck`/`@ts-expect-error`. Evitar `as unknown as`.
- Errores al usuario con `swal.service.ts`; nunca mostrar mensajes técnicos crudos.

## Formularios
- Mantener el tipo de formulario que ya usa la pantalla (reactivo o por plantilla). Signal Forms solo cuando el proyecto pase a Angular 22.
- Los campos y nombres deben coincidir con los DTO del backend; si falta uno, no inventarlo: avisar.

## Terminar
`npx ng build` + `node ../infra/audit-angular21.js` + recorrer la pantalla en el navegador. Informa lo que no pudiste comprobar.
