import { describe, expect, it } from "vitest";
import { filterAndPaginateArticles, isArticleLive } from "./repository";
import { getSeedArticles } from "./seed";

describe("article visibility and portal queries", () => {
  it("handles published vs scheduled visibility accurately", () => {
    const now = new Date("2026-12-16T10:00:00Z");
    expect(isArticleLive({ status: "published", published_at: null }, now)).toBe(true);
    expect(isArticleLive({ status: "draft", published_at: null }, now)).toBe(false);
    expect(isArticleLive({ status: "archived", published_at: "2026-12-01T00:00:00Z" }, now)).toBe(false);
    expect(isArticleLive({ status: "scheduled", published_at: "2026-12-16T09:00:00Z" }, now)).toBe(true);
    expect(isArticleLive({ status: "scheduled", published_at: "2026-12-16T12:00:00Z" }, now)).toBe(false);
  });

  it("picks featured article on page 1 without duplicating it in grid items", () => {
    const articles = getSeedArticles();
    const res = filterAndPaginateArticles(articles, { page: 1, pageSize: 6 });

    expect(res.featured?.slug).toBe("cara-menanggapi-sp2dk");
    expect(res.items.length).toBe(6);
    expect(res.items.some((a) => a.slug === res.featured?.slug)).toBe(false);
    expect(res.popular.length).toBe(5);
    expect(res.topTags.length).toBeGreaterThan(0);
  });

  it("filters by search, category, and tag accurately", () => {
    const articles = getSeedArticles();

    const bySearch = filterAndPaginateArticles(articles, { search: "marketplace" });
    expect(bySearch.featured).toBeNull();
    expect(bySearch.items.map((a) => a.slug)).toEqual(["pph-22-marketplace-pmk-37-2025"]);

    const byCategory = filterAndPaginateArticles(articles, { category: "pph-pasal-21" });
    expect(byCategory.items.map((a) => a.slug)).toEqual(["cara-hitung-pph-21-ter-pp-58-2023"]);

    const byTag = filterAndPaginateArticles(articles, { tag: "PMK 111 Tahun 2025" });
    expect(byTag.items.map((a) => a.slug)).toEqual(["cara-menanggapi-sp2dk"]);
  });
});
