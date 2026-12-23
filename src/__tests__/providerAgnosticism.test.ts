import { describe, expect, it } from "vitest";
import {
  scanContent,
  scanRepository,
} from "../../scripts/check-provider-agnosticism.mjs";

describe("provider-agnosticism static check", () => {
  it("reports zero violations across ops-ui production files", () => {
    const result = scanRepository();
    expect(result.filesScanned).toBeGreaterThan(0);
    expect(result.findings).toEqual([]);
  });

  it("catches hardcoded provider names, plugin IDs, plugin routes, and external URLs", () => {
    const findings = scanContent(
      "src/example.ts",
      [
        'const name = "anilist";',
        'const id = "source_http";',
        'const route = "/plugins/sample_plugin/stream";',
        'const url = "https://cdn.example.invalid/video.mkv";',
        'const local = "http://127.0.0.1:9090";',
        'const nginx = "http://$ops_upstream$uri";',
      ].join("\n"),
    );

    expect(findings.map((f) => [f.line, f.rule])).toEqual([
      [1, "hardcoded-provider-name"],
      [2, "hardcoded-plugin-id"],
      [3, "hardcoded-plugin-route"],
      [4, "external-http-url"],
    ]);
  });
});
