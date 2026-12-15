import { useCallback, useEffect, useState } from 'react';
import {
  clearToken,
  fetchDevices,
  fetchLocations,
  fetchMe,
  fetchRecyclers,
  fetchStudents,
  fetchVolunteers,
  getToken,
} from './api';
import AuthModal from './components/AuthModal';
import Footer from './components/Footer';
import HeroSection from './components/HeroSection';
import Navbar from './components/Navbar';
import RecyclerCertifyWorkspace from './components/RecyclerCertifyWorkspace';
import ScrollStages3D from './components/ScrollStages3D';
import StudentInspectWorkspace from './components/StudentInspectWorkspace';
import VolunteerWorkspace from './components/VolunteerWorkspace';

const SECTION_DOM_IDS = {
  overview: 'overview-section',
  student: 'student-section',
  volunteer: 'volunteer-section',
  recycler: 'recycler-section',
};

export default function App() {
  const [currentPage, setCurrentPage] = useState('overview');
  const [authRole, setAuthRole] = useState(
    () => window.localStorage.getItem('ereclaim_role') || 'student'
  );
  const [activeStudentEmail, setActiveStudentEmail] = useState(
    () => window.localStorage.getItem('ereclaim_student_email') || ''
  );
  const [activeVolunteerEmail, setActiveVolunteerEmail] = useState(
    () => window.localStorage.getItem('ereclaim_volunteer_email') || ''
  );
  const [sessionUser, setSessionUser] = useState(() => {
    try {
      const raw = window.localStorage.getItem('ereclaim_session_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [locations, setLocations] = useState([]);
  const [students, setStudents] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [syncVersion, setSyncVersion] = useState(0);
  const [bootLoading, setBootLoading] = useState(true);
  const [stats, setStats] = useState({
    locationsCount: 0,
    activeVolunteersCount: 0,
    activeRecyclersCount: 0,
    totalRecyclersCount: 0,
    devicesCount: 0,
  });

  const loadGlobals = useCallback(async () => {
    try {
      const [locRes, studRes, volRes, recRes, devRes] = await Promise.all([
        fetchLocations().catch(() => ({ locations: [] })),
        fetchStudents().catch(() => []),
        fetchVolunteers().catch(() => ({ volunteers: [] })),
        fetchRecyclers().catch(() => ({ recyclers: [] })),
        fetchDevices().catch(() => []),
      ]);

      const locs = locRes.locations || [];
      const studs = Array.isArray(studRes) ? studRes : [];
      const vols = volRes.volunteers || [];
      const recs = recRes.recyclers || [];

      setLocations(locs);
      setStudents(studs);
      setVolunteers(vols);

      if (studs.length > 0 && !studs.some((s) => s.email === activeStudentEmail)) {
        setActiveStudentEmail(studs[0].email);
      }
      if (vols.length > 0 && !vols.some((v) => v.email === activeVolunteerEmail)) {
        setActiveVolunteerEmail(vols[0].email);
      }

      setStats({
        locationsCount: locs.length,
        activeVolunteersCount: vols.filter((v) => v.is_active).length,
        activeRecyclersCount: recs.filter((r) => r.status === 'active').length,
        totalRecyclersCount: recs.length,
        devicesCount: Array.isArray(devRes) ? devRes.length : 0,
      });
    } finally {
      setBootLoading(false);
    }
  }, [activeStudentEmail, activeVolunteerEmail]);

  useEffect(() => {
    loadGlobals();
  }, [loadGlobals]);

  // Restore and validate the saved session token on first load
  useEffect(() => {
    if (!getToken()) return;
    fetchMe()
      .then((user) => {
        setSessionUser(user);
        window.localStorage.setItem('ereclaim_session_user', JSON.stringify(user));
      })
      .catch(() => {
        clearToken();
        window.localStorage.removeItem('ereclaim_session_user');
        setSessionUser(null);
      });
  }, []);

  // Automatically highlight active navbar tab while scrolling continuously
  useEffect(() => {
    const onScroll = () => {
      const probe = window.scrollY + 180;
      const recyclerEl = document.getElementById(SECTION_DOM_IDS.recycler);
      const volunteerEl = document.getElementById(SECTION_DOM_IDS.volunteer);
      const studentEl = document.getElementById(SECTION_DOM_IDS.student);

      if (recyclerEl && probe >= recyclerEl.offsetTop) {
        setCurrentPage('recycler');
      } else if (volunteerEl && probe >= volunteerEl.offsetTop) {
        setCurrentPage('volunteer');
      } else if (studentEl && probe >= studentEl.offsetTop) {
        setCurrentPage('student');
      } else {
        setCurrentPage('overview');
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSelectPage = (pageId) => {
    setCurrentPage(pageId);
    if (pageId === 'student' || pageId === 'volunteer') {
      setAuthRole(pageId);
      window.localStorage.setItem('ereclaim_role', pageId);
    }
    const domId = SECTION_DOM_IDS[pageId] || SECTION_DOM_IDS.overview;
    const el = document.getElementById(domId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAuthenticated = async (role, profile) => {
    setSessionUser(profile);
    window.localStorage.setItem('ereclaim_session_user', JSON.stringify(profile));
    await loadGlobals();
    if (role === 'student') {
      setActiveStudentEmail(profile.email);
      setAuthRole('student');
      window.localStorage.setItem('ereclaim_student_email', profile.email);
      window.localStorage.setItem('ereclaim_role', 'student');
      handleSelectPage('student');
    } else if (role === 'volunteer') {
      setActiveVolunteerEmail(profile.email);
      setAuthRole('volunteer');
      window.localStorage.setItem('ereclaim_volunteer_email', profile.email);
      window.localStorage.setItem('ereclaim_role', 'volunteer');
      handleSelectPage('volunteer');
    } else {
      setAuthRole('recycler');
      window.localStorage.setItem('ereclaim_role', 'recycler');
      handleSelectPage('recycler');
    }
  };

  const handleSignOut = () => {
    clearToken();
    window.localStorage.removeItem('ereclaim_session_user');
    setSessionUser(null);
  };

  const activeStudent =
    students.find((s) => s.email === activeStudentEmail) ||
    (sessionUser?.role === 'student' ? sessionUser : null) ||
    students[0] || { name: 'Guest Student', email: '' };

  const activeVolunteer =
    volunteers.find((v) => v.email === activeVolunteerEmail) ||
    (sessionUser?.role === 'volunteer' ? sessionUser : null) ||
    volunteers[0] || {
      id: 0,
      name: 'Guest Volunteer',
      email: '',
      is_active: false,
    };

  const activeUser = authRole === 'volunteer' ? activeVolunteer : activeStudent;

  return (
    <div className="flex min-h-screen flex-col bg-bone text-forest">
      <Navbar
        currentPage={currentPage}
        onSelectPage={handleSelectPage}
        authRole={authRole}
        activeUser={activeUser}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        isSignedIn={!!sessionUser}
        signedInUser={sessionUser}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        <div id={SECTION_DOM_IDS.overview}>
          <HeroSection
            stats={stats}
            loading={bootLoading}
            onSelectPage={handleSelectPage}
          />
          <ScrollStages3D onSelectPage={handleSelectPage} />
        </div>

        <section id={SECTION_DOM_IDS.student}>
          <StudentInspectWorkspace
            locations={locations}
            students={students}
            activeStudent={activeStudent}
            sessionUser={sessionUser}
            syncVersion={syncVersion}
            onSelectStudentEmail={(email) => {
              setActiveStudentEmail(email);
              window.localStorage.setItem('ereclaim_student_email', email);
            }}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onDeviceUpdated={() => {
              setSyncVersion((v) => v + 1);
              loadGlobals();
            }}
          />
        </section>

        <section id={SECTION_DOM_IDS.volunteer}>
          <VolunteerWorkspace
            locations={locations}
            volunteers={volunteers}
            activeVolunteer={activeVolunteer}
            sessionUser={sessionUser}
            syncVersion={syncVersion}
            onSelectVolunteerEmail={(email) => {
              setActiveVolunteerEmail(email);
              window.localStorage.setItem('ereclaim_volunteer_email', email);
            }}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onRefreshGlobals={() => {
              setSyncVersion((v) => v + 1);
              loadGlobals();
            }}
          />
        </section>

        <section id={SECTION_DOM_IDS.recycler}>
          <RecyclerCertifyWorkspace
            syncVersion={syncVersion}
            sessionUser={sessionUser}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onDeviceUpdated={() => {
              setSyncVersion((v) => v + 1);
              loadGlobals();
            }}
          />
        </section>
      </main>

      <Footer onSelectPage={handleSelectPage} />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        students={students}
        volunteers={volunteers}
        locations={locations}
        activeStudentEmail={activeStudent.email}
        activeVolunteerEmail={activeVolunteer.email}
        sessionEmail={sessionUser?.email || ''}
        initialRole={authRole}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
