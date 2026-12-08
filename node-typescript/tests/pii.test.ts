import { detectAndMask } from "../src/guardrails/pii";

describe("detectAndMask", () => {
  it("masks a tax file number", () => {
    const result = detectAndMask("Client TFN 123456782 recorded.");
    expect(result.text).toBe("Client TFN [TFN_1] recorded.");
    expect(result.found).toEqual([{ type: "TFN", placeholder: "[TFN_1]" }]);
  });

  it("masks a Medicare number", () => {
    expect(detectAndMask("Medicare card 2123456701 sighted.").text).toBe("Medicare card [MEDICARE_1] sighted.");
  });

  it("reuses the placeholder for a repeated value", () => {
    expect(detectAndMask("123456782 and again 123456782").text).toBe("[TFN_1] and again [TFN_1]");
  });

  it("leaves ordinary text alone", () => {
    const text = "Balance $612,000 at 30 June 2025, review booked for 9 September 2026.";
    expect(detectAndMask(text)).toEqual({ text, found: [] });
  });
});
