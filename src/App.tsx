import React, { useState, useEffect, useMemo } from "react";
import { 
  Book, 
  Users, 
  GraduationCap, 
  Library, 
  LayoutDashboard, 
  LogOut, 
  Plus, 
  Search, 
  ArrowRightLeft, 
  FileText, 
  Bell, 
  Star, 
  Trash2, 
  Download,
  Calendar as CalendarIcon,
  CheckCircle2,
  AlertCircle,
  Clock,
  UserCheck
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import * as XLSX from "xlsx";
import { format, isAfter, differenceInDays } from "date-fns";

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
type Tab = "dashboard" | "books" | "students" | "teachers" | "lended" | "reports";

interface Student {
  id: number;
  name: string;
  student_id: string;
  grade: number;
  books_read: number;
}

interface Teacher {
  id: number;
  name: string;
  books_taken: number;
  books_returned: number;
}

interface BookItem {
  id: number;
  book_id: string;
  name: string;
  category: string;
  date_added: string;
  quantity: number;
  available_quantity: number;
}

interface Loan {
  id: number;
  borrower_id: string;
  borrower_type: "student" | "teacher";
  borrower_name: string;
  book_id: string;
  book_name: string;
  book_category: string;
  borrow_date: string;
  due_date: string;
  return_date: string | null;
  fine_amount: number;
  status: "borrowed" | "returned";
}

// --- Components ---

const Button = ({ className, variant = "primary", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) => {
  const variants = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm",
    secondary: "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-sm",
    danger: "bg-rose-500 text-white hover:bg-rose-600 shadow-sm",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100",
  };
  return (
    <button 
      className={cn("px-4 py-2 rounded-lg font-medium transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2", variants[variant], className)} 
      {...props} 
    />
  );
};

const Input = ({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input 
    className={cn("w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all", className)} 
    {...props} 
  />
);

const Card = ({ children, className, ...props }: { children: React.ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden", className)} {...props}>
    {children}
  </div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<{ email: string } | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [loading, setLoading] = useState(false);
  
  // Data State
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [notifications, setNotifications] = useState<{ id: string; message: string; type: "overdue" | "success" }[]>([]);

  // Auth State
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Fetch Data
  const fetchData = async () => {
    try {
      const [sRes, tRes, bRes, lRes] = await Promise.all([
        fetch("/api/students"),
        fetch("/api/teachers"),
        fetch("/api/books"),
        fetch("/api/loans")
      ]);
      setStudents(await sRes.json());
      setTeachers(await tRes.json());
      setBooks(await bRes.json());
      setLoans(await lRes.json());
    } catch (e) {
      console.error("Failed to fetch data", e);
    }
  };

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  // Overdue Check
  useEffect(() => {
    const checkOverdue = () => {
      const now = new Date();
      const overdueLoans = loans.filter(l => l.status === "borrowed" && isAfter(now, new Date(l.due_date)));
      
      const newNotifications = overdueLoans.map(l => ({
        id: `overdue-${l.id}`,
        message: `Student ${l.borrower_name} has not yet returned the book of ${l.book_category} (ID: ${l.book_id})`,
        type: "overdue" as const
      }));
      
      setNotifications(prev => {
        const existingIds = new Set(prev.map(n => n.id));
        const filteredNew = newNotifications.filter(n => !existingIds.has(n.id));
        return [...prev, ...filteredNew];
      });
    };

    if (loans.length > 0) checkOverdue();
  }, [loans]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.success) setUser(data.user);
      else alert(data.error);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.success) setAuthMode("login");
      else alert(data.error);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white p-8 rounded-2xl shadow-xl border border-slate-100"
        >
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-indigo-200">
              <Library className="text-white w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Lumina Library</h1>
            <p className="text-slate-500">School Management System</p>
          </div>

          <form onSubmit={authMode === "login" ? handleLogin : handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Librarian Email</label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="admin@school.com" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" />
            </div>
            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading ? "Processing..." : authMode === "login" ? "Sign In" : "Create Account"}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button 
              onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
              className="text-sm text-indigo-600 hover:underline font-medium"
            >
              {authMode === "login" ? "Need an account? Register" : "Already have an account? Login"}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col fixed h-full z-10">
        <div className="p-6 flex items-center gap-3 border-bottom border-slate-100">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-md shadow-indigo-100">
            <Library className="text-white w-5 h-5" />
          </div>
          <span className="font-bold text-slate-900 text-lg tracking-tight">Lumina</span>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1">
          <NavItem active={activeTab === "dashboard"} icon={<LayoutDashboard size={20} />} label="Dashboard" onClick={() => setActiveTab("dashboard")} />
          <NavItem active={activeTab === "books"} icon={<Book size={20} />} label="Book Shells" onClick={() => setActiveTab("books")} />
          <NavItem active={activeTab === "students"} icon={<Users size={20} />} label="Students" onClick={() => setActiveTab("students")} />
          <NavItem active={activeTab === "teachers"} icon={<UserCheck size={20} />} label="Teachers" onClick={() => setActiveTab("teachers")} />
          <NavItem active={activeTab === "lended"} icon={<ArrowRightLeft size={20} />} label="Lended" onClick={() => setActiveTab("lended")} />
          <NavItem active={activeTab === "reports"} icon={<FileText size={20} />} label="Reports" onClick={() => setActiveTab("reports")} />
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="flex items-center gap-3 px-2 py-3 mb-2">
            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs">
              AD
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{user.email}</p>
              <p className="text-xs text-slate-500">Librarian</p>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={() => setUser(null)}>
            <LogOut size={18} /> Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-64 p-8">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 capitalize">{activeTab.replace("-", " ")}</h2>
            <p className="text-slate-500">Welcome back to the library management system.</p>
          </div>
          <div className="flex items-center gap-4">
            <NotificationCenter notifications={notifications} setNotifications={setNotifications} />
            <div className="h-8 w-[1px] bg-slate-200 mx-2" />
            <div className="text-right">
              <p className="text-sm font-medium text-slate-900">{format(new Date(), "EEEE, MMMM do")}</p>
              <p className="text-xs text-slate-500">Academic Year 2025-2026</p>
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === "dashboard" && <Dashboard students={students} books={books} loans={loans} />}
            {activeTab === "books" && <BookShells books={books} refresh={fetchData} />}
            {activeTab === "students" && <StudentManagement students={students} refresh={fetchData} />}
            {activeTab === "teachers" && <TeacherManagement teachers={teachers} refresh={fetchData} />}
            {activeTab === "lended" && <Lending loans={loans} students={students} teachers={teachers} books={books} refresh={fetchData} />}
            {activeTab === "reports" && <Reports students={students} loans={loans} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function NavItem({ active, icon, label, onClick }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all",
        active 
          ? "bg-indigo-50 text-indigo-700 shadow-sm shadow-indigo-100/50" 
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      )}
    >
      <span className={cn(active ? "text-indigo-600" : "text-slate-400")}>{icon}</span>
      {label}
    </button>
  );
}

// --- Sub-components ---

function Dashboard({ students, books, loans }: { students: Student[]; books: BookItem[]; loans: Loan[] }) {
  const stats = [
    { label: "Total Books", value: books.reduce((acc, b) => acc + b.quantity, 0), icon: <Book className="text-blue-600" />, color: "bg-blue-50" },
    { label: "Active Loans", value: loans.filter(l => l.status === "borrowed").length, icon: <ArrowRightLeft className="text-amber-600" />, color: "bg-amber-50" },
    { label: "Total Students", value: students.length, icon: <Users className="text-emerald-600" />, color: "bg-emerald-50" },
    { label: "Overdue", value: loans.filter(l => l.status === "borrowed" && isAfter(new Date(), new Date(l.due_date))).length, icon: <AlertCircle className="text-rose-600" />, color: "bg-rose-50" },
  ];

  const topStudents = [...students].sort((a, b) => b.books_read - a.books_read).slice(0, 10);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <Card key={i} className="p-6">
            <div className="flex items-center gap-4">
              <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", stat.color)}>
                {stat.icon}
              </div>
              <div>
                <p className="text-sm text-slate-500 font-medium">{stat.label}</p>
                <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-slate-900">Student Leaderboard</h3>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 uppercase tracking-wider">
              <Star size={14} className="text-amber-400 fill-amber-400" /> Top Readers
            </div>
          </div>
          <div className="space-y-4">
            {topStudents.map((student, i) => (
              <div key={student.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm",
                    i === 0 ? "bg-amber-100 text-amber-700" : 
                    i === 1 ? "bg-slate-100 text-slate-700" :
                    i === 2 ? "bg-orange-100 text-orange-700" : "bg-slate-50 text-slate-400"
                  )}>
                    {i + 1}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      {student.name}
                      {i < 3 && <Star size={14} className="text-amber-400 fill-amber-400" />}
                    </p>
                    <p className="text-xs text-slate-500">Grade {student.grade} • ID: {student.student_id}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-indigo-600">{student.books_read}</p>
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-tight">Books Read</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 bg-indigo-600 text-white border-none shadow-indigo-200">
          <h3 className="text-lg font-bold mb-2">Quick Actions</h3>
          <p className="text-indigo-100 text-sm mb-6">Commonly used library tasks.</p>
          <div className="space-y-3">
            <button className="w-full p-4 bg-white/10 hover:bg-white/20 rounded-xl flex items-center gap-3 transition-all text-left group">
              <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Plus size={20} />
              </div>
              <div>
                <p className="font-semibold text-sm">Add New Book</p>
                <p className="text-xs text-indigo-200">Update your inventory</p>
              </div>
            </button>
            <button className="w-full p-4 bg-white/10 hover:bg-white/20 rounded-xl flex items-center gap-3 transition-all text-left group">
              <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                <GraduationCap size={20} />
              </div>
              <div>
                <p className="font-semibold text-sm">Promote Students</p>
                <p className="text-xs text-indigo-200">End of academic year</p>
              </div>
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

function BookShells({ books, refresh }: { books: BookItem[]; refresh: () => void }) {
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ book_id: "", name: "", category: "", quantity: 1 });

  const filtered = books.filter(b => 
    b.name.toLowerCase().includes(search.toLowerCase()) || 
    b.book_id.toLowerCase().includes(search.toLowerCase()) ||
    b.category.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/books", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({ book_id: "", name: "", category: "", quantity: 1 });
      refresh();
    } else {
      const data = await res.json();
      alert(data.error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <Input 
            placeholder="Search by ID, name or category..." 
            className="pl-10" 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus size={18} /> Add New Book
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Book ID</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Title</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Date Added</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Stock</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(book => (
                <tr key={book.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-sm font-mono text-slate-600">{book.book_id}</td>
                  <td className="px-6 py-4">
                    <p className="text-sm font-semibold text-slate-900">{book.name}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-md text-xs font-medium">
                      {book.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-500">{book.date_added}</td>
                  <td className="px-6 py-4 text-sm text-slate-900 font-medium">
                    {book.available_quantity} / {book.quantity}
                  </td>
                  <td className="px-6 py-4">
                    {book.available_quantity > 0 ? (
                      <span className="flex items-center gap-1.5 text-emerald-600 text-xs font-bold uppercase tracking-wider">
                        <CheckCircle2 size={14} /> Available
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-rose-500 text-xs font-bold uppercase tracking-wider">
                        <AlertCircle size={14} /> Out of Stock
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {showAdd && (
        <Modal title="Add New Book" onClose={() => setShowAdd(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Book ID</label>
                <Input required value={form.book_id} onChange={e => setForm({...form, book_id: e.target.value})} placeholder="e.g. PHY-G3-001" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                <Input required value={form.category} onChange={e => setForm({...form, category: e.target.value})} placeholder="e.g. Physics" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Book Name</label>
              <Input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. Grade 3 Physics Textbook" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Total Quantity</label>
              <Input type="number" required min="1" value={form.quantity} onChange={e => setForm({...form, quantity: parseInt(e.target.value)})} />
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="secondary" type="button" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit">Add to Shell</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function StudentManagement({ students, refresh }: { students: Student[]; refresh: () => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", student_id: "", grade: 1 });

  const handlePromote = async () => {
    if (confirm("Are you sure you want to promote all students to the next grade? This is usually done at the end of the academic year.")) {
      await fetch("/api/students/promote", { method: "POST" });
      refresh();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({ name: "", student_id: "", grade: 1 });
      refresh();
    } else {
      const data = await res.json();
      alert(data.error);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm("Remove this student from the system?")) {
      await fetch(`/api/students/${id}`, { method: "DELETE" });
      refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex gap-3">
          <Button onClick={() => setShowAdd(true)}>
            <Plus size={18} /> Register Student
          </Button>
          <Button variant="secondary" onClick={handlePromote}>
            <GraduationCap size={18} /> End Academic Year
          </Button>
        </div>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Student ID</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Current Grade</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Books Read</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map(student => (
                <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-sm font-mono text-slate-600">{student.student_id}</td>
                  <td className="px-6 py-4 text-sm font-semibold text-slate-900">{student.name}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded-md text-xs font-bold">
                      Grade {student.grade}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600 font-medium">{student.books_read}</td>
                  <td className="px-6 py-4 text-right">
                    <Button variant="ghost" className="text-rose-500 hover:bg-rose-50" onClick={() => handleDelete(student.id)}>
                      <Trash2 size={16} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {showAdd && (
        <Modal title="Register New Student" onClose={() => setShowAdd(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <Input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="John Doe" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Student ID</label>
                <Input required value={form.student_id} onChange={e => setForm({...form, student_id: e.target.value})} placeholder="S12345" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Initial Grade</label>
                <Input type="number" required min="1" max="12" value={form.grade} onChange={e => setForm({...form, grade: parseInt(e.target.value)})} />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="secondary" type="button" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit">Register</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function TeacherManagement({ teachers, refresh }: { teachers: Teacher[]; refresh: () => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name })
    });
    if (res.ok) {
      setShowAdd(false);
      setName("");
      refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <Button onClick={() => setShowAdd(true)}>
          <Plus size={18} /> Add Teacher
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Teacher Name</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Books Taken</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Books Returned</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teachers.map(teacher => (
                <tr key={teacher.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-sm font-semibold text-slate-900">{teacher.name}</td>
                  <td className="px-6 py-4 text-sm text-slate-600">{teacher.books_taken}</td>
                  <td className="px-6 py-4 text-sm text-slate-600">{teacher.books_returned}</td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-2 py-1 rounded-md text-xs font-bold",
                      teacher.books_taken - teacher.books_returned > 0 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                    )}>
                      {teacher.books_taken - teacher.books_returned}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {showAdd && (
        <Modal title="Add Teacher" onClose={() => setShowAdd(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Teacher Full Name</label>
              <Input required value={name} onChange={e => setName(e.target.value)} placeholder="Mr. Smith" />
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="secondary" type="button" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit">Add Teacher</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Lending({ loans, students, teachers, books, refresh }: { loans: Loan[]; students: Student[]; teachers: Teacher[]; books: BookItem[]; refresh: () => void }) {
  const [showBorrow, setShowBorrow] = useState(false);
  const [form, setForm] = useState({ 
    borrower_id: "", 
    borrower_name_input: "", // Second input for credentials
    borrower_type: "student" as const, 
    book_id: "", 
    due_date: "" 
  });

  const handleBorrow = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate credentials
    if (form.borrower_type === "student") {
      const student = students.find(s => s.student_id === form.borrower_id && s.name.toLowerCase() === form.borrower_name_input.toLowerCase());
      if (!student) {
        alert("Invalid Student Credentials. Please check ID and Name.");
        return;
      }
    }

    const res = await fetch("/api/loans/borrow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        borrower_id: form.borrower_id,
        borrower_type: form.borrower_type,
        book_id: form.book_id,
        due_date: form.due_date
      })
    });
    const data = await res.json();
    if (res.ok) {
      alert(data.message);
      setShowBorrow(false);
      setForm({ borrower_id: "", borrower_name_input: "", borrower_type: "student", book_id: "", due_date: "" });
      refresh();
    } else {
      alert(data.error);
    }
  };

  const handleReturn = async (id: number) => {
    const res = await fetch(`/api/loans/return/${id}`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      alert(data.message);
      refresh();
    }
  };

  const activeLoans = loans.filter(l => l.status === "borrowed");

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <Button onClick={() => setShowBorrow(true)}>
          <ArrowRightLeft size={18} /> New Borrow Transaction
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Borrower</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Book Details</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Due Date</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Fines</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeLoans.map(loan => {
                const isOverdue = isAfter(new Date(), new Date(loan.due_date));
                const daysOverdue = isOverdue ? differenceInDays(new Date(), new Date(loan.due_date)) : 0;
                const fine = daysOverdue * 0.5; // $0.50 per day

                return (
                  <tr key={loan.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-sm font-semibold text-slate-900">{loan.borrower_name}</p>
                      <p className="text-xs text-slate-500 capitalize">{loan.borrower_type} • {loan.borrower_id}</p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-slate-900">{loan.book_name}</p>
                      <p className="text-xs text-slate-500">{loan.book_category} • {loan.book_id}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <CalendarIcon size={14} className={isOverdue ? "text-rose-500" : "text-slate-400"} />
                        <span className={cn("text-sm", isOverdue ? "text-rose-600 font-bold" : "text-slate-600")}>
                          {format(new Date(loan.due_date), "MMM dd, yyyy")}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {fine > 0 ? (
                        <span className="text-sm font-bold text-rose-600">${fine.toFixed(2)}</span>
                      ) : (
                        <span className="text-sm text-slate-400">None</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {isOverdue ? (
                        <span className="px-2 py-1 bg-rose-50 text-rose-600 rounded-md text-[10px] font-bold uppercase tracking-wider">Overdue</span>
                      ) : (
                        <span className="px-2 py-1 bg-blue-50 text-blue-600 rounded-md text-[10px] font-bold uppercase tracking-wider">Active</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Button variant="secondary" className="text-xs py-1.5" onClick={() => handleReturn(loan.id)}>
                        Returned
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {activeLoans.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    <Clock size={48} className="mx-auto mb-4 opacity-20" />
                    <p>No active loans at the moment.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {showBorrow && (
        <Modal title="New Borrow Transaction" onClose={() => setShowBorrow(false)}>
          <form onSubmit={handleBorrow} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Borrower Type</label>
              <select 
                className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                value={form.borrower_type}
                onChange={e => setForm({...form, borrower_type: e.target.value as any, borrower_id: "", borrower_name_input: ""})}
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Borrower Credentials (2 Inputs)</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">ID / Name</label>
                  {form.borrower_type === "student" ? (
                    <Input 
                      required 
                      placeholder="Student ID" 
                      value={form.borrower_id} 
                      onChange={e => setForm({...form, borrower_id: e.target.value})} 
                    />
                  ) : (
                    <select 
                      required
                      className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                      value={form.borrower_id}
                      onChange={e => setForm({...form, borrower_id: e.target.value})}
                    >
                      <option value="">Select Teacher</option>
                      {teachers.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Verification</label>
                  <Input 
                    required 
                    placeholder={form.borrower_type === "student" ? "Full Name" : "Passcode"} 
                    value={form.borrower_name_input} 
                    onChange={e => setForm({...form, borrower_name_input: e.target.value})} 
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Book to Borrow</label>
              <select 
                required
                className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                value={form.book_id}
                onChange={e => setForm({...form, book_id: e.target.value})}
              >
                <option value="">Select Book</option>
                {books.filter(b => b.available_quantity > 0).map(b => (
                  <option key={b.id} value={b.book_id}>{b.name} ({b.book_id})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Due Date</label>
              <Input type="date" required value={form.due_date} onChange={e => setForm({...form, due_date: e.target.value})} />
              <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold tracking-wider">Librarian: Select return deadline</p>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="secondary" type="button" onClick={() => setShowBorrow(false)}>Cancel</Button>
              <Button type="submit">Complete Transaction</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Reports({ students, loans }: { students: Student[]; loans: Loan[] }) {
  const [groupByClass, setGroupByClass] = useState(false);

  const exportToExcel = () => {
    const returnedLoans = loans.filter(l => l.status === "returned");
    const data = returnedLoans.map(l => ({
      "Borrower Name": l.borrower_name,
      "Type": l.borrower_type,
      "Book Name": l.book_name,
      "Category": l.book_category,
      "Borrow Date": format(new Date(l.borrow_date), "yyyy-MM-dd"),
      "Return Date": l.return_date ? format(new Date(l.return_date), "yyyy-MM-dd") : "N/A",
      "Fine Paid": l.fine_amount
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Returned Books");
    XLSX.writeFile(wb, "Library_Return_Report.xlsx");
  };

  const grades = Array.from(new Set(students.map(s => s.grade))).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Button variant="secondary" onClick={() => setGroupByClass(!groupByClass)}>
            {groupByClass ? "Show All Students" : "Group by Grade"}
          </Button>
          <Button onClick={exportToExcel}>
            <Download size={18} /> Export Returns to Excel
          </Button>
        </div>
      </div>

      <Card>
        <div className="p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Student Enrollment Report</h3>
          {groupByClass ? (
            <div className="space-y-8">
              {grades.map(grade => (
                <div key={grade}>
                  <h4 className="text-sm font-bold text-indigo-600 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <GraduationCap size={16} /> Grade {grade}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {students.filter(s => s.grade === grade).map(s => (
                      <div key={s.id} className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                        <p className="font-semibold text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-500">ID: {s.student_id} • {s.books_read} Books Read</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">ID</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Grade</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Books Read</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map(s => (
                    <tr key={s.id}>
                      <td className="px-6 py-4 text-sm font-medium text-slate-900">{s.name}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{s.student_id}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">Grade {s.grade}</td>
                      <td className="px-6 py-4 text-sm font-bold text-indigo-600">{s.books_read}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function NotificationCenter({ notifications, setNotifications }: { notifications: any[]; setNotifications: any }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg relative transition-colors"
      >
        <Bell size={20} />
        {notifications.length > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 z-30 overflow-hidden"
            >
              <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h4 className="font-bold text-slate-900 text-sm">Notifications</h4>
                <button onClick={() => setNotifications([])} className="text-[10px] font-bold text-indigo-600 uppercase hover:underline">Clear All</button>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {notifications.length > 0 ? (
                  notifications.map(n => (
                    <div key={n.id} className="p-4 border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors">
                      <div className="flex gap-3">
                        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", n.type === "overdue" ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600")}>
                          {n.type === "overdue" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-slate-400">
                    <Bell size={32} className="mx-auto mb-2 opacity-20" />
                    <p className="text-xs">No new notifications</p>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm" 
        onClick={onClose} 
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg relative z-10 overflow-hidden"
      >
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors p-1 hover:bg-slate-100 rounded-lg">
            <Plus className="rotate-45" size={24} />
          </button>
        </div>
        <div className="p-6">
          {children}
        </div>
      </motion.div>
    </div>
  );
}
