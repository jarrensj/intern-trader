import { describe, expect, it } from "vitest";

import { fetchPublicText, htmlToText, isPrivateIp } from "../src/lib/fetch-url";

function ok(body: string, contentType = "text/html"): Response {
  return new Response(body, { status: 200, headers: { "content-type": contentType } });
}

describe("isPrivateIp", () => {
  it("blocks local, link-local, and private ranges", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.1.9", "172.16.0.4", "169.254.169.254", "::1", "0.0.0.0"]) {
      expect(isPrivateIp(ip)).toBe(true);
    }
    expect(isPrivateIp("1.1.1.1")).toBe(false);
    expect(isPrivateIp("8.8.8.8")).toBe(false);
  });
});

describe("htmlToText", () => {
  it("drops scripts and keeps the visible line", () => {
    const text = htmlToText("<html><script>alert(1)</script><p>NVDA long entry 140</p></html>");
    expect(text).toContain("NVDA long entry 140");
    expect(text).not.toContain("alert");
  });
});

describe("fetchPublicText", () => {
  it("refuses a literal private address without calling fetch", async () => {
    await expect(
      fetchPublicText("http://127.0.0.1/secret", {
        lookup: async () => {
          throw new Error("lookup should not run");
        },
        fetch: async () => {
          throw new Error("fetch should not run");
        },
      }),
    ).rejects.toThrow(/private or local/);
  });

  it("refuses a public name that resolves to a private address", async () => {
    await expect(
      fetchPublicText("https://example.com/scan", {
        lookup: async () => ["10.0.0.8"],
        fetch: async () => {
          throw new Error("fetch should not run");
        },
      }),
    ).rejects.toThrow(/private or local/);
  });

  it("does not follow a redirect onto a private host", async () => {
    await expect(
      fetchPublicText("https://example.com/list", {
        lookup: async (hostname: string) => (hostname === "example.com" ? ["1.1.1.1"] : ["127.0.0.1"]),
        fetch: async () => new Response(null, { status: 302, headers: { location: "http://127.0.0.1/meta" } }),
      }),
    ).rejects.toThrow(/private or local/);
  });

  it("reads ticker text out of a public page", async () => {
    const fetched = await fetchPublicText("https://example.com/maya", {
      lookup: async () => ["1.1.1.1"],
      fetch: async () => ok("<html><body><p>NVDA long entry 142 stop 136 target 160</p></body></html>"),
    });
    expect(fetched.kind).toBe("text");
    if (fetched.kind === "text") expect(fetched.text).toContain("NVDA long entry 142");
  });

  it("rejects non-http schemes", async () => {
    await expect(fetchPublicText("file:///etc/passwd")).rejects.toThrow(/http/);
  });
});
