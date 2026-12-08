import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../i18n';
import Login from '../pages/auth/Login';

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
});
