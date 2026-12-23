import { useEffect, useState } from "react";
import { api, authenticate, logout, restoreSession, type AmalSession } from "@amal/ui";

type Reel = {
  reel_id: string;
  publisher_id: string;
  publisher_type: string;
  media_asset_id: string;
  caption: string | null;
  published_at: number;
  like_count: number;
  view_count: number;
  comment_count: number;
};
type Comment = { id: string; user_id: string; body: string; created_at: number };
type LibraryReel = { id: string; caption: string | null; publication_state: string; distribution_state: string; created_at: number; is_free: number };

export default function App() {
  const [session, setSession] = useState<AmalSession | null>(null);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [feed, setFeed] = useState<Reel[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [active, setActive] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [tab, setTab] = useState<"feed" | "library">("feed");
  const [library, setLibrary] = useState<LibraryReel[]>([]);

  async function loadFeed() {
    try {
      const result = await api<{ items: Reel[] }>("/api/v1/reels/feed?limit=20");
      setFeed(result.items);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحميل الموجز");
    }
  }

  useEffect(() => {
    void loadFeed();
    void restoreSession().then((current) => {
      if (current) setSession(current);
    }).catch(() => undefined);
  }, []);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const current = await authenticate("/api/v1/accounts/login", { phone, password });
      setSession(current);
      setShowLogin(false);
      if (tab === "library") await loadLibrary(current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تسجيل الدخول");
    } finally {
      setBusy(false);
    }
  }

  async function openComments(id: string) {
    setActive((current) => current === id ? "" : id);
    if (active === id) return;
    setComments([]);
    try {
      const result = await api<{ comments: Comment[] }>(`/api/v1/reels/${id}/comments`);
      setComments(result.comments);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحميل التعليقات");
    }
  }

  async function like(id: string) {
    if (!session) { setShowLogin(true); return; }
    try {
      await api(`/api/v1/reels/${id}/like`, { method: "POST" });
      await loadFeed();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تسجيل الإعجاب");
    }
  }

  async function comment(event: React.FormEvent) {
    event.preventDefault();
    if (!session) { setShowLogin(true); return; }
    if (!active || !body.trim()) return;
    try {
      await api(`/api/v1/reels/${active}/comments`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      setBody("");
      const result = await api<{ comments: Comment[] }>(`/api/v1/reels/${active}/comments`);
      setComments(result.comments);
      await loadFeed();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر نشر التعليق");
    }
  }

  async function loadLibrary(currentSession: AmalSession | null = session) {
    if (!currentSession) { setShowLogin(true); return; }
    if (!currentSession.user.roles.includes("artisan")) {
      setLibrary([]);
      setError("مكتبة Reels متاحة لحساب الحرفي.");
      return;
    }
    try {
      const result = await api<{ items: LibraryReel[] }>("/api/v1/reels/me/library");
      setLibrary(result.items);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحميل المكتبة");
    }
  }

  return (
    <main className="reels-app" dir="rtl">
      <header className="topbar">
        <a className="brand" href="https://amal-core.pages.dev/" aria-label="العودة إلى أمال">
          <span className="brand-mark">أ</span>
          <span>أمال <b>REELS</b></span>
        </a>
        <nav aria-label="التنقل الرئيسي">
          <button className={tab === "feed" ? "nav-active" : ""} onClick={() => { setTab("feed"); void loadFeed(); }}>اكتشف</button>
          <button className={tab === "library" ? "nav-active" : ""} onClick={() => { setTab("library"); void loadLibrary(); }}>مكتبتي</button>
        </nav>
        {session ? (
          <button className="account-button" onClick={async () => { await logout(); setSession(null); setTab("feed"); }}>تسجيل الخروج</button>
        ) : (
          <button className="account-button" onClick={() => setShowLogin(true)}>دخول الحساب</button>
        )}
      </header>

      <section className="intro">
        <div className="intro-copy">
          <span className="eyebrow">قصص ومهارات من مجتمع أمال</span>
          <h1>شاهد المهارة.<br /><em>اكتشف من يصنعها.</em></h1>
          <p>اكتشف أعمال الحرفيين ومقاطع الفيديو المنشورة. المشاهدة متاحة للجميع، والتفاعل بحساب أمال.</p>
        </div>
        <div className="intro-art" aria-hidden="true">
          <span className="art-orbit orbit-a" />
          <span className="art-orbit orbit-b" />
          <span className="art-core">أ</span>
          <span className="art-caption">MADE WITH SKILL</span>
        </div>
      </section>

      <div className="feed-heading">
        <div><span className="eyebrow">AMAL COMMUNITY</span><h2>{tab === "feed" ? "اكتشف الأعمال" : "مكتبتي"}</h2></div>
        <span className="public-note"><i /> مشاهدة عامة</span>
      </div>

      {error && <p className="error-banner" role="alert">{error}</p>}

      {tab === "feed" ? (
        <section className="feed" aria-label="مقاطع أمال">
          {feed.map((reel, index) => (
            <article className="reel-card" key={reel.reel_id}>
              <div className="reel-media">
                <div className="media-decoration" aria-hidden="true"><span>أ</span><i /><b /></div>
                <div className="media-status"><span className="status-icon">▶</span><strong>الفيديو غير متاح للعرض بعد</strong><small>تتطلب مشاهدة الملف المرئي تفعيل خدمة الوسائط.</small></div>
                <span className="media-index">REEL · {String(index + 1).padStart(2, "0")}</span>
              </div>
              <div className="reel-info">
                <div className="publisher"><span className="publisher-avatar">{reel.publisher_type === "artisan" ? "ح" : "أ"}</span><div><strong>{reel.publisher_type === "artisan" ? "حرفي على أمال" : "مجتمع أمال"}</strong><small>محتوى منشور</small></div></div>
                {reel.caption && <p className="caption">{reel.caption}</p>}
                <div className="reel-actions">
                  <button onClick={() => void like(reel.reel_id)} aria-label="تسجيل الإعجاب">♡ <span>{reel.like_count}</span></button>
                  <button onClick={() => void openComments(reel.reel_id)}>التعليقات <span>{reel.comment_count}</span></button>
                  <span className="views">{reel.view_count} مشاهدة</span>
                </div>
                {active === reel.reel_id && (
                  <div className="comments">
                    {comments.length ? comments.map((item) => <p key={item.id}><b>مستخدم أمال</b>{item.body}</p>) : <p className="no-comments">لا توجد تعليقات بعد.</p>}
                    <form onSubmit={comment}><input value={body} onChange={(event) => setBody(event.target.value)} placeholder={session ? "اكتب تعليقاً…" : "سجّل الدخول للتعليق"} maxLength={1000} /><button disabled={!body.trim()}>نشر</button></form>
                  </div>
                )}
              </div>
            </article>
          ))}
          {!feed.length && <div className="empty-state"><span>✳</span><h3>البداية من هنا</h3><p>لا توجد مقاطع منشورة حالياً. ستظهر الأعمال المعتمدة هنا.</p></div>}
        </section>
      ) : (
        <section className="library">
          {!session ? <div className="empty-state"><h3>مكتبتك في أمال</h3><p>سجّل الدخول للوصول إلى مقاطعك ومسوداتك.</p><button onClick={() => setShowLogin(true)}>تسجيل الدخول</button></div> :
            session.user.roles.includes("artisan") ? library.length ? library.map((item, index) => <article className="library-item" key={item.id ?? index}><div><strong>{item.caption || "مقطع دون وصف"}</strong><small>الحالة: {item.publication_state} · التوزيع: {item.distribution_state}</small></div><span>{item.is_free ? "مجاني" : "مدفوع"}</span></article>) : <div className="empty-state"><h3>مكتبتك جاهزة لاستقبال أعمالك</h3><p>لا توجد مقاطع في المكتبة بعد. رفع الفيديو غير مفعّل حتى اعتماد وتنفيذ خدمة الوسائط.</p></div> :
              <div className="empty-state"><h3>مساحة الحرفي</h3><p>مكتبة Reels متاحة لحساب الحرفي.</p></div>}
        </section>
      )}

      <footer><a href="https://amal-core.pages.dev/">أمال CORE</a><span>مساحة مستقلة لاكتشاف المهارات والأعمال</span><b>AMAL · REELS</b></footer>

      {showLogin && (
        <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setShowLogin(false); }}>
          <section className="login-modal" aria-labelledby="login-title">
            <button className="modal-close" onClick={() => setShowLogin(false)} aria-label="إغلاق">×</button>
            <span className="eyebrow">حساب أمال</span><h2 id="login-title">تابع التفاعل مع المجتمع</h2>
            <p>المشاهدة عامة. سجّل الدخول للإعجاب والتعليق والوصول إلى مكتبتك.</p>
            <form onSubmit={signIn}>
              <label>رقم الهاتف<input value={phone} onChange={(event) => setPhone(event.target.value)} required autoComplete="tel" /></label>
              <label>كلمة المرور<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" /></label>
              <button className="submit-login" disabled={busy}>{busy ? "جارٍ الدخول…" : "تسجيل الدخول"}</button>
            </form>
            {error && <p className="modal-error">{error}</p>}
          </section>
        </div>
      )}
    </main>
  );
}
