import { Component, OnInit } from '@angular/core';
import { ITask } from "./ITask.interface";
import { AlertController, ToastController } from "@ionic/angular";
import { firstValueFrom } from 'rxjs';
import { TaskService } from './task.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {

  isToastOpen = false;
  tasks: ITask[] = [];
  loading = false;

  constructor(
    private _AlertController: AlertController,
    private _TaskService: TaskService,
    private _ToastController: ToastController
  ) { }

  async ngOnInit() {
    await this.loadTasks();
  }

  /** READ: carga las tareas desde MongoDB (a través de la API). */
  async loadTasks() {
    this.loading = true;
    try {
      this.tasks = await firstValueFrom(this._TaskService.getAll());
    } catch (err) {
      await this.showError('No se pudieron cargar las tareas', err);
    } finally {
      this.loading = false;
    }
  }

  async handleRefresh(event: any) {
    await this.loadTasks();
    event.target.complete();
  }

  /** Traduce el error HTTP a un motivo entendible. */
  private describeError(err: any): string {
    if (err?.status === 0) {
      return 'No hay comunicación con la API. ¿Está corriendo (npm start en /backend) y apiUrl es correcta?';
    }
    const msg = err?.error?.error || 'Error del servidor';
    const detail = err?.error?.detail;
    return detail ? `${msg}: ${detail}` : msg;
  }

  private async showError(message: string, err?: any) {
    if (err) console.error(message, err);
    const toast = await this._ToastController.create({
      message: err ? `${message}. ${this.describeError(err)}` : message,
      duration: 6000, position: 'top', color: 'danger', buttons: ['OK']
    });
    await toast.present();
  }
  getTotalTasks(): number {
    return this.tasks.length;
  }

  getCompletedTasks(): number {
    return this.tasks.filter(t => t.done).length;
  }

  getPendingTasks(): number {
    return this.tasks.filter(t => !t.done).length;
  }

  getProgress(): number {
    if (this.tasks.length === 0) return 0;
    return this.getCompletedTasks() / this.tasks.length;
  }
  async confirmDelete(task: ITask) {
    const alert = await this._AlertController.create({
      header: '¿Eliminar tarea?',
      message: `¿Estás seguro de que deseas borrar "${task.title}"?`,
      buttons: [
        {
          text: 'No, cancelar',
          role: 'cancel'
        },
        {
          text: 'Sí, eliminar',
          role: 'destructive',
          handler: async () => {
            try {
              await firstValueFrom(this._TaskService.delete(task.id));
              this.tasks = this.tasks.filter(t => t.id !== task.id);
            } catch (err) {
              await this.showError('No se pudo eliminar la tarea', err);
            }
          }
        }
      ]
    });

    await alert.present();
  }

  async open() {
    const alert = await this._AlertController.create({
      header: 'Nueva Tarea',
      inputs: [{ type: 'text', name: 'title', placeholder: '¿Qué vas a hacer hoy?' }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Agregar',
          handler: async (data) => {
            if (data.title.trim() === '') {
              this.isToastOpen = true;
              return false;
            }
            try {
              const created = await firstValueFrom(this._TaskService.create(data.title));
              this.tasks = [...this.tasks, created];
              return true;
            } catch (err) {
              await this.showError('No se pudo guardar la tarea', err);
              return false;
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async updateTask(task: ITask) {
    const alert = await this._AlertController.create({
      header: 'Editar Tarea',
      inputs: [{ type: 'text', name: 'title', value: task.title }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Guardar',
          handler: async (data) => {
            if (data.title.trim() === '') {
              return false;
            }
            try {
              const updated = await firstValueFrom(this._TaskService.update(task.id, { title: data.title }));
              task.title = updated.title;
              return true;
            } catch (err) {
              await this.showError('No se pudo actualizar la tarea', err);
              return false;
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async toggleDone(task: ITask, checked: boolean) {
    if (task.done === checked) return;
    const previous = task.done;
    task.done = checked;                      // se refleja al instante en pantalla
    this.tasks = [...this.tasks];
    try {
      await firstValueFrom(this._TaskService.update(task.id, { done: checked }));
    } catch (err) {
      task.done = previous;                   // si falla, se revierte
      this.tasks = [...this.tasks];
      await this.showError('No se pudo actualizar la tarea', err);
    }
  }

  setOpen(status: boolean) {
    this.isToastOpen = status;
  }
}
