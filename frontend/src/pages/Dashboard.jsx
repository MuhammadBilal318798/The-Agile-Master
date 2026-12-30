import { FinishProject, ProjectHistory } from '../components/ProjectHistory';
import { useRetro } from '../components/RetroHub';
import { RetroLinks } from '../components/RetroHub';
const Progress = React.lazy(() => import('../components/Progress'));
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
  Planning: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'On Hold': 'bg-amber-50 text-amber-800 border-amber-200',
  Completed: 'bg-sky-50 text-sky-700 border-sky-200'
};

const STATUS_STRIPE_STYLES = {
  Planning: 'from-indigo-500 to-blue-500',
  Active: 'from-emerald-400 to-teal-500',
  'On Hold': 'from-amber-400 to-orange-500',
  Completed: 'from-blue-600 to-sky-400'
};

const ROLE_AVATAR_STYLES = {
  'Product Owner': 'from-[#1D4ED8] to-[#0EA5E9]',
  'Scrum Master': 'from-indigo-500 to-blue-600',
  Developer: 'from-sky-500 to-teal-500'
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

  const {socket} = useRetro();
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
    const refresh = () => { fetchProjects(); fetchNotifications(); };
    const timer = setInterval(refresh, 15000);
    socket?.on('projectFinished', refresh);
    socket?.on('backlogUpdated', refresh);
    socket?.on('connect', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      socket?.off('projectFinished', refresh);
      socket?.off('backlogUpdated', refresh);
      socket?.off('connect', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [fetchPending, fetchProjects, fetchNotifications, socket]);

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
      <div className="h-1.5 bg-gradient-to-r from-[#0F1F38] via-[#2563EB] to-[#38BDF8]" />

      {/* Glass Navbar */}
      <nav className="bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3 flex justify-between items-center sticky top-0 z-30 shadow-sm shadow-slate-900/5">
        <div className="flex items-center gap-3">
          <BrandLogo variant="mark" className="w-11 h-11 ring-blue-200/80" />
          <div className="flex items-center flex-wrap gap-2">
            <span className="font-extrabold text-lg sm:text-xl text-[#0F1F38] tracking-tight">
              The Agile Master
            </span>
            <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200/80 px-2.5 py-0.5 rounded-full text-xs font-bold">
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
              className="relative p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-gradient-to-r from-[#1D4ED8] to-[#0EA5E9] text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-sm">
                  {unreadCount}
                </span>
              )}
            </button>
          )}
          <div className="flex items-center gap-2.5">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-[#0F1F38] leading-tight">{user.name}</p>
              <p className="text-xs text-slate-500 flex items-center justify-end gap-1">
                {user.role}
                {isOrgOwner && (
                  <span className="bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-[10px] font-bold">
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
        <section className="relative rounded-2xl overflow-hidden mb-7 p-6 sm:p-7 bg-gradient-to-r from-[#0F1F38] via-[#1E3A8A] to-[#0284C7] text-white shadow-xl shadow-slate-900/15">
          <div className="pointer-events-none absolute inset-0 bg-agile-grid-light" aria-hidden="true" />
          <svg
            className="pointer-events-none absolute right-6 -bottom-10 w-52 h-52 opacity-20"
            viewBox="0 0 200 200"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="100" cy="100" r="80" stroke="#7DD3FC" strokeWidth="8" strokeDasharray="16 14" />
            <circle cx="100" cy="100" r="52" stroke="#BFDBFE" strokeWidth="5" />
          </svg>
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-400/20 border border-sky-200/35 text-[11px] font-bold text-sky-100 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                {isOrgOwner ? 'Organization Owner Workspace' : `${user.role} Workspace`}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome back, {user.name.split(' ')[0]}!
              </h1>
              <p className="text-sm text-blue-100/90 mt-1">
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
                className="shrink-0 inline-flex items-center justify-center gap-2 bg-white text-[#0F1F38] hover:bg-sky-50 font-extrabold text-sm px-5 py-2.5 rounded-xl shadow-lg shadow-slate-950/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4 text-blue-600" />
                New Project
              </button>
            )}
          </div>
        </section>

        <React.Suspense fallback={null}><Progress user={user} projects={projects} /></React.Suspense>
        <RetroLinks />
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
          <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-slate-200/80 shadow-md shadow-slate-900/5 hover:-translate-y-0.5 transition-all">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Your Role
                </p>
                <div className="flex items-center flex-wrap gap-2 mt-1.5">
                  <h3 className="text-lg font-extrabold text-[#0F1F38]">{user.role}</h3>
                  {isOrgOwner && (
                    <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      Org Owner
                    </span>
                  )}
                </div>
              </div>
              <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-sm">
                <LayoutDashboard className="w-5 h-5" />
              </span>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-slate-200/80 shadow-md shadow-slate-900/5 hover:-translate-y-0.5 transition-all">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Organization
                </p>
                <h3 className="text-lg font-extrabold text-[#0F1F38] mt-1.5">
                  {user.orgName || 'N/A'}
                </h3>
              </div>
              <span className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-500 text-white rounded-xl shadow-sm">
                <Users className="w-5 h-5" />
              </span>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-slate-200/80 shadow-md shadow-slate-900/5 hover:-translate-y-0.5 transition-all">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {isProductOwner ? 'My Projects' : 'Assigned Projects'}
                </p>
                <h3 className="text-2xl font-extrabold text-[#0F1F38] mt-1">{projects.length}</h3>
              </div>
              <span className="p-2.5 bg-gradient-to-br from-sky-500 to-blue-600 text-white rounded-xl shadow-sm">
                <FolderKanban className="w-5 h-5" />
              </span>
            </div>
          </div>

          {isOrgOwner && (
            <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-blue-200/80 shadow-md shadow-slate-900/5 hover:-translate-y-0.5 transition-all">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Team Join Code
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <h3 className="text-lg font-mono font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-lg tracking-wider">
                      {user.joinCode || '—'}
                    </h3>
                    {user.joinCode && (
                      <button
                        onClick={copyJoinCode}
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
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
                <span className="p-2.5 bg-gradient-to-br from-[#0F1F38] to-blue-700 text-white rounded-xl shadow-sm">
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

        <ProjectHistory />
        {/* Projects Section (All Roles) */}
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-900/5 overflow-hidden mb-8">
          <div className="px-6 py-4 bg-gradient-to-r from-slate-50 via-white to-blue-50/70 border-b border-slate-200/70 flex flex-wrap justify-between items-center gap-3">
            <h2 className="font-extrabold text-[#0F1F38] flex items-center gap-2.5">
              <span className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                <FolderKanban className="w-4 h-4" />
              </span>
              {isProductOwner ? 'My Projects' : 'My Assigned Projects'}
              <span className="bg-blue-50 text-blue-700 border border-blue-100 text-xs font-bold px-2.5 py-0.5 rounded-full">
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
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-100 to-sky-100 text-blue-700 flex items-center justify-center">
                    <FolderKanban className="w-8 h-8" />
                  </div>
                  <p className="font-medium text-slate-600">
                    No open projects. Create a project or review Project History.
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
                <p>You have no open project assignments.</p>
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
                    className="border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col justify-between bg-white shadow-sm hover:shadow-lg hover:shadow-slate-900/10 hover:border-blue-200 hover:-translate-y-0.5 transition-all"
                  >
                    {/* Status Top Bar */}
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
                              <span className="font-mono text-[11px] font-bold bg-[#0F1F38] text-sky-200 px-2 py-0.5 rounded-md">
                                {project.key}
                              </span>
                              <h3 className="font-extrabold text-[#0F1F38] text-base truncate">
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
                          <span className="inline-flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200/80">
                            <Clock className="w-3.5 h-3.5 text-sky-500" />
                            {project.sprintDurationWeeks || 2}-week sprints
                          </span>
                          {(startLabel || endLabel) && (
                            <span className="inline-flex items-center gap-1 bg-blue-50/60 px-2 py-1 rounded-lg border border-blue-100">
                              <Calendar className="w-3.5 h-3.5 text-blue-500" />
                              {startLabel || 'TBD'} → {endLabel || 'TBD'}
                            </span>
                          )}
                        </div>

                        {/* Team Summary */}
                        <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
                          {!isProductOwner && project.productOwnerId && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-semibold">Product Owner</span>
                              <span className="font-bold text-[#0F1F38]">
                                {project.productOwnerId.name}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                              Scrum Master
                            </span>
                            {project.scrumMasterId ? (
                              <span className="font-bold text-[#0F1F38]">
                                {project.scrumMasterId.name}
                              </span>
                            ) : (
                              <span className="text-amber-600 font-semibold">Not assigned</span>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5 text-sky-600" />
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
                                          : 'bg-slate-50 text-[#0F1F38] border-slate-200'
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

                      {isProductOwner && <FinishProject project={project} onRefresh={fetchProjects} />}
                      <button className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-blue-700 text-white px-4 py-2.5 text-sm font-bold hover:bg-blue-800 w-full" onClick={() => navigate(`/projects/${project._id}/sprint`)}>
                        <LayoutDashboard size={16}/>{user.role === 'Scrum Master' ? 'Sprint Planning & Board' : isProductOwner ? 'Sprint Overview' : 'My Sprint'}
                      </button>
                      {isProductOwner ? (
                        <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setTeamProject(project)}
                              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                                hasTeam
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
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
                              className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors cursor-pointer"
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
                            className="inline-flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold px-3.5 py-2 rounded-xl transition-all cursor-pointer"
                          >
                            <ListTodo className="w-3.5 h-3.5" />
                            View Product Backlog
                            {project.backlogCount > 0 && (
                              <span className="ml-0.5 bg-blue-200 text-blue-900 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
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
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-900/5 overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-slate-50 via-white to-blue-50/70 border-b border-slate-200/70 flex justify-between items-center">
              <h2 className="font-extrabold text-[#0F1F38] flex items-center gap-2.5">
                <span className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                  <Users className="w-4 h-4" />
                </span>
                Pending Member Approvals
              </h2>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  pendingMembers.length > 0
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {pendingMembers.length} pending
              </span>
            </div>

            {pendingMembers.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                No pending requests right now. Share your Join Code{' '}
                <span className="font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                  {user.joinCode}
                </span>{' '}
                with your team!
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingMembers.map((member) => (
                  <div
                    key={member._id}
                    className="px-6 py-4 flex items-center justify-between hover:bg-blue-50/40 transition-colors"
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
                        <p className="font-bold text-[#0F1F38] text-sm">{member.name}</p>
                        <p className="text-xs text-slate-500">
                          {member.email} •{' '}
                          <span className="text-blue-600 font-semibold">{member.role}</span>
                        </p>
                        {member.role === 'Developer' && member.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {member.skills.map((skill) => (
                              <span
                                key={skill}
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  skill === QA_SKILL
                                    ? 'bg-teal-50 text-teal-700 border-teal-200'
                                    : 'bg-blue-50 text-blue-700 border-blue-200'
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1F38]/55 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-start gap-3">
              <span className="p-2.5 bg-rose-100 text-rose-600 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-extrabold text-[#0F1F38] text-base">Delete Project</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Are you sure you want to delete{' '}
                  <span className="font-bold text-[#0F1F38]">{deletingProject.name}</span>? This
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