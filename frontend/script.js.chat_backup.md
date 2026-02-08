# Chat Feature Backup
# Saved: 2025-02-07
# This file contains the original chat implementation that was removed

## FRONTEND: script.js (loadAISummary function - chat HTML and handlers)

Located in script.js around lines 660-765, inside the loadAISummary() function after renderNews(currentArticles):

```javascript
    const chatHTML = `
        <div class="border-t border-gray-800 pt-4 mt-4">
            <h3 class="text-sm font-medium text-gray-300 mb-3">Chat</h3>
            <div id="chatMessages" class="bg-[#1a1a1c] rounded-lg p-3 mb-3 max-h-60 overflow-y-auto">
                <p class="text-gray-500 text-xs">Ask questions about this stock and news...</p>
            </div>
            <div class="flex gap-2">
                <input type="text" id="chatInput" placeholder="Ask about the stock, news, or analysis..."
                    class="flex-1 bg-gray-800 border border-gray-700 rounded px-3 py-2 text-white text-sm placeholder-gray-500 focus:border-blue-500 focus:outline-none">
                <button id="chatSend" class="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded transition-colors">
                    Ask
                </button>
            </div>
        </div>
    `;

    newsContainer.innerHTML = aiSummaryHTML + chatHTML + renderNews(currentArticles);

    // Set up chat handlers
    const chatInput = document.getElementById('chatInput');
    const chatSend = document.getElementById('chatSend');

    const sendChatMessage = async () => {
        const question = chatInput.value.trim();
        if (!question) return;

        const chatMessages = document.getElementById('chatMessages');

        // Add user message
        chatMessages.innerHTML += `
            <div class="mb-2">
                <span class="text-blue-400 text-xs font-medium">You:</span>
                <p class="text-white text-sm mt-1">${question}</p>
            </div>
        `;

        chatInput.value = '';
        chatMessages.innerHTML += `
            <div class="mb-2">
                <span class="text-purple-400 text-xs font-medium">Value Driver:</span>
                <p class="text-gray-400 text-sm mt-1 flex items-center gap-2">
                    <span class="animate-spin">●</span> Thinking...
                </p>
            </div>
        `;
        chatMessages.scrollTop = chatMessages.scrollHeight;

        // Get current filter values
        const term = document.getElementById('newsSearchTerm').value;
        const langSelect = document.getElementById('newsLang').value;
        const langInput = document.getElementById('newsLangInput').value;
        const countrySelect = document.getElementById('newsCountry').value;
        const countryInput = document.getElementById('newsCountryInput').value;
        const lang = langInput.trim() || langSelect;
        const country = countryInput.trim() || countrySelect;

        // Ask the AI - send articles as context
        try {
            const response = await fetch('/ask', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ticker: currentNewsTicker,
                    question: question,
                    company_name: currentCompanyName,
                    price_change: currentPriceChange,
                    lang: lang,
                    country: country,
                    articles: currentArticles  // Include articles as context
                })
            });
            const responseData = await response.json();

            // Remove loading message and add AI response
            const messages = chatMessages.querySelectorAll('.mb-2');
            if (messages.length > 0) {
                messages[messages.length - 1].remove();
            }

            chatMessages.innerHTML += `
                <div class="mb-2">
                    <span class="text-purple-400 text-xs font-medium">Value Driver:</span>
                    <p class="text-gray-300 text-sm mt-1">${responseData.answer || 'Sorry, I could not generate an answer.'}</p>
                </div>
            `;
        } catch (e) {
            // Remove loading message
            const messages = chatMessages.querySelectorAll('.mb-2');
            if (messages.length > 0) {
                messages[messages.length - 1].remove();
            }
            chatMessages.innerHTML += `
                <div class="mb-2">
                    <span class="text-red-400 text-xs font-medium">Error:</span>
                    <p class="text-red-400 text-sm mt-1">Failed to get answer. Please try again.</p>
                </div>
            `;
        }
        chatMessages.scrollTop = chatMessages.scrollHeight;
    };

    chatSend.addEventListener('click', sendChatMessage);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });
}
```

## BACKEND: api.py (/ask endpoint)

Located in api.py around lines 413-446:

```python
@app.post("/ask")
def ask_ai(request: dict):
    """
    Ask a question to the AI about the stock.

    The AI has context about the stock, recent price movement, and the articles.
    """
    from backend.ai_summarizer import ask_question
    from pydantic import BaseModel

    ticker = request.get("ticker", "")
    question = request.get("question", "")
    company_name = request.get("company_name", "")
    price_change = request.get("price_change", 0)
    articles = request.get("articles", [])

    # Strip .SA suffix for cleaner display
    display_ticker = ticker.upper()
    if display_ticker.endswith('.SA'):
        display_ticker = display_ticker[:-3]

    answer = ask_question(
        ticker=display_ticker,
        company_name=company_name,
        price_change=price_change,
        question=question,
        articles=articles
    )

    return {
        "ticker": ticker,
        "question": question,
        "answer": answer
    }
```

## BACKEND: ai_summarizer.py (ask_question function)

Located in ai_summarizer.py around lines 182-278:

```python
def ask_question(
    ticker: str,
    question: str,
    company_name: str = "",
    price_change: float = 0,
    articles: List[Dict] = None
) -> str:
    """
    Ask a question to the AI about a stock.

    Args:
        ticker: Stock symbol
        question: User's question
        company_name: Company name for context
        price_change: Recent price change for context
        articles: Optional list of articles to use as context

    Returns:
        AI's answer as a string
    """
    api_key, provider = get_api_key()
    if not api_key:
        return "Error: No API key found. Please set PERPLEXITY_API_KEY or OPENAI_API_KEY environment variable."

    if not question:
        return "Please provide a question."

    # Build context for the AI
    direction = "increased" if price_change >= 0 else "decreased"
    price_abs = abs(price_change)

    # Build articles context if available
    articles_context = ""
    if articles:
        articles_context = f"\n\nAVAILABLE NEWS ARTICLES ({len(articles)} total):\n"
        for i, art in enumerate(articles[:10], 1):  # Limit to first 10 for context
            pub_date = art.get('published', 'No date')
            articles_context += f"\n{i}. [{pub_date}] {art.get('title', 'N/A')}\n   {art.get('summary', 'N/A')[:300]}...\n"
        articles_context += "\nWhen answering, prioritize information from these articles. If the articles don't contain relevant information, you can use your general knowledge.\n"

    context = f"""You are analyzing {ticker} ({company_name}).
Recent price movement: {direction} by {price_abs:.2f}%.{articles_context}

Answer the user's question helpfully and accurately."""

    try:
        # Configure based on provider
        if provider == "openai":
            url = "https://api.openai.com/v1/chat/completions"
            model = "gpt-4o-mini"
        else:  # perplexity
            url = "https://api.perplexity.ai/chat/completions"
            model = "sonar"

        response = requests.post(
            url,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            json={
                "model": model,
                "messages": [
                    {
                        "role": "system",
                        "content": context + " You are a financial analyst providing helpful insights about stocks."
                    },
                    {
                        "role": "user",
                        "content": question
                    }
                ],
                "temperature": 0.3,
                "max_tokens": 500
            },
            timeout=30
        )

        # Check for error and get details
        if not response.ok:
            error_detail = ""
            try:
                error_detail = response.json()
            except:
                error_detail = response.text
            print(f"{provider.upper()} ASK ERROR {response.status_code}: {error_detail}")
            return f"Error: {response.status_code} {response.reason}"

        result = response.json()
        answer = result.get("choices", [{}])[0].get("message", {}).get("content", "")
        return answer

    except requests.RequestException as e:
        return f"Error: API request failed - {str(e)}"
    except Exception as e:
        return f"Error: {str(e)}"
```

To restore chat functionality:
1. Copy the frontend chatHTML and handlers back into script.js
2. Copy the /ask endpoint back into api.py
3. The ask_question function in ai_summarizer.py should remain as-is (no changes needed)
