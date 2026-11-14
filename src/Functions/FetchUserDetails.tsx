import { updateUserProfile } from "./UserProfile";

export const FetchUserDetails = async () => {
    await fetch(
        `${process.env.REACT_APP_API_URL}/api/v1/user/info`,
        {
            method: "GET",
            credentials: "include",
        }
    )
        .then(async (r) => {
            
            let object = await r.json()
            updateUserProfile({ name: object.object.name });
            })
        .catch((err) => {
            updateUserProfile({ name: null });
            console.log(err)
    });
}
