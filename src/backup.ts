// JSON export / import of all Habitree data.
import { store, CURRENT_VERSION } from './store';
import type { AppState } from './types';

export function exportData(): void {
  const state = store.get();
  const payload = {
    app: 'habitree',
    version: CURRENT_VERSION,
    exportedAt: new Date().toISOString(),
    data: state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `habitree-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ImportResult {
  ok: boolean;
  message: string;
}

export function importData(jsonText: string): ImportResult {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, message: 'That file isn’t valid JSON.' };
  }

  // Accept either the wrapped export format or a raw AppState.
  const data: AppState = parsed.data && parsed.app === 'habitree' ? parsed.data : parsed;

  if (!data || !Array.isArray(data.habits) || typeof data.logs !== 'object') {
    return { ok: false, message: 'This doesn’t look like a Habitree backup.' };
  }

  try {
    store.replaceAll(data);
    return {
      ok: true,
      message: `Imported ${data.habits.length} habit${data.habits.length === 1 ? '' : 's'}.`
    };
  } catch (e) {
    return { ok: false, message: 'Import failed while saving.' };
  }
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}
