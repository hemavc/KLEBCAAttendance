import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { FileText, Users, CheckCircle2, AlertCircle, Download, Calendar as CalendarIcon, Filter, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

import { firebaseService, Subject } from '../lib/firebaseService';
import { exportToCSV } from '../lib/exportUtils';

export default function Reports() {
  const [semester, setSemester] = useState<string>("6");
  const [division, setDivision] = useState<string>("A1");
  const [subjectId, setSubjectId] = useState<string>("all");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  
  const [isExporting, setIsExporting] = useState(false);
  
  // Default to current month or similar
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
  const lastDay = today.toISOString().split('T')[0];
  
  const [startDate, setStartDate] = useState<string>(firstDay);
  const [endDate, setEndDate] = useState<string>(lastDay);
  
  const [summary, setSummary] = useState<any[]>([]);
  const [matrixData, setMatrixData] = useState<{ data: any[], dates: string[] }>({ data: [], dates: [] });
  const [viewMode, setViewMode] = useState<'summary' | 'matrix'>('summary');
  const [loading, setLoading] = useState(false);

  const fetchSubjects = async () => {
    const data = await firebaseService.getSubjects(parseInt(semester));
    setSubjects(data);
    setSubjectId("all");
    setViewMode('summary');
  };

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const data = await firebaseService.getReportsSummary(
        parseInt(semester), 
        division, 
        startDate, 
        endDate, 
        subjectId
      );
      setSummary(data);
    } finally {
      setLoading(false);
    }
  };

  const fetchMatrix = async () => {
    if (subjectId === 'all') return;
    setLoading(true);
    try {
      const data = await firebaseService.getDetailedSubjectAttendance(
        parseInt(semester),
        division,
        subjectId,
        startDate,
        endDate
      );
      setMatrixData(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, [semester]);

  useEffect(() => {
    if (viewMode === 'summary') {
      fetchSummary();
    } else {
      fetchMatrix();
    }
  }, [semester, division, subjectId, startDate, endDate, viewMode]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const subName = subjectId === 'all' ? 'All_Subjects' : subjects.find(s => s.id === subjectId)?.name || 'Subject';
      const fileName = `Attendance_Report_Sem${semester}_Div${division}_${subName}_${startDate}_to_${endDate}`;

      if (subjectId === 'all') {
        const sheetsData = [];
        
        // Add Summary sheet
        const summaryExport = summary.map(s => ({
          'Roll No': s.rollNo,
          'Name': s.name,
          'Total Classes': s.total_classes,
          'Present': s.present_count,
          'Absent': s.total_classes - s.present_count,
          'Percentage': `${(s.total_classes > 0 ? (s.present_count / s.total_classes) * 100 : 0).toFixed(1)}%`,
          'Status': s.total_classes > 0 && (s.present_count / s.total_classes) * 100 >= 75 ? 'Eligible' : 'Shortage'
        }));
        sheetsData.push({ name: 'Summary', data: summaryExport });

        // Add sheet for each subject
        for (const sub of subjects) {
          const subMatrix = await firebaseService.getDetailedSubjectAttendance(
            parseInt(semester),
            division,
            sub.id!,
            startDate,
            endDate
          );
          
          if (subMatrix.dates.length > 0) {
            const subData = subMatrix.data.map(s => {
              const row: any = {
                'Roll No': s.rollNo,
                'Name': s.name
              };
              subMatrix.dates.forEach(date => {
                row[date] = s.attendance[date];
              });
              // summary stats
              const present = Object.values(s.attendance).filter(st => st === 'P').length;
              const total = Object.values(s.attendance).filter(st => st !== '-').length;
              row['Total'] = total;
              row['Present'] = present;
              row['Percentage'] = total > 0 ? `${((present / total) * 100).toFixed(1)}%` : '0%';
              return row;
            });
            sheetsData.push({ name: sub.name, data: subData });
          }
        }

        const { exportToExcel } = await import('../lib/exportUtils');
        exportToExcel(sheetsData, fileName);
      } else {
        // Detailed Matrix Export for single subject
        const matrix = await firebaseService.getDetailedSubjectAttendance(
          parseInt(semester),
          division,
          subjectId,
          startDate,
          endDate
        );

        const exportData = matrix.data.map(s => {
          const row: any = {
            'Roll No': s.rollNo,
            'Name': s.name
          };
          matrix.dates.forEach(date => {
            row[date] = s.attendance[date];
          });
          const present = Object.values(s.attendance).filter(st => st === 'P').length;
          const total = Object.values(s.attendance).filter(st => st !== '-').length;
          row['Total'] = total;
          row['Present'] = present;
          row['Percentage'] = total > 0 ? `${((present / total) * 100).toFixed(1)}%` : '0%';
          return row;
        });
        
        const { exportToCSV } = await import('../lib/exportUtils');
        exportToCSV(exportData, fileName);
      }
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const chartData = summary.map(s => ({
    name: s.name,
    percentage: s.total_classes > 0 ? (s.present_count / s.total_classes) * 100 : 0
  })).sort((a, b) => b.percentage - a.percentage);

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div className="space-y-4 flex-1">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Attendance Reports</h2>
              <p className="text-gray-500 font-serif italic">Analyze performance by semester, division, subject and duration</p>
            </div>

            {subjectId !== 'all' && (
              <div className="flex bg-gray-100 p-1 rounded-xl self-start">
                <button 
                  onClick={() => setViewMode('summary')}
                  className={cn(
                    "px-4 py-1.5 text-xs font-bold rounded-lg transition-all",
                    viewMode === 'summary' ? "bg-white text-indigo-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
                  )}
                >
                  Summary
                </button>
                <button 
                  onClick={() => setViewMode('matrix')}
                  className={cn(
                    "px-4 py-1.5 text-xs font-bold rounded-lg transition-all",
                    viewMode === 'matrix' ? "bg-white text-indigo-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
                  )}
                >
                  Date-wise Grid
                </button>
              </div>
            )}
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Semester</label>
              <Select value={semester} onValueChange={setSemester}>
                <SelectTrigger className="bg-gray-50 border-gray-200">
                  <SelectValue placeholder="Semester" />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6].map(s => (
                    <SelectItem key={s} value={s.toString()}>Semester {s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Division</label>
              <Select value={division} onValueChange={setDivision}>
                <SelectTrigger className="bg-gray-50 border-gray-200">
                  <SelectValue placeholder="Division" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Divisions</SelectItem>
                  {["A1", "A2", "A3", "A4", "A5", "A6"].map(d => (
                    <SelectItem key={d} value={d}>Division {d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Subject</label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger className="bg-gray-50 border-gray-200">
                  <SelectValue placeholder="All Subjects">
                    {subjectId === 'all' ? 'All Subjects' : subjects.find(s => s.id === subjectId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Subjects</SelectItem>
                  {subjects.map(s => (
                    <SelectItem key={s.id} value={s.id!}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">Start Date</label>
              <Input 
                type="date" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-gray-50 border-gray-200"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">End Date</label>
              <Input 
                type="date" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-gray-50 border-gray-200"
              />
            </div>

            <div className="flex items-end">
              <Button 
                onClick={handleExport}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
                disabled={loading || summary.length === 0 || isExporting}
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {isExporting ? 'Exporting...' : 'Export Report'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {viewMode === 'summary' ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 border-0 shadow-sm overflow-hidden bg-white">
              <CardHeader className="border-b border-gray-100 bg-gray-50/30">
                <CardTitle className="text-sm font-semibold uppercase tracking-wider text-gray-400">Attendance Distribution</CardTitle>
                <CardDescription className="text-xs">Visual representation of student attendance percentages</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="h-[350px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                      <XAxis 
                        dataKey="name" 
                        fontSize={10} 
                        axisLine={false} 
                        tickLine={false} 
                        hide={chartData.length > 20}
                      />
                      <YAxis fontSize={10} axisLine={false} tickLine={false} domain={[0, 100]} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                        cursor={{ fill: '#F8FAFC' }}
                      />
                      <Bar dataKey="percentage" radius={[6, 6, 0, 0]} barSize={chartData.length > 30 ? 10 : 30}>
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.percentage < 75 ? '#ef4444' : '#6366f1'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                {chartData.some(d => d.percentage < 75) && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-red-500 animate-pulse" />
                    <p className="text-xs text-red-700 font-medium font-serif italic text-center">
                      Attention: {chartData.filter(d => d.percentage < 75).length} students are below the 75% attendance threshold.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm bg-white">
              <CardHeader className="border-b border-gray-100 bg-gray-50/30">
                <CardTitle className="text-sm font-semibold uppercase tracking-wider text-gray-400">Summary Statistics</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-8">
                <div className="flex items-center justify-between p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100/50">
                  <div className="space-y-1">
                    <p className="text-xs text-indigo-600 font-bold uppercase tracking-tighter">Avg Attendance</p>
                    <h3 className="text-3xl font-black text-indigo-900">
                      {chartData.length > 0 ? (chartData.reduce((acc, curr) => acc + curr.percentage, 0) / chartData.length).toFixed(1) : 0}%
                    </h3>
                  </div>
                  <div className="bg-white p-3 rounded-xl shadow-sm border border-indigo-100">
                    <FileText className="w-6 h-6 text-indigo-500" />
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-4 bg-red-50/50 rounded-2xl border border-red-100/50">
                  <div className="space-y-1">
                    <p className="text-xs text-red-600 font-bold uppercase tracking-tighter">Shortage Cases</p>
                    <h3 className="text-3xl font-black text-red-900">
                      {chartData.filter(d => d.percentage < 75).length}
                    </h3>
                  </div>
                  <div className="bg-white p-3 rounded-xl shadow-sm border border-red-100">
                    <Users className="w-6 h-6 text-red-500" />
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-gray-100">
                  <p className="text-[10px] uppercase font-bold text-gray-400 tracking-widest mb-6">Top Rankers (Attendance)</p>
                  <div className="space-y-4">
                    {chartData.slice(0, 5).map((s, idx) => (
                      <div key={idx} className="flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border",
                            idx === 0 ? "bg-amber-100 border-amber-200 text-amber-700" :
                            idx === 1 ? "bg-slate-100 border-slate-200 text-slate-600" :
                            idx === 2 ? "bg-orange-100 border-orange-200 text-orange-700" :
                            "bg-gray-50 border-gray-100 text-gray-400"
                          )}>
                            {idx + 1}
                          </div>
                          <span className="text-sm font-medium text-gray-700 group-hover:text-indigo-600 transition-colors">{s.name}</span>
                        </div>
                        <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 font-mono">{s.percentage.toFixed(0)}%</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-0 shadow-sm overflow-hidden bg-white">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50 hover:bg-gray-50 border-b border-gray-100">
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14">Roll No</TableHead>
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14">Name</TableHead>
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14">Total</TableHead>
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14">Present</TableHead>
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14">Absent</TableHead>
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14">Percentage</TableHead>
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14">Eligibility</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.length > 0 ? summary.map((s) => {
                    const perc = s.total_classes > 0 ? (s.present_count / s.total_classes) * 100 : 0;
                    return (
                      <TableRow key={s.id} className="hover:bg-gray-50/50 transition-colors">
                        <TableCell className="font-mono text-xs font-semibold text-gray-500">{s.rollNo}</TableCell>
                        <TableCell className="font-bold text-gray-700">{s.name}</TableCell>
                        <TableCell className="text-gray-600">{s.total_classes}</TableCell>
                        <TableCell className="text-indigo-600 font-medium font-mono">{s.present_count}</TableCell>
                        <TableCell className="text-rose-500 font-medium font-mono">{s.total_classes - s.present_count}</TableCell>
                        <TableCell className={cn(
                          "font-black font-mono",
                          perc < 75 ? "text-rose-600" : "text-indigo-600"
                        )}>{perc.toFixed(1)}%</TableCell>
                        <TableCell>
                          {perc >= 75 ? (
                            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none rounded-lg px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-bold">Safe</Badge>
                          ) : (
                            <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-none rounded-lg px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-bold">Shortage</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  }) : (
                    <TableRow>
                      <TableCell colSpan={7} className="h-32 text-center text-gray-400 italic font-serif">
                        No data found for the selected criteria
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="border-0 shadow-sm overflow-hidden bg-white">
          <CardHeader className="border-b border-gray-100 bg-gray-50/30">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-gray-400">Detailed Subject Matrix</CardTitle>
            <CardDescription className="text-xs">Subject: {subjects.find(s => s.id === subjectId)?.name} • P = Present, A = Absent</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50 hover:bg-gray-50 border-b border-gray-100">
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14 sticky left-0 bg-gray-50 z-20 min-w-[100px]">Roll No</TableHead>
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14 sticky left-[100px] bg-gray-50 z-20 min-w-[200px] border-r">Name</TableHead>
                    {matrixData.dates.length > 0 ? matrixData.dates.map(date => (
                      <TableHead key={date} className="font-bold text-[10px] uppercase tracking-tighter text-gray-400 h-14 text-center min-w-[60px]">
                        {date.split('-').slice(1).reverse().join('/')}
                      </TableHead>
                    )) : (
                      <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14 text-center italic">No records found</TableHead>
                    )}
                    <TableHead className="font-bold text-xs uppercase tracking-widest text-gray-400 h-14 text-center bg-indigo-50/50 min-w-[80px]">Perc %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {matrixData.data.length > 0 ? matrixData.data.map((row) => {
                    const present = Object.values(row.attendance).filter(s => s === 'P').length;
                    const totalList = Object.values(row.attendance).filter(s => s !== '-');
                    const total = totalList.length;
                    const perc = total > 0 ? (present / total) * 100 : 0;
                    return (
                      <TableRow key={row.id} className="hover:bg-gray-50/50 transition-colors">
                        <TableCell className="font-mono text-xs font-semibold text-gray-500 sticky left-0 bg-white z-10">{row.rollNo}</TableCell>
                        <TableCell className="font-bold text-gray-700 sticky left-[100px] bg-white z-10 border-r">{row.name}</TableCell>
                        {matrixData.dates.map(date => (
                          <TableCell key={date} className="text-center font-bold text-xs py-3">
                            <span className={cn(
                              "inline-flex items-center justify-center w-6 h-6 rounded-md",
                              row.attendance[date] === 'P' ? "bg-emerald-100 text-emerald-700" : 
                              row.attendance[date] === 'A' ? "bg-rose-100 text-rose-700" : 
                              "text-gray-100"
                            )}>
                              {row.attendance[date] === '-' ? '' : row.attendance[date]}
                            </span>
                          </TableCell>
                        ))}
                        <TableCell className={cn(
                          "text-center font-black font-mono bg-indigo-50/20",
                          perc < 75 ? "text-rose-600" : "text-indigo-600"
                        )}>{perc.toFixed(0)}%</TableCell>
                      </TableRow>
                    );
                  }) : (
                    <TableRow>
                      <TableCell colSpan={matrixData.dates.length + 3} className="h-32 text-center text-gray-400 italic">
                        No attendance data available for the selected dates
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
