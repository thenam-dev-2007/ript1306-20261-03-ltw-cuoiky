import { useMemo } from "react";
import { useToast } from "./useToast";

export default function useNotify() {
    const toast = useToast();
    return useMemo(
        () => ({
            error: (message) => toast.showToast(message, "error"),
            success: (message) => toast.showToast(message, "success"),
        }),
        [toast]
    );
}