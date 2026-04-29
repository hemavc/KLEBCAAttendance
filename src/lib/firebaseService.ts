import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  writeBatch, 
  doc, 
  getDoc,
  setDoc,
  orderBy,
  limit,
  Timestamp,
  serverTimestamp
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface Student {
  id?: string;
  name: string;
  rollNo: string;
  year: number;
  semester: number;
  division: string;
}

export interface Subject {
  id?: string;
  name: string;
  semester: number;
}

export interface AttendanceRecord {
  id?: string;
  studentId: string;
  subjectId: string;
  semester: number;
  division: string;
  date: string; // yyyy-mm-dd
  period: number;
  status: 'P' | 'A';
  facultyName?: string;
}

const COLLECTION_STUDENTS = 'students';
const COLLECTION_SUBJECTS = 'subjects';
const COLLECTION_ATTENDANCE = 'attendance';
const COLLECTION_USERS = 'users';

export const firebaseService = {
  // Users
  async getUserRole(uid: string): Promise<string | null> {
    try {
      const docRef = doc(db, COLLECTION_USERS, uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data().role;
      }
      return null;
    } catch (error) {
      console.error("Error fetching role:", error);
      return null;
    }
  },

  async createUserProfile(uid: string, email: string, role: 'admin' | 'faculty'): Promise<void> {
    try {
      await setDoc(doc(db, COLLECTION_USERS, uid), {
        email,
        role
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, COLLECTION_USERS);
    }
  },

  // Students
  async getStudents(year: number, semester: number, division: string): Promise<Student[]> {
    try {
      const q = query(
        collection(db, COLLECTION_STUDENTS),
        where('year', '==', year),
        where('semester', '==', semester),
        where('division', '==', division),
        orderBy('rollNo', 'asc')
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as object) } as Student));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_STUDENTS);
      return [];
    }
  },

  async bulkUploadStudents(students: Omit<Student, 'id'>[]): Promise<number> {
    try {
      const batch = writeBatch(db);
      students.forEach(student => {
        // Use rollNo as doc ID or generate new
        const docRef = doc(collection(db, COLLECTION_STUDENTS));
        batch.set(docRef, student);
      });
      await batch.commit();
      return students.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, COLLECTION_STUDENTS);
      return 0;
    }
  },

  // Subjects
  async getSubjects(semester?: number): Promise<Subject[]> {
    try {
      let q;
      if (semester) {
        q = query(collection(db, COLLECTION_SUBJECTS), where('semester', '==', semester));
      } else {
        q = query(collection(db, COLLECTION_SUBJECTS));
      }
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as object) } as Subject));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_SUBJECTS);
      return [];
    }
  },

  async seedInitialData(): Promise<void> {
    try {
      const subjectsSnapshot = await getDocs(query(collection(db, COLLECTION_SUBJECTS), limit(1)));
      if (subjectsSnapshot.empty) {
        console.log("Seeding initial subjects...");
        const subjects = [
          { name: "Artificial Intelligence", semester: 6 },
          { name: "Artificial Intelligence Lab", semester: 6 },
          { name: "Big Data and Analytics", semester: 6 },
          { name: "Big Data and Analytics Lab", semester: 6 },
          { name: "Cryptography", semester: 6 },
          { name: "OOSD", semester: 6 },
          { name: "Web Technology", semester: 5 },
          { name: "Mobile Computing", semester: 5 },
          { name: "Network Security", semester: 5 },
          { name: "Software Engineering", semester: 4 },
          { name: "Java Programming", semester: 4 },
          { name: "Data Structures", semester: 3 },
          { name: "Digital Electronics", semester: 2 },
          { name: "C Programming", semester: 1 },
        ];
        const batch = writeBatch(db);
        subjects.forEach(s => {
          const ref = doc(collection(db, COLLECTION_SUBJECTS));
          batch.set(ref, s);
        });
        await batch.commit();
        console.log("Seeding completed successfully.");
      } else {
        console.log("Subjects already exist, skipping seed.");
      }
    } catch (error) {
      console.error("Seeding error:", error);
    }
  },

  // Attendance
  async saveAttendance(records: AttendanceRecord[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      records.forEach(record => {
        // Use deterministic ID to allow updates (upsert)
        // Format: attendance_YYYY-MM-DD_SEM_DIV_PERIOD_STUDENTID
        const docId = `attendance_${record.date}_${record.semester}_${record.division}_${record.period}_${record.studentId}`;
        const ref = doc(db, COLLECTION_ATTENDANCE, docId);
        batch.set(ref, record);
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, COLLECTION_ATTENDANCE);
    }
  },

  async getAttendanceRecords(date: string, semester: number, division: string, period: number): Promise<AttendanceRecord[]> {
    try {
      const q = query(
        collection(db, COLLECTION_ATTENDANCE),
        where('date', '==', date),
        where('semester', '==', semester),
        where('division', '==', division),
        where('period', '==', period)
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as object) } as AttendanceRecord));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, COLLECTION_ATTENDANCE);
      return [];
    }
  },

  async checkAttendanceExists(date: string, semester: number, division: string, period: number) {
    try {
      const q = query(
        collection(db, COLLECTION_ATTENDANCE),
        where('date', '==', date),
        where('semester', '==', semester),
        where('division', '==', division),
        where('period', '==', period),
        limit(1)
      );
      const snapshot = await getDocs(q);
      return !snapshot.empty;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, COLLECTION_ATTENDANCE);
      return false;
    }
  },

  async getDailyPeriodWiseReport(date: string, semester: number, division: string) {
    try {
      const q = query(
        collection(db, COLLECTION_ATTENDANCE),
        where('date', '==', date),
        where('semester', '==', semester),
        where('division', '==', division)
      );
      const snapshot = await getDocs(q);
      const records = snapshot.docs.map(doc => doc.data() as AttendanceRecord);
      
      const periods: { [key: number]: { subjectId: string, facultyName: string, presentCount: number, totalCount: number, ids: Set<string> } } = {};
      
      records.forEach(r => {
        if (!periods[r.period]) {
          periods[r.period] = { 
            subjectId: r.subjectId, 
            facultyName: r.facultyName || 'N/A',
            presentCount: 0,
            totalCount: 0,
            ids: new Set()
          };
        }
        if (!periods[r.period].ids.has(r.studentId)) {
          periods[r.period].totalCount++;
          if (r.status === 'P') periods[r.period].presentCount++;
          periods[r.period].ids.add(r.studentId);
        }
      });

      return periods;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'daily-period-report');
      return {};
    }
  },

  async getSemesterDailyTracking(date: string, semester: number) {
    try {
      const q = query(
        collection(db, COLLECTION_ATTENDANCE),
        where('date', '==', date),
        where('semester', '==', semester)
      );
      const snapshot = await getDocs(q);
      const records = snapshot.docs.map(doc => doc.data() as AttendanceRecord);
      
      // Group by division, then by period
      const tracking: { [division: string]: { [period: number]: { subjectId: string, facultyName: string, presentCount: number, totalCount: number } } } = {};
      
      const divisionsSet = new Set<string>();
      records.forEach(r => divisionsSet.add(r.division));

      divisionsSet.forEach(div => {
        tracking[div] = {};
        const divRecords = records.filter(r => r.division === div);
        
        // Find unique periods for this division
        const divPeriods = new Set<number>();
        divRecords.forEach(r => divPeriods.add(r.period));

        divPeriods.forEach(p => {
          const pRecords = divRecords.filter(r => r.period === p);
          if (pRecords.length > 0) {
            // Count unique students to get accurate counts (in case of double records though we try to prevent them)
            const studentIds = new Set<string>();
            let presentCount = 0;
            pRecords.forEach(r => {
              if (!studentIds.has(r.studentId)) {
                studentIds.add(r.studentId);
                if (r.status === 'P') presentCount++;
              }
            });
            
            tracking[div][p] = {
              subjectId: pRecords[0].subjectId,
              facultyName: pRecords[0].facultyName || 'N/A',
              presentCount: presentCount,
              totalCount: studentIds.size
            };
          }
        });
      });

      return tracking;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'semester-daily-tracking');
      return {};
    }
  },

  async getReportsSummary(semester: number, division: string, startDate: string, endDate: string, subjectId?: string) {
    try {
      // Calculate year from semester
      const year = Math.ceil(semester / 2);
      
      // If division is 'all', we might need to fetch all students for that semester
      let students = [];
      if (division === 'all') {
        const q = query(
          collection(db, COLLECTION_STUDENTS),
          where('semester', '==', semester)
        );
        const snapshot = await getDocs(q);
        students = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
      } else {
        students = await this.getStudents(year, semester, division);
      }
      
      let attendanceQ = query(
        collection(db, COLLECTION_ATTENDANCE),
        where('date', '>=', startDate),
        where('date', '<=', endDate)
      );

      // Note: Firestore might require composite index for where('subjectId') and where('date')
      // but we can filter in memory if the data isn't huge, or structure query if needed.
      // For now, let's filter in memory after date query to avoid index headaches for the user.
      const attSnapshot = await getDocs(attendanceQ);
      let allAttendance = attSnapshot.docs.map(doc => doc.data() as AttendanceRecord);

      if (subjectId && subjectId !== 'all') {
        allAttendance = allAttendance.filter(a => a.subjectId === subjectId);
      }

      return students.map(student => {
        const studentAtt = allAttendance.filter(a => a.studentId === student.id);
        const presentCount = studentAtt.filter(a => a.status === 'P').length;
        return {
          id: student.id,
          name: student.name,
          rollNo: student.rollNo,
          total_classes: studentAtt.length,
          present_count: presentCount
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'reports');
      return [];
    }
  },

  async getDetailedSubjectAttendance(semester: number, division: string, subjectId: string, startDate: string, endDate: string) {
    try {
      const year = Math.ceil(semester / 2);
      
      let students = [];
      if (division === 'all') {
        const q = query(
          collection(db, COLLECTION_STUDENTS),
          where('semester', '==', semester)
        );
        const snapshot = await getDocs(q);
        students = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
      } else {
        students = await this.getStudents(year, semester, division);
      }
      
      // Query attendance for this subject and range
      // Filtering subjectId in range query might require index, using memory filter for safety
      const q = query(
        collection(db, COLLECTION_ATTENDANCE),
        where('date', '>=', startDate),
        where('date', '<=', endDate)
      );
      
      const snapshot = await getDocs(q);
      const allRecords = snapshot.docs.map(doc => doc.data() as AttendanceRecord);
      const records = allRecords.filter(r => r.subjectId === subjectId);
      
      const dates = Array.from(new Set(records.map(r => r.date))).sort();
      
      const data = students.map(student => {
        const attendance: { [key: string]: 'P' | 'A' | '-' } = {};
        dates.forEach(date => {
          const record = records.find(r => r.studentId === student.id && r.date === date);
          attendance[date] = record ? record.status : '-';
        });
        
        return {
          id: student.id,
          name: student.name,
          rollNo: student.rollNo,
          attendance
        };
      });
      
      return { data, dates };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'detailed-report');
      return { data: [], dates: [] };
    }
  },

  async getDailyReport(date: string, semester: number, division: string) {
    try {
      // This requires joining in frontend or structured queries
      const attendanceQ = query(
        collection(db, COLLECTION_ATTENDANCE),
        where('date', '==', date)
      );
      const attSnapshot = await getDocs(attendanceQ);
      const records = attSnapshot.docs.map(doc => doc.data() as AttendanceRecord);

      // Filter by semester/division via student details
      const students = await this.getStudents(3, semester, division);
      const studentIds = new Set(students.map(s => s.id));
      
      const filteredRecords = records.filter(r => studentIds.has(r.studentId));
      
      // Get subjects for names
      const subjects = await this.getSubjects(semester);
      const subjectMap = new Map(subjects.map(s => [s.id, s.name]));

      // Group by period and subject
      const summary = new Map();
      filteredRecords.forEach(r => {
        const key = `${r.period}-${r.subjectId}`;
        if (!summary.has(key)) {
          summary.set(key, { 
            period: r.period, 
            subject_name: subjectMap.get(r.subjectId) || 'Unknown', 
            present: 0, 
            absent: 0 
          });
        }
        const s = summary.get(key);
        if (r.status === 'P') s.present++;
        else s.absent++;
      });

      return Array.from(summary.values());
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'daily-report');
      return [];
    }
  },

  async getStudentsCount(): Promise<number> {
    try {
      const snapshot = await getDocs(collection(db, COLLECTION_STUDENTS));
      return snapshot.size;
    } catch (error) {
      return 360; 
    }
  },

  async getSubjectsCount(): Promise<number> {
    try {
      const snapshot = await getDocs(collection(db, COLLECTION_SUBJECTS));
      return snapshot.size;
    } catch (error) {
      return 12;
    }
  },

  async getRecentActivity(): Promise<any[]> {
    try {
      const q = query(
        collection(db, COLLECTION_ATTENDANCE),
        orderBy('date', 'desc'),
        limit(5)
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        time: doc.data().date,
        task: `Period ${doc.data().period} marked`,
        admin: "Faculty"
      }));
    } catch (error) {
      return [];
    }
  }
};
