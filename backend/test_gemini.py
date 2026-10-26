import os
import sys
import json
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock

# Ensure backend directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

TEST_DB = Path(__file__).resolve().parent / "test_gemini_pairmind.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"

from app import create_app
from database import db
from models import User, Project, Permission, RoomMember
from ai_rate_limit import AIRateLimiter, ai_rate_limiter
from ai_prompts import (
    build_debug_prompt, build_improve_prompt, build_explain_prompt
)
from gemini_service import (
    is_gemini_configured, get_ai_status, _clean_and_parse_json,
    debug_code, improve_code, explain_code
)

class GeminiIntegrationTestCase(unittest.TestCase):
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
            # Create a test user
            self.user = User(
                name="Test Engineer",
                email=f"engineer_{uuid.uuid4().hex[:8]}@test.com",
                password_hash="hashed_pw"
            )
            db.session.add(self.user)
            db.session.commit()
            
            # Create a test project owned by test user
            self.project = Project(
                name="Gemini Test Project",
                description="Testing Gemini assistant integration",
                owner_id=self.user.id,
                language="python"
            )
            db.session.add(self.project)
            db.session.commit()

            self.user_id = self.user.id
            self.project_id = self.project.id
            
            from auth import generate_token
            self.token = generate_token(self.user)
            self.headers = {
                'Authorization': f'Bearer {self.token}',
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

    def test_ai_status_endpoint(self):
        """Verify /api/ai/status returns model information and does not expose secrets."""
        res = self.client.get('/api/ai/status', headers=self.headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('configured', data)
        self.assertIn('model', data)
        self.assertIn('provider', data)
        self.assertEqual(data['provider'], 'google-gemini')
        # Ensure secret is NEVER returned
        self.assertNotIn('api_key', data)
        self.assertNotIn('GEMINI_API_KEY', data)

    def test_rate_limiter_mechanism(self):
        """Verify thread-safe sliding window rate limiter blocks excessive requests."""
        limiter = AIRateLimiter(max_requests=3, window_seconds=60)
        self.assertTrue(limiter.is_allowed("user_1")[0])
        self.assertTrue(limiter.is_allowed("user_1")[0])
        self.assertTrue(limiter.is_allowed("user_1")[0])
        
        # 4th request must be rejected
        allowed, retry_after = limiter.is_allowed("user_1")
        self.assertFalse(allowed)
        self.assertGreater(retry_after, 0)
        
        # Different user should not be blocked
        self.assertTrue(limiter.is_allowed("user_2")[0])

    def test_json_clean_and_parse(self):
        """Verify _clean_and_parse_json strips markdown and parses safely."""
        raw_clean = '{"summary": "test", "issues": []}'
        self.assertEqual(_clean_and_parse_json(raw_clean)["summary"], "test")

        raw_fenced = "```json\n{\"summary\": \"fenced\", \"code\": \"x = 1\"}\n```"
        self.assertEqual(_clean_and_parse_json(raw_fenced)["summary"], "fenced")

        raw_noisy = "Here is the response:\n{\"summary\": \"noisy\"}\nThank you."
        self.assertEqual(_clean_and_parse_json(raw_noisy)["summary"], "noisy")

    def test_validation_empty_and_large_code(self):
        """Verify endpoints validate code presence and reject payloads > 50k chars."""
        # Empty code
        res = self.client.post('/api/ai/debug', json={
            'project_id': self.project_id,
            'code': '   '
        }, headers=self.headers)
        self.assertEqual(res.status_code, 400)
        self.assertIn('No code', res.get_json()['error'])

        # Oversized code (> 50,000 characters)
        huge_code = "x = 1\n" * 15000
        res_huge = self.client.post('/api/ai/debug', json={
            'project_id': self.project_id,
            'code': huge_code
        }, headers=self.headers)
        self.assertEqual(res_huge.status_code, 400)
        self.assertIn('50,000', res_huge.get_json()['error'])

    def test_unconfigured_gemini_graceful_handling(self):
        """Verify endpoints return helpful config message when GEMINI_API_KEY is not set."""
        with patch('gemini_service.is_gemini_configured', return_value=False):
            res = self.client.post('/api/ai/debug', json={
                'project_id': self.project_id,
                'code': 'def foo(): pass',
                'language': 'python'
            }, headers=self.headers)
            self.assertEqual(res.status_code, 200)
            data = res.get_json()
            self.assertFalse(data['success'])
            self.assertTrue(data.get('requires_config'))
            self.assertIn('GEMINI_API_KEY', data['error'])

    @patch('gemini_service._execute_gemini_call')
    def test_debug_endpoint_structured_response(self, mock_gemini):
        """Verify /api/ai/debug returns full structured response format."""
        mock_gemini.return_value = {
            "success": True,
            "data": {
                "summary": "Index out of range in loop",
                "root_cause": "Loop condition uses <= instead of < for zero-based array indexing",
                "problematic_lines": "Line 5: for (int i = 0; i <= arr.length; i++)",
                "issues": [
                    {
                        "title": "ArrayIndexOutOfBoundsException",
                        "description": "Accessing arr[arr.length] throws at runtime.",
                        "severity": "high"
                    }
                ],
                "suggested_fix": "Change <= to < in the loop header.",
                "code": "for (int i = 0; i < arr.length; i++) { System.out.println(arr[i]); }",
                "complexity": {
                    "time": "O(n)",
                    "space": "O(1)"
                },
                "explanation": "Arrays in Java are zero-indexed."
            },
            "model": "gemini-3.8-flash"
        }

        res = self.client.post('/api/ai/debug', json={
            'project_id': self.project_id,
            'code': 'for (int i = 0; i <= arr.length; i++) { ... }',
            'language': 'java',
            'error_message': 'ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 5'
        }, headers=self.headers)

        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertEqual(data['summary'], "Index out of range in loop")
        self.assertEqual(data['root_cause'], "Loop condition uses <= instead of < for zero-based array indexing")
        self.assertEqual(len(data['issues']), 1)
        self.assertEqual(data['issues'][0]['severity'], "high")
        self.assertIn("arr.length", data['code'])
        self.assertEqual(data['complexity']['time'], "O(n)")

    @patch('gemini_service._execute_gemini_call')
    def test_improve_endpoint_structured_response(self, mock_gemini):
        """Verify /api/ai/improve returns structured improvement details."""
        mock_gemini.return_value = {
            "success": True,
            "data": {
                "summary": "Replaced O(n^2) nested loop with O(n) hash set lookup.",
                "problems": [
                    {
                        "title": "Quadratic Time Complexity",
                        "category": "performance",
                        "description": "Nested iteration over list causes slow lookups.",
                        "severity": "high"
                    }
                ],
                "improvements": [
                    {
                        "title": "Use Set for O(1) Lookups",
                        "benefit": "Drastically reduces execution time for large datasets",
                        "details": "Converts list to set before checking membership."
                    }
                ],
                "code": "seen = set(items)\nreturn [x for x in targets if x in seen]",
                "complexity": {
                    "time_before": "O(n * m)",
                    "time_after": "O(n + m)",
                    "space_before": "O(1)",
                    "space_after": "O(n)"
                }
            },
            "model": "gemini-3.8-flash"
        }

        res = self.client.post('/api/ai/improve', json={
            'project_id': self.project_id,
            'code': 'result = []\nfor t in targets:\n  for i in items:\n    if t == i: result.append(t)',
            'language': 'python',
            'focus_area': 'Performance'
        }, headers=self.headers)

        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertEqual(len(data['problems']), 1)
        self.assertEqual(data['problems'][0]['category'], "performance")
        self.assertEqual(data['complexity']['time_before'], "O(n * m)")
        self.assertEqual(data['complexity']['time_after'], "O(n + m)")

    @patch('gemini_service._execute_gemini_call')
    def test_explain_endpoint_structured_response(self, mock_gemini):
        """Verify /api/ai/explain returns pedagogical walkthrough and breakdown."""
        mock_gemini.return_value = {
            "success": True,
            "data": {
                "mode": "detailed",
                "overview": "Computes factorial of n using recursive descent.",
                "rationale": "Demonstrates recursive call stack and base case handling.",
                "execution_flow": "Calls factorial(n-1) repeatedly until n <= 1, then unwinds stack.",
                "key_components": [
                    {"name": "n", "role": "Input integer argument"},
                    {"name": "base case", "role": "Stops recursion when n <= 1"}
                ],
                "programming_concepts": ["Recursion", "Call Stack", "Base Case"],
                "edge_cases": ["n < 0 leads to recursion error without validation"],
                "example_walkthrough": "For n=3: factorial(3) = 3 * factorial(2) = 3 * 2 * 1 = 6.",
                "line_by_line": [
                    {"line_number": 1, "code": "def factorial(n):", "explanation": "Function declaration"}
                ],
                "complexity": {"time": "O(n)", "space": "O(n)"}
            },
            "model": "gemini-3.8-flash"
        }

        res = self.client.post('/api/ai/explain', json={
            'project_id': self.project_id,
            'code': 'def factorial(n):\n  return 1 if n <= 1 else n * factorial(n - 1)',
            'language': 'python',
            'mode': 'detailed'
        }, headers=self.headers)

        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertEqual(data['mode'], 'detailed')
        self.assertIn("factorial", data['overview'])
        self.assertEqual(len(data['programming_concepts']), 3)
        self.assertEqual(data['complexity']['time'], "O(n)")

if __name__ == '__main__':
    unittest.main()
