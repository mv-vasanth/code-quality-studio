/**
 * The folders this browser has installed into, most recent first. Kept out of
 * ProjectPicker.jsx so that file exports only a component (fast refresh).
 */
const KEY = "cqz-recent-projects";

export const readRecentProjects = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
};

export const rememberProject = (dir) => {
  if (!dir) return;
  try {
    const next = [dir, ...readRecentProjects().filter((d) => d !== dir)].slice(0, 5);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* private mode */ }
};
