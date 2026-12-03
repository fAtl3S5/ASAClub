import { useRef, useState, type FormEvent } from 'react';
import { Camera, Save } from 'lucide-react';
import HubSheet from './HubSheet';
import '../hm7-hub.css';
import { api, type UserProfile } from '../api/client';

async function preparePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Выберите фото JPG, PNG или WebP.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Фото должно быть меньше 8 МБ.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image(); image.src = url; await image.decode();
    const scale = Math.min(1, 720 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Обработка фото недоступна.');
    context.fillStyle = '#101728'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .88);
  } finally { URL.revokeObjectURL(url); }
}

type Form = { profile_name: string; team_name: string; position: string; sport_level: string; age: string; height: string; weight: string };
type Errors = Partial<Record<keyof Form, string>>;
const whole = (value: string) => /^\d+$/.test(value.trim());

/** The same limits the server keeps (routers/profile_ext.py), said in plain words next to the field. */
export function validatePlayer(form: Form): Errors {
  const errors: Errors = {};
  const name = form.profile_name.trim();
  if (!name) errors.profile_name = 'Напиши имя и фамилию.';
  else if (name.length < 2) errors.profile_name = 'Имя слишком короткое.';
  else if (name.length > 80) errors.profile_name = 'Не больше 80 букв.';
  if (form.age.trim() && (!whole(form.age) || +form.age < 1 || +form.age > 120)) errors.age = 'Возраст: целое число от 1 до 120.';
  if (form.height.trim() && (!whole(form.height) || +form.height < 100 || +form.height > 250)) errors.height = 'Рост: от 100 до 250 см.';
  const weight = Number(form.weight.replace(',', '.'));
  if (form.weight.trim() && (!Number.isFinite(weight) || weight < 20 || weight > 400)) errors.weight = 'Вес: от 20 до 400 кг.';
  if (form.team_name.trim().length > 120) errors.team_name = 'Не больше 120 букв.';
  return errors;
}

export default function PlayerEditor({ user, onClose, onSaved }: { user: UserProfile; onClose: () => void; onSaved: () => Promise<void> }) {
  const photoRequest = useRef(0);
  const [form, setForm] = useState<Form>({ profile_name: user.profile_name || '', team_name: user.team_name || '', position: user.position || '', sport_level: user.sport_level || '', age: String(user.age || ''), height: String(user.height || ''), weight: String(user.weight || '') });
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);
  const errors = validatePlayer(form);
  const invalid = Object.keys(errors).length > 0;
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || processing) return;
    setTouched(true);
    if (invalid) { setError('Проверь поля, отмеченные красным.'); return; }
    setBusy(true); setError('');
    try {
      if (photo) { await api.uploadPhoto(photo); setPhoto(null); }
      await api.editProfile({ ...form, profile_name: form.profile_name.trim(), team_name: form.team_name.trim(), age: form.age ? Number(form.age) : undefined, height: form.height ? Number(form.height) : undefined, weight: form.weight ? Number(form.weight.replace(',', '.')) : undefined });
      await onSaved(); onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить карточку');
      await onSaved();
    } finally { setBusy(false); }
  }
  function field(key: keyof Form, value: string) { setForm(current => ({ ...current, [key]: value })); }
  const hint = (key: keyof Form) => touched && errors[key] ? <em className="h7-field-error" role="alert">{errors[key]}</em> : null;
  const bad = (key: keyof Form) => (touched && errors[key] ? true : undefined);
  const current = photo || user.photo_id;
  return <HubSheet title="Моя карточка" kicker="Редактирование" onClose={onClose} busy={busy || processing} className="h7-editor">
    <form onSubmit={save} noValidate>
      <fieldset disabled={busy || processing}>
        <section className="h7-form-group">
          <h3>Фото</h3>
          <label className="h7-photo-input">
            <span className="h7-photo-thumb">{current ? <img src={current} alt="" /> : <Camera size={24} aria-hidden="true" />}</span>
            <span><b>{processing ? 'Обрабатываем фото…' : photo ? 'Новое фото выбрано' : current ? 'Сменить фото' : 'Добавить фото'}</b><small>JPG, PNG или WebP, до 8 МБ</small></span>
            <input aria-label="Фотография игрока" type="file" accept="image/jpeg,image/png,image/webp" onChange={async event => {
              const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
              const version = ++photoRequest.current; setProcessing(true); setError('');
              try { const value = await preparePhoto(file); if (photoRequest.current === version) setPhoto(value); }
              catch (reason) { if (photoRequest.current === version) setError(reason instanceof Error ? reason.message : 'Не удалось прочитать фото'); }
              finally { if (photoRequest.current === version) setProcessing(false); }
            }} />
          </label>
        </section>
        <section className="h7-form-group">
          <h3>О себе</h3>
          <label className="h7-field">Имя и фамилия<input value={form.profile_name} maxLength={80} required autoComplete="name" aria-invalid={bad('profile_name')} onChange={event => field('profile_name', event.target.value)} />{hint('profile_name')}</label>
          <div className="h7-field-row three">
            <label className="h7-field">Возраст<input inputMode="numeric" value={form.age} aria-invalid={bad('age')} onChange={event => field('age', event.target.value)} /></label>
            <label className="h7-field">Рост, см<input inputMode="numeric" value={form.height} aria-invalid={bad('height')} onChange={event => field('height', event.target.value)} /></label>
            <label className="h7-field">Вес, кг<input inputMode="decimal" value={form.weight} aria-invalid={bad('weight')} onChange={event => field('weight', event.target.value)} /></label>
          </div>
          {hint('age')}{hint('height')}{hint('weight')}
          <small className="h7-field-note">Возраст нужен для заметок о здоровье и для ASA AI.</small>
        </section>
        <section className="h7-form-group">
          <h3>Хоккей</h3>
          <label className="h7-field">Команда<input value={form.team_name} maxLength={120} aria-invalid={bad('team_name')} onChange={event => field('team_name', event.target.value)} />{hint('team_name')}</label>
          <div className="h7-field-row">{(['position', 'sport_level'] as const).map(key => {
            const options = key === 'position' ? ['Нападающий', 'Защитник', 'Вратарь', 'Тренер', 'Родитель'] : ['Юниор', 'Любитель', 'Полу-профессионал', 'Профессионал', 'Тренер', 'Родитель'];
            return <label className="h7-field" key={key}>{key === 'position' ? 'Позиция' : 'Уровень'}<select value={form[key]} onChange={event => field(key, event.target.value)}><option value="">Не указано</option>{form[key] && !options.includes(form[key]) && <option>{form[key]}</option>}{options.map(value => <option key={value}>{value}</option>)}</select></label>;
          })}</div>
        </section>
      </fieldset>
      {error && <p className="h7-error" role="alert">{error}</p>}
      <footer className="h7-form-foot">
        <button className="h7-btn line" type="button" disabled={busy || processing} onClick={onClose}>Отмена</button>
        <button className="h7-btn" type="submit" disabled={busy || processing}><Save size={18} aria-hidden="true" />{busy ? 'Сохраняем…' : 'Сохранить'}</button>
      </footer>
    </form>
  </HubSheet>;
}
