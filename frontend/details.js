
window.addEventListener('DOMContentLoaded', async () => {
    // Parse URL parameters (e.g., ?ticker=AAPL&date=2025-10-30)
    const params = new URLSearchParams(window.location.search);
    const ticker = params.get("ticker");
    const date = params.get("date");

    // Display ticker and date
    document.getElementById("heading").textContent = 
        `Details for ${ticker} on ${date}`;

    
});

