// [LAB5][Ex 0.1] App header + ThemeToggle
import { ThemeToggle } from './components/ThemeToggle.jsx';

export function App() {
  return (
    <>
      <header className="app-header">
        <h1>#JusticeForHimassTanVuu</h1>
        <p className="header-actions"><ThemeToggle /></p>
      </header>
      <main id="main" className="app-main">
        <p>Ex 0.1 — bấm nút để đổi theme, kiểm tra &lt;html data-theme&gt; trong DevTools.</p>
      </main>
    </>
  );
}