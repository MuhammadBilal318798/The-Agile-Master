import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  X,
  Users,
  Check,
  AlertTriangle,
  Search,
  ShieldCheck,
  Briefcase,
  UserCheck
} from 'lucide-react';

const API_URL = 'http://localhost:5000/api/projects';
const QA_SKILL = 'QA / Software Tester';

export default function ManageTeamModal({ isOpen, onClose, project, onSaved }) {
  const [activeTab, setActiveTab] = useState('scrumMaster'); // scrumMaster | developers
  const [scrumMasters, setScrumMasters] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [selectedSmId, setSelectedSmId] = useState(null);
  const [selectedDevIds, setSelectedDevIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmMember, setConfirmMember] = useState(null);

  useEffect(() => {
    if (!isOpen || !project) return;

    const loadAvailableMembers = async () => {
      setLoading(true);
      setError('');
      setSearchQuery('');
      setConfirmMember(null);
      setActiveTab('scrumMaster');
      setSelectedSmId(project.scrumMasterId?._id || null);
      setSelectedDevIds((project.developers || []).map((dev) => dev._id));

      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`${API_URL}/${project._id}/available-members`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setScrumMasters(res.data.scrumMasters || []);
        setDevelopers(res.data.developers || []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load organization members.');
      } finally {
        setLoading(false);
      }
    };

    loadAvailableMembers();
  }, [isOpen, project]);

  const filterMembers = (list) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return list;
    return list.filter(
      (member) =>
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query) ||
        member.skills?.some((skill) => skill.toLowerCase().includes(query))
    );
  };

  const currentList = useMemo(
    () => filterMembers(activeTab === 'scrumMaster' ? scrumMasters : developers),
    [activeTab, scrumMasters, developers, searchQuery]
  );

  const readyMembers = currentList.filter((m) => !m.isIndulged);
  const indulgedMembers = currentList.filter((m) => m.isIndulged);

  const selectedSm = scrumMasters.find((m) => m._id === selectedSmId) || null;
  const selectedDevelopers = developers.filter((m) => selectedDevIds.includes(m._id));
  const hasTester = selectedDevelopers.some((dev) => dev.skills?.includes(QA_SKILL));

  if (!isOpen || !project) return null;

  const isMemberSelected = (member) => {
    if (member.role === 'Scrum Master') return selectedSmId === member._id;
    return selectedDevIds.includes(member._id);
  };

  const applySelection = (member) => {
    if (member.role === 'Scrum Master') {
      setSelectedSmId((prev) => (prev === member._id ? null : member._id));
    } else {
      setSelectedDevIds((prev) =>
        prev.includes(member._id)
          ? prev.filter((id) => id !== member._id)
          : [...prev, member._id]
      );
    }
  };

  const handleMemberClick = (member) => {
    const alreadySelected = isMemberSelected(member);

    // Ask for confirmation only when adding a member who is already indulged in other projects
    if (!alreadySelected && member.isIndulged) {
      setConfirmMember(member);
      return;
    }

    applySelection(member);
  };

  const handleConfirmIndulged = () => {
    if (confirmMember) {
      applySelection(confirmMember);
      setConfirmMember(null);
    }
  };

  const handleSave = async () => {
    setError('');

    if (!selectedSmId) {
      setError('Please select a Scrum Master for this project.');
      setActiveTab('scrumMaster');
      return;
    }

    if (selectedDevIds.length === 0) {
      setError('Please select at least one Developer for this project.');
      setActiveTab('developers');
      return;
    }

    if (!hasTester) {
      setError('At least one Developer with the "QA / Software Tester" skill is required.');
      setActiveTab('developers');
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(
        `${API_URL}/${project._id}/team`,
        {
          scrumMasterId: selectedSmId,
          developerIds: selectedDevIds
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      onSaved(res.data.project, res.data.message);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update project team.');
    } finally {
      setSaving(false);
    }
  };

  const renderMemberCard = (member) => {
    const selected = isMemberSelected(member);
    const isTester = member.skills?.includes(QA_SKILL);

    return (
      <button
        key={member._id}
        type="button"
        onClick={() => handleMemberClick(member)}
        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
          selected
            ? 'border-pink-500 bg-pink-50/70 ring-1 ring-pink-500/20'
            : 'border-slate-200 bg-white hover:border-pink-200 hover:shadow-sm'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-1.5">
              <p className="text-sm font-semibold text-slate-800 truncate">{member.name}</p>
              {member.isCurrentMember && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-slate-600">
                  In This Project
                </span>
              )}
              {isTester && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-teal-50 text-teal-700 border border-teal-100">
                  QA Tester
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">{member.email}</p>
          </div>
          <span
            className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${
              selected
                ? 'bg-gradient-to-br from-[#DB2777] to-[#F59E0B] border-transparent text-white'
                : 'border-slate-300 bg-white'
            }`}
          >
            {selected && <Check className="w-3 h-3" />}
          </span>
        </div>

        {/* Developer Skills */}
        {member.role === 'Developer' && member.skills?.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {member.skills.map((skill) => (
              <span
                key={skill}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                  skill === QA_SKILL
                    ? 'bg-teal-50 text-teal-700 border-teal-100'
                    : 'bg-pink-50 text-pink-700 border-pink-100'
                }`}
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        {/* Other Active Projects Info */}
        {member.isIndulged && (
          <div className="mt-2.5 p-2 rounded-lg bg-amber-50 border border-amber-100 text-[11px] text-amber-800">
            <div className="flex items-center gap-1 font-semibold mb-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Involved in {member.otherProjects.length} other{' '}
              {member.otherProjects.length === 1 ? 'project' : 'projects'}
            </div>
            <div className="flex flex-wrap gap-1">
              {member.otherProjects.map((proj) => (
                <span
                  key={`${proj._id}-${proj.role}`}
                  className="px-1.5 py-0.5 bg-white border border-amber-200 rounded text-[10px] text-amber-900"
                >
                  {proj.name} ({proj.key})
                </span>
              ))}
            </div>
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D1B3D]/55 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-pink-100 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-pink-50 via-white to-yellow-50 border-b border-pink-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-gradient-to-br from-[#DB2777] to-[#F59E0B] text-white rounded-xl shadow-sm">
              <Users className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-extrabold text-[#2D1B3D] text-base">
                Manage Team — {project.name}
                <span className="ml-2 text-xs font-mono bg-[#2D1B3D] text-yellow-200 px-2 py-0.5 rounded-md">
                  {project.key}
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Assign 1 Scrum Master and multiple Developers (at least 1 QA / Software Tester required)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Tabs & Search */}
        <div className="px-6 py-3 bg-pink-50/50 border-b border-pink-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
          <div className="flex gap-1.5 bg-pink-100/70 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('scrumMaster')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'scrumMaster'
                  ? 'bg-gradient-to-r from-[#DB2777] to-[#F59E0B] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#2D1B3D]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Scrum Master
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  selectedSmId
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-white/80 text-slate-600'
                }`}
              >
                {selectedSmId ? '1/1' : '0/1'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('developers')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'developers'
                  ? 'bg-gradient-to-r from-[#DB2777] to-[#F59E0B] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#2D1B3D]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Developers
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  selectedDevIds.length > 0 && hasTester
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                {selectedDevIds.length}
              </span>
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, or skill..."
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 text-xs font-medium rounded-lg border border-red-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Loading organization members...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Column 1: Ready for Projects */}
              <div className="bg-emerald-50/40 border border-emerald-100 rounded-xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-emerald-100">
                  <h3 className="text-sm font-bold text-emerald-800 flex items-center gap-2">
                    <UserCheck className="w-4 h-4" />
                    Ready for Projects
                  </h3>
                  <span className="text-[11px] font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                    {readyMembers.length}
                  </span>
                </div>

                {readyMembers.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    No unassigned{' '}
                    {activeTab === 'scrumMaster' ? 'Scrum Masters' : 'Developers'} found.
                  </p>
                ) : (
                  <div className="space-y-2.5">{readyMembers.map(renderMemberCard)}</div>
                )}
              </div>

              {/* Column 2: Indulged in Projects */}
              <div className="bg-amber-50/40 border border-amber-100 rounded-xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-amber-100">
                  <h3 className="text-sm font-bold text-amber-800 flex items-center gap-2">
                    <Briefcase className="w-4 h-4" />
                    Indulged in Projects
                  </h3>
                  <span className="text-[11px] font-semibold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                    {indulgedMembers.length}
                  </span>
                </div>

                {indulgedMembers.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    No{' '}
                    {activeTab === 'scrumMaster' ? 'Scrum Masters' : 'Developers'} are currently
                    assigned to other projects.
                  </p>
                ) : (
                  <div className="space-y-2.5">{indulgedMembers.map(renderMemberCard)}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Summary & Save */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium border ${
                selectedSm
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              SM: {selectedSm ? selectedSm.name : 'Not selected'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium border ${
                selectedDevelopers.length > 0
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Developers: {selectedDevelopers.length}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium border ${
                hasTester
                  ? 'bg-teal-50 text-teal-700 border-teal-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {hasTester ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  QA Tester included
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  QA Tester required
                </>
              )}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="btn-brand px-4 py-2 text-sm font-bold rounded-xl cursor-pointer"
            >
              {saving ? 'Saving Team...' : 'Save Team'}
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Alert Modal for Indulged Members */}
      {confirmMember && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#2D1B3D]/65 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-amber-200 max-w-md w-full p-6">
            <div className="flex items-start gap-3">
              <span className="p-2.5 bg-amber-100 text-amber-600 rounded-xl shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-800 text-base">
                  Member Already Indulged in Projects
                </h3>
                <p className="text-sm text-slate-600 mt-1.5">
                  <span className="font-semibold text-slate-800">{confirmMember.name}</span> is
                  already involved in{' '}
                  <span className="font-semibold text-amber-700">
                    {confirmMember.otherProjects.length}{' '}
                    {confirmMember.otherProjects.length === 1 ? 'project' : 'projects'}
                  </span>
                  :
                </p>
                <ul className="mt-2.5 space-y-1.5">
                  {confirmMember.otherProjects.map((proj) => (
                    <li
                      key={`${proj._id}-${proj.role}`}
                      className="text-xs bg-amber-50 border border-amber-100 rounded-lg px-3 py-1.5 text-amber-900 flex items-center justify-between"
                    >
                      <span className="font-semibold">
                        {proj.name} ({proj.key})
                      </span>
                      <span className="text-amber-700">{proj.role}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-slate-600 mt-3">
                  Are you sure you want to add them to{' '}
                  <span className="font-semibold text-slate-800">{project.name}</span> as a{' '}
                  <span className="font-semibold text-slate-800">{confirmMember.role}</span>?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => setConfirmMember(null)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmIndulged}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Confirm & Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
