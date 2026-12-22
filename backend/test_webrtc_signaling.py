import unittest
import uuid
from app import app, socketio
from database import db
from models import User, Project, CollaborationRoom, RoomMember
from auth import generate_token, hash_password

class TestWebRTCSignaling(unittest.TestCase):
    def setUp(self):
        self.app = app
        self.app.config['TESTING'] = True
        self.client = self.app.test_client()

        with self.app.app_context():
            uid1 = uuid.uuid4().hex[:6]
            uid2 = uuid.uuid4().hex[:6]
            self.user1 = User(name='User One', email=f'u1_{uid1}@test.com', password_hash=hash_password('pass123'))
            self.user2 = User(name='User Two', email=f'u2_{uid2}@test.com', password_hash=hash_password('pass123'))
            db.session.add(self.user1)
            db.session.add(self.user2)
            db.session.commit()

            self.token1 = generate_token(self.user1)
            self.token2 = generate_token(self.user2)

            self.project = Project(name='WebRTC Test Project', language='python', owner_id=self.user1.id)
            db.session.add(self.project)
            db.session.commit()

            self.room = CollaborationRoom(
                project_id=self.project.id,
                room_code=f'WTC_{uuid.uuid4().hex[:4].upper()}'
            )
            db.session.add(self.room)
            db.session.commit()

            member = RoomMember(
                room_id=self.room.id,
                user_id=self.user2.id,
                role='EDITOR'
            )
            db.session.add(member)
            db.session.commit()

            self.room_code = self.room.room_code
            self.project_id = self.project.id
            self.u1_id = self.user1.id
            self.u2_id = self.user2.id

    def tearDown(self):
        with self.app.app_context():
            CollaborationRoom.query.filter_by(room_code=self.room_code).delete()
            Project.query.filter_by(id=self.project_id).delete()
            User.query.filter(User.id.in_([self.u1_id, self.u2_id])).delete()
            db.session.commit()

    def test_webrtc_flow(self):
        # Socket client 1 connects
        s1 = socketio.test_client(self.app, auth={'token': self.token1})
        self.assertTrue(s1.is_connected())
        s1.emit('join_collaboration_room', {'room_code': self.room_code})
        s1.get_received()

        # Socket client 2 connects
        s2 = socketio.test_client(self.app, auth={'token': self.token2})
        self.assertTrue(s2.is_connected())
        s2.emit('join_collaboration_room', {'room_code': self.room_code})
        s2.get_received()

        # User 1 joins WebRTC call
        s1.emit('webrtc_join_call', {'room_code': self.room_code})
        r1 = s1.get_received()
        # Should receive existing peers (empty at first)
        existing = [msg for msg in r1 if msg['name'] == 'webrtc_existing_peers']
        self.assertEqual(len(existing), 1)
        self.assertEqual(len(existing[0]['args'][0]['peers']), 0)

        # User 2 joins WebRTC call
        s2.emit('webrtc_join_call', {'room_code': self.room_code})
        r2 = s2.get_received()

        # User 2 should receive existing peers containing User 1
        existing_for_u2 = [msg for msg in r2 if msg['name'] == 'webrtc_existing_peers']
        self.assertEqual(len(existing_for_u2), 1)
        peers_list = existing_for_u2[0]['args'][0]['peers']
        self.assertEqual(len(peers_list), 1)
        self.assertEqual(peers_list[0]['user_id'], self.u1_id)
        u1_socket_id = peers_list[0]['socket_id']

        # User 1 should receive webrtc_peer_joined notification for User 2
        r1_new = s1.get_received()
        peer_joined_msgs = [msg for msg in r1_new if msg['name'] == 'webrtc_peer_joined']
        self.assertEqual(len(peer_joined_msgs), 1)
        self.assertEqual(peer_joined_msgs[0]['args'][0]['user_id'], self.u2_id)
        u2_socket_id = peer_joined_msgs[0]['args'][0]['socket_id']

        # User 2 sends offer signal to User 1
        fake_offer = {'type': 'offer', 'sdp': 'v=0...'}
        s2.emit('webrtc_signal', {
            'target_socket_id': u1_socket_id,
            'signal_data': fake_offer
        })

        # User 1 receives forwarded signal
        r1_signal = s1.get_received()
        fwd_msgs = [msg for msg in r1_signal if msg['name'] == 'webrtc_signal_forward']
        self.assertEqual(len(fwd_msgs), 1)
        self.assertEqual(fwd_msgs[0]['args'][0]['signal_data'], fake_offer)
        self.assertEqual(fwd_msgs[0]['args'][0]['sender_socket_id'], u2_socket_id)

        # User 2 leaves call
        s2.emit('webrtc_leave_call', {'room_code': self.room_code})
        r1_leave = s1.get_received()
        left_msgs = [msg for msg in r1_leave if msg['name'] == 'webrtc_peer_left']
        self.assertEqual(len(left_msgs), 1)
        self.assertEqual(left_msgs[0]['args'][0]['socket_id'], u2_socket_id)

        s1.disconnect()
        s2.disconnect()

if __name__ == '__main__':
    unittest.main()
