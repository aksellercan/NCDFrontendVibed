import { updateUserProfile } from "./UserProfile";

export const FetchUserDetails = async () => {
    try {
        const res = await fetch(
            `${process.env.REACT_APP_API_URL}/api/v1/user/info`,
            {
                method: "GET",
                credentials: "include",
            }
        );

        if (!res.ok) {
            // 401 is handled globally (redirect to login). For other failures,
            // keep local auth state cleared.
            updateUserProfile({ name: null });
            return;
        }

        const object = await res.json();
        const name = object?.object?.name ?? null;
        updateUserProfile({ name });
    } catch (err) {
        updateUserProfile({ name: null });
        console.log(err);
    }
}
