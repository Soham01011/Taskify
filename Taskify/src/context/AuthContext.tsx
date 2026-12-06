import React, { createContext, useContext, useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { authApi } from '../api/auth';
import { RootState } from '../store';
import { logout, updateTokens } from '../store/slices/authSlice';

interface AuthContextType {
    isChecking: boolean;
}

const AuthContext = createContext<AuthContextType>({ isChecking: true });

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const dispatch = useDispatch();
    const { users, currentUserId } = useSelector((state: RootState) => state.auth);
    const [isChecking, setIsChecking] = useState(true);
    const appState = useRef(AppState.currentState);
    const backgroundTime = useRef<number | null>(null);

    const currentUser = users.find(u => u.id === currentUserId);

    // ✅ Use useEffectEvent: always reads the latest currentUser, but changes do not trigger Effect re-run
    const verifyCurrentToken = useEffectEvent(async () => {
        if (!currentUser?.accessToken) {
            console.log('No access token found, logging out...');
            dispatch(logout());
            setIsChecking(false);
            return;
        }

        let needsRefresh = false;

        try {
            await authApi.verify(currentUser.accessToken);
            console.log('Token verification successful');
            setIsChecking(false);
        } catch (error) {
            console.log('Token verification failed, attempting refresh...');
            needsRefresh = true;
        }

        if (needsRefresh) {
            if (currentUser.refreshToken) {
                let refreshData: any = null;
                try {
                    const response = await authApi.refresh(currentUser.refreshToken);
                    refreshData = response.data;
                } catch (refreshError) {
                    console.log('Token refresh failed, logging out...');
                    dispatch(logout());
                    setIsChecking(false);
                    return;
                }

                if (refreshData) {
                    const finalRefreshToken = refreshData.refreshToken || currentUser.refreshToken;
                    dispatch(updateTokens({
                        userId: currentUser.id,
                        accessToken: refreshData.accessToken,
                        refreshToken: finalRefreshToken
                    }));
                    console.log('Token refresh successful');
                    setIsChecking(false);
                }
            } else {
                console.log('No refresh token available, logging out...');
                dispatch(logout());
                setIsChecking(false);
            }
        }
    });

    // ✅ handleAppStateChange also becomes an Effect Event (or can be defined inside the Effect)
    const handleAppStateChange = useEffectEvent(async (nextAppState: AppStateStatus) => {
        if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
            if (backgroundTime.current) {
                const timeInBackground = Date.now() - backgroundTime.current;
                console.log(`App spent ${timeInBackground}ms in background`);
                // if (timeInBackground > 60000) {
                if (timeInBackground > 3000) {
                    console.log('Spending > 1 min in background, verifying token...');
                    await verifyCurrentToken();
                }
            }
            backgroundTime.current = null;
        } else if (nextAppState.match(/inactive|background/)) {
            backgroundTime.current = Date.now();
        }
        appState.current = nextAppState;
    });

    useEffect(() => {
        const timer = setTimeout(() => {
            verifyCurrentToken();
        }, 0);

        const subscription = AppState.addEventListener('change', handleAppStateChange);

        return () => {
            clearTimeout(timer);
            subscription.remove();
        };
    }, []); // ✅ Effect now runs only once on mount

    return (
        <AuthContext.Provider value={{ isChecking }}>
            {children}
        </AuthContext.Provider>
    );
};
