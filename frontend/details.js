// details.js — REPLACEMENT to restore working behavior
document.addEventListener("DOMContentLoaded", () => {
  const headingEl = document.getElementById("heading");
  const startEl = document.getElementById("startDate");
  const endEl = document.getElementById("endDate");
  const langEl = document.getElementById("lang");
  const countryEl = document.getElementById("country");
  const loadBtn = document.getElementById("loadNewsBtn");
  const newsContainer = document.getElementById("newsContainer");

  // Read ticker/date from URL
  const params = new URLSearchParams(window.location.search);
  let ticker = params.get("ticker") || "";
  const date = params.get("date") || "";

  // Apply .sa rule (case-insensitive)
  let defaultLang = "en";
  let defaultCountry = "US";
  if (ticker && ticker.toLowerCase().endsWith(".sa")) {
    ticker = ticker.slice(0, -3);
    defaultLang = "pt";
    defaultCountry = "BR";
  }

  // Heading
  headingEl.textContent = ticker ? `Details for ${ticker}${date ? " on " + date : ""}` : `Details${date ? " on " + date : ""}`;

  // Helper: format date to YYYY-MM-DD
  const fmt = d => (d instanceof Date && !isNaN(d)) ? d.toISOString().split("T")[0] : "";

  // Pre-fill start/end if we have a date param
  if (date) {
    const parsed = new Date(date);
    if (!isNaN(parsed)) {
      const s = new Date(parsed); s.setDate(s.getDate() - 1);
      const e = new Date(parsed); e.setDate(e.getDate() + 1);
      startEl.value = fmt(s);
      endEl.value = fmt(e);
    } else {
      // leave blank if date invalid
      startEl.value = "";
      endEl.value = "";
    }
  }

  // Pre-fill language/country
  langEl.value = defaultLang;
  countryEl.value = defaultCountry;

  // Compose ticker getter (from URL only, since there's no ticker input in your HTML)
  function getTickerToUse() {
    // prefer URL ticker (already sanitized)
    return ticker;
  }

  // Main loader
  async function loadNews() {
    const start = startEl.value.trim();
    const end = endEl.value.trim();
    let lang = (langEl.value || "").trim() || "en";
    let country = (countryEl.value || "").trim() || "US";

   
    let t = getTickerToUse();
    const searchOverride = document.getElementById("searchTerm").value.trim();

    //use user entered search term if available
    if (searchOverride.length > 0) {
        t = searchOverride;
    }


    if (!t) {
      newsContainer.innerHTML = "<p style='color:darkred;'>No ticker provided in URL. Add ?ticker=SYMBOL to the URL or tell me to add a ticker input to the page.</p>";
      return;
    }

    // enforce .sa rule again if user changed lang/country text
    let finalTicker = t;
    if (finalTicker.toLowerCase().endsWith(".sa")) {
      finalTicker = finalTicker.slice(0, -3);
      lang = "pt";
      country = "BR";
    }

    if (!start || !end) {
      newsContainer.innerHTML = "<p style='color:darkred;'>Start and End dates are required (YYYY-MM-DD).</p>";
      return;
    }

    const apiUrl = `http://127.0.0.1:8000/news?` +
      `ticker=${encodeURIComponent(finalTicker)}` +
      `&start=${encodeURIComponent(start)}` +
      `&end=${encodeURIComponent(end)}` +
      `&lang=${encodeURIComponent(lang)}` +
      `&country=${encodeURIComponent(country)}`;

    console.log("Fetching news:", apiUrl);
    newsContainer.innerHTML = "<p>Loading news...</p>";

    try {
      const resp = await fetch(apiUrl);
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        console.error("Server non-OK response:", resp.status, text);
        newsContainer.innerHTML = `<p style="color:red;">Server returned ${resp.status}. Check backend and console.</p>`;
        return;
      }

      const json = await resp.json();
      console.log("News API response:", json);

      if (!json.articles || json.articles.length === 0) {
        newsContainer.innerHTML = "<p>No news found for this selection.</p>";
        return;
      }

      newsContainer.innerHTML = json.articles.map(a => `
        <div style="margin-bottom:1.2em;padding-bottom:0.8em;border-bottom:1px solid #ddd;">
          <h3 style="margin:0 0 0.3em 0;">${a.title || ""}</h3>
          <p style="margin:0.2em 0;color:#555;"><strong>${a.source || "Unknown source"}</strong> — ${a.published || ""}</p>
          <p>${a.summary || ""}</p>
          <a href="${a.link}" target="_blank" rel="noopener noreferrer">Read More</a>
        </div>
      `).join("");

    } catch (err) {
      console.error("Fetch error:", err);
      newsContainer.innerHTML = "<p style='color:red;'>Error loading news. See console for details.</p>";
    }
  }

  // Hook button
  if (loadBtn) {
    loadBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      loadNews();
    });
  } else {
    console.warn("#loadNewsBtn not found");
  }

  // Auto-run if we have ticker + dates
  if (ticker && startEl.value && endEl.value) {
    loadNews();
  }
});
