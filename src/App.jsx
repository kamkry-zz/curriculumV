import { useCallback, useEffect, useRef, useState } from "react";
import CV from "./components/CV";
import Background from "./components/Background";
import Footer from "./components/Footer";
import { exportPDF, exportPNG, exportJPEG } from "./utils/export";
import { load } from "js-yaml";
import raw from "./data/resume.yaml?raw";
import photo from "./data/me.webp";
import photoLarge from "./data/me-large.webp";

const resume = load(raw);

function App() {
  const cvRef = useRef(null);
  const [exporting, setExporting] = useState(null);
  const [error, setError] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(globalThis.scrollY > 24);
    onScroll();
    globalThis.addEventListener("scroll", onScroll, { passive: true });
    return () => globalThis.removeEventListener("scroll", onScroll);
  }, []);

  const handleExport = useCallback(async (type) => {
    setError(null);
    const element = cvRef.current;
    if (!element) {
      setError("CV element not found — report this bug");
      return;
    }
    setExporting(type);
    try {
      switch (type) {
        case "pdf":
          await exportPDF(element);
          break;
        case "png":
          await exportPNG(element);
          break;
        case "jpeg":
          await exportJPEG(element);
          break;
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "Export failed");
    } finally {
      setExporting(null);
    }
  }, []);

  return (
    <div className="page">
      <Background />

      <div className="toolbar" data-scrolled={scrolled}>
        <div className="toolbar-inner">
          <span className="toolbar-title">Curriculum Vitae</span>
          <a className="toolbar-version" href="#this-page">
            v{__IMAGE_TAG__}
          </a>
          <div className="toolbar-actions">
            {["pdf", "png", "jpeg"].map((type) => (
              <button
                key={type}
                type="button"
                aria-label={`Export ${type.toUpperCase()}`}
                disabled={exporting !== null}
                onClick={() => handleExport(type)}
                className={type === "pdf" ? "button button-primary" : "button"}
              >
                {type === "pdf" && <span className="wide-only">Export </span>}
                {type.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p role="alert" className="toolbar-error">
            {error}
          </p>
        )}
      </div>

      <CV ref={cvRef} data={resume} photo={photo} photoLarge={photoLarge} />
      <Footer />

      {exporting && (
        <output className="export-overlay">
          <div className="spinner" aria-hidden="true" />
          Generating {exporting.toUpperCase()}…
        </output>
      )}
    </div>
  );
}

export default App;
