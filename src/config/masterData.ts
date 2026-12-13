/**
 * MASTER DATA KONFIGURASI KELAS
 * ============================================================================
 * Sumber resmi daftar Sekolah, Kelas, Siswa, Guru, Mata Pelajaran, dan
 * relasi Guru-Mapel untuk Class Task Tracker — X ICP TKJ SMK Telkom Malang.
 *
 * ATURAN PENTING:
 * - Perubahan master data hanya dilakukan melalui file ini.
 * - Tidak ada menu tambah/edit/hapus siswa, guru, atau mapel di dalam UI.
 * - Identitas `studentId` diturunkan secara stabil dari nama lengkap siswa
 *   (terpisah dari `studentNumber`), sehingga perubahan urutan daftar tidak
 *   mengubah ID siswa pada Google Spreadsheet.
 * ============================================================================
 */

export interface StudentMaster {
  studentId: string;
  studentNumber: number;
  fullName: string;
  isActive: boolean;
  id: string;
  absen: number;
  name: string;
  nis?: string;
}

export interface TeacherMaster {
  id: string;
  name: string;
  isPersonal: boolean;
}

export interface SubjectMaster {
  id: string;
  code: string;
  name: string;
  instructorIds: string[];
}

export interface MasterDataConfig {
  schoolName: string;
  className: string;
  academicYear: string;
  semester: string;
  students: StudentMaster[];
  teachers: TeacherMaster[];
  teachingRoles: TeacherMaster[];
  subjects: SubjectMaster[];
}

export function normalizeStudentName(fullName: string): string {
  return fullName
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

function buildStableStudentId(fullName: string): string {
  const slug = normalizeStudentName(fullName)
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `STD-${slug}`;
}

function createStudent(studentNumber: number, fullName: string, isActive = true): StudentMaster {
  const cleanName = normalizeStudentName(fullName);
  const studentId = buildStableStudentId(cleanName);
  return {
    studentId,
    studentNumber,
    fullName: cleanName,
    isActive,
    id: studentId,
    absen: studentNumber,
    name: cleanName,
  };
}

const OFFICIAL_STUDENT_ROSTER: readonly string[] = [
  'ABIMANYU PUTRA PRIANDANA',
  'ACHMAD YANUAR FAIRUZZI',
  'AHMAD YUSUF MAULANA',
  'AISYAHRAINA ZALUF FIRDAUSY',
  'ALANA MAHIRA HADI',
  'BALAKOSHA WAHYA PIRATHA',
  'CHRISTOPHER ADRIAN',
  'DYKSA ARTHA DEVASYA',
  'EL JALALUDDIN RUMI',
  'FAHMI MAULANA FIRDAUS',
  'JAVIER RADITHYA ALVRIYANTO',
  'JYO GHADI SUTALAKSONO',
  'KEANU AZKA EVANO',
  'MOHAMMAD AZZAM ABYNOVIC HIDAYAT',
  'MOHAMMAD BARRA REFFAYA SUSANTO',
  'MUCHAMMAD YUSUF IBRAHIM FIRDAUS',
  'MUHAMMAD DIAZ AL-HAIDAR',
  'MUHAMMAD GHATHFAN RAVIANSYAH',
  'MUHAMMAD SALMAN AL FARIZI',
  'NADA ARRAZZAQU PUTRI PUSPITA DARMAWAN',
  'RASHDAN GHIFFARY ALTAIR',
  'RIZAL JIDAN AL HAFIDZ',
  'SITI AMALIYAH HASANAH',
  'STEFANIA ANDREA SINGGIH',
  'WILLIE SETIA BHAGASKARA',
  'XAVIER VERRILL ABDILLAH HERMAWANSYAH',
];

const PERSONAL_TEACHERS: TeacherMaster[] = [
  { id: 'TCH-YANIKO', name: 'YANIKO DIMAS YOGO PRASETYO', isPersonal: true },
  { id: 'TCH-TITO', name: 'TITO TRI PRABOWO', isPersonal: true },
  { id: 'TCH-DIAUR', name: 'DIAUR RAHMAN', isPersonal: true },
  { id: 'TCH-CHUSNUL', name: 'SRI CHUSNUL HANIYAH', isPersonal: true },
  { id: 'TCH-GUNTUR', name: 'GUNTUR ADI PUTRA', isPersonal: true },
  { id: 'TCH-KUSNI', name: 'MUH. KUSNI MUBAROK, M.Pd.', isPersonal: true },
  { id: 'TCH-LAILI', name: 'LAILI ENDAR ROHMAH, M.Pd.', isPersonal: true },
  { id: 'TCH-MUNIF', name: 'MOHAMAD MUNIF', isPersonal: true },
  { id: 'TCH-RAHARDIYAN', name: 'RAHARDIYAN ANDZIKRIADI', isPersonal: true },
  { id: 'TCH-CATRA', name: 'EKA CATRA ANANDA GUNA SUPROBO, S.Pd.', isPersonal: true },
  { id: 'TCH-FIRMAN', name: 'FIRMAN HADI AMRULLAH Z', isPersonal: true },
  { id: 'TCH-RENDI', name: 'RENDI LUSBI ANTORO', isPersonal: true },
  { id: 'TCH-ROFIQUT', name: 'ROFIQUT THORIQ', isPersonal: true },
  { id: 'TCH-AZARIA', name: 'AZARIA CIRAYUH, S.Pd.', isPersonal: true },
  { id: 'TCH-PERWITASARI', name: 'PERWITASARI LALA DAYANTI', isPersonal: true },
];

const TEACHING_ROLES: TeacherMaster[] = [
  { id: 'ROLE-MUHAFIDZ', name: 'Muhafidz', isPersonal: false },
  { id: 'ROLE-CAREER-ADVISOR', name: 'Career Advisor', isPersonal: false },
];

const OFFICIAL_SUBJECTS: SubjectMaster[] = [
  {
    id: 'SUB-DTJKT',
    code: 'DTJKT',
    name: 'Dasar-Dasar Teknik Jaringan Komputer dan Telekomunikasi',
    instructorIds: ['TCH-YANIKO', 'TCH-TITO'],
  },
  {
    id: 'SUB-IPAS',
    code: 'IPAS',
    name: 'Projek Ilmu Pengetahuan Alam dan Sosial',
    instructorIds: ['TCH-DIAUR', 'TCH-CHUSNUL'],
  },
  {
    id: 'SUB-TAHFIDZ',
    code: 'TAHFIDZ',
    name: 'Tahfidz X',
    instructorIds: ['ROLE-MUHAFIDZ'],
  },
  {
    id: 'SUB-SEJ',
    code: 'SEJ',
    name: 'Sejarah',
    instructorIds: ['TCH-GUNTUR'],
  },
  {
    id: 'SUB-CA',
    code: 'CA',
    name: 'Pendampingan CA',
    instructorIds: ['ROLE-CAREER-ADVISOR'],
  },
  {
    id: 'SUB-ESP',
    code: 'ESP',
    name: 'ESP',
    instructorIds: ['TCH-KUSNI'],
  },
  {
    id: 'SUB-PP',
    code: 'PP',
    name: 'Pendidikan Pancasila',
    instructorIds: ['TCH-LAILI'],
  },
  {
    id: 'SUB-PAI',
    code: 'PAI',
    name: 'Pendidikan Agama Islam dan Budi Pekerti',
    instructorIds: ['TCH-MUNIF'],
  },
  {
    id: 'SUB-BIND',
    code: 'BIND',
    name: 'Bahasa Indonesia',
    instructorIds: ['TCH-RAHARDIYAN'],
  },
  {
    id: 'SUB-SB',
    code: 'SB',
    name: 'Seni Budaya',
    instructorIds: ['TCH-CATRA'],
  },
  {
    id: 'SUB-INF',
    code: 'INF',
    name: 'Informatika',
    instructorIds: ['TCH-FIRMAN'],
  },
  {
    id: 'SUB-NUM',
    code: 'NUM',
    name: 'Numerasi',
    instructorIds: ['TCH-RENDI'],
  },
  {
    id: 'SUB-PJOK',
    code: 'PJOK',
    name: 'Pendidikan Jasmani, Olah Raga dan Kesehatan',
    instructorIds: ['TCH-ROFIQUT'],
  },
  {
    id: 'SUB-BING',
    code: 'BING',
    name: 'Bahasa Inggris',
    instructorIds: ['TCH-KUSNI'],
  },
  {
    id: 'SUB-KKA',
    code: 'KKA',
    name: 'Koding dan Kecerdasan Artifisial',
    instructorIds: ['TCH-YANIKO'],
  },
  {
    id: 'SUB-BJAWA',
    code: 'BJAWA',
    name: 'Muatan Lokal: Bahasa Jawa',
    instructorIds: ['TCH-AZARIA'],
  },
  {
    id: 'SUB-BK',
    code: 'BK',
    name: 'Bimbingan Konseling',
    instructorIds: ['TCH-PERWITASARI'],
  },
  {
    id: 'SUB-MTK',
    code: 'MTK',
    name: 'Matematika',
    instructorIds: ['TCH-RENDI'],
  },
];

export const MASTER_DATA: MasterDataConfig = {
  schoolName: 'SMK Telkom Malang',
  className: 'X ICP TKJ',
  academicYear: '2026/2027',
  semester: 'Gasal',
  students: OFFICIAL_STUDENT_ROSTER.map((fullName, index) =>
    createStudent(index + 1, fullName, true)
  ),
  teachers: PERSONAL_TEACHERS,
  teachingRoles: TEACHING_ROLES,
  subjects: OFFICIAL_SUBJECTS,
};

export function getActiveStudents(config: MasterDataConfig = MASTER_DATA): StudentMaster[] {
  return config.students.filter((student) => student.isActive);
}

export function getAllInstructors(config: MasterDataConfig = MASTER_DATA): TeacherMaster[] {
  return [...config.teachers, ...config.teachingRoles];
}

export function getInstructorsForSubject(
  subjectId: string,
  config: MasterDataConfig = MASTER_DATA
): TeacherMaster[] {
  const allInstructors = getAllInstructors(config);
  const subject = config.subjects.find((item) => item.id === subjectId);
  if (!subject) return allInstructors;
  const byId = new Map(allInstructors.map((inst) => [inst.id, inst]));
  return subject.instructorIds
    .map((id) => byId.get(id))
    .filter((inst): inst is TeacherMaster => Boolean(inst));
}

export function getMasterDataStatus(config: MasterDataConfig = MASTER_DATA) {
  const activeStudents = getActiveStudents(config);
  const hasStudents = activeStudents.length > 0;
  const hasTeachers = config.teachers.length > 0;
  const hasSubjects = config.subjects.length > 0;
  const isComplete = hasStudents && hasTeachers && hasSubjects;

  return {
    isComplete,
    hasStudents,
    hasTeachers,
    hasSubjects,
    studentCount: activeStudents.length,
    teacherCount: config.teachers.length,
    subjectCount: config.subjects.length,
    configPath: 'src/config/masterData.ts',
  };
}
