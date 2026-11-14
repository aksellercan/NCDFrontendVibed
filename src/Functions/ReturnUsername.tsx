import { loadUserProfile } from "./UserProfile";

export function ReturnUsername(): string {
    const name = loadUserProfile().name;
    return (name === null ? "Logged out" : `User ${name}`);
}
