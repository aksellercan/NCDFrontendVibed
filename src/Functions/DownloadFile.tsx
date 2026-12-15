function filenameFromDisposition(header: string | null, fallback: string): string {
    if (!header) return fallback;
    // Handles: attachment; filename="name.ext" and filename*=UTF-8''name.ext
    const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1].replace(/["']/g, ""));
        } catch {
            return utf8Match[1];
        }
    }
    const plainMatch = header.match(/filename\s*=\s*"?([^";]+)"?/i);
    if (plainMatch?.[1]) return plainMatch[1];
    return fallback;
}

export async function downloadFile(fileId: number, suggestedName?: string): Promise<void> {
    const url = `${process.env.REACT_APP_API_URL}/api/v1/file/download?fileid=${fileId}`;
    const response = await fetch(url, {
        method: "GET",
        credentials: "include",
    });

    if (!response.ok) {
        // 401 is handled globally (redirect to login).
        if (response.status !== 401) {
            console.error("Download failed", response.status);
        }
        return;
    }

    const blob = await response.blob();
    const filename = filenameFromDisposition(
        response.headers.get("content-disposition"),
        suggestedName || `file-${fileId}`
    );

    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(objectUrl);
}