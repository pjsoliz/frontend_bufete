import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'auth',
    children: [
      {
        path: 'login', title: 'Iniciar sesión · Genesis Integrales',
        loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
      },
      {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
      }
    ]
  },
  {
    path: '',
    loadComponent: () => import('./layouts/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard', title: 'Dashboard · Genesis Integrales',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () => import('./features/dashboard/admin-dashboard/admin-dashboard.component').then(m => m.DashboardAdminComponent)
      },
      {
        path: 'desempeno', title: 'Desempeño · Genesis Integrales',
        canActivate: [roleGuard],
        data: { roles: ['admin', 'abogado'] },
        loadComponent: () => import('./features/desempeno/desempeno.component').then(m => m.DesempenoComponent)
      },
      {
        path: 'clientes', title: 'Clientes · Genesis Integrales',
        canActivate: [roleGuard],
        data: { roles: ['admin', 'abogado'] },
        children: [
          {
            path: '',
            loadComponent: () => import('./features/clientes/clientes-list/clientes-list.component').then(m => m.ClientesListComponent)
          },
          {
            path: 'nuevo',
            loadComponent: () => import('./features/clientes/cliente-form/cliente-form.component').then(m => m.ClienteFormComponent)
          },
          {
            path: 'editar/:id',
            loadComponent: () => import('./features/clientes/cliente-form/cliente-form.component').then(m => m.ClienteFormComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/clientes/cliente-detalle/cliente-detalle.component').then(m => m.ClienteDetalleComponent)
          }
        ]
      },
      {
        path: 'citas', title: 'Citas · Genesis Integrales',
        canActivate: [authGuard],
        children: [
          {
            path: '',
            loadComponent: () => import('./features/citas/citas-list/citas-list.component').then(m => m.CitasListComponent),
            canActivate: [roleGuard],
            data: { roles: ['admin', 'abogado'] }
          },
          {
            path: 'nueva',
            loadComponent: () => import('./features/citas/cita-form/cita-form.component').then(m => m.CitaFormComponent),
            canActivate: [roleGuard],
            data: { roles: ['admin', 'abogado'] }
          },
          {
            path: 'editar/:id',
            loadComponent: () => import('./features/citas/cita-form/cita-form.component').then(m => m.CitaFormComponent),
            canActivate: [roleGuard],
            data: { roles: ['admin', 'abogado'] }
          },
          {
            path: ':id',
            loadComponent: () => import('./features/citas/cita-detalle/cita-detalle.component').then(m => m.CitaDetalleComponent),
            canActivate: [roleGuard],
            data: { roles: ['admin', 'abogado'] }
          }
        ]
      },
      {
        path: 'casos', title: 'Casos · Genesis Integrales',
        canActivate: [roleGuard],
        data: { roles: ['admin', 'abogado'] },
        children: [
          {
            path: '',
            loadComponent: () => import('./features/casos/casos-list/casos-list.component').then(m => m.CasosListComponent)
          },
          {
            path: 'nuevo',
            loadComponent: () => import('./features/casos/caso-form/caso-form.component').then(m => m.CasoFormComponent)
          },
          {
            path: 'editar/:id',
            loadComponent: () => import('./features/casos/caso-form/caso-form.component').then(m => m.CasoFormComponent)
          },
          { path: 'admision', redirectTo: '/agente', pathMatch: 'full' },
          { path: 'admision/:id', redirectTo: '/agente', pathMatch: 'full' },
          {
            path: ':casoId/documentos/:documentoId/anonimizacion',
            loadComponent: () => import('./features/casos/anonimizacion-revision/anonimizacion-revision.component').then(m => m.AnonimizacionRevisionComponent)
          },
          {
            path: ':casoId/documentos/:documentoId/analisis',
            loadComponent: () => import('./features/casos/analisis-documento/analisis-documento.component').then(m => m.AnalisisDocumentoComponent)
          },
          {
            path: ':casoId/borradores/:borradorId',
            loadComponent: () => import('./features/casos/borrador-detalle/borrador-detalle.component').then(m => m.BorradorDetalleComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/casos/caso-detalle/caso-detalle.component').then(m => m.CasoDetalleComponent)
          }
        ]
      },
      {
        path: 'agente', title: 'Agente · Genesis Integrales',
        canActivate: [roleGuard],
        data: { roles: ['admin', 'abogado'] },
        loadComponent: () => import('./features/agente/agente-page/agente-page.component').then(m => m.AgentePageComponent)
      },
      {
        path: 'reportes', title: 'Analíticas · Genesis Integrales',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        children: [
          {
            path: '',
            loadComponent: () => import('./features/reportes/reportes-list/reportes-list.component').then(m => m.ReportesListComponent)
          }
        ]
      },
      {
        path: 'usuarios', title: 'Usuarios · Genesis Integrales',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        children: [
          {
            path: '',
            loadComponent: () => import('./features/usuarios/usuarios-list/usuarios-list.component').then(m => m.UsuariosListComponent)
          },
          {
            path: 'nuevo',
            loadComponent: () => import('./features/usuarios/usuario-form/usuario-form.component').then(m => m.UsuarioFormComponent)
          },
          {
            path: 'editar/:id',
            loadComponent: () => import('./features/usuarios/usuario-form/usuario-form.component').then(m => m.UsuarioFormComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/usuarios/usuario-detalle/usuario-detalle.component').then(m => m.UsuarioDetalleComponent)
          }
        ]
      },
      {
        path: 'configuracion', title: 'Configuración · Genesis Integrales',
        loadComponent: () => import('./features/configuracion/configuracion.component').then(m => m.ConfiguracionComponent),
        canActivate: [authGuard]
      },
      {
        path: 'ayuda', title: 'Centro de ayuda · Genesis Integrales',
        loadComponent: () => import('./features/ayuda/ayuda.component').then(m => m.AyudaComponent),
        canActivate: [authGuard]
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'auth/login'
  }
];
