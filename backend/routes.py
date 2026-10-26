import os
import uuid
import json
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, g

try:
    from .database import db
    from .models import (
        User, Project, CollaborationRoom, RoomMember,
        Permission, ProjectFile, ChatMessage, GitHubConnection,
        Milestone, Task, TaskComment, TaskActivity, ActivityEvent, Document,
        UserSetting, Plugin, UserPlugin, PluginSetting
    )
    from .auth import hash_password, verify_password, generate_token, jwt_required
    from .permissions import (
        ALL_PERMISSIONS, ROLE_DEFAULT_PERMISSIONS,
        set_member_role_and_defaults, check_room_permission, check_project_permission
    )
    from .code_runner import run_code
    from .ai_service import query_ai_assistant, generate_documentation
    from .analytics_service import get_project_analytics
    from .settings_service import (
        get_user_settings, update_user_settings, update_single_setting,
        reset_user_settings, validate_imported_settings, DEFAULT_SETTINGS
    )
    from .plugin_service import (
        get_available_plugins, install_plugin, uninstall_plugin,
        toggle_plugin, get_plugin_settings, update_plugin_settings,
        reset_plugin_settings, format_code_service
    )
    from .github_service import GitHubService
    from .config import Config
    from .gemini_service import (
        is_gemini_configured, get_ai_status,
        debug_code, improve_code, explain_code
    )
    from .ai_rate_limit import ai_rate_limiter
except ImportError:
    from database import db
    from models import (
        User, Project, CollaborationRoom, RoomMember,
        Permission, ProjectFile, ChatMessage, GitHubConnection,
        Milestone, Task, TaskComment, TaskActivity, ActivityEvent, Document,
        UserSetting, Plugin, UserPlugin, PluginSetting
    )
    from auth import hash_password, verify_password, generate_token, jwt_required
    from permissions import (
        ALL_PERMISSIONS, ROLE_DEFAULT_PERMISSIONS,
        set_member_role_and_defaults, check_room_permission, check_project_permission
    )
    from code_runner import run_code
    from ai_service import query_ai_assistant, generate_documentation
    from analytics_service import get_project_analytics
    from settings_service import (
        get_user_settings, update_user_settings, update_single_setting,
        reset_user_settings, validate_imported_settings, DEFAULT_SETTINGS
    )
    from plugin_service import (
        get_available_plugins, install_plugin, uninstall_plugin,
        toggle_plugin, get_plugin_settings, update_plugin_settings,
        reset_plugin_settings, format_code_service
    )
    from github_service import GitHubService
    from config import Config
    from gemini_service import (
        is_gemini_configured, get_ai_status,
        debug_code, improve_code, explain_code
    )
    from ai_rate_limit import ai_rate_limiter

api = Blueprint('api', __name__, url_prefix='/api')

def log_activity_event(project_id, user_id, event_type, title, description='', metadata=None):
    try:
        event = ActivityEvent(
            project_id=project_id,
            user_id=user_id,
            event_type=event_type,
            title=title,
            description=description,
            metadata_json=json.dumps(metadata or {})
        )
        db.session.add(event)
        db.session.commit()
        return event
    except Exception:
        db.session.rollback()
        return None

# ==========================================
# AUTHENTICATION ENDPOINTS
# ==========================================

@api.route('/auth/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    
    if not name or not email or not password:
        return jsonify({'error': 'Name, email, and password are required.'}), 400
    
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'An account with this email already exists.'}), 400
    
    user = User(
        name=name,
        email=email,
        password_hash=hash_password(password)
    )
    db.session.add(user)
    db.session.commit()
    
    token = generate_token(user)
    return jsonify({
        'message': 'Registration successful.',
        'token': token,
        'user': user.to_dict()
    }), 201

@api.route('/auth/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    
    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400
    
    user = User.query.filter_by(email=email).first()
    if not user or not verify_password(user.password_hash, password):
        return jsonify({'error': 'Invalid email or password.'}), 401
    
    token = generate_token(user)
    return jsonify({
        'message': 'Login successful.',
        'token': token,
        'user': user.to_dict()
    })

@api.route('/auth/me', methods=['GET'])
@jwt_required
def get_me():
    return jsonify({'user': g.current_user.to_dict()})


# ==========================================
# PROJECTS ENDPOINTS
# ==========================================

DEFAULT_PROJECT_TEMPLATES = {
    'python': {
        'main.py': '# PairMind Python Workspace\n\ndef greet(name):\n    return f"Hello, {name}! Welcome to PairMind."\n\nif __name__ == "__main__":\n    message = greet("Team")\n    print(message)\n    print("Collaborative execution successful!")\n',
        'README.md': '# Project Documentation\n\nWelcome to your collaborative workspace in PairMind!\n- Write code together in real time.\n- Track remote teammate cursors.\n- Run and debug directly from the console.\n'
    },
    'javascript': {
        'index.js': '// PairMind JavaScript Workspace\n\nfunction calculateStats(numbers) {\n    const sum = numbers.reduce((a, b) => a + b, 0);\n    const avg = sum / numbers.length;\n    return { sum, avg };\n}\n\nconst scores = [88, 92, 79, 95, 84];\nconsole.log("Calculated Stats:", calculateStats(scores));\n',
        'README.md': '# JavaScript Project\n\nRun with Node.js in the integrated console.\n'
    },
    'typescript': {
        'index.ts': '// PairMind TypeScript Workspace\n\ninterface Developer {\n    name: string;\n    role: string;\n    skills: string[];\n}\n\nconst teamLead: Developer = {\n    name: "Vardaan Arora",\n    role: "Project Lead",\n    skills: ["TypeScript", "Python", "WebSockets"]\n};\n\nconsole.log(`Lead: ${teamLead.name} (${teamLead.role})`);\nconsole.log(`Core Skills: ${teamLead.skills.join(", ")}`);\n',
        'README.md': '# TypeScript Project\n\nTyped, maintainable code executed with Node.js / tsx.\n'
    },
    'html': {
        'index.html': '<!DOCTYPE html>\n<html lang="en">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n    <title>PairMind Web Project</title>\n    <link rel="stylesheet" href="styles.css">\n</head>\n<body>\n    <div class="container">\n        <header>\n            <h1>Welcome to PairMind Live Web</h1>\n            <p class="subtitle">Real-time collaborative web development</p>\n        </header>\n        <main class="card">\n            <h2>Interactive Counter Demo</h2>\n            <p>Click below to test live script interactivity:</p>\n            <div class="counter-box">\n                <span id="counter-value">0</span>\n                <button id="counter-btn" onclick="increment()">Click Me!</button>\n            </div>\n        </main>\n        <footer>PairMind Collaborative Web Platform</footer>\n    </div>\n    <script src="script.js"></script>\n</body>\n</html>\n',
        'styles.css': '/* PairMind Web Stylesheet */\n* {\n    box-sizing: border-box;\n    margin: 0;\n    padding: 0;\n    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;\n}\nbody {\n    background: #0f172a;\n    color: #f8fafc;\n    display: flex;\n    justify-content: center;\n    align-items: center;\n    min-height: 100vh;\n    padding: 20px;\n}\n.container {\n    max-width: 500px;\n    width: 100%;\n    text-align: center;\n}\nheader h1 {\n    color: #818cf8;\n    font-size: 1.8rem;\n    margin-bottom: 6px;\n}\n.subtitle {\n    color: #94a3b8;\n    font-size: 0.9rem;\n    margin-bottom: 24px;\n}\n.card {\n    background: #1e293b;\n    padding: 24px;\n    border-radius: 12px;\n    border: 1px solid #334155;\n    box-shadow: 0 4px 12px rgba(0,0,0,0.3);\n}\n.card h2 {\n    font-size: 1.2rem;\n    color: #e2e8f0;\n    margin-bottom: 8px;\n}\n.counter-box {\n    margin-top: 16px;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 12px;\n}\n#counter-value {\n    font-size: 2.5rem;\n    font-weight: bold;\n    color: #38bdf8;\n}\nbutton {\n    background: #4f46e5;\n    color: white;\n    border: none;\n    padding: 10px 20px;\n    border-radius: 8px;\n    font-weight: 600;\n    cursor: pointer;\n    transition: background 0.2s;\n}\nbutton:hover {\n    background: #4338ca;\n}\nfooter {\n    margin-top: 24px;\n    font-size: 0.75rem;\n    color: #64748b;\n}\n',
        'script.js': '// PairMind Web Interactivity\nlet count = 0;\nfunction increment() {\n    count++;\n    document.getElementById("counter-value").innerText = count;\n}\nconsole.log("PairMind Live Web Script Initialized!");\n',
        'README.md': '# HTML5 / CSS3 Web Application\n\nEdit `index.html`, `styles.css`, and `script.js` simultaneously.\nUse the "Live Web Preview" tab to see real-time rendered results.\n'
    },
    'css': {
        'styles.css': '/* PairMind Standalone CSS Design System */\n:root {\n    --primary: #6366f1;\n    --secondary: #06b6d4;\n    --bg-dark: #0f172a;\n    --text-light: #f8fafc;\n    --border: #334155;\n}\n\n.hero-card {\n    background: linear-gradient(135deg, #1e1b4b, #0f172a);\n    border: 1px solid var(--border);\n    border-radius: 16px;\n    padding: 32px;\n    box-shadow: 0 10px 25px rgba(0,0,0,0.5);\n}\n\n.badge {\n    display: inline-block;\n    padding: 4px 12px;\n    border-radius: 9999px;\n    font-size: 0.75rem;\n    font-weight: 600;\n    background: rgba(99, 102, 241, 0.2);\n    color: #a5b4fc;\n    border: 1px solid rgba(99, 102, 241, 0.4);\n}\n',
        'index.html': '<!DOCTYPE html>\n<html>\n<head>\n    <link rel="stylesheet" href="styles.css">\n</head>\n<body>\n    <div class="hero-card">\n        <span class="badge">CSS3 Design System</span>\n        <h1 style="color: #f8fafc; margin-top: 12px;">Styled with PairMind CSS</h1>\n    </div>\n</body>\n</html>\n',
        'README.md': '# CSS3 Design System\n\nClean CSS styles with modern variables and layout structures.\n'
    },
    'c': {
        'main.c': '#include <stdio.h>\n\ntypedef struct {\n    char name[30];\n    int score;\n} Student;\n\nint main() {\n    printf("PairMind C Systems Environment Ready.\\n");\n    Student s1 = {"Vardaan Arora", 95};\n    printf("Student: %s | Score: %d\\n", s1.name, s1.score);\n    printf("Compiled with MinGW GCC.\\n");\n    return 0;\n}\n',
        'README.md': '# C Systems Programming Project\n\nCompiled with MinGW GCC and executed natively.\n'
    },
    'cpp': {
        'main.cpp': '#include <iostream>\n#include <vector>\n#include <numeric>\n\nint main() {\n    std::cout << "PairMind C++ Collaborative Environment\\n";\n    std::vector<int> numbers = {10, 20, 30, 40, 50};\n    int sum = std::accumulate(numbers.begin(), numbers.end(), 0);\n    std::cout << "Sum of elements: " << sum << std::endl;\n    return 0;\n}\n',
        'README.md': '# C++ Project\n\nCompiled with g++ and executed locally.\n'
    },
    'java': {
        'Main.java': 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("PairMind Java Environment Ready.");\n        List<String> team = Arrays.asList("Vardaan", "Soumya", "Shreya", "Syed");\n        System.out.println("Active Team Members: " + String.join(", ", team));\n    }\n}\n',
        'README.md': '# Java Project\n\nCompiled with javac and executed via JVM.\n'
    },
    'sql': {
        'queries.sql': '-- PairMind SQL Database Workspace\n-- Executed in-memory with real SQLite relational engine\n\nCREATE TABLE students (\n    id INTEGER PRIMARY KEY AUTOINCREMENT,\n    name TEXT NOT NULL,\n    email TEXT UNIQUE,\n    department TEXT,\n    gpa REAL\n);\n\nINSERT INTO students (name, email, department, gpa) VALUES\n    (\'Vardaan Arora\', \'vardaan@pairmind.local\', \'Computer Science\', 9.4),\n    (\'Soumya Sinha\', \'soumya@pairmind.local\', \'Computer Science\', 9.2),\n    (\'Shreya Kumari\', \'shreya@pairmind.local\', \'Computer Science\', 9.5),\n    (\'Syed Saif\', \'saif@pairmind.local\', \'Computer Science\', 9.1);\n\n-- Display all active students\nSELECT id, name, department, gpa FROM students ORDER BY gpa DESC;\n\n-- Aggregate Statistics\nSELECT COUNT(*) AS total_students, AVG(gpa) AS avg_gpa FROM students;\n',
        'README.md': '# SQL Database Queries\n\nExecute SQL scripts directly in the terminal to inspect relational tables.\n'
    },
    'rust': {
        'main.rs': '// PairMind Rust Workspace\n\nfn main() {\n    println!("PairMind Rust Environment Initialized!");\n    let team = vec!["Vardaan Arora", "Soumya Sinha", "Shreya Kumari", "Syed Saif"];\n    for (i, member) in team.iter().enumerate() {\n        println!("Member {}: {}", i + 1, member);\n    }\n}\n',
        'README.md': '# Rust Project\n\nHigh performance, memory-safe systems programming in Rust.\n'
    },
    'go': {
        'main.go': '// PairMind Go Workspace\npackage main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("PairMind Go Environment Active!")\n    team := []string{"Vardaan", "Soumya", "Shreya", "Syed"}\n    for idx, name := range team {\n        fmt.Printf("[%d] %s\\n", idx+1, name)\n    }\n}\n',
        'README.md': '# Go Project\n\nConcurrent, lightweight backend services with Go.\n'
    },
    'json': {
        'data.json': '{\n  "project": "PairMind",\n  "version": "1.0.0",\n  "team": [\n    { "name": "Vardaan Arora", "role": "Lead" },\n    { "name": "Soumya Sinha", "role": "Frontend" },\n    { "name": "Shreya Kumari", "role": "Backend" },\n    { "name": "Syed Saif", "role": "Media" }\n  ],\n  "settings": {\n    "realTimeSync": true,\n    "theme": "dark-vscode"\n  }\n}\n',
        'README.md': '# JSON Configuration\n\nStructured JSON data models and configurations.\n'
    },
    'markdown': {
        'README.md': '# PairMind Collaborative Workspace\n\nWelcome to your documentation project!\n\n## Features\n- Real-time synchronous editing\n- Remote cursor visibility\n- Instant AI analysis and explanations\n\n## Getting Started\n1. Share your room code with teammates.\n2. Work concurrently with live presences.\n',
    }
}

@api.route('/projects', methods=['GET'])
@jwt_required
def list_projects():
    owned = Project.query.filter_by(owner_id=g.current_user.id).all()
    
    member_rooms = RoomMember.query.filter_by(user_id=g.current_user.id).all()
    joined_project_ids = {m.room.project_id for m in member_rooms if m.room and m.room.project_id}
    joined = [db.session.get(Project, pid) for pid in joined_project_ids if pid not in {p.id for p in owned}]
    joined = [p for p in joined if p is not None]
    
    return jsonify({
        'owned_projects': [p.to_dict() for p in owned],
        'joined_projects': [p.to_dict() for p in joined]
    })

@api.route('/projects', methods=['POST'])
@jwt_required
def create_project():
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    description = data.get('description', '').strip()
    language = data.get('language', 'python').lower()
    
    # Participant capacity (2 to 50, default 10)
    raw_max = data.get('max_participants', 10)
    try:
        max_participants = int(raw_max)
        max_participants = max(2, min(50, max_participants))
    except (ValueError, TypeError):
        max_participants = 10
    
    if not name:
        return jsonify({'error': 'Project name is required.'}), 400
    
    project = Project(
        name=name,
        description=description,
        owner_id=g.current_user.id,
        language=language
    )
    db.session.add(project)
    db.session.flush()
    
    project_disk_dir = Config.PROJECT_FILES_DIR / str(project.id)
    project_disk_dir.mkdir(parents=True, exist_ok=True)
    
    templates = DEFAULT_PROJECT_TEMPLATES.get(language, DEFAULT_PROJECT_TEMPLATES['python'])
    for file_path, content in templates.items():
        pf = ProjectFile(
            project_id=project.id,
            file_path=file_path,
            content=content
        )
        db.session.add(pf)
        try:
            (project_disk_dir / file_path).write_text(content, encoding='utf-8')
        except Exception:
            pass
    
    room_code = str(uuid.uuid4())[:8].upper()
    room = CollaborationRoom(
        room_code=room_code,
        project_id=project.id,
        created_by=g.current_user.id,
        max_participants=max_participants
    )
    db.session.add(room)
    db.session.flush()
    
    owner_member = RoomMember(
        room_id=room.id,
        user_id=g.current_user.id,
        role='OWNER'
    )
    db.session.add(owner_member)
    db.session.flush()
    set_member_role_and_defaults(owner_member, 'OWNER')
    
    db.session.commit()
    
    return jsonify({
        'message': 'Project created successfully.',
        'project': project.to_dict(),
        'room': room.to_dict()
    }), 201

@api.route('/projects/<int:project_id>', methods=['GET'])
@jwt_required
def get_project(project_id):
    project = Project.query.get_or_404(project_id)
    if not check_project_permission(g.current_user.id, project.id, 'read_files'):
        return jsonify({'error': 'You do not have permission to view this project.'}), 403
    
    files = ProjectFile.query.filter_by(project_id=project.id).all()
    room = CollaborationRoom.query.filter_by(project_id=project.id).first()
    
    return jsonify({
        'project': project.to_dict(),
        'files': [f.to_dict(include_content=True) for f in files],
        'room': room.to_dict() if room else None
    })

@api.route('/projects/<int:project_id>', methods=['DELETE'])
@jwt_required
def delete_project(project_id):
    project = Project.query.get_or_404(project_id)
    if project.owner_id != g.current_user.id:
        return jsonify({'error': 'Only the project owner can delete this project.'}), 403
    
    project_disk_dir = Config.PROJECT_FILES_DIR / str(project.id)
    if project_disk_dir.exists():
        import shutil
        shutil.rmtree(project_disk_dir, ignore_errors=True)
    
    db.session.delete(project)
    db.session.commit()
    return jsonify({'message': 'Project deleted successfully.'})


# ==========================================
# FILE OPERATIONS (RBAC PROTECTED)
# ==========================================

@api.route('/projects/<int:project_id>/files', methods=['GET'])
@jwt_required
def list_project_files(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'read_files'):
        return jsonify({'error': 'You do not have permission to view files.'}), 403
    
    files = ProjectFile.query.filter_by(project_id=project_id).all()
    return jsonify({'files': [f.to_dict(include_content=False) for f in files]})

@api.route('/projects/<int:project_id>/files/content', methods=['GET'])
@jwt_required
def get_file_content(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'read_files'):
        return jsonify({'error': 'You do not have permission to read files.'}), 403
    
    file_path = request.args.get('path', '').strip()
    if not file_path:
        return jsonify({'error': 'File path is required.'}), 400
    
    file_record = ProjectFile.query.filter_by(project_id=project_id, file_path=file_path).first()
    if not file_record:
        return jsonify({'error': 'File not found.'}), 404
    
    return jsonify({'file': file_record.to_dict(include_content=True)})

@api.route('/projects/<int:project_id>/files', methods=['POST'])
@jwt_required
def create_file(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'create_files'):
        return jsonify({'error': 'You do not have permission to create files in this project.'}), 403
    
    data = request.get_json() or {}
    file_path = data.get('path', '').strip().replace('\\', '/')
    content = data.get('content', '')
    
    if not file_path:
        return jsonify({'error': 'File path is required.'}), 400
    
    existing = ProjectFile.query.filter_by(project_id=project_id, file_path=file_path).first()
    if existing:
        return jsonify({'error': f"File '{file_path}' already exists."}), 400
    
    new_file = ProjectFile(project_id=project_id, file_path=file_path, content=content)
    db.session.add(new_file)
    
    try:
        disk_file = Config.PROJECT_FILES_DIR / str(project_id) / file_path
        disk_file.parent.mkdir(parents=True, exist_ok=True)
        disk_file.write_text(content, encoding='utf-8')
    except Exception:
        pass
    
    db.session.commit()
    return jsonify({'message': 'File created successfully.', 'file': new_file.to_dict()}), 201

@api.route('/projects/<int:project_id>/files/content', methods=['POST'])
@jwt_required
def save_file_content(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'write_files'):
        return jsonify({'error': 'You have read-only access to this project.'}), 403
    
    data = request.get_json() or {}
    file_path = data.get('path', '').strip().replace('\\', '/')
    content = data.get('content', '')
    
    if not file_path:
        return jsonify({'error': 'File path is required.'}), 400
    
    file_record = ProjectFile.query.filter_by(project_id=project_id, file_path=file_path).first()
    if not file_record:
        file_record = ProjectFile(project_id=project_id, file_path=file_path, content=content)
        db.session.add(file_record)
    else:
        file_record.content = content
    
    try:
        disk_file = Config.PROJECT_FILES_DIR / str(project_id) / file_path
        disk_file.parent.mkdir(parents=True, exist_ok=True)
        disk_file.write_text(content, encoding='utf-8')
    except Exception:
        pass
    
    db.session.commit()
    return jsonify({'message': 'File saved successfully.', 'file': file_record.to_dict()})

@api.route('/projects/<int:project_id>/files/rename', methods=['PUT'])
@jwt_required
def rename_file(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'rename_files'):
        return jsonify({'error': 'You do not have permission to rename files.'}), 403
    
    data = request.get_json() or {}
    old_path = data.get('old_path', '').strip().replace('\\', '/')
    new_path = data.get('new_path', '').strip().replace('\\', '/')
    
    if not old_path or not new_path:
        return jsonify({'error': 'Old and new file paths are required.'}), 400
    
    file_record = ProjectFile.query.filter_by(project_id=project_id, file_path=old_path).first()
    if not file_record:
        return jsonify({'error': 'Source file not found.'}), 404
    
    if ProjectFile.query.filter_by(project_id=project_id, file_path=new_path).first():
        return jsonify({'error': f"A file with path '{new_path}' already exists."}), 400
    
    file_record.file_path = new_path
    
    try:
        old_disk = Config.PROJECT_FILES_DIR / str(project_id) / old_path
        new_disk = Config.PROJECT_FILES_DIR / str(project_id) / new_path
        if old_disk.exists():
            new_disk.parent.mkdir(parents=True, exist_ok=True)
            old_disk.rename(new_disk)
    except Exception:
        pass
    
    db.session.commit()
    return jsonify({'message': 'File renamed successfully.', 'file': file_record.to_dict()})

@api.route('/projects/<int:project_id>/files', methods=['DELETE'])
@jwt_required
def delete_file(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'delete_files'):
        return jsonify({'error': 'You do not have permission to delete files.'}), 403
    
    file_path = request.args.get('path', '').strip().replace('\\', '/')
    if not file_path:
        return jsonify({'error': 'File path is required.'}), 400
    
    file_record = ProjectFile.query.filter_by(project_id=project_id, file_path=file_path).first()
    if not file_record:
        return jsonify({'error': 'File not found.'}), 404
    
    try:
        disk_file = Config.PROJECT_FILES_DIR / str(project_id) / file_path
        if disk_file.exists():
            disk_file.unlink()
    except Exception:
        pass
    
    db.session.delete(file_record)
    db.session.commit()
    return jsonify({'message': 'File deleted successfully.'})


# ==========================================
# COLLABORATION ROOMS & PARTICIPANT CONTROL
# ==========================================

@api.route('/rooms/join', methods=['POST'])
@jwt_required
def join_room_by_code():
    data = request.get_json() or {}
    code = data.get('room_code', '').strip().upper()
    if not code:
        return jsonify({'error': 'Room code is required.'}), 400
    
    room = CollaborationRoom.query.filter_by(room_code=code).first()
    if not room:
        return jsonify({'error': 'Room not found. Please check the code.'}), 404
    
    member = RoomMember.query.filter_by(room_id=room.id, user_id=g.current_user.id).first()
    if not member:
        # Enforce room participant capacity
        current_members = RoomMember.query.filter_by(room_id=room.id).count()
        limit = room.max_participants if room.max_participants is not None else 10
        if current_members >= limit:
            return jsonify({
                'error': f'Room capacity reached ({current_members}/{limit} participants). No further participants may join.'
            }), 400

        initial_role = 'OWNER' if room.project.owner_id == g.current_user.id else 'EDITOR'
        member = RoomMember(
            room_id=room.id,
            user_id=g.current_user.id,
            role=initial_role
        )
        db.session.add(member)
        db.session.flush()
        set_member_role_and_defaults(member, initial_role)
        db.session.commit()
    
    return jsonify({
        'message': 'Joined room successfully.',
        'room': room.to_dict(),
        'project': room.project.to_dict(),
        'my_membership': member.to_dict()
    })

@api.route('/rooms/<room_code>/capacity', methods=['PUT'])
@jwt_required
def update_room_capacity(room_code):
    room = CollaborationRoom.query.filter_by(room_code=room_code.upper()).first_or_404()
    if room.project.owner_id != g.current_user.id:
        return jsonify({'error': 'Only the project owner can update room capacity.'}), 403
    
    data = request.get_json() or {}
    raw_max = data.get('max_participants', 10)
    try:
        new_max = max(2, min(50, int(raw_max)))
    except (ValueError, TypeError):
        return jsonify({'error': 'Invalid participant capacity.'}), 400
    
    room.max_participants = new_max
    db.session.commit()
    return jsonify({
        'message': f'Room capacity updated to {new_max} participants.',
        'room': room.to_dict()
    })

@api.route('/rooms/<room_code>', methods=['GET'])
@jwt_required
def get_room_details(room_code):
    room = CollaborationRoom.query.filter_by(room_code=room_code.upper()).first_or_404()
    
    member = RoomMember.query.filter_by(room_id=room.id, user_id=g.current_user.id).first()
    if not member and room.project.owner_id != g.current_user.id:
        return jsonify({'error': 'You are not a member of this collaboration room.'}), 403
    
    if not member and room.project.owner_id == g.current_user.id:
        member = RoomMember(room_id=room.id, user_id=g.current_user.id, role='OWNER')
        db.session.add(member)
        db.session.flush()
        set_member_role_and_defaults(member, 'OWNER')
        db.session.commit()
    
    return jsonify({
        'room': room.to_dict(),
        'project': room.project.to_dict(),
        'my_membership': member.to_dict()
    })

@api.route('/rooms/<room_code>/participants', methods=['GET'])
@jwt_required
def list_participants(room_code):
    room = CollaborationRoom.query.filter_by(room_code=room_code.upper()).first_or_404()
    members = RoomMember.query.filter_by(room_id=room.id).all()
    return jsonify({'participants': [m.to_dict() for m in members]})

@api.route('/rooms/<room_code>/participants/<int:member_id>/role', methods=['PUT'])
@jwt_required
def update_participant_role(room_code, member_id):
    room = CollaborationRoom.query.filter_by(room_code=room_code.upper()).first_or_404()
    
    if not check_room_permission(g.current_user.id, room.id, 'manage_participants'):
        return jsonify({'error': 'You do not have permission to manage participants.'}), 403
    
    target_member = RoomMember.query.get_or_404(member_id)
    if target_member.room_id != room.id:
        return jsonify({'error': 'Participant not found in this room.'}), 404
    
    if target_member.user_id == room.project.owner_id and g.current_user.id != room.project.owner_id:
        return jsonify({'error': 'Cannot modify the project owner.'}), 403
    
    data = request.get_json() or {}
    new_role = data.get('role', '').upper()
    if new_role not in ['OWNER', 'EDITOR', 'VIEWER']:
        return jsonify({'error': 'Invalid role specified.'}), 400
    
    if target_member.user_id == room.project.owner_id and new_role != 'OWNER':
        return jsonify({'error': 'Project owner cannot demote their own role.'}), 400
    
    set_member_role_and_defaults(target_member, new_role)
    db.session.commit()
    
    return jsonify({
        'message': f"Role updated to {new_role}.",
        'participant': target_member.to_dict()
    })

@api.route('/rooms/<room_code>/participants/<int:member_id>/permissions', methods=['PUT'])
@jwt_required
def update_participant_permissions(room_code, member_id):
    room = CollaborationRoom.query.filter_by(room_code=room_code.upper()).first_or_404()
    
    if not check_room_permission(g.current_user.id, room.id, 'manage_participants'):
        return jsonify({'error': 'You do not have permission to manage participant permissions.'}), 403
    
    target_member = RoomMember.query.get_or_404(member_id)
    if target_member.room_id != room.id:
        return jsonify({'error': 'Participant not found in this room.'}), 404
    
    if target_member.user_id == room.project.owner_id:
        return jsonify({'error': 'Cannot restrict project owner permissions.'}), 400
    
    data = request.get_json() or {}
    permissions_update = data.get('permissions', {})
    
    for perm_name, allowed in permissions_update.items():
        if perm_name in ALL_PERMISSIONS:
            perm = Permission.query.filter_by(room_member_id=target_member.id, permission_name=perm_name).first()
            if perm:
                perm.allowed = bool(allowed)
            else:
                db.session.add(Permission(room_member_id=target_member.id, permission_name=perm_name, allowed=bool(allowed)))
    
    db.session.commit()
    return jsonify({
        'message': 'Permissions updated successfully.',
        'participant': target_member.to_dict()
    })

@api.route('/rooms/<room_code>/participants/<int:member_id>', methods=['DELETE'])
@jwt_required
def remove_participant(room_code, member_id):
    room = CollaborationRoom.query.filter_by(room_code=room_code.upper()).first_or_404()
    
    if not check_room_permission(g.current_user.id, room.id, 'manage_participants'):
        return jsonify({'error': 'You do not have permission to remove participants.'}), 403
    
    target_member = RoomMember.query.get_or_404(member_id)
    if target_member.room_id != room.id:
        return jsonify({'error': 'Participant not found in this room.'}), 404
    
    if target_member.user_id == room.project.owner_id:
        return jsonify({'error': 'Cannot remove the project owner from the room.'}), 400
    
    removed_user_id = target_member.user_id
    db.session.delete(target_member)
    db.session.commit()
    
    return jsonify({
        'message': 'Participant removed successfully.',
        'removed_user_id': removed_user_id
    })


# ==========================================
# CHAT MESSAGES
# ==========================================

@api.route('/chat/<room_code>/messages', methods=['GET'])
@jwt_required
def get_chat_history(room_code):
    room = CollaborationRoom.query.filter_by(room_code=room_code.upper()).first_or_404()
    messages = ChatMessage.query.filter_by(room_id=room.id).order_by(ChatMessage.created_at.asc()).limit(100).all()
    return jsonify({'messages': [m.to_dict() for m in messages]})


# ==========================================
# CODE EXECUTION (RBAC PROTECTED)
# ==========================================

@api.route('/code/run', methods=['POST'])
@jwt_required
def execute_program():
    data = request.get_json() or {}
    project_id = data.get('project_id')
    language = data.get('language', 'python')
    code = data.get('code', '')
    stdin_input = data.get('stdin', '')
    
    if not project_id:
        return jsonify({'error': 'Project ID is required.'}), 400
    
    if not check_project_permission(g.current_user.id, project_id, 'run_code'):
        return jsonify({
            'success': False,
            'error': 'You do not have permission to execute code in this project.'
        }), 403
    
    result = run_code(language=language, code=code, stdin_input=stdin_input)
    return jsonify(result)


# ==========================================
# GEMINI AI ASSISTANT (RBAC & RATE-LIMITED)
# ==========================================

@api.route('/ai/status', methods=['GET'])
@jwt_required
def ai_status():
    """Returns AI Assistant status, model info, and configuration state."""
    status = get_ai_status()
    return jsonify(status)

@api.route('/ai/debug', methods=['POST'])
@jwt_required
def ai_debug():
    """Debug code section or file with root cause analysis and corrected code."""
    data = request.get_json() or {}
    project_id = data.get('project_id')
    
    # 1. RBAC permission check
    if project_id and not check_project_permission(g.current_user.id, project_id, 'use_ai'):
        return jsonify({
            'success': False,
            'error': 'You do not have permission to use the AI Assistant in this project.'
        }), 403

    # 2. Rate limit check (20 req / min)
    allowed, retry_after = ai_rate_limiter.is_allowed(g.current_user.id)
    if not allowed:
        return jsonify({
            'success': False,
            'error': f"AI request limit reached. Please wait {retry_after} seconds before trying again.",
            'retry_after': retry_after
        }), 429

    # 3. Request validation
    code = data.get('code', '')
    if not code or not code.strip():
        return jsonify({'success': False, 'error': 'No code was provided for debugging.'}), 400
    if len(code) > 50000:
        return jsonify({'success': False, 'error': 'Code exceeds maximum supported limit of 50,000 characters.'}), 400

    language = (data.get('language') or 'plaintext').strip()
    error_message = (data.get('error_message') or data.get('errorMessage') or '')[:5000]
    file_path = (data.get('file_path') or data.get('filePath') or '')[:255]
    is_selection = bool(data.get('is_selection') or data.get('isSelection'))

    # 4. Execute debug via Gemini
    result = debug_code(
        code=code,
        language=language,
        error_message=error_message,
        file_path=file_path,
        is_selection=is_selection
    )
    return jsonify(result)

@api.route('/ai/improve', methods=['POST'])
@jwt_required
def ai_improve():
    """Analyze code for maintainability, performance, readability, and best practices."""
    data = request.get_json() or {}
    project_id = data.get('project_id')

    # 1. RBAC permission check
    if project_id and not check_project_permission(g.current_user.id, project_id, 'use_ai'):
        return jsonify({
            'success': False,
            'error': 'You do not have permission to use the AI Assistant in this project.'
        }), 403

    # 2. Rate limit check
    allowed, retry_after = ai_rate_limiter.is_allowed(g.current_user.id)
    if not allowed:
        return jsonify({
            'success': False,
            'error': f"AI request limit reached. Please wait {retry_after} seconds before trying again.",
            'retry_after': retry_after
        }), 429

    # 3. Request validation
    code = data.get('code', '')
    if not code or not code.strip():
        return jsonify({'success': False, 'error': 'No code was provided for improvement.'}), 400
    if len(code) > 50000:
        return jsonify({'success': False, 'error': 'Code exceeds maximum supported limit of 50,000 characters.'}), 400

    language = (data.get('language') or 'plaintext').strip()
    focus_area = (data.get('focus_area') or data.get('focusArea') or '')[:200]
    file_path = (data.get('file_path') or data.get('filePath') or '')[:255]
    is_selection = bool(data.get('is_selection') or data.get('isSelection'))

    # 4. Execute improvement via Gemini
    result = improve_code(
        code=code,
        language=language,
        focus_area=focus_area,
        file_path=file_path,
        is_selection=is_selection
    )
    return jsonify(result)

@api.route('/ai/explain', methods=['POST'])
@jwt_required
def ai_explain():
    """Explain code across beginner, detailed, or line-by-line modes with follow-up support."""
    data = request.get_json() or {}
    project_id = data.get('project_id')

    # 1. RBAC permission check
    if project_id and not check_project_permission(g.current_user.id, project_id, 'use_ai'):
        return jsonify({
            'success': False,
            'error': 'You do not have permission to use the AI Assistant in this project.'
        }), 403

    # 2. Rate limit check
    allowed, retry_after = ai_rate_limiter.is_allowed(g.current_user.id)
    if not allowed:
        return jsonify({
            'success': False,
            'error': f"AI request limit reached. Please wait {retry_after} seconds before trying again.",
            'retry_after': retry_after
        }), 429

    # 3. Request validation
    code = data.get('code', '')
    if not code or not code.strip():
        return jsonify({'success': False, 'error': 'No code was provided to explain.'}), 400
    if len(code) > 50000:
        return jsonify({'success': False, 'error': 'Code exceeds maximum supported limit of 50,000 characters.'}), 400

    language = (data.get('language') or 'plaintext').strip()
    mode = (data.get('mode') or 'detailed').strip().lower()
    if mode not in ('beginner', 'detailed', 'line_by_line'):
        mode = 'detailed'

    follow_up = (data.get('follow_up') or data.get('followUp') or '')[:1000]
    previous_explanation = data.get('previous_explanation') or data.get('previousExplanation')
    file_path = (data.get('file_path') or data.get('filePath') or '')[:255]
    is_selection = bool(data.get('is_selection') or data.get('isSelection'))

    # 4. Execute explanation via Gemini
    result = explain_code(
        code=code,
        language=language,
        mode=mode,
        follow_up=follow_up,
        previous_explanation=previous_explanation,
        file_path=file_path,
        is_selection=is_selection
    )
    return jsonify(result)

@api.route('/ai/query', methods=['POST'])
@jwt_required
def ai_query():
    """Legacy compatibility endpoint routing to Gemini or offline provider."""
    data = request.get_json() or {}
    project_id = data.get('project_id')
    action = data.get('action', 'ask')
    code = data.get('code', '')
    prompt = data.get('prompt', '')
    context = data.get('context', {})
    
    if project_id and not check_project_permission(g.current_user.id, project_id, 'use_ai'):
        return jsonify({
            'success': False,
            'response': 'You do not have permission to use the AI Assistant.'
        }), 403
    
    # Route to Gemini if configured
    if is_gemini_configured():
        lang = context.get('language', 'plaintext')
        err_msg = context.get('error', '')
        if action == 'debug':
            res = debug_code(code, lang, error_message=err_msg)
            return jsonify({
                'success': res.get('success', False),
                'response': res.get('explanation') or res.get('summary') or res.get('suggested_fix', ''),
                'data': res
            })
        elif action in ('optimize', 'improve'):
            res = improve_code(code, lang)
            return jsonify({
                'success': res.get('success', False),
                'response': res.get('summary', ''),
                'data': res
            })
        elif action in ('explain', 'explain_error'):
            res = explain_code(code, lang, mode='detailed')
            return jsonify({
                'success': res.get('success', False),
                'response': res.get('overview', ''),
                'data': res
            })

    # Fallback to general query assistant
    result = query_ai_assistant(action=action, code=code, prompt=prompt, context=context)
    return jsonify(result)


# ==========================================
# GITHUB INTEGRATION (RBAC & TOKEN SECURE)
# ==========================================

@api.route('/github/status', methods=['GET'])
@jwt_required
def github_status():
    conn = GitHubConnection.query.filter_by(user_id=g.current_user.id).first()
    if not conn:
        return jsonify({'connected': False})
    
    return jsonify({
        'connected': True,
        'username': conn.github_username,
        'connected_at': conn.created_at.isoformat() if conn.created_at else None
    })

@api.route('/github/connect', methods=['POST'])
@jwt_required
def github_connect():
    data = request.get_json() or {}
    token = data.get('token', '').strip()
    if not token:
        return jsonify({'error': 'GitHub personal access token is required.'}), 400
    
    gh = GitHubService(token)
    verify_res = gh.verify_token()
    if not verify_res.get('valid'):
        return jsonify({'error': f"Failed to authenticate with GitHub: {verify_res.get('error')}"}), 400
    
    conn = GitHubConnection.query.filter_by(user_id=g.current_user.id).first()
    if not conn:
        conn = GitHubConnection(
            user_id=g.current_user.id,
            github_username=verify_res['username'],
            securely_managed_token=token
        )
        db.session.add(conn)
    else:
        conn.github_username = verify_res['username']
        conn.securely_managed_token = token
    
    db.session.commit()
    return jsonify({
        'message': 'GitHub account connected successfully.',
        'username': verify_res['username'],
        'name': verify_res.get('name'),
        'avatar_url': verify_res.get('avatar_url')
    })

@api.route('/github/disconnect', methods=['DELETE'])
@jwt_required
def github_disconnect():
    conn = GitHubConnection.query.filter_by(user_id=g.current_user.id).first()
    if conn:
        db.session.delete(conn)
        db.session.commit()
    return jsonify({'message': 'GitHub account disconnected.'})

@api.route('/github/repos', methods=['GET'])
@jwt_required
def github_list_repos():
    conn = GitHubConnection.query.filter_by(user_id=g.current_user.id).first()
    if not conn:
        return jsonify({'error': 'GitHub account not connected.'}), 400
    
    gh = GitHubService(conn.securely_managed_token)
    repos = gh.list_repositories()
    return jsonify({'repositories': repos})

@api.route('/github/create-repo', methods=['POST'])
@jwt_required
def github_create_repo():
    conn = GitHubConnection.query.filter_by(user_id=g.current_user.id).first()
    if not conn:
        return jsonify({'error': 'GitHub account not connected.'}), 400
    
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    description = data.get('description', '').strip()
    private = bool(data.get('private', False))
    
    if not name:
        return jsonify({'error': 'Repository name is required.'}), 400
    
    gh = GitHubService(conn.securely_managed_token)
    res = gh.create_repository(name=name, description=description, private=private)
    if not res.get('success'):
        return jsonify({'error': res.get('error', 'Failed to create repository')}), 400
    
    return jsonify(res), 201

@api.route('/github/push', methods=['POST'])
@jwt_required
def github_push_project():
    data = request.get_json() or {}
    project_id = data.get('project_id')
    repo_full_name = data.get('repo_full_name', '').strip()
    commit_message = data.get('commit_message', 'Updated project files from PairMind').strip()
    
    if not project_id or not repo_full_name:
        return jsonify({'error': 'Project ID and repository full name (owner/repo) are required.'}), 400
    
    if not check_project_permission(g.current_user.id, project_id, 'push_to_github'):
        return jsonify({'error': 'You do not have permission to push this project to GitHub.'}), 403
    
    conn = GitHubConnection.query.filter_by(user_id=g.current_user.id).first()
    if not conn:
        return jsonify({'error': 'Please connect your GitHub account in settings or workspace before pushing.'}), 400
    
    files = ProjectFile.query.filter_by(project_id=project_id).all()
    if not files:
        return jsonify({'error': 'Project contains no files to push.'}), 400
    
    files_payload = [{'path': f.file_path, 'content': f.content} for f in files]
    
    gh = GitHubService(conn.securely_managed_token)
    push_res = gh.push_files(repo_full_name=repo_full_name, files=files_payload, commit_message=commit_message)
    
    if not push_res.get('success'):
        return jsonify({'error': push_res.get('error', 'Push failed')}), 400
    
    return jsonify(push_res)


# ==========================================
# PROJECT MANAGEMENT: TASKS & MILESTONES
# ==========================================

@api.route('/projects/<int:project_id>/tasks', methods=['GET'])
@jwt_required
def get_project_tasks(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'view_tasks'):
        return jsonify({'error': 'You do not have permission to view tasks.'}), 403
    
    query = Task.query.filter_by(project_id=project_id)
    
    # Filter by status
    status_filter = request.args.get('status')
    if status_filter:
        query = query.filter(Task.status == status_filter)
        
    # Filter by priority
    priority_filter = request.args.get('priority')
    if priority_filter:
        query = query.filter(Task.priority == priority_filter)
        
    # Filter by assignee
    assignee_id = request.args.get('assignee_id')
    if assignee_id:
        try:
            query = query.filter(Task.assignee_id == int(assignee_id))
        except ValueError:
            pass
            
    # Filter by milestone
    milestone_id = request.args.get('milestone_id')
    if milestone_id:
        try:
            query = query.filter(Task.milestone_id == int(milestone_id))
        except ValueError:
            pass
            
    # Search by keyword
    search = request.args.get('search', '').strip()
    if search:
        search_term = f"%{search}%"
        query = query.filter(Task.title.ilike(search_term) | Task.description.ilike(search_term))
        
    tasks = query.order_by(Task.order_index.asc(), Task.created_at.asc()).all()
    return jsonify({'tasks': [t.to_dict() for t in tasks]})


@api.route('/projects/<int:project_id>/tasks', methods=['POST'])
@jwt_required
def create_project_task(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'create_tasks'):
        return jsonify({'error': 'You do not have permission to create tasks in this project.'}), 403
    
    data = request.get_json() or {}
    title = data.get('title', '').strip()
    if not title:
        return jsonify({'error': 'Task title is required.'}), 400
    
    description = data.get('description', '').strip()
    status = data.get('status', 'To Do')
    priority = data.get('priority', 'Medium')
    assignee_id = data.get('assignee_id')
    milestone_id = data.get('milestone_id')
    due_date_str = data.get('due_date')
    related_files = data.get('related_files', [])
    checklist = data.get('checklist', [])
    
    due_date = None
    if due_date_str:
        try:
            due_date = datetime.fromisoformat(due_date_str.replace('Z', '+00:00'))
        except Exception:
            pass

    # Count existing tasks in the same status for ordering
    existing_count = Task.query.filter_by(project_id=project_id, status=status).count()

    task = Task(
        project_id=project_id,
        milestone_id=milestone_id if milestone_id else None,
        title=title,
        description=description,
        status=status,
        priority=priority,
        creator_id=g.current_user.id,
        assignee_id=assignee_id if assignee_id else None,
        due_date=due_date,
        order_index=existing_count
    )
    task.set_related_files(related_files)
    task.set_checklist(checklist)
    
    db.session.add(task)
    db.session.commit()
    
    # Record Task Activity & Project Event
    act = TaskActivity(
        task_id=task.id,
        user_id=g.current_user.id,
        action='created_task',
        details=f"Task '{title}' created in {status}."
    )
    db.session.add(act)
    db.session.commit()
    
    log_activity_event(
        project_id=project_id,
        user_id=g.current_user.id,
        event_type='task',
        title=f"Created task: {title}",
        description=f"Assigned with priority {priority}",
        metadata={'task_id': task.id, 'status': status}
    )
    
    return jsonify(task.to_dict(include_details=True)), 201


@api.route('/tasks/<int:task_id>', methods=['GET'])
@jwt_required
def get_task_details(task_id):
    task = db.session.get(Task, task_id)
    if not task:
        return jsonify({'error': 'Task not found.'}), 404
        
    if not check_project_permission(g.current_user.id, task.project_id, 'view_tasks'):
        return jsonify({'error': 'You do not have permission to view this task.'}), 403
        
    return jsonify(task.to_dict(include_details=True))


@api.route('/tasks/<int:task_id>', methods=['PUT'])
@jwt_required
def update_task(task_id):
    task = db.session.get(Task, task_id)
    if not task:
        return jsonify({'error': 'Task not found.'}), 404
        
    if not check_project_permission(g.current_user.id, task.project_id, 'update_tasks'):
        return jsonify({'error': 'You do not have permission to update tasks in this project.'}), 403
        
    data = request.get_json() or {}
    changes = []
    
    if 'title' in data and data['title'].strip():
        if task.title != data['title'].strip():
            changes.append(f"title changed to '{data['title'].strip()}'")
            task.title = data['title'].strip()
            
    if 'description' in data:
        task.description = data['description'].strip()
        
    if 'status' in data and data['status'] != task.status:
        changes.append(f"status changed from '{task.status}' to '{data['status']}'")
        task.status = data['status']
        
    if 'priority' in data and data['priority'] != task.priority:
        changes.append(f"priority changed to '{data['priority']}'")
        task.priority = data['priority']
        
    if 'assignee_id' in data:
        new_assignee_id = data['assignee_id'] if data['assignee_id'] else None
        if task.assignee_id != new_assignee_id:
            task.assignee_id = new_assignee_id
            assignee_user = db.session.get(User, new_assignee_id) if new_assignee_id else None
            assignee_name = assignee_user.name if assignee_user else 'Unassigned'
            changes.append(f"assignee updated to {assignee_name}")
            
    if 'milestone_id' in data:
        task.milestone_id = data['milestone_id'] if data['milestone_id'] else None
        
    if 'due_date' in data:
        due_str = data['due_date']
        if due_str:
            try:
                task.due_date = datetime.fromisoformat(due_str.replace('Z', '+00:00'))
            except Exception:
                pass
        else:
            task.due_date = None
            
    if 'related_files' in data:
        task.set_related_files(data['related_files'])
        
    if 'checklist' in data:
        task.set_checklist(data['checklist'])
        
    if 'order_index' in data:
        task.order_index = int(data['order_index'])

    db.session.commit()
    
    if changes:
        details_str = ", ".join(changes)
        act = TaskActivity(
            task_id=task.id,
            user_id=g.current_user.id,
            action='updated_task',
            details=details_str
        )
        db.session.add(act)
        db.session.commit()
        
        log_activity_event(
            project_id=task.project_id,
            user_id=g.current_user.id,
            event_type='task',
            title=f"Updated task: {task.title}",
            description=details_str,
            metadata={'task_id': task.id, 'status': task.status}
        )

    return jsonify(task.to_dict(include_details=True))


@api.route('/tasks/<int:task_id>/status', methods=['POST'])
@jwt_required
def update_task_status(task_id):
    """Quick endpoint for Kanban drag-and-drop status and order updates."""
    task = db.session.get(Task, task_id)
    if not task:
        return jsonify({'error': 'Task not found.'}), 404
        
    if not check_project_permission(g.current_user.id, task.project_id, 'update_tasks'):
        return jsonify({'error': 'You do not have permission to move tasks.'}), 403
        
    data = request.get_json() or {}
    new_status = data.get('status')
    order_index = data.get('order_index')
    
    if not new_status:
        return jsonify({'error': 'Status is required.'}), 400
        
    old_status = task.status
    task.status = new_status
    if order_index is not None:
        try:
            task.order_index = int(order_index)
        except ValueError:
            pass
            
    db.session.commit()
    
    if old_status != new_status:
        act = TaskActivity(
            task_id=task.id,
            user_id=g.current_user.id,
            action='status_changed',
            details=f"Moved from '{old_status}' to '{new_status}'"
        )
        db.session.add(act)
        db.session.commit()
        
        log_activity_event(
            project_id=task.project_id,
            user_id=g.current_user.id,
            event_type='task',
            title=f"Moved '{task.title}' to {new_status}",
            description=f"Status changed from {old_status} to {new_status}",
            metadata={'task_id': task.id, 'old_status': old_status, 'new_status': new_status}
        )

    return jsonify(task.to_dict())


@api.route('/tasks/<int:task_id>', methods=['DELETE'])
@jwt_required
def delete_task(task_id):
    task = db.session.get(Task, task_id)
    if not task:
        return jsonify({'error': 'Task not found.'}), 404
        
    if not check_project_permission(g.current_user.id, task.project_id, 'update_tasks'):
        return jsonify({'error': 'You do not have permission to delete tasks in this project.'}), 403
        
    project_id = task.project_id
    title = task.title
    
    db.session.delete(task)
    db.session.commit()
    
    log_activity_event(
        project_id=project_id,
        user_id=g.current_user.id,
        event_type='task',
        title=f"Deleted task: {title}",
        description="Task removed from project"
    )
    
    return jsonify({'message': 'Task deleted successfully.'})


@api.route('/tasks/<int:task_id>/comments', methods=['POST'])
@jwt_required
def add_task_comment(task_id):
    task = db.session.get(Task, task_id)
    if not task:
        return jsonify({'error': 'Task not found.'}), 404
        
    if not check_project_permission(g.current_user.id, task.project_id, 'view_tasks'):
        return jsonify({'error': 'You do not have permission to comment on tasks in this project.'}), 403
        
    data = request.get_json() or {}
    comment_text = data.get('comment', '').strip()
    if not comment_text:
        return jsonify({'error': 'Comment cannot be empty.'}), 400
        
    comment = TaskComment(
        task_id=task_id,
        user_id=g.current_user.id,
        comment=comment_text
    )
    db.session.add(comment)
    
    act = TaskActivity(
        task_id=task_id,
        user_id=g.current_user.id,
        action='added_comment',
        details=f"Added comment: {comment_text[:60]}..."
    )
    db.session.add(act)
    db.session.commit()
    
    return jsonify(comment.to_dict()), 201


@api.route('/tasks/<int:task_id>/checklist/toggle', methods=['POST'])
@jwt_required
def toggle_task_checklist(task_id):
    task = db.session.get(Task, task_id)
    if not task:
        return jsonify({'error': 'Task not found.'}), 404
        
    if not check_project_permission(g.current_user.id, task.project_id, 'update_tasks'):
        return jsonify({'error': 'You do not have permission to update task checklist.'}), 403
        
    data = request.get_json() or {}
    item_id = str(data.get('item_id', ''))
    completed = bool(data.get('completed', False))
    
    checklist = task.get_checklist()
    updated = False
    for item in checklist:
        if str(item.get('id', '')) == item_id:
            item['completed'] = completed
            updated = True
            break
            
    if updated:
        task.set_checklist(checklist)
        db.session.commit()
        
    return jsonify(task.to_dict(include_details=True))


# ==========================================
# MILESTONES ENDPOINTS
# ==========================================

@api.route('/projects/<int:project_id>/milestones', methods=['GET'])
@jwt_required
def get_project_milestones(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'view_tasks'):
        return jsonify({'error': 'You do not have permission to view milestones.'}), 403
        
    milestones = Milestone.query.filter_by(project_id=project_id).order_by(Milestone.created_at.asc()).all()
    return jsonify({'milestones': [m.to_dict(include_tasks=True) for m in milestones]})


@api.route('/projects/<int:project_id>/milestones', methods=['POST'])
@jwt_required
def create_project_milestone(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'manage_milestones'):
        return jsonify({'error': 'You do not have permission to manage milestones in this project.'}), 403
        
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'error': 'Milestone name is required.'}), 400
        
    description = data.get('description', '').strip()
    status = data.get('status', 'Planning')
    start_date_str = data.get('start_date')
    end_date_str = data.get('end_date')
    
    start_date = None
    if start_date_str:
        try:
            start_date = datetime.fromisoformat(start_date_str.replace('Z', '+00:00'))
        except Exception:
            pass
            
    end_date = None
    if end_date_str:
        try:
            end_date = datetime.fromisoformat(end_date_str.replace('Z', '+00:00'))
        except Exception:
            pass

    milestone = Milestone(
        project_id=project_id,
        name=name,
        description=description,
        status=status,
        start_date=start_date,
        end_date=end_date
    )
    db.session.add(milestone)
    db.session.commit()
    
    log_activity_event(
        project_id=project_id,
        user_id=g.current_user.id,
        event_type='milestone',
        title=f"Created milestone: {name}",
        description=f"Status: {status}",
        metadata={'milestone_id': milestone.id}
    )
    
    return jsonify(milestone.to_dict()), 201


@api.route('/milestones/<int:milestone_id>', methods=['PUT'])
@jwt_required
def update_milestone(milestone_id):
    milestone = db.session.get(Milestone, milestone_id)
    if not milestone:
        return jsonify({'error': 'Milestone not found.'}), 404
        
    if not check_project_permission(g.current_user.id, milestone.project_id, 'manage_milestones'):
        return jsonify({'error': 'You do not have permission to manage milestones.'}), 403
        
    data = request.get_json() or {}
    if 'name' in data and data['name'].strip():
        milestone.name = data['name'].strip()
    if 'description' in data:
        milestone.description = data['description'].strip()
    if 'status' in data:
        milestone.status = data['status']
    if 'start_date' in data:
        s_str = data['start_date']
        if s_str:
            try:
                milestone.start_date = datetime.fromisoformat(s_str.replace('Z', '+00:00'))
            except Exception:
                pass
        else:
            milestone.start_date = None
    if 'end_date' in data:
        e_str = data['end_date']
        if e_str:
            try:
                milestone.end_date = datetime.fromisoformat(e_str.replace('Z', '+00:00'))
            except Exception:
                pass
        else:
            milestone.end_date = None

    db.session.commit()
    
    log_activity_event(
        project_id=milestone.project_id,
        user_id=g.current_user.id,
        event_type='milestone',
        title=f"Updated milestone: {milestone.name}",
        description=f"Current status: {milestone.status}",
        metadata={'milestone_id': milestone.id}
    )
    
    return jsonify(milestone.to_dict())


@api.route('/milestones/<int:milestone_id>', methods=['DELETE'])
@jwt_required
def delete_milestone(milestone_id):
    milestone = db.session.get(Milestone, milestone_id)
    if not milestone:
        return jsonify({'error': 'Milestone not found.'}), 404
        
    if not check_project_permission(g.current_user.id, milestone.project_id, 'manage_milestones'):
        return jsonify({'error': 'You do not have permission to manage milestones.'}), 403
        
    project_id = milestone.project_id
    name = milestone.name
    
    # Detach linked tasks before deleting milestone
    Task.query.filter_by(milestone_id=milestone.id).update({'milestone_id': None})
    db.session.delete(milestone)
    db.session.commit()
    
    log_activity_event(
        project_id=project_id,
        user_id=g.current_user.id,
        event_type='milestone',
        title=f"Deleted milestone: {name}",
        description="Milestone removed from project"
    )
    
    return jsonify({'message': 'Milestone deleted successfully.'})


# ==========================================
# PROJECT ACTIVITY FEED
# ==========================================

@api.route('/projects/<int:project_id>/activity', methods=['GET'])
@jwt_required
def get_project_activity(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'read_files'):
        return jsonify({'error': 'You do not have access to this project.'}), 403
        
    limit = request.args.get('limit', 50, type=int)
    event_type = request.args.get('event_type')
    
    query = ActivityEvent.query.filter_by(project_id=project_id)
    if event_type:
        query = query.filter(ActivityEvent.event_type == event_type)
        
    events = query.order_by(ActivityEvent.created_at.desc()).limit(limit).all()
    return jsonify({'events': [e.to_dict() for e in events]})


# ==========================================
# TEAM ANALYTICS ENDPOINT
# ==========================================

@api.route('/projects/<int:project_id>/analytics', methods=['GET'])
@jwt_required
def get_analytics(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'view_analytics'):
        return jsonify({'error': 'You do not have permission to view project analytics.'}), 403
        
    date_range = request.args.get('range', 'all')
    if date_range not in ('7d', '30d', '90d', 'all'):
        date_range = 'all'
        
    analytics_data = get_project_analytics(project_id, date_range=date_range)
    if not analytics_data:
        return jsonify({'error': 'Project not found.'}), 404
        
    return jsonify(analytics_data)


# ==========================================
# DOCUMENTATION GENERATOR ENDPOINTS
# ==========================================

@api.route('/projects/<int:project_id>/documents', methods=['GET'])
@jwt_required
def get_project_documents(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'view_documents'):
        return jsonify({'error': 'You do not have permission to view documents.'}), 403
        
    docs = Document.query.filter_by(project_id=project_id).order_by(Document.updated_at.desc()).all()
    return jsonify({'documents': [d.to_dict(include_content=False) for d in docs]})


@api.route('/projects/<int:project_id>/documents', methods=['POST'])
@jwt_required
def create_project_document(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'edit_documents'):
        return jsonify({'error': 'You do not have permission to create documents in this project.'}), 403
        
    data = request.get_json() or {}
    title = data.get('title', '').strip()
    if not title:
        return jsonify({'error': 'Document title is required.'}), 400
        
    doc_type = data.get('document_type', 'README')
    content = data.get('content', '')
    source_files = data.get('source_files', [])
    
    doc = Document(
        project_id=project_id,
        created_by=g.current_user.id,
        title=title,
        document_type=doc_type,
        content=content
    )
    doc.set_source_files(source_files)
    
    db.session.add(doc)
    db.session.commit()
    
    log_activity_event(
        project_id=project_id,
        user_id=g.current_user.id,
        event_type='document',
        title=f"Created document: {title}",
        description=f"Type: {doc_type}",
        metadata={'document_id': doc.id}
    )
    
    return jsonify(doc.to_dict(include_content=True)), 201


@api.route('/documents/<int:document_id>', methods=['GET'])
@jwt_required
def get_document_details(document_id):
    doc = db.session.get(Document, document_id)
    if not doc:
        return jsonify({'error': 'Document not found.'}), 404
        
    if not check_project_permission(g.current_user.id, doc.project_id, 'view_documents'):
        return jsonify({'error': 'You do not have permission to view this document.'}), 403
        
    return jsonify(doc.to_dict(include_content=True))


@api.route('/documents/<int:document_id>', methods=['PUT'])
@jwt_required
def update_document(document_id):
    doc = db.session.get(Document, document_id)
    if not doc:
        return jsonify({'error': 'Document not found.'}), 404
        
    if not check_project_permission(g.current_user.id, doc.project_id, 'edit_documents'):
        return jsonify({'error': 'You do not have permission to edit this document.'}), 403
        
    data = request.get_json() or {}
    if 'title' in data and data['title'].strip():
        doc.title = data['title'].strip()
    if 'document_type' in data:
        doc.document_type = data['document_type']
    if 'content' in data:
        doc.content = data['content']
    if 'source_files' in data:
        doc.set_source_files(data['source_files'])
        
    db.session.commit()
    
    log_activity_event(
        project_id=doc.project_id,
        user_id=g.current_user.id,
        event_type='document',
        title=f"Updated document: {doc.title}",
        description=f"Type: {doc.document_type}",
        metadata={'document_id': doc.id}
    )
    
    return jsonify(doc.to_dict(include_content=True))


@api.route('/documents/<int:document_id>', methods=['DELETE'])
@jwt_required
def delete_document(document_id):
    doc = db.session.get(Document, document_id)
    if not doc:
        return jsonify({'error': 'Document not found.'}), 404
        
    if not check_project_permission(g.current_user.id, doc.project_id, 'edit_documents'):
        return jsonify({'error': 'You do not have permission to delete this document.'}), 403
        
    project_id = doc.project_id
    title = doc.title
    
    db.session.delete(doc)
    db.session.commit()
    
    log_activity_event(
        project_id=project_id,
        user_id=g.current_user.id,
        event_type='document',
        title=f"Deleted document: {title}",
        description="Document removed from project"
    )
    
    return jsonify({'message': 'Document deleted successfully.'})


@api.route('/projects/<int:project_id>/documents/generate', methods=['POST'])
@jwt_required
def generate_project_document(project_id):
    if not check_project_permission(g.current_user.id, project_id, 'generate_documents'):
        return jsonify({'error': 'You do not have permission to generate documents.'}), 403
        
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({'error': 'Project not found.'}), 404
        
    data = request.get_json() or {}
    doc_type = data.get('document_type', 'README')
    selected_paths = data.get('source_files', [])
    custom_prompt = data.get('custom_prompt', '').strip()
    
    # Retrieve source files
    if selected_paths:
        files = ProjectFile.query.filter(ProjectFile.project_id == project_id, ProjectFile.file_path.in_(selected_paths)).all()
    else:
        files = ProjectFile.query.filter_by(project_id=project_id).all()
        
    files_payload = [{'path': f.file_path, 'content': f.content} for f in files]
    project_info = {
        'name': project.name,
        'description': project.description,
        'language': project.language
    }
    
    result = generate_documentation(
        doc_type=doc_type,
        source_files_data=files_payload,
        custom_prompt=custom_prompt,
        project_info=project_info
    )
    
    return jsonify(result)


@api.route('/documents/<int:document_id>/save-to-project', methods=['POST'])
@jwt_required
def save_document_to_project_files(document_id):
    """Save a document directly into the project's Monaco workspace file tree."""
    doc = db.session.get(Document, document_id)
    if not doc:
        return jsonify({'error': 'Document not found.'}), 404
        
    if not check_project_permission(g.current_user.id, doc.project_id, 'create_files'):
        return jsonify({'error': 'You do not have permission to create or modify project files.'}), 403
        
    data = request.get_json() or {}
    file_path = data.get('file_path', '').strip()
    if not file_path:
        # Default filename based on document type
        ext = '.md'
        clean_title = doc.title.lower().replace(' ', '_')
        if not clean_title.endswith('.md'):
            clean_title += ext
        file_path = f"docs/{clean_title}" if doc.document_type != 'README' else 'README.md'

    # Normalize path
    file_path = file_path.strip().lstrip('/')
    
    project_file = ProjectFile.query.filter_by(project_id=doc.project_id, file_path=file_path).first()
    if project_file:
        project_file.content = doc.content
    else:
        project_file = ProjectFile(
            project_id=doc.project_id,
            file_path=file_path,
            content=doc.content
        )
        db.session.add(project_file)
        
    db.session.commit()
    
    log_activity_event(
        project_id=doc.project_id,
        user_id=g.current_user.id,
        event_type='file',
        title=f"Saved document to file: {file_path}",
        description=f"Generated from '{doc.title}'",
        metadata={'file_path': file_path, 'document_id': doc.id}
    )
    
    return jsonify({
        'message': f"Document successfully saved to project as '{file_path}'.",
        'file': project_file.to_dict()
    })

# ============================================================================
# USER PROFILE & OWN WORKS ROUTES
# ============================================================================

@api.route('/user/works', methods=['GET'])
@jwt_required
def get_user_works():
    user = g.current_user
    
    # 1. Owned Projects
    owned_projects_raw = Project.query.filter_by(owner_id=user.id).order_by(Project.updated_at.desc()).all()
    owned_projects = []
    for p in owned_projects_raw:
        room_code = p.rooms[0].room_code if p.rooms else None
        owned_projects.append({
            'id': p.id,
            'name': p.name,
            'description': p.description,
            'language': p.language,
            'role': 'OWNER',
            'room_code': room_code,
            'file_count': len(p.files),
            'task_count': len(p.tasks),
            'document_count': len(p.documents),
            'created_at': p.created_at.isoformat() if p.created_at else None,
            'updated_at': p.updated_at.isoformat() if p.updated_at else None
        })

    # 2. Collaborative Projects (joined as room member where user is not the owner)
    collaborative_projects = []
    memberships = RoomMember.query.filter_by(user_id=user.id).all()
    seen_project_ids = set()
    for m in memberships:
        room = m.room
        if room and room.project and room.project.owner_id != user.id:
            proj = room.project
            if proj.id not in seen_project_ids:
                seen_project_ids.add(proj.id)
                collaborative_projects.append({
                    'id': proj.id,
                    'name': proj.name,
                    'description': proj.description,
                    'language': proj.language,
                    'role': m.role,
                    'room_code': room.room_code,
                    'owner_name': proj.owner.name if proj.owner else 'Unknown',
                    'file_count': len(proj.files),
                    'task_count': len(proj.tasks),
                    'document_count': len(proj.documents),
                    'created_at': proj.created_at.isoformat() if proj.created_at else None,
                    'updated_at': proj.updated_at.isoformat() if proj.updated_at else None
                })

    # 3. Assigned Tasks across all projects
    assigned_tasks_raw = Task.query.filter_by(assignee_id=user.id).order_by(Task.updated_at.desc()).all()
    assigned_tasks = []
    for t in assigned_tasks_raw:
        t_dict = t.to_dict()
        t_dict['project_name'] = t.project.name if t.project else 'Unknown Project'
        assigned_tasks.append(t_dict)

    # 4. Authored Documents
    authored_docs_raw = Document.query.filter_by(created_by=user.id).order_by(Document.updated_at.desc()).all()
    authored_documents = []
    for d in authored_docs_raw:
        d_dict = d.to_dict(include_content=False)
        d_dict['project_name'] = d.project.name if d.project else 'Unknown Project'
        authored_documents.append(d_dict)

    # 5. Recent Activity Events
    activity_raw = ActivityEvent.query.filter_by(user_id=user.id).order_by(ActivityEvent.created_at.desc()).limit(20).all()
    recent_activity = []
    for a in activity_raw:
        a_dict = a.to_dict()
        a_dict['project_name'] = a.project.name if a.project else 'Unknown Project'
        recent_activity.append(a_dict)

    # 6. Overall Stats
    completed_tasks = sum(1 for t in assigned_tasks if t['status'] == 'Done')
    pending_tasks = len(assigned_tasks) - completed_tasks

    return jsonify({
        'user': user.to_dict(),
        'owned_projects': owned_projects,
        'collaborative_projects': collaborative_projects,
        'assigned_tasks': assigned_tasks,
        'authored_documents': authored_documents,
        'recent_activity': recent_activity,
        'summary': {
            'total_owned_projects': len(owned_projects),
            'total_collaborative_projects': len(collaborative_projects),
            'total_assigned_tasks': len(assigned_tasks),
            'completed_tasks': completed_tasks,
            'pending_tasks': pending_tasks,
            'total_authored_documents': len(authored_documents)
        }
    })

@api.route('/user/profile', methods=['PUT'])
@jwt_required
def update_user_profile():
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    avatar = data.get('avatar', '').strip()

    if not name:
        return jsonify({'error': 'Display name cannot be empty.'}), 400

    g.current_user.name = name
    if avatar:
        g.current_user.avatar = avatar
    db.session.commit()

    return jsonify({
        'message': 'Profile updated successfully.',
        'user': g.current_user.to_dict()
    })

@api.route('/user/password', methods=['PUT'])
@jwt_required
def change_user_password():
    data = request.get_json() or {}
    current_password = data.get('current_password', '')
    new_password = data.get('new_password', '')

    if not current_password or not new_password:
        return jsonify({'error': 'Current password and new password are required.'}), 400

    if not verify_password(g.current_user.password_hash, current_password):
        return jsonify({'error': 'Current password is incorrect.'}), 400

    if len(new_password) < 6:
        return jsonify({'error': 'New password must be at least 6 characters long.'}), 400

    g.current_user.password_hash = hash_password(new_password)
    db.session.commit()

    return jsonify({'message': 'Password changed successfully.'})

# ============================================================================
# APPLICATION SETTINGS ROUTES
# ============================================================================

@api.route('/settings', methods=['GET'])
@jwt_required
def get_settings():
    settings = get_user_settings(g.current_user.id)
    return jsonify({'settings': settings})

@api.route('/settings', methods=['PUT'])
@jwt_required
def update_settings():
    data = request.get_json() or {}
    try:
        updated = update_user_settings(g.current_user.id, data)
        return jsonify({'message': 'Settings updated successfully.', 'settings': updated})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/settings/<category>/<key>', methods=['PUT'])
@jwt_required
def update_setting_item(category, key):
    data = request.get_json() or {}
    if 'value' not in data:
        return jsonify({'error': 'Field "value" is required.'}), 400
    try:
        updated = update_single_setting(g.current_user.id, category, key, data['value'])
        return jsonify({'message': f'Setting {category}.{key} updated.', 'settings': updated})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/settings/reset', methods=['POST'])
@jwt_required
def reset_settings():
    try:
        reset_val = reset_user_settings(g.current_user.id)
        return jsonify({'message': 'Settings reset to default values.', 'settings': reset_val})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/settings/export', methods=['GET'])
@jwt_required
def export_settings():
    settings = get_user_settings(g.current_user.id)
    export_data = {
        'pairmind_version': '2.0.0',
        'exported_at': datetime.now(timezone.utc).isoformat(),
        'user_email': g.current_user.email,
        'settings': settings
    }
    return jsonify(export_data)

@api.route('/settings/import', methods=['POST'])
@jwt_required
def import_settings():
    data = request.get_json() or {}
    settings_payload = data.get('settings', data)
    try:
        sanitized = validate_imported_settings(settings_payload)
        updated = update_user_settings(g.current_user.id, sanitized)
        return jsonify({'message': 'Settings imported and applied successfully.', 'settings': updated})
    except Exception as e:
        return jsonify({'error': f'Invalid settings payload: {str(e)}'}), 400

# ============================================================================
# PLUGIN & EXTENSION SYSTEM ROUTES
# ============================================================================

@api.route('/plugins', methods=['GET'])
@jwt_required
def get_plugins():
    plugins = get_available_plugins(g.current_user.id)
    return jsonify({'plugins': plugins})

@api.route('/plugins/<plugin_id>', methods=['GET'])
@jwt_required
def get_single_plugin(plugin_id):
    plugins = get_available_plugins(g.current_user.id)
    found = next((p for p in plugins if p['id'] == plugin_id), None)
    if not found:
        return jsonify({'error': f"Plugin '{plugin_id}' not found."}), 404
    return jsonify({'plugin': found})

@api.route('/plugins/<plugin_id>/install', methods=['POST'])
@jwt_required
def install_plugin_route(plugin_id):
    try:
        res = install_plugin(g.current_user.id, plugin_id)
        return jsonify({'message': f"Plugin '{plugin_id}' installed successfully.", 'plugin': res})
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/plugins/<plugin_id>/uninstall', methods=['POST'])
@jwt_required
def uninstall_plugin_route(plugin_id):
    try:
        res = uninstall_plugin(g.current_user.id, plugin_id)
        return jsonify({'message': f"Plugin '{plugin_id}' uninstalled.", 'plugin': res})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/plugins/<plugin_id>/toggle', methods=['PUT'])
@jwt_required
def toggle_plugin_route(plugin_id):
    data = request.get_json() or {}
    enabled = bool(data.get('enabled', False))
    try:
        res = toggle_plugin(g.current_user.id, plugin_id, enabled)
        return jsonify({'message': f"Plugin {'enabled' if enabled else 'disabled'}.", 'plugin': res})
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/plugins/<plugin_id>/settings', methods=['GET'])
@jwt_required
def get_plugin_settings_route(plugin_id):
    try:
        res = get_plugin_settings(g.current_user.id, plugin_id)
        return jsonify(res)
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/plugins/<plugin_id>/settings', methods=['PUT'])
@jwt_required
def update_plugin_settings_route(plugin_id):
    data = request.get_json() or {}
    settings_payload = data.get('settings', data)
    try:
        res = update_plugin_settings(g.current_user.id, plugin_id, settings_payload)
        return jsonify({'message': 'Plugin settings updated successfully.', 'settings': res})
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/plugins/<plugin_id>/settings/reset', methods=['POST'])
@jwt_required
def reset_plugin_settings_route(plugin_id):
    try:
        res = reset_plugin_settings(g.current_user.id, plugin_id)
        return jsonify({'message': 'Plugin settings reset to defaults.', 'settings': res})
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/plugins/format-code', methods=['POST'])
@jwt_required
def format_code_route():
    data = request.get_json() or {}
    code = data.get('code', '')
    language = data.get('language', 'python')
    options = data.get('options', {})
    res = format_code_service(language=language, code=code, options=options)
    return jsonify(res)

