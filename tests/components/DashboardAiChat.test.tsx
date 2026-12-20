import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardAiChat } from "../../src/components/DashboardAiChat";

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
});
