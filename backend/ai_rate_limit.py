import time
import threading
from collections import defaultdict, deque

class AIRateLimiter:
    """
    Thread-safe sliding-window rate limiter for AI Assistant endpoints.
    Defaults to 20 requests per 60 seconds per user to prevent abuse
    while providing a smooth interactive development experience.
    """
    def __init__(self, max_requests: int = 20, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._history = defaultdict(deque)
        self._lock = threading.Lock()

    def is_allowed(self, user_id: int | str) -> tuple[bool, int]:
        """
        Check if user is allowed to make a request.
        Returns: (allowed: bool, retry_after: int)
        """
        now = time.time()
        key = str(user_id)
        
        with self._lock:
            queue = self._history[key]
            
            # Prune timestamps older than the sliding window
            cutoff = now - self.window_seconds
            while queue and queue[0] < cutoff:
                queue.popleft()
            
            if len(queue) < self.max_requests:
                queue.append(now)
                return True, 0
            
            # Rate limit exceeded: calculate wait time until oldest request rolls off
            oldest = queue[0]
            retry_after = max(1, int(oldest + self.window_seconds - now))
            return False, retry_after

    def reset(self, user_id: int | str = None):
        """Reset rate limits for testing or administrative purposes."""
        with self._lock:
            if user_id is not None:
                self._history.pop(str(user_id), None)
            else:
                self._history.clear()

# Global default instance
ai_rate_limiter = AIRateLimiter(max_requests=20, window_seconds=60)
