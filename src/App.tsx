import { GalleryPage } from "@/pages/GalleryPage";
import { ErrorBoundary } from "@/providers/ErrorBoundary";

export function App() {
  return (
    <ErrorBoundary>
      <GalleryPage />
    </ErrorBoundary>
  );
}

export default App;
