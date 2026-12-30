import axios from 'axios';
export const api = axios.create({ baseURL: 'http://localhost:5000/api/sprints' });
api.interceptors.request.use((config) => {
  config.headers.Authorization = 'Bearer ' + localStorage.getItem('token');
  return config;
});
export const panel = 'rounded-2xl bg-white/95 border border-slate-200 shadow-sm p-5';
export const primary =
  'rounded-xl px-4 py-2 font-bold text-sm bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-45';
export const secondary =
  'rounded-xl px-3 py-2 font-bold text-xs text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-100';
export const input =
  'rounded-xl border border-slate-200 p-2.5 bg-white text-sm min-w-0 max-w-full focus:ring-2 focus:ring-blue-300';
const skills = (member) =>
  Array.isArray(member?.skills) ? member.skills.filter((skill) => typeof skill === 'string') : [];
export const qa = (member) => skills(member).includes('QA / Software Tester');
export const dev = (member) => Boolean(member) && (!qa(member) || skills(member).length > 1);
export const date = (value) =>
  new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
