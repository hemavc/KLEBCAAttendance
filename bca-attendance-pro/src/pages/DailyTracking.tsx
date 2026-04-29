import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Calendar, Search, Loader2 } from 'lucide-react';
import { firebaseService, Subject } from '../lib/firebaseService';

export default function DailyTracking() {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [semester, setSemester] = useState("6");
  const [trackingData, setTrackingData] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [data, subList] = await Promise.all([
        firebaseService.getSemesterDailyTracking(date, parseInt(semester)),
        firebaseService.getSubjects(parseInt(semester))
      ]);
      setTrackingData(data);
      setSubjects(subList);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [date, semester]);

  const divisions = ["A1", "A2", "A3", "A4", "A5", "A6"];
  const periods = [1, 2, 3, 4, 5, 6, 7, 8];

  const totalEngagedSessions: number = Object.values(trackingData).reduce<number>((acc, curr) => {
    return acc + Object.keys(curr as object).length;
  }, 0);

  const engagementRate = divisions.length * periods.length > 0 
    ? Math.round((totalEngagedSessions / (divisions.length * periods.length)) * 100) 
    : 0;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Daily Class Tracking</h2>
          <p className="text-gray-500 font-serif italic">Comprehensive view of classes engaged across all divisions</p>
        </div>
        
        <div className="flex gap-3">
          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider ml-1">Date</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input 
                type="date" 
                value={date} 
                onChange={(e) => setDate(e.target.value)} 
                className="pl-9 h-10 w-[160px] bg-gray-50 border-gray-200"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider ml-1">Semester</label>
            <Select value={semester} onValueChange={setSemester}>
              <SelectTrigger className="w-[140px] h-10 bg-gray-50 border-gray-200">
                <SelectValue placeholder="Semester" />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5, 6].map(s => (
                  <SelectItem key={s} value={s.toString()}>Semester {s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <Card className="border-0 shadow-sm overflow-hidden bg-white">
        <CardHeader className="bg-gray-50/50 border-b border-gray-100">
          <CardTitle className="text-sm font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-2">
            <Search className="w-4 h-4" />
            Division-wise Engagement Grid
          </CardTitle>
          <CardDescription className="text-xs">
            Showing classes for {new Date(date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-20 flex flex-col items-center justify-center text-gray-400 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
              <p className="font-serif italic text-sm">Fetching tracking data...</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="font-bold text-[10px] uppercase tracking-widest text-gray-400 h-14 bg-gray-50 sticky left-0 z-20 border-r w-[120px]">Division</TableHead>
                  {periods.map(p => (
                    <TableHead key={p} className="font-bold text-[10px] uppercase tracking-widest text-gray-400 h-14 text-center min-w-[150px]">
                      Period {p}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {divisions.map(div => (
                  <TableRow key={div} className="hover:bg-gray-50/30">
                    <TableCell className="font-black text-indigo-600 bg-white sticky left-0 z-10 border-r text-center">
                      DIV {div}
                    </TableCell>
                    {periods.map(p => {
                      const session = trackingData[div]?.[p];
                      const subject = subjects.find(s => s.id === session?.subjectId);
                      
                      return (
                        <TableCell key={p} className="p-3 border-r h-24 align-top">
                          {session ? (
                            <div className="space-y-2">
                              <div className="flex flex-col gap-1">
                                <span className="text-[11px] font-bold text-gray-900 leading-tight">
                                  {subject?.name || 'Unknown Subject'}
                                </span>
                                <span className="text-[9px] text-indigo-600 uppercase font-black font-serif italic">
                                  {session.facultyName}
                                </span>
                              </div>
                              <div className="flex justify-between items-center bg-indigo-50 p-1.5 rounded-md border border-indigo-100">
                                <div className="flex flex-col">
                                  <span className="text-[8px] text-gray-400 uppercase font-bold">Attendance</span>
                                  <span className="text-[10px] font-black text-indigo-700">
                                    {session.presentCount}/{session.totalCount}
                                  </span>
                                </div>
                                <Badge variant="outline" className="bg-white text-[9px] font-bold border-none px-1 h-5">
                                  {session.totalCount > 0 ? Math.round((session.presentCount/session.totalCount)*100) : 0}%
                                </Badge>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center h-full text-[10px] text-gray-300 font-serif italic">
                              — Not Engaged —
                            </div>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-0 shadow-sm bg-white">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-gray-400">Date Logged</p>
              <h4 className="text-sm font-bold text-gray-900">
                {new Date(date).toLocaleDateString('en-US', { weekday: 'long' })}
              </h4>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-0 shadow-sm bg-white">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-green-50 flex items-center justify-center text-green-600">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-gray-400">Total Classes</p>
              <h4 className="text-sm font-bold text-gray-900">
                {totalEngagedSessions} Sessions
              </h4>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-white">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-gray-400">Engagement Rate</p>
              <h4 className="text-sm font-bold text-gray-900">
                {engagementRate}% Capacity
              </h4>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import { BookOpen, Users } from 'lucide-react';
