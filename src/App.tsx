import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import ProjectsPage from "./pages/ProjectsPage";
import { Toast } from "./components/ui/Toast";

// Dead-code eliminated in production builds: the showcase and its chunk
// never ship. `import.meta.env.DEV` is statically replaced by Vite.
const ComponentShowcase = import.meta.env.DEV
  ? lazy(() => import("./pages/dev/ComponentShowcase"))
  : null;

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProjectsPage />} />

        {ComponentShowcase && (
          <Route
            path="/dev/components"
            element={
              <Suspense fallback={null}>
                <ComponentShowcase />
              </Suspense>
            }
          />
        )}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Toast />
    </BrowserRouter>
  );
}

export default App;
