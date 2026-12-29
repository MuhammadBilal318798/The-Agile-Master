import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  LogOut,
  CheckCircle,
  Users,
  LayoutDashboard,
  Copy,
  Key,
  FolderKanban,
  Plus,
  Pencil,
  Trash2,
  Calendar,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Bell,
  X,
  ListTodo,
  Sparkles,
  Building2
} from 'lucide-react';
import AgileBackground from '../components/AgileBackground';
import BrandLogo from '../components/BrandLogo';
import CreateProjectModal from '../components/CreateProjectModal';
import ManageTeamModal from '../components/ManageTeamModal';
import NotificationsPanel from '../components/NotificationsPanel';

const API_BASE = 'http://localhost:5000/api';
const QA_SKILL = 'QA / Software Tester';

const STATUS_BADGE_STYLES = {
  Planning: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'On Hold': 'bg-yellow-100 text-amber-800 border-yellow-300',
  Completed: 'bg-pink-50 text-pink-700 border-pink-200'
};

const STATUS_STRIPE_STYLES = {
  Planning: 'from-fuchsia-500 to-pink-500',
  Active: 'from-emerald-400 to-teal-500',
  'On Hold': 'from-yellow-400 to-amber-500',
  Completed: 'from-pink-500 to-amber-400'
};

const ROLE_AVATAR_STYLES = {
  'Product Owner': 'from-[#DB2777] to-[#F59E0B]',
  'Scrum Master': 'from-fuchsia-500 to-pink-500',
  Developer: 'from-amber-400 to-rose-500'
};

const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';

const formatDate = (dateValue) => {
  if (!dateValue) return null;
  return new Date(dateValue).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

export default function Dashboard({ user, setUser }) {
  const navigate = useNavigate();
  const isProductOwner = user.role === 'Product Owner';
  const isOrgOwner = user.isOrgOwner ?? user.role === 'Product Owner';

  const [pendingMembers, setPendingMembers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  // Modal states
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [teamProject, setTeamProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);

  const getAuthHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`
  });

  const showSuccess = (message) => {
    setErrorBanner('');
    setFeedback(message);
    setTimeout(() => setFeedback(''), 4000);
  };

  const fetchPending = useCallback(async () => {
    if (!isOrgOwner) return;
    try {
      const res = await axios.get(`${API_BASE}/auth/pending-members`, {
        headers: getAuthHeaders()
      });
      setPendingMembers(res.data);
    } catch (err) {
      console.error(err);
    }
  }, [isOrgOwner]);

  const fetchProjects = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/projects`, {
        headers: getAuthHeaders()
      });
      setProjects(res.data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/notifications`, {
        headers: getAuthHeaders()
      });
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchPending();
    fetchProjects();
    fetchNotifications();
  }, [fetchPending, fetchProjects, fetchNotifications]);

  const approveMember = async (id) => {
    try {
      const res = await axios.put(
        `${API_BASE}/auth/approve-member/${id}`,
        {},
        { headers: getAuthHeaders() }
      );
      showSuccess(res.data.message);
      fetchPending();
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Unable to approve member.');
    }
  };

  const handleProjectSaved = (savedProject, isEditing) => {
    if (isEditing) {
      setProjects((prev) =>
        prev.map((proj) =>
          proj._id === savedProject._id
            ? { ...savedProject, backlogCount: proj.backlogCount ?? 0 }
            : proj
        )
      );
      showSuccess(`Project "${savedProject.name}" updated successfully.`);
    } else {
      setProjects((prev) => [{ ...savedProject, backlogCount: 0 }, ...prev]);
      showSuccess(`Project "${savedProject.name}" created. You can now assign its Scrum team.`);
    }
  };

  const handleTeamSaved = (updatedProject, message) => {
    setProjects((prev) =>
      prev.map((proj) =>
        proj._id === updatedProject._id
          ? { ...updatedProject, backlogCount: proj.backlogCount ?? 0 }
          : proj
      )
    );
    showSuccess(message || 'Team updated successfully.');
  };

  const confirmDeleteProject = async () => {
    if (!deletingProject) return;
    try {
      const res = await axios.delete(`${API_BASE}/projects/${deletingProject._id}`, {
        headers: getAuthHeaders()
      });
      setProjects((prev) => prev.filter((proj) => proj._id !== deletingProject._id));
      setDeletingProject(null);
      showSuccess(res.data.message);
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Failed to delete project.');
      setDeletingProject(null);
    }
  };

  const markNotificationRead = async (id) => {
    try {
      await axios.put(`${API_BASE}/notifications/${id}/read`, {}, { headers: getAuthHeaders() });
      setNotifications((prev) =>
        prev.map((item) => (item._id === id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await axios.put(`${API_BASE}/notifications/read-all`, {}, { headers: getAuthHeaders() });
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const copyJoinCode = () => {
    if (user.joinCode) {
      navigator.clipboard.writeText(user.joinCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const scrollToNotifications = () => {
    const el = document.getElementById('notifications-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const logout = () => {
    localStorage.clear();
    setUser(null);
  };

  return (
    <AgileBackground variant="app">
      {/* Brand Accent Bar */}
      <div className="h-1.5 bg-gradient-to-r from-[#2D1B3D] via-[#EC4899] to-[#FACC15]" />

      {/* Glass Navbar */}
      <nav className="bg-white/85 backdrop-blur-md border-b border-pink-100 px-4 sm:px-6 py-3 flex justify-between items-center sticky top-0 z-30 shadow-sm shadow-pink-900/5">
        <div className="flex items-center gap-3">
          <BrandLogo variant="mark" className="w-11 h-11 ring-pink-200/80" />
          <div className="flex items-center flex-wrap gap-2">
            <span className="font-extrabold text-lg sm:text-xl text-[#2D1B3D] tracking-tight">
              The Agile Master
            </span>
            <span className="inline-flex items-center gap-1 bg-gradient-to-r from-pink-50 to-yellow-50 text-pink-700 border border-pink-200/80 px-2.5 py-0.5 rounded-full text-xs font-bold">
              <Building2 className="w-3 h-3" />
              {user.orgName || 'Organization'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!isProductOwner && (
            <button
              type="button"
              onClick={scrollToNotifications}
              title="Notifications"
              className="relative p-2 text-slate-600 hover:text-pink-600 hover:bg-pink-50 rounded-xl transition-all cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-gradient-to-r from-[#DB2777] to-[#F59E0B] text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-sm">
                  {unreadCount}
                </span>
              )}
            </button>
          )}
          <div className="flex items-center gap-2.5">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-[#2D1B3D] leading-tight">{user.name}</p>
              <p className="text-xs text-slate-500 flex items-center justify-end gap-1">
                {user.role}
                {isOrgOwner && (
                  <span className="bg-yellow-100 text-amber-800 px-1.5 py-0.5 rounded text-[10px] font-bold">
                    Owner
                  </span>
                )}
              </p>
            </div>
            <div
              className={`w-9 h-9 rounded-full bg-gradient-to-br ${
                ROLE_AVATAR_STYLES[user.role] || ROLE_AVATAR_STYLES.Developer
              } text-white text-xs font-extrabold flex items-center justify-center shadow-sm`}
            >
              {getInitials(user.name)}
            </div>
          </div>
          <button
            onClick={logout}
            title="Logout"
            className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7">
        {/* Hero Welcome Banner */}
        <section className="relative rounded-2xl overflow-hidden mb-7 p-6 sm:p-7 bg-gradient-to-r from-[#2D1B3D] via-[#BE185D] to-[#F59E0B] text-white shadow-xl shadow-pink-900/15">
          <div className="pointer-events-none absolute inset-0 bg-agile-grid-light" aria-hidden="true" />
          <svg
            className="pointer-events-none absolute right-6 -bottom-10 w-52 h-52 opacity-20"
            viewBox="0 0 200 200"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="100" cy="100" r="80" stroke="#FDE047" strokeWidth="8" strokeDasharray="16 14" />
            <circle cx="100" cy="100" r="52" stroke="#FBCFE8" strokeWidth="5" />
          </svg>
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-yellow-300/20 border border-yellow-200/35 text-[11px] font-bold text-yellow-100 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                {isOrgOwner ? 'Organization Owner Workspace' : `${user.role} Workspace`}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome back, {user.name.split(' ')[0]}!
              </h1>
              <p className="text-sm text-pink-100/90 mt-1">
                {isProductOwner
                  ? 'Manage your projects, assemble balanced Scrum teams, and prioritize your product backlogs.'
                  : 'Stay updated on project assignments and explore your team’s prioritized product backlog.'}
              </p>
            </div>
            {isProductOwner && (
              <button
                type="button"
                onClick={() => {
                  setEditingProject(null);
                  setIsProjectModalOpen(true);
                }}
                className="shrink-0 inline-flex items-center justify-center gap-2 bg-yellow-300 text-[#2D1B3D] hover:bg-yellow-200 font-extrabold text-sm px-5 py-2.5 rounded-xl shadow-lg shadow-pink-950/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Project
              </button>
            )}
          </div>
        </section>

        {/* Feedback Banners */}
        {feedback && (
          <div className="mb-6 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold rounded-xl flex items-center justify-between shadow-sm">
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
          <div className="mb-6 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold rounded-xl flex items-center justify-between shadow-sm">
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

        {/* Top Stats Cards */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            isOrgOwner ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-5 mb-8`}
        >
          <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-pink-100/80 shadow-md shadow-pink-900/5 hover:-translate-y-0.5 transition-all">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Your Role
                </p>
                <div className="flex items-center flex-wrap gap-2 mt-1.5">
                  <h3 className="text-lg font-extrabold text-[#2D1B3D]">{user.role}</h3>
                  {isOrgOwner && (
                    <span className="bg-yellow-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      Org Owner
                    </span>
                  )}
                </div>
              </div>
              <span className="p-2.5 bg-gradient-to-br from-pink-500 to-rose-600 text-white rounded-xl shadow-sm">
                <LayoutDashboard className="w-5 h-5" />
              </span>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-amber-100/80 shadow-md shadow-amber-900/5 hover:-translate-y-0.5 transition-all">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Organization
                </p>
                <h3 className="text-lg font-extrabold text-[#2D1B3D] mt-1.5">
                  {user.orgName || 'N/A'}
                </h3>
              </div>
              <span className="p-2.5 bg-gradient-to-br from-emerald-400 to-teal-500 text-white rounded-xl shadow-sm">
                <Users className="w-5 h-5" />
              </span>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-fuchsia-100/80 shadow-md shadow-fuchsia-900/5 hover:-translate-y-0.5 transition-all">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {isProductOwner ? 'My Projects' : 'Assigned Projects'}
                </p>
                <h3 className="text-2xl font-extrabold text-[#2D1B3D] mt-1">{projects.length}</h3>
              </div>
              <span className="p-2.5 bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white rounded-xl shadow-sm">
                <FolderKanban className="w-5 h-5" />
              </span>
            </div>
          </div>

          {isOrgOwner && (
            <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-yellow-200/80 shadow-md shadow-amber-900/5 hover:-translate-y-0.5 transition-all">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Team Join Code
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <h3 className="text-lg font-mono font-extrabold text-[#DB2777] bg-yellow-50 border border-yellow-300 px-2.5 py-0.5 rounded-lg tracking-wider">
                      {user.joinCode || '—'}
                    </h3>
                    {user.joinCode && (
                      <button
                        onClick={copyJoinCode}
                        className="p-1.5 text-slate-400 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors cursor-pointer"
                        title="Copy Join Code"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {copied && (
                    <span className="text-xs font-semibold text-emerald-600">Copied!</span>
                  )}
                </div>
                <span className="p-2.5 bg-gradient-to-br from-yellow-400 to-amber-500 text-white rounded-xl shadow-sm">
                  <Key className="w-5 h-5" />
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Notifications Section for Scrum Masters & Developers */}
        {!isProductOwner && (
          <NotificationsPanel
            notifications={notifications}
            unreadCount={unreadCount}
            onMarkAsRead={markNotificationRead}
            onMarkAllAsRead={markAllNotificationsRead}
          />
        )}

        {/* Projects Section (All Roles) */}
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-pink-100/80 shadow-lg shadow-pink-900/5 overflow-hidden mb-8">
          <div className="px-6 py-4 bg-gradient-to-r from-pink-50/90 via-white to-yellow-50/90 border-b border-pink-100/70 flex flex-wrap justify-between items-center gap-3">
            <h2 className="font-extrabold text-[#2D1B3D] flex items-center gap-2.5">
              <span className="p-1.5 bg-pink-100 text-[#DB2777] rounded-lg">
                <FolderKanban className="w-4 h-4" />
              </span>
              {isProductOwner ? 'My Projects' : 'My Assigned Projects'}
              <span className="bg-gradient-to-r from-pink-100 to-yellow-100 text-[#BE185D] text-xs font-bold px-2.5 py-0.5 rounded-full">
                {projects.length}
              </span>
            </h2>
            {isProductOwner && (
              <button
                type="button"
                onClick={() => {
                  setEditingProject(null);
                  setIsProjectModalOpen(true);
                }}
                className="btn-brand inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Project
              </button>
            )}
          </div>

          {projects.length === 0 ? (
            <div className="p-12 text-center text-slate-500 text-sm">
              {isProductOwner ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-100 to-yellow-100 text-[#DB2777] flex items-center justify-center">
                    <FolderKanban className="w-8 h-8" />
                  </div>
                  <p className="font-medium text-slate-600">
                    No projects created yet. Create your first project and assemble a Scrum team.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProject(null);
                      setIsProjectModalOpen(true);
                    }}
                    className="btn-brand inline-flex items-center gap-1.5 text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer mt-1"
                  >
                    <Plus className="w-4 h-4" />
                    Create Project
                  </button>
                </div>
              ) : (
                <p>You have not been assigned to any projects yet.</p>
              )}
            </div>
          ) : (
            <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
              {projects.map((project) => {
                const startLabel = formatDate(project.startDate);
                const endLabel = formatDate(project.targetEndDate);
                const hasTeam =
                  Boolean(project.scrumMasterId) && (project.developers?.length || 0) > 0;
                const hasTester = project.developers?.some((dev) =>
                  dev.skills?.includes(QA_SKILL)
                );

                return (
                  <div
                    key={project._id}
                    className="border border-pink-100/90 rounded-2xl overflow-hidden flex flex-col justify-between bg-white shadow-sm hover:shadow-lg hover:shadow-pink-900/10 hover:border-pink-200 hover:-translate-y-0.5 transition-all"
                  >
                    {/* Colorful Status Top Bar */}
                    <div
                      className={`h-1.5 bg-gradient-to-r ${
                        STATUS_STRIPE_STYLES[project.status] || STATUS_STRIPE_STYLES.Planning
                      }`}
                    />

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-2">
                              <span className="font-mono text-[11px] font-bold bg-[#2D1B3D] text-yellow-200 px-2 py-0.5 rounded-md">
                                {project.key}
                              </span>
                              <h3 className="font-extrabold text-[#2D1B3D] text-base truncate">
                                {project.name}
                              </h3>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                              STATUS_BADGE_STYLES[project.status] || STATUS_BADGE_STYLES.Planning
                            }`}
                          >
                            {project.status}
                          </span>
                        </div>

                        {project.description && (
                          <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">
                            {project.description}
                          </p>
                        )}

                        {/* Meta Info */}
                        <div className="flex flex-wrap items-center gap-3 mt-3 text-[11px] font-medium text-slate-500">
                          <span className="inline-flex items-center gap-1 bg-yellow-50 px-2 py-1 rounded-lg border border-yellow-200/70">
                            <Clock className="w-3.5 h-3.5 text-amber-500" />
                            {project.sprintDurationWeeks || 2}-week sprints
                          </span>
                          {(startLabel || endLabel) && (
                            <span className="inline-flex items-center gap-1 bg-pink-50/70 px-2 py-1 rounded-lg border border-pink-100">
                              <Calendar className="w-3.5 h-3.5 text-pink-500" />
                              {startLabel || 'TBD'} → {endLabel || 'TBD'}
                            </span>
                          )}
                        </div>

                        {/* Team Summary */}
                        <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
                          {!isProductOwner && project.productOwnerId && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-semibold">Product Owner</span>
                              <span className="font-bold text-[#2D1B3D]">
                                {project.productOwnerId.name}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-[#DB2777]" />
                              Scrum Master
                            </span>
                            {project.scrumMasterId ? (
                              <span className="font-bold text-[#2D1B3D]">
                                {project.scrumMasterId.name}
                              </span>
                            ) : (
                              <span className="text-amber-600 font-semibold">Not assigned</span>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5 text-amber-500" />
                                Developers ({project.developers?.length || 0})
                              </span>
                              {hasTeam && (
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    hasTester
                                      ? 'bg-teal-50 text-teal-700 border border-teal-100'
                                      : 'bg-amber-50 text-amber-700 border border-amber-100'
                                  }`}
                                >
                                  {hasTester ? 'QA Included' : 'QA Missing'}
                                </span>
                              )}
                            </div>

                            {project.developers?.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {project.developers.map((dev) => {
                                  const isQa = dev.skills?.includes(QA_SKILL);
                                  return (
                                    <span
                                      key={dev._id}
                                      title={dev.skills?.join(', ') || 'Developer'}
                                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                        isQa
                                          ? 'bg-teal-50 text-teal-700 border-teal-200'
                                          : 'bg-pink-50/70 text-[#2D1B3D] border-pink-100'
                                      }`}
                                    >
                                      {dev.name}
                                      {isQa && (
                                        <span className="text-[9px] font-extrabold uppercase text-teal-600">
                                          QA
                                        </span>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-[11px] text-amber-600 font-medium">
                                No developers assigned yet.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Project Card Actions */}
                      {isProductOwner ? (
                        <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setTeamProject(project)}
                              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                                hasTeam
                                  ? 'bg-pink-50 text-[#BE185D] border border-pink-200 hover:bg-pink-100'
                                  : 'btn-brand'
                              }`}
                            >
                              <Users className="w-3.5 h-3.5" />
                              {hasTeam ? 'Edit Team' : 'Assign Team'}
                            </button>

                            {hasTeam && (
                              <button
                                type="button"
                                onClick={() => navigate(`/projects/${project._id}/backlog`)}
                                className="btn-brand inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                              >
                                <ListTodo className="w-3.5 h-3.5" />
                                Add Product Backlog
                                {project.backlogCount > 0 && (
                                  <span className="ml-0.5 bg-white/25 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                                    {project.backlogCount}
                                  </span>
                                )}
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProject(project);
                                setIsProjectModalOpen(true);
                              }}
                              title="Edit Project"
                              className="p-2 text-slate-400 hover:text-pink-600 hover:bg-pink-50 rounded-xl transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingProject(project)}
                              title="Delete Project"
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => navigate(`/projects/${project._id}/backlog`)}
                            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-pink-50 to-yellow-50 hover:from-pink-100 hover:to-yellow-100 text-[#BE185D] border border-pink-200 text-xs font-bold px-3.5 py-2 rounded-xl transition-all cursor-pointer"
                          >
                            <ListTodo className="w-3.5 h-3.5" />
                            View Product Backlog
                            {project.backlogCount > 0 && (
                              <span className="ml-0.5 bg-yellow-200 text-amber-900 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                                {project.backlogCount}
                              </span>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pending Approvals Section (Only for Organization Owner) */}
        {isOrgOwner && (
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-yellow-200/70 shadow-lg shadow-amber-900/5 overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-yellow-50/90 via-white to-pink-50/70 border-b border-yellow-100 flex justify-between items-center">
              <h2 className="font-extrabold text-[#2D1B3D] flex items-center gap-2.5">
                <span className="p-1.5 bg-yellow-100 text-amber-700 rounded-lg">
                  <Users className="w-4 h-4" />
                </span>
                Pending Member Approvals
              </h2>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  pendingMembers.length > 0
                    ? 'bg-yellow-100 text-amber-800 border border-yellow-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {pendingMembers.length} pending
              </span>
            </div>

            {pendingMembers.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                No pending requests right now. Share your Join Code{' '}
                <span className="font-mono font-bold text-[#DB2777] bg-yellow-50 border border-yellow-200 px-2 py-0.5 rounded-md">
                  {user.joinCode}
                </span>{' '}
                with your team!
              </div>
            ) : (
              <div className="divide-y divide-pink-50">
                {pendingMembers.map((member) => (
                  <div
                    key={member._id}
                    className="px-6 py-4 flex items-center justify-between hover:bg-pink-50/40 transition-colors"
                  >
                    <div className="min-w-0 pr-4 flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-full shrink-0 bg-gradient-to-br ${
                          ROLE_AVATAR_STYLES[member.role] || ROLE_AVATAR_STYLES.Developer
                        } text-white text-xs font-extrabold flex items-center justify-center shadow-sm mt-0.5`}
                      >
                        {getInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[#2D1B3D] text-sm">{member.name}</p>
                        <p className="text-xs text-slate-500">
                          {member.email} •{' '}
                          <span className="text-[#DB2777] font-semibold">{member.role}</span>
                        </p>
                        {member.role === 'Developer' && member.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {member.skills.map((skill) => (
                              <span
                                key={skill}
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  skill === QA_SKILL
                                    ? 'bg-teal-50 text-teal-700 border-teal-200'
                                    : 'bg-pink-50 text-pink-700 border-pink-200'
                                }`}
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => approveMember(member._id)}
                      className="shrink-0 flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition-all cursor-pointer"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Approve
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Create / Edit Project Modal */}
      <CreateProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => {
          setIsProjectModalOpen(false);
          setEditingProject(null);
        }}
        onSaved={handleProjectSaved}
        project={editingProject}
      />

      {/* Manage Team Modal */}
      <ManageTeamModal
        isOpen={Boolean(teamProject)}
        onClose={() => setTeamProject(null)}
        project={teamProject}
        onSaved={handleTeamSaved}
      />

      {/* Delete Project Confirmation Modal */}
      {deletingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D1B3D]/55 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-pink-100 max-w-md w-full p-6">
            <div className="flex items-start gap-3">
              <span className="p-2.5 bg-rose-100 text-rose-600 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-extrabold text-[#2D1B3D] text-base">Delete Project</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Are you sure you want to delete{' '}
                  <span className="font-bold text-[#2D1B3D]">{deletingProject.name}</span>? This
                  action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => setDeletingProject(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteProject}
                className="px-4 py-2 bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-105 text-white text-sm font-bold rounded-xl shadow-sm transition-all cursor-pointer"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </AgileBackground>
  );
}
