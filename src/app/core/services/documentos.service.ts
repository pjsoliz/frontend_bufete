import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DocumentoResumen, DocumentoTexto, TipoDocumento } from '../models/documento.model';

@Injectable({ providedIn: 'root' })
export class DocumentosService {
  private http = inject(HttpClient);

  private url(casoId: string): string {
    return `${environment.apiUrl}/casos/${casoId}/documentos`;
  }

  listar(casoId: string): Observable<DocumentoResumen[]> {
    return this.http.get<DocumentoResumen[]>(this.url(casoId));
  }

  /** Devuelve los eventos HTTP para poder mostrar el progreso de subida. */
  subir(casoId: string, archivo: File, tipoDocumento: TipoDocumento): Observable<HttpEvent<DocumentoResumen>> {
    const formData = new FormData();
    formData.append('archivo', archivo);
    formData.append('tipoDocumento', tipoDocumento);
    return this.http.post<DocumentoResumen>(this.url(casoId), formData, {
      observe: 'events',
      reportProgress: true
    });
  }

  obtenerTexto(casoId: string, documentoId: string): Observable<DocumentoTexto> {
    return this.http.get<DocumentoTexto>(`${this.url(casoId)}/${documentoId}/texto`);
  }

  descargar(casoId: string, documentoId: string): Observable<Blob> {
    return this.http.get(`${this.url(casoId)}/${documentoId}/archivo`, { responseType: 'blob' });
  }

  eliminar(casoId: string, documentoId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.url(casoId)}/${documentoId}`);
  }
}
