import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getAuthToken } from '../services/api';

const DEFAULT_SETTINGS = {
  appearance: {
    theme: 'system',           // 'light', 'dark', 'system'
    accent_color: 'indigo',    // 'indigo', 'blue', 'emerald', 'purple', 'amber', 'rose'
    density: 'comfortable',    // 'comfortable', 'compact'
    sidebar_collapsed: false
  },
  account: {
    avatar: 'avatar-1',
    bio: 'Software Engineer'
  },
  editor: {
    font_size: 13,
    font_family: "'Fira Code', 'Cascadia Code', Consolas, monospace",
    tab_size: 4,
    insert_spaces: true,
    word_wrap: 'on',           // 'on', 'off'
    minimap: true,
    format_on_save: false,
    auto_save_delay: 2000,
    cursor_style: 'line',      // 'line', 'block', 'underline'
    bracket_colorization: true,
    line_numbers: 'on'         // 'on', 'off', 'relative'
  },
  workspace: {
    default_view: 'workspace', // 'workspace', 'management', 'analytics', 'docs'
    default_landing: 'dashboard',
    file_explorer_auto_reveal: true,
    confirm_delete_files: true,
    confirm_leave_room: true,
    recent_projects_count: 6,
    default_task_view: 'kanban' // 'kanban', 'list'
  },
  notifications: {
    task_assignments: true,
    task_updates: true,
    chat_mentions: true,
    project_invitations: true,
    github_results: true,
    doc_generation: true,
    plugin_alerts: true,
    collaboration_events: true
  },
  privacy: {
    show_online_status: true,
    show_live_cursor: true,
    show_current_file_line: true,
    allow_project_invitations: true
  },
  ai: {
    enabled: true,
    response_style: 'balanced',     // 'balanced', 'concise', 'detailed', 'academic'
    max_response_length: 'medium',  // 'short', 'medium', 'long'
    allow_source_files: true,
    confirm_before_send: false
  },
  github: {
    default_repo_visibility: 'private', // 'private', 'public'
    commit_notifications: true
  },
  accessibility: {
    text_scale: 'standard',         // 'standard', 'large', 'extra-large'
    high_contrast: false,
    reduced_motion: false,
    enhanced_focus: true
  },
  data_storage: {
    telemetry_enabled: false
  }
};

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  loading: false,
  effectiveTheme: 'light',
  updateSetting: () => {},
  updateCategory: () => {},
  resetSettings: () => {},
  exportSettings: () => {},
  importSettings: () => {}
});

function deepMerge(base, updates) {
  if (!updates || typeof updates !== 'object') return base;
  const result = { ...base };
  for (const key of Object.keys(updates)) {
    if (result[key] && typeof result[key] === 'object' && !Array.isArray(result[key]) && typeof updates[key] === 'object') {
      result[key] = deepMerge(result[key], updates[key]);
    } else {
      result[key] = updates[key];
    }
  }
  return result;
}

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(() => {
    try {
      const cached = localStorage.getItem('pairmind_user_settings');
      if (cached) {
        return deepMerge(DEFAULT_SETTINGS, JSON.parse(cached));
      }
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

  const [loading, setLoading] = useState(false);
  const [systemPrefersDark, setSystemPrefersDark] = useState(() => {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Listen for system theme media query changes
  useEffect(() => {
    if (!window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setSystemPrefersDark(e.matches);
    try {
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    } catch {
      // Fallback for older browsers
      mediaQuery.addListener(handler);
      return () => mediaQuery.removeListener(handler);
    }
  }, []);

  // Compute effective theme ('light' or 'dark')
  const effectiveTheme = (settings.appearance?.theme === 'system')
    ? (systemPrefersDark ? 'dark' : 'light')
    : (settings.appearance?.theme || 'light');

  // Synchronize DOM elements (HTML classes, datasets) for live theme/accessibility preview
  useEffect(() => {
    const root = document.documentElement;
    if (effectiveTheme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    root.setAttribute('data-theme', effectiveTheme);

    // Accent color
    const accent = settings.appearance?.accent_color || 'indigo';
    root.setAttribute('data-accent', accent);

    // Density
    const density = settings.appearance?.density || 'comfortable';
    root.setAttribute('data-density', density);

    // Accessibility
    const textScale = settings.accessibility?.text_scale || 'standard';
    root.setAttribute('data-text-scale', textScale);

    if (settings.accessibility?.high_contrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }

    if (settings.accessibility?.reduced_motion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }
  }, [effectiveTheme, settings.appearance, settings.accessibility]);

  // Fetch settings from backend if user is authenticated
  const fetchSettings = useCallback(async () => {
    if (!getAuthToken()) return;
    setLoading(true);
    try {
      const res = await api.getSettings();
      if (res && res.settings) {
        setSettings((prev) => {
          const merged = deepMerge(DEFAULT_SETTINGS, res.settings);
          localStorage.setItem('pairmind_user_settings', JSON.stringify(merged));
          return merged;
        });
      }
    } catch {
      // Use fallback cached settings
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Update a single setting
  const updateSetting = async (category, key, value) => {
    const updatedCategory = { ...(settings[category] || {}), [key]: value };
    const updatedSettings = { ...settings, [category]: updatedCategory };

    // Update local state immediately for instant feedback
    setSettings(updatedSettings);
    localStorage.setItem('pairmind_user_settings', JSON.stringify(updatedSettings));

    // Persist to backend if logged in
    if (getAuthToken()) {
      try {
        await api.updateSingleSetting(category, key, value);
      } catch (err) {
        console.error('Failed to sync setting to backend:', err);
      }
    }
  };

  // Update an entire category
  const updateCategory = async (category, newCategoryValues) => {
    const updatedCategory = { ...(settings[category] || {}), ...newCategoryValues };
    const updatedSettings = { ...settings, [category]: updatedCategory };

    setSettings(updatedSettings);
    localStorage.setItem('pairmind_user_settings', JSON.stringify(updatedSettings));

    if (getAuthToken()) {
      try {
        await api.updateSettings({ [category]: updatedCategory });
      } catch (err) {
        console.error('Failed to sync category settings to backend:', err);
      }
    }
  };

  // Reset settings
  const resetSettings = async () => {
    setSettings(DEFAULT_SETTINGS);
    localStorage.setItem('pairmind_user_settings', JSON.stringify(DEFAULT_SETTINGS));

    if (getAuthToken()) {
      try {
        await api.resetSettings();
      } catch (err) {
        console.error('Failed to reset settings on backend:', err);
      }
    }
  };

  // Export settings
  const exportSettings = async () => {
    if (getAuthToken()) {
      try {
        return await api.exportSettings();
      } catch {
        // Fallback to local
      }
    }
    return {
      pairmind_version: '2.0.0',
      exported_at: new Date().toISOString(),
      settings
    };
  };

  // Import settings
  const importSettings = async (settingsData) => {
    if (getAuthToken()) {
      const res = await api.importSettings(settingsData);
      if (res && res.settings) {
        const merged = deepMerge(DEFAULT_SETTINGS, res.settings);
        setSettings(merged);
        localStorage.setItem('pairmind_user_settings', JSON.stringify(merged));
        return merged;
      }
    }
    const clean = deepMerge(DEFAULT_SETTINGS, settingsData.settings || settingsData);
    setSettings(clean);
    localStorage.setItem('pairmind_user_settings', JSON.stringify(clean));
    return clean;
  };

  const toggleTheme = useCallback(() => {
    const nextTheme = effectiveTheme === 'dark' ? 'light' : 'dark';
    updateSetting('appearance', 'theme', nextTheme);
  }, [effectiveTheme, updateSetting]);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        effectiveTheme,
        toggleTheme,
        updateSetting,
        updateCategory,
        resetSettings,
        exportSettings,
        importSettings,
        refreshSettings: fetchSettings
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
