export async function downloadFile(fileId: number): Promise<void> {
    const url = `${process.env.REACT_APP_API_URL}/api/v1/file/download?fileid=${fileId}`;

    try {
        const authCheck = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/user/info`, {
            method: "GET",
            credentials: "include",
        });

        // 401 means expired/unauthenticated session; global handler redirects to /login.
        // For other statuses/errors, fall back to native browser download handling.
        if (authCheck.status === 401) {
            return;
        }
    } catch {
        // Probe failed (network/etc). Fall through to native browser download.
    }

    // Let the browser handle the download (streaming, download manager, filename).
    window.location.href = url;
}
