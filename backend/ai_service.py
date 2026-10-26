import requests

try:
    from .config import Config
except ImportError:
    from config import Config

def query_ai_assistant(action: str, code: str, prompt: str = "", context: dict = None) -> dict:
    system_prompt = (
        "You are the PairMind AI Assistant, an expert programming tutor and pair programmer "
        "helping computer science students. Provide clear, concise, accurate, and educational "
        "responses. Format code snippets using clean markdown syntax."
    )
    
    if action == 'explain':
        user_prompt = f"Please explain this code clearly and break down how it works:\n\n```\n{code}\n```"
    elif action == 'debug':
        user_prompt = f"Please review this code, find any bugs, logic errors, edge cases, or potential pitfalls, and suggest fixes:\n\n```\n{code}\n```"
    elif action == 'optimize':
        user_prompt = f"Please suggest optimizations for this code regarding time complexity, memory usage, and modern best practices:\n\n```\n{code}\n```"
    elif action == 'explain_error':
        error_msg = context.get('error', '') if context else ''
        user_prompt = f"Here is code and an error message.\nError:\n{error_msg}\n\nCode:\n```\n{code}\n```\n\nPlease explain what caused this error and show how to fix it."
    elif action == 'generate':
        user_prompt = f"Generate code for the following requirement:\n{prompt}\n\nExisting context (if applicable):\n```\n{code}\n```"
    else:
        user_prompt = f"{prompt}\n\nRelevant Code (if any):\n```\n{code}\n```" if code else prompt

    # 1. Try configured external AI provider
    if Config.AI_API_URL:
        try:
            headers = {"Content-Type": "application/json"}
            if Config.AI_API_KEY:
                headers["Authorization"] = f"Bearer {Config.AI_API_KEY}"
            
            payload = {
                "model": Config.AI_MODEL,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                "temperature": 0.4
            }
            res = requests.post(Config.AI_API_URL, json=payload, headers=headers, timeout=20)
            if res.status_code == 200:
                data = res.json()
                reply = data.get("choices", [{}])[0].get("message", {}).get("content", "")
                if reply:
                    return {"success": True, "response": reply}
        except Exception:
            pass

    # 2. Try Local Ollama instance
    try:
        ollama_url = f"{Config.OLLAMA_BASE_URL.rstrip('/')}/api/generate"
        payload = {
            "model": Config.AI_MODEL,
            "prompt": f"{system_prompt}\n\nUser: {user_prompt}\nAssistant:",
            "stream": False
        }
        res = requests.post(ollama_url, json=payload, timeout=12)
        if res.status_code == 200:
            data = res.json()
            reply = data.get("response", "").strip()
            if reply:
                return {"success": True, "response": reply}
    except Exception:
        pass

    # 3. Graceful offline fallback
    fallback_message = (
        "### AI Assistant is Currently Offline\n\n"
        "To enable the AI Assistant, please ensure either:\n"
        "1. **Local AI**: Start your local AI engine (e.g., `ollama serve`) on port 11434.\n"
        "2. **Configured API**: Set `AI_API_URL` and `AI_API_KEY` in `backend/.env`.\n\n"
        "*PairMind keeps your coding context secure and only queries the AI Assistant when explicitly requested.*"
    )
    return {
        "success": False,
        "response": fallback_message,
        "is_fallback": True
    }


def build_offline_documentation(doc_type: str, source_files_data: list, project_info: dict, custom_prompt: str = "") -> str:
    """Build a rich, structured markdown scaffold when AI service is offline."""
    project_name = project_info.get("name", "PairMind Project")
    project_desc = project_info.get("description", "A collaborative software project.")
    language = project_info.get("language", "python").capitalize()
    
    file_list_md = "\n".join([f"- `{f.get('path', 'file')}`" for f in source_files_data]) if source_files_data else "- No files selected"
    
    banner = (
        "> [!NOTE]\n"
        "> **Offline Template Scaffold** — AI service was not reachable. This document scaffold has been generated "
        "from your project source files. You can review, customize, and edit every section directly in the editor below.\n\n"
    )
    
    if doc_type == 'API':
        return (
            f"{banner}# {project_name} — API Documentation\n\n"
            f"**Language/Stack**: {language}\n\n"
            f"## Overview\n{project_desc}\n\n"
            f"## Selected Source Modules\n{file_list_md}\n\n"
            "## Authentication\nAll authenticated endpoints require an `Authorization: Bearer <TOKEN>` header.\n\n"
            "## Endpoints Specification\n\n"
            "### `GET /api/resource`\n- **Description**: Fetch list of resources.\n- **Response**: `200 OK` with JSON payload.\n\n"
            "### `POST /api/resource`\n- **Description**: Create a new resource item.\n- **Payload**:\n```json\n{\n  \"name\": \"string\",\n  \"status\": \"active\"\n}\n```\n\n"
            "## Error Handling\nStandard HTTP error status codes (`400`, `401`, `403`, `404`, `500`) are returned with `{ \"error\": \"message\" }`."
        )
    elif doc_type == 'Architecture':
        return (
            f"{banner}# {project_name} — System Architecture\n\n"
            f"## 1. Executive Summary\n{project_desc}\n\n"
            f"## 2. Technology Stack\n- **Primary Language**: {language}\n- **Core Files**: \n{file_list_md}\n\n"
            "## 3. High-Level Architecture\n"
            "```\n"
            "+-------------------------------------------------------+\n"
            "|                     Client Layer                     |\n"
            "|           (Web UI, Editor, Workspace Views)           |\n"
            "+-------------------------------------------------------+\n"
            "                           |\n"
            "                           v\n"
            "+-------------------------------------------------------+\n"
            "|                   Application Layer                  |\n"
            "|     (REST APIs, Real-time Sync, Business Logic)      |\n"
            "+-------------------------------------------------------+\n"
            "                           |\n"
            "                           v\n"
            "+-------------------------------------------------------+\n"
            "|                   Persistence Layer                   |\n"
            "|             (SQLite Database & File Store)            |\n"
            "+-------------------------------------------------------+\n"
            "```\n\n"
            "## 4. Security & Permissions\nRole-based access control with granular permissions (`OWNER`, `EDITOR`, `VIEWER`).\n\n"
            "## 5. Scalability Considerations\nModular service boundaries and asynchronous event handling."
        )
    elif doc_type == 'Installation':
        return (
            f"{banner}# {project_name} — Installation & Setup Guide\n\n"
            f"## Prerequisites\n- Modern runtime environment for {language}\n- Git version control\n\n"
            "## Step 1: Clone Repository\n```bash\ngit clone <repository-url>\ncd <project-folder>\n```\n\n"
            "## Step 2: Install Dependencies\n```bash\n# Install required dependencies\n```\n\n"
            "## Step 3: Configure Environment\nCreate a `.env` file with required configuration parameters.\n\n"
            "## Step 4: Run Application\n```bash\n# Start development server\n```\n\n"
            "## Step 5: Verification\nOpen `http://localhost:<port>` to verify that the application is running."
        )
    elif doc_type == 'Module':
        return (
            f"{banner}# {project_name} — Module Specifications\n\n"
            f"## Target Modules\n{file_list_md}\n\n"
            "## Module Responsibilities\n- **Input**: User requests and parameters\n- **Output**: Processed results and state mutations\n\n"
            "## Interface & Functions\n- Detail function signatures and contracts here.\n\n"
            "## Error Handling & Dependencies\n- Describe error recovery and external library dependencies."
        )
    elif doc_type == 'User Manual':
        return (
            f"{banner}# {project_name} — User Manual\n\n"
            f"## Introduction\nWelcome to {project_name}. {project_desc}\n\n"
            "## Key Features\n- Real-time collaboration\n- Project and task management\n- Comprehensive analytics and documentation\n\n"
            "## Step-by-Step Guide\n1. Sign in to your workspace.\n2. Open your project dashboard.\n3. Collaborate with team members in real-time.\n\n"
            "## Troubleshooting\nCommon questions and solutions for standard usage."
        )
    else:  # Default: README or Custom
        return (
            f"{banner}# {project_name}\n\n"
            f"{project_desc}\n\n"
            f"## Features\n- Real-time collaborative workspace\n- Multi-language development support ({language})\n"
            "- Integrated task tracking and Kanban board\n- Real-time team analytics\n- Automated documentation generator\n\n"
            f"## Project Structure\n{file_list_md}\n\n"
            "## Getting Started\n1. Review project files and prerequisites.\n2. Start the local server.\n3. Invite team members to collaborate.\n\n"
            "## Contributing\nDeveloped with PairMind collaborative tools."
        )


def generate_documentation(doc_type: str, source_files_data: list, custom_prompt: str = "", project_info: dict = None) -> dict:
    """Generate professional documentation using AI if online, or structured scaffold if offline."""
    project_info = project_info or {}
    project_name = project_info.get("name", "Project")
    project_desc = project_info.get("description", "")
    language = project_info.get("language", "Generic")

    files_context = ""
    for f in source_files_data[:8]:  # Limit to 8 key files to avoid prompt overflow
        path = f.get('path', 'unknown')
        content = f.get('content', '')
        if len(content) > 3000:
            content = content[:3000] + "\n... [content truncated for brevity]"
        files_context += f"\n--- File: {path} ---\n```{language}\n{content}\n```\n"

    system_prompt = (
        "You are an expert technical writer and software documentation architect. "
        "Generate comprehensive, well-structured, production-ready Markdown documentation. "
        "Use clean Markdown headers, lists, code blocks, and tables. Do not mention which AI model you are."
    )

    user_prompt = (
        f"Generate professional '{doc_type}' documentation in Markdown format for the following project:\n"
        f"Project Name: {project_name}\n"
        f"Description: {project_desc}\n"
        f"Primary Language: {language}\n\n"
        f"Additional Instructions: {custom_prompt or 'Generate complete and thorough documentation.'}\n\n"
        f"Selected Source Files:\n{files_context}\n\n"
        "Please provide the complete documentation in Markdown."
    )

    # 1. Try Configured AI API
    if Config.AI_API_URL:
        try:
            headers = {"Content-Type": "application/json"}
            if Config.AI_API_KEY:
                headers["Authorization"] = f"Bearer {Config.AI_API_KEY}"
            
            payload = {
                "model": Config.AI_MODEL,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                "temperature": 0.3
            }
            res = requests.post(Config.AI_API_URL, json=payload, headers=headers, timeout=30)
            if res.status_code == 200:
                data = res.json()
                reply = data.get("choices", [{}])[0].get("message", {}).get("content", "")
                if reply:
                    return {"success": True, "document": reply, "is_ai_generated": True}
        except Exception:
            pass

    # 2. Try Local Ollama
    try:
        ollama_url = f"{Config.OLLAMA_BASE_URL.rstrip('/')}/api/generate"
        payload = {
            "model": Config.AI_MODEL,
            "prompt": f"{system_prompt}\n\nUser: {user_prompt}\nAssistant:",
            "stream": False
        }
        res = requests.post(ollama_url, json=payload, timeout=20)
        if res.status_code == 200:
            data = res.json()
            reply = data.get("response", "").strip()
            if reply:
                return {"success": True, "document": reply, "is_ai_generated": True}
    except Exception:
        pass

    # 3. Fallback to rich structured scaffold
    scaffold = build_offline_documentation(doc_type, source_files_data, project_info, custom_prompt)
    return {
        "success": True,
        "document": scaffold,
        "is_ai_generated": False,
        "is_fallback": True
    }

