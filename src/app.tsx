import { useRoute } from './router';
import { Productions } from './screens/Productions';
import { Positions } from './screens/Positions';
import { PositionView } from './screens/PositionView';
import { FixtureEdit } from './screens/FixtureEdit';
import { BulkCreate } from './screens/BulkCreate';
import { Types } from './screens/Types';
import { Data } from './screens/Data';
import { Print } from './screens/Print';

export function App() {
  const r = useRoute();
  switch (r.name) {
    case 'productions': return <Productions />;
    case 'production': return <PositionView id={r.id} />;
    case 'positions': return <Positions id={r.id} />;
    case 'fixture': return <FixtureEdit key={r.fixtureId} id={r.id} fixtureId={r.fixtureId} positionId={r.positionId} />;
    case 'bulk': return <BulkCreate id={r.id} positionId={r.positionId} />;
    case 'types': return <Types />;
    case 'data': return <Data />;
    case 'print': return <Print id={r.id} />;
  }
}
