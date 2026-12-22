import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import { getMe } from "../features/auth/authSlice";

const ProtectedRoute = ({ children }) => {
    const dispatch = useDispatch();
    const { isAuthenticated, authChecked } = useSelector(
        (state) => state.auth
    );

    useEffect(() => {
        if (!authChecked && !isAuthenticated) {
            dispatch(getMe());
        }
    }, [dispatch, authChecked, isAuthenticated]);

    if (!authChecked) {
        return (
            <div
                style={{
                    minHeight: "100vh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--text)",
                    fontSize: "14px",
                }}
            >
                Checking session...
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    return children;
};

export default ProtectedRoute;
