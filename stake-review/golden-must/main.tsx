import { createRoot } from 'react-dom/client';
import SlotPlayer from '../../src/components/slots/SlotPlayer';

createRoot(document.getElementById('game')!).render(
  <SlotPlayer query={window.location.search} engineGame="golden-must" />,
);
