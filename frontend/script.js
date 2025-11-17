const apiBase = "http://localhost:8000/data";

function qs(params) {
    return Object.keys(params)
        .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== "")
        .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
        .join('&');
}

function renderTable(tableId, data) {
    const table = document.getElementById(tableId);
    const thead = table.querySelector('thead');
    const tbody = table.querySelector('tbody');
    thead.innerHTML = '';
    tbody.innerHTML = '';

    if (!data || data.length === 0) return;

    const columns = Object.keys(data[0]);
    const headerRow = document.createElement('tr');
    columns.forEach((col) => {
        const th = document.createElement('th');
        th.textContent = col === 'Date' ? 'Date' : col;
        headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);

    data.forEach(row => {
        const tr = document.createElement('tr');
        columns.forEach(col => {
            const td = document.createElement('td');
            let val = row[col];
            if (col === 'Date' && typeof val === 'number') {
                const dateObj = new Date(val);
                const dateStr = dateObj.toISOString().split('T')[0];
                const ticker = row['Ticker'] || '';
                const a = document.createElement('a');
                a.href = `details.html?ticker=${encodeURIComponent(ticker)}&date=${encodeURIComponent(dateStr)}`;
                a.target = "_blank"; 
                a.textContent = dateStr;
                td.appendChild(a);
            } else {
                td.textContent = val;
            }
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
    });
}

// --- Result containers created and ordered under rowCount ---
const rowCountDiv = document.getElementById("rowCount");
const selectedCountDiv = document.createElement("div");
const avgAllDiv = document.createElement("div");
const avgSelectedDiv = document.createElement("div");
selectedCountDiv.className = "count";
avgAllDiv.className = "count";
avgSelectedDiv.className = "count";
rowCountDiv.after(selectedCountDiv);
selectedCountDiv.after(avgAllDiv);
avgAllDiv.after(avgSelectedDiv);

async function fetchAndRender(params) {
    const url = apiBase + "?" + qs(params);
    document.getElementById("rowCount").textContent = "Loading...";
    selectedCountDiv.textContent = "";
    avgAllDiv.textContent = "";
    avgSelectedDiv.textContent = "";
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("HTTP error " + response.status);
        const data = await response.json();

        document.getElementById("rowCount").textContent =
            `Periods available in data: ${data.original_row_count}`;

        // Show selected row count
        selectedCountDiv.textContent =
            `Periods in selected range: ${data.selected_row_count !== undefined ? data.selected_row_count : "N/A"}`;

        // Show averages
        avgAllDiv.textContent =
            `Avg Log_Returns_% (all data): ` + (data.avg_log_return_all_pct !== null && data.avg_log_return_all_pct !== undefined
                ? data.avg_log_return_all_pct.toFixed(2) + "%"
                : "N/A");
        avgSelectedDiv.textContent =
            `Avg Log_Returns_% (selected): ` + (data.avg_log_return_selected_pct !== null && data.avg_log_return_selected_pct !== undefined
                ? data.avg_log_return_selected_pct.toFixed(2) + "%"
                : "N/A");

        const topResults = JSON.parse(data.top_results);
        const bottomResults = JSON.parse(data.bottom_results);
        renderTable("topResults", topResults);
        renderTable("bottomResults", bottomResults);
    } catch (e) {
        document.getElementById("rowCount").textContent = "Error loading data!";
        selectedCountDiv.textContent = "";
        avgAllDiv.textContent = "";
        avgSelectedDiv.textContent = "";
        renderTable("topResults", []);
        renderTable("bottomResults", []);
        console.error(e);
    }
}

window.addEventListener('DOMContentLoaded', function() {
    fetchAndRender({
        ticker: "AAPL",
        interval: "1d",
        num_results: 10
    });
});

document.getElementById("optionsForm").addEventListener("submit", function(e){
    e.preventDefault();
    const formData = new FormData(e.target);
    const params = {
        ticker: formData.get("ticker"),
        interval: formData.get("interval"),
        num_results: formData.get("num_results"),
        start: formData.get("start"),
        end: formData.get("end")
    };
    fetchAndRender(params);
});
