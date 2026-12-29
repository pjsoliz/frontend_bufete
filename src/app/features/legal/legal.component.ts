import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { EMPTY, catchError, switchMap } from 'rxjs';
import { DocumentoLegal, LegalService } from '../../core/services/legal.service';

/** Términos o política de privacidad. Pública: se lee antes de tener cuenta. */
@Component({
  standalone: true,
  selector: 'app-legal',
  imports: [DatePipe, RouterLink, LucideAngularModule],
  templateUrl: './legal.component.html',
  styleUrl: './legal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LegalComponent {
  private readonly legal = inject(LegalService);

  readonly documento = signal<DocumentoLegal | null>(null);
  readonly error = signal(false);

  constructor() {
    inject(ActivatedRoute).paramMap.pipe(
      switchMap(p => {
        this.documento.set(null);
        this.error.set(false);
        return this.legal.documento(p.get('documento') ?? '').pipe(catchError(() => { this.error.set(true); return EMPTY; }));
      }),
      takeUntilDestroyed()
    ).subscribe(d => this.documento.set(d));
  }
}
