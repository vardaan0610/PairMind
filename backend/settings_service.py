import copy
from datetime import datetime, timezone

try:
    from .database import db
    from .models import UserSetting, User
except ImportError:
    from database import db
    from models import UserSetting, User

DEFAULT_SETTINGS = {
    'appearance': {
        'theme': 'system',           # 'light', 'dark', 'system'
        'accent_color': 'indigo',    # 'indigo', 'blue', 'emerald', 'purple', 'amber', 'rose'
        'density': 'comfortable',    # 'comfortable', 'compact'
        'sidebar_collapsed': False
    },
    'account': {
        'avatar': 'avatar-1',
        'bio': 'Software Engineering Student'
    },
    'editor': {
        'font_size': 13,
        'font_family': "'Fira Code', 'Cascadia Code', Consolas, monospace",
        'tab_size': 4,
        'insert_spaces': True,
        'word_wrap': 'on',           # 'on', 'off'
        'minimap': True,
        'format_on_save': False,
        'auto_save_delay': 2000,
        'cursor_style': 'line',      # 'line', 'block', 'underline'
        'bracket_colorization': True,
        'line_numbers': 'on'         # 'on', 'off', 'relative'
    },
    'workspace': {
        'default_view': 'workspace', # 'workspace', 'management', 'analytics', 'docs'
        'default_landing': 'dashboard',
        'file_explorer_auto_reveal': True,
        'confirm_delete_files': True,
        'confirm_leave_room': True,
        'recent_projects_count': 6,
        'default_task_view': 'kanban' # 'kanban', 'list'
    },
    'notifications': {
        'task_assignments': True,
        'task_updates': True,
        'chat_mentions': True,
        'project_invitations': True,
        'github_results': True,
        'doc_generation': True,
        'plugin_alerts': True,
        'collaboration_events': True
    },
    'privacy': {
        'show_online_status': True,
        'show_live_cursor': True,
        'show_current_file_line': True,
        'allow_project_invitations': True
    },
    'ai': {
        'enabled': True,
        'response_style': 'balanced',     # 'balanced', 'concise', 'detailed', 'academic'
        'max_response_length': 'medium',  # 'short', 'medium', 'long'
        'allow_source_files': True,
        'confirm_before_send': False
    },
    'github': {
        'default_repo_visibility': 'private', # 'private', 'public'
        'commit_notifications': True
    },
    'accessibility': {
        'text_scale': 'standard',         # 'standard', 'large', 'extra-large'
        'high_contrast': False,
        'reduced_motion': False,
        'enhanced_focus': True
    },
    'data_storage': {
        'telemetry_enabled': False
    }
}

def deep_merge(base: dict, updates: dict) -> dict:
    """Recursively merge updates into a base dictionary."""
    result = copy.deepcopy(base)
    for k, v in updates.items():
        if k in result and isinstance(result[k], dict) and isinstance(v, dict):
            result[k] = deep_merge(result[k], v)
        else:
            result[k] = v
    return result

def get_user_settings(user_id: int) -> dict:
    """Retrieve user settings merged with safe defaults."""
    record = UserSetting.query.filter_by(user_id=user_id).first()
    if not record:
        record = UserSetting(user_id=user_id)
        record.set_settings(DEFAULT_SETTINGS)
        db.session.add(record)
        db.session.commit()
        return DEFAULT_SETTINGS

    stored = record.get_settings()
    # Ensure any newly introduced settings fields are filled with defaults
    merged = deep_merge(DEFAULT_SETTINGS, stored)
    return merged

def update_user_settings(user_id: int, updates: dict) -> dict:
    """Validate and update user settings."""
    if not isinstance(updates, dict):
        raise ValueError("Settings updates must be a dictionary")

    record = UserSetting.query.filter_by(user_id=user_id).first()
    if not record:
        record = UserSetting(user_id=user_id)
        current = copy.deepcopy(DEFAULT_SETTINGS)
    else:
        current = record.get_settings()
        current = deep_merge(DEFAULT_SETTINGS, current)

    # Sanitize and merge updates
    merged = deep_merge(current, updates)
    record.set_settings(merged)
    record.updated_at = datetime.now(timezone.utc)
    db.session.add(record)
    db.session.commit()
    return merged

def update_single_setting(user_id: int, category: str, key: str, value) -> dict:
    """Update a specific setting in a category."""
    settings = get_user_settings(user_id)
    if category not in settings:
        settings[category] = {}
    settings[category][key] = value
    return update_user_settings(user_id, settings)

def reset_user_settings(user_id: int) -> dict:
    """Reset user settings back to initial defaults."""
    record = UserSetting.query.filter_by(user_id=user_id).first()
    if not record:
        record = UserSetting(user_id=user_id)
    record.set_settings(DEFAULT_SETTINGS)
    record.updated_at = datetime.now(timezone.utc)
    db.session.add(record)
    db.session.commit()
    return DEFAULT_SETTINGS

def validate_imported_settings(imported_data: dict) -> dict:
    """Validate and sanitize an imported settings JSON structure."""
    if not isinstance(imported_data, dict):
        raise ValueError("Imported data must be a JSON object.")
    
    # Filter only known top-level categories
    clean_settings = copy.deepcopy(DEFAULT_SETTINGS)
    for cat, values in imported_data.items():
        if cat in DEFAULT_SETTINGS and isinstance(values, dict):
            for k, v in values.items():
                if k in DEFAULT_SETTINGS[cat]:
                    # Type checking to prevent corrupted configs
                    default_type = type(DEFAULT_SETTINGS[cat][k])
                    if isinstance(v, default_type):
                        clean_settings[cat][k] = v
    return clean_settings
