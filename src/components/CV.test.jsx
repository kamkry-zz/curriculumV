import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

vi.mock("../utils/gallery", () => ({
  resolvePhotos: vi.fn(() => []),
  placeholderPhotos: vi.fn(() => []),
}));

import { resolvePhotos } from "../utils/gallery";
import CV from "./CV.jsx";

const minimalData = {
  name: "Test User",
  title: "Engineer",
  skills: ["React", "Docker"],
  interests: ["Coding"],
};

const fullData = {
  ...minimalData,
  email: "test@example.com",
  phone: "+48 123 456 789",
  location: "Warsaw, PL",
  website: "example.com",
  github: "https://github.com/test",
  linkedin: "https://linkedin.com/in/test",
  patents: "https://patents.example.com",
  summary: "Seasoned engineer.",
  experience: [
    {
      title: "DevOps Engineer",
      company: "Acme",
      start: "2020",
      end: "2024",
      location: "Remote",
      highlights: ["Built CI/CD", "Ran Kubernetes"],
    },
  ],
  education: [{ degree: "MSc", school: "Tech University", year: "2019" }],
  languages: [{ language: "English", level: "C1" }],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderCV(props = {}) {
  return render(<CV data={minimalData} {...props} />);
}

const presenceCases = [
  ["name", "Test User"],
  ["title", "Engineer"],
  ["Skills section", "Skills"],
  ["Interests section", "Interests"],
  ["skill React", "React"],
  ["skill Docker", "Docker"],
  ["interest Coding", "Coding"],
  ["initials", "TU"],
];

describe("CV", () => {
  it.each(presenceCases)("renders %s", (_, text) => {
    renderCV();
    expect(screen.getByText(text)).toBeTruthy();
  });

  it("does not render optional sections when data is missing", () => {
    renderCV();
    expect(screen.queryByLabelText("Summary")).toBeNull();
    expect(screen.queryByText("Experience")).toBeNull();
    expect(screen.queryByText("Education")).toBeNull();
  });

  it("renders photo when provided", () => {
    renderCV({
      photo:
        "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==",
    });
    expect(screen.getByAltText("Test User")).toBeTruthy();
  });
});

describe("CV with full data", () => {
  it("renders all optional sections", () => {
    render(<CV data={fullData} />);
    expect(screen.getByLabelText("Summary")).toBeTruthy();
    expect(screen.getByText("Experience")).toBeTruthy();
    expect(screen.getByText("Education")).toBeTruthy();
    expect(screen.getByText("Languages")).toBeTruthy();
    expect(screen.getByText("Seasoned engineer.")).toBeTruthy();
  });

  it("renders experience details with highlights", () => {
    render(<CV data={fullData} />);
    expect(screen.getByText("DevOps Engineer")).toBeTruthy();
    expect(screen.getByText("Acme")).toBeTruthy();
    expect(screen.getByText("2020 – 2024")).toBeTruthy();
    expect(screen.getByText("Remote")).toBeTruthy();
    expect(screen.getByText("Built CI/CD")).toBeTruthy();
    expect(screen.getByText("Ran Kubernetes")).toBeTruthy();
  });

  it("renders education and languages", () => {
    render(<CV data={fullData} />);
    expect(screen.getByText("MSc")).toBeTruthy();
    expect(screen.getByText("Tech University")).toBeTruthy();
    expect(screen.getByText("2019")).toBeTruthy();
    expect(screen.getByText("English")).toBeTruthy();
  });

  it("renders contact links with correct hrefs", () => {
    render(<CV data={fullData} />);
    expect(screen.getByText("test@example.com").href).toBe(
      "mailto:test@example.com",
    );
    expect(screen.getByText("example.com").href).toBe("https://example.com/");
    expect(screen.getByText("github.com/test").href).toBe(
      "https://github.com/test",
    );
    expect(screen.getByText("linkedin.com/in/test").href).toBe(
      "https://linkedin.com/in/test",
    );
    expect(screen.getByText("Patents (EPO)").href).toBe(
      "https://patents.example.com/",
    );
    expect(screen.getByText("+48 123 456 789").href).toBe("tel:+48123456789");
    expect(screen.getByText("Warsaw, PL")).toBeTruthy();
  });

  it("marks every section as an export block", () => {
    const { container } = render(<CV data={fullData} />);
    expect(container.querySelectorAll("[data-export-block]")).toHaveLength(8);
    expect(screen.getByText("Experience").dataset.exportBlock).toBe(
      "keep-with-next",
    );
  });
});

describe("CV photo galleries", () => {
  it("shows no gallery for a job without photos", () => {
    render(<CV data={fullData} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a gallery for a job with photos", () => {
    vi.mocked(resolvePhotos).mockReturnValueOnce([
      { src: "/rack.webp", alt: "Rack", caption: "Rack" },
    ]);
    render(<CV data={fullData} />);
    expect(
      screen.getByRole("button", { name: "Open 1 photo from Acme" }),
    ).toBeTruthy();
  });
});
