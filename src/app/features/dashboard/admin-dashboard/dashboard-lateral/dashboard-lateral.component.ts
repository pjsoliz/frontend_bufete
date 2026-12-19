import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';

export interface CitaProximaResumen {
  id: string;
  titulo: string;
  cliente: string;
  fecha: Date;
  hora: string;
  tipo: string;
  estado: string;
}

/** Columna lateral del Dashboard: agenda inmediata, acciones rápidas y personal del bufete. */
@Component({
  standalone: true,
  selector: 'app-dashboard-lateral',
  imports: [DatePipe, LucideAngularModule],
  templateUrl: './dashboard-lateral.component.html',
  styleUrl: './dashboard-lateral.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardLateralComponent {
  readonly citas = input.required<CitaProximaResumen[]>();
  readonly totalAbogados = input(0);
  readonly totalAdmins = input(0);
  readonly verCita = output<string>();
  readonly nuevaCita = output<void>();
  readonly navegar = output<string>();

  esHoy(fecha: Date): boolean {
    return new Date().toDateString() === fecha.toDateString();
  }
}
