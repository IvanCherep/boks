import { describe, expect, it } from "vitest";
import { cyrillic, messageStrings } from "@/lib/i18n/messages-check";
import { documentHeadings, termsDocumentMetadata, termsEditionMetadata, termsIndexMetadata } from "./terms-titles";

describe("titles of the documents for authors", () => {
  it("keeps the Russian titles as they were", () => {
    expect(termsIndexMetadata("ru").title).toBe("Документы для авторов · Boks");
    expect(termsDocumentMetadata("offer", "ru").title).toBe("Договор-оферта для авторов · Boks");
    expect(termsDocumentMetadata("privacy", "ru")).toEqual({ title: "Политика конфиденциальности · Boks", alternates: { canonical: "/privacy" } });
    expect(termsEditionMetadata("processing", "2026-11-23", "ru").title).toBe("Согласие на обработку персональных данных, редакция 2026-11-23 · Boks");
    expect(termsEditionMetadata("partner", "2026-11-24", "ru").robots).toEqual({ index: false, follow: false });
  });

  it("names them in English for English readers", () => {
    expect(termsDocumentMetadata("offer", "en").title).toBe("Offer agreement for authors · Boks");
    expect(termsEditionMetadata("nope", "1", "en").title).toBe("Document for authors, edition of 1 · Boks");
    for (const [path, text] of messageStrings(documentHeadings.en)) expect(cyrillic.test(text), path).toBe(false);
  });
});
