import styles from "./info-page.module.css";

export type InfoSection = {
  title: string;
  paragraphs: string[];
};

type InfoPageProps = {
  eyebrow: string;
  title: string;
  introduction: string;
  notice: string;
  sections: InfoSection[];
};

export function InfoPage({ eyebrow, title, introduction, notice, sections }: InfoPageProps) {
  return (
    <main className={`salon page-shell ${styles.page}`}>
      <p className={`overline ${styles.eyebrow}`}>{eyebrow}</p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.introduction}>{introduction}</p>
      <aside className={styles.notice} role="note">
        {notice}
      </aside>
      <div className={styles.sections}>
        {sections.map((section) => (
          <section className={styles.section} key={section.title}>
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={`${section.title}-${index}`}>{paragraph}</p>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
