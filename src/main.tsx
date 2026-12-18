import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/philosopher/700.css';
import './ui/style.css';
import './ui/theme-lumen.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
