import base64
import requests

GITHUB_API_BASE = "https://api.github.com"

class GitHubService:
    def __init__(self, token: str):
        self.token = token.strip()
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Accept": "application/vnd.github.v3+json",
            "User-Agent": "PairMind-Collaborative-Platform"
        }

    def verify_token(self) -> dict:
        """Verify token and retrieve basic user profile."""
        res = requests.get(f"{GITHUB_API_BASE}/user", headers=self.headers, timeout=10)
        if res.status_code == 200:
            data = res.json()
            return {
                "valid": True,
                "username": data.get("login"),
                "name": data.get("name"),
                "avatar_url": data.get("avatar_url"),
                "html_url": data.get("html_url")
            }
        return {
            "valid": False,
            "error": res.json().get("message", "Invalid GitHub token")
        }

    def list_repositories(self) -> list:
        """List repositories accessible to the user."""
        res = requests.get(
            f"{GITHUB_API_BASE}/user/repos?sort=updated&per_page=50&affiliation=owner,collaborator",
            headers=self.headers,
            timeout=10
        )
        if res.status_code == 200:
            repos = res.json()
            return [
                {
                    "name": r.get("name"),
                    "full_name": r.get("full_name"),
                    "private": r.get("private"),
                    "html_url": r.get("html_url"),
                    "default_branch": r.get("default_branch", "main"),
                    "description": r.get("description", "")
                }
                for r in repos
            ]
        return []

    def create_repository(self, name: str, description: str = "", private: bool = False) -> dict:
        """Create a new repository under the user account."""
        payload = {
            "name": name,
            "description": description,
            "private": private,
            "auto_init": True  # Initializes with README so default branch exists
        }
        res = requests.post(f"{GITHUB_API_BASE}/user/repos", json=payload, headers=self.headers, timeout=15)
        if res.status_code in [200, 201]:
            data = res.json()
            return {
                "success": True,
                "repo": {
                    "name": data.get("name"),
                    "full_name": data.get("full_name"),
                    "html_url": data.get("html_url"),
                    "default_branch": data.get("default_branch", "main")
                }
            }
        return {
            "success": False,
            "error": res.json().get("message", "Failed to create repository")
        }

    def push_files(self, repo_full_name: str, files: list, commit_message: str = "Pushed from PairMind") -> dict:
        """
        Push files atomically to GitHub repo using Git Database API.
        files: list of dicts [{'path': '...', 'content': '...'}]
        """
        if not files:
            return {"success": False, "error": "No files provided for push"}

        owner, repo = repo_full_name.split("/")
        
        # 1. Get repository info to find default branch
        repo_res = requests.get(f"{GITHUB_API_BASE}/repos/{owner}/{repo}", headers=self.headers, timeout=10)
        if repo_res.status_code != 200:
            return {"success": False, "error": f"Repository '{repo_full_name}' not found or inaccessible."}
        default_branch = repo_res.json().get("default_branch", "main")

        # 2. Get latest commit SHA on the default branch
        ref_res = requests.get(
            f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/ref/heads/{default_branch}",
            headers=self.headers,
            timeout=10
        )
        
        if ref_res.status_code == 404:
            # If repo is completely empty, initialize it with first file via contents API
            first_file = files[0]
            content_bytes = first_file.get("content", "").encode("utf-8")
            b64_content = base64.b64encode(content_bytes).decode("utf-8")
            init_res = requests.put(
                f"{GITHUB_API_BASE}/repos/{owner}/{repo}/contents/{first_file.get('path', 'README.md')}",
                json={
                    "message": "Initial commit from PairMind",
                    "content": b64_content,
                    "branch": default_branch
                },
                headers=self.headers,
                timeout=10
            )
            if init_res.status_code not in [200, 201]:
                return {"success": False, "error": "Failed to initialize empty repository."}
            
            # Now ref should exist
            ref_res = requests.get(
                f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/ref/heads/{default_branch}",
                headers=self.headers,
                timeout=10
            )

        if ref_res.status_code != 200:
            return {"success": False, "error": f"Could not retrieve branch reference '{default_branch}'"}

        latest_commit_sha = ref_res.json()["object"]["sha"]

        # 3. Get commit object to retrieve base tree
        commit_res = requests.get(
            f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/commits/{latest_commit_sha}",
            headers=self.headers,
            timeout=10
        )
        if commit_res.status_code != 200:
            return {"success": False, "error": "Could not retrieve parent commit"}
        base_tree_sha = commit_res.json()["tree"]["sha"]

        # 4. Create blobs and tree elements
        tree_elements = []
        for file_item in files:
            path = file_item.get("path", "").lstrip("/\\")
            content = file_item.get("content", "")
            
            # Create blob
            blob_res = requests.post(
                f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/blobs",
                json={"content": content, "encoding": "utf-8"},
                headers=self.headers,
                timeout=10
            )
            if blob_res.status_code != 201:
                return {"success": False, "error": f"Failed to upload blob for {path}"}
            blob_sha = blob_res.json()["sha"]

            tree_elements.append({
                "path": path,
                "mode": "100644",
                "type": "blob",
                "sha": blob_sha
            })

        # 5. Create new tree
        tree_payload = {
            "base_tree": base_tree_sha,
            "tree": tree_elements
        }
        tree_res = requests.post(
            f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/trees",
            json=tree_payload,
            headers=self.headers,
            timeout=10
        )
        if tree_res.status_code != 201:
            return {"success": False, "error": "Failed to create Git tree"}
        new_tree_sha = tree_res.json()["sha"]

        # 6. Create commit
        commit_payload = {
            "message": commit_message,
            "tree": new_tree_sha,
            "parents": [latest_commit_sha]
        }
        new_commit_res = requests.post(
            f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/commits",
            json=commit_payload,
            headers=self.headers,
            timeout=10
        )
        if new_commit_res.status_code != 201:
            return {"success": False, "error": "Failed to create commit"}
        new_commit_sha = new_commit_res.json()["sha"]

        # 7. Update reference
        patch_res = requests.patch(
            f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/refs/heads/{default_branch}",
            json={"sha": new_commit_sha, "force": False},
            headers=self.headers,
            timeout=10
        )
        if patch_res.status_code != 200:
            return {"success": False, "error": "Failed to update branch reference"}

        repo_url = f"https://github.com/{repo_full_name}"
        return {
            "success": True,
            "repo_url": repo_url,
            "commit_sha": new_commit_sha,
            "branch": default_branch,
            "files_pushed_count": len(files)
        }
