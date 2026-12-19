/**
 * Subtle non-obstructing lower-left caption overlay matching FINP design tokens.
 */
export async function showAnnotation(page, { title, body }) {
  await page.evaluate(
    ({ t, b }) => {
      let el = document.getElementById("finp-demo-annotation");
      if (!el) {
        el = document.createElement("div");
        el.id = "finp-demo-annotation";
        Object.assign(el.style, {
          position: "fixed",
          left: "36px",
          bottom: "36px",
          maxWidth: "420px",
          padding: "14px 18px",
          borderRadius: "14px",
          background: "rgba(22, 56, 46, 0.94)",
          color: "#F2F7F5",
          border: "1px solid rgba(255, 255, 255, 0.16)",
          boxShadow: "0 14px 36px rgba(10, 20, 16, 0.28)",
          fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
          pointerEvents: "none",
          zIndex: "2147483644",
          opacity: "0",
          transform: "translateY(10px)",
          transition: "opacity 280ms ease, transform 280ms ease",
        });
        document.body.appendChild(el);
      }
      el.innerHTML = `<div style="font-size:15px;font-weight:600;line-height:1.3;">${t}</div><div style="font-size:12.5px;opacity:0.86;margin-top:4px;line-height:1.4;">${b}</div>`;
      requestAnimationFrame(() => {
        el.style.opacity = "1";
        el.style.transform = "translateY(0)";
      });
    },
    { t: title, b: body }
  );
}

export async function hideAnnotation(page) {
  await page.evaluate(() => {
    const el = document.getElementById("finp-demo-annotation");
    if (!el) return;
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
  });
}
