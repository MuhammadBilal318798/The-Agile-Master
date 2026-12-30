import { FinishProject } from '../components/ProjectHistory';
import { useRetro } from '../components/RetroHub';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  Plus,
  Search,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  CheckCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CheckSquare,
  ListTodo,
  Flag,
  Layers,
  ShieldCheck,
  Users,
  Clock,
  Tag,
  X
} from 'lucide-react';
import AgileBackground from '../components/AgileBackground';
import BrandLogo from '../components/BrandLogo';
import BacklogItemModal from '../components/BacklogItemModal';

const API_BASE = 'http://localhost:5000/api/backlog';

const PRIORITY_STYLES = {
  High: 'bg-rose-50 text-rose-700 border-rose-200',
  Medium: 'bg-amber-50 text-amber-800 border-amber-200',
  Low: 'bg-sky-50 text-sky-700 border-sky-200'
};

const PRIORITY_BAR_COLORS = {
  High: 'bg-rose-500',
  Medium: 'bg-amber-400',
  Low: 'bg-sky-400'
};

const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };

const TYPE_STYLES = {
  'User Story': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Bug: 'bg-rose-50 text-rose-700 border-rose-200',
  'Technical Task': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Spike: 'bg-purple-50 text-purple-700 border-purple-200'
};

const STATUS_STYLES = {
  Backlog: 'bg-slate-100 text-slate-700 border-slate-200',
  Ready: 'bg-teal-50 text-teal-700 border-teal-200',
  'In Sprint': 'bg-blue-50 text-blue-700 border-blue-200',
  Done: 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

export default function ProductBacklog({ user }) {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [items, setItems] = useState([]);
  const {socket} = useRetro();
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('manual'); // manual | priority | points | newest

  // UI state
  const [expandedIds, setExpandedIds] = useState({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  const getAuthHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`
  });

  const showSuccess = (message) => {
    setErrorBanner('');
    setFeedback(message);
    setTimeout(() => setFeedback(''), 3500);
  };

  const fetchBacklog = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await axios.get(`${API_BASE}/project/${projectId}`, {
        headers: getAuthHeaders()
      });
      setProject(res.data.project);
      setItems(res.data.items || []);
      setCanEdit(Boolean(res.data.canEdit));
    } catch (err) {
      if (err.response?.data?.message) {
        setLoadError(err.response.data.message);
      } else if (err.response?.status === 404) {
        setLoadError('Backlog API endpoint not found (404). Please restart the backend server.');
      } else if (!err.response) {
        setLoadError(
          'Cannot reach the backend server on http://localhost:5000. Please make sure it is running.'
        );
      } else {
        setLoadError('Unable to load product backlog.');
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchBacklog();
    const finished = id => { if (id === projectId) fetchBacklog(); };
    socket?.on('projectFinished', finished);
    socket?.on('backlogUpdated', finished);
    return () => {
      socket?.off('projectFinished', finished);
      socket?.off('backlogUpdated', finished);
    };
  }, [fetchBacklog, socket, projectId]);

  const canReorder =
    canEdit &&
    sortBy === 'manual' &&
    searchQuery.trim() === '' &&
    priorityFilter === 'All' &&
    statusFilter === 'All';

  const displayedItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (priorityFilter !== 'All' && item.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!query) return true;
      return (
        item.storyKey.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query) ||
        item.tags?.some((tag) => tag.toLowerCase().includes(query))
      );
    });

    if (sortBy === 'priority') {
      return [...filtered].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
    }
    if (sortBy === 'points') {
      return [...filtered].sort((a, b) => (b.storyPoints || 0) - (a.storyPoints || 0));
    }
    if (sortBy === 'newest') {
      return [...filtered].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return filtered;
  }, [items, searchQuery, priorityFilter, statusFilter, sortBy]);

  const stats = useMemo(() => {
    const totalPoints = items.reduce((sum, item) => sum + (item.storyPoints || 0), 0);
    const highPriorityCount = items.filter((item) => item.priority === 'High').length;
    const readyCount = items.filter((item) => item.status === 'Ready').length;
    return {
      totalItems: items.length,
      highPriorityCount,
      readyCount,
      totalPoints
    };
  }, [items]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSaved = (savedItem, isEditing) => {
    if (isEditing) {
      setItems((prev) => prev.map((item) => (item._id === savedItem._id ? savedItem : item)));
      showSuccess(`${savedItem.storyKey} updated successfully.`);
    } else {
      setItems((prev) => [...prev, savedItem]);
      setExpandedIds((prev) => ({ ...prev, [savedItem._id]: true }));
      showSuccess(`${savedItem.storyKey} added to the product backlog.`);
    }
  };

  const handleQuickPriorityChange = async (item, newPriority) => {
    if (item.priority === newPriority) return;
    try {
      const res = await axios.put(
        `${API_BASE}/${item._id}`,
        { priority: newPriority },
        { headers: getAuthHeaders() }
      );
      setItems((prev) => prev.map((entry) => (entry._id === item._id ? res.data : entry)));
      showSuccess(`${item.storyKey} priority updated to ${newPriority}.`);
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Failed to update priority.');
    }
  };

  const handleMoveItem = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    setItems(reordered);

    try {
      const res = await axios.put(
        `${API_BASE}/project/${projectId}/reorder`,
        { orderedIds: reordered.map((item) => item._id) },
        { headers: getAuthHeaders() }
      );
      setItems(res.data.items);
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Failed to save new priority order.');
      fetchBacklog();
    }
  };

  const confirmDelete = async () => {
    if (!deletingItem) return;
    try {
      const res = await axios.delete(`${API_BASE}/${deletingItem._id}`, {
        headers: getAuthHeaders()
      });
      setItems((prev) => prev.filter((item) => item._id !== deletingItem._id));
      setDeletingItem(null);
      showSuccess(res.data.message);
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Failed to delete backlog item.');
      setDeletingItem(null);
    }
  };

  return (
    <AgileBackground variant="app">
      {/* Brand Accent Bar */}
      <div className="h-1.5 bg-gradient-to-r from-[#0F1F38] via-[#2563EB] to-[#38BDF8]" />

      {/* Glass Navbar */}
      <nav className="bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3 flex flex-wrap justify-between items-center gap-3 sticky top-0 z-30 shadow-sm shadow-slate-900/5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0F1F38] hover:text-blue-600 hover:bg-blue-50 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Dashboard
          </button>
          <span className="h-6 w-px bg-slate-200" />
          <BrandLogo variant="mark" className="w-9 h-9 ring-blue-200/80" />
          <div className="flex items-center gap-2">
            {project && (
              <span className="font-mono text-xs font-bold bg-[#0F1F38] text-sky-200 px-2 py-0.5 rounded-md">
                {project.key}
              </span>
            )}
            <span className="font-extrabold text-[#0F1F38] text-sm sm:text-base">
              {project ? `${project.name} — Backlog` : 'Product Backlog'}
            </span>
          </div>
          {!canEdit && !loading && !loadError && (
            <span className="text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full">
              Read Only
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-[#0F1F38]">{user.name}</p>
            <p className="text-[11px] text-slate-500">{user.role}</p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setIsModalOpen(true);
              }}
              className="btn-brand inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add User Story
            </button>
          )}
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7">
        {loading ? (
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-white shadow-md p-12 text-center text-sm font-medium text-slate-500">
            Loading product backlog...
          </div>
        ) : loadError ? (
          <div className="bg-white/95 rounded-2xl border border-rose-200 shadow-lg p-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-[#0F1F38]">{loadError}</p>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="mt-4 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#0F1F38] text-xs font-bold rounded-xl cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        ) : (
          <>
            {/* Feedback Banners */}
            {feedback && (
              <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold rounded-xl flex items-center justify-between shadow-sm">
                <span className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  {feedback}
                </span>
                <button
                  type="button"
                  onClick={() => setFeedback('')}
                  className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            {errorBanner && (
              <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold rounded-xl flex items-center justify-between shadow-sm">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  {errorBanner}
                </span>
                <button
                  type="button"
                  onClick={() => setErrorBanner('')}
                  className="text-rose-600 hover:text-rose-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Project Banner */}
            {project && (
              <section className="relative rounded-2xl overflow-hidden mb-6 p-6 bg-gradient-to-r from-[#0F1F38] via-[#1E3A8A] to-[#0284C7] text-white shadow-xl shadow-slate-900/15">
                <div className="pointer-events-none absolute inset-0 bg-agile-grid-light" aria-hidden="true" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-mono text-xs font-bold bg-sky-400/25 border border-sky-200/40 text-sky-100 px-2.5 py-0.5 rounded-md">
                        {project.key}
                      </span>
                      <span className="text-xs font-semibold text-blue-100">Product Backlog</span>
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight">{project.name}</h1>
                    <div className="flex flex-wrap items-center gap-4 mt-2.5 text-xs text-blue-100/90">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-sky-200" />
                        SM: <strong className="text-white">{project.scrumMasterId?.name || 'Not assigned'}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-emerald-200" />
                        Developers: <strong className="text-white">{project.developers?.length || 0}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-sky-200" />
                        {project.sprintDurationWeeks || 2}-week sprints
                      </span>
                      <span>
                        PO: <strong className="text-white">{project.productOwnerId?.name}</strong>
                      </span>
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setIsModalOpen(true);
                      }}
                      className="shrink-0 inline-flex items-center justify-center gap-2 bg-white text-[#0F1F38] hover:bg-sky-50 font-extrabold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-slate-950/20 transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-blue-600" />
                      Add User Story
                    </button>
                  )}
                </div>
              </section>
            )}

            {canEdit && project && items.length > 0 && items.every(item => item.status === 'Done') && (
              <div className="mb-5 p-4 bg-white border border-emerald-200 rounded-2xl">
                <h2 className="font-bold text-emerald-800">All backlog items are complete</h2>
                <FinishProject project={{ ...project, doneCount: items.length, backlogCount: items.length,
                  finishBlocked: project.openSprint ? 'Complete the sprint or cancel the draft first.' : '' }}
                  onRefresh={fetchBacklog} />
              </div>
            )}
            {/* Stats Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white/90 backdrop-blur-sm p-4 rounded-2xl border border-slate-200/80 shadow-md shadow-slate-900/5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Total Stories
                  </p>
                  <p className="text-2xl font-extrabold text-[#0F1F38] mt-1">{stats.totalItems}</p>
                </div>
                <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-sm">
                  <ListTodo className="w-5 h-5" />
                </span>
              </div>
              <div className="bg-white/90 backdrop-blur-sm p-4 rounded-2xl border border-rose-100 shadow-md shadow-slate-900/5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    High Priority
                  </p>
                  <p className="text-2xl font-extrabold text-rose-600 mt-1">
                    {stats.highPriorityCount}
                  </p>
                </div>
                <span className="p-2.5 bg-gradient-to-br from-rose-500 to-red-600 text-white rounded-xl shadow-sm">
                  <Flag className="w-5 h-5" />
                </span>
              </div>
              <div className="bg-white/90 backdrop-blur-sm p-4 rounded-2xl border border-teal-100 shadow-md shadow-slate-900/5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Ready
                  </p>
                  <p className="text-2xl font-extrabold text-teal-600 mt-1">{stats.readyCount}</p>
                </div>
                <span className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-500 text-white rounded-xl shadow-sm">
                  <CheckSquare className="w-5 h-5" />
                </span>
              </div>
              <div className="bg-white/90 backdrop-blur-sm p-4 rounded-2xl border border-sky-200/80 shadow-md shadow-slate-900/5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Story Points
                  </p>
                  <p className="text-2xl font-extrabold text-sky-700 mt-1">
                    {stats.totalPoints}
                  </p>
                </div>
                <span className="p-2.5 bg-gradient-to-br from-sky-500 to-blue-600 text-white rounded-xl shadow-sm">
                  <Layers className="w-5 h-5" />
                </span>
              </div>
            </div>

            {/* Filters & Controls */}
            <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-900/5 overflow-hidden">
              <div className="p-4 border-b border-slate-200/80 bg-gradient-to-r from-slate-50 via-white to-blue-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="relative w-full lg:w-72">
                  <Search className="w-4 h-4 text-blue-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search key, title, or tag..."
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#0F1F38] focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  >
                    <option value="All">All Priorities</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#0F1F38] focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Backlog">Backlog</option>
                    <option value="Ready">Ready</option>
                    <option value="In Sprint">In Sprint</option>
                    <option value="Done">Done</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#0F1F38] focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  >
                    <option value="manual">Sort: Priority Order</option>
                    <option value="priority">Sort: Priority Level</option>
                    <option value="points">Sort: Story Points</option>
                    <option value="newest">Sort: Newest First</option>
                  </select>
                </div>
              </div>

              {canEdit && !canReorder && items.length > 1 && (
                <div className="px-4 py-2 bg-amber-50/80 border-b border-amber-100 text-[11px] text-amber-800">
                  Clear filters and select <strong>Sort: Priority Order</strong> to reorder backlog
                  items up or down.
                </div>
              )}

              {/* Backlog Items List */}
              {displayedItems.length === 0 ? (
                <div className="p-12 text-center text-slate-500 text-sm">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-100 to-sky-100 text-blue-700 flex items-center justify-center mx-auto mb-3">
                    <ListTodo className="w-8 h-8" />
                  </div>
                  {items.length === 0 ? (
                    <>
                      <p className="font-semibold text-slate-700">Your product backlog is empty.</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Start adding user stories, priorities, and acceptance criteria.
                      </p>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(null);
                            setIsModalOpen(true);
                          }}
                          className="btn-brand mt-4 inline-flex items-center gap-1.5 text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          Add First User Story
                        </button>
                      )}
                    </>
                  ) : (
                    <p>No backlog items match your current filters.</p>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {displayedItems.map((item, idx) => {
                    const isExpanded = Boolean(expandedIds[item._id]);

                    return (
                      <div
                        key={item._id}
                        className="relative pl-5 pr-4 py-4 hover:bg-blue-50/35 transition-colors"
                      >
                        {/* Left Priority Accent Strip */}
                        <span
                          className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full ${
                            PRIORITY_BAR_COLORS[item.priority] || PRIORITY_BAR_COLORS.Medium
                          }`}
                        />

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          {/* Left: Order & Story Info */}
                          <div className="flex items-start gap-3 min-w-0">
                            {canReorder && (
                              <div className="flex flex-col gap-0.5 shrink-0 pt-0.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveItem(idx, -1)}
                                  title="Move up in priority"
                                  className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-100 disabled:opacity-30 disabled:hover:bg-transparent rounded-md cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === displayedItems.length - 1}
                                  onClick={() => handleMoveItem(idx, 1)}
                                  title="Move down in priority"
                                  className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-100 disabled:opacity-30 disabled:hover:bg-transparent rounded-md cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="flex items-center flex-wrap gap-2">
                                <span className="font-mono text-[11px] font-bold bg-[#0F1F38] text-sky-200 px-2 py-0.5 rounded-md">
                                  {item.storyKey}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                    TYPE_STYLES[item.type] || TYPE_STYLES['User Story']
                                  }`}
                                >
                                  {item.type}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                    STATUS_STYLES[item.status] || STATUS_STYLES.Backlog
                                  }`}
                                >
                                  {item.status}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleExpand(item._id)}
                                className="mt-1.5 text-left font-bold text-sm text-[#0F1F38] hover:text-blue-600 transition-colors cursor-pointer block"
                              >
                                {item.title}
                              </button>

                              <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-slate-500">
                                {item.acceptanceCriteria?.length > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <CheckSquare className="w-3 h-3 text-emerald-500" />
                                    {item.acceptanceCriteria.length} acceptance{' '}
                                    {item.acceptanceCriteria.length === 1
                                      ? 'criterion'
                                      : 'criteria'}
                                  </span>
                                )}
                                {item.tags?.length > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <Tag className="w-3 h-3 text-blue-500" />
                                    {item.tags.join(', ')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Right: Priority, Points & Actions */}
                          <div className="flex items-center flex-wrap gap-2 shrink-0 pl-0 sm:pl-4">
                            {canEdit ? (
                              <select
                                value={item.priority}
                                onChange={(e) => handleQuickPriorityChange(item, e.target.value)}
                                aria-label={`Priority for ${item.storyKey}`}
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none ${
                                  PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.Medium
                                }`}
                              >
                                <option value="High">High</option>
                                <option value="Medium">Medium</option>
                                <option value="Low">Low</option>
                              </select>
                            ) : (
                              <span
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                  PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.Medium
                                }`}
                              >
                                {item.priority}
                              </span>
                            )}

                            <span className="min-w-[54px] text-center text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                              {item.storyPoints !== null && item.storyPoints !== undefined
                                ? `${item.storyPoints} pts`
                                : '— pts'}
                            </span>

                            <button
                              type="button"
                              onClick={() => toggleExpand(item._id)}
                              title={isExpanded ? 'Hide details' : 'Show details'}
                              className="p-1.5 text-slate-400 hover:text-[#0F1F38] hover:bg-slate-200/70 rounded-lg cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>

                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItem(item);
                                    setIsModalOpen(true);
                                  }}
                                  title="Edit item"
                                  className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingItem(item)}
                                  title="Delete item"
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Expanded Details */}
                        {isExpanded && (
                          <div className="mt-4 pt-4 border-t border-slate-100 space-y-3 text-xs text-slate-600">
                            <div>
                              <p className="font-bold text-[#0F1F38] mb-1">
                                User Story / Description
                              </p>
                              <p className="whitespace-pre-line text-slate-600 bg-slate-50/70 border border-slate-100 rounded-xl p-3">
                                {item.description || 'No description provided.'}
                              </p>
                            </div>

                            <div>
                              <p className="font-bold text-[#0F1F38] mb-1.5">Acceptance Criteria</p>
                              {item.acceptanceCriteria?.length > 0 ? (
                                <ul className="space-y-1.5">
                                  {item.acceptanceCriteria.map((criterion, cIdx) => (
                                    <li
                                      key={`${item._id}-ac-${cIdx}`}
                                      className="flex items-start gap-2 bg-emerald-50/50 border border-emerald-100 rounded-xl px-3 py-2 text-slate-700"
                                    >
                                      <CheckSquare className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                                      <span>{criterion}</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-slate-400">No acceptance criteria added yet.</p>
                              )}
                            </div>

                            {item.tags?.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {item.tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Add / Edit Modal */}
      <BacklogItemModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        projectId={projectId}
        item={editingItem}
        onSaved={handleSaved}
      />

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1F38]/55 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-start gap-3">
              <span className="p-2.5 bg-rose-100 text-rose-600 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-extrabold text-[#0F1F38] text-base">Delete Backlog Item</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Are you sure you want to delete{' '}
                  <span className="font-bold text-[#0F1F38]">{deletingItem.storyKey}</span>:{' '}
                  {deletingItem.title}?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-105 text-white text-sm font-bold rounded-xl shadow-sm cursor-pointer"
              >
                Delete Item
              </button>
            </div>
          </div>
        </div>
      )}
    </AgileBackground>
  );
}