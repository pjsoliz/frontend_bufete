import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.services';
import { AppIconsModule } from '../../../shared/icons.module';

@Component({
  standalone: true,
  selector: 'app-asistente-dashboard',
  imports: [CommonModule, RouterModule, AppIconsModule],
  templateUrl: './asistente-dashboard.component.html',
  styleUrls: ['./asistente-dashboard.component.css']
})
export class AsistenteDashboardComponent implements OnInit {
  private apiService = inject(ApiService);

  stats: any = null;
  loading = true;

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    setTimeout(() => {
      this.stats = {
        total_casos: 128,
        citas_hoy: 8,
        total_clientes: 95
      };
      this.loading = false;
    }, 1000);
  }
}
