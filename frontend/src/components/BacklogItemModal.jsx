import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Plus, Trash2, ListPlus, Save, CheckSquare } from 'lucide-react';

const API_BASE = 'http://localhost:5000/api/backlog';
const ITEM_TYPES = ['User Story', 'Bug', 'Technical Task', 'Spike'];
const PRIORITIES = ['High', 'Medium', 'Low'];
const STORY_POINTS = [1, 2, 3, 5, 8, 13, 21];
const STATUSES = ['Backlog', 'Ready', 'In Sprint', 'Done'];

const PRIORITY_BUTTON_STYLES = {
  High: {
    active: 'bg-rose-600 text-white border-rose-600 shadow-sm',
    inactive: 'bg-white text-rose-600 border-rose-200 hover:bg-rose-50'
  },
  Medium: {
    active: 'bg-yellow-400 text-[#2D1B3D] border-yellow-400 shadow-sm',
    inactive: 'bg-white text-amber-700 border-yellow-300 hover:bg-yellow-50'
  },
  Low: {
    active: 'bg-pink-500 text-white border-pink-500 shadow-sm',
    inactive: 'bg-white text-pink-600 border-pink-200 hover:bg-pink-50'
  }
};

export default function BacklogItemModal({ isOpen, onClose, projectId, item = null, onSaved }) {
  const isEditing = Boolean(item);
  const [formData, setFormData] = useState({
    type: 'User Story',
    title: '',
    description: '',
    priority: 'Medium',
    storyPoints: '',
    status: 'Backlog',
    acceptanceCriteria: [],
    tagsInput: ''
  });
  const [newCriterion, setNewCriterion] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setNewCriterion('');
    if (item) {
      setFormData({
        type: item.type || 'User Story',
        title: item.title || '',
        description: item.description || '',
        priority: item.priority || 'Medium',
        storyPoints: item.storyPoints ?? '',
        status: item.status || 'Backlog',
        acceptanceCriteria: item.acceptanceCriteria || [],
        tagsInput: (item.tags || []).join(', ')
      });
    } else {
      setFormData({
        type: 'User Story',
        title: '',
        description: '',
        priority: 'Medium',
        storyPoints: '',
        status: 'Backlog',
        acceptanceCriteria: [],
        tagsInput: ''
      });
    }
  }, [isOpen, item]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const addCriterion = () => {
    const trimmed = newCriterion.trim();
    if (!trimmed) return;
    setFormData((prev) => ({
      ...prev,
      acceptanceCriteria: [...prev.acceptanceCriteria, trimmed]
    }));
    setNewCriterion('');
  };

  const removeCriterion = (index) => {
    setFormData((prev) => ({
      ...prev,
      acceptanceCriteria: prev.acceptanceCriteria.filter((_, idx) => idx !== index)
    }));
  };

  const handleCriterionKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCriterion();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.title.trim()) {
      setError('Title is required.');
      return;
    }

    const tags = formData.tagsInput
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);

    // Include any unsaved text currently typed in the criterion input
    const criteriaList = newCriterion.trim()
      ? [...formData.acceptanceCriteria, newCriterion.trim()]
      : formData.acceptanceCriteria;

    const payload = {
      type: formData.type,
      title: formData.title.trim(),
      description: formData.description.trim(),
      priority: formData.priority,
      storyPoints: formData.storyPoints === '' ? null : Number(formData.storyPoints),
      status: formData.status,
      acceptanceCriteria: criteriaList,
      tags
    };

    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const res = isEditing
        ? await axios.put(`${API_BASE}/${item._id}`, payload, { headers })
        : await axios.post(`${API_BASE}/project/${projectId}`, payload, { headers });

      onSaved(res.data, isEditing);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save backlog item.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D1B3D]/55 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-pink-100 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-pink-50 via-white to-yellow-50 border-b border-pink-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-gradient-to-br from-[#DB2777] to-[#F59E0B] text-white rounded-xl shadow-sm">
              {isEditing ? <Save className="w-5 h-5" /> : <ListPlus className="w-5 h-5" />}
            </span>
            <div>
              <h2 className="font-extrabold text-[#2D1B3D] text-base">
                {isEditing ? `Edit ${item.storyKey}` : 'Add Backlog Item'}
              </h2>
              <p className="text-xs text-slate-500">
                Write a clear user story, set priority, acceptance criteria, and story points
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 text-xs font-medium rounded-lg border border-red-100">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Item Type</label>
              <select
                name="type"
                value={formData.type}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {ITEM_TYPES.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {typeOption}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {STATUSES.map((statusOption) => (
                  <option key={statusOption} value={statusOption}>
                    {statusOption}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              required
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Short summary of the user story or requirement"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              User Story / Description
            </label>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="As a [user role], I want [goal], so that [benefit]."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Priority & Story Points */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Priority</label>
              <div className="grid grid-cols-3 gap-2">
                {PRIORITIES.map((priorityOption) => {
                  const isActive = formData.priority === priorityOption;
                  return (
                    <button
                      key={priorityOption}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, priority: priorityOption }))}
                      className={`py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        isActive
                          ? PRIORITY_BUTTON_STYLES[priorityOption].active
                          : PRIORITY_BUTTON_STYLES[priorityOption].inactive
                      }`}
                    >
                      {priorityOption}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Story Points (Fibonacci)
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, storyPoints: '' }))}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    formData.storyPoints === ''
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  —
                </button>
                {STORY_POINTS.map((pts) => {
                  const isSelected = Number(formData.storyPoints) === pts;
                  return (
                    <button
                      key={pts}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, storyPoints: pts }))}
                      className={`min-w-[34px] px-2 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#DB2777] to-[#F59E0B] text-white border-transparent shadow-sm'
                          : 'bg-white text-slate-700 border-pink-200 hover:border-pink-400 hover:text-pink-700'
                      }`}
                    >
                      {pts}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Acceptance Criteria */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Acceptance Criteria
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCriterion}
                onChange={(e) => setNewCriterion(e.target.value)}
                onKeyDown={handleCriterionKeyDown}
                placeholder="Add a testable condition and press Enter or click Add"
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={addCriterion}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>

            {formData.acceptanceCriteria.length > 0 && (
              <ul className="mt-2.5 space-y-1.5">
                {formData.acceptanceCriteria.map((criterion, index) => (
                  <li
                    key={`${index}-${criterion}`}
                    className="flex items-start justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
                  >
                    <span className="flex items-start gap-2">
                      <CheckSquare className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                      <span>{criterion}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCriterion(index)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      title="Remove criterion"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tags (comma-separated)
            </label>
            <input
              type="text"
              name="tagsInput"
              value={formData.tagsInput}
              onChange={handleChange}
              placeholder="e.g., frontend, auth, database"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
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
              className="btn-brand px-4 py-2 text-sm font-bold rounded-xl cursor-pointer"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add to Backlog'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
