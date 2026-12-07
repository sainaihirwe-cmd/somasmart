import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';
import { ProtectedRoute } from './components/common';
import { PageLoader } from './components/ui';
import { useAuth } from './contexts/AuthContext';

// Every page is lazy-loaded (code splitting). Page files are grouped by area under src/pages/.
const P = {
  Welcome: lazy(() => import('./pages/public/Welcome')),
  Home: lazy(() => import('./pages/public/Home')),
  About: lazy(() => import('./pages/public/About')),
  Contact: lazy(() => import('./pages/public/Contact')),
  Help: lazy(() => import('./pages/public/HelpCenter')),
  FAQ: lazy(() => import('./pages/public/FAQ')),
  Terms: lazy(() => import('./pages/public/Terms')),
  Privacy: lazy(() => import('./pages/public/Privacy')),
  NotFound: lazy(() => import('./pages/public/NotFound')),
  Login: lazy(() => import('./pages/auth/Login')),
  Register: lazy(() => import('./pages/auth/Register')),
  Forgot: lazy(() => import('./pages/auth/ForgotPassword')),
  Reset: lazy(() => import('./pages/auth/ResetPassword')),
  Verify: lazy(() => import('./pages/auth/VerifyEmail')),
  // shared discovery pages (render under both the public layout and the dashboard)
  Library: lazy(() => import('./pages/shared/Library')),
  ResourceDetail: lazy(() => import('./pages/shared/ResourceDetail')),
  Scholarships: lazy(() => import('./pages/shared/Scholarships')),
  ScholarshipDetail: lazy(() => import('./pages/shared/ScholarshipDetail')),
  Courses: lazy(() => import('./pages/shared/Courses')),
  CourseDetail: lazy(() => import('./pages/shared/CourseDetail')),
  Notifications: lazy(() => import('./pages/shared/Notifications')),
  Messages: lazy(() => import('./pages/shared/Messages')),
  Profile: lazy(() => import('./pages/shared/Profile')),
  // student
  StudentDashboard: lazy(() => import('./pages/student/Dashboard')),
  Exams: lazy(() => import('./pages/student/Exams')),
  ExamDetail: lazy(() => import('./pages/student/ExamDetail')),
  ExamTake: lazy(() => import('./pages/student/ExamTake')),
  ExamResult: lazy(() => import('./pages/student/ExamResult')),
  Analytics: lazy(() => import('./pages/student/Analytics')),
  Planner: lazy(() => import('./pages/student/Planner')),
  Bookmarks: lazy(() => import('./pages/student/Bookmarks')),
  Assistant: lazy(() => import('./pages/student/Assistant')),
  Schools: lazy(() => import('./pages/student/Schools')),
  // teacher
  TeacherDashboard: lazy(() => import('./pages/teacher/Dashboard')),
  TeacherCourses: lazy(() => import('./pages/teacher/Courses')),
  CourseManage: lazy(() => import('./pages/teacher/CourseManage')),
  TeacherStudents: lazy(() => import('./pages/teacher/Students')),
  MySchools: lazy(() => import('./pages/teacher/MySchools')),
  // exam / resource management (teacher, content manager, admin)
  ManageExams: lazy(() => import('./pages/manage/Exams')),
  ExamManage: lazy(() => import('./pages/manage/ExamManage')),
  AttemptReview: lazy(() => import('./pages/manage/AttemptReview')),
  ManageResources: lazy(() => import('./pages/manage/Resources')),
  ManageScholarships: lazy(() => import('./pages/manage/Scholarships')),
  ManageAnnouncements: lazy(() => import('./pages/manage/Announcements')),
  Structure: lazy(() => import('./pages/manage/Structure')),
  // school
  SchoolDashboard: lazy(() => import('./pages/school/Dashboard')),
  SchoolProfile: lazy(() => import('./pages/school/Profile')),
  SchoolMembers: lazy(() => import('./pages/school/Members')),
  SchoolReport: lazy(() => import('./pages/school/Report')),
  // admin / content
  AdminDashboard: lazy(() => import('./pages/admin/Dashboard')),
  AdminUsers: lazy(() => import('./pages/admin/Users')),
  AdminSchools: lazy(() => import('./pages/admin/Schools')),
  AdminCourses: lazy(() => import('./pages/admin/Courses')),
  AdminSettings: lazy(() => import('./pages/admin/Settings')),
  AdminContacts: lazy(() => import('./pages/admin/Contacts')),
  AdminAudit: lazy(() => import('./pages/admin/AuditLogs')),
  AdminNotify: lazy(() => import('./pages/admin/Notifications')),
  SuperAdmins: lazy(() => import('./pages/admin/Administrators')),
  ContentDashboard: lazy(() => import('./pages/content/Dashboard')),
};

function RoleDashboard() {
  const { user } = useAuth();
  const map = { student: P.StudentDashboard, teacher: P.TeacherDashboard, school: P.SchoolDashboard, admin: P.AdminDashboard, super_admin: P.AdminDashboard, content_manager: P.ContentDashboard };
  const C = map[user.role];
  return C ? <C /> : <Navigate to="/" replace />;
}

const G = ({ roles, children }) => <ProtectedRoute roles={roles}>{children}</ProtectedRoute>;
const S = ['student'];
const T = ['teacher'];
const MAKERS = ['teacher', 'content_manager', 'admin', 'super_admin'];
const STAFF = ['admin', 'super_admin', 'content_manager'];
const ADM = ['admin', 'super_admin'];

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* ---------- public ---------- */}
        <Route element={<PublicLayout />}>
          <Route index element={<P.Login />} />
          <Route path="home" element={<G><P.Home /></G>} />
          <Route path="about" element={<G><P.About /></G>} />
          <Route path="contact" element={<G><P.Contact /></G>} />
          <Route path="help" element={<G><P.Help /></G>} />
          <Route path="faq" element={<G><P.FAQ /></G>} />
          <Route path="terms" element={<P.Terms />} />
          <Route path="privacy" element={<P.Privacy />} />
          <Route path="login" element={<P.Login />} />
          <Route path="register" element={<P.Register />} />
          <Route path="forgot-password" element={<P.Forgot />} />
          <Route path="reset-password/:token" element={<P.Reset />} />
          <Route path="verify-email/:token" element={<P.Verify />} />
          <Route path="resources" element={<G><P.Library /></G>} />
          <Route path="resources/:id" element={<G><P.ResourceDetail /></G>} />
          <Route path="scholarships" element={<G><P.Scholarships /></G>} />
          <Route path="scholarships/:id" element={<G><P.ScholarshipDetail /></G>} />
          <Route path="courses" element={<G><P.Courses /></G>} />
          <Route path="courses/:id" element={<G><P.CourseDetail /></G>} />
          <Route path="*" element={<P.NotFound />} />
        </Route>

        {/* ---------- authenticated dashboard ---------- */}
        <Route path="app" element={<G><DashboardLayout /></G>}>
          <Route index element={<RoleDashboard />} />
          <Route path="profile" element={<P.Profile />} />
          <Route path="notifications" element={<P.Notifications />} />
          <Route path="messages" element={<G roles={['student', 'teacher', 'admin', 'super_admin']}><P.Messages /></G>} />

          {/* student */}
          <Route path="courses" element={<G roles={S}><P.Courses /></G>} />
          <Route path="courses/:id" element={<G><P.CourseDetail /></G>} />
          <Route path="library" element={<P.Library />} />
          <Route path="library/:id" element={<P.ResourceDetail />} />
          <Route path="scholarships" element={<G roles={S}><P.Scholarships /></G>} />
          <Route path="scholarships/:id" element={<G><P.ScholarshipDetail /></G>} />
          <Route path="exams" element={<G roles={S}><P.Exams /></G>} />
          <Route path="exams/take/:attemptId" element={<G roles={S}><P.ExamTake /></G>} />
          <Route path="exams/result/:attemptId" element={<G roles={S}><P.ExamResult /></G>} />
          <Route path="exams/:id" element={<G roles={S}><P.ExamDetail /></G>} />
          <Route path="analytics" element={<G roles={S}><P.Analytics /></G>} />
          <Route path="planner" element={<G roles={S}><P.Planner /></G>} />
          <Route path="bookmarks" element={<G roles={S}><P.Bookmarks /></G>} />
          <Route path="schools" element={<G roles={S}><P.Schools /></G>} />
          <Route path="assistant" element={<G roles={S}><P.Assistant /></G>} />

          {/* teacher */}
          <Route path="teaching/courses" element={<G roles={T}><P.TeacherCourses /></G>} />
          <Route path="teaching/courses/:id" element={<G roles={['teacher', 'admin', 'super_admin']}><P.CourseManage /></G>} />
          <Route path="teaching/students" element={<G roles={T}><P.TeacherStudents /></G>} />
          <Route path="my-schools" element={<G roles={T}><P.MySchools /></G>} />

          {/* management shared by teacher / content manager / admin */}
          <Route path="manage/exams" element={<G roles={MAKERS}><P.ManageExams /></G>} />
          <Route path="manage/exams/attempt/:attemptId" element={<G roles={MAKERS}><P.AttemptReview /></G>} />
          <Route path="manage/exams/:id" element={<G roles={MAKERS}><P.ExamManage /></G>} />
          <Route path="manage/resources" element={<G roles={MAKERS}><P.ManageResources /></G>} />
          <Route path="manage/structure" element={<G roles={MAKERS}><P.Structure /></G>} />
          <Route path="manage/scholarships" element={<G roles={STAFF}><P.ManageScholarships /></G>} />
          <Route path="manage/announcements" element={<G roles={STAFF}><P.ManageAnnouncements /></G>} />

          {/* school */}
          <Route path="school" element={<G roles={['school', 'admin', 'super_admin']}><P.SchoolProfile /></G>} />
          <Route path="school/teachers" element={<G roles={['school']}><P.SchoolMembers role="teacher" /></G>} />
          <Route path="school/students" element={<G roles={['school']}><P.SchoolMembers role="student" /></G>} />
          <Route path="school/report" element={<G roles={['school']}><P.SchoolReport /></G>} />

          {/* admin */}
          <Route path="admin/users" element={<G roles={ADM}><P.AdminUsers /></G>} />
          <Route path="admin/schools" element={<G roles={ADM}><P.AdminSchools /></G>} />
          <Route path="admin/courses" element={<G roles={STAFF}><P.AdminCourses /></G>} />
          <Route path="admin/contacts" element={<G roles={ADM}><P.AdminContacts /></G>} />
          <Route path="admin/audit-logs" element={<G roles={ADM}><P.AdminAudit /></G>} />
          <Route path="admin/notifications" element={<G roles={ADM}><P.AdminNotify /></G>} />
          <Route path="superadmin/admins" element={<G roles={['super_admin']}><P.SuperAdmins /></G>} />
          <Route path="admin/settings" element={<G roles={ADM}><P.AdminSettings /></G>} />

          <Route path="*" element={<P.NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
