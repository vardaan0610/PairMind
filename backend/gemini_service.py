import os
import json
import re
import logging
from typing import Dict, Any, Optional

try:
    from .config import Config
    from .ai_prompts import (
        DEBUG_SYSTEM_INSTRUCTION,
        IMPROVE_SYSTEM_INSTRUCTION,
        EXPLAIN_SYSTEM_INSTRUCTION,
        build_debug_prompt,
        build_improve_prompt,
        build_explain_prompt,
    )
except ImportError:
    from config import Config
    from ai_prompts import (
        DEBUG_SYSTEM_INSTRUCTION,
        IMPROVE_SYSTEM_INSTRUCTION,
        EXPLAIN_SYSTEM_INSTRUCTION,
        build_debug_prompt,
        build_improve_prompt,
        build_explain_prompt,
    )

logger = logging.getLogger(__name__)

# Check if official google-genai SDK is available
try:
    from google import genai
    from google.genai import types, errors
    GENAI_SDK_AVAILABLE = True
except ImportError:
    GENAI_SDK_AVAILABLE = False
    logger.warning("google-genai SDK is not installed. Gemini assistant will require package installation.")


def is_gemini_configured() -> bool:
    """Return True if Gemini API key is provided and non-empty."""
    key = getattr(Config, 'GEMINI_API_KEY', '') or os.getenv('GEMINI_API_KEY', '')
    return bool(key and key.strip() and key != 'your_gemini_api_key')


def get_ai_status() -> dict:
    """Provide health and configuration status of the AI Assistant without exposing secrets."""
    configured = is_gemini_configured()
    model = getattr(Config, 'GEMINI_MODEL', 'gemini-3.8-flash')
    
    return {
        "configured": configured,
        "provider": "google-gemini",
        "sdk_installed": GENAI_SDK_AVAILABLE,
        "model": model,
        "message": (
            f"Gemini AI Assistant is online using model '{model}'."
            if configured
            else "Gemini API key is not configured. Set GEMINI_API_KEY in backend/.env to activate."
        )
    }


def _clean_and_parse_json(raw_text: str) -> dict:
    """Safely extract and parse JSON from model output, handling markdown blocks."""
    if not raw_text:
        return {}
    
    text = raw_text.strip()
    
    # Strip markdown code blocks if present (e.g. ```json ... ```)
    if text.startswith("```"):
        first_newline = text.find("\n")
        if first_newline != -1:
            text = text[first_newline + 1:]
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()
        
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Fallback regex search for outermost curly braces
        match = re.search(r'(\{[\s\S]*\})', text)
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError:
                pass
        raise ValueError(f"Unable to parse response into valid structured JSON. Raw text: {raw_text[:200]}")


def _execute_gemini_call(system_instruction: str, user_prompt: str) -> dict:
    """Execute request to official Google Gemini API via google-genai SDK."""
    if not GENAI_SDK_AVAILABLE:
        return {
            "success": False,
            "error": "Google GenAI SDK is not installed in the environment. Run: pip install google-genai",
            "requires_config": True
        }
        
    api_key = getattr(Config, 'GEMINI_API_KEY', '') or os.getenv('GEMINI_API_KEY', '')
    if not is_gemini_configured():
        return {
            "success": False,
            "error": "Gemini API key is not configured. Please set GEMINI_API_KEY in backend/.env to enable the Gemini AI Assistant.",
            "requires_config": True
        }
    
    model_name = getattr(Config, 'GEMINI_MODEL', 'gemini-3.8-flash')
    
    try:
        client = genai.Client(api_key=api_key.strip())
        
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            temperature=0.2
        )
        
        response = client.models.generate_content(
            model=model_name,
            contents=user_prompt,
            config=config
        )
        
        if not response or not response.text:
            return {
                "success": False,
                "error": "Gemini returned an empty response. Please try again with more code context."
            }
            
        parsed_data = _clean_and_parse_json(response.text)
        return {
            "success": True,
            "data": parsed_data,
            "model": model_name
        }

    except errors.APIError as e:
        status_code = getattr(e, 'code', None)
        message = str(e)
        logger.error(f"Gemini APIError ({status_code}): {message}")
        
        if status_code == 429 or "RESOURCE_EXHAUSTED" in message or "quota" in message.lower():
            return {
                "success": False,
                "error": "Gemini API rate limit or quota exceeded. Please wait a moment before trying again."
            }
        elif status_code in (400, 401, 403) or "API_KEY_INVALID" in message or "permission" in message.lower():
            return {
                "success": False,
                "error": "Invalid or unauthorized Gemini API key. Please verify your GEMINI_API_KEY in backend/.env."
            }
        else:
            return {
                "success": False,
                "error": f"Gemini API request failed ({status_code or 'error'}). Please try again."
            }
            
    except Exception as e:
        logger.error(f"Unexpected error in Gemini service: {e}", exc_info=True)
        return {
            "success": False,
            "error": f"Failed to connect to Google Gemini service: {str(e)}"
        }


def debug_code(code: str, language: str, error_message: str = "", file_path: str = "", is_selection: bool = False) -> dict:
    """
    Debug provided code using Gemini AI.
    Returns structured analysis with root cause, problematic lines, fix, and corrected code.
    """
    if not code or not code.strip():
        return {
            "success": False,
            "error": "No code was provided for debugging. Please open a file or select a code section."
        }
        
    prompt = build_debug_prompt(
        code=code,
        language=language,
        error_message=error_message,
        file_path=file_path,
        is_selection=is_selection
    )
    
    result = _execute_gemini_call(DEBUG_SYSTEM_INSTRUCTION, prompt)
    if not result.get("success"):
        return result
        
    data = result.get("data", {})
    # Ensure expected keys exist
    return {
        "success": True,
        "summary": data.get("summary", "Analysis completed."),
        "root_cause": data.get("root_cause", ""),
        "problematic_lines": data.get("problematic_lines", ""),
        "issues": data.get("issues", []),
        "suggested_fix": data.get("suggested_fix", ""),
        "code": data.get("code", code),
        "complexity": data.get("complexity", {"time": "N/A", "space": "N/A"}),
        "explanation": data.get("explanation", ""),
        "model": result.get("model")
    }


def improve_code(code: str, language: str, focus_area: str = "", file_path: str = "", is_selection: bool = False) -> dict:
    """
    Suggest improvements and optimizations for code using Gemini AI.
    Returns structured analysis with identified problems, improvements, and refactored code.
    """
    if not code or not code.strip():
        return {
            "success": False,
            "error": "No code was provided for improvement. Please open a file or select a code section."
        }
        
    prompt = build_improve_prompt(
        code=code,
        language=language,
        focus_area=focus_area,
        file_path=file_path,
        is_selection=is_selection
    )
    
    result = _execute_gemini_call(IMPROVE_SYSTEM_INSTRUCTION, prompt)
    if not result.get("success"):
        return result
        
    data = result.get("data", {})
    return {
        "success": True,
        "summary": data.get("summary", "Improvement suggestions generated."),
        "problems": data.get("problems", []),
        "improvements": data.get("improvements", []),
        "code": data.get("code", code),
        "complexity": data.get("complexity", {
            "time_before": "N/A",
            "time_after": "N/A",
            "space_before": "N/A",
            "space_after": "N/A"
        }),
        "model": result.get("model")
    }


def explain_code(
    code: str,
    language: str,
    mode: str = "detailed",
    follow_up: str = "",
    previous_explanation: dict = None,
    file_path: str = "",
    is_selection: bool = False
) -> dict:
    """
    Explain code using Gemini AI across beginner, detailed, or line-by-line modes.
    Also handles context-aware follow-up queries.
    """
    if not code or not code.strip():
        return {
            "success": False,
            "error": "No code was provided to explain. Please open a file or select a code section."
        }
        
    if mode not in ("beginner", "detailed", "line_by_line"):
        mode = "detailed"
        
    prompt = build_explain_prompt(
        code=code,
        language=language,
        mode=mode,
        follow_up=follow_up,
        previous_explanation=previous_explanation,
        file_path=file_path,
        is_selection=is_selection
    )
    
    result = _execute_gemini_call(EXPLAIN_SYSTEM_INSTRUCTION, prompt)
    if not result.get("success"):
        return result
        
    data = result.get("data", {})
    return {
        "success": True,
        "mode": data.get("mode", mode),
        "overview": data.get("overview", "Code explanation generated."),
        "rationale": data.get("rationale", ""),
        "execution_flow": data.get("execution_flow", ""),
        "key_components": data.get("key_components", []),
        "programming_concepts": data.get("programming_concepts", []),
        "edge_cases": data.get("edge_cases", []),
        "example_walkthrough": data.get("example_walkthrough", ""),
        "line_by_line": data.get("line_by_line", []),
        "complexity": data.get("complexity", {"time": "N/A", "space": "N/A"}),
        "model": result.get("model")
    }
