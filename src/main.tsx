import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AuthProvider } from './context/AuthContext';
import { NpiliProvider } from './context/NpiliContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <NpiliProvider>
        <App />
      </NpiliProvider>
    </AuthProvider>
  </StrictMode>,
);
