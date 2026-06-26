// Create / edit habit modal.
import { el, openModal, toast } from './dom';
import { store } from './store';
import { uid } from './habits';
import { canAddHabit, FREE_HABIT_LIMIT, isPro } from './pro';
import type { Habit, FrequencyType } from './types';
import { WEEKDAY_LABELS } from './dates';
import { showUpgrade } from './upgrade';

const EMOJIS = ['🌱', '💧', '🏃', '📖', '🧘', '💪', '🥗', '😴', '✍️', '🎸', '🧠', '☀️', '🚭', '💊', '🦷', '🧹', '💰', '📵', '🎨', '🙏'];
const COLORS = ['#2f9e63', '#e0b341', '#e8704a', '#7c5cff', '#1fb6c9', '#e86a9c', '#5aa9e6', '#9bbf3a', '#d9534f', '#34c97a'];

export function openHabitForm(existing?: Habit) {
  if (!existing && !canAddHabit()) {
    showUpgrade(`Free plan covers up to ${FREE_HABIT_LIMIT} habits. Go Pro for unlimited habits 🌳`);
    return;
  }

  const state = {
    name: existing?.name ?? '',
    emoji: existing?.emoji ?? '🌱',
    color: existing?.color ?? COLORS[0],
    freqType: (existing?.frequency.type ?? 'daily') as FrequencyType,
    timesPerWeek: existing?.frequency.timesPerWeek ?? 3,
    weekdays: existing?.frequency.weekdays ?? [1, 2, 3, 4, 5],
    targetCount: existing?.targetCount ?? 1,
    note: existing?.note ?? ''
  };

  const form = el('form', { class: 'habit-form', novalidate: true });

  // Name
  const nameInput = el('input', {
    type: 'text',
    id: 'hf-name',
    class: 'input',
    placeholder: 'e.g. Drink water',
    value: state.name,
    maxlength: 40,
    required: true,
    autocomplete: 'off'
  }) as HTMLInputElement;

  // Emoji picker
  const emojiGrid = el('div', { class: 'emoji-grid' });
  EMOJIS.forEach((e) => {
    const b = el('button', {
      type: 'button',
      class: 'emoji-opt' + (e === state.emoji ? ' selected' : ''),
      'aria-label': `Icon ${e}`,
      onclick: () => {
        state.emoji = e;
        emojiGrid.querySelectorAll('.emoji-opt').forEach((n) => n.classList.remove('selected'));
        b.classList.add('selected');
      }
    }, [e]);
    emojiGrid.appendChild(b);
  });

  // Color picker
  const colorRow = el('div', { class: 'color-row' });
  COLORS.forEach((c) => {
    const b = el('button', {
      type: 'button',
      class: 'color-opt' + (c === state.color ? ' selected' : ''),
      style: { background: c },
      'aria-label': `Color ${c}`,
      onclick: () => {
        state.color = c;
        colorRow.querySelectorAll('.color-opt').forEach((n) => n.classList.remove('selected'));
        b.classList.add('selected');
      }
    });
    colorRow.appendChild(b);
  });

  // Frequency
  const freqSelect = el('select', { id: 'hf-freq', class: 'input' }, [
    el('option', { value: 'daily' }, ['Every day']),
    el('option', { value: 'weekly' }, ['X times per week']),
    el('option', { value: 'weekdays' }, ['Specific weekdays'])
  ]) as HTMLSelectElement;
  freqSelect.value = state.freqType;

  // weekly count
  const weeklyWrap = el('div', { class: 'freq-detail' });
  const weeklyInput = el('input', {
    type: 'number', min: 1, max: 7, value: String(state.timesPerWeek), class: 'input input-sm', id: 'hf-times'
  }) as HTMLInputElement;
  weeklyWrap.appendChild(el('label', { class: 'inline-label', for: 'hf-times' }, ['Times per week']));
  weeklyWrap.appendChild(weeklyInput);

  // weekdays toggles
  const weekdaysWrap = el('div', { class: 'freq-detail' });
  const wdRow = el('div', { class: 'weekday-row', role: 'group', 'aria-label': 'Weekdays' });
  WEEKDAY_LABELS.forEach((lbl, i) => {
    const active = state.weekdays.includes(i);
    const b = el('button', {
      type: 'button',
      class: 'weekday-toggle' + (active ? ' active' : ''),
      'aria-pressed': String(active),
      onclick: () => {
        if (state.weekdays.includes(i)) state.weekdays = state.weekdays.filter((x) => x !== i);
        else state.weekdays = [...state.weekdays, i];
        const on = state.weekdays.includes(i);
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      }
    }, [lbl[0]]);
    wdRow.appendChild(b);
  });
  weekdaysWrap.appendChild(wdRow);

  function syncFreqUI() {
    weeklyWrap.style.display = state.freqType === 'weekly' ? '' : 'none';
    weekdaysWrap.style.display = state.freqType === 'weekdays' ? '' : 'none';
  }
  freqSelect.addEventListener('change', () => {
    state.freqType = freqSelect.value as FrequencyType;
    syncFreqUI();
  });

  // target count
  const targetInput = el('input', {
    type: 'number', min: 1, max: 99, value: String(state.targetCount), class: 'input input-sm', id: 'hf-target'
  }) as HTMLInputElement;

  // note
  const noteInput = el('textarea', {
    id: 'hf-note', class: 'input', rows: 2, placeholder: 'Optional note or motivation', maxlength: 160
  }) as HTMLTextAreaElement;
  noteInput.value = state.note;

  const field = (labelText: string, control: HTMLElement, forId?: string) =>
    el('div', { class: 'form-field' }, [
      el('label', { class: 'field-label', for: forId }, [labelText]),
      control
    ]);

  form.appendChild(field('Habit name', nameInput, 'hf-name'));
  form.appendChild(field('Icon', emojiGrid));
  form.appendChild(field('Color', colorRow));
  form.appendChild(field('Frequency', freqSelect, 'hf-freq'));
  form.appendChild(weeklyWrap);
  form.appendChild(weekdaysWrap);
  form.appendChild(field('Daily target count', targetInput, 'hf-target'));
  form.appendChild(field('Note', noteInput, 'hf-note'));
  syncFreqUI();

  const actions = el('div', { class: 'modal-actions' });
  const saveBtn = el('button', { type: 'submit', class: 'btn btn-primary' }, [existing ? 'Save changes' : 'Plant habit']);
  let deleteBtn: HTMLElement | null = null;
  if (existing) {
    deleteBtn = el('button', {
      type: 'button',
      class: 'btn btn-ghost btn-danger',
      onclick: () => {
        if (confirm(`Delete “${existing.name}”? This removes its history too.`)) {
          store.deleteHabit(existing.id);
          toast('Habit deleted', 'info');
          modal.close();
          window.dispatchEvent(new CustomEvent('habitree:refresh'));
        }
      }
    }, ['Delete']);
  }
  if (deleteBtn) actions.appendChild(deleteBtn);
  actions.appendChild(el('span', { style: { flex: '1' } }));
  actions.appendChild(saveBtn);
  form.appendChild(actions);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      toast('Please give your habit a name', 'error');
      nameInput.focus();
      return;
    }
    const times = Math.max(1, Math.min(7, Number(weeklyInput.value) || 3));
    const target = Math.max(1, Math.min(99, Number(targetInput.value) || 1));
    if (state.freqType === 'weekdays' && state.weekdays.length === 0) {
      toast('Pick at least one weekday', 'error');
      return;
    }

    const frequency = {
      type: state.freqType,
      ...(state.freqType === 'weekly' ? { timesPerWeek: times } : {}),
      ...(state.freqType === 'weekdays' ? { weekdays: [...state.weekdays].sort() } : {})
    };

    if (existing) {
      store.editHabit(existing.id, {
        name,
        emoji: state.emoji,
        color: state.color,
        frequency,
        targetCount: target,
        note: noteInput.value.trim()
      });
      toast('Habit updated', 'success');
    } else {
      const order = store.get().habits.length;
      const habit: Habit = {
        id: uid(),
        name,
        emoji: state.emoji,
        color: state.color,
        frequency,
        targetCount: target,
        note: noteInput.value.trim(),
        createdAt: new Date().toISOString(),
        order
      };
      store.addHabit(habit);
      toast('Habit planted 🌱', 'success');
    }
    modal.close();
    window.dispatchEvent(new CustomEvent('habitree:refresh'));
  });

  const modal = openModal(existing ? 'Edit habit' : 'New habit', form);
  setTimeout(() => nameInput.focus(), 50);
}
