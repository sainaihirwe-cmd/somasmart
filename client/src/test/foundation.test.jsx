import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { I18nProvider, translate, useI18n } from '../i18n';
import { ProtectedRoute } from '../components/common';
import { Pagination, ConfirmDialog, StatusBadge } from '../components/ui';
import { getErrorMessage } from '../services/api';
import { formatDate, daysUntil } from '../utils/format';

vi.mock('../contexts/AuthContext', () => ({ useAuth: vi.fn() }));
import { useAuth } from '../contexts/AuthContext';

function Probe() {
  const { t, setLang, lang } = useI18n();
  return <div><span data-testid="txt">{t('nav.login')}</span><span data-testid="lang">{lang}</span><button onClick={() => setLang('rw')}>rw</button></div>;
}

describe('i18n', () => {
  it('translates with fallback to English then key, and interpolates', () => {
    expect(translate('rw', 'nav.login')).toBe('Injira');
    expect(translate('rw', 'does.not.exist')).toBe('does.not.exist');
    expect(translate('rw', 'label.page', { page: 2, pages: 5 })).toContain('2');
  });
  it('switches language and persists the choice', async () => {
    localStorage.clear();
    render(<I18nProvider defaultLang="en"><Probe /></I18nProvider>);
    expect(screen.getByTestId('txt')).toHaveTextContent('Log in');
    await userEvent.click(screen.getByText('rw'));
    expect(screen.getByTestId('txt')).toHaveTextContent('Injira');
    expect(localStorage.getItem('somasmart_lang')).toBe('rw');
    expect(document.documentElement.lang).toBe('rw');
  });
});

describe('ProtectedRoute', () => {
  const tree = (roles) => (
    <I18nProvider defaultLang="en">
      <MemoryRouter initialEntries={['/secret']}>
        <Routes>
          <Route path="/login" element={<p>login page</p>} />
          <Route path="/secret" element={<ProtectedRoute roles={roles}><p>secret content</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>
  );
  it('redirects anonymous visitors to login', () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    render(tree());
    expect(screen.getByText('login page')).toBeInTheDocument();
  });
  it('blocks users with the wrong role', () => {
    useAuth.mockReturnValue({ user: { role: 'student' }, loading: false });
    render(tree(['admin']));
    expect(screen.queryByText('secret content')).not.toBeInTheDocument();
    expect(screen.getByText(/permission/i)).toBeInTheDocument();
  });
  it('allows the right role', () => {
    useAuth.mockReturnValue({ user: { role: 'admin' }, loading: false });
    render(tree(['admin']));
    expect(screen.getByText('secret content')).toBeInTheDocument();
  });
});

describe('ui + utils', () => {
  beforeEach(() => localStorage.clear());
  it('Pagination calls onPage and hides for a single page', async () => {
    const onPage = vi.fn();
    const { rerender, container } = render(<I18nProvider><Pagination meta={{ page: 1, pages: 3, total: 30 }} onPage={onPage} /></I18nProvider>);
    await userEvent.click(screen.getByLabelText('Next'));
    expect(onPage).toHaveBeenCalledWith(2);
    rerender(<I18nProvider><Pagination meta={{ page: 1, pages: 1, total: 3 }} onPage={onPage} /></I18nProvider>);
    expect(container).toBeEmptyDOMElement();
  });
  it('ConfirmDialog confirms and cancels', async () => {
    const onConfirm = vi.fn(); const onClose = vi.fn();
    render(<I18nProvider><ConfirmDialog open title="Delete?" message="Sure?" onConfirm={onConfirm} onClose={onClose} /></I18nProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
  it('StatusBadge renders readable text', () => {
    render(<StatusBadge status="preparing_documents" />);
    expect(screen.getByText('preparing documents')).toBeInTheDocument();
  });
  it('getErrorMessage handles network, validation and server errors', () => {
    expect(getErrorMessage({ response: undefined })).toMatch(/cannot reach/i);
    expect(getErrorMessage({ response: { data: { message: 'Nope' } } })).toBe('Nope');
    expect(getErrorMessage({ response: { data: { details: [{ field: 'email', message: 'bad' }] } } })).toBe('email: bad');
  });
  it('date helpers tolerate bad input', () => {
    expect(formatDate('garbage')).toBe('—');
    expect(daysUntil(new Date(Date.now() + 2 * 86400000 - 1000))).toBe(2);
  });
});
