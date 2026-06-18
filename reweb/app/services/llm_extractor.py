"""LLM-based document extraction — converts cleaned HTML to structured markdown.

Uses the OpenAI SDK so any OpenAI-compatible provider (Qwen, DeepSeek, OpenAI, etc.)
can be swapped in via environment variables without code changes.
"""

import logging
import re
from openai import AsyncOpenAI
from app.config import settings

logger = logging.getLogger(__name__)

class LLMExtractor:
    """Wraps an OpenAI-compatible LLM client for document extraction."""

    def __init__(self) -> None:
        self.client = AsyncOpenAI(
            api_key=settings.llm_api_key,
            base_url=settings.llm_base_url,
        )
        self.model = settings.llm_model

    async def extract(self, cleaned_html: str, target_language: str = "original") -> str:
        """Send cleaned HTML to the LLM and return structured Markdown extraction."""
        logger.info("Calling LLM (%s) for HTML -> Markdown extraction...", self.model)

        prompt = f"""Convert the given HTML into clean Markdown optimized for LLM/RAG.
STRICT RULES:
1. LANGUAGE: Output MUST be in {target_language} language. Translate the content but keep technical names/tickers intact.
2. LINKS: PRESERVE EVERY HYPERLINK. Use clean [text](url) format. Ensure URLs are not truncated.
3. STRUCTURE: Use Markdown headers, bolding for emphasis, and bullet points for lists.
4. OUTPUT: Return ONLY the raw Markdown text. No introductions, no backticks surrounding the whole response.

the html is: {cleaned_html}
"""

        completion = await self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "user", "content": prompt}],
            extra_body={"enable_thinking": False},
            stream=True
        )
        
        chunks = []
        async for chunk in completion:
            if not chunk.choices: continue
            delta = chunk.choices[0].delta
            if hasattr(delta, "content") and delta.content:
                chunks.append(delta.content)
                
        raw_content = "".join(chunks)
        
        # Log the raw response for debugging purposes
        logger.info("RAW LLM RESPONSE:\n%s\n---END RAW RESPONSE---", raw_content)

        ## # Fallback parsing in case the LLM ignored rule 4 and wrapped the output in code blocks
        ## match = re.search(r"```(?:markdown)?\s*\n?(.*?)\n?\s*```", raw_content, re.DOTALL | re.IGNORECASE)
        ## if match:
        ##     markdown_content = match.group(1).strip()
        ## else:
        ##    markdown_content = raw_content.strip()

        return raw_content


# Module-level singleton (lazy, created on first import)
llm_extractor = LLMExtractor()

