import { UserProfile } from "../types";

export const USER_PROFILE_STORAGE_KEY = "user_profile";
export const DEFAULT_USER_PROFILE: UserProfile = {
  appearance: { accentColor: "#467ea1" }
};

export function loadUserProfile(): UserProfile {
  const legacyAccent = localStorage.getItem("appearance_accent");
  try {
    const raw = localStorage.getItem(USER_PROFILE_STORAGE_KEY);
    if (!raw) {
      if (legacyAccent) {
        const migrated: UserProfile = {
          appearance: { accentColor: legacyAccent }
        };
        saveUserProfile(migrated);
        localStorage.removeItem("appearance_accent");
        return migrated;
      }
      return DEFAULT_USER_PROFILE;
    }

    const parsed = JSON.parse(raw);
    return {
      appearance: {
        accentColor:
          typeof parsed?.appearance?.accentColor === "string"
            ? parsed.appearance.accentColor
            : DEFAULT_USER_PROFILE.appearance.accentColor
      }
    };
  } catch {
    if (legacyAccent) {
      const migrated: UserProfile = {
        appearance: { accentColor: legacyAccent }
      };
      try {
        saveUserProfile(migrated);
        localStorage.removeItem("appearance_accent");
      } catch {
        // Ignore storage errors.
      }
      return migrated;
    }
    return DEFAULT_USER_PROFILE;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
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
    return parseHexColor(DEFAULT_USER_PROFILE.appearance.accentColor);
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
  const accent = profile.appearance.accentColor;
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