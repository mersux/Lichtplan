import { useRoute } from './router';

export function App() {
  const route = useRoute();
  return <main class="screen"><h1>Lichtplan</h1><p class="muted">{route.name}</p></main>;
}
