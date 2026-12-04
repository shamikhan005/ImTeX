import { Icon } from "./Icon";
import { RoutingDetails } from "./RoutingDetails";
import styles from "./ConversionFlow.module.css";

const paths = {
  straight: ["M0 50 H100"],
  fork: ["M0 50 C50 50 50 25 100 25", "M0 50 C50 50 50 75 100 75"],
  join: ["M0 25 C50 25 50 50 100 50", "M0 75 C50 75 50 50 100 50"],
};

const conversionRoutes = [
  { input: "Equations & pipe tables", engine: "ImTeX", detail: "Copies math-only input and renders supported tables on the server." },
  { input: "Mixed layouts & résumés", engine: "Groq", detail: "Formats the text around the original math. Also handles tables the local renderer skips." },
  { input: "General text", engine: "Pandoc or Groq", detail: "Tries Pandoc locally, then Groq if it fails. Vercel, AWS Lambda and Netlify use Groq directly." },
];

function Connection({ shape }: { shape: keyof typeof paths }) {
  const [primary, alternate] = paths[shape];
  return (
    <svg className={styles.wire} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <g>
        <path d={primary} />
        {alternate && <path className={styles.alternate} d={alternate} />}
        <path className={styles.packet} d={primary} pathLength="100" />
      </g>
    </svg>
  );
}

export default function ConversionFlow() {
  return (
    <section id="how-it-works" className={styles.workflow} aria-labelledby="workflow-title">
      <header className={styles.heading}>
        <h2 id="workflow-title">How it works</h2>
        <code>POST /api/convert</code>
      </header>
      <ol className={styles.flow} aria-label="Image to LaTeX request flow">
        <li>
          <div className={styles.node}>
            <h3><Icon name="image" size={17} />Image upload</h3>
            <p>The API sends the image bytes directly to Groq.</p>
          </div>
          <Connection shape="straight" />
        </li>
        <li>
          <div className={styles.node}>
            <h3><Icon name="scan" size={17} />Qwen vision</h3>
            <p>Reads the image into Markdown for structure detection.</p>
          </div>
          <Connection shape="fork" />
        </li>
        <li aria-label="Conversion routes">
          <div className={styles.routes}>
            <div><h3>Groq</h3><p>Type-specific prompts</p></div>
            <div><h3>Local conversion</h3><p>Math, pipe tables or Pandoc</p></div>
          </div>
          <Connection shape="join" />
        </li>
        <li>
          <div className={styles.node}>
            <h3><Icon name="code" size={17} />LaTeX source</h3>
            <p>The API returns the source and structure metadata as JSON.</p>
          </div>
        </li>
      </ol>
      <RoutingDetails>
        <dl className={styles.routeList}>
          {conversionRoutes.map(({ input, engine, detail }) => (
            <div key={input} className={styles.routeRow}>
              <dt>{input}</dt>
              <dd>
                <span className={styles.routeLine} aria-hidden="true" />
                <strong>{engine}</strong>
                <span className={styles.routeDetail}>{detail}</span>
              </dd>
            </div>
          ))}
        </dl>
      </RoutingDetails>
    </section>
  );
}
