import { createRoot } from 'react-dom/client';
import App from './App';
import { readShared } from './share';
import './global.scss';

const root = document.getElementById('root');
// A link from a mate carries their machine: read it first, so the page opens straight on it.
if (root) void readShared().then((shared) => createRoot(root).render(<App shared={shared} />));
