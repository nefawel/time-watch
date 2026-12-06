import Link from "next/link";
import { modelLines } from "./models";

export default function ModelGallery() {
  return <section className="model-gallery salon" id="models" aria-label="Выбор модели часов">
    <div className="model-grid">
      {modelLines.map((model, index) => <Link className={`model-tile model-tile-${index + 1}`} href={`/collections/${model.slug}`} aria-label={`Коллекция ${model.name}`} key={model.slug}>
        <span className="model-tile-image"><img src={model.image} alt="" /></span>
      </Link>)}
    </div>
  </section>;
}
