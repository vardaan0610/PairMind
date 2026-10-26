import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Kanban, Calendar, Activity, Plus, Search, Filter,
  CheckSquare, MessageSquare, Clock, AlertCircle, FileCode,
  CheckCircle2, ChevronRight, X, ArrowLeft, Trash2, Edit3,
  UserCheck, Shield, ExternalLink, Code2, BarChart2, BookOpen
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { api, getStoredUser } from '../services/api';

const KANBAN_COLUMNS = [
  { id: 'To Do', label: 'To Do', color: 'border-t-slate-400', bg: 'bg-slate-50', badge: 'bg-slate-200 text-slate-700' },
  { id: 'In Progress', label: 'In Progress', color: 'border-t-blue-500', bg: 'bg-blue-50/40', badge: 'bg-blue-100 text-blue-700' },
  { id: 'In Review', label: 'In Review', color: 'border-t-amber-500', bg: 'bg-amber-50/40', badge: 'bg-amber-100 text-amber-700' },
  { id: 'Done', label: 'Done', color: 'border-t-emerald-500', bg: 'bg-emerald-50/40', badge: 'bg-emerald-100 text-emerald-700' }
];

export default function ProjectManagementPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const currentUser = getStoredUser();

  const [activeTab, setActiveTab] = useState('kanban'); // 'kanban' | 'milestones' | 'activity'
  const [project, setProject] = useState(null);
  const [room, setRoom] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [activities, setActivities] = useState([]);
  const [projectFiles, setProjectFiles] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [milestoneFilter, setMilestoneFilter] = useState('');

  // Modal States
  const [selectedTask, setSelectedTask] = useState(null);
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
  const [showMilestoneModal, setShowMilestoneModal] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState(null);

  // Form States for New Task
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    status: 'To Do',
    priority: 'Medium',
    assignee_id: '',
    milestone_id: '',
    due_date: '',
    related_files: [],
    checklist: []
  });

  // Form States for Milestone
  const [milestoneForm, setMilestoneForm] = useState({
    name: '',
    description: '',
    status: 'Planning',
    start_date: '',
    end_date: ''
  });

  // Comments and subtasks inside Task Details modal
  const [newComment, setNewComment] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [draggingTaskId, setDraggingTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  // Load project and management data
  const loadProjectData = async () => {
    setLoading(true);
    setError('');
    try {
      const projDetails = await api.getProject(projectId);
      setProject(projDetails.project);
      setRoom(projDetails.room);

      const [tasksRes, milestonesRes, filesRes, membersRes] = await Promise.all([
        api.getTasks(projectId),
        api.getMilestones(projectId),
        api.getProjectFiles(projectId).catch(() => ({ files: [] })),
        projDetails.room ? api.getParticipants(projDetails.room.room_code).catch(() => ({ members: [] })) : Promise.resolve({ members: [] })
      ]);

      setTasks(tasksRes.tasks || []);
      setMilestones(milestonesRes.milestones || []);
      setProjectFiles(filesRes.files || []);
      setParticipants(membersRes.members || []);
    } catch (err) {
      setError(err.message || 'Failed to load project management data.');
    } finally {
      setLoading(false);
    }
  };

  const loadActivities = async () => {
    try {
      const res = await api.getProjectActivity(projectId);
      setActivities(res.events || []);
    } catch (err) {
      console.error('Failed to load activity events:', err);
    }
  };

  useEffect(() => {
    loadProjectData();
  }, [projectId]);

  useEffect(() => {
    if (activeTab === 'activity') {
      loadActivities();
    }
  }, [activeTab, projectId]);

  // Current user permissions
  const isOwner = project && currentUser && project.owner_id === currentUser.id;
  const memberRecord = participants.find(p => p.user_id === currentUser?.id);
  const userRole = isOwner ? 'OWNER' : (memberRecord?.role || 'VIEWER');
  const userPerms = memberRecord?.permissions || {};
  const canCreateTasks = isOwner || userRole === 'EDITOR' || userPerms.create_tasks;
  const canUpdateTasks = isOwner || userRole === 'EDITOR' || userPerms.update_tasks;
  const canManageMilestones = isOwner || userRole === 'EDITOR' || userPerms.manage_milestones;

  // Drag and Drop handlers
  const handleDragStart = (e, taskId) => {
    if (!canUpdateTasks) return;
    setDraggingTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId.toString());
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, colId) => {
    if (!canUpdateTasks) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== colId) {
      setDragOverCol(colId);
    }
  };

  const handleDrop = async (e, targetStatus) => {
    if (!canUpdateTasks) return;
    e.preventDefault();
    setDragOverCol(null);
    const taskIdStr = e.dataTransfer.getData('text/plain') || draggingTaskId;
    const taskId = parseInt(taskIdStr);
    if (!taskId) return;

    const taskToMove = tasks.find(t => t.id === taskId);
    if (!taskToMove || taskToMove.status === targetStatus) return;

    // Optimistic UI update
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: targetStatus } : t));

    try {
      await api.updateTaskStatus(taskId, targetStatus);
      // Reload milestones to reflect updated progress
      const mRes = await api.getMilestones(projectId);
      setMilestones(mRes.milestones || []);
    } catch (err) {
      alert(`Failed to move task: ${err.message}`);
      loadProjectData();
    } finally {
      setDraggingTaskId(null);
    }
  };

  // Create Task
  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;

    try {
      const payload = {
        title: taskForm.title.trim(),
        description: taskForm.description.trim(),
        status: taskForm.status,
        priority: taskForm.priority,
        assignee_id: taskForm.assignee_id ? parseInt(taskForm.assignee_id) : null,
        milestone_id: taskForm.milestone_id ? parseInt(taskForm.milestone_id) : null,
        due_date: taskForm.due_date ? new Date(taskForm.due_date).toISOString() : null,
        related_files: taskForm.related_files,
        checklist: taskForm.checklist
      };

      const created = await api.createTask(projectId, payload);
      setTasks(prev => [...prev, created]);
      setShowCreateTaskModal(false);
      setTaskForm({
        title: '',
        description: '',
        status: 'To Do',
        priority: 'Medium',
        assignee_id: '',
        milestone_id: '',
        due_date: '',
        related_files: [],
        checklist: []
      });

      // Update milestones progress
      const mRes = await api.getMilestones(projectId);
      setMilestones(mRes.milestones || []);
    } catch (err) {
      alert(err.message || 'Failed to create task.');
    }
  };

  // Open Task Details
  const handleOpenTask = async (taskId) => {
    try {
      const details = await api.getTask(taskId);
      setSelectedTask(details);
    } catch (err) {
      alert(`Failed to load task details: ${err.message}`);
    }
  };

  // Update Task Field inside Modal
  const handleUpdateTaskField = async (fields) => {
    if (!selectedTask || !canUpdateTasks) return;
    try {
      const updated = await api.updateTask(selectedTask.id, fields);
      setSelectedTask(updated);
      setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));

      const mRes = await api.getMilestones(projectId);
      setMilestones(mRes.milestones || []);
    } catch (err) {
      alert(`Failed to update task: ${err.message}`);
    }
  };

  // Add Comment
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedTask) return;
    try {
      const commentRes = await api.addTaskComment(selectedTask.id, newComment.trim());
      setSelectedTask(prev => ({
        ...prev,
        comments: [...(prev.comments || []), commentRes],
        comment_count: (prev.comment_count || 0) + 1
      }));
      setNewComment('');
    } catch (err) {
      alert(`Failed to add comment: ${err.message}`);
    }
  };

  // Subtasks Checklist toggling
  const handleToggleSubtask = async (itemId, completed) => {
    if (!selectedTask || !canUpdateTasks) return;
    try {
      const updated = await api.toggleTaskChecklist(selectedTask.id, itemId, completed);
      setSelectedTask(updated);
      setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
    } catch (err) {
      alert(`Failed to update subtask: ${err.message}`);
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim() || !selectedTask || !canUpdateTasks) return;

    const currentChecklist = selectedTask.checklist || [];
    const newItem = {
      id: Date.now().toString(),
      title: newSubtaskTitle.trim(),
      completed: false
    };
    const updatedChecklist = [...currentChecklist, newItem];
    await handleUpdateTaskField({ checklist: updatedChecklist });
    setNewSubtaskTitle('');
  };

  const handleDeleteSubtask = async (itemId) => {
    if (!selectedTask || !canUpdateTasks) return;
    const currentChecklist = selectedTask.checklist || [];
    const updatedChecklist = currentChecklist.filter(item => item.id !== itemId);
    await handleUpdateTaskField({ checklist: updatedChecklist });
  };

  // Delete Task
  const handleDeleteTask = async (taskId) => {
    if (!canUpdateTasks) return;
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await api.deleteTask(taskId);
      setTasks(prev => prev.filter(t => t.id !== taskId));
      if (selectedTask?.id === taskId) {
        setSelectedTask(null);
      }
      const mRes = await api.getMilestones(projectId);
      setMilestones(mRes.milestones || []);
    } catch (err) {
      alert(`Failed to delete task: ${err.message}`);
    }
  };

  // Milestone Save
  const handleSaveMilestone = async (e) => {
    e.preventDefault();
    if (!milestoneForm.name.trim() || !canManageMilestones) return;
    try {
      const payload = {
        name: milestoneForm.name.trim(),
        description: milestoneForm.description.trim(),
        status: milestoneForm.status,
        start_date: milestoneForm.start_date ? new Date(milestoneForm.start_date).toISOString() : null,
        end_date: milestoneForm.end_date ? new Date(milestoneForm.end_date).toISOString() : null
      };

      if (editingMilestone) {
        const updated = await api.updateMilestone(editingMilestone.id, payload);
        setMilestones(prev => prev.map(m => m.id === updated.id ? updated : m));
      } else {
        const created = await api.createMilestone(projectId, payload);
        setMilestones(prev => [...prev, created]);
      }
      setShowMilestoneModal(false);
      setEditingMilestone(null);
      setMilestoneForm({ name: '', description: '', status: 'Planning', start_date: '', end_date: '' });
    } catch (err) {
      alert(`Failed to save milestone: ${err.message}`);
    }
  };

  const handleDeleteMilestone = async (milestoneId) => {
    if (!canManageMilestones) return;
    if (!window.confirm('Are you sure you want to delete this milestone? Linked tasks will remain unassigned.')) return;
    try {
      await api.deleteMilestone(milestoneId);
      setMilestones(prev => prev.filter(m => m.id !== milestoneId));
      loadProjectData();
    } catch (err) {
      alert(`Failed to delete milestone: ${err.message}`);
    }
  };

  // Filter tasks
  const filteredTasks = tasks.filter(t => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchesTitle = t.title.toLowerCase().includes(term);
      const matchesDesc = (t.description || '').toLowerCase().includes(term);
      if (!matchesTitle && !matchesDesc) return false;
    }
    if (priorityFilter && t.priority !== priorityFilter) return false;
    if (assigneeFilter) {
      if (assigneeFilter === 'unassigned' && t.assignee_id) return false;
      if (assigneeFilter !== 'unassigned' && t.assignee_id !== parseInt(assigneeFilter)) return false;
    }
    if (milestoneFilter && t.milestone_id !== parseInt(milestoneFilter)) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      {/* Subheader Navigation */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <Link
              to="/dashboard"
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-bold text-gray-900 tracking-tight">
                  {project?.name || 'Project Management'}
                </h1>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
                  {project?.language || 'python'}
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Kanban boards, milestone roadmaps, task checklists, and project activity feed.
              </p>
            </div>
          </div>

          {/* Module Links */}
          <div className="flex items-center space-x-2">
            {room && (
              <button
                onClick={() => navigate(`/workspace/${room.room_code}`)}
                className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition shadow-2xs"
              >
                <Code2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>Code Workspace</span>
              </button>
            )}
            <button
              onClick={() => navigate(`/projects/${projectId}/analytics`)}
              className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition shadow-2xs"
            >
              <BarChart2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Team Analytics</span>
            </button>
            <button
              onClick={() => navigate(`/projects/${projectId}/docs`)}
              className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition shadow-2xs"
            >
              <BookOpen className="w-3.5 h-3.5 text-purple-600" />
              <span>Documentation</span>
            </button>
          </div>
        </div>

        {/* View Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between border-t border-gray-100">
          <div className="flex space-x-6">
            <button
              onClick={() => setActiveTab('kanban')}
              className={`py-3 text-xs font-semibold border-b-2 flex items-center space-x-2 transition ${
                activeTab === 'kanban'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <Kanban className="w-4 h-4" />
              <span>Kanban Board</span>
              <span className="ml-1 px-1.5 py-0.2 text-[10px] rounded-full bg-gray-100 text-gray-600">
                {tasks.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('milestones')}
              className={`py-3 text-xs font-semibold border-b-2 flex items-center space-x-2 transition ${
                activeTab === 'milestones'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Milestones & Goals</span>
              <span className="ml-1 px-1.5 py-0.2 text-[10px] rounded-full bg-gray-100 text-gray-600">
                {milestones.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('activity')}
              className={`py-3 text-xs font-semibold border-b-2 flex items-center space-x-2 transition ${
                activeTab === 'activity'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Project Activity</span>
            </button>
          </div>

          <div className="flex items-center space-x-2 py-2">
            {canCreateTasks && (
              <button
                onClick={() => setShowCreateTaskModal(true)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Task</span>
              </button>
            )}

            {canManageMilestones && activeTab === 'milestones' && (
              <button
                onClick={() => {
                  setEditingMilestone(null);
                  setMilestoneForm({ name: '', description: '', status: 'Planning', start_date: '', end_date: '' });
                  setShowMilestoneModal(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-2xs transition"
              >
                <Plus className="w-3.5 h-3.5 text-indigo-600" />
                <span>New Milestone</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center text-sm text-gray-500">Loading project data...</div>
        ) : activeTab === 'kanban' ? (
          <div>
            {/* Filter Bar */}
            <div className="mb-6 bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center flex-1 min-w-[200px] max-w-md bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
                <Search className="w-4 h-4 text-gray-400 mr-2" />
                <input
                  type="text"
                  placeholder="Search tasks by title or description..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-transparent text-xs text-gray-900 w-full focus:outline-none"
                />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="text-gray-400 hover:text-gray-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Priority Filter */}
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="text-xs bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">All Priorities</option>
                  <option value="High">High Priority</option>
                  <option value="Medium">Medium Priority</option>
                  <option value="Low">Low Priority</option>
                </select>

                {/* Assignee Filter */}
                <select
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="text-xs bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">All Assignees</option>
                  <option value="unassigned">Unassigned</option>
                  {participants.map(m => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.user_name}
                    </option>
                  ))}
                </select>

                {/* Milestone Filter */}
                <select
                  value={milestoneFilter}
                  onChange={(e) => setMilestoneFilter(e.target.value)}
                  className="text-xs bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">All Milestones</option>
                  {milestones.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>

                {(searchTerm || priorityFilter || assigneeFilter || milestoneFilter) && (
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setPriorityFilter('');
                      setAssigneeFilter('');
                      setMilestoneFilter('');
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 px-2 py-1"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>

            {/* Kanban Columns Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
              {KANBAN_COLUMNS.map((col) => {
                const columnTasks = filteredTasks.filter(t => t.status === col.id);
                const isDragTarget = dragOverCol === col.id;

                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => handleDragOver(e, col.id)}
                    onDrop={(e) => handleDrop(e, col.id)}
                    className={`bg-white rounded-xl border border-gray-200 shadow-2xs flex flex-col min-h-[500px] transition ${
                      col.color
                    } border-t-4 ${
                      isDragTarget ? 'ring-2 ring-indigo-500 bg-indigo-50/20' : ''
                    }`}
                  >
                    {/* Column Header */}
                    <div className="p-3.5 border-b border-gray-100 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-gray-900 tracking-tight">{col.label}</span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${col.badge}`}>
                          {columnTasks.length}
                        </span>
                      </div>
                      {canCreateTasks && (
                        <button
                          onClick={() => {
                            setTaskForm(prev => ({ ...prev, status: col.id }));
                            setShowCreateTaskModal(true);
                          }}
                          className="text-gray-400 hover:text-gray-700 p-1 rounded hover:bg-gray-100"
                          title={`Add task in ${col.label}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Column Task Cards */}
                    <div className="p-3 flex-1 flex flex-col space-y-3">
                      {columnTasks.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center py-10 border-2 border-dashed border-gray-100 rounded-lg text-center">
                          <p className="text-[11px] text-gray-400">No tasks in {col.label}</p>
                          {canUpdateTasks && (
                            <p className="text-[10px] text-gray-400 mt-1">Drag and drop tasks here</p>
                          )}
                        </div>
                      ) : (
                        columnTasks.map((task) => {
                          const isHigh = task.priority === 'High';
                          const isMed = task.priority === 'Medium';
                          const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'Done';

                          return (
                            <div
                              key={task.id}
                              draggable={canUpdateTasks}
                              onDragStart={(e) => handleDragStart(e, task.id)}
                              onClick={() => handleOpenTask(task.id)}
                              className={`p-3.5 bg-white rounded-lg border border-gray-200 shadow-2xs hover:shadow-sm hover:border-indigo-300 transition cursor-pointer flex flex-col justify-between ${
                                draggingTaskId === task.id ? 'opacity-40' : ''
                              }`}
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2 mb-2">
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                                      isHigh
                                        ? 'bg-red-50 text-red-700 border border-red-200'
                                        : isMed
                                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    }`}
                                  >
                                    {task.priority}
                                  </span>

                                  {task.milestone_name && (
                                    <span className="text-[10px] font-medium text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100 truncate max-w-[110px]">
                                      {task.milestone_name}
                                    </span>
                                  )}
                                </div>

                                <h4 className="text-xs font-bold text-gray-900 line-clamp-2">
                                  {task.title}
                                </h4>

                                {task.description && (
                                  <p className="text-[11px] text-gray-500 mt-1 line-clamp-2">
                                    {task.description}
                                  </p>
                                )}
                              </div>

                              {/* Card Meta Footer */}
                              <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                                <div className="flex items-center space-x-2">
                                  {task.total_subtasks > 0 && (
                                    <span
                                      className={`flex items-center space-x-1 ${
                                        task.completed_subtasks === task.total_subtasks
                                          ? 'text-emerald-600 font-semibold'
                                          : 'text-gray-500'
                                      }`}
                                      title="Checklist subtasks completed"
                                    >
                                      <CheckSquare className="w-3 h-3" />
                                      <span>{task.completed_subtasks}/{task.total_subtasks}</span>
                                    </span>
                                  )}

                                  {task.comment_count > 0 && (
                                    <span className="flex items-center space-x-1 text-gray-400" title="Comments">
                                      <MessageSquare className="w-3 h-3" />
                                      <span>{task.comment_count}</span>
                                    </span>
                                  )}

                                  {task.related_files && task.related_files.length > 0 && (
                                    <span className="flex items-center space-x-1 text-indigo-500" title="Attached files">
                                      <FileCode className="w-3 h-3" />
                                      <span>{task.related_files.length}</span>
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center space-x-2">
                                  {task.due_date && (
                                    <span
                                      className={`flex items-center space-x-1 ${
                                        isOverdue ? 'text-red-600 font-bold' : 'text-gray-400'
                                      }`}
                                      title={isOverdue ? 'Overdue!' : 'Due date'}
                                    >
                                      <Clock className="w-3 h-3" />
                                      <span>{new Date(task.due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                                    </span>
                                  )}

                                  <div
                                    className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center border border-indigo-200"
                                    title={task.assignee_name || 'Unassigned'}
                                  >
                                    {(task.assignee_name || 'U')[0].toUpperCase()}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : activeTab === 'milestones' ? (
          /* MILESTONES VIEW */
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-base font-bold text-gray-900">Project Milestones & Roadmaps</h2>
                <p className="text-xs text-gray-500">
                  Track high-level goals. Milestone progress is automatically calculated based on completed tasks.
                </p>
              </div>
            </div>

            {milestones.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <h3 className="text-sm font-bold text-gray-900">No Milestones Defined</h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                  Break down your project into achievable milestones like "Database Schema", "Auth System", or "UI Prototype".
                </p>
                {canManageMilestones && (
                  <button
                    onClick={() => {
                      setEditingMilestone(null);
                      setMilestoneForm({ name: '', description: '', status: 'Planning', start_date: '', end_date: '' });
                      setShowMilestoneModal(true);
                    }}
                    className="mt-4 inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create First Milestone</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {milestones.map((m) => {
                  const progress = m.progress || 0;
                  const isDone = m.status === 'Completed' || progress === 100;

                  return (
                    <div
                      key={m.id}
                      className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs hover:shadow-sm transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between">
                          <div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                isDone
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : m.status === 'In Progress'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {m.status}
                            </span>
                            <h3 className="text-base font-bold text-gray-900 mt-2">{m.name}</h3>
                          </div>

                          {canManageMilestones && (
                            <div className="flex items-center space-x-1">
                              <button
                                onClick={() => {
                                  setEditingMilestone(m);
                                  setMilestoneForm({
                                    name: m.name,
                                    description: m.description || '',
                                    status: m.status || 'Planning',
                                    start_date: m.start_date ? m.start_date.slice(0, 10) : '',
                                    end_date: m.end_date ? m.end_date.slice(0, 10) : ''
                                  });
                                  setShowMilestoneModal(true);
                                }}
                                className="p-1 text-gray-400 hover:text-indigo-600 rounded hover:bg-gray-100"
                                title="Edit Milestone"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteMilestone(m.id)}
                                className="p-1 text-gray-400 hover:text-red-600 rounded hover:bg-gray-100"
                                title="Delete Milestone"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <p className="text-xs text-gray-500 mt-2 line-clamp-3">
                          {m.description || 'No description provided.'}
                        </p>

                        {/* Progress bar */}
                        <div className="mt-5">
                          <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                            <span className="text-gray-700">Task Completion</span>
                            <span className="text-indigo-600 font-bold">{progress}%</span>
                          </div>
                          <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                isDone ? 'bg-emerald-500' : 'bg-indigo-600'
                              }`}
                              style={{ width: `${progress}%` }}
                            ></div>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-gray-400 mt-1">
                            <span>{m.completed_tasks} completed</span>
                            <span>{m.total_tasks} total tasks</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                        <span>
                          {m.start_date ? `Started: ${new Date(m.start_date).toLocaleDateString()}` : 'No start date'}
                        </span>
                        <span>
                          {m.end_date ? `Target: ${new Date(m.end_date).toLocaleDateString()}` : 'No deadline'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* ACTIVITY FEED VIEW */
          <div className="max-w-3xl mx-auto">
            <div className="mb-6">
              <h2 className="text-base font-bold text-gray-900">Project Activity History</h2>
              <p className="text-xs text-gray-500">
                Recent actions and updates across tasks, milestones, documents, and code files.
              </p>
            </div>

            {activities.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                <Activity className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <h3 className="text-sm font-bold text-gray-900">No Activity Recorded Yet</h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                  Actions like creating tasks, moving Kanban cards, editing files, or publishing documentation will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {activities.map((event) => {
                  const isTask = event.event_type === 'task';
                  const isMilestone = event.event_type === 'milestone';
                  const isFile = event.event_type === 'file';
                  const isDoc = event.event_type === 'document';

                  return (
                    <div
                      key={event.id}
                      className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs flex items-start space-x-3"
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white font-bold text-xs ${
                          isTask
                            ? 'bg-blue-600'
                            : isMilestone
                            ? 'bg-purple-600'
                            : isFile
                            ? 'bg-indigo-600'
                            : isDoc
                            ? 'bg-emerald-600'
                            : 'bg-gray-600'
                        }`}
                      >
                        {isTask ? (
                          <Kanban className="w-4 h-4" />
                        ) : isMilestone ? (
                          <Calendar className="w-4 h-4" />
                        ) : isFile ? (
                          <FileCode className="w-4 h-4" />
                        ) : (
                          <BookOpen className="w-4 h-4" />
                        )}
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-gray-900">{event.title}</h4>
                          <span className="text-[11px] text-gray-400">
                            {event.created_at ? new Date(event.created_at).toLocaleString() : ''}
                          </span>
                        </div>
                        {event.description && (
                          <p className="text-xs text-gray-600 mt-1">{event.description}</p>
                        )}
                        <span className="inline-block mt-2 text-[10px] text-gray-400">
                          By <strong className="text-gray-600">{event.user_name}</strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* CREATE TASK MODAL */}
      {showCreateTaskModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-gray-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-gray-900">Create New Task</h3>
              <button onClick={() => setShowCreateTaskModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase">Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Implement user authentication middleware"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase">Description</label>
                <textarea
                  rows={3}
                  placeholder="Detailed requirements, edge cases, and testing criteria..."
                  value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase">Status</label>
                  <select
                    value={taskForm.status}
                    onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Done">Done</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase">Assignee</label>
                  <select
                    value={taskForm.assignee_id}
                    onChange={(e) => setTaskForm({ ...taskForm, assignee_id: e.target.value })}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    <option value="">Unassigned</option>
                    {participants.map(m => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.user_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase">Milestone</label>
                  <select
                    value={taskForm.milestone_id}
                    onChange={(e) => setTaskForm({ ...taskForm, milestone_id: e.target.value })}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    <option value="">None</option>
                    {milestones.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase">Due Date</label>
                <input
                  type="date"
                  value={taskForm.due_date}
                  onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Related project files selector */}
              {projectFiles.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">
                    Attach Project Files
                  </label>
                  <div className="max-h-28 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1 bg-gray-50">
                    {projectFiles.map(f => {
                      const isChecked = taskForm.related_files.includes(f.file_path);
                      return (
                        <label key={f.id} className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setTaskForm({ ...taskForm, related_files: [...taskForm.related_files, f.file_path] });
                              } else {
                                setTaskForm({
                                  ...taskForm,
                                  related_files: taskForm.related_files.filter(p => p !== f.file_path)
                                });
                              }
                            }}
                            className="rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="font-mono text-[11px]">{f.file_path}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowCreateTaskModal(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK DETAILS MODAL */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 border border-gray-200 max-h-[90vh] overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between pb-3 border-b border-gray-100 mb-4">
                <div className="flex-1 pr-4">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    Task #{selectedTask.id} &bull; Created by {selectedTask.creator_name || 'System'}
                  </span>
                  <input
                    type="text"
                    disabled={!canUpdateTasks}
                    value={selectedTask.title}
                    onChange={(e) => setSelectedTask({ ...selectedTask, title: e.target.value })}
                    onBlur={(e) => handleUpdateTaskField({ title: e.target.value })}
                    className="text-lg font-bold text-gray-900 w-full mt-1 bg-transparent focus:outline-none focus:border-b-2 focus:border-indigo-500"
                  />
                </div>
                <button onClick={() => setSelectedTask(null)} className="text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Status & Priority & Assignee Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4 bg-gray-50 p-3 rounded-lg border border-gray-200">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase">Status</label>
                  <select
                    disabled={!canUpdateTasks}
                    value={selectedTask.status}
                    onChange={(e) => handleUpdateTaskField({ status: e.target.value })}
                    className="mt-1 block w-full text-xs font-semibold bg-white border border-gray-300 rounded p-1.5"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Done">Done</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase">Priority</label>
                  <select
                    disabled={!canUpdateTasks}
                    value={selectedTask.priority}
                    onChange={(e) => handleUpdateTaskField({ priority: e.target.value })}
                    className="mt-1 block w-full text-xs font-semibold bg-white border border-gray-300 rounded p-1.5"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase">Assignee</label>
                  <select
                    disabled={!canUpdateTasks}
                    value={selectedTask.assignee_id || ''}
                    onChange={(e) => handleUpdateTaskField({ assignee_id: e.target.value ? parseInt(e.target.value) : null })}
                    className="mt-1 block w-full text-xs font-semibold bg-white border border-gray-300 rounded p-1.5"
                  >
                    <option value="">Unassigned</option>
                    {participants.map(m => (
                      <option key={m.user_id} value={m.user_id}>{m.user_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Description */}
              <div className="mb-5">
                <label className="block text-xs font-semibold text-gray-700 mb-1">Description</label>
                <textarea
                  disabled={!canUpdateTasks}
                  rows={3}
                  value={selectedTask.description || ''}
                  placeholder="Task details and instructions..."
                  onChange={(e) => setSelectedTask({ ...selectedTask, description: e.target.value })}
                  onBlur={(e) => handleUpdateTaskField({ description: e.target.value })}
                  className="w-full text-xs text-gray-800 p-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Checklist / Subtasks */}
              <div className="mb-5 bg-white border border-gray-200 rounded-lg p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <CheckSquare className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs font-bold text-gray-900">Checklist & Subtasks</span>
                  </div>
                  <span className="text-xs font-semibold text-gray-500">
                    {selectedTask.completed_subtasks || 0}/{selectedTask.total_subtasks || 0} completed
                  </span>
                </div>

                {/* Progress bar */}
                {selectedTask.total_subtasks > 0 && (
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden mb-3">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-300"
                      style={{
                        width: `${Math.round(((selectedTask.completed_subtasks || 0) / selectedTask.total_subtasks) * 100)}%`
                      }}
                    ></div>
                  </div>
                )}

                {/* Subtask items */}
                <div className="space-y-1.5">
                  {(selectedTask.checklist || []).map((item) => (
                    <div key={item.id} className="flex items-center justify-between group p-1.5 rounded hover:bg-gray-50">
                      <label className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={item.completed}
                          disabled={!canUpdateTasks}
                          onChange={(e) => handleToggleSubtask(item.id, e.target.checked)}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className={item.completed ? 'line-through text-gray-400' : 'text-gray-800'}>
                          {item.title}
                        </span>
                      </label>
                      {canUpdateTasks && (
                        <button
                          onClick={() => handleDeleteSubtask(item.id)}
                          className="text-gray-300 hover:text-red-600 opacity-0 group-hover:opacity-100 transition p-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {canUpdateTasks && (
                  <form onSubmit={handleAddSubtask} className="mt-2 flex items-center space-x-2">
                    <input
                      type="text"
                      placeholder="Add an item to the checklist..."
                      value={newSubtaskTitle}
                      onChange={(e) => setNewSubtaskTitle(e.target.value)}
                      className="flex-1 text-xs px-2.5 py-1.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-xs rounded-lg transition"
                    >
                      Add
                    </button>
                  </form>
                )}
              </div>

              {/* Related Project Files */}
              {selectedTask.related_files && selectedTask.related_files.length > 0 && (
                <div className="mb-5">
                  <span className="block text-xs font-semibold text-gray-700 mb-2">Related Project Files</span>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTask.related_files.map((file, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-gray-100 text-gray-700 border border-gray-200"
                      >
                        <FileCode className="w-3 h-3 text-indigo-500" />
                        <span>{file}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Comments Section */}
              <div className="border-t border-gray-100 pt-4">
                <h4 className="text-xs font-bold text-gray-900 mb-3 flex items-center space-x-2">
                  <MessageSquare className="w-4 h-4 text-indigo-600" />
                  <span>Discussion & Comments ({selectedTask.comments?.length || 0})</span>
                </h4>

                <div className="space-y-3 mb-4 max-h-48 overflow-y-auto pr-1">
                  {(!selectedTask.comments || selectedTask.comments.length === 0) ? (
                    <p className="text-xs text-gray-400 italic">No comments yet. Start the discussion!</p>
                  ) : (
                    selectedTask.comments.map((c) => (
                      <div key={c.id} className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-bold text-gray-800">{c.user_name}</span>
                          <span className="text-gray-400">
                            {c.created_at ? new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                          </span>
                        </div>
                        <p className="text-xs text-gray-700 whitespace-pre-wrap">{c.comment}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleAddComment} className="flex items-center space-x-2">
                  <input
                    type="text"
                    placeholder="Write a comment..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    className="flex-1 text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg transition"
                  >
                    Post
                  </button>
                </form>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between">
              {canUpdateTasks && (
                <button
                  onClick={() => handleDeleteTask(selectedTask.id)}
                  className="inline-flex items-center space-x-1 text-xs text-red-600 hover:text-red-700 font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Task</span>
                </button>
              )}
              <button
                onClick={() => setSelectedTask(null)}
                className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold ml-auto"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MILESTONE MODAL */}
      {showMilestoneModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-gray-900">
                {editingMilestone ? 'Edit Milestone' : 'Create Milestone'}
              </h3>
              <button onClick={() => setShowMilestoneModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMilestone} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase">Milestone Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alpha Release v0.1"
                  value={milestoneForm.name}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, name: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase">Description</label>
                <textarea
                  rows={3}
                  placeholder="Milestone scope and deliverable goals..."
                  value={milestoneForm.description}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, description: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase">Status</label>
                <select
                  value={milestoneForm.status}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, status: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  <option value="Planning">Planning</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase">Start Date</label>
                  <input
                    type="date"
                    value={milestoneForm.start_date}
                    onChange={(e) => setMilestoneForm({ ...milestoneForm, start_date: e.target.value })}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase">Target Deadline</label>
                  <input
                    type="date"
                    value={milestoneForm.end_date}
                    onChange={(e) => setMilestoneForm({ ...milestoneForm, end_date: e.target.value })}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowMilestoneModal(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition"
                >
                  {editingMilestone ? 'Update Milestone' : 'Create Milestone'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
