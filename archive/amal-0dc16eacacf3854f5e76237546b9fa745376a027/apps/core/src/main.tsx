import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./style.css";

class AppErrorBoundary extends React.Component<
  React.PropsWithChildren,
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("AMAL Core render failed:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main dir="rtl" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f3f8ff", color: "#203247", fontFamily: "Tahoma, sans-serif", textAlign: "center" }}>
          <section>
            <h1>تعذر تحميل أمال</h1>
            <p>حدث خطأ أثناء فتح الصفحة. أعد المحاولة بعد تحديث الاتصال.</p>
            <button onClick={() => window.location.reload()} style={{ padding: "12px 22px", border: 0, borderRadius: 12, background: "#315b82", color: "white", font: "inherit" }}>إعادة المحاولة</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  document.body.innerHTML = '<main dir="rtl" style="padding:32px;font-family:Tahoma,sans-serif;color:#203247"><h1>تعذر تحميل أمال</h1><p>عنصر الصفحة الرئيسي غير موجود.</p></main>';
} else {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </React.StrictMode>,
  );
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js?v=3").catch((error) => {
      console.error("AMAL offline support could not be enabled:", error);
    });
  });
}
