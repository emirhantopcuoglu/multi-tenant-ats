import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import App from '@/App';
import { ThemeProvider } from '@/app/theme/ThemeProvider';
import { AuthProvider } from '@/app/auth/AuthProvider';
import { ToastProvider } from '@/components/ui';
import { queryClient } from '@/lib/queryClient';
import '@/i18n';
import { z } from 'zod';
import '@fontsource-variable/red-hat-display';
import '@fontsource-variable/red-hat-text';
import '@/styles/index.css';

// The CSP forbids eval. Without this, zod probes with new Function() and every probe is a violation.
z.config({ jitless: true });

// A tab opened before a release asks for files that are gone; a reload picks up the new ones.
window.addEventListener('vite:preloadError', () => window.location.reload());

// Provider order: theme → query client → toasts → router → AuthProvider (needs the query client
// and the router).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <BrowserRouter>
            <AuthProvider>
              <App />
            </AuthProvider>
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
