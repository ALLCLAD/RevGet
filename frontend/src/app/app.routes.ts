import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { adminGuard } from './core/auth/admin.guard';
import { PublicLayoutComponent } from './shared/ui/layouts/public-layout.component';
import { PrivateLayoutComponent } from './shared/ui/layouts/private-layout.component';
import { AdminLayoutComponent } from './features/backoffice/layout/admin-layout.component';

export const routes: Routes = [
  // Layout Public (Landing Page ScrewFast)
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
      },
      {
        path: 'login',
        loadComponent: () =>
          import('./features/auth/login.component').then((m) => m.LoginComponent)
      }
    ]
  },

  // Layout Privé Authentifié (Espace Étudiant REVGET)
  {
    path: '',
    component: PrivateLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent)
      },
      {
        path: 'courses',
        loadComponent: () =>
          import('./features/courses/courses.component').then((m) => m.CoursesComponent)
      },
      {
        path: 'courses/:id/generate',
        loadComponent: () =>
          import('./features/courses/pages/course-generate/course-generate.component').then((m) => m.CourseGenerateComponent)
      },
      {
        path: 'courses/:id/preview',
        loadComponent: () =>
          import('./features/courses/pages/quiz-preview/quiz-preview.component').then((m) => m.QuizPreviewComponent)
      },
      {
        path: 'quiz',
        loadComponent: () =>
          import('./features/courses/courses.component').then((m) => m.CoursesComponent)
      },
      {
        path: 'quiz/:id',
        loadComponent: () =>
          import('./features/qcm-player/qcm-player.component').then((m) => m.QcmPlayerComponent)
      },
      {
        path: 'sprint',
        redirectTo: 'courses',
        pathMatch: 'full'
      },
      {
        path: 'sprint/:id',
        loadComponent: () =>
          import('./features/qcm-player/qcm-player.component').then((m) => m.QcmPlayerComponent)
      }
    ]
  },

  // Session Back-Office Administration (Même cadre fixe, sidebar dédiée Admin)
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard, adminGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/backoffice/dashboard/admin-dashboard.component').then(
            (m) => m.AdminDashboardComponent
          )
      },
      {
        path: 'content',
        loadComponent: () =>
          import('./features/backoffice/content/admin-content.component').then(
            (m) => m.AdminContentComponent
          )
      },
      {
        path: 'members',
        loadComponent: () =>
          import('./features/backoffice/members/admin-members.component').then(
            (m) => m.AdminMembersComponent
          )
      }
    ]
  },

  // Fallback
  {
    path: '**',
    redirectTo: 'login'
  }
];
