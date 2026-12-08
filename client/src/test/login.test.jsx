import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '../i18n';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';

vi.mock('../contexts/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../contexts/ToastContext', () => ({ useToast: () => ({ success: vi.fn() }) }));

import { useAuth } from '../contexts/AuthContext';

describe('Login', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuth.mockReturnValue({ user: null, loading: false, login: vi.fn() });
  });

  it('links to student registration', () => {
    render(
      <I18nProvider defaultLang="en">
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </I18nProvider>
    );

    expect(screen.getByRole('link', { name: 'Sign up as a student' })).toHaveAttribute('href', '/register');
  });

  it('creates a student account and redirects to login without signing in', async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockResolvedValue({});
    useAuth.mockReturnValue({ user: null, loading: false, register });

    render(
      <I18nProvider defaultLang="en">
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<p>Login page</p>} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    );

    await user.type(screen.getByLabelText(/Full name/), 'Alice Uwase');
    await user.type(screen.getByLabelText(/Email/), 'alice@example.com');
    await user.type(screen.getByLabelText('Password *'), 'Secret123');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(register).toHaveBeenCalledWith(expect.objectContaining({ role: 'student', email: 'alice@example.com' }));
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });
});
