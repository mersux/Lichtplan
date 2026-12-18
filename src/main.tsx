import { render } from 'preact';
import { App } from './app';
import './styles.css';

void navigator.storage?.persist?.().catch(() => false);
render(<App />, document.getElementById('app')!);
