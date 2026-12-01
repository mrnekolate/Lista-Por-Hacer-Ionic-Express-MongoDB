import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ITask } from './ITask.interface';

/** Cliente de la API REST: cada método es una operación del CRUD sobre MongoDB. */
@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly url = `${environment.apiUrl}/tasks`;

  constructor(private http: HttpClient) { }

  getAll(): Observable<ITask[]> {
    return this.http.get<ITask[]>(this.url);
  }

  create(title: string): Observable<ITask> {
    return this.http.post<ITask>(this.url, { title });
  }

  update(id: string, changes: Partial<Pick<ITask, 'title' | 'done'>>): Observable<ITask> {
    return this.http.put<ITask>(`${this.url}/${id}`, changes);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
