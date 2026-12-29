import React, { useState } from 'react';
import axios from 'axios';
import {
  Users,
  Briefcase,
  Key,
  Lock,
  Mail,
  ArrowRight,
  Check,
  Sparkles,
  ListTodo,
  ShieldCheck,
  Zap,
  Bell
} from 'lucide-react';
import AgileBackground from '../components/AgileBackground';
import BrandLogo from '../components/BrandLogo';

const API_URL = 'http://localhost:5000/api/auth';

const DEVELOPER_SKILLS = [
  'Frontend Developer',
  'Backend Developer',
  'Full-Stack Developer',
  'Mobile App Developer',
  'UI/UX Designer',
  'QA / Software Tester',
  'DevOps Engineer',
  'Database Administrator (DBA)',
  'Data / AI Engineer',
  'Technical Writer'
];

const FEATURE_HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: 'Role-Based Scrum Workspace',
    description: 'Dedicated flows for Product Owners, Scrum Masters, and Developers.',
    color: 'bg-pink-400/25 text-pink-100 border-pink-300/35'
  },
  {
    icon: Users,
    title: 'Smart Team Assignment',
    description: 'See Ready vs Indulged members with automatic QA tester validation.',
    color: 'bg-yellow-300/25 text-yellow-100 border-yellow-200/40'
  },
  {
    icon: ListTodo,
    title: 'Prioritized Product Backlog',
    description: 'Craft user stories with acceptance criteria, priorities, and story points.',
    color: 'bg-amber-300/25 text-amber-100 border-amber-200/35'
  },
  {
    icon: Bell,
    title: 'Instant Team Notifications',
    description: 'Keep every member updated the moment they join a new project.',
    color: 'bg-fuchsia-300/25 text-fuchsia-100 border-fuchsia-200/35'
  }
];

export default function AuthPage({ setUser }) {
  const [activeTab, setActiveTab] = useState('login'); // login, reg-po, reg-member
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    orgName: '',
    role: 'Developer',
    joinCode: '',
    skills: []
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const toggleSkill = (skill) => {
    setFormData((prev) => ({
      ...prev,
      skills: prev.skills.includes(skill)
        ? prev.skills.filter((item) => item !== skill)
        : [...prev.skills, skill]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      if (activeTab === 'login') {
        const res = await axios.post(`${API_URL}/login`, {
          email: formData.email,
          password: formData.password
        });
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
        setUser(res.data.user);
      } else if (activeTab === 'reg-po') {
        const res = await axios.post(`${API_URL}/register-owner`, {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          orgName: formData.orgName
        });
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
        setUser(res.data.user);
      } else if (activeTab === 'reg-member') {
        const res = await axios.post(`${API_URL}/register-member`, {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
          joinCode: formData.joinCode,
          skills: formData.role === 'Developer' ? formData.skills : []
        });
        setMessage(res.data.message);
        setActiveTab('login');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AgileBackground variant="auth">
      <div className="min-h-screen flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-5xl rounded-3xl bg-white/85 backdrop-blur-xl shadow-2xl shadow-pink-900/15 border border-white overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Showcase Panel (Desktop) */}
          <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-8 bg-gradient-to-br from-[#2D1B3D] via-[#9D174D] to-[#EC4899] text-white overflow-hidden">
            {/* Subtle grid & glowing circles inside panel */}
            <div className="pointer-events-none absolute inset-0 bg-agile-grid-light" aria-hidden="true" />
            <div className="pointer-events-none absolute -top-16 -right-16 w-60 h-60 rounded-full bg-yellow-300/35 blur-2xl" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-20 -left-12 w-60 h-60 rounded-full bg-amber-400/25 blur-2xl" aria-hidden="true" />

            {/* Decorative Scrum cycle arc */}
            <svg
              className="pointer-events-none absolute -bottom-8 -right-8 w-52 h-52 opacity-20"
              viewBox="0 0 200 200"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="100" cy="100" r="82" stroke="#FDE047" strokeWidth="8" strokeDasharray="18 14" />
              <circle cx="100" cy="100" r="54" stroke="#FBCFE8" strokeWidth="5" />
            </svg>

            <div className="relative z-10">
              {/* Large Prominent Brand Logo */}
              <div className="mb-6">
                <BrandLogo variant="full" className="w-full h-44 mx-auto ring-yellow-200/70" />
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-300/20 border border-yellow-200/40 text-xs font-bold text-yellow-100 mb-3">
                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                Plan • Build • Sprint • Ship
              </div>

              <h2 className="text-2xl font-extrabold leading-snug tracking-tight">
                Run every sprint with energy and clarity.
              </h2>
              <p className="text-sm text-pink-100/85 mt-2 leading-relaxed">
                Bring your Product Owners, Scrum Masters, and Developers into one bright Agile workspace.
              </p>
            </div>

            <div className="relative z-10 mt-6 space-y-3">
              {FEATURE_HIGHLIGHTS.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/15 backdrop-blur-sm"
                  >
                    <span className={`p-2 rounded-lg border shrink-0 ${feature.color}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white">{feature.title}</p>
                      <p className="text-[11px] text-pink-100/80 mt-0.5 leading-snug">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Authentication Form Panel */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-white/95">
            {/* Mobile / Tablet Large Logo */}
            <div className="lg:hidden mb-6 flex justify-center">
              <BrandLogo variant="full" className="w-64 sm:w-72 h-40 sm:h-44 ring-pink-100" />
            </div>

            <div className="max-w-md w-full mx-auto">
              <div className="mb-6">
                <div className="hidden lg:inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-pink-600 mb-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  Welcome to The Agile Master
                </div>
                <h1 className="text-2xl font-extrabold text-[#2D1B3D] tracking-tight">
                  {activeTab === 'login'
                    ? 'Sign in to your workspace'
                    : activeTab === 'reg-po'
                      ? 'Create your organization'
                      : 'Join an existing team'}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {activeTab === 'login'
                    ? 'Access your projects, team boards, and product backlogs.'
                    : activeTab === 'reg-po'
                      ? 'Register as the Organization Owner and invite your Scrum team.'
                      : 'Enter your organization join code to request approval.'}
                </p>
              </div>

              {/* Tabs */}
              <div className="grid grid-cols-3 gap-1.5 bg-pink-50/90 p-1.5 rounded-xl mb-6 text-xs sm:text-sm border border-pink-100">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('login');
                    setError('');
                  }}
                  className={`py-2.5 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTab === 'login'
                      ? 'bg-gradient-to-r from-[#DB2777] via-[#EC4899] to-[#F59E0B] text-white shadow-md shadow-pink-500/25'
                      : 'text-slate-600 hover:text-[#2D1B3D]'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('reg-po');
                    setError('');
                  }}
                  className={`py-2.5 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTab === 'reg-po'
                      ? 'bg-gradient-to-r from-[#DB2777] via-[#EC4899] to-[#F59E0B] text-white shadow-md shadow-pink-500/25'
                      : 'text-slate-600 hover:text-[#2D1B3D]'
                  }`}
                >
                  Create Org
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('reg-member');
                    setError('');
                  }}
                  className={`py-2.5 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTab === 'reg-member'
                      ? 'bg-gradient-to-r from-[#DB2777] via-[#EC4899] to-[#F59E0B] text-white shadow-md shadow-pink-500/25'
                      : 'text-slate-600 hover:text-[#2D1B3D]'
                  }`}
                >
                  Join Org
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-rose-50 text-rose-700 text-sm font-medium rounded-xl border border-rose-200">
                  {error}
                </div>
              )}
              {message && (
                <div className="mb-4 p-3 bg-emerald-50 text-emerald-700 text-sm font-medium rounded-xl border border-emerald-200">
                  {message}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {(activeTab === 'reg-po' || activeTab === 'reg-member') && (
                  <div>
                    <label className="block text-xs font-bold text-[#2D1B3D] mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <Users className="w-4 h-4 text-pink-500 absolute left-3.5 top-3" />
                      <input
                        required
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        className="w-full pl-10 pr-4 py-2.5 bg-amber-50/35 border border-pink-100 rounded-xl text-sm text-[#2D1B3D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-400/40 focus:border-pink-400 transition-all"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#2D1B3D] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-pink-500 absolute left-3.5 top-3" />
                    <input
                      required
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-2.5 bg-amber-50/35 border border-pink-100 rounded-xl text-sm text-[#2D1B3D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-400/40 focus:border-pink-400 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#2D1B3D] mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-amber-500 absolute left-3.5 top-3" />
                    <input
                      required
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-2.5 bg-amber-50/35 border border-pink-100 rounded-xl text-sm text-[#2D1B3D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-400/40 focus:border-pink-400 transition-all"
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                {activeTab === 'reg-po' && (
                  <div>
                    <label className="block text-xs font-bold text-[#2D1B3D] mb-1.5">
                      Organization Name
                    </label>
                    <div className="relative">
                      <Briefcase className="w-4 h-4 text-amber-500 absolute left-3.5 top-3" />
                      <input
                        required
                        type="text"
                        name="orgName"
                        value={formData.orgName}
                        onChange={handleChange}
                        className="w-full pl-10 pr-4 py-2.5 bg-amber-50/35 border border-pink-100 rounded-xl text-sm text-[#2D1B3D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-400/40 focus:border-pink-400 transition-all"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'reg-member' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#2D1B3D] mb-1.5">Role</label>
                      <select
                        name="role"
                        value={formData.role}
                        onChange={handleChange}
                        className="w-full px-3.5 py-2.5 bg-amber-50/35 border border-pink-100 rounded-xl text-sm text-[#2D1B3D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-400/40 focus:border-pink-400 transition-all"
                      >
                        <option value="Developer">Developer</option>
                        <option value="Scrum Master">Scrum Master</option>
                        <option value="Product Owner">Product Owner</option>
                      </select>
                    </div>

                    {formData.role === 'Developer' && (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-bold text-[#2D1B3D]">
                            Specializations / Skills
                          </label>
                          <span className="text-[11px] font-bold text-pink-600">
                            {formData.skills.length} selected
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 p-3 bg-gradient-to-br from-pink-50/90 to-yellow-50/80 border border-pink-200/70 rounded-xl">
                          {DEVELOPER_SKILLS.map((skill) => {
                            const isSelected = formData.skills.includes(skill);
                            return (
                              <button
                                key={skill}
                                type="button"
                                onClick={() => toggleSkill(skill)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-gradient-to-r from-[#DB2777] to-[#F59E0B] text-white border-transparent shadow-sm'
                                    : 'bg-white text-slate-700 border-pink-200/70 hover:border-pink-400 hover:text-pink-700'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3" />}
                                {skill}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-[#2D1B3D] mb-1.5">
                        Organization Join Code
                      </label>
                      <div className="relative">
                        <Key className="w-4 h-4 text-amber-500 absolute left-3.5 top-3" />
                        <input
                          required
                          type="text"
                          name="joinCode"
                          value={formData.joinCode}
                          onChange={handleChange}
                          className="w-full pl-10 pr-4 py-2.5 bg-amber-50/35 border border-pink-100 rounded-xl text-sm font-mono uppercase text-[#2D1B3D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-400/40 focus:border-pink-400 transition-all"
                        />
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-brand w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 mt-2 cursor-pointer"
                >
                  {submitting
                    ? 'Please wait...'
                    : activeTab === 'login'
                      ? 'Login to Dashboard'
                      : activeTab === 'reg-po'
                        ? 'Create Organization'
                        : 'Join Organization'}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AgileBackground>
  );
}
