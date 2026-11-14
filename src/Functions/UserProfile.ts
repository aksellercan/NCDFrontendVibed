import { Theme, UserProfile } from "../types";

export const USER_PROFILE_STORAGE_KEY = "user_profile";

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: null,
  preferences: {
    theme: systemTheme(),
    appearance_colour: "#467ea1",
    view_mode: "GRID",
  },
};

// Normalize arbitrary parsed data into a valid UserProfile. Also accepts the
// old { appearance: { accentColor } } shape so existing users keep their
// accent color after the rename to preferences.appearance_colour.
function parseProfile(parsed: unknown): UserProfile {
  const record = (parsed ?? {}) as Record<string, any>;
  const preferences = record.preferences ?? {};

  let appearanceColour: string = DEFAULT_USER_PROFILE.preferences.appearance_colour;
  if (typeof preferences.appearance_colour === "string") {
    appearanceColour = preferences.appearance_colour;
  } else if (typeof record.appearance?.accentColor === "string") {
    appearanceColour = record.appearance.accentColor;
  }

  return {
    name: typeof record.name === "string" ? record.name : null,
    preferences: {
      theme:
        preferences.theme === "light" || preferences.theme === "dark"
          ? preferences.theme
          : DEFAULT_USER_PROFILE.preferences.theme,
      appearance_colour: appearanceColour,
      view_mode:
        typeof preferences.view_mode === "string"
          ? preferences.view_mode
          : DEFAULT_USER_PROFILE.preferences.view_mode,
    },
  };
}

export function loadUserProfile(): UserProfile {
  let profile: UserProfile = DEFAULT_USER_PROFILE;
  try {
    const raw = localStorage.getItem(USER_PROFILE_STORAGE_KEY);
    if (raw) {
      profile = parseProfile(JSON.parse(raw));
    }
  } catch {
    // Corrupt or unreadable data; fall back to the defaults.
  }

  // Migrate the legacy keys (user, theme, appearance_accent, file_list) into
  // the profile object, then remove them so user_profile is the only entry
  // this app keeps in localStorage.
  try {
    const legacyKeys: string[] = [];

    const legacyName = localStorage.getItem("user");
    if (legacyName !== null) {
      profile.name = legacyName;
      legacyKeys.push("user");
    }

    const legacyTheme = localStorage.getItem("theme");
    if (legacyTheme === "light" || legacyTheme === "dark") {
      profile.preferences.theme = legacyTheme;
      legacyKeys.push("theme");
    }

    const legacyAccent = localStorage.getItem("appearance_accent");
    if (legacyAccent) {
      profile.preferences.appearance_colour = legacyAccent;
      legacyKeys.push("appearance_accent");
    }

    const legacyFileList = localStorage.getItem("file_list");
    if (legacyFileList) {
      try {
        const viewMode = JSON.parse(legacyFileList)?.view_mode;
        if (typeof viewMode === "string") {
          profile.preferences.view_mode = viewMode;
        }
      } catch {
        // Ignore malformed legacy data.
      }
      legacyKeys.push("file_list");
    }

    for (const key of legacyKeys) {
      localStorage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable (private mode, disabled cookies); ignore.
  }

  return profile;
}

export function saveUserProfile(profile: UserProfile): void {
  localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

// Merge a partial update into the stored profile and persist it, so partial
// updates (name change, theme toggle, ...) never clobber unrelated fields.
export function updateUserProfile(
  patch: {
    name?: string | null;
    preferences?: Partial<UserProfile["preferences"]>;
  }
): UserProfile {
  const profile = loadUserProfile();
  const next: UserProfile = {
    name: patch.name !== undefined ? patch.name : profile.name,
    preferences: {
      ...profile.preferences,
      ...(patch.preferences ?? {}),
    },
  };
  saveUserProfile(next);
  return next;
}

export function getViewMode(): string {
  return loadUserProfile().preferences.view_mode;
}

export function setViewMode(viewMode: string): void {
  updateUserProfile({ preferences: { view_mode: viewMode } });
}

// Clamp helper
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Parse a "#rgb"/"#rrggbb" hex color into [r, g, b] (0-255).
// Falls back to the default accent color for invalid input.
function parseHexColor(hex: string): [number, number, number] {
  const normalized = hex.trim().replace(/^#/, "");
  const expanded =
    normalized.length === 3
      ? normalized
          .split("")
          .map((c) => c + c)
          .join("")
      : normalized;
  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return parseHexColor(DEFAULT_USER_PROFILE.preferences.appearance_colour);
  }
  return [
    parseInt(expanded.slice(0, 2), 16),
    parseInt(expanded.slice(2, 4), 16),
    parseInt(expanded.slice(4, 6), 16),
  ];
}

function toHex(value: number): string {
  return Math.round(clamp(value, 0, 255)).toString(16).padStart(2, "0");
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Lighten (amount > 0) or darken (amount < 0) a hex color by mixing it
// toward white or black. amount is clamped to [-1, 1].
function shade(hex: string, amount: number): string {
  const mixed = clamp(amount, -1, 1);
  const [r, g, b] = parseHexColor(hex);
  const blend = (channel: number) =>
    mixed >= 0 ? channel + (255 - channel) * mixed : channel * (1 + mixed);
  return rgbToHex(blend(r), blend(g), blend(b));
}

export function applyUserProfile(profile: UserProfile): void {
  const accent = profile.preferences.appearance_colour;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--navbar-bg", accent);
  rootStyle.setProperty("--nav-mobile-bg", accent);
  // Highlight/buttons/accents are derived from the chosen navbar accent so
  // they stay in the same color family everywhere in the UI.
  rootStyle.setProperty("--hover-bg", accent);
  rootStyle.setProperty("--hover-gradient-start", shade(accent, 0.12));
  rootStyle.setProperty("--hover-gradient-end", shade(accent, -0.08));
  rootStyle.setProperty("--button-hover-start", shade(accent, 0.12));
  rootStyle.setProperty("--button-hover-end", shade(accent, -0.08));
  rootStyle.setProperty("--color-accent-light", shade(accent, 0.15));
  rootStyle.setProperty("--color-accent-dark", shade(accent, -0.15));
}