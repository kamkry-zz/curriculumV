import PropTypes from "prop-types";
import PhotoGallery from "./PhotoGallery";
import Portrait from "./Portrait";
import { placeholderPhotos, resolvePhotos } from "../utils/gallery";

const showPlaceholders = import.meta.env.MODE === "development";

/** "https://www.linkedin.com/in/someone/" → "linkedin.com/in/someone" */
const readableUrl = (url) =>
  url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

const initials = (name) =>
  name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const ExternalLink = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

function Contact({ data }) {
  return (
    <address className="contact">
      {data.email && <a href={`mailto:${data.email}`}>{data.email}</a>}
      {data.phone && (
        <a href={`tel:${data.phone.replaceAll(" ", "")}`}>{data.phone}</a>
      )}
      {data.location && <span>{data.location}</span>}
      {data.website && (
        <ExternalLink href={`https://${data.website}`}>
          {data.website}
        </ExternalLink>
      )}
      {data.github && (
        <ExternalLink href={data.github}>
          {readableUrl(data.github)}
        </ExternalLink>
      )}
      {data.linkedin && (
        <ExternalLink href={data.linkedin}>
          {readableUrl(data.linkedin)}
        </ExternalLink>
      )}
      {data.patents && (
        <ExternalLink href={data.patents}>Patents (EPO)</ExternalLink>
      )}
    </address>
  );
}

function Job({ job }) {
  let photos = resolvePhotos(job);
  if (photos.length === 0 && showPlaceholders) {
    photos = placeholderPhotos(job.company);
  }
  return (
    <article data-export-block className="job">
      <div className="job-meta">
        <span>
          {job.start} – {job.end}
        </span>
        {job.location && <span>{job.location}</span>}
      </div>
      <div className="job-body">
        <h3>
          {job.title}
          <span className="job-company">{job.company}</span>
        </h3>
        <ul>
          {job.highlights.map((highlight) => (
            <li key={highlight}>{highlight}</li>
          ))}
        </ul>
      </div>
      {photos.length > 0 && (
        <PhotoGallery photos={photos} label={job.company} />
      )}
    </article>
  );
}

const Section = ({ title, children }) => (
  <section data-export-block className="row">
    <h2>{title}</h2>
    {children}
  </section>
);

const TextList = ({ items }) => (
  <ul className="text-list">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

function CV({ data, photo, photoLarge = photo, ref }) {
  return (
    <main ref={ref} id="cv-content">
      <header data-export-block className="hero">
        <div className="hero-title">
          <h1>{data.name}</h1>
          <p>{data.title}</p>
        </div>
        <div className="hero-foot">
          <Contact data={data} />
          {photo ? (
            <Portrait src={photo} largeSrc={photoLarge} name={data.name} />
          ) : (
            <div className="portrait portrait-initials" aria-hidden="true">
              {initials(data.name)}
            </div>
          )}
        </div>
      </header>

      {data.summary && (
        <section data-export-block className="summary" aria-label="Summary">
          <p>{data.summary}</p>
        </section>
      )}

      {data.experience?.length > 0 && (
        <section>
          <h2 data-export-block="keep-with-next" className="section-title">
            Experience
          </h2>
          {data.experience.map((job) => (
            <Job key={`${job.company}-${job.start}`} job={job} />
          ))}
        </section>
      )}

      {data.education?.length > 0 && (
        <Section title="Education">
          <ul className="degrees">
            {data.education.map((edu) => (
              <li key={`${edu.degree}-${edu.school}`}>
                <div>
                  <strong>{edu.degree}</strong>
                  <span>{edu.school}</span>
                </div>
                <span className="degree-year">{edu.year}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {data.skills?.length > 0 && (
        <Section title="Skills">
          <TextList items={data.skills} />
        </Section>
      )}

      {data.languages?.length > 0 && (
        <Section title="Languages">
          <ul className="text-list">
            {data.languages.map((lang) => (
              <li key={lang.language}>
                <strong>{lang.language}</strong> {lang.level}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {data.interests?.length > 0 && (
        <Section title="Interests">
          <TextList items={data.interests} />
        </Section>
      )}
    </main>
  );
}

ExternalLink.propTypes = {
  href: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};
Contact.propTypes = { data: PropTypes.object.isRequired };
Job.propTypes = { job: PropTypes.object.isRequired };
Section.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};
TextList.propTypes = {
  items: PropTypes.arrayOf(PropTypes.string).isRequired,
};
CV.propTypes = {
  data: PropTypes.object.isRequired,
  photo: PropTypes.string,
  photoLarge: PropTypes.string,
  ref: PropTypes.oneOfType([
    PropTypes.func,
    PropTypes.shape({ current: PropTypes.any }),
  ]),
};

export default CV;
