import { useState, useCallback } from "react";

const imageTag = __IMAGE_TAG__;
const repoUrl = __REPO_URL__;
const dockerCmd = `docker run -p 8080:8080 ghcr.io/kamkry-zz/curriculumv:${imageTag}`;

function Footer() {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(dockerCmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  }, []);

  return (
    <footer id="this-page" className="colophon">
      <div className="row">
        <h2>This page</h2>
        <div className="colophon-body">
          <p>
            Built by GitHub Actions, scanned with Trivy and SonarQube, synced to
            Kubernetes by Argo CD. Run the same image yourself:
          </p>
          <div className="docker">
            <code>{dockerCmd}</code>
            <button type="button" className="button" onClick={handleCopy}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="fine-print">
            <a href={repoUrl} target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
            <span>
              Sky:{" "}
              <a
                href="https://www.eso.org/public/images/eso0932a/"
                target="_blank"
                rel="noopener noreferrer"
              >
                ESO/S. Brunier
              </a>
              {", "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                CC BY 4.0
              </a>
              {", cropped and rotated"}
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
