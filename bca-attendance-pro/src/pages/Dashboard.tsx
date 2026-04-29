import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CalendarDays, Users, BookOpen, TrendingUp, ArrowRight, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string;
  subValue: string;
  icon: React.ReactNode;
  trend?: string;
  color: "indigo" | "green" | "amber" | "rose";
}

function StatCard({ title, value, subValue, icon, trend, color }: StatCardProps) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-600 border-indigo-100",
    green: "bg-green-50 text-green-600 border-green-100",
    amber: "bg-amber-50 text-amber-600 border-amber-100",
    rose: "bg-rose-50 text-rose-600 border-rose-100"
  };

  return (
    <Card className="border-0 shadow-sm hover:shadow-md transition-all group overflow-hidden relative">
      <div className={cn("absolute top-0 right-0 w-24 h-24 blur-3xl opacity-10 rounded-full -mr-8 -mt-8", 
        color === 'indigo' ? 'bg-indigo-600' : color === 'green' ? 'bg-green-600' : 'bg-rose-600')} />
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className={cn("p-2.5 rounded-xl border", colors[color])}>
            {icon}
          </div>
          {trend && (
            <Badge variant="outline" className="text-[10px] font-bold text-gray-400 border-gray-100">
              {trend}
            </Badge>
          )}
        </div>
        <div className="space-y-1">
          <p className="text-[10px] uppercase font-bold text-gray-400 tracking-widest">{title}</p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-3xl font-bold text-gray-900">{value}</h3>
            <span className="text-xs text-gray-500 italic font-serif">{subValue}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, Calendar } from 'lucide-react';
import StudentUpload from '../components/StudentUpload';
import { firebaseService } from '../lib/firebaseService';
import { useState, useEffect } from 'react';

export default function Dashboard({ onNavigate, isAdmin }: { onNavigate: (page: string) => void, isAdmin: boolean }) {
  const [stats, setStats] = useState({
    students: '...',
    attendance: '88%',
    subjects: '...',
    activities: [] as any[]
  });

  const [dailyReport, setDailyReport] = useState<any>({});
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [reportSem, setReportSem] = useState("6");
  const [reportDiv, setReportDiv] = useState("A1");
  const [loadingReport, setLoadingReport] = useState(false);

  const fetchDailyReport = async () => {
    if (!isAdmin) return;
    setLoadingReport(true);
    const data = await firebaseService.getDailyPeriodWiseReport(reportDate, parseInt(reportSem), reportDiv);
    setDailyReport(data);
    setLoadingReport(false);
  };

  useEffect(() => {
    fetchDailyReport();
  }, [reportDate, reportSem, reportDiv]);

  useEffect(() => {
    const fetchStats = async () => {
      const sCount = await firebaseService.getStudentsCount();
      const subCount = await firebaseService.getSubjectsCount();
      const recent = await firebaseService.getRecentActivity();
      setStats({
        students: sCount.toString(),
        attendance: '88%',
        subjects: subCount.toString(),
        activities: recent
      });
    };
    fetchStats();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 tracking-tight">Academic Overview</h2>
          <p className="text-gray-500 font-serif italic mt-1 text-lg">Welcome back, Professor. Here's today's attendance snapshot.</p>
        </div>
        <div className="flex items-center gap-4">
          {isAdmin && parseInt(stats.subjects) === 0 && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={async () => {
                await firebaseService.seedInitialData();
                const subCount = await firebaseService.getSubjectsCount();
                setStats(prev => ({ ...prev, subjects: subCount.toString() }));
              }}
              className="text-amber-600 border-amber-200 hover:bg-amber-50"
            >
              Seed Subjects
            </Button>
          )}
          {isAdmin && <StudentUpload />}
          <div className="text-sm font-medium text-gray-400 flex items-center gap-2">
            <CalendarDays className="w-4 h-4" />
            {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Total Students" 
          value={stats.students} 
          subValue="across all years" 
          icon={<Users className="w-6 h-6" />} 
          color="indigo"
        />
        <StatCard 
          title="Today's Attendance" 
          value={stats.attendance} 
          subValue="+2% from yesterday" 
          icon={<CheckCircle2 className="w-6 h-6" />} 
          color="green"
          trend="GOOD PERFORMANCE"
        />
        <StatCard 
          title="Active Subjects" 
          value={stats.subjects} 
          subValue="this semester" 
          icon={<BookOpen className="w-6 h-6" />} 
          color="amber"
          trend="ACADEMIC"
        />
        <StatCard 
          title="Shortage Risk" 
          value="14" 
          subValue="students below 75%" 
          icon={<TrendingUp className="w-6 h-6" />} 
          color="rose"
          trend="ACTION REQUIRED"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {isAdmin && (
          <Card className="border-0 shadow-sm bg-white overflow-hidden">
            <CardHeader className="bg-gray-50/50 border-b border-gray-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">Daily Class Tracking</CardTitle>
                <CardDescription className="text-xs uppercase font-bold text-indigo-600">Period-wise engaged subjects</CardDescription>
              </div>
              <div className="flex gap-2">
                <Input 
                  type="date" 
                  value={reportDate} 
                  onChange={(e) => setReportDate(e.target.value)} 
                  className="w-32 h-8 text-xs h-9"
                />
                <Select value={reportSem} onValueChange={setReportSem}>
                  <SelectTrigger className="w-20 h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1,2,3,4,5,6].map(s => <SelectItem key={s} value={s.toString()}>S{s}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={reportDiv} onValueChange={setReportDiv}>
                  <SelectTrigger className="w-24 h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["A1", "A2", "A3", "A4", "A5", "A6"].map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50/50">
                    <TableHead className="w-16">Period</TableHead>
                    <TableHead>Faculty / Subject</TableHead>
                    <TableHead className="text-right">Attendance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[1, 2, 3, 4].map(p => {
                    const info = dailyReport[p];
                    return (
                      <TableRow key={p} className="h-16">
                        <TableCell className="font-black text-indigo-600 text-lg">#{p}</TableCell>
                        <TableCell>
                          {info ? (
                            <div className="space-y-0.5">
                              <p className="text-sm font-bold text-gray-900 line-clamp-1">{info.facultyName}</p>
                              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-mono">
                                {stats.activities.find(a => a.task.includes(`Period ${p}`))?.task || 'Regular Class'}
                              </p>
                            </div>
                          ) : (
                            <span className="text-gray-300 italic text-sm">Not engaged</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {info ? (
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-100 font-mono">
                              {info.presentCount}/{info.totalCount} ({(info.presentCount/info.totalCount * 100).toFixed(0)}%)
                            </Badge>
                          ) : (
                            <span className="text-gray-200">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        <Card className="border-0 shadow-lg bg-indigo-600 text-white overflow-hidden relative">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10" />
          <CardContent className="p-8 relative z-10 flex flex-col justify-between h-full min-h-[250px]">
            <div>
              <h3 className="text-2xl font-bold mb-2">Mark Today's Attendance</h3>
              <p className="text-indigo-100 text-sm max-w-xs leading-relaxed">
                Streamlined interface for teachers to mark regular periods for BCA VI Semester and all other years.
              </p>
            </div>
            <Button 
              onClick={() => onNavigate('attendance')} 
              className="w-fit bg-white text-indigo-600 hover:bg-gray-100 font-bold px-6 py-6 h-auto text-lg rounded-2xl group shadow-sm"
            >
              Start Recording
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Button>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-white overflow-hidden">
          <CardHeader className="bg-gray-50/50 border-b border-gray-100">
            <CardTitle className="text-lg">Recent Activities</CardTitle>
            <CardDescription className="font-serif italic">Last 5 logs</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-gray-100">
              {stats.activities.length > 0 ? stats.activities.map((item, i) => (
                <div key={i} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                  <div className="flex gap-4 items-center">
                    <span className="text-[10px] font-mono bg-gray-100 text-gray-500 px-2 py-1 rounded">{item.time}</span>
                    <span className="text-sm font-medium text-gray-700">{item.task}</span>
                  </div>
                  <span className="text-[10px] uppercase font-bold text-gray-400">{item.admin}</span>
                </div>
              )) : (
                <div className="p-8 text-center text-gray-400 italic text-sm">No recent activity</div>
              )}
            </div>
            <div className="p-4 bg-gray-50/50 text-center">
              <Button variant="link" onClick={() => onNavigate('reports')} className="text-indigo-600 text-sm font-bold">View Full Activity Log</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
