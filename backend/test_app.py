import os
import sys
import unittest
from pathlib import Path

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

TEST_DB = Path(__file__).resolve().parent / "test_pairmind.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"

from app import create_app
from database import db
from models import User, Project, CollaborationRoom, RoomMember, Permission, ProjectFile
from permissions import check_room_permission, set_member_role_and_defaults
from code_runner import run_code

class PairMindBackendTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app, cls.socketio = create_app()
        cls.app.config['TESTING'] = True

    def setUp(self):
        self.client = self.app.test_client()
        with self.app.app_context():
            db.create_all()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    @classmethod
    def tearDownClass(cls):
        if TEST_DB.exists():
            try:
                TEST_DB.unlink()
            except Exception:
                pass

    def test_auth_registration_and_login(self):
        # 1. Register User 1 (Rahul)
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Rahul Sharma',
            'email': 'rahul@example.com',
            'password': 'Password123!'
        })
        self.assertEqual(reg_res.status_code, 201)
        data = reg_res.get_json()
        self.assertIn('token', data)
        self.assertEqual(data['user']['name'], 'Rahul Sharma')

        # 2. Login
        login_res = self.client.post('/api/auth/login', json={
            'email': 'rahul@example.com',
            'password': 'Password123!'
        })
        self.assertEqual(login_res.status_code, 200)
        login_data = login_res.get_json()
        self.assertIn('token', login_data)

    def test_project_and_room_creation(self):
        # Register owner
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Rahul Sharma',
            'email': 'rahul2@example.com',
            'password': 'Password123!'
        })
        self.assertEqual(reg_res.status_code, 201)
        token = reg_res.get_json()['token']
        headers = {'Authorization': f'Bearer {token}'}

        # Create Project
        proj_res = self.client.post('/api/projects', json={
            'name': 'Data Structures Demo',
            'description': 'Final year collaborative demo',
            'language': 'python'
        }, headers=headers)
        self.assertEqual(proj_res.status_code, 201)
        proj_data = proj_res.get_json()
        self.assertEqual(proj_data['project']['name'], 'Data Structures Demo')
        self.assertIsNotNone(proj_data['room']['room_code'])

        # Check default files were created
        files_res = self.client.get(f"/api/projects/{proj_data['project']['id']}", headers=headers)
        self.assertEqual(files_res.status_code, 200)
        self.assertGreater(len(files_res.get_json()['files']), 0)

    def test_role_based_permissions(self):
        with self.app.app_context():
            user_owner = User(name='Vardaan Arora', email='vardaan_test@test.com', password_hash='hash')
            user_editor = User(name='Soumya Sinha', email='soumya_test@test.com', password_hash='hash')
            user_viewer = User(name='Syed Saif', email='saif_test@test.com', password_hash='hash')
            db.session.add_all([user_owner, user_editor, user_viewer])
            db.session.flush()

            proj = Project(name='Test Proj', owner_id=user_owner.id, language='python')
            db.session.add(proj)
            db.session.flush()

            room = CollaborationRoom(room_code='TEST01', project_id=proj.id, created_by=user_owner.id)
            db.session.add(room)
            db.session.flush()

            m_owner = RoomMember(room_id=room.id, user_id=user_owner.id, role='OWNER')
            m_editor = RoomMember(room_id=room.id, user_id=user_editor.id, role='EDITOR')
            m_viewer = RoomMember(room_id=room.id, user_id=user_viewer.id, role='VIEWER')
            db.session.add_all([m_owner, m_editor, m_viewer])
            db.session.flush()

            set_member_role_and_defaults(m_owner, 'OWNER')
            set_member_role_and_defaults(m_editor, 'EDITOR')
            set_member_role_and_defaults(m_viewer, 'VIEWER')
            db.session.commit()

            # Verify Owner has all permissions
            self.assertTrue(check_room_permission(user_owner.id, room.id, 'write_files'))
            self.assertTrue(check_room_permission(user_owner.id, room.id, 'manage_participants'))
            self.assertTrue(check_room_permission(user_owner.id, room.id, 'push_to_github'))

            # Verify Editor can write, but cannot manage participants or push to github by default
            self.assertTrue(check_room_permission(user_editor.id, room.id, 'write_files'))
            self.assertFalse(check_room_permission(user_editor.id, room.id, 'manage_participants'))
            self.assertFalse(check_room_permission(user_editor.id, room.id, 'push_to_github'))

            # Verify Viewer cannot write files or run code
            self.assertTrue(check_room_permission(user_viewer.id, room.id, 'read_files'))
            self.assertFalse(check_room_permission(user_viewer.id, room.id, 'write_files'))
            self.assertFalse(check_room_permission(user_viewer.id, room.id, 'run_code'))

    def test_code_runner_python(self):
        code = 'print("Hello from PairMind Test!")\nx = 10 + 20\nprint("Result:", x)'
        res = run_code('python', code)
        self.assertTrue(res['success'])
        self.assertIn('Hello from PairMind Test!', res['output'])
        self.assertIn('Result: 30', res['output'])

    def test_code_runner_javascript(self):
        code = 'console.log("JS Runner OK:", [1, 2, 3].map(n => n * 2));'
        res = run_code('javascript', code)
        self.assertTrue(res['success'])
        self.assertIn('JS Runner OK:', res['output'])

    def test_code_runner_cpp(self):
        code = '#include <iostream>\nint main() { std::cout << "C++ OK: " << (100 * 2) << std::endl; return 0; }'
        res = run_code('cpp', code)
        self.assertTrue(res['success'], f"C++ execution failed: {res.get('compilation_error') or res.get('error')}")
        self.assertIn('C++ OK: 200', res['output'])

    def test_code_runner_java(self):
        code = 'public class Main { public static void main(String[] args) { System.out.println("Java OK: " + (50 * 4)); } }'
        res = run_code('java', code)
        self.assertTrue(res['success'], f"Java execution failed: {res.get('compilation_error') or res.get('error')}")
        self.assertIn('Java OK: 200', res['output'])

    def test_code_runner_c(self):
        code = '#include <stdio.h>\nint main() { printf("C OK: %d\\n", 42 * 2); return 0; }'
        res = run_code('c', code)
        self.assertTrue(res['success'], f"C execution failed: {res.get('compilation_error') or res.get('error')}")
        self.assertIn('C OK: 84', res['output'])

    def test_code_runner_sql(self):
        code = 'CREATE TABLE items (id INT, name TEXT); INSERT INTO items VALUES (1, "Laptop"), (2, "Mouse"); SELECT * FROM items;'
        res = run_code('sql', code)
        self.assertTrue(res['success'], f"SQL execution failed: {res.get('error')}")
        self.assertIn('Laptop', res['output'])
        self.assertIn('Mouse', res['output'])

    def test_code_runner_html(self):
        code = '<!DOCTYPE html><html><body><h1>PairMind Test</h1></body></html>'
        res = run_code('html', code)
        self.assertTrue(res['success'])
        self.assertIn('HTML5 Document Preview Active', res['output'])

    def test_room_capacity_enforcement(self):
        # 1. Register Owner
        reg_owner = self.client.post('/api/auth/register', json={
            'name': 'Owner User',
            'email': 'owner_cap@example.com',
            'password': 'Password123!'
        })
        token_owner = reg_owner.get_json()['token']
        headers_owner = {'Authorization': f'Bearer {token_owner}'}

        # 2. Create Project with max_participants = 2
        proj_res = self.client.post('/api/projects', json={
            'name': 'Pair Only Room',
            'language': 'html',
            'max_participants': 2
        }, headers=headers_owner)
        self.assertEqual(proj_res.status_code, 201)
        room_code = proj_res.get_json()['room']['room_code']
        self.assertEqual(proj_res.get_json()['room']['max_participants'], 2)

        # 3. Register and join 2nd user (allowed)
        reg_user2 = self.client.post('/api/auth/register', json={
            'name': 'User Two',
            'email': 'user2_cap@example.com',
            'password': 'Password123!'
        })
        token_user2 = reg_user2.get_json()['token']
        join_res2 = self.client.post('/api/rooms/join', json={'room_code': room_code}, headers={'Authorization': f'Bearer {token_user2}'})
        self.assertEqual(join_res2.status_code, 200)

        # 4. Register and join 3rd user (must be rejected because capacity is 2)
        reg_user3 = self.client.post('/api/auth/register', json={
            'name': 'User Three',
            'email': 'user3_cap@example.com',
            'password': 'Password123!'
        })
        token_user3 = reg_user3.get_json()['token']
        join_res3 = self.client.post('/api/rooms/join', json={'room_code': room_code}, headers={'Authorization': f'Bearer {token_user3}'})
        self.assertEqual(join_res3.status_code, 400)
        self.assertIn('capacity reached', join_res3.get_json()['error'].lower())

    def test_code_runner_timeout(self):
        code = 'import time\nwhile True:\n    pass'
        res = run_code('python', code)
        self.assertFalse(res['success'])
        self.assertTrue(res.get('timed_out', False))
        self.assertIn('timed out', res['error'].lower())

    def test_task_crud_and_status_transition(self):
        # 1. Register user and create project
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Vardaan Arora',
            'email': 'vardaan_task@test.com',
            'password': 'Password123!'
        })
        token = reg_res.get_json()['token']
        headers = {'Authorization': f'Bearer {token}'}

        proj_res = self.client.post('/api/projects', json={
            'name': 'Task Management Demo',
            'language': 'python'
        }, headers=headers)
        proj_id = proj_res.get_json()['project']['id']

        # 2. Create Task
        task_res = self.client.post(f'/api/projects/{proj_id}/tasks', json={
            'title': 'Implement authentication router',
            'description': 'Add JWT middleware and salt hashing',
            'status': 'To Do',
            'priority': 'High',
            'checklist': [{'id': '1', 'title': 'Write test', 'completed': False}]
        }, headers=headers)
        self.assertEqual(task_res.status_code, 201)
        task_id = task_res.get_json()['id']
        self.assertEqual(task_res.get_json()['title'], 'Implement authentication router')
        self.assertEqual(task_res.get_json()['status'], 'To Do')

        # 3. Quick Status Update (Kanban Drag and Drop)
        status_res = self.client.post(f'/api/tasks/{task_id}/status', json={
            'status': 'Done'
        }, headers=headers)
        self.assertEqual(status_res.status_code, 200)
        self.assertEqual(status_res.get_json()['status'], 'Done')

        # 4. Add Comment
        comment_res = self.client.post(f'/api/tasks/{task_id}/comments', json={
            'comment': 'Authentication logic is verified.'
        }, headers=headers)
        self.assertEqual(comment_res.status_code, 201)
        self.assertEqual(comment_res.get_json()['comment'], 'Authentication logic is verified.')

        # 5. Toggle Subtask
        toggle_res = self.client.post(f'/api/tasks/{task_id}/checklist/toggle', json={
            'item_id': '1',
            'completed': True
        }, headers=headers)
        self.assertEqual(toggle_res.status_code, 200)
        self.assertEqual(toggle_res.get_json()['completed_subtasks'], 1)

    def test_milestone_creation_and_progress(self):
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Soumya Sinha',
            'email': 'soumya_milestone@test.com',
            'password': 'Password123!'
        })
        token = reg_res.get_json()['token']
        headers = {'Authorization': f'Bearer {token}'}

        proj_res = self.client.post('/api/projects', json={
            'name': 'Milestone Demo',
            'language': 'javascript'
        }, headers=headers)
        proj_id = proj_res.get_json()['project']['id']

        # 1. Create Milestone
        m_res = self.client.post(f'/api/projects/{proj_id}/milestones', json={
            'name': 'Alpha Release',
            'description': 'Core backend and UI completion',
            'status': 'In Progress'
        }, headers=headers)
        self.assertEqual(m_res.status_code, 201)
        milestone_id = m_res.get_json()['id']

        # 2. Add 2 tasks linked to milestone (1 To Do, 1 Done)
        t1 = self.client.post(f'/api/projects/{proj_id}/tasks', json={
            'title': 'Task One',
            'status': 'To Do',
            'milestone_id': milestone_id
        }, headers=headers)
        t2 = self.client.post(f'/api/projects/{proj_id}/tasks', json={
            'title': 'Task Two',
            'status': 'Done',
            'milestone_id': milestone_id
        }, headers=headers)
        self.assertEqual(t1.status_code, 201)
        self.assertEqual(t2.status_code, 201)

        # 3. Retrieve milestones -> Derived progress should be 50%
        list_res = self.client.get(f'/api/projects/{proj_id}/milestones', headers=headers)
        self.assertEqual(list_res.status_code, 200)
        m_list = list_res.get_json()['milestones']
        self.assertEqual(len(m_list), 1)
        self.assertEqual(m_list[0]['progress'], 50)
        self.assertEqual(m_list[0]['total_tasks'], 2)
        self.assertEqual(m_list[0]['completed_tasks'], 1)

    def test_team_analytics_aggregation(self):
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Shreya Kumari',
            'email': 'shreya_analytics@test.com',
            'password': 'Password123!'
        })
        token = reg_res.get_json()['token']
        headers = {'Authorization': f'Bearer {token}'}

        proj_res = self.client.post('/api/projects', json={
            'name': 'Analytics Project Demo',
            'language': 'python'
        }, headers=headers)
        proj_id = proj_res.get_json()['project']['id']

        # Create tasks of different priorities and statuses
        self.client.post(f'/api/projects/{proj_id}/tasks', json={
            'title': 'Task A',
            'status': 'Done',
            'priority': 'High'
        }, headers=headers)
        self.client.post(f'/api/projects/{proj_id}/tasks', json={
            'title': 'Task B',
            'status': 'In Progress',
            'priority': 'Medium'
        }, headers=headers)

        # Query analytics endpoint
        analytics_res = self.client.get(f'/api/projects/{proj_id}/analytics?range=30d', headers=headers)
        self.assertEqual(analytics_res.status_code, 200)
        data = analytics_res.get_json()

        self.assertIn('overview', data)
        self.assertEqual(data['overview']['total_tasks'], 2)
        self.assertEqual(data['overview']['completed_tasks'], 1)
        self.assertEqual(data['overview']['completion_rate'], 50)
        self.assertIn('distributions', data)
        self.assertIn('trends', data)
        self.assertIn('contributors', data)

    def test_documentation_management_and_save_to_file(self):
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Syed Saif',
            'email': 'saif_docs@test.com',
            'password': 'Password123!'
        })
        token = reg_res.get_json()['token']
        headers = {'Authorization': f'Bearer {token}'}

        proj_res = self.client.post('/api/projects', json={
            'name': 'Documentation Project Demo',
            'language': 'python'
        }, headers=headers)
        proj_id = proj_res.get_json()['project']['id']

        # 1. Create document
        doc_res = self.client.post(f'/api/projects/{proj_id}/documents', json={
            'title': 'Architecture Overview',
            'document_type': 'Architecture',
            'content': '# System Architecture\nDetailed components and data flows.'
        }, headers=headers)
        self.assertEqual(doc_res.status_code, 201)
        doc_id = doc_res.get_json()['id']

        # 2. Save document directly to project file tree
        save_file_res = self.client.post(f'/api/documents/{doc_id}/save-to-project', json={
            'file_path': 'docs/architecture.md'
        }, headers=headers)
        self.assertEqual(save_file_res.status_code, 200)
        self.assertIn('successfully saved', save_file_res.get_json()['message'])

        # 3. Verify file is in ProjectFile table
        files_res = self.client.get(f'/api/projects/{proj_id}', headers=headers)
        file_paths = [f['file_path'] for f in files_res.get_json()['files']]
        self.assertIn('docs/architecture.md', file_paths)

        # 4. Generate documentation endpoint
        gen_res = self.client.post(f'/api/projects/{proj_id}/documents/generate', json={
            'document_type': 'README',
            'custom_prompt': 'Include setup steps'
        }, headers=headers)
        self.assertEqual(gen_res.status_code, 200)
        self.assertIn('document', gen_res.get_json())
        self.assertIn('README', gen_res.get_json()['document'])

    def test_user_works_and_profile_management(self):
        # Register user
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Works Tester',
            'email': 'workstester@example.com',
            'password': 'Password123!'
        })
        self.assertEqual(reg_res.status_code, 201)
        user_id = reg_res.get_json()['user']['id']
        token = reg_res.get_json()['token']
        headers = {'Authorization': f'Bearer {token}'}

        # Create a project
        proj_res = self.client.post('/api/projects', json={
            'name': 'Works Test Project',
            'language': 'javascript'
        }, headers=headers)
        self.assertEqual(proj_res.status_code, 201)
        proj_id = proj_res.get_json()['project']['id']

        # Create a task assigned to this user
        task_res = self.client.post(f'/api/projects/{proj_id}/tasks', json={
            'title': 'Implement Works Tab',
            'status': 'In Progress',
            'priority': 'High',
            'assignee_id': user_id
        }, headers=headers)
        self.assertEqual(task_res.status_code, 201)

        # Create a document
        doc_res = self.client.post(f'/api/projects/{proj_id}/documents', json={
            'title': 'Works Documentation',
            'document_type': 'Module',
            'content': 'Comprehensive works overview.'
        }, headers=headers)
        self.assertEqual(doc_res.status_code, 201)

        # 1. Fetch user works
        works_res = self.client.get('/api/user/works', headers=headers)
        self.assertEqual(works_res.status_code, 200)
        works_data = works_res.get_json()
        self.assertEqual(works_data['user']['email'], 'workstester@example.com')
        self.assertEqual(len(works_data['owned_projects']), 1)
        self.assertEqual(works_data['owned_projects'][0]['name'], 'Works Test Project')
        self.assertEqual(len(works_data['assigned_tasks']), 1)
        self.assertEqual(works_data['assigned_tasks'][0]['title'], 'Implement Works Tab')
        self.assertEqual(len(works_data['authored_documents']), 1)
        self.assertGreaterEqual(len(works_data['recent_activity']), 1)
        self.assertEqual(works_data['summary']['total_owned_projects'], 1)

        # 2. Update profile name and avatar
        prof_res = self.client.put('/api/user/profile', json={
            'name': 'Updated Works Tester',
            'avatar': 'avatar-4'
        }, headers=headers)
        self.assertEqual(prof_res.status_code, 200)
        self.assertEqual(prof_res.get_json()['user']['name'], 'Updated Works Tester')
        self.assertEqual(prof_res.get_json()['user']['avatar'], 'avatar-4')

        # 3. Change password
        pwd_res = self.client.put('/api/user/password', json={
            'current_password': 'Password123!',
            'new_password': 'NewPassword456!'
        }, headers=headers)
        self.assertEqual(pwd_res.status_code, 200)

        # 4. Verify login with new password
        new_login = self.client.post('/api/auth/login', json={
            'email': 'workstester@example.com',
            'password': 'NewPassword456!'
        })
        self.assertEqual(new_login.status_code, 200)

    def test_settings_system_crud_export_import(self):
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Settings Tester',
            'email': 'settingstester@example.com',
            'password': 'Password123!'
        })
        token = reg_res.get_json()['token']
        headers = {'Authorization': f'Bearer {token}'}

        # 1. Get initial settings (should have default 10 categories)
        get_res = self.client.get('/api/settings', headers=headers)
        self.assertEqual(get_res.status_code, 200)
        settings = get_res.get_json()['settings']
        self.assertIn('appearance', settings)
        self.assertIn('editor', settings)
        self.assertEqual(settings['appearance']['theme'], 'system')
        self.assertEqual(settings['editor']['tab_size'], 4)

        # 2. Update settings bulk
        update_res = self.client.put('/api/settings', json={
            'appearance': {'theme': 'dark', 'accent_color': 'emerald'},
            'editor': {'font_size': 16, 'minimap': False}
        }, headers=headers)
        self.assertEqual(update_res.status_code, 200)
        new_settings = update_res.get_json()['settings']
        self.assertEqual(new_settings['appearance']['theme'], 'dark')
        self.assertEqual(new_settings['appearance']['accent_color'], 'emerald')
        self.assertEqual(new_settings['editor']['font_size'], 16)
        self.assertFalse(new_settings['editor']['minimap'])

        # 3. Update single setting key
        single_res = self.client.put('/api/settings/editor/tab_size', json={'value': 2}, headers=headers)
        self.assertEqual(single_res.status_code, 200)
        self.assertEqual(single_res.get_json()['settings']['editor']['tab_size'], 2)

        # 4. Export settings
        export_res = self.client.get('/api/settings/export', headers=headers)
        self.assertEqual(export_res.status_code, 200)
        export_data = export_res.get_json()
        self.assertIn('pairmind_version', export_data)
        self.assertEqual(export_data['settings']['appearance']['theme'], 'dark')

        # 5. Reset settings
        reset_res = self.client.post('/api/settings/reset', json={}, headers=headers)
        self.assertEqual(reset_res.status_code, 200)
        self.assertEqual(reset_res.get_json()['settings']['appearance']['theme'], 'system')

        # 6. Import settings
        import_res = self.client.post('/api/settings/import', json=export_data, headers=headers)
        self.assertEqual(import_res.status_code, 200)
        self.assertEqual(import_res.get_json()['settings']['appearance']['theme'], 'dark')

    def test_plugin_system_lifecycle_and_formatting(self):
        reg_res = self.client.post('/api/auth/register', json={
            'name': 'Plugin Tester',
            'email': 'plugintester@example.com',
            'password': 'Password123!'
        })
        token = reg_res.get_json()['token']
        headers = {'Authorization': f'Bearer {token}'}

        # 1. List available plugins
        plugins_res = self.client.get('/api/plugins', headers=headers)
        self.assertEqual(plugins_res.status_code, 200)
        plugins = plugins_res.get_json()['plugins']
        self.assertGreaterEqual(len(plugins), 5)
        plugin_ids = [p['id'] for p in plugins]
        self.assertIn('code-formatter', plugin_ids)
        self.assertIn('markdown-preview', plugin_ids)
        self.assertIn('pomodoro-timer', plugin_ids)
        self.assertIn('project-checklist', plugin_ids)
        self.assertIn('json-formatter', plugin_ids)

        # 2. Install a plugin
        install_res = self.client.post('/api/plugins/code-formatter/install', headers=headers)
        self.assertEqual(install_res.status_code, 200)
        self.assertTrue(install_res.get_json()['plugin']['installed'])

        # 3. Toggle plugin enabled/disabled
        toggle_res = self.client.put('/api/plugins/code-formatter/toggle', json={'enabled': False}, headers=headers)
        self.assertEqual(toggle_res.status_code, 200)
        self.assertFalse(toggle_res.get_json()['plugin']['enabled'])

        toggle_on_res = self.client.put('/api/plugins/code-formatter/toggle', json={'enabled': True}, headers=headers)
        self.assertEqual(toggle_on_res.status_code, 200)
        self.assertTrue(toggle_on_res.get_json()['plugin']['enabled'])

        # 4. Get & update plugin settings
        p_settings_res = self.client.get('/api/plugins/code-formatter/settings', headers=headers)
        self.assertEqual(p_settings_res.status_code, 200)
        
        p_update_res = self.client.put('/api/plugins/code-formatter/settings', json={
            'indent_size': 2,
            'trim_trailing_whitespace': True
        }, headers=headers)
        self.assertEqual(p_update_res.status_code, 200)
        self.assertEqual(p_update_res.get_json()['settings']['settings']['indent_size'], 2)

        # 5. Format code route
        fmt_res = self.client.post('/api/plugins/format-code', json={
            'language': 'json',
            'code': '{"a":1,"b":[2,3]}'
        }, headers=headers)
        self.assertEqual(fmt_res.status_code, 200)
        self.assertTrue(fmt_res.get_json()['success'])
        self.assertIn('\n', fmt_res.get_json()['formatted_code'])

        # 6. Uninstall plugin
        uninst_res = self.client.post('/api/plugins/code-formatter/uninstall', headers=headers)
        self.assertEqual(uninst_res.status_code, 200)
        self.assertFalse(uninst_res.get_json()['plugin']['installed'])

if __name__ == '__main__':
    unittest.main()

