import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PreferenciasService } from './core/services/preferencias.service';

@Component({
  standalone: true,
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  title = 'Genesis Integrales';
  constructor() {
    // Al inyectarlo se aplica el tema guardado desde el primer render.
    inject(PreferenciasService);
  }
}
