/**
 * Injects a visual simulated cursor overlay (pointer-events: none)
 * synchronized with Playwright mouse moves and click ripples.
 */
export async function injectDemoCursor(page) {
  await page.addInitScript(() => {
    window.addEventListener("DOMContentLoaded", () => {
      if (document.getElementById("finp-demo-cursor")) return;
      const cursor = document.createElement("div");
      cursor.id = "finp-demo-cursor";
      Object.assign(cursor.style, {
        position: "fixed",
        left: "-40px",
        top: "-40px",
        width: "18px",
        height: "18px",
        borderRadius: "9999px",
        background: "rgba(39, 138, 112, 0.92)",
        border: "2.5px solid #ffffff",
        boxShadow: "0 4px 12px rgba(20, 40, 32, 0.35)",
        transform: "translate(-50%, -50%)",
        pointerEvents: "none",
        zIndex: "2147483646",
        transition: "transform 140ms ease, width 140ms ease, height 140ms ease",
      });
      document.body.appendChild(cursor);

      window.addEventListener("mousemove", (e) => {
        cursor.style.left = `${e.clientX}px`;
        cursor.style.top = `${e.clientY}px`;
      });

      window.addEventListener("mousedown", (e) => {
        cursor.style.transform = "translate(-50%, -50%) scale(0.75)";
        const ripple = document.createElement("div");
        Object.assign(ripple.style, {
          position: "fixed",
          left: `${e.clientX}px`,
          top: `${e.clientY}px`,
          width: "14px",
          height: "14px",
          borderRadius: "9999px",
          border: "2px solid rgba(39, 138, 112, 0.7)",
          transform: "translate(-50%, -50%) scale(1)",
          pointerEvents: "none",
          zIndex: "2147483645",
          opacity: "1",
          transition: "transform 420ms ease-out, opacity 420ms ease-out",
        });
        document.body.appendChild(ripple);
        requestAnimationFrame(() => {
          ripple.style.transform = "translate(-50%, -50%) scale(3.2)";
          ripple.style.opacity = "0";
        });
        setTimeout(() => ripple.remove(), 450);
      });

      window.addEventListener("mouseup", () => {
        cursor.style.transform = "translate(-50%, -50%) scale(1)";
      });
    });
  });
}

export async function smoothMoveTo(page, locator, steps = 28) {
  const box = await locator.boundingBox();
  if (!box) return false;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps });
  return true;
}
