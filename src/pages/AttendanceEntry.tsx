import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { CalendarIcon, CheckCircle2, XCircle, Save, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { firebaseService } from '../lib/firebaseService';

export default function AttendanceEntry() {
  const [date, setDate] = useState<Date>(new Date());
  const [semester, setSemester] = useState<string>("6");
  const [division, setDivision] = useState<string>("A1");
  const [subjectId, setSubjectId] = useState<string>("");
  const [period, setPeriod] = useState<string>("1");
  const [facultyName, setFacultyName] = useState<string>("");
  
  const [students, setStudents] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' | 'warning' } | null>(null);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  useEffect(() => {
    // Reset editing state when session parameters change
    setIsEditing(false);
    setStudents([]);
    setAttendance({});
  }, [date, semester, division, period, subjectId]);

  useEffect(() => {
    const fetchSubjects = async () => {
      setSubjectId("");
      const data = await firebaseService.getSubjects(parseInt(semester));
      setSubjects(data);
      if (data.length > 0) {
        setSubjectId(data[0].id!);
      }
    };
    fetchSubjects();
  }, [semester]);

  const fetchStudents = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const year = Math.ceil(parseInt(semester) / 2);
      const formattedDate = format(date, 'yyyy-MM-dd');
      const periodNum = parseInt(period);

      // Fetch students and existing attendance in parallel
      const [studentData, existingRecords] = await Promise.all([
        firebaseService.getStudents(year, parseInt(semester), division),
        firebaseService.getAttendanceRecords(formattedDate, parseInt(semester), division, periodNum)
      ]);

      setStudents(studentData);
      
      if (existingRecords.length > 0) {
        // Populating existing attendance
        const recordedAttendance: Record<string, string> = {};
        existingRecords.forEach(r => recordedAttendance[r.studentId] = r.status);
        
        // Handle students who might not have records yet (new students)
        studentData.forEach(s => {
          if (!recordedAttendance[s.id!]) {
            recordedAttendance[s.id!] = 'P';
          }
        });

        setAttendance(recordedAttendance);
        setIsEditing(true);
        // Set faculty name if available in records
        if (existingRecords[0].facultyName) {
          setFacultyName(existingRecords[0].facultyName);
        }
        setMessage({ text: "Existing records found for this session. You can now update them.", type: 'warning' });
      } else {
        // Initialize all as Present for new session
        const initialAttendance: Record<string, string> = {};
        studentData.forEach((s: any) => initialAttendance[s.id] = 'P');
        setAttendance(initialAttendance);
        setIsEditing(false);
      }
    } catch (err) {
      console.error(err);
      setMessage({ text: "Failed to fetch student list. Please try again.", type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (studentId: string, status: string) => {
    setAttendance(prev => ({ ...prev, [studentId]: status }));
  };

  const handleBulkStatus = (status: string) => {
    const newAttendance: Record<string, string> = {};
    students.forEach(s => newAttendance[s.id] = status);
    setAttendance(newAttendance);
  };

  const submitAttendance = async () => {
    if (!subjectId) return;
    if (!facultyName.trim()) {
      setMessage({ text: "Please enter Faculty Name.", type: 'error' });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const formattedDate = format(date, 'yyyy-MM-dd');
      const periodNum = parseInt(period);

      // Prepare records
      const records = Object.entries(attendance).map(([studentId, status]) => ({
        studentId,
        subjectId,
        semester: parseInt(semester),
        division,
        date: formattedDate,
        period: periodNum,
        status: status as 'P' | 'A',
        facultyName
      }));
      
      await firebaseService.saveAttendance(records);
      setMessage({ 
        text: isEditing ? "Attendance updated successfully!" : "Attendance submitted successfully!", 
        type: 'success' 
      });
      if (!isEditing) setIsEditing(true);
    } catch (err) {
      console.error(err);
      setMessage({ text: "Failed to save attendance. Please try again.", type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const [searchTerm, setSearchTerm] = useState("");

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.rollNo.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {message && (
        <div className={cn(
          "p-4 rounded-xl border flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300",
          message.type === 'success' ? "bg-green-50 border-green-100 text-green-700" :
          message.type === 'warning' ? "bg-amber-50 border-amber-100 text-amber-700" :
          "bg-red-50 border-red-100 text-red-700"
        )}>
          {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
          <p className="font-bold text-sm tracking-tight">{message.text}</p>
        </div>
      )}

      <Card className="border-0 shadow-sm bg-indigo-50/50">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Date</label>
              <Popover>
                <PopoverTrigger className={cn(buttonVariants({ variant: "outline" }), "w-full justify-start text-left font-normal bg-white", !date && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "PPP") : <span>Pick a date</span>}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} initialFocus />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Semester</label>
              <Select value={semester} onValueChange={setSemester}>
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select Semester" />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6].map(s => (
                    <SelectItem key={s} value={s.toString()}>Semester {s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Division</label>
              <Select value={division} onValueChange={setDivision}>
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select Division" />
                </SelectTrigger>
                <SelectContent>
                  {["A1", "A2", "A3", "A4", "A5", "A6"].map(d => (
                    <SelectItem key={d} value={d}>{d} Division</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2" key={`subject-select-wrapper-${semester}-${subjects.length}`}>
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Subject</label>
              <Select 
                value={subjectId} 
                onValueChange={setSubjectId}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder={subjects.length > 0 ? "Select Subject" : "Loading..."}>
                    {subjects.find(s => s.id === subjectId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {subjects.length > 0 ? (
                    subjects.map(s => (
                      <SelectItem key={s.id} value={s.id!}>
                        {s.name}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>
                      No subjects found for this semester
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Period</label>
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select Period" />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4].map(p => (
                    <SelectItem key={p} value={p.toString()}>Period {p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Faculty Name</label>
              <input 
                type="text"
                placeholder="Enter Faculty Name"
                value={facultyName}
                onChange={(e) => setFacultyName(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 h-10"
              />
            </div>
          </div>
          
          <div className="mt-6 flex justify-end">
            <Button onClick={fetchStudents} disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Fetch Student List
            </Button>
          </div>
        </CardContent>
      </Card>

      {students.length > 0 && (
        <Card className="border-0 shadow-lg overflow-hidden">
          <CardHeader className="bg-white border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg">Student Attendance List</CardTitle>
              <CardDescription>BCA Semester {semester} - Div {division}</CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search student..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-3 pr-8 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-48"
                />
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="text-green-600 border-green-200 hover:bg-green-50" onClick={() => handleBulkStatus('P')}>
                  <CheckCircle2 className="w-4 h-4 mr-2" /> All P
                </Button>
                <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleBulkStatus('A')}>
                  <XCircle className="w-4 h-4 mr-2" /> All A
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50/50">
                  <TableHead className="w-[100px]">Roll No</TableHead>
                  <TableHead>Student Name</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student) => (
                  <TableRow key={student.id} className="hover:bg-gray-50/50 transition-colors">
                    <TableCell className="font-mono text-xs font-semibold text-gray-500">{student.rollNo}</TableCell>
                    <TableCell className="font-medium text-gray-900">{student.name}</TableCell>
                    <TableCell>
                      <div className="flex justify-center gap-4">
                        <label className="flex items-center gap-2 cursor-pointer group">
                          <input
                            type="radio"
                            name={`status-${student.id}`}
                            checked={attendance[student.id] === 'P'}
                            onChange={() => handleStatusChange(student.id, 'P')}
                            className="w-4 h-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                          />
                          <span className={cn("text-sm transition-colors", attendance[student.id] === 'P' ? "text-green-600 font-bold" : "text-gray-400")}>Present</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer group">
                          <input
                            type="radio"
                            name={`status-${student.id}`}
                            checked={attendance[student.id] === 'A'}
                            onChange={() => handleStatusChange(student.id, 'A')}
                            className="w-4 h-4 text-red-600 border-gray-300 focus:ring-indigo-500"
                          />
                          <span className={cn("text-sm transition-colors", attendance[student.id] === 'A' ? "text-red-600 font-bold" : "text-gray-400")}>Absent</span>
                        </label>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            
            <div className="p-6 border-t border-gray-100 flex justify-between items-center bg-gray-50/30">
              <p className="text-sm text-gray-500 italic font-serif">
                Summary: {Object.values(attendance).filter(s => s === 'P').length} Present, {Object.values(attendance).filter(s => s === 'A').length} Absent
              </p>
              <Button onClick={submitAttendance} disabled={saving} className="bg-black text-white hover:bg-gray-800 px-8">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {isEditing ? "Update Attendance" : "Submit Attendance"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
