import { appEntries } from "./config/apps";
import InstallButton from "./InstallButton";

const appSymbols: Record<string, string> = {
  customer: "⌂",
  artisan: "✳",
  reels: "▶",
  advertising: "◈",
  admin: "⌘",
};

export default function App() {
  const publicApps = appEntries.filter((entry) => entry.id !== "admin");
  const adminApp = appEntries.find((entry) => entry.id === "admin");

  return (
    <main className="amal-home" dir="rtl">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="أمال، الرئيسية">
          <span className="wordmark-symbol">أ</span>
          <span className="wordmark-name">أمال</span>
        </a>
        <div className="header-center">
          <span className="header-orbit" />
          <span>منصة واحدة، مساحات متعددة</span>
        </div>
        <div className="header-actions">
          <InstallButton />
        {adminApp?.href ? (
          <a className="admin-link" href={adminApp.href}>
            <span className="admin-link-icon">⌘</span>
            <span>الإدارة</span>
          </a>
        ) : (
          <span className="admin-link admin-link-disabled" aria-disabled="true">
            <span className="admin-link-icon">⌘</span>
            <span>الإدارة</span>
          </span>
        )}
        </div>
      </header>

      <section className="discovery-layout" aria-label="اكتشف خدمات أمال">
        <section className="discover-apps" aria-labelledby="apps-heading">
          <div className="section-topline">
            <span className="section-kicker">مساحات أمال</span>
            <span className="section-count">01 — 04</span>
          </div>
          <div className="apps-intro">
            <div>
              <h1 id="apps-heading">كل ما تبحث عنه،<br /><span>في مكانه.</span></h1>
              <p>اختر مساحتك وابدأ رحلتك داخل أمال.</p>
            </div>
            <span className="intro-spark" aria-hidden="true">✳</span>
          </div>

          <nav className="app-grid" aria-label="التطبيقات المستقلة">
            {publicApps.map((entry, index) => {
              const content = (
                <>
                  <span className="app-card-top">
                    <span className="app-card-number">0{index + 1}</span>
                    <span className="app-card-arrow" aria-hidden="true">↗</span>
                  </span>
                  <span className={`app-card-icon icon-${entry.tone}`} aria-hidden="true">
                    {appSymbols[entry.id] ?? entry.mark}
                  </span>
                  <span className="app-card-copy">
                    <strong>{entry.title}</strong>
                    <small>{entry.description}</small>
                  </span>
                </>
              );

              return entry.href ? (
                <a className={`app-card card-${entry.tone}`} href={entry.href} key={entry.id}>
                  {content}
                </a>
              ) : (
                <div className={`app-card app-card-unavailable card-${entry.tone}`} aria-disabled="true" key={entry.id}>
                  {content}
                  <span className="coming-soon">قريباً</span>
                </div>
              );
            })}
          </nav>

          <div className="apps-footnote">
            <span className="footnote-line" />
            <span>كل تطبيق يعمل بشكل مستقل، وتجربتك تبدأ من هنا.</span>
          </div>
        </section>

        <section className="ad-space" aria-labelledby="ad-heading">
          <div className="ad-header">
            <div>
              <span className="section-kicker">مساحة العرض</span>
              <h2 id="ad-heading">اكتشف ما حولك.</h2>
            </div>
            <span className="ad-label"><i /> إعلانات ممولة</span>
          </div>

          <div className="ad-canvas">
            <div className="ad-art" aria-hidden="true">
              <div className="art-sun" />
              <div className="art-ring art-ring-one" />
              <div className="art-ring art-ring-two" />
              <div className="art-tile art-tile-one" />
              <div className="art-tile art-tile-two" />
              <div className="art-orb" />
              <span className="art-word">AMAL</span>
            </div>
            <div className="ad-copy">
              <span className="ad-overline">مساحة مخصصة للحملات</span>
              <h3>أفكار جديدة.<br /><em>فرص أقرب.</em></h3>
              <p>هنا تظهر الحملات الإعلانية الممولة بعد اعتمادها.</p>
            </div>
            <span className="ad-corner-mark" aria-hidden="true">أ</span>
            <span className="ad-index">01 / DISPLAY</span>
          </div>

          <div className="ad-bottom">
            <span>مساحة الإعلانات في أمال</span>
            <span className="ad-bottom-decoration"><i /><i /><i /></span>
          </div>
        </section>
      </section>

      <footer className="site-footer">
        <span className="footer-brand"><span>أ</span> أمال</span>
        <span>اكتشف خدمات أمال</span>
        <span className="footer-caption">AMAL CORE · DISCOVER</span>
      </footer>
    </main>
  );
}
