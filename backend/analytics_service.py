from datetime import datetime, timedelta, timezone
from sqlalchemy import func

try:
    from .database import db
    from .models import (
        Project, Task, Milestone, ProjectFile,
        RoomMember, ChatMessage, ActivityEvent, User, CollaborationRoom
    )
except ImportError:
    from database import db
    from models import (
        Project, Task, Milestone, ProjectFile,
        RoomMember, ChatMessage, ActivityEvent, User, CollaborationRoom
    )

def get_date_threshold(date_range: str):
    now = datetime.now(timezone.utc)
    if date_range == '7d':
        return now - timedelta(days=7)
    elif date_range == '30d':
        return now - timedelta(days=30)
    elif date_range == '90d':
        return now - timedelta(days=90)
    return None

def get_project_analytics(project_id: int, date_range: str = 'all') -> dict:
    project = db.session.get(Project, project_id)
    if not project:
        return None
    
    threshold = get_date_threshold(date_range)
    now = datetime.now(timezone.utc)
    
    # 1. Base Task Queries
    task_query = Task.query.filter(Task.project_id == project_id)
    if threshold:
        task_query_filtered = task_query.filter(Task.created_at >= threshold)
    else:
        task_query_filtered = task_query

    all_tasks = task_query.all()
    filtered_tasks = task_query_filtered.all()
    
    total_tasks = len(all_tasks)
    completed_tasks = sum(1 for t in all_tasks if t.status == 'Done')
    in_progress_tasks = sum(1 for t in all_tasks if t.status == 'In Progress')
    in_review_tasks = sum(1 for t in all_tasks if t.status == 'In Review')
    todo_tasks = sum(1 for t in all_tasks if t.status == 'To Do')
    
    completion_rate = round((completed_tasks / total_tasks * 100)) if total_tasks > 0 else 0
    
    # Overdue tasks: due date is in the past and task is not Done
    overdue_tasks = 0
    for t in all_tasks:
        if t.due_date and t.status != 'Done':
            due = t.due_date
            if due.tzinfo is None:
                due = due.replace(tzinfo=timezone.utc)
            if due < now:
                overdue_tasks += 1

    # 2. Milestones
    milestones = Milestone.query.filter_by(project_id=project_id).all()
    milestones_total = len(milestones)
    milestones_completed = sum(1 for m in milestones if m.status == 'Completed')
    milestone_progress_avg = (
        round(sum(m.calculate_progress() for m in milestones) / milestones_total)
        if milestones_total > 0 else 0
    )

    # 3. Room & Collaboration stats
    room = CollaborationRoom.query.filter_by(project_id=project_id).first()
    active_participants_count = 0
    chat_messages_count = 0
    room_members = []
    
    if room:
        room_members = RoomMember.query.filter_by(room_id=room.id).all()
        active_participants_count = len(room_members)
        
        chat_q = ChatMessage.query.filter_by(room_id=room.id)
        if threshold:
            chat_q = chat_q.filter(ChatMessage.created_at >= threshold)
        chat_messages_count = chat_q.count()

    # Files count
    files_count = ProjectFile.query.filter_by(project_id=project_id).count()

    # Activity events count
    act_q = ActivityEvent.query.filter_by(project_id=project_id)
    if threshold:
        act_q = act_q.filter(ActivityEvent.created_at >= threshold)
    activity_events_count = act_q.count()

    # 4. Distributions
    status_distribution = [
        {'name': 'To Do', 'count': todo_tasks, 'color': '#64748b'},
        {'name': 'In Progress', 'count': in_progress_tasks, 'color': '#3b82f6'},
        {'name': 'In Review', 'count': in_review_tasks, 'color': '#f59e0b'},
        {'name': 'Done', 'count': completed_tasks, 'color': '#10b981'}
    ]

    low_p = sum(1 for t in all_tasks if t.priority == 'Low')
    med_p = sum(1 for t in all_tasks if t.priority == 'Medium')
    high_p = sum(1 for t in all_tasks if t.priority == 'High')
    priority_distribution = [
        {'name': 'Low', 'count': low_p, 'color': '#10b981'},
        {'name': 'Medium', 'count': med_p, 'color': '#f59e0b'},
        {'name': 'High', 'count': high_p, 'color': '#ef4444'}
    ]

    # Assignee Distribution
    assignee_map = {}
    for t in all_tasks:
        name = t.assignee.name if t.assignee else 'Unassigned'
        if name not in assignee_map:
            assignee_map[name] = {'name': name, 'total': 0, 'completed': 0, 'pending': 0}
        assignee_map[name]['total'] += 1
        if t.status == 'Done':
            assignee_map[name]['completed'] += 1
        else:
            assignee_map[name]['pending'] += 1
    assignee_distribution = list(assignee_map.values())

    # 5. Trends Over Time (Daily completion & creation buckets)
    # Default window: past 7 or 14 or 30 days depending on range
    days_to_track = 7 if date_range == '7d' else (30 if date_range in ('30d', 'all') else 90)
    start_date = (now - timedelta(days=days_to_track - 1)).date()
    
    daily_buckets = {}
    for i in range(days_to_track):
        d_str = (start_date + timedelta(days=i)).isoformat()
        daily_buckets[d_str] = {'date': d_str, 'created': 0, 'completed': 0, 'activities': 0}
        
    for t in all_tasks:
        if t.created_at:
            d_str = t.created_at.date().isoformat()
            if d_str in daily_buckets:
                daily_buckets[d_str]['created'] += 1
        if t.status == 'Done' and t.updated_at:
            d_str = t.updated_at.date().isoformat()
            if d_str in daily_buckets:
                daily_buckets[d_str]['completed'] += 1

    # Activities trend
    activities_in_window = act_q.all()
    for act in activities_in_window:
        if act.created_at:
            d_str = act.created_at.date().isoformat()
            if d_str in daily_buckets:
                daily_buckets[d_str]['activities'] += 1

    trend_series = sorted(daily_buckets.values(), key=lambda x: x['date'])

    # 6. Timeline: Milestones and upcoming tasks
    timeline_milestones = [
        {
            'id': m.id,
            'name': m.name,
            'status': m.status,
            'progress': m.calculate_progress(),
            'start_date': m.start_date.isoformat() if m.start_date else None,
            'end_date': m.end_date.isoformat() if m.end_date else None
        }
        for m in milestones
    ]

    upcoming_tasks = []
    for t in all_tasks:
        if t.due_date and t.status != 'Done':
            upcoming_tasks.append({
                'id': t.id,
                'title': t.title,
                'priority': t.priority,
                'status': t.status,
                'assignee_name': t.assignee.name if t.assignee else 'Unassigned',
                'due_date': t.due_date.isoformat()
            })
    upcoming_tasks.sort(key=lambda x: x['due_date'])

    # 7. Contributor Summaries (descriptive, collaborative, non-competitive)
    contributors = []
    # Collect all users associated with project (members + owner)
    user_ids = set()
    if project.owner_id:
        user_ids.add(project.owner_id)
    for rm in room_members:
        user_ids.add(rm.user_id)

    for uid in user_ids:
        user = db.session.get(User, uid)
        if not user:
            continue
        
        assigned_tasks = [t for t in all_tasks if t.assignee_id == uid]
        completed_user_tasks = [t for t in assigned_tasks if t.status == 'Done']
        
        chat_count = 0
        if room:
            cq = ChatMessage.query.filter_by(room_id=room.id, user_id=uid)
            if threshold:
                cq = cq.filter(ChatMessage.created_at >= threshold)
            chat_count = cq.count()

        role = 'Owner' if uid == project.owner_id else 'Contributor'
        for rm in room_members:
            if rm.user_id == uid:
                role = rm.role.capitalize()
                break

        # Generate friendly descriptive note
        tasks_txt = f"{len(completed_user_tasks)} of {len(assigned_tasks)} tasks finished" if assigned_tasks else "Active across project work"
        chat_txt = f"{chat_count} chat messages" if chat_count > 0 else "Joined team workspace"
        desc = f"{tasks_txt} · {chat_txt}"

        contributors.append({
            'user_id': uid,
            'name': user.name,
            'email': user.email,
            'role': role,
            'tasks_assigned': len(assigned_tasks),
            'tasks_completed': len(completed_user_tasks),
            'chat_messages': chat_count,
            'summary': desc
        })

    contributors.sort(key=lambda x: (x['role'] != 'Owner', -x['tasks_completed'], x['name']))

    return {
        'overview': {
            'total_tasks': total_tasks,
            'completed_tasks': completed_tasks,
            'in_progress_tasks': in_progress_tasks,
            'in_review_tasks': in_review_tasks,
            'todo_tasks': todo_tasks,
            'completion_rate': completion_rate,
            'overdue_tasks': overdue_tasks,
            'milestones_total': milestones_total,
            'milestones_completed': milestones_completed,
            'milestone_progress_avg': milestone_progress_avg,
            'files_count': files_count,
            'active_participants_count': active_participants_count,
            'chat_messages_count': chat_messages_count,
            'activity_events_count': activity_events_count
        },
        'distributions': {
            'status': status_distribution,
            'priority': priority_distribution,
            'assignees': assignee_distribution
        },
        'trends': trend_series,
        'timeline': {
            'milestones': timeline_milestones,
            'upcoming_tasks': upcoming_tasks[:10]
        },
        'contributors': contributors,
        'date_range': date_range
    }
