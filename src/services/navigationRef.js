import { createNavigationContainerRef, CommonActions } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

/**
 * Navigate to Login and reset the stack.
 * Callable from anywhere (e.g. API interceptors).
 */
export function resetToLogin() {
    if (navigationRef.isReady()) {
        navigationRef.dispatch(
            CommonActions.reset({ index: 0, routes: [{ name: 'Login' }] })
        );
    }
}
