import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './motion/MotionApp';
import './motion/motion.css';
import ExhibitionApp from './exhibition/ExhibitionApp';
import './exhibition/exhibition.css';

const motion = new URLSearchParams(window.location.search).get('view') === 'motion';
document.title = motion ? 'AFTERIMAGE — 잔상' : 'SPACE — 전시 공간 계획';
createRoot(document.getElementById('root')!).render(<StrictMode>{motion ? <App /> : <ExhibitionApp />}</StrictMode>);
