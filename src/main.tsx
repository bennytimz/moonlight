import { Component, StrictMode, Suspense, lazy, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';
import Landing from './pages/Landing';
import { Moon } from './ui/art';
import { navigate, usePath } from './lib/router';

const Screen = lazy(() => import('./pages/Screen'));
const Phone = lazy(() => import('./pages/Phone'));
const BookPage = lazy(() => import('./pages/Book'));
const Traditions = lazy(() => import('./pages/Traditions'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const NotFound = lazy(() => import('./pages/NotFound'));

function Loader() {
  return (
    <div className="sky page-loader">
      <Moon phase={0.3} size={96} />
    </div>
  );
}

/** On-theme error page: a broken chunk or render never leaves a blank screen. */
class Guard extends Component<{ children: ReactNode; path: string }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() {
    return { err: true };
  }
  componentDidUpdate(prev: { path: string }) {
    if (prev.path !== this.props.path && this.state.err) this.setState({ err: false });
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <main className="sky page-error">
        <Moon phase={0.5} size={150} mood="dim" />
        <p className="kicker">Something went wrong</p>
        <h1>A cloud passed over the moon.</h1>
        <p>Your seat is saved on this device. Reload and you’ll be right back at the table.</p>
        <button className="btn" onClick={() => location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}

function App() {
  const path = usePath();
  let page;
  let m: RegExpMatchArray | null;
  if (path === '/' || path === '') page = <Landing />;
  else if ((m = path.match(/^\/room\/([A-Za-z]{4})\/screen\/?$/))) page = <Screen code={m[1].toUpperCase()} />;
  else if ((m = path.match(/^\/room\/([A-Za-z]{4})\/?$/))) page = <Phone code={m[1].toUpperCase()} />;
  else if ((m = path.match(/^\/book\/([A-Za-z0-9]+)\/?$/))) page = <BookPage id={m[1]} />;
  else if (path === '/traditions') page = <Traditions />;
  else if (path === '/how-it-works') page = <HowItWorks />;
  else page = <NotFound />;
  useEffect(() => {
    if (path === '/traditions') document.title = 'The traditions behind Moonlight';
    else if (path === '/how-it-works') document.title = 'How Moonlight works — Netlify Server';
    else if (path === '/') document.title = 'Moonlight — the game that makes your family tell its stories';
  }, [path]);
  return (
    <Guard path={path}>
      <Suspense fallback={<Loader />}>{page}</Suspense>
    </Guard>
  );
}

// Internal links without full reloads.
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest?.('a');
  if (!a || a.target || a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/og/')) return;
  e.preventDefault();
  navigate(url.pathname + url.search);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
