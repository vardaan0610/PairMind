import time
from flask import request
from flask_socketio import emit, join_room, leave_room, disconnect

try:
    from .database import db
    from .models import User, CollaborationRoom, RoomMember, ChatMessage, ProjectFile
    from .auth import get_user_from_token
    from .permissions import check_room_permission
    from .config import Config
except ImportError:
    from database import db
    from models import User, CollaborationRoom, RoomMember, ChatMessage, ProjectFile
    from auth import get_user_from_token
    from permissions import check_room_permission
    from config import Config

active_rooms = {}
socket_to_user = {}
active_calls = {}

def register_socket_events(socketio):
    
    @socketio.on('connect')
    def handle_connect(auth):
        token = auth.get('token') if auth else None
        user = get_user_from_token(token)
        if not user:
            return False
        socket_to_user[request.sid] = {
            'user_id': user.id,
            'name': user.name,
            'email': user.email,
            'room_code': None
        }
        emit('connected', {'status': 'success', 'user': user.to_dict()})

    @socketio.on('disconnect')
    def handle_disconnect():
        sid = request.sid
        info = socket_to_user.pop(sid, None)
        if not info:
            return
        
        room_code = info.get('room_code')
        user_id = info.get('user_id')
        
        if room_code and room_code in active_rooms:
            current_p = active_rooms[room_code].get(user_id)
            if current_p and current_p.get('socket_id') == sid:
                active_rooms[room_code].pop(user_id, None)
                participants_list = list(active_rooms[room_code].values())
                emit('presence_sync', {'participants': participants_list}, room=room_code)
                emit('user_left', {'user_id': user_id, 'name': info.get('name')}, room=room_code)
        
        if room_code and room_code in active_calls:
            if sid in active_calls[room_code]:
                active_calls[room_code].pop(sid, None)
                emit('webrtc_peer_left', {'user_id': user_id, 'socket_id': sid}, room=room_code)
        emit('webrtc_user_left', {'user_id': user_id, 'socket_id': sid}, room=room_code)

    @socketio.on('join_collaboration_room')
    def handle_join_room(data):
        room_code = (data.get('room_code') or '').strip().upper()
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            emit('error', {'message': 'Unauthorized connection.'})
            return
        
        user_id = user_info['user_id']
        room = CollaborationRoom.query.filter_by(room_code=room_code).first()
        if not room:
            emit('error', {'message': 'Room not found.'})
            return
        
        member = RoomMember.query.filter_by(room_id=room.id, user_id=user_id).first()
        if not member and room.project.owner_id != user_id:
            emit('error', {'message': 'You must join the room through the dashboard first.'})
            return

        # Check active participant capacity
        if room_code in active_rooms and user_id not in active_rooms[room_code]:
            limit = room.max_participants if getattr(room, 'max_participants', None) is not None else 10
            if len(active_rooms[room_code]) >= limit:
                emit('error', {'message': f'Room capacity reached ({limit} active participants).'})
                return
        
        user_info['room_code'] = room_code
        join_room(room_code)
        
        if room_code not in active_rooms:
            active_rooms[room_code] = {}
        
        prev = active_rooms[room_code].get(user_id, {})
        active_rooms[room_code][user_id] = {
            'socket_id': sid,
            'user_id': user_id,
            'name': user_info['name'],
            'role': member.role if member else 'OWNER',
            'file': data.get('file') or prev.get('file', 'main.py'),
            'line': prev.get('line', 1),
            'col': prev.get('col', 1),
            'selection': prev.get('selection'),
            'activity': prev.get('activity', 'Viewing'),
            'last_seen': time.time()
        }
        
        emit('room_joined_success', {
            'room_code': room_code,
            'active_participants': list(active_rooms[room_code].values())
        })
        
        emit('presence_sync', {'participants': list(active_rooms[room_code].values())}, room=room_code)
        emit('user_joined', {
            'user_id': user_id,
            'name': user_info['name'],
            'role': member.role if member else 'OWNER'
        }, room=room_code)

    @socketio.on('leave_collaboration_room')
    def handle_leave_room(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        user_id = user_info.get('user_id')
        if room_code:
            leave_room(room_code)
            user_info['room_code'] = None
            if room_code in active_rooms:
                current_p = active_rooms[room_code].get(user_id)
                if current_p and current_p.get('socket_id') == sid:
                    active_rooms[room_code].pop(user_id, None)
                    emit('presence_sync', {'participants': list(active_rooms[room_code].values())}, room=room_code)
                    emit('user_left', {'user_id': user_id, 'name': user_info['name']}, room=room_code)

    # -----------------------------------------------------------------
    # REAL-TIME CODE SYNCHRONIZATION WITH BACKEND PERMISSION CHECK
    # -----------------------------------------------------------------
    @socketio.on('code_change')
    def handle_code_change(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        user_id = user_info.get('user_id')
        if not room_code:
            return
        
        room = CollaborationRoom.query.filter_by(room_code=room_code).first()
        if not room:
            return
        
        # BACKEND PERMISSION CHECK: Must have 'write_files'
        if not check_room_permission(user_id, room.id, 'write_files'):
            emit('permission_denied', {
                'action': 'write_files',
                'message': 'You have read-only access to this project.'
            })
            return
        
        file_path = data.get('file_path')
        content = data.get('content')
        cursor = data.get('cursor')
        
        if file_path and content is not None:
            file_record = ProjectFile.query.filter_by(project_id=room.project_id, file_path=file_path).first()
            if file_record:
                file_record.content = content
                db.session.commit()
                try:
                    disk_file = Config.PROJECT_FILES_DIR / str(room.project_id) / file_path
                    disk_file.parent.mkdir(parents=True, exist_ok=True)
                    disk_file.write_text(content, encoding='utf-8')
                except Exception:
                    pass
        
        if room_code in active_rooms and user_id in active_rooms[room_code]:
            active_rooms[room_code][user_id]['activity'] = 'Editing'
            active_rooms[room_code][user_id]['last_seen'] = time.time()
            if cursor:
                active_rooms[room_code][user_id]['line'] = cursor.get('lineNumber', 1)
                active_rooms[room_code][user_id]['col'] = cursor.get('column', 1)
        
        emit('code_update', {
            'file_path': file_path,
            'content': content,
            'user_id': user_id,
            'user_name': user_info['name'],
            'cursor': cursor
        }, room=room_code, include_self=False)

    # -----------------------------------------------------------------
    # LIVE CURSOR AND LINE TRACKING
    # -----------------------------------------------------------------
    @socketio.on('cursor_move')
    def handle_cursor_move(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        user_id = user_info.get('user_id')
        if not room_code or room_code not in active_rooms:
            return
        
        file_path = data.get('file_path')
        line = data.get('line', 1)
        col = data.get('col', 1)
        selection = data.get('selection')
        activity = data.get('activity', 'Editing')
        
        if user_id in active_rooms[room_code]:
            active_rooms[room_code][user_id].update({
                'file': file_path,
                'line': line,
                'col': col,
                'selection': selection,
                'activity': activity,
                'last_seen': time.time()
            })
        
        emit('remote_cursor_update', {
            'user_id': user_id,
            'user_name': user_info['name'],
            'name': user_info['name'],
            'file_path': file_path,
            'line': line,
            'col': col,
            'selection': selection,
            'activity': activity
        }, room=room_code, include_self=False)

    # -----------------------------------------------------------------
    # REAL-TIME PERMISSION UPDATES BROADCAST
    # -----------------------------------------------------------------
    @socketio.on('notify_permission_change')
    def handle_permission_change(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        if not room_code:
            return
        
        target_user_id = data.get('target_user_id')
        new_role = data.get('role')
        permissions = data.get('permissions')
        
        if room_code in active_rooms and target_user_id in active_rooms[room_code]:
            if new_role:
                active_rooms[room_code][target_user_id]['role'] = new_role
        
        emit('permissions_updated', {
            'target_user_id': target_user_id,
            'role': new_role,
            'permissions': permissions
        }, room=room_code)
        
        emit('presence_sync', {'participants': list(active_rooms[room_code].values())}, room=room_code)

    @socketio.on('notify_participant_removed')
    def handle_participant_removed(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        removed_user_id = data.get('removed_user_id')
        if not room_code or not removed_user_id:
            return
        
        if room_code in active_rooms:
            active_rooms[room_code].pop(removed_user_id, None)
        
        emit('participant_ejected', {'removed_user_id': removed_user_id}, room=room_code)
        emit('presence_sync', {'participants': list(active_rooms.get(room_code, {}).values())}, room=room_code)

    # -----------------------------------------------------------------
    # REAL-TIME FILE EXPLORER SYNC
    # -----------------------------------------------------------------
    @socketio.on('file_action')
    def handle_file_action(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        if not room_code:
            return
        
        emit('file_system_updated', data, room=room_code, include_self=False)

    # -----------------------------------------------------------------
    # TEAM CHAT
    # -----------------------------------------------------------------
    @socketio.on('send_chat_message')
    def handle_chat_message(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        user_id = user_info.get('user_id')
        text = (data.get('message') or '').strip()
        if not room_code or not text:
            return
        
        room = CollaborationRoom.query.filter_by(room_code=room_code).first()
        if not room:
            return
        
        if not check_room_permission(user_id, room.id, 'send_messages'):
            emit('permission_denied', {
                'action': 'send_messages',
                'message': 'You do not have permission to send chat messages.'
            })
            return
        
        chat_msg = ChatMessage(
            room_id=room.id,
            user_id=user_id,
            message=text
        )
        db.session.add(chat_msg)
        db.session.commit()
        
        emit('new_chat_message', chat_msg.to_dict(), room=room_code)

    # -----------------------------------------------------------------
    # WEBRTC AUDIO & VIDEO SIGNALING
    # -----------------------------------------------------------------
    @socketio.on('webrtc_join_call')
    def handle_webrtc_join(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        user_id = user_info.get('user_id')
        if not room_code:
            return
        
        room = CollaborationRoom.query.filter_by(room_code=room_code).first()
        if not room or not check_room_permission(user_id, room.id, 'join_calls'):
            emit('permission_denied', {
                'action': 'join_calls',
                'message': 'You do not have permission to join voice and video calls.'
            })
            return
        
        if room_code not in active_calls:
            active_calls[room_code] = {}
        
        # Send list of existing active peers to this newly joined participant
        existing_peers = [
            {'socket_id': s, 'user_id': info['user_id'], 'name': info['name']}
            for s, info in active_calls[room_code].items()
            if s != sid
        ]
        emit('webrtc_existing_peers', {'peers': existing_peers})

        # Register this user in active_calls
        active_calls[room_code][sid] = {
            'user_id': user_id,
            'name': user_info['name']
        }
        
        emit('webrtc_peer_joined', {
            'user_id': user_id,
            'name': user_info['name'],
            'socket_id': sid
        }, room=room_code, include_self=False)

    @socketio.on('webrtc_leave_call')
    def handle_webrtc_leave(data):
        sid = request.sid
        user_info = socket_to_user.get(sid)
        if not user_info:
            return
        
        room_code = user_info.get('room_code')
        user_id = user_info.get('user_id')
        if room_code and room_code in active_calls:
            active_calls[room_code].pop(sid, None)
        if room_code:
            emit('webrtc_peer_left', {
                'user_id': user_id,
                'socket_id': sid
            }, room=room_code, include_self=False)

    @socketio.on('webrtc_signal')
    def handle_webrtc_signal(data):
        sid = request.sid
        target_socket_id = data.get('target_socket_id')
        signal_data = data.get('signal_data')
        user_info = socket_to_user.get(sid)
        if not user_info or not target_socket_id:
            return
        
        emit('webrtc_signal_forward', {
            'sender_socket_id': sid,
            'sender_user_id': user_info['user_id'],
            'sender_name': user_info['name'],
            'signal_data': signal_data
        }, room=target_socket_id)
