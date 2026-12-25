import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './lib/install';
import { boot } from './lib/cloud';

boot();
navigator.storage?.persist?.().catch(() => {});
createRoot(document.getElementById('root')).render(<App />);
