import { Moon } from '../ui/art';
import '../styles/game.css';

export default function NotFound() {
  return (
    <main className="sky gone">
      <Moon phase={0.22} size={170} mood="dim" />
      <p className="kicker">404</p>
      <h1>The moon hasn’t risen over this page.</h1>
      <p>Maybe the path took a wrong turn at the mango tree. Let’s head back to the fire.</p>
      <a className="btn" href="/">
        Back to Moonlight
      </a>
    </main>
  );
}
