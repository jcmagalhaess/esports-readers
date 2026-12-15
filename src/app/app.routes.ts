import { loadRemoteModule } from '@angular-architects/native-federation';
import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'valorant', pathMatch: 'full' },
  {
    path: 'valorant',
    loadChildren: () => loadRemoteModule('esr-valorant', './Valorant').then(m => m.routes),
  },
  // Jogos e seções ainda sem micro frontend publicado caem aqui em vez de virar clique morto.
  {
    path: '**',
    loadComponent: () => import('./core/coming-soon/coming-soon.component').then(m => m.ComingSoonComponent),
  },
];
