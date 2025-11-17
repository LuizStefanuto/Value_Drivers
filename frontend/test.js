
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

async function fetchAndRender(params) {
    const url = apiBase + "?" + qs(params);
    document.getElementById("rowCount").textContent = "Loading...";
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("HTTP error " + response.status);
        const data = await response.json();
        document.getElementById("rowCount").textContent =
            `Periods available in data: ${data.original_row_count}`;
        const topResults = JSON.parse(data.top_results);
        const bottomResults = JSON.parse(data.bottom_results);
        renderTable("topResults", topResults);
        renderTable("bottomResults", bottomResults);
    } catch (e) {
        document.getElementById("rowCount").textContent = "Error loading data!";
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
