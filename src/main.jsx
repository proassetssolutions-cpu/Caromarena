import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cairo/arabic-500.css';
import '@fontsource/cairo/arabic-800.css';
import '@fontsource/cairo/latin-500.css';
import '@fontsource/cairo/latin-800.css';
import './styles.css';
import App from './ui/App.jsx';

createRoot(document.getElementById('root')).render(<App />);
