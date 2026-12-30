import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WorkspaceCanvas } from './workspace/WorkspaceCanvas';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorkspaceCanvas />
  </StrictMode>,
);
