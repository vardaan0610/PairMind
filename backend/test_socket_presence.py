import unittest
from app import create_app
from database import db
from models import User, Project, CollaborationRoom, RoomMember
import time
import uuid
from auth import generate_token, hash_password

class SocketPresenceTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app, cls.socketio = create_app()
        cls.app.config['TESTING'] = True

    def setUp(self):
        self.app_context = self.app.app_context()
        self.app_context.push()
        
        uid = uuid.uuid4().hex[:6]
        # Create user 1 (Owner)
        self.user1 = User(name='User One', email=f'user1_{uid}@test.com', password_hash=hash_password('pass123'))
        db.session.add(self.user1)
        
        # Create user 2 (Editor)
        self.user2 = User(name='User Two', email=f'user2_{uid}@test.com', password_hash=hash_password('pass123'))
        db.session.add(self.user2)
        db.session.commit()
        
        # Create Project & Room
        self.project = Project(name='Sync Proj', language='python', owner_id=self.user1.id)
        db.session.add(self.project)
        db.session.commit()
        
        self.room_code = f'S{uid.upper()}'
        self.room = CollaborationRoom(
            room_code=self.room_code,
            project_id=self.project.id,
            created_by=self.user1.id,
            max_participants=10
        )
        db.session.add(self.room)
        db.session.commit()
        
        # Add user 2 as room member
        member = RoomMember(room_id=self.room.id, user_id=self.user2.id, role='EDITOR')
        db.session.add(member)
        db.session.commit()
        
        self.token1 = generate_token(self.user1)
        self.token2 = generate_token(self.user2)

    def tearDown(self):
        try:
            RoomMember.query.filter_by(room_id=self.room.id).delete()
            CollaborationRoom.query.filter_by(id=self.room.id).delete()
            Project.query.filter_by(id=self.project.id).delete()
            User.query.filter(User.id.in_([self.user1.id, self.user2.id])).delete()
            db.session.commit()
        except Exception:
            db.session.rollback()
        db.session.remove()
        self.app_context.pop()

    def test_multi_client_presence_and_cursor_sync(self):
        # 1. Connect client 1
        client1 = self.socketio.test_client(self.app, auth={'token': f'Bearer {self.token1}'})
        self.assertTrue(client1.is_connected())
        
        # Client 1 joins room
        client1.emit('join_collaboration_room', {'room_code': self.room_code, 'file': 'main.py'})
        events1 = client1.get_received()
        joined1 = any(e['name'] == 'room_joined_success' for e in events1)
        self.assertTrue(joined1)
        
        # 2. Connect client 2
        client2 = self.socketio.test_client(self.app, auth={'token': f'Bearer {self.token2}'})
        self.assertTrue(client2.is_connected())
        
        # Client 2 joins room
        client2.emit('join_collaboration_room', {'room_code': self.room_code, 'file': 'main.py'})
        events2 = client2.get_received()
        joined2 = any(e['name'] == 'room_joined_success' for e in events2)
        self.assertTrue(joined2)
        
        # Client 1 should have received presence_sync with 2 participants
        events1_after = client1.get_received()
        presence_events = [e for e in events1_after if e['name'] == 'presence_sync']
        self.assertTrue(len(presence_events) > 0)
        participants = presence_events[-1]['args'][0]['participants']
        self.assertEqual(len(participants), 2)
        
        # 3. Client 2 moves cursor to line 15, column 4
        client2.emit('cursor_move', {
            'file_path': 'main.py',
            'line': 15,
            'col': 4,
            'activity': 'Editing'
        })
        
        # Client 1 receives remote_cursor_update with line 15 and name
        events1_cursor = client1.get_received()
        cursor_events = [e for e in events1_cursor if e['name'] == 'remote_cursor_update']
        self.assertTrue(len(cursor_events) > 0)
        cursor_data = cursor_events[-1]['args'][0]
        self.assertEqual(cursor_data['user_id'], self.user2.id)
        self.assertEqual(cursor_data['line'], 15)
        self.assertEqual(cursor_data['col'], 4)
        self.assertEqual(cursor_data['name'], 'User Two')
        self.assertEqual(cursor_data['activity'], 'Editing')
        
        # 4. Client 2 leaves room
        client2.emit('leave_collaboration_room', {'room_code': self.room_code})
        events1_leave = client1.get_received()
        leave_events = [e for e in events1_leave if e['name'] == 'user_left']
        self.assertTrue(len(leave_events) > 0)
        self.assertEqual(leave_events[0]['args'][0]['user_id'], self.user2.id)
        
        # Presence sync should now reflect 1 participant
        presence_after_leave = [e for e in events1_leave if e['name'] == 'presence_sync']
        self.assertTrue(len(presence_after_leave) > 0)
        self.assertEqual(len(presence_after_leave[-1]['args'][0]['participants']), 1)
        
        # Disconnect clients
        client1.disconnect()
        client2.disconnect()

if __name__ == '__main__':
    unittest.main()
