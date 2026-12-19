import { Injectable, inject, signal } from '@angular/core';
import { StorageService } from './storage.service';

export type TemaInterfaz = 'claro' | 'oscuro';

const CLAVE_MENU = 'pref_menu_plegado';
const CLAVE_TEMA = 'pref_tema';

/** Preferencias de interfaz del usuario (menú lateral y tema), guardadas en el navegador. */
@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  private readonly storage = inject(StorageService);

  readonly menuPlegado = signal(this.storage.getItem(CLAVE_MENU) === '1');
  readonly tema = signal<TemaInterfaz>(this.storage.getItem(CLAVE_TEMA) === 'oscuro' ? 'oscuro' : 'claro');

  constructor() {
    this.aplicarTema(this.tema());
  }

  fijarMenuPlegado(valor: boolean): void {
    this.menuPlegado.set(valor);
    this.storage.setItem(CLAVE_MENU, valor ? '1' : '0');
  }

  alternarMenu(): void {
    this.fijarMenuPlegado(!this.menuPlegado());
  }

  fijarTema(tema: TemaInterfaz): void {
    this.tema.set(tema);
    this.storage.setItem(CLAVE_TEMA, tema);
    this.aplicarTema(tema);
  }

  private aplicarTema(tema: TemaInterfaz): void {
    const raiz = document.documentElement;
    if (tema === 'oscuro') raiz.setAttribute('data-theme', 'dark');
    else raiz.removeAttribute('data-theme');
  }
}
