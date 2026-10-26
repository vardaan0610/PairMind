from datetime import datetime, timezone
import json

try:
    from .database import db
except ImportError:
    from database import db

class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    avatar = db.Column(db.String(50), default='avatar-1')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Relationships
    owned_projects = db.relationship('Project', backref='owner', lazy=True, cascade='all, delete-orphan')
    memberships = db.relationship('RoomMember', backref='user', lazy=True, cascade='all, delete-orphan')
    github_connection = db.relationship('GitHubConnection', backref='user', uselist=False, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'email': self.email,
            'avatar': getattr(self, 'avatar', None) or 'avatar-1',
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'github_connected': self.github_connection is not None,
            'github_username': self.github_connection.github_username if self.github_connection else None
        }

class Project(db.Model):
    __tablename__ = 'projects'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, default='')
    owner_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    language = db.Column(db.String(50), default='python')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    # Relationships
    rooms = db.relationship('CollaborationRoom', backref='project', lazy=True, cascade='all, delete-orphan')
    files = db.relationship('ProjectFile', backref='project', lazy=True, cascade='all, delete-orphan')
    milestones = db.relationship('Milestone', backref='project', lazy=True, cascade='all, delete-orphan')
    tasks = db.relationship('Task', backref='project', lazy=True, cascade='all, delete-orphan')
    documents = db.relationship('Document', backref='project', lazy=True, cascade='all, delete-orphan')
    activity_events = db.relationship('ActivityEvent', backref='project', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'owner_id': self.owner_id,
            'owner_name': self.owner.name if self.owner else None,
            'language': self.language,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'file_count': len(self.files),
            'task_count': len(self.tasks),
            'milestone_count': len(self.milestones)
        }

class CollaborationRoom(db.Model):
    __tablename__ = 'collaboration_rooms'
    
    id = db.Column(db.Integer, primary_key=True)
    room_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    project_id = db.Column(db.Integer, db.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    max_participants = db.Column(db.Integer, default=10, nullable=False)
    
    # Relationships
    members = db.relationship('RoomMember', backref='room', lazy=True, cascade='all, delete-orphan')
    messages = db.relationship('ChatMessage', backref='room', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'room_code': self.room_code,
            'project_id': self.project_id,
            'project_name': self.project.name if self.project else None,
            'created_by': self.created_by,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'member_count': len(self.members),
            'max_participants': self.max_participants
        }

class RoomMember(db.Model):
    __tablename__ = 'room_members'
    
    id = db.Column(db.Integer, primary_key=True)
    room_id = db.Column(db.Integer, db.ForeignKey('collaboration_rooms.id', ondelete='CASCADE'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    role = db.Column(db.String(20), default='EDITOR')  # OWNER, EDITOR, VIEWER
    joined_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Relationships
    permissions = db.relationship('Permission', backref='member', lazy=True, cascade='all, delete-orphan')
    
    __table_args__ = (
        db.UniqueConstraint('room_id', 'user_id', name='uq_room_user'),
    )
    
    def get_permissions_dict(self):
        return {perm.permission_name: perm.allowed for perm in self.permissions}
    
    def to_dict(self):
        return {
            'id': self.id,
            'room_id': self.room_id,
            'user_id': self.user_id,
            'user_name': self.user.name if self.user else 'Unknown',
            'user_email': self.user.email if self.user else '',
            'role': self.role,
            'joined_at': self.joined_at.isoformat() if self.joined_at else None,
            'permissions': self.get_permissions_dict()
        }

class Permission(db.Model):
    __tablename__ = 'permissions'
    
    id = db.Column(db.Integer, primary_key=True)
    room_member_id = db.Column(db.Integer, db.ForeignKey('room_members.id', ondelete='CASCADE'), nullable=False)
    permission_name = db.Column(db.String(50), nullable=False)
    allowed = db.Column(db.Boolean, default=True, nullable=False)
    
    __table_args__ = (
        db.UniqueConstraint('room_member_id', 'permission_name', name='uq_member_permission'),
    )
    
    def to_dict(self):
        return {
            'id': self.id,
            'room_member_id': self.room_member_id,
            'permission_name': self.permission_name,
            'allowed': self.allowed
        }

class ProjectFile(db.Model):
    __tablename__ = 'project_files'
    
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False)
    file_path = db.Column(db.String(255), nullable=False)
    content = db.Column(db.Text, default='')
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    __table_args__ = (
        db.UniqueConstraint('project_id', 'file_path', name='uq_project_filepath'),
    )
    
    def to_dict(self, include_content=True):
        data = {
            'id': self.id,
            'project_id': self.project_id,
            'file_path': self.file_path,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
        if include_content:
            data['content'] = self.content
        return data

class ChatMessage(db.Model):
    __tablename__ = 'chat_messages'
    
    id = db.Column(db.Integer, primary_key=True)
    room_id = db.Column(db.Integer, db.ForeignKey('collaboration_rooms.id', ondelete='CASCADE'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    message = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    user = db.relationship('User', foreign_keys=[user_id])
    
    def to_dict(self):
        return {
            'id': self.id,
            'room_id': self.room_id,
            'user_id': self.user_id,
            'sender_name': self.user.name if self.user else 'System',
            'message': self.message,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class GitHubConnection(db.Model):
    __tablename__ = 'github_connections'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False)
    github_username = db.Column(db.String(100), nullable=False)
    securely_managed_token = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'github_username': self.github_username,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Milestone(db.Model):
    __tablename__ = 'milestones'
    
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False, index=True)
    name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, default='')
    start_date = db.Column(db.DateTime, nullable=True)
    end_date = db.Column(db.DateTime, nullable=True)
    status = db.Column(db.String(50), default='Planning')  # Planning, In Progress, Completed, On Hold
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    # Relationships
    tasks = db.relationship('Task', backref='milestone', lazy=True, cascade='all, delete-orphan')

    def calculate_progress(self):
        if not self.tasks:
            return 100 if self.status == 'Completed' else 0
        total = len(self.tasks)
        done = sum(1 for t in self.tasks if t.status == 'Done')
        return round((done / total) * 100)

    def to_dict(self, include_tasks=False):
        progress = self.calculate_progress()
        total_tasks = len(self.tasks)
        completed_tasks = sum(1 for t in self.tasks if t.status == 'Done')
        
        data = {
            'id': self.id,
            'project_id': self.project_id,
            'name': self.name,
            'description': self.description,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'end_date': self.end_date.isoformat() if self.end_date else None,
            'status': self.status,
            'progress': progress,
            'total_tasks': total_tasks,
            'completed_tasks': completed_tasks,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
        if include_tasks:
            data['tasks'] = [t.to_dict() for t in self.tasks]
        return data

class Task(db.Model):
    __tablename__ = 'tasks'
    
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False, index=True)
    milestone_id = db.Column(db.Integer, db.ForeignKey('milestones.id', ondelete='SET NULL'), nullable=True, index=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, default='')
    status = db.Column(db.String(50), default='To Do', nullable=False, index=True)  # To Do, In Progress, In Review, Done
    priority = db.Column(db.String(20), default='Medium', nullable=False, index=True)  # Low, Medium, High
    creator_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    assignee_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    due_date = db.Column(db.DateTime, nullable=True)
    related_files_json = db.Column(db.Text, default='[]')
    checklist_json = db.Column(db.Text, default='[]')
    order_index = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    # Relationships
    creator = db.relationship('User', foreign_keys=[creator_id])
    assignee = db.relationship('User', foreign_keys=[assignee_id])
    comments = db.relationship('TaskComment', backref='task', lazy=True, cascade='all, delete-orphan', order_by='TaskComment.created_at.asc()')
    activities = db.relationship('TaskActivity', backref='task', lazy=True, cascade='all, delete-orphan', order_by='TaskActivity.created_at.desc()')

    def get_related_files(self):
        try:
            return json.loads(self.related_files_json or '[]')
        except Exception:
            return []

    def set_related_files(self, files_list):
        self.related_files_json = json.dumps(files_list)

    def get_checklist(self):
        try:
            return json.loads(self.checklist_json or '[]')
        except Exception:
            return []

    def set_checklist(self, checklist):
        self.checklist_json = json.dumps(checklist)

    def to_dict(self, include_details=False):
        checklist = self.get_checklist()
        total_subtasks = len(checklist)
        completed_subtasks = sum(1 for item in checklist if item.get('completed'))
        
        data = {
            'id': self.id,
            'project_id': self.project_id,
            'milestone_id': self.milestone_id,
            'milestone_name': self.milestone.name if self.milestone else None,
            'title': self.title,
            'description': self.description,
            'status': self.status,
            'priority': self.priority,
            'creator_id': self.creator_id,
            'creator_name': self.creator.name if self.creator else None,
            'assignee_id': self.assignee_id,
            'assignee_name': self.assignee.name if self.assignee else 'Unassigned',
            'due_date': self.due_date.isoformat() if self.due_date else None,
            'related_files': self.get_related_files(),
            'checklist': checklist,
            'total_subtasks': total_subtasks,
            'completed_subtasks': completed_subtasks,
            'comment_count': len(self.comments),
            'order_index': self.order_index,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
        if include_details:
            data['comments'] = [c.to_dict() for c in self.comments]
            data['activities'] = [a.to_dict() for a in self.activities]
        return data

class TaskComment(db.Model):
    __tablename__ = 'task_comments'
    
    id = db.Column(db.Integer, primary_key=True)
    task_id = db.Column(db.Integer, db.ForeignKey('tasks.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    comment = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    user = db.relationship('User', foreign_keys=[user_id])
    
    def to_dict(self):
        return {
            'id': self.id,
            'task_id': self.task_id,
            'user_id': self.user_id,
            'user_name': self.user.name if self.user else 'Anonymous',
            'comment': self.comment,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class TaskActivity(db.Model):
    __tablename__ = 'task_activities'
    
    id = db.Column(db.Integer, primary_key=True)
    task_id = db.Column(db.Integer, db.ForeignKey('tasks.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    action = db.Column(db.String(100), nullable=False)
    details = db.Column(db.Text, default='')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    user = db.relationship('User', foreign_keys=[user_id])
    
    def to_dict(self):
        return {
            'id': self.id,
            'task_id': self.task_id,
            'user_id': self.user_id,
            'user_name': self.user.name if self.user else 'System',
            'action': self.action,
            'details': self.details,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class ActivityEvent(db.Model):
    __tablename__ = 'activity_events'
    
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    event_type = db.Column(db.String(50), nullable=False)  # task, milestone, file, document, member
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, default='')
    metadata_json = db.Column(db.Text, default='{}')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    
    user = db.relationship('User', foreign_keys=[user_id])
    
    def to_dict(self):
        try:
            meta = json.loads(self.metadata_json or '{}')
        except Exception:
            meta = {}
        return {
            'id': self.id,
            'project_id': self.project_id,
            'user_id': self.user_id,
            'user_name': self.user.name if self.user else 'System',
            'event_type': self.event_type,
            'title': self.title,
            'description': self.description,
            'metadata': meta,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Document(db.Model):
    __tablename__ = 'documents'
    
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False, index=True)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    title = db.Column(db.String(200), nullable=False)
    document_type = db.Column(db.String(50), default='README')  # README, Architecture, API, Installation, Module, Design, User Manual, Custom
    content = db.Column(db.Text, default='')
    source_files_json = db.Column(db.Text, default='[]')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    creator = db.relationship('User', foreign_keys=[created_by])
    
    def get_source_files(self):
        try:
            return json.loads(self.source_files_json or '[]')
        except Exception:
            return []

    def set_source_files(self, files_list):
        self.source_files_json = json.dumps(files_list)

    def to_dict(self, include_content=True):
        data = {
            'id': self.id,
            'project_id': self.project_id,
            'created_by': self.created_by,
            'creator_name': self.creator.name if self.creator else 'System',
            'title': self.title,
            'document_type': self.document_type,
            'source_files': self.get_source_files(),
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
        if include_content:
            data['content'] = self.content
        return data

class UserSetting(db.Model):
    __tablename__ = 'user_settings'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False, index=True)
    settings_json = db.Column(db.Text, default='{}', nullable=False)
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    user = db.relationship('User', backref=db.backref('user_settings_record', uselist=False, cascade='all, delete-orphan'))

    def get_settings(self):
        try:
            return json.loads(self.settings_json or '{}')
        except Exception:
            return {}

    def set_settings(self, data):
        self.settings_json = json.dumps(data)

    def to_dict(self):
        return {
            'user_id': self.user_id,
            'settings': self.get_settings(),
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

class Plugin(db.Model):
    __tablename__ = 'plugins'
    
    id = db.Column(db.String(50), primary_key=True)  # e.g. 'code-formatter'
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text, default='')
    version = db.Column(db.String(20), default='1.0.0')
    author = db.Column(db.String(100), default='PairMind Team')
    category = db.Column(db.String(50), default='Development Tools')
    icon = db.Column(db.String(50), default='Code2')
    required_permissions_json = db.Column(db.Text, default='[]')
    config_schema_json = db.Column(db.Text, default='{}')
    is_builtin = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def get_required_permissions(self):
        try:
            return json.loads(self.required_permissions_json or '[]')
        except Exception:
            return []

    def set_required_permissions(self, perms):
        self.required_permissions_json = json.dumps(perms)

    def get_config_schema(self):
        try:
            return json.loads(self.config_schema_json or '{}')
        except Exception:
            return {}

    def set_config_schema(self, schema):
        self.config_schema_json = json.dumps(schema)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'version': self.version,
            'author': self.author,
            'category': self.category,
            'icon': self.icon,
            'required_permissions': self.get_required_permissions(),
            'config_schema': self.get_config_schema(),
            'is_builtin': self.is_builtin,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class UserPlugin(db.Model):
    __tablename__ = 'user_plugins'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    plugin_id = db.Column(db.String(50), db.ForeignKey('plugins.id', ondelete='CASCADE'), nullable=False, index=True)
    installed = db.Column(db.Boolean, default=True, nullable=False)
    enabled = db.Column(db.Boolean, default=True, nullable=False)
    installed_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    plugin = db.relationship('Plugin', backref='user_installations')
    user = db.relationship('User', backref=db.backref('user_plugins', cascade='all, delete-orphan'))

    __table_args__ = (
        db.UniqueConstraint('user_id', 'plugin_id', name='uq_user_plugin'),
    )

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'plugin_id': self.plugin_id,
            'installed': self.installed,
            'enabled': self.enabled,
            'installed_at': self.installed_at.isoformat() if self.installed_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

class PluginSetting(db.Model):
    __tablename__ = 'plugin_settings'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    plugin_id = db.Column(db.String(50), db.ForeignKey('plugins.id', ondelete='CASCADE'), nullable=False, index=True)
    settings_json = db.Column(db.Text, default='{}', nullable=False)
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    plugin = db.relationship('Plugin')
    user = db.relationship('User')

    __table_args__ = (
        db.UniqueConstraint('user_id', 'plugin_id', name='uq_user_plugin_setting'),
    )

    def get_settings(self):
        try:
            return json.loads(self.settings_json or '{}')
        except Exception:
            return {}

    def set_settings(self, data):
        self.settings_json = json.dumps(data)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'plugin_id': self.plugin_id,
            'settings': self.get_settings(),
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

