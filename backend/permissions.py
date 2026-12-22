try:
    from .database import db
    from .models import RoomMember, Permission, CollaborationRoom, Project
except ImportError:
    from database import db
    from models import RoomMember, Permission, CollaborationRoom, Project

ALL_PERMISSIONS = [
    'read_files',
    'write_files',
    'create_files',
    'rename_files',
    'delete_files',
    'run_code',
    'use_ai',
    'send_messages',
    'join_calls',
    'push_to_github',
    'manage_participants',
    'view_tasks',
    'create_tasks',
    'update_tasks',
    'manage_milestones',
    'view_analytics',
    'view_documents',
    'edit_documents',
    'generate_documents'
]

ROLE_DEFAULT_PERMISSIONS = {
    'OWNER': {perm: True for perm in ALL_PERMISSIONS},
    'EDITOR': {
        'read_files': True,
        'write_files': True,
        'create_files': True,
        'rename_files': True,
        'delete_files': False,
        'run_code': True,
        'use_ai': True,
        'send_messages': True,
        'join_calls': True,
        'push_to_github': False,
        'manage_participants': False,
        'view_tasks': True,
        'create_tasks': True,
        'update_tasks': True,
        'manage_milestones': True,
        'view_analytics': True,
        'view_documents': True,
        'edit_documents': True,
        'generate_documents': True
    },
    'VIEWER': {
        'read_files': True,
        'write_files': False,
        'create_files': False,
        'rename_files': False,
        'delete_files': False,
        'run_code': False,
        'use_ai': True,
        'send_messages': True,
        'join_calls': True,
        'push_to_github': False,
        'manage_participants': False,
        'view_tasks': True,
        'create_tasks': False,
        'update_tasks': False,
        'manage_milestones': False,
        'view_analytics': True,
        'view_documents': True,
        'edit_documents': False,
        'generate_documents': False
    }
}

def set_member_role_and_defaults(member: RoomMember, role: str):
    """Assign a role to a room member and set default permissions."""
    role = role.upper()
    if role not in ROLE_DEFAULT_PERMISSIONS:
        role = 'VIEWER'
    
    member.role = role
    defaults = ROLE_DEFAULT_PERMISSIONS[role]
    
    existing_perms = {p.permission_name: p for p in member.permissions}
    
    for perm_name, allowed in defaults.items():
        if perm_name in existing_perms:
            existing_perms[perm_name].allowed = allowed
        else:
            new_perm = Permission(
                room_member_id=member.id,
                permission_name=perm_name,
                allowed=allowed
            )
            db.session.add(new_perm)

def check_room_permission(user_id: int, room_id: int, permission_name: str) -> bool:
    """Verify if user has a specific permission in a collaboration room."""
    room = db.session.get(CollaborationRoom, room_id)
    if room and room.project and room.project.owner_id == user_id:
        return True

    member = RoomMember.query.filter_by(room_id=room_id, user_id=user_id).first()
    if not member:
        return False
    
    # Owners always have full access
    if member.role == 'OWNER':
        return True
    
    perm = Permission.query.filter_by(room_member_id=member.id, permission_name=permission_name).first()
    if perm:
        return perm.allowed
    
    defaults = ROLE_DEFAULT_PERMISSIONS.get(member.role, ROLE_DEFAULT_PERMISSIONS['VIEWER'])
    return defaults.get(permission_name, False)

def check_project_permission(user_id: int, project_id: int, permission_name: str) -> bool:
    """Verify if user has a specific permission for a project."""
    project = db.session.get(Project, project_id)
    if not project:
        return False
    
    if project.owner_id == user_id:
        return True
    
    room = CollaborationRoom.query.filter_by(project_id=project_id).first()
    if not room:
        return False
    
    return check_room_permission(user_id, room.id, permission_name)
