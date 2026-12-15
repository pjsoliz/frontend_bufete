import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';

interface DashboardStats {
  total_casos: number;
  citas_hoy: number;
  total_clientes: number;
}

@Component({
  standalone: true,
  selector: 'app-asistente-dashboard',
  imports: [CommonModule, RouterModule, LucideAngularModule],
  templateUrl: './asistente-dashboard.component.html',
  styleUrls: ['./asistente-dashboard.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AsistenteDashboardComponent implements OnInit {
  readonly stats = signal<DashboardStats | null>(null);
  readonly loading = signal(true);

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    setTimeout(() => {
      this.stats.set({
        total_casos: 128,
        citas_hoy: 8,
        total_clientes: 95
      });
      this.loading.set(false);
    }, 1000);
  }
}
