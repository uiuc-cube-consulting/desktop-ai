import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { TooltipProvider } from './components/ui/tooltip';
import { installTruncationTitles } from './lib/truncationTitles';
import './index.css';

const root = createRoot(document.getElementById('root')!);
installTruncationTitles();

// Dev-only UI gallery at /dev/ui (or #/dev/ui). `import.meta.env.DEV` is false in builds,
// so the gallery and its import are removed from release bundles.
const wantsGallery = () => location.pathname === '/dev/ui' || location.hash === '#/dev/ui';

if (import.meta.env.DEV && wantsGallery()) {
  void import('./dev/UiGallery').then(({ UiGallery }) =>
    root.render(
      <StrictMode>
        <TooltipProvider>
          <UiGallery />
        </TooltipProvider>
      </StrictMode>,
    ),
  );
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
