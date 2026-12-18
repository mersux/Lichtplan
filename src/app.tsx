import { useRoute } from './router';
import { Productions } from './screens/Productions';
import { Positions } from './screens/Positions';
import { PositionView } from './screens/PositionView';

export function App() {
  const r = useRoute();
  switch (r.name) {
    case 'productions': return <Productions />;
    case 'production': return <PositionView id={r.id} />;
    case 'positions': return <Positions id={r.id} />;
    default: return <div class="screen"><p class="muted">{r.name}</p></div>;
  }
}
