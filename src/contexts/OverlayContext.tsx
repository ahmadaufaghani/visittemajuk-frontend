import React, { createContext, useCallback, useMemo, useState } from "react";

export interface OverlayContextType {
    status: boolean;
    statusSideBarMobile: boolean;
    statusDialogForm: boolean;
    changeStatus: (value: boolean) => void;
    changeStatusSideBarMobile: (value: boolean) => void;
    changeStatusDialogForm: (value: boolean) => void;
    openDrawer: () => void;
    resetOverlay: () => void;
}

const OverlayContext = createContext<OverlayContextType | undefined>(undefined);

export const OverlayProvider = ({children}:{children:React.ReactNode}) => {
    const [status, setStatus] = useState<boolean>(false);
    const [statusSideBarMobile, setStatusSideBarMobile] = useState<boolean>(false);
    const [statusDialogForm, setStatusDialogForm] = useState<boolean>(false);

    const changeStatus = useCallback((value: boolean) => {
        setStatus(value);
    }, []);

    const changeStatusSideBarMobile = useCallback((value: boolean) => {
        setStatusSideBarMobile(value);
    }, []);

    const changeStatusDialogForm = useCallback((value: boolean) => {
        setStatusDialogForm(value);
    }, []);

    const openDrawer = useCallback(() => {
        setStatusSideBarMobile(true);
        setStatusDialogForm(false);
        setStatus(true);
    }, []);

    const resetOverlay = useCallback(() => {
        setStatusSideBarMobile(false);
        setStatusDialogForm(false);
        setStatus(false);
    }, []);

    const value = useMemo<OverlayContextType>(
        () => ({
            status,
            statusSideBarMobile,
            statusDialogForm,
            changeStatus,
            changeStatusSideBarMobile,
            changeStatusDialogForm,
            openDrawer,
            resetOverlay,
        }),
        [
            status,
            statusSideBarMobile,
            statusDialogForm,
            changeStatus,
            changeStatusSideBarMobile,
            changeStatusDialogForm,
            openDrawer,
            resetOverlay,
        ],
    );

    return (
        <OverlayContext.Provider value={value}>
            {children}
        </OverlayContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useOverlay = () => {
    const context = React.useContext(OverlayContext);
	if (context === undefined) {
		throw new Error('useOverlay must be used within a OverlayProvider')
	}
	return context
}

