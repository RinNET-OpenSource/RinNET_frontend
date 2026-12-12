import { createStore } from '@/lib/store';

/** 等价旧版 toast-service.ts + message.service.ts */

export type ToastColor = 'danger' | 'warning' | 'success' | null;

export interface Toast {
  id: number;
  text: string;
  tone: ToastColor;
}

export const toastStore = createStore<Toast[]>([]);
let nextId = 1;

export function showToast(text: string, tone: ToastColor = null) {
  toastStore.set([...toastStore.get(), { id: nextId++, text, tone }]);
}

export function removeToast(toast: Toast) {
  toastStore.set(toastStore.get().filter((t) => t !== toast));
}

export function clearToasts() {
  toastStore.set([]);
}

export const notice = showToast;
