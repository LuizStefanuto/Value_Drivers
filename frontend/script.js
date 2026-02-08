const apiBase = "/data";
const newsApiBase = "/news";
const summarizeApiBase = "/summarize";
let currentData = { top: [], bottom: [] };
let tickerInfo = { company: '', defaultLang: 'en', defaultCountry: 'US' };
let currentNewsTicker = '';
let currentNewsCandleDate = '';
let newsStartDate = '';
let newsEndDate = '';
let currentPriceChange = 0;
let currentCompanyName = '';
// Always using daily timeframe
let currentArticles = [];  // Store articles for chat context
let positiveAllChart = null;
let positiveSelectedChart = null;
let negativeAllChart = null;
let negativeSelectedChart = null;

function renderDistributionChart(data) {
    const statsSection = document.getElementById('statsSection');
    const negativeAllChartContainer = document.getElementById('negativeAllChartContainer');
    const negativeSelectedChartContainer = document.getElementById('negativeSelectedChartContainer');
    const positiveAllChartContainer = document.getElementById('positiveAllChartContainer');
    const positiveSelectedChartContainer = document.getElementById('positiveSelectedChartContainer');

    statsSection.classList.remove('hidden');
    negativeAllChartContainer.classList.remove('hidden');
    negativeSelectedChartContainer.classList.remove('hidden');
    positiveAllChartContainer.classList.remove('hidden');
    positiveSelectedChartContainer.classList.remove('hidden');

    const dist = data.distribution;
    const counts = dist.counts;
    const avgs = dist.averages;

    // Update average displays
    document.getElementById('downDayAvg').textContent = formatNumber(avgs.all_negative) + '%';
    document.getElementById('downDayAvg').className = 'font-mono text-lg font-medium text-red-400';
    document.getElementById('upDayAvg').textContent = '+' + formatNumber(avgs.all_positive) + '%';
    document.getElementById('upDayAvg').className = 'font-mono text-lg font-medium text-green-400';
    document.getElementById('rangeDownAvg').textContent = formatNumber(avgs.selected_negative) + '%';
    document.getElementById('rangeDownAvg').className = 'font-mono text-lg font-medium text-red-400';
    document.getElementById('rangeUpAvg').textContent = '+' + formatNumber(avgs.selected_positive) + '%';
    document.getElementById('rangeUpAvg').className = 'font-mono text-lg font-medium text-green-400';

    // Update count displays - use "candles" for all timeframes
    const allTotal = (counts.all_total || counts.all_positive + counts.all_negative);
    const selectedTotal = (counts.selected_total || counts.selected_positive + counts.selected_negative);
    document.getElementById('downDayCount').textContent = counts.all_negative.toLocaleString() + ' candles (' + (allTotal > 0 ? ((counts.all_negative / allTotal * 100).toFixed(1)) : '0') + '%)';
    document.getElementById('upDayCount').textContent = counts.all_positive.toLocaleString() + ' candles (' + (allTotal > 0 ? ((counts.all_positive / allTotal * 100).toFixed(1)) : '0') + '%)';
    document.getElementById('rangeDownCount').textContent = counts.selected_negative.toLocaleString() + ' candles (' + (selectedTotal > 0 ? ((counts.selected_negative / selectedTotal * 100).toFixed(1)) : '0') + '%)';
    document.getElementById('rangeUpCount').textContent = counts.selected_positive.toLocaleString() + ' candles (' + (selectedTotal > 0 ? ((counts.selected_positive / selectedTotal * 100).toFixed(1)) : '0') + '%)';

    // Get data
    const negBins = dist.negative.bins;
    const negAllCounts = dist.negative.all_counts;
    const negSelectedCounts = dist.negative.selected_counts;

    const posBins = dist.positive.bins;
    const posAllCounts = dist.positive.all_counts;
    const posSelectedCounts = dist.positive.selected_counts;

    // Calculate totals for percentage calculation
    const totalAllData = negAllCounts.reduce((a, b) => a + b, 0) + posAllCounts.reduce((a, b) => a + b, 0);
    const totalSelected = negSelectedCounts.reduce((a, b) => a + b, 0) + posSelectedCounts.reduce((a, b) => a + b, 0);

    // Calculate cumulative percentages of TOTAL (up + down combined)
    // For negative: count from closer to zero (right to left), then add all positive
    const negCumulativePctAll = [];
    const negCumulativePctSelected = [];
    let negSumAll = 0, negSumSelected = 0;

    for (let i = negAllCounts.length - 1; i >= 0; i--) {
        negSumAll += negAllCounts[i];
        // For negative bins, cumulative = this portion + all positive bins (which are "above" zero)
        const cumAll = negSumAll + posAllCounts.reduce((a, b) => a + b, 0);
        negCumulativePctAll.unshift(totalAllData > 0 ? (cumAll / totalAllData * 100).toFixed(1) : '0');

        negSumSelected += negSelectedCounts[i];
        const cumSelected = negSumSelected + posSelectedCounts.reduce((a, b) => a + b, 0);
        negCumulativePctSelected.unshift(totalSelected > 0 ? (cumSelected / totalSelected * 100).toFixed(1) : '0');
    }

    // For positive: count from 0 upward, cumulative = positive sum only
    const posCumulativePctAll = [];
    const posCumulativePctSelected = [];
    let posSumAll = 0, posSumSelected = 0;

    for (let i = 0; i < posAllCounts.length; i++) {
        posSumAll += posAllCounts[i];
        posCumulativePctAll.push(totalAllData > 0 ? (posSumAll / totalAllData * 100).toFixed(1) : '0');

        posSumSelected += posSelectedCounts[i];
        posCumulativePctSelected.push(totalSelected > 0 ? (posSumSelected / totalSelected * 100).toFixed(1) : '0');
    }

    // All Data charts share the same scale, Selected Range charts share the same scale
    const maxAllData = Math.max(...negAllCounts, ...posAllCounts);
    const maxSelected = Math.max(...negSelectedCounts, ...posSelectedCounts);

    const createChartOptions = (cumulativePct, totalCandles, maxY) => ({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                callbacks: {
                    title: (items) => `Return: ${items[0].label}%`,
                    label: (context) => {
                        const count = context.raw;
                        const pct = totalCandles > 0 ? ((count / totalCandles) * 100).toFixed(1) : '0';
                        const cum = cumulativePct[context.dataIndex] || '0';
                        return `Count: ${count} (${pct}% of total) | Cumulative: ${cum}% of total`;
                    }
                }
            }
        },
        scales: {
            x: {
                title: {
                    display: true,
                    text: 'Return (%)',
                    color: '#6b7280',
                    font: { size: 10, family: 'IBM Plex Mono' }
                },
                ticks: {
                    color: '#6b7280',
                    font: { size: 9, family: 'IBM Plex Mono' },
                    maxRotation: 45,
                    minRotation: 45
                },
                grid: { color: '#1f2937' }
            },
            y: {
                beginAtZero: true,
                max: Math.ceil(maxY * 1.1),
                title: {
                    display: true,
                    text: 'Frequency',
                    color: '#6b7280',
                    font: { size: 10, family: 'IBM Plex Mono' }
                },
                ticks: {
                    color: '#6b7280',
                    font: { size: 9, family: 'IBM Plex Mono' }
                },
                grid: { color: '#1f2937' }
            }
        }
    });

    // Negative Returns - All Data
    const negAllCtx = document.getElementById('negativeAllChart').getContext('2d');
    if (negativeAllChart) negativeAllChart.destroy();
    negativeAllChart = new Chart(negAllCtx, {
        type: 'bar',
        data: {
            labels: negBins.map(b => b.toFixed(2)),
            datasets: [{
                data: negAllCounts,
                backgroundColor: 'rgba(127, 29, 29, 0.6)',
                borderColor: 'rgb(100, 20, 20)',
                borderWidth: 1
            }]
        },
        options: createChartOptions(negCumulativePctAll, totalAllData, maxAllData)
    });

    // Negative Returns - Selected Range
    const negSelCtx = document.getElementById('negativeSelectedChart').getContext('2d');
    if (negativeSelectedChart) negativeSelectedChart.destroy();
    negativeSelectedChart = new Chart(negSelCtx, {
        type: 'bar',
        data: {
            labels: negBins.map(b => b.toFixed(2)),
            datasets: [{
                data: negSelectedCounts,
                backgroundColor: 'rgba(127, 29, 29, 0.6)',
                borderColor: 'rgb(100, 20, 20)',
                borderWidth: 1
            }]
        },
        options: createChartOptions(negCumulativePctSelected, totalSelected, maxSelected)
    });

    // Positive Returns - All Data
    const posAllCtx = document.getElementById('positiveAllChart').getContext('2d');
    if (positiveAllChart) positiveAllChart.destroy();
    positiveAllChart = new Chart(posAllCtx, {
        type: 'bar',
        data: {
            labels: posBins.map(b => b.toFixed(2)),
            datasets: [{
                data: posAllCounts,
                backgroundColor: 'rgba(20, 100, 50, 0.6)',
                borderColor: 'rgb(15, 80, 40)',
                borderWidth: 1
            }]
        },
        options: createChartOptions(posCumulativePctAll, totalAllData, maxAllData)
    });

    // Positive Returns - Selected Range
    const posSelCtx = document.getElementById('positiveSelectedChart').getContext('2d');
    if (positiveSelectedChart) positiveSelectedChart.destroy();
    positiveSelectedChart = new Chart(posSelCtx, {
        type: 'bar',
        data: {
            labels: posBins.map(b => b.toFixed(2)),
            datasets: [{
                data: posSelectedCounts,
                backgroundColor: 'rgba(20, 100, 50, 0.6)',
                borderColor: 'rgb(15, 80, 40)',
                borderWidth: 1
            }]
        },
        options: createChartOptions(posCumulativePctSelected, totalSelected, maxSelected)
    });
}

function qs(params) {
    return Object.keys(params)
        .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== "")
        .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
        .join('&');
}

function formatNumber(num, decimals = 2) {
    if (typeof num !== 'number') return num;
    return num.toFixed(decimals);
}

function formatCurrency(num) {
    const n = parseFloat(num);
    if (isNaN(n)) return '$0.00';
    if (n >= 1000) return '$' + n.toFixed(2);
    return '$' + n.toFixed(4);
}

async function fetchNews(ticker, startDate, endDate, term = null, lang = null, country = null) {
    // Use provided lang/country or defaults
    const searchLang = lang || tickerInfo.defaultLang;
    const searchCountry = country || tickerInfo.defaultCountry;

    let url = `${newsApiBase}?ticker=${encodeURIComponent(ticker)}&start=${startDate}&end=${endDate}&lang=${searchLang}&country=${searchCountry}`;
    if (term) {
        url += `&term=${encodeURIComponent(term)}`;
    }

    try {
        const response = await fetch(url);
        if (!response.ok) return [];
        const data = await response.json();
        return data.articles || [];
    } catch (e) {
        console.error('Error fetching news:', e);
        return [];
    }
}

function renderNews(articles) {
    if (!articles || articles.length === 0) {
        return '<p class="text-gray-500 text-sm">No news found for this date.</p>';
    }

    return articles.map(article => `
        <div class="border-l-2 border-gray-700 pl-3 py-2 mb-3 hover:border-blue-500 transition-colors">
            <a href="${article.link}" target="_blank" rel="noopener" class="block">
                <h4 class="text-sm font-medium text-gray-200 hover:text-blue-400 transition-colors">${article.title || 'No title'}</h4>
            </a>
            <div class="flex items-center gap-2 mt-1 text-xs text-gray-500">
                ${article.source ? `<span class="text-gray-400">${article.source}</span>` : ''}
                ${article.source ? '<span>•</span>' : ''}
                <span>${article.published ? new Date(article.published).toLocaleDateString() : ''}</span>
            </div>
        </div>
    `).join('');
}

function renderAISummary(analysis) {
    if (!analysis || analysis.error) {
        const errorMsg = analysis?.error || 'Failed to generate summary';
        const detailsMsg = analysis?.details ? `<pre class="text-xs text-red-300 mt-2 overflow-auto">${JSON.stringify(analysis.details, null, 2)}</pre>` : '';
        return `
            <div class="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-4">
                <p class="text-red-400 text-sm font-medium">${errorMsg}</p>
                ${detailsMsg}
            </div>
        `;
    }

    // Sentiment colors
    const sentimentColors = {
        'bullish': 'text-green-400 bg-green-500/10 border-green-500/30',
        'bearish': 'text-red-400 bg-red-500/10 border-red-500/30',
        'neutral': 'text-gray-400 bg-gray-500/10 border-gray-500/30',
        'mixed': 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30'
    };
    const sentimentStyle = sentimentColors[analysis.sentiment?.toLowerCase()] || sentimentColors.neutral;

    // Confidence indicator
    const confidenceDots = {
        'high': '●●●',
        'medium': '●●○',
        'low': '●○○'
    };

    return `
        <div class="bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-500/30 rounded-lg p-4 mb-4">
            <div class="flex items-center gap-2 mb-3">
                <span class="text-xs font-mono text-blue-400">ANALYSIS</span>
                <span class="text-gray-600">|</span>
                <span class="text-xs text-gray-500">${confidenceDots[analysis.confidence?.toLowerCase()] || '●○○'} confidence</span>
            </div>

            <!-- Catalyst -->
            <div class="mb-3">
                <p class="text-xs text-gray-500 mb-1">Catalyst</p>
                <p class="text-sm text-white font-medium">${analysis.catalyst || 'N/A'}</p>
            </div>

            <!-- Sentiment Badge -->
            <div class="flex items-center gap-3 mb-3">
                <div>
                    <p class="text-xs text-gray-500 mb-1">Sentiment</p>
                    <span class="px-2 py-1 rounded text-xs font-medium ${sentimentStyle}">
                        ${(analysis.sentiment || 'neutral').toUpperCase()}
                    </span>
                </div>
            </div>

            <!-- Themes -->
            ${analysis.themes && analysis.themes.length > 0 ? `
                <div class="mb-3">
                    <p class="text-xs text-gray-500 mb-2">Key Themes</p>
                    <div class="flex flex-wrap gap-2">
                        ${analysis.themes.map(theme => `
                            <span class="px-2 py-1 bg-gray-800 text-gray-300 text-xs rounded">${theme}</span>
                        `).join('')}
                    </div>
                </div>
            ` : ''}

            <!-- Summary -->
            ${analysis.summary ? `
                <div class="border-t border-gray-700 pt-3">
                    <p class="text-xs text-gray-500 mb-1">Summary</p>
                    <p class="text-sm text-gray-300">${analysis.summary}</p>
                </div>
            ` : ''}
        </div>
    `;
}

async function fetchAISummary(ticker, startDate, endDate, priceChange, companyName, lang, country, term) {
    let url = `${summarizeApiBase}?ticker=${encodeURIComponent(ticker)}&start=${startDate}&end=${endDate}&price_change=${priceChange}&company_name=${encodeURIComponent(companyName)}&lang=${lang}&country=${country}`;
    if (term) {
        url += `&term=${encodeURIComponent(term)}`;
    }

    try {
        const response = await fetch(url);
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            return { error: errorData.detail || `HTTP ${response.status}` };
        }
        const data = await response.json();
        return data.analysis;
    } catch (e) {
        return { error: String(e) };
    }
}

async function showDetails(row) {
    const returnPct = parseFloat(row['Log_Returns_%']);
    // Parse date - daily only
    const dateValue = row['Date'];
    let dateStr;
    let dateOnlyStr; // For news search

    if (typeof dateValue === 'string') {
        dateOnlyStr = dateValue.split('T')[0].split(' ')[0];
        dateStr = dateOnlyStr;
    } else {
        const dateObj = new Date(dateValue);
        dateOnlyStr = dateObj.toISOString().split('T')[0];
        dateStr = dateOnlyStr;
    }
    const closePrice = parseFloat(row['Close']);
    const highPrice = parseFloat(row['High']);
    const lowPrice = parseFloat(row['Low']);
    const openPrice = parseFloat(row['Open']);
    const volume = parseInt(row['Volume']) || 0;

    const isPositive = returnPct >= 0;
    const returnColor = isPositive ? 'text-green-400' : 'text-red-400';
    const bgColor = isPositive ? 'bg-green-500/10' : 'bg-red-500/10';
    const barColor = isPositive ? 'bg-green-500' : 'bg-red-500';

    const ticker = row['Ticker'];

    // Store for AI summary
    currentPriceChange = returnPct;
    currentCompanyName = tickerInfo.company || '';

    document.getElementById('detailsPanel').classList.remove('hidden');

    // News section (always shown for daily data)
    const newsSectionHTML = `
        <div class="border-t border-gray-800 pt-4">
            <h3 class="text-sm font-medium text-gray-300 mb-3">Related News</h3>

            <!-- Date Range Controls -->
            <div class="bg-[#1a1a1c] rounded-lg p-3 mb-4">
                <div class="flex flex-wrap items-center gap-3 mb-3">
                    <span class="text-gray-500 text-sm">Candle:</span>
                    <span class="text-white font-mono text-sm">${dateStr}</span>
                    <span class="text-gray-600">|</span>
                    <span class="text-gray-500 text-sm">News Range:</span>
                    <span id="newsRangeDisplay" class="text-blue-400 font-mono text-sm">...</span>
                </div>

                <!-- Range Adjustment Buttons -->
                <div class="flex flex-wrap gap-3 items-center mb-3">
                    <span class="text-gray-500 text-xs">Start Date:</span>
                    <button id="startMinus" class="px-2 py-1 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded transition-colors">
                        -1 Day
                    </button>
                    <button id="startPlus" class="px-2 py-1 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded transition-colors">
                        +1 Day
                    </button>
                    <input type="date" id="newsStartDate" class="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white text-sm focus:border-blue-500 focus:outline-none [color-scheme:dark]">

                    <span class="text-gray-600 mx-2">→</span>

                    <span class="text-gray-500 text-xs">End Date:</span>
                    <button id="endMinus" class="px-2 py-1 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded transition-colors">
                        -1 Day
                    </button>
                    <button id="endPlus" class="px-2 py-1 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded transition-colors">
                        +1 Day
                    </button>
                    <input type="date" id="newsEndDate" class="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white text-sm focus:border-blue-500 focus:outline-none [color-scheme:dark]">
                </div>

                <!-- News Filters -->
                <div class="flex flex-wrap gap-3 items-center text-sm border-t border-gray-800 pt-3">
                    <div class="flex items-center gap-2">
                        <span class="text-gray-500">Search:</span>
                        <input type="text" id="newsSearchTerm" placeholder="${ticker.replace('.SA', '')}"
                            class="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white w-32 placeholder-gray-500 focus:border-blue-500 focus:outline-none">
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="text-gray-500">Lang:</span>
                        <select id="newsLang" class="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white focus:border-blue-500 focus:outline-none">
                            <option value="en" ${tickerInfo.defaultLang === 'en' ? 'selected' : ''}>en</option>
                            <option value="pt" ${tickerInfo.defaultLang === 'pt' ? 'selected' : ''}>pt</option>
                            <option value="es">es</option>
                            <option value="fr">fr</option>
                            <option value="de">de</option>
                            <option value="it">it</option>
                            <option value="ja">ja</option>
                            <option value="zh">zh</option>
                            <option value="ko">ko</option>
                            <option value="ru">ru</option>
                            <option value="ar">ar</option>
                            <option value="hi">hi</option>
                        </select>
                        <input type="text" id="newsLangInput" placeholder="or en, pt, es..."
                            class="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white w-24 placeholder-gray-500 focus:border-blue-500 focus:outline-none">
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="text-gray-500">Country:</span>
                        <select id="newsCountry" class="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white focus:border-blue-500 focus:outline-none">
                            <option value="US" ${tickerInfo.defaultCountry === 'US' ? 'selected' : ''}>US</option>
                            <option value="BR" ${tickerInfo.defaultCountry === 'BR' ? 'selected' : ''}>BR</option>
                            <option value="GB">GB</option>
                            <option value="CA">CA</option>
                            <option value="AU">AU</option>
                            <option value="FR">FR</option>
                            <option value="DE">DE</option>
                            <option value="IT">IT</option>
                            <option value="ES">ES</option>
                            <option value="JP">JP</option>
                            <option value="IN">IN</option>
                            <option value="KR">KR</option>
                            <option value="MX">MX</option>
                            <option value="AR">AR</option>
                            <option value="ZA">ZA</option>
                            <option value="SG">SG</option>
                            <option value="HK">HK</option>
                        </select>
                        <input type="text" id="newsCountryInput" placeholder="or US, BR..."
                            class="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white w-20 placeholder-gray-500 focus:border-blue-500 focus:outline-none">
                    </div>
                    <button id="refreshNews" class="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded transition-colors">
                        Search News
                    </button>
                </div>
            </div>

            <div id="newsResults" class="text-sm">
                <p class="text-gray-500">Loading news...</p>
            </div>
        </div>
    `;

    document.getElementById('detailsContent').innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div class="bg-[#1a1a1c] rounded-lg p-4 ${bgColor}">
                <p class="text-xs text-gray-500 mb-1">Date</p>
                <p class="text-lg font-mono font-semibold">${dateStr}</p>
            </div>
            <div class="bg-[#1a1a1c] rounded-lg p-4 ${bgColor}">
                <p class="text-xs text-gray-500 mb-1">Log Return</p>
                <p class="text-lg font-mono font-semibold ${returnColor}">${returnPct > 0 ? '+' : ''}${formatNumber(returnPct)}%</p>
            </div>
            <div class="bg-[#1a1a1c] rounded-lg p-4">
                <p class="text-xs text-gray-500 mb-1">Close Price</p>
                <p class="text-lg font-mono font-semibold text-white">${formatCurrency(closePrice)}</p>
            </div>
            <div class="bg-[#1a1a1c] rounded-lg p-4">
                <p class="text-xs text-gray-500 mb-1">Volume</p>
                <p class="text-lg font-mono font-semibold text-white">${volume.toLocaleString()}</p>
            </div>
        </div>

        <div class="bg-[#1a1a1c] rounded-lg p-4 mb-6">
            <p class="text-xs text-gray-500 mb-3">Price Range Visualization</p>
            <div class="flex items-center gap-4">
                <div class="flex-1">
                    <div class="h-8 bg-gray-800 rounded relative overflow-hidden">
                        <div class="absolute inset-y-0 left-0 ${barColor} opacity-20" style="left: ${((lowPrice - openPrice) / (highPrice - lowPrice)) * 100}%; right: ${((highPrice - closePrice) / (highPrice - lowPrice)) * 100}%;"></div>
                        <div class="absolute top-0 bottom-0 w-px bg-blue-500" style="left: ${((openPrice - lowPrice) / (highPrice - lowPrice)) * 100}%;"></div>
                        <div class="absolute top-0 bottom-0 w-px ${returnColor}" style="left: ${((closePrice - lowPrice) / (highPrice - lowPrice)) * 100}%;"></div>
                    </div>
                    <div class="flex justify-between mt-1 text-xs text-gray-500 font-mono">
                        <span>${formatCurrency(lowPrice)}</span>
                        <span class="text-blue-400">O: ${formatCurrency(openPrice)}</span>
                        <span class="${returnColor}">C: ${formatCurrency(closePrice)}</span>
                        <span>${formatCurrency(highPrice)}</span>
                    </div>
                </div>
            </div>
        </div>

        ${newsSectionHTML}
    `;

    // Scroll to details immediately when clicking a date
    setTimeout(() => {
        document.getElementById('detailsPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);

    // Store current ticker and candle date for news
    currentNewsTicker = ticker;
    currentNewsCandleDate = dateOnlyStr;

    // Initialize date range (±1 day from candle date)
    const candleDateObj = new Date(dateStr);
    const startDateObj = new Date(candleDateObj);
    startDateObj.setDate(startDateObj.getDate() - 1);
    const endDateObj = new Date(candleDateObj);
    endDateObj.setDate(endDateObj.getDate() + 1);

    newsStartDate = startDateObj.toISOString().split('T')[0];
    newsEndDate = endDateObj.toISOString().split('T')[0];

    // Set date input values
    document.getElementById('newsStartDate').value = newsStartDate;
    document.getElementById('newsEndDate').value = newsEndDate;
    updateDateRangeDisplay();

    // Auto-load news on open
    await loadNews();

    // Auto-load AI summary
    await loadAISummary();

    // Set up Search News button handler (reload news)
    document.getElementById('refreshNews').addEventListener('click', () => {
        loadNews();
    });

    // Start date buttons
    document.getElementById('startMinus').addEventListener('click', () => {
        adjustDate('start', -1);
    });

    document.getElementById('startPlus').addEventListener('click', () => {
        adjustDate('start', 1);
    });

    // End date buttons
    document.getElementById('endMinus').addEventListener('click', () => {
        adjustDate('end', -1);
    });

    document.getElementById('endPlus').addEventListener('click', () => {
        adjustDate('end', 1);
    });

    // Date input handlers
    document.getElementById('newsStartDate').addEventListener('change', (e) => {
        newsStartDate = e.target.value;
        updateDateRangeDisplay();
    });

    document.getElementById('newsEndDate').addEventListener('change', (e) => {
        newsEndDate = e.target.value;
        updateDateRangeDisplay();
    });
}

async function loadNews() {
    const term = document.getElementById('newsSearchTerm').value;
    const langSelect = document.getElementById('newsLang').value;
    const langInput = document.getElementById('newsLangInput').value;
    const countrySelect = document.getElementById('newsCountry').value;
    const countryInput = document.getElementById('newsCountryInput').value;

    // Use input value if provided, otherwise use select value
    const lang = langInput.trim() || langSelect;
    const country = countryInput.trim() || countrySelect;

    const newsContainer = document.getElementById('newsResults');
    newsContainer.innerHTML = '<p class="text-gray-500">Searching...</p>';

    const articles = await fetchNews(currentNewsTicker, newsStartDate, newsEndDate, term || null, lang, country);
    currentArticles = articles;  // Store for export

    // Show export button + articles (no summary)
    const exportHTML = `
        <div class="border-t border-gray-800 pt-4 mt-4">
            <button id="exportNewsBtn" class="w-full px-3 py-2 bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 hover:from-cyan-400 hover:via-blue-400 hover:to-purple-400 text-white text-sm font-medium rounded-lg transition-all duration-300 flex items-center justify-center gap-2 shadow-lg hover:shadow-cyan-500/25">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Export News for AI Analysis
            </button>
        </div>
    `;

    newsContainer.innerHTML = exportHTML + renderNews(articles);

    // Set up export handler
    document.getElementById('exportNewsBtn').addEventListener('click', () => {
        exportNewsForAI();
    });
}

async function loadAISummary() {
    const term = document.getElementById('newsSearchTerm').value;
    const langSelect = document.getElementById('newsLang').value;
    const langInput = document.getElementById('newsLangInput').value;
    const countrySelect = document.getElementById('newsCountry').value;
    const countryInput = document.getElementById('newsCountryInput').value;

    // Use input value if provided, otherwise use select value
    const lang = langInput.trim() || langSelect;
    const country = countryInput.trim() || countrySelect;

    const newsContainer = document.getElementById('newsResults');
    newsContainer.innerHTML = '<p class="text-gray-500 flex items-center gap-2"><span class="animate-spin">●</span> Generating summary...</p>';

    const summaryData = await fetch(`${summarizeApiBase}?ticker=${encodeURIComponent(currentNewsTicker)}&start=${newsStartDate}&end=${newsEndDate}&price_change=${currentPriceChange}&company_name=${encodeURIComponent(currentCompanyName)}&lang=${lang}&country=${country}${term ? `&term=${encodeURIComponent(term)}` : ''}`);
    const data = await summaryData.json();
    const analysis = data.analysis;
    currentArticles = data.articles || [];  // Store articles for chat

    // Insert AI summary, export button, then articles
    const aiSummaryHTML = renderAISummary(analysis);

    const exportHTML = `
        <div class="border-t border-gray-800 pt-4 mt-4">
            <button id="exportNewsBtn" class="w-full px-3 py-2 bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 hover:from-cyan-400 hover:via-blue-400 hover:to-purple-400 text-white text-sm font-medium rounded-lg transition-all duration-300 flex items-center justify-center gap-2 shadow-lg hover:shadow-cyan-500/25">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Export News for AI Analysis
            </button>
        </div>
    `;

    newsContainer.innerHTML = aiSummaryHTML + exportHTML + renderNews(currentArticles);

    // Set up export handler
    document.getElementById('exportNewsBtn').addEventListener('click', () => {
        exportNewsForAI();
    });

    // Scroll to summary after it's generated
    setTimeout(() => {
        document.getElementById('detailsPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

function exportNewsForAI() {
    // Get the current price movement date (stored when details panel is shown)
    const priceMovementDate = currentNewsCandleDate || 'N/A';

    // Build markdown content
    let markdown = `# Stock Analysis: ${currentNewsTicker} (${currentCompanyName})\n\n`;
    markdown += `**Price Movement Date:** ${priceMovementDate}\n`;
    markdown += `**Price Change:** ${currentPriceChange >= 0 ? '+' : ''}${currentPriceChange.toFixed(2)}%\n`;
    markdown += `**News Date Range:** ${newsStartDate} to ${newsEndDate}\n`;
    markdown += `**Number of Articles:** ${currentArticles.length}\n\n`;
    markdown += `---\n\n`;
    markdown += `## News Articles\n\n`;

    if (currentArticles.length === 0) {
        markdown += `*No articles found for this date range.*\n`;
    } else {
        currentArticles.forEach((article, index) => {
            markdown += `### ${index + 1}. ${article.title || 'No title'}\n\n`;
            if (article.source) {
                markdown += `**Source:** ${article.source}\n`;
            }
            if (article.published) {
                markdown += `**Published:** ${article.published}\n`;
            }
            markdown += `\n${article.summary || 'No summary available.'}\n\n`;
            if (article.link) {
                markdown += `[Read more](${article.link})\n\n`;
            }
            markdown += `---\n\n`;
        });
    }

    // Create download
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    // Create filename from ticker and dates
    const filename = `${currentNewsTicker}_${newsStartDate}_to_${newsEndDate}.md`;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function adjustDate(which, days) {
    const dateInput = document.getElementById(`news${which === 'start' ? 'Start' : 'End'}Date`);
    const currentDate = new Date(dateInput.value);
    currentDate.setDate(currentDate.getDate() + days);

    const newDate = currentDate.toISOString().split('T')[0];

    if (which === 'start') {
        newsStartDate = newDate;
    } else {
        newsEndDate = newDate;
    }

    dateInput.value = newDate;
    updateDateRangeDisplay();
}

function updateDateRangeDisplay() {
    const displayEl = document.getElementById('newsRangeDisplay');
    if (displayEl) {
        displayEl.textContent = `${newsStartDate} → ${newsEndDate}`;
    }
}

function renderResultRow(row, index, isGainer) {
    const returnPct = parseFloat(row['Log_Returns_%']);

    // Parse date - daily only, so just extract the date portion
    let dateStr;
    const dateValue = row['Date'];

    if (typeof dateValue === 'string') {
        // Extract just the date portion
        dateStr = dateValue.split('T')[0].split(' ')[0];
    } else if (dateValue instanceof Date) {
        dateStr = dateValue.toISOString().split('T')[0];
    } else {
        // Try parsing as a number (Unix timestamp)
        const dateObj = new Date(dateValue);
        if (!isNaN(dateObj.getTime())) {
            dateStr = dateObj.toISOString().split('T')[0];
        } else {
            dateStr = 'Invalid Date';
        }
    }

    const closePrice = parseFloat(row['Close']);

    const returnColor = isGainer ? 'text-green-400' : 'text-red-400';
    const bgColor = isGainer ? 'bg-green-500/5' : 'bg-red-500/5';

    return `
        <div class="px-4 py-3 ${bgColor} hover:bg-opacity-10 transition-colors cursor-pointer group result-row"
             data-index="${index}" data-isgainer="${isGainer}">
            <div class="flex items-center justify-between gap-4">
                <div class="flex items-center gap-4 flex-1">
                    <span class="text-xs text-gray-600 font-mono w-8 text-center">${index + 1}</span>
                    <div class="flex-1">
                        <p class="text-xs text-gray-500 font-mono mb-1">${dateStr}</p>
                        <p class="text-sm text-gray-300 font-mono">${formatCurrency(closePrice)}</p>
                    </div>
                </div>
                <div class="flex items-center gap-6">
                    <div class="text-right">
                        <p class="text-xs text-gray-500 mb-1">Log Return</p>
                        <p class="font-mono ${returnColor} text-sm font-medium">${returnPct > 0 ? '+' : ''}${formatNumber(returnPct)}%</p>
                    </div>
                    <div class="text-right w-20">
                        <p class="text-xs text-gray-500 mb-1">Rank</p>
                        <p class="font-mono text-gray-400 text-sm">#${Math.round(row['Return_Rank'])}</p>
                    </div>
                </div>
            </div>
            <div class="mt-2 flex items-center gap-2">
                <span class="text-xs text-gray-600 w-16">Volatility</span>
                <div class="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                    <div class="h-full ${isGainer ? 'bg-green-500' : 'bg-red-500'} rounded-full transition-all"
                         style="width: ${Math.min(Math.abs(returnPct) * 2, 100)}%"></div>
                </div>
                <span class="text-xs text-gray-500 font-mono">${Math.abs(returnPct).toFixed(1)}%</span>
            </div>
        </div>
    `;
}

function renderResults(containerId, data, isGainer) {
    const container = document.getElementById(containerId);
    if (!data || data.length === 0) {
        container.innerHTML = '<div class="px-4 py-8 text-center text-gray-500 text-sm">No data available</div>';
        return;
    }

    container.innerHTML = data.map((row, index) => renderResultRow(row, index, isGainer)).join('');

    if (isGainer) {
        currentData.top = data;
    } else {
        currentData.bottom = data;
    }

    container.querySelectorAll('.result-row').forEach(row => {
        row.addEventListener('click', function() {
            const index = parseInt(this.dataset.index);
            const isGainer = this.dataset.isgainer === 'true';
            const data = isGainer ? currentData.top : currentData.bottom;
            showDetails(data[index]);
        });
    });
}

async function fetchAndRender(params) {
    const url = apiBase + "?" + qs(params);

    document.getElementById("topResults").innerHTML = '<div class="px-4 py-8 text-center text-gray-500 text-sm">Loading...</div>';
    document.getElementById("bottomResults").innerHTML = '<div class="px-4 py-8 text-center text-gray-500 text-sm">Loading...</div>';
    document.getElementById("detailsPanel").classList.add('hidden');

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("HTTP error " + response.status);
        const data = await response.json();

        // Check for API error response
        if (data.error) {
            document.getElementById("topResults").innerHTML = '<div class="px-4 py-8 text-center text-red-400 text-sm">Error: ' + data.error + '</div>';
            document.getElementById("bottomResults").innerHTML = '';
            return;
        }

        const tickerBar = document.getElementById("tickerBar");
        tickerBar.classList.remove('hidden');

        const ticker = params.ticker || 'AAPL';
        document.getElementById("tickerSymbol").textContent = ticker.toUpperCase();

        // Update company name
        if (data.company_name) {
            document.getElementById("tickerName").textContent = data.company_name;
        }

        // Store ticker info for news defaults
        tickerInfo.company = data.company_name || '';
        tickerInfo.defaultLang = data.default_lang || 'en';
        tickerInfo.defaultCountry = data.default_country || 'US';

        // All data average return
        const avgReturnAll = data.avg_log_return_all_pct;
        const avgReturnAllEl = document.getElementById("avgReturnAllDisplay");
        avgReturnAllEl.textContent = (avgReturnAll > 0 ? '+' : '') + formatNumber(avgReturnAll) + '%';
        avgReturnAllEl.className = 'font-mono text-lg font-medium ' + (avgReturnAll >= 0 ? 'text-green-400' : 'text-red-400');

        // Selected range average return
        const avgReturnSelected = data.avg_log_return_selected_pct;
        const avgReturnSelectedEl = document.getElementById("avgReturnSelectedDisplay");
        avgReturnSelectedEl.textContent = (avgReturnSelected > 0 ? '+' : '') + formatNumber(avgReturnSelected) + '%';
        avgReturnSelectedEl.className = 'font-mono text-lg font-medium ' + (avgReturnSelected >= 0 ? 'text-green-400' : 'text-red-400');

        // Data points (selected range)
        document.getElementById("dataPointsDisplay").textContent = data.selected_row_count.toLocaleString() + ' / ' + data.original_row_count.toLocaleString();
        document.getElementById("gainerCount").textContent = data.selected_row_count + ' records';
        document.getElementById("loserCount").textContent = data.selected_row_count + ' records';

        // Date ranges
        document.getElementById("dateRangeAllDisplay").textContent = data.full_date_range_start + ' → ' + data.full_date_range_end;
        document.getElementById("dateRangeSelectedDisplay").textContent = data.selected_date_range_start + ' → ' + data.selected_date_range_end;

        const now = new Date();
        document.getElementById("lastUpdate").textContent = 'Last updated: ' + now.toLocaleTimeString();

        const topResults = JSON.parse(data.top_results);
        const bottomResults = JSON.parse(data.bottom_results);

        console.log('Date ranges:', {
            full_start: data.full_date_range_start,
            full_end: data.full_date_range_end,
            selected_start: data.selected_date_range_start,
            selected_end: data.selected_date_range_end
        });
        console.log('Top results:', topResults.length, 'Bottom results:', bottomResults.length);
        console.log('Sample row Date:', topResults[0]?.Date);

        renderResults("topResults", topResults, true);
        renderResults("bottomResults", bottomResults, false);

        // Render distribution charts
        if (data.distribution) {
            renderDistributionChart(data);
        }

    } catch (e) {
        console.error(e);
        document.getElementById("topResults").innerHTML = '<div class="px-4 py-8 text-center text-red-400 text-sm">Error loading data</div>';
        document.getElementById("bottomResults").innerHTML = '';
    }
}

document.getElementById('closeDetails').addEventListener('click', function() {
    document.getElementById("detailsPanel").classList.add('hidden');
});

window.addEventListener('DOMContentLoaded', function() {
    // Don't auto-load - wait for user to click Analyze
    document.getElementById("topResults").innerHTML = '<div class="px-4 py-8 text-center text-gray-500 text-sm">Enter a symbol and click Analyze to get started</div>';
    document.getElementById("bottomResults").innerHTML = '<div class="px-4 py-8 text-center text-gray-500 text-sm">Enter a symbol and click Analyze to get started</div>';
});

document.getElementById("optionsForm").addEventListener("submit", function(e){
    e.preventDefault();
    const formData = new FormData(e.target);

    // Get date range (daily only, no time)
    const startDate = formData.get("start_date");
    const endDate = formData.get("end_date");

    const params = {
        ticker: formData.get("ticker").toUpperCase(),
        interval: "1d",  // Always daily
        num_results: formData.get("num_results"),
        start: startDate || null,
        end: endDate || null
    };
    fetchAndRender(params);
});

// About Modal
const aboutModal = document.getElementById('aboutModal');
const aboutBtn = document.getElementById('aboutBtn');
const closeAboutBtn = document.getElementById('closeAboutBtn');

aboutBtn.addEventListener('click', () => {
    aboutModal.classList.add('active');
});

closeAboutBtn.addEventListener('click', () => {
    aboutModal.classList.remove('active');
});

// Close modal when clicking outside
aboutModal.addEventListener('click', (e) => {
    if (e.target === aboutModal) {
        aboutModal.classList.remove('active');
    }
});
