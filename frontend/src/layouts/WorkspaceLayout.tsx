import { Outlet } from "react-router-dom";
import PageTransition from "../components/common/PageTransition";

function WorkspaceLayout() {
  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#172A3A] dark:bg-[#0B1620] dark:text-[#FFFFFF] transition-colors duration-200">
      <PageTransition>
        <Outlet />
      </PageTransition>
    </div>
  );
}

export default WorkspaceLayout;
