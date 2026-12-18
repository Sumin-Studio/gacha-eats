import { createRoot } from 'react-dom/client';
import App from './App';
import { loadingAt } from './loading';
import { readShared } from './share';
import './global.scss';

const root = document.getElementById('root');
// The code is here: a third of the way.
loadingAt(0.3);
// A link from a mate carries their machine: read it first, so the page opens straight on it.
if (root) void readShared().then((shared) => createRoot(root).render(<App shared={shared} />));
