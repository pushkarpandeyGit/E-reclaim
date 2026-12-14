import { useCallback, useEffect, useState } from 'react';
import {
  fetchDevices,
  fetchLocations,
  fetchRecyclers,
  fetchStudents,
  fetchVolunteers,
} from './api';
import AuthModal from './components/AuthModal';
import Footer from './components/Footer';
import HeroSection from './components/HeroSection';
import Navbar from './components/Navbar';
import ScrollStages3D from './components/ScrollStages3D';
import StudentInspectWorkspace from './components/StudentInspectWorkspace';
import VolunteerWorkspace from './components/VolunteerWorkspace';

const SECTION_DOM_IDS = {
  overview: 'overview-section',
  student: 'student-section',
  volunteer: 'volunteer-section',
};

export default function App() {
  const [currentPage, setCurrentPage] = useState('overview');
  const [authRole, setAuthRole] = useState(
    () => window.localStorage.getItem('ereclaim_role') || 'student'
  );
  const [activeStudentEmail, setActiveStudentEmail] = useState(
    () => window.localStorage.getItem('ereclaim_student_email') || 'aarav@campus.edu'
  );
  const [activeVolunteerEmail, setActiveVolunteerEmail] = useState(
    () => window.localStorage.getItem('ereclaim_volunteer_email') || 'priya.vol@campus.edu'
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [locations, setLocations] = useState([]);
  const [students, setStudents] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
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

  // Automatically highlight active navbar tab while scrolling continuously
  useEffect(() => {
    const onScroll = () => {
      const probe = window.scrollY + 180;
      const volunteerEl = document.getElementById(SECTION_DOM_IDS.volunteer);
      const studentEl = document.getElementById(SECTION_DOM_IDS.student);

      if (volunteerEl && probe >= volunteerEl.offsetTop) {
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
    await loadGlobals();
    if (role === 'student') {
      setActiveStudentEmail(profile.email);
      setAuthRole('student');
      window.localStorage.setItem('ereclaim_student_email', profile.email);
      window.localStorage.setItem('ereclaim_role', 'student');
      handleSelectPage('student');
    } else {
      setActiveVolunteerEmail(profile.email);
      setAuthRole('volunteer');
      window.localStorage.setItem('ereclaim_volunteer_email', profile.email);
      window.localStorage.setItem('ereclaim_role', 'volunteer');
      handleSelectPage('volunteer');
    }
  };

  const activeStudent =
    students.find((s) => s.email === activeStudentEmail) ||
    students[0] || { name: 'Aarav Sharma', email: 'aarav@campus.edu' };

  const activeVolunteer =
    volunteers.find((v) => v.email === activeVolunteerEmail) ||
    volunteers[0] || {
      id: 3,
      name: 'Priya Menon',
      email: 'priya.vol@campus.edu',
      is_active: true,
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
            onSelectStudentEmail={(email) => {
              setActiveStudentEmail(email);
              window.localStorage.setItem('ereclaim_student_email', email);
            }}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onDeviceUpdated={loadGlobals}
          />
        </section>

        <section id={SECTION_DOM_IDS.volunteer}>
          <VolunteerWorkspace
            locations={locations}
            volunteers={volunteers}
            activeVolunteer={activeVolunteer}
            onSelectVolunteerEmail={(email) => {
              setActiveVolunteerEmail(email);
              window.localStorage.setItem('ereclaim_volunteer_email', email);
            }}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onRefreshGlobals={loadGlobals}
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
        initialRole={authRole}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
