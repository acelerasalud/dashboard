import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardAiChat } from "../../src/components/DashboardAiChat";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const chatCss = readFileSync(resolve(repoRoot, "src/presentation/styles/evo.css"), "utf8");
const chatSource = readFileSync(resolve(repoRoot, "src/components/DashboardAiChat.tsx"), "utf8");

const UNSAFE_BOTTOM_CLASSES = ["bottom-4", "bottom-5", "bottom-6"] as const;

function cssBlocks(selector: string): string[] {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...chatCss.matchAll(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`, "g"))].map((match) => match[1] ?? "");
}

function cssNumber(block: string, property: string): number | null {
  const match = block.match(new RegExp(`${property}:\\s*(?:calc\\()?([0-9.]+)`));
  return match ? Number(match[1]) : null;
}

describe("DashboardAiChat", () => {
  it("renderiza el botón flotante IA · Claude", () => {
    const html = renderToStaticMarkup(
      <DashboardAiChat getAccessToken={async () => "token"} activeTab="caja" />,
    );
    expect(html).toContain("IA · Claude");
    expect(html).toContain("ai-chat-fab");
    expect(html).not.toContain("Mini chat con Claude");
  });

  it("incluye el chip del alumno cuando hay una ficha abierta", () => {
    const html = renderToStaticMarkup(
      <DashboardAiChat
        getAccessToken={async () => "token"}
        activeTab="entrega"
        activeClientId="c1"
        activeClientName="Ana Tortonda"
      />,
    );
    expect(html).toContain("IA · Claude");
  });

  it("coloca el botón y el panel por encima del badge de Netlify", () => {
    const html = renderToStaticMarkup(
      <DashboardAiChat getAccessToken={async () => "token"} activeTab="caja" />,
    );
    const [desktopRoot, mobileRoot] = cssBlocks(".ai-chat-root");
    const desktopPanel = cssBlocks(".ai-chat-panel")[0] ?? "";
    const mobilePanel = cssBlocks(".ai-chat-panel")[1] ?? "";

    expect(html).toContain("ai-chat-root");
    expect(html).toContain("ai-chat-fab");
    expect(desktopRoot).toBeTruthy();
    expect(mobileRoot).toBeTruthy();

    expect(cssNumber(desktopRoot, "right")).toBe(20);
    expect(cssNumber(desktopRoot, "bottom")).toBeGreaterThanOrEqual(84);
    expect(cssNumber(desktopRoot, "z-index")).toBeGreaterThanOrEqual(50);

    expect(cssNumber(mobileRoot, "right")).toBe(16);
    expect(cssNumber(mobileRoot, "bottom")).toBeGreaterThanOrEqual(80);

    expect(desktopPanel).toContain("100vh - 180px");
    expect(mobilePanel).toContain("100vh - 168px");

    for (const unsafeClass of UNSAFE_BOTTOM_CLASSES) {
      expect(html).not.toContain(unsafeClass);
      expect(chatSource).not.toContain(unsafeClass);
      expect(desktopRoot).not.toContain(unsafeClass);
      expect(mobileRoot).not.toContain(unsafeClass);
    }
  });
});
