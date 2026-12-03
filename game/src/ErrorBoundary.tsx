import React from 'react';
import { TriangleAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Ловит ошибки рендера, чтобы одна упавшая секция НЕ роняла всё приложение
 * (раньше это «выкидывало из приложения» — белый экран). Показываем понятный
 * экран с текстом ошибки (для диагностики) и кнопкой «Обновить».
 */
export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? error.message : String(error);
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown) {
    // Лог в консоль — виден в отладке Telegram WebApp.
    // eslint-disable-next-line no-console
    console.error('UI crash caught by ErrorBoundary:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div style={{
        minHeight: '80vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 14,
        padding: '24px', textAlign: 'center',
      }}>
        <TriangleAlert size={40} aria-hidden="true" />
        <div style={{ fontWeight: 800, fontSize: 18 }}>Что-то пошло не так</div>
        <div style={{ fontSize: 13, color: 'var(--text2)', maxWidth: 320 }}>
          Экран не удалось открыть. Попробуй обновить — если повторится, покажи
          этот текст администратору:
        </div>
        <div style={{
          fontSize: 12, color: 'var(--red)', background: 'var(--surface2)',
          border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px',
          maxWidth: 320, wordBreak: 'break-word',
        }}>
          {this.state.message || 'Неизвестная ошибка'}
        </div>
        <button
          onClick={() => { this.setState({ hasError: false, message: '' }); window.location.reload(); }}
          style={{
            marginTop: 4, padding: '10px 22px', borderRadius: 11, border: 'none',
            background: 'var(--cyan)', color: '#000', fontWeight: 800, cursor: 'pointer',
          }}
        >
          Обновить
        </button>
      </div>
    );
  }
}
