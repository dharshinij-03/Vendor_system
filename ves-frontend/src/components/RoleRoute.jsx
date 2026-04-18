import { Navigate } from "react-router-dom";

export default function RoleRoute({ role, allow, children, redirectTo = "/dashboard" }) {
  if (!allow.includes(role)) {
    return <Navigate to={redirectTo} replace />;
  }
  return children;
}
