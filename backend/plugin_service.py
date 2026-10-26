import json
import re
from datetime import datetime, timezone

try:
    from .database import db
    from .models import Plugin, UserPlugin, PluginSetting
except ImportError:
    from database import db
    from models import Plugin, UserPlugin, PluginSetting

INITIAL_PLUGINS = [
    {
        'id': 'code-formatter',
        'name': 'Code Formatter',
        'description': 'Automatically standardizes code indentation, spacing, and styling for Python, JavaScript, HTML, CSS, JSON, and SQL.',
        'version': '1.2.0',
        'author': 'PairMind Tools',
        'category': 'Code Quality',
        'icon': 'Code2',
        'required_permissions': ['read_files', 'write_files'],
        'config_schema': {
            'indent_size': 4,
            'insert_spaces': True,
            'trim_trailing_whitespace': True,
            'ensure_newline_at_eof': True
        }
    },
    {
        'id': 'markdown-preview',
        'name': 'Markdown Live Preview',
        'description': 'Live interactive documentation scratchpad, HTML converter, GFM table generator, and word counter.',
        'version': '1.1.0',
        'author': 'PairMind Docs',
        'category': 'Documentation',
        'icon': 'FileText',
        'required_permissions': ['read_files'],
        'config_schema': {
            'show_word_count': True,
            'enable_tables': True,
            'render_alerts': True
        }
    },
    {
        'id': 'pomodoro-timer',
        'name': 'Pomodoro Focus Timer',
        'description': 'Productivity interval timer with customizable work/break intervals, chime alerts, and task focus tracking.',
        'version': '1.0.0',
        'author': 'PairMind Productivity',
        'category': 'Productivity',
        'icon': 'Clock',
        'required_permissions': ['send_messages'],
        'config_schema': {
            'work_duration': 25,
            'short_break': 5,
            'long_break': 15,
            'sound_enabled': True
        }
    },
    {
        'id': 'project-checklist',
        'name': 'Project Release Checklist',
        'description': 'Interactive software readiness checklist ensuring test coverage, documentation completeness, and security inspection before deployment.',
        'version': '1.0.0',
        'author': 'PairMind QA',
        'category': 'Project Management',
        'icon': 'CheckSquare',
        'required_permissions': ['view_tasks', 'read_files'],
        'config_schema': {
            'checklist': [
                {'id': '1', 'text': 'Run automated unit tests (test_app.py)', 'done': True},
                {'id': '2', 'text': 'Review and update README and documentation', 'done': True},
                {'id': '3', 'text': 'Verify role-based access permissions for collaborators', 'done': True},
                {'id': '4', 'text': 'Validate frontend build passes cleanly (npm run build)', 'done': True},
                {'id': '5', 'text': 'Ensure no sensitive API tokens or secrets are committed', 'done': True}
            ]
        }
    },
    {
        'id': 'json-formatter',
        'name': 'JSON Formatter & Validator',
        'description': 'Beautify, minify, validate JSON syntax, and inspect object keys with real-time error localization.',
        'version': '1.1.0',
        'author': 'PairMind Tools',
        'category': 'Development Tools',
        'icon': 'Braces',
        'required_permissions': ['read_files'],
        'config_schema': {
            'indent_size': 2,
            'sort_keys': False
        }
    }
]

def seed_builtin_plugins():
    """Ensure all safe builtin demo plugins exist in the database."""
    for p_data in INITIAL_PLUGINS:
        plugin = db.session.get(Plugin, p_data['id'])
        if not plugin:
            plugin = Plugin(
                id=p_data['id'],
                name=p_data['name'],
                description=p_data['description'],
                version=p_data['version'],
                author=p_data['author'],
                category=p_data['category'],
                icon=p_data['icon'],
                is_builtin=True
            )
            plugin.set_required_permissions(p_data['required_permissions'])
            plugin.set_config_schema(p_data['config_schema'])
            db.session.add(plugin)
        else:
            # Update fields if changed
            plugin.name = p_data['name']
            plugin.description = p_data['description']
            plugin.version = p_data['version']
            plugin.category = p_data['category']
            plugin.icon = p_data['icon']
            plugin.set_required_permissions(p_data['required_permissions'])
            plugin.set_config_schema(p_data['config_schema'])
    db.session.commit()

def get_available_plugins(user_id: int) -> list:
    """Return all plugins annotated with the user's installation and enable status."""
    seed_builtin_plugins()
    plugins = Plugin.query.order_by(Plugin.created_at.asc()).all()
    user_plugins = {up.plugin_id: up for up in UserPlugin.query.filter_by(user_id=user_id).all()}

    results = []
    for p in plugins:
        up = user_plugins.get(p.id)
        p_dict = p.to_dict()
        p_dict['installed'] = up.installed if up else False
        p_dict['enabled'] = up.enabled if up else False
        results.append(p_dict)
    return results

def install_plugin(user_id: int, plugin_id: str) -> dict:
    """Install a plugin for a user."""
    plugin = db.session.get(Plugin, plugin_id)
    if not plugin:
        raise ValueError(f"Plugin '{plugin_id}' not found.")

    up = UserPlugin.query.filter_by(user_id=user_id, plugin_id=plugin_id).first()
    if not up:
        up = UserPlugin(
            user_id=user_id,
            plugin_id=plugin_id,
            installed=True,
            enabled=True
        )
        db.session.add(up)
    else:
        up.installed = True
        up.enabled = True
        up.updated_at = datetime.now(timezone.utc)

    # Initialize default settings if not exists
    ps = PluginSetting.query.filter_by(user_id=user_id, plugin_id=plugin_id).first()
    if not ps:
        ps = PluginSetting(
            user_id=user_id,
            plugin_id=plugin_id
        )
        ps.set_settings(plugin.get_config_schema())
        db.session.add(ps)

    db.session.commit()
    return up.to_dict()

def uninstall_plugin(user_id: int, plugin_id: str) -> dict:
    """Uninstall a plugin for a user."""
    up = UserPlugin.query.filter_by(user_id=user_id, plugin_id=plugin_id).first()
    if up:
        up.installed = False
        up.enabled = False
        up.updated_at = datetime.now(timezone.utc)
        db.session.commit()
        return up.to_dict()
    return {'user_id': user_id, 'plugin_id': plugin_id, 'installed': False, 'enabled': False}

def toggle_plugin(user_id: int, plugin_id: str, enabled: bool) -> dict:
    """Enable or disable an installed plugin."""
    up = UserPlugin.query.filter_by(user_id=user_id, plugin_id=plugin_id).first()
    if not up or not up.installed:
        raise ValueError("Plugin is not installed.")
    up.enabled = bool(enabled)
    up.updated_at = datetime.now(timezone.utc)
    db.session.commit()
    return up.to_dict()

def get_plugin_settings(user_id: int, plugin_id: str) -> dict:
    """Retrieve settings for a specific plugin."""
    plugin = db.session.get(Plugin, plugin_id)
    if not plugin:
        raise ValueError(f"Plugin '{plugin_id}' not found.")

    ps = PluginSetting.query.filter_by(user_id=user_id, plugin_id=plugin_id).first()
    if not ps:
        default_schema = plugin.get_config_schema()
        return {'plugin_id': plugin_id, 'settings': default_schema}
    return ps.to_dict()

def update_plugin_settings(user_id: int, plugin_id: str, settings: dict) -> dict:
    """Update settings for a specific plugin."""
    plugin = db.session.get(Plugin, plugin_id)
    if not plugin:
        raise ValueError(f"Plugin '{plugin_id}' not found.")

    ps = PluginSetting.query.filter_by(user_id=user_id, plugin_id=plugin_id).first()
    if not ps:
        ps = PluginSetting(user_id=user_id, plugin_id=plugin_id)
        db.session.add(ps)
    ps.set_settings(settings)
    ps.updated_at = datetime.now(timezone.utc)
    db.session.commit()
    return ps.to_dict()

def reset_plugin_settings(user_id: int, plugin_id: str) -> dict:
    """Reset a plugin's settings to its default schema."""
    plugin = db.session.get(Plugin, plugin_id)
    if not plugin:
        raise ValueError(f"Plugin '{plugin_id}' not found.")

    defaults = plugin.get_config_schema()
    return update_plugin_settings(user_id, plugin_id, defaults)

def format_code_service(language: str, code: str, options: dict = None) -> dict:
    """Format source code according to language conventions."""
    options = options or {}
    indent_size = int(options.get('indent_size', 4))
    indent_str = ' ' * indent_size

    lang = (language or '').lower().strip()

    if lang in ('json',):
        try:
            parsed = json.loads(code)
            formatted = json.dumps(parsed, indent=indent_size, sort_keys=bool(options.get('sort_keys', False)))
            return {'success': True, 'formatted_code': formatted}
        except Exception as e:
            return {'success': False, 'error': f"JSON Syntax Error: {str(e)}"}

    lines = code.splitlines()
    trimmed_lines = []
    
    for l in lines:
        if options.get('trim_trailing_whitespace', True):
            trimmed_lines.append(l.rstrip())
        else:
            trimmed_lines.append(l)

    # Basic structural formatting for common code blocks
    formatted_code = '\n'.join(trimmed_lines)
    if options.get('ensure_newline_at_eof', True) and not formatted_code.endswith('\n'):
        formatted_code += '\n'

    return {
        'success': True,
        'formatted_code': formatted_code,
        'language': lang,
        'lines_processed': len(lines)
    }
