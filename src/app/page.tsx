import ImageUploader from "./components/ImageUploader";
import ConversionFlow from "./components/ConversionFlow";
import { Brand, Icon } from "./components/Icon";

export default function Home() {
  return <div id="top" className="studio">
    <header className="wrap topbar">
      <Brand />
      <nav aria-label="Main navigation">
        <a href="#how-it-works">How it works</a>
        <a className="repo" href="https://github.com/shamikhan005/ImTeX" target="_blank" rel="noreferrer">
          <Icon name="github" size={16} /> GitHub <Icon name="external" size={13} />
        </a>
      </nav>
    </header>
    <main className="wrap">
      <ImageUploader />
      <ConversionFlow />
    </main>
    <footer className="wrap"><Brand /><a href="#top">Back to top <Icon name="external" size={14} /></a></footer>
  </div>;
}
