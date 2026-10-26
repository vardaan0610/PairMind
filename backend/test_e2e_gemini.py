import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

# Ensure backend directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

TEST_DB = Path(__file__).resolve().parent / "test_e2e_gemini_pairmind.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"

from app import create_app
from database import db
from models import User, Project, ProjectFile, CollaborationRoom, RoomMember
from ai_rate_limit import ai_rate_limiter
from gemini_service import (
    is_gemini_configured, get_ai_status, debug_code, improve_code, explain_code
)
from socket_events import register_socket_events

class GeminiFullScenariosTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app, cls.socketio = create_app()
        cls.app.config['TESTING'] = True

    def setUp(self):
        self.client = self.app.test_client()
        ai_rate_limiter.reset()
        with self.app.app_context():
            db.create_all()
            import uuid
            
            # 1. Create Owner User
            self.owner = User(
                name="Project Owner",
                email=f"owner_{uuid.uuid4().hex[:8]}@test.com",
                password_hash="hashed_pw"
            )
            db.session.add(self.owner)
            
            # 2. Create Viewer User
            self.viewer = User(
                name="Project Viewer",
                email=f"viewer_{uuid.uuid4().hex[:8]}@test.com",
                password_hash="hashed_pw"
            )
            db.session.add(self.viewer)
            db.session.commit()
            
            # 3. Create Project
            self.project = Project(
                name="PairMind Gemini Workspace",
                description="E2E Testing workspace for Gemini assistant",
                owner_id=self.owner.id,
                language="python"
            )
            db.session.add(self.project)
            db.session.commit()
            
            # 4. Create Project File
            self.file = ProjectFile(
                project_id=self.project.id,
                file_path="main.py",
                content="def add(a, b):\n    return a + b\n"
            )
            db.session.add(self.file)
            
            # 5. Create Room
            self.room = CollaborationRoom(
                room_code=f"GEMINI_{uuid.uuid4().hex[:6].upper()}",
                project_id=self.project.id,
                created_by=self.owner.id
            )
            db.session.add(self.room)
            db.session.commit()
            
            # 6. Add Viewer Member to Room with VIEWER role
            self.viewer_member = RoomMember(
                room_id=self.room.id,
                user_id=self.viewer.id,
                role="VIEWER"
            )
            db.session.add(self.viewer_member)
            db.session.commit()
            
            self.owner_id = self.owner.id
            self.viewer_id = self.viewer.id
            self.project_id = self.project.id
            self.room_code = self.room.room_code
            
            from auth import generate_token
            self.owner_token = generate_token(self.owner)
            self.viewer_token = generate_token(self.viewer)
            
            self.owner_headers = {
                'Authorization': f'Bearer {self.owner_token}',
                'Content-Type': 'application/json'
            }
            self.viewer_headers = {
                'Authorization': f'Bearer {self.viewer_token}',
                'Content-Type': 'application/json'
            }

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

    @patch('gemini_service._execute_gemini_call')
    def test_scenario_1_debug_java_syntax_error(self, mock_gemini):
        """Scenario 1: Debug a Java syntax error (missing semicolon and invalid return)."""
        mock_gemini.return_value = {
            "success": True,
            "data": {
                "summary": "Missing semicolon and incompatible return type in calculateSum",
                "root_cause": "Line 3 is missing a terminating semicolon. Method declares int but returns String.",
                "problematic_lines": "Line 3: int result = a + b\nLine 4: return \"sum\";",
                "issues": [
                    {"title": "SyntaxError: ';' expected", "description": "Statement not terminated", "severity": "high"},
                    {"title": "TypeMismatch: cannot convert from String to int", "description": "Return type mismatch", "severity": "high"}
                ],
                "suggested_fix": "Add semicolon on line 3 and return integer result on line 4.",
                "code": "public int calculateSum(int a, int b) {\n    int result = a + b;\n    return result;\n}",
                "complexity": {"time": "O(1)", "space": "O(1)"},
                "explanation": "Java statements require semicolons and static typing rules must be satisfied."
            },
            "model": "gemini-3.8-flash"
        }

        res = self.client.post('/api/ai/debug', json={
            'project_id': self.project_id,
            'code': "public int calculateSum(int a, int b) {\n    int result = a + b\n    return \"sum\";\n}",
            'language': "java",
            'error_message': "Main.java:3: error: ';' expected\nMain.java:4: error: incompatible types: String cannot be converted to int",
            'file_path': "Main.java"
        }, headers=self.owner_headers)

        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertIn("calculateSum", data['code'])
        self.assertEqual(data['complexity']['time'], "O(1)")

    @patch('gemini_service._execute_gemini_call')
    def test_scenario_2_debug_python_logical_error(self, mock_gemini):
        """Scenario 2: Debug a Python logical error (mutable default argument in function)."""
        mock_gemini.return_value = {
            "success": True,
            "data": {
                "summary": "Mutable default argument creates shared list state across all function calls.",
                "root_cause": "Default argument `items=[]` is evaluated once when the function is defined, causing state mutation.",
                "problematic_lines": "def append_item(val, items=[]):",
                "issues": [
                    {"title": "Dangerous Default Value", "description": "Mutable default list accumulates elements across invocations.", "severity": "high"}
                ],
                "suggested_fix": "Use items=None as default and initialize items = [] inside the function body.",
                "code": "def append_item(val, items=None):\n    if items is None:\n        items = []\n    items.append(val)\n    return items",
                "complexity": {"time": "O(1)", "space": "O(n)"},
                "explanation": "Default argument expressions in Python are evaluated once at definition time."
            },
            "model": "gemini-3.8-flash"
        }

        res = self.client.post('/api/ai/debug', json={
            'project_id': self.project_id,
            'code': "def append_item(val, items=[]):\n    items.append(val)\n    return items",
            'language': "python",
            'file_path': "utils.py"
        }, headers=self.owner_headers)

        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertIn("items is None", data['code'])

    @patch('gemini_service._execute_gemini_call')
    def test_scenario_3_improve_javascript_function(self, mock_gemini):
        """Scenario 3: Improve a JavaScript function (quadratic duplicate removal to O(n))."""
        mock_gemini.return_value = {
            "success": True,
            "data": {
                "summary": "Replaced O(n²) array indexOf scanning with modern ES6 Set.",
                "problems": [
                    {"title": "Quadratic Time Complexity", "category": "performance", "description": "Array.indexOf inside filter repeats linear searches.", "severity": "high"}
                ],
                "improvements": [
                    {"title": "Use Set for O(1) Unique Deduplication", "benefit": "Reduces complexity from O(n²) to O(n)", "details": "Array.from(new Set(arr)) gives cleaner and faster deduplication."}
                ],
                "code": "export function removeDuplicates(arr) {\n    return [...new Set(arr)];\n}",
                "complexity": {
                    "time_before": "O(n²)",
                    "time_after": "O(n)",
                    "space_before": "O(n)",
                    "space_after": "O(n)"
                }
            },
            "model": "gemini-3.8-flash"
        }

        res = self.client.post('/api/ai/improve', json={
            'project_id': self.project_id,
            'code': "function removeDuplicates(arr) {\n    return arr.filter((item, index) => arr.indexOf(item) === index);\n}",
            'language': "javascript",
            'focus_area': "Performance"
        }, headers=self.owner_headers)

        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertIn("new Set", data['code'])
        self.assertEqual(data['complexity']['time_after'], "O(n)")

    @patch('gemini_service._execute_gemini_call')
    def test_scenario_4_explain_recursive_function(self, mock_gemini):
        """Scenario 4: Explain a recursive function (Fibonacci with call stack walkthrough)."""
        mock_gemini.return_value = {
            "success": True,
            "data": {
                "mode": "detailed",
                "overview": "Computes the n-th Fibonacci number through recursive tree decomposition.",
                "rationale": "Illustrates divide-and-conquer and recursive definitions.",
                "execution_flow": "Evaluates fib(n-1) and fib(n-2) down to base conditions n <= 1.",
                "key_components": [
                    {"name": "n", "role": "Term sequence index"},
                    {"name": "base case n <= 1", "role": "Terminates recursion and returns n"}
                ],
                "programming_concepts": ["Recursion", "Binary Recursion Tree", "Call Stack"],
                "edge_cases": ["Negative inputs cause infinite recursion without input validation"],
                "example_walkthrough": "fib(3) -> fib(2) + fib(1) -> (fib(1) + fib(0)) + 1 -> (1 + 0) + 1 = 2",
                "line_by_line": [
                    {"line_number": 1, "code": "def fib(n):", "explanation": "Defines fibonacci function"},
                    {"line_number": 2, "code": "if n <= 1: return n", "explanation": "Base case"}
                ],
                "complexity": {"time": "O(2^n)", "space": "O(n)"}
            },
            "model": "gemini-3.8-flash"
        }

        res = self.client.post('/api/ai/explain', json={
            'project_id': self.project_id,
            'code': "def fib(n):\n    if n <= 1:\n        return n\n    return fib(n - 1) + fib(n - 2)",
            'language': "python",
            'mode': "detailed"
        }, headers=self.owner_headers)

        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertIn("fib", data['example_walkthrough'])
        self.assertEqual(data['complexity']['time'], "O(2^n)")

    @patch('gemini_service._execute_gemini_call')
    def test_scenario_5_and_6_selection_vs_full_file(self, mock_gemini):
        """Scenario 5 & 6: Distinguish between selected block and full file explanation."""
        mock_gemini.return_value = {"success": True, "data": {"overview": "Selection explained."}, "model": "gemini-3.8-flash"}

        # Selection request
        res_sel = self.client.post('/api/ai/explain', json={
            'project_id': self.project_id,
            'code': "return a + b",
            'language': "python",
            'file_path': "main.py",
            'is_selection': True
        }, headers=self.owner_headers)
        self.assertEqual(res_sel.status_code, 200)
        self.assertTrue(res_sel.get_json()['success'])

        # Full file request
        res_full = self.client.post('/api/ai/explain', json={
            'project_id': self.project_id,
            'code': "def add(a, b):\n    return a + b\n",
            'language': "python",
            'file_path': "main.py",
            'is_selection': False
        }, headers=self.owner_headers)
        self.assertEqual(res_full.status_code, 200)
        self.assertTrue(res_full.get_json()['success'])

    def test_scenario_7_and_8_apply_fix_and_undo_simulation(self):
        """Scenario 7 & 8: Verify file content persistence and simulated undo."""
        # 1. Simulate applying fix to file via saveFileContent
        fixed_content = "def add(a: int, b: int) -> int:\n    return a + b\n"
        res_save = self.client.post(f'/api/projects/{self.project_id}/files/content', json={
            'path': 'main.py',
            'content': fixed_content
        }, headers=self.owner_headers)
        self.assertEqual(res_save.status_code, 200)

        # 2. Verify file content updated in database
        res_get = self.client.get(f'/api/projects/{self.project_id}/files/content?path=main.py', headers=self.owner_headers)
        self.assertEqual(res_get.status_code, 200)
        self.assertEqual(res_get.get_json()['file']['content'], fixed_content)

        # 3. Simulate undo operation (reverting to original content)
        original_content = "def add(a, b):\n    return a + b\n"
        res_undo = self.client.post(f'/api/projects/{self.project_id}/files/content', json={
            'path': 'main.py',
            'content': original_content
        }, headers=self.owner_headers)
        self.assertEqual(res_undo.status_code, 200)
        
        # Verify content restored
        res_restored = self.client.get(f'/api/projects/{self.project_id}/files/content?path=main.py', headers=self.owner_headers)
        self.assertEqual(res_restored.get_json()['file']['content'], original_content)

    def test_scenario_9_and_10_viewers_cannot_apply_fixes(self):
        """Scenario 9 & 10: Verify Viewer cannot write files or apply code modifications."""
        res = self.client.post(f'/api/projects/{self.project_id}/files/content', json={
            'path': 'main.py',
            'content': "malicious_overwrite = True\n"
        }, headers=self.viewer_headers)
        
        # Must be rejected with 403 Forbidden
        self.assertEqual(res.status_code, 403)
        self.assertIn("read-only", res.get_json()['error'].lower())

    def test_scenario_11_and_13_gemini_api_error_handling(self):
        """Scenario 11 & 13: Verify error handling when API key is missing or invalid."""
        with patch('gemini_service.is_gemini_configured', return_value=False):
            # Calling debug when unconfigured
            res = self.client.post('/api/ai/debug', json={
                'project_id': self.project_id,
                'code': "x = 10",
                'language': "python"
            }, headers=self.owner_headers)
            
            self.assertEqual(res.status_code, 200)
            data = res.get_json()
            self.assertFalse(data['success'])
            self.assertTrue(data.get('requires_config'))
            self.assertIn("GEMINI_API_KEY", data['error'])

    def test_scenario_12_api_key_never_exposed(self):
        """Scenario 12: Verify backend endpoints NEVER leak GEMINI_API_KEY to frontend."""
        # Check /api/ai/status
        res_status = self.client.get('/api/ai/status', headers=self.owner_headers)
        self.assertEqual(res_status.status_code, 200)
        data_status = res_status.get_json()
        
        # Assert key is not in JSON keys or values
        self.assertNotIn("api_key", data_status)
        self.assertNotIn("GEMINI_API_KEY", data_status)
        for val in data_status.values():
            if isinstance(val, str):
                self.assertNotIn("AIza", val)

if __name__ == '__main__':
    unittest.main()
