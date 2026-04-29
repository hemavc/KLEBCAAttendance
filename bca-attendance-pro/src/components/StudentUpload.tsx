import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Button, buttonVariants } from '@/components/ui/button';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter
} from '@/components/ui/dialog';
import { Upload, FileSpreadsheet, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

import { firebaseService } from '../lib/firebaseService';

export default function StudentUpload() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];

        // Expected format: Name, RollNo, Year, Semester, Division
        const students = data.map(item => ({
          name: String(item.Name || item.name || item['Student Name'] || ''),
          rollNo: String(item.RollNo || item.rollNo || item['Roll No'] || item.roll_no || ''),
          year: parseInt(item.Year || item.year || 3),
          semester: parseInt(item.Semester || item.semester || 6),
          division: String(item.Division || item.division || 'A1')
        })).filter(s => s.name && s.rollNo);

        if (students.length === 0) {
          throw new Error("No valid student records found in the Excel file.");
        }

        const count = await firebaseService.bulkUploadStudents(students);
        setSuccess(`Successfully uploaded ${count} students!`);
      } catch (err: any) {
        setError(err.message || "Error processing file.");
      } finally {
        setLoading(false);
      }
    };
    reader.onerror = () => {
      setError("Failed to read file.");
      setLoading(false);
    };
    reader.readAsBinaryString(file);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={cn(buttonVariants({ variant: "outline" }), "gap-2 border-indigo-200 text-indigo-600 hover:bg-indigo-50")}>
        <Upload className="w-4 h-4" />
        Bulk Upload Students
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import Student Details</DialogTitle>
          <DialogDescription className="font-serif italic text-xs">
            Upload an Excel (.xlsx or .xls) file containing student records.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl p-8 flex flex-col items-center justify-center gap-4 relative transition-colors hover:border-indigo-300">
            <div className="bg-indigo-100 p-3 rounded-full">
              <FileSpreadsheet className="w-8 h-8 text-indigo-600" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700">Click to upload spreadsheet</p>
              <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-widest font-bold">Headers: Name, RollNo, Year, Semester, Division</p>
            </div>
            <input 
              type="file" 
              accept=".xlsx, .xls" 
              className="absolute inset-0 opacity-0 cursor-pointer" 
              onChange={handleFileUpload}
              disabled={loading}
            />
          </div>

          {loading && (
            <div className="flex items-center gap-2 text-indigo-600 text-sm animate-pulse justify-center">
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing records...
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-500" />
              <p className="text-xs text-red-700 font-medium">{error}</p>
            </div>
          )}

          {success && (
            <div className="p-3 bg-green-50 border border-green-100 rounded-lg flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
              <p className="text-xs text-green-700 font-medium">{success}</p>
            </div>
          )}
        </div>

        <DialogFooter className="sm:justify-start">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
