"""
AI News Summarizer using OpenAI or Perplexity API

Analyzes RSS news snippets to identify:
- Main catalyst for price movement
- Sentiment (bullish/bearish/neutral)
- Key themes
- Overall summary
"""

import os
import requests
from typing import List, Dict, Optional


def get_api_key() -> tuple[Optional[str], str]:
    """Get API key and provider from environment variables."""
    # Check for Perplexity first, then OpenAI
    perplexity_key = os.getenv("PERPLEXITY_API_KEY")
    if perplexity_key:
        return perplexity_key, "perplexity"
    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        return openai_key, "openai"
    return None, "none"


def summarize_news(
    ticker: str,
    articles: List[Dict],
    price_change: float,
    company_name: str = "",
    lang: str = "en"
) -> Dict:
    """
    Summarize news articles and identify catalyst/sentiment.

    Args:
        ticker: Stock symbol (e.g., "AAPL")
        articles: List of article dicts with 'title', 'summary', 'source', 'published'
        price_change: Price movement percentage (positive or negative)
        company_name: Company name for context
        lang: Language code for response (en, pt, es, etc.)

    Returns:
        Dict with catalyst, sentiment, themes, summary
    """
    api_key, provider = get_api_key()
    if not api_key:
        return {
            "error": "No API key found. Please set PERPLEXITY_API_KEY or OPENAI_API_KEY environment variable."
        }

    print(f"Using AI provider: {provider}")  # For debugging

    if not articles:
        return {
            "error": "No articles to summarize"
        }

    # Format articles for the prompt
    articles_text = ""
    for i, article in enumerate(articles, 1):
        articles_text += f"\n{i}. Headline: {article.get('title', 'N/A')}\n"
        articles_text += f"   Summary: {article.get('summary', 'N/A')}\n"
        articles_text += f"   Source: {article.get('source', 'N/A')}\n"

    # Determine price direction
    direction = "increased" if price_change >= 0 else "decreased"
    price_abs = abs(price_change)

    # Language instructions
    lang_instructions = {
        "pt": "Responda em PORTUGUÊS. Todos os campos JSON devem estar em português.",
        "es": "Responde en ESPAÑOL. Todos los campos JSON deben estar en español.",
        "fr": "Répondez en FRANÇAIS. Tous les champs JSON doivent être en français.",
        "de": "Antworten Sie auf DEUTSCH. Alle JSON-Felder müssen auf Deutsch sein.",
        "zh": "用中文回答。所有 JSON 字段必须是中文。",
        "ja": "日本語で回答してください。すべての JSON フィールドは日本語である必要があります。",
    }
    lang_instruction = lang_instructions.get(lang, "Respond in ENGLISH. All JSON fields must be in English.")

    # Build the prompt
    prompt = f"""You're a trading analyst reviewing news about {ticker}. Analyze these articles and explain what's happening in plain, natural language - like you're explaining to a fellow trader.

{lang_instruction}

Stock: {ticker} ({company_name})
Price movement: {direction} by {price_abs:.2f}%
Date range of articles: {articles[0].get('published', 'N/A')} to {articles[-1].get('published', 'N/A')}

ARTICLES TO ANALYZE:
{articles_text}

Base your answer ONLY on these articles. If they don't explain the price movement, be honest about it.

Return your analysis as JSON with:
{{
    "catalyst": "A conversational one-liner about what moved the stock - skip the jargon",
    "sentiment": "bullish" / "bearish" / "neutral" / "mixed",
    "confidence": "high" / "medium" / "low",
    "themes": ["simple", "one-word", "themes"],
    "summary": "2-3 casual sentences explaining the situation"
}}

IMPORTANT: Do NOT include citations, sources, or references like [1], [2], etc. Just plain text without any source notation.

Return ONLY the JSON."""

    try:
        # Configure based on provider
        if provider == "openai":
            url = "https://api.openai.com/v1/chat/completions"
            model = "gpt-4o-mini"
            provider_name = "OPENAI"
        else:  # perplexity
            url = "https://api.perplexity.ai/chat/completions"
            model = "sonar"
            provider_name = "PERPLEXITY"

        # System message in the appropriate language
        system_messages = {
            "pt": "Você é um analista de negócios que explica as coisas em uma linguagem simples e conversacional. Analise apenas os artigos fornecidos - nenhuma informação externa ou pesquisas na web. NUNCA inclua citações, referências ou notas de rodapé como [1], [2], etc. Apenas texto de análise limpo.",
            "es": "Eres un analista de negocios que explica las cosas en un lenguaje sencillo y conversacional. Analiza solo los artículos proporcionados - sin información externa ni búsquedas web. NUNCA incluyas citas, referencias o notas al pie como [1], [2], etc. Solo texto de análisis limpio.",
        }
        system_msg = system_messages.get(
            lang,
            "You're a trading analyst who explains things in plain, conversational language. Analyze only the articles provided - no outside info or web searches. NEVER include citations, references, or footnotes like [1], [2], etc. Just clean analysis text."
        )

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
                        "content": system_msg
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                "temperature": 0.3,
                "max_tokens": 700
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
            print(f"{provider_name} API ERROR {response.status_code}: {error_detail}")
            return {
                "error": f"API request failed: {response.status_code} {response.reason}",
                "details": error_detail
            }

        result = response.json()

        # Extract the AI's response
        content = result.get("choices", [{}])[0].get("message", {}).get("content", "")

        # Try to parse as JSON
        import json
        try:
            analysis = json.loads(content)
            return analysis
        except json.JSONDecodeError:
            # If AI didn't return pure JSON, extract it
            import re
            json_match = re.search(r'\{.*\}', content, re.DOTALL)
            if json_match:
                try:
                    analysis = json.loads(json_match.group())
                    return analysis
                except:
                    pass

            # Fallback: return raw content
            return {
                "catalyst": "Could not parse AI response",
                "sentiment": "neutral",
                "confidence": "low",
                "themes": [],
                "summary": content[:500],
                "raw": content
            }

    except requests.RequestException as e:
        return {
            "error": f"API request failed: {str(e)}"
        }
    except Exception as e:
        return {
            "error": f"Unexpected error: {str(e)}"
        }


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
