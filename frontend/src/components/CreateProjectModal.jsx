import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, FolderPlus, Save } from 'lucide-react';

const API_URL = 'http://localhost:5000/api/projects';

const generateKeyFromName = (name) => {
  const words = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 4);
  return words
    .map((word) => word[0])
    .join('')
    .slice(0, 5);
};

const formatDateForInput = (dateValue) => {
  if (!dateValue) return '';
  return new Date(dateValue).toISOString().split('T')[0];
};

export default function CreateProjectModal({ isOpen, onClose, onSaved, project = null }) {
  const isEditing = Boolean(project);
  const [formData, setFormData] = useState({
    name: '',
    key: '',
    description: '',
    status: 'Planning',
    startDate: '',
    targetEndDate: '',
    sprintDurationWeeks: 2
  });
  const [keyManuallyEdited, setKeyManuallyEdited] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (project) {
      setFormData({
        name: project.name || '',
        key: project.key || '',
        description: project.description || '',
        status: project.status || 'Planning',
        startDate: formatDateForInput(project.startDate),
        targetEndDate: formatDateForInput(project.targetEndDate),
        sprintDurationWeeks: project.sprintDurationWeeks || 2
      });
      setKeyManuallyEdited(true);
    } else {
      setFormData({
        name: '',
        key: '',
        description: '',
        status: 'Planning',
        startDate: '',
        targetEndDate: '',
        sprintDurationWeeks: 2
      });
      setKeyManuallyEdited(false);
    }
  }, [isOpen, project]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'name') {
      setFormData((prev) => ({
        ...prev,
        name: value,
        key: keyManuallyEdited ? prev.key : generateKeyFromName(value)
      }));
      return;
    }
    if (name === 'key') {
      setKeyManuallyEdited(true);
      setFormData((prev) => ({
        ...prev,
        key: value.toUpperCase().replace(/[^A-Z0-9-]/g, '')
      }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.startDate && formData.targetEndDate && formData.targetEndDate < formData.startDate) {
      setError('Target end date cannot be before start date.');
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      const payload = {
        ...formData,
        sprintDurationWeeks: Number(formData.sprintDurationWeeks)
      };

      const res = isEditing
        ? await axios.put(`${API_URL}/${project._id}`, payload, { headers })
        : await axios.post(API_URL, payload, { headers });

      onSaved(res.data, isEditing);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save project. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D1B3D]/55 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-pink-100 w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-pink-50 via-white to-yellow-50 border-b border-pink-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-gradient-to-br from-[#DB2777] to-[#F59E0B] text-white rounded-xl shadow-sm">
              {isEditing ? <Save className="w-5 h-5" /> : <FolderPlus className="w-5 h-5" />}
            </span>
            <div>
              <h2 className="font-extrabold text-[#2D1B3D] text-base">
                {isEditing ? 'Edit Project' : 'Create New Project'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? 'Update project details and schedule'
                  : 'Set up your project first, then assign your Scrum team'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 text-xs font-medium rounded-lg border border-red-100">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Project Name <span className="text-red-500">*</span>
              </label>
              <input
                required
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Project Key <span className="text-red-500">*</span>
              </label>
              <input
                required
                type="text"
                name="key"
                maxLength={10}
                value={formData.key}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sprint Duration
              </label>
              <select
                name="sprintDurationWeeks"
                value={formData.sprintDurationWeeks}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value={1}>1 Week</option>
                <option value={2}>2 Weeks</option>
                <option value={3}>3 Weeks</option>
                <option value={4}>4 Weeks</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Start Date</label>
              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Target End Date
              </label>
              <input
                type="date"
                name="targetEndDate"
                value={formData.targetEndDate}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-brand px-4 py-2 text-sm font-bold rounded-xl flex items-center gap-2 cursor-pointer"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
