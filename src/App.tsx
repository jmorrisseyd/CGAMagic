import { lazy, Suspense } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import { Home } from "./pages/Home";
import { PlayMenu } from "./pages/PlayMenu";

// Screens beyond the home page and play menu are downloaded when first
// opened, so the first visit only loads what the home page needs.
const EditorRouter = lazy(() =>
  import("./pages/EditorRouter").then((m) => ({ default: m.EditorRouter })),
);
const Worksheets = lazy(() =>
  import("./pages/Worksheets").then((m) => ({ default: m.Worksheets })),
);
const GamePage = lazy(() =>
  import("./games/GamePage").then((m) => ({ default: m.GamePage })),
);

/** Shown for the moment a screen takes to download. */
function Loading() {
  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-400">
      Loading…
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/edit/:setId" element={<EditorRouter />} />
          <Route path="/play/:setId" element={<PlayMenu />} />
          <Route path="/worksheets/:setId" element={<Worksheets />} />
          <Route path="/play/:setId/:gameId" element={<GamePage />} />
        </Routes>
      </Suspense>
    </HashRouter>
  );
}
