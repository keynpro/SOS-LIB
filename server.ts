import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("library.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT
  );

  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    student_id TEXT UNIQUE,
    grade INTEGER,
    books_read INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS teachers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    books_taken INTEGER DEFAULT 0,
    books_returned INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id TEXT UNIQUE,
    name TEXT,
    category TEXT,
    date_added TEXT,
    quantity INTEGER,
    available_quantity INTEGER
  );

  CREATE TABLE IF NOT EXISTS loans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    borrower_id TEXT,
    borrower_type TEXT, -- 'student' or 'teacher'
    book_id TEXT,
    borrow_date TEXT,
    due_date TEXT,
    return_date TEXT,
    fine_amount REAL DEFAULT 0,
    status TEXT DEFAULT 'borrowed' -- 'borrowed', 'returned'
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- API Routes ---

  // Auth
  app.post("/api/auth/register", (req, res) => {
    const { email, password } = req.body;
    try {
      const stmt = db.prepare("INSERT INTO users (email, password) VALUES (?, ?)");
      stmt.run(email, password);
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "User already exists" });
    }
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ? AND password = ?").get(email, password);
    if (user) {
      res.json({ success: true, user: { email: user.email } });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  // Students
  app.get("/api/students", (req, res) => {
    const students = db.prepare("SELECT * FROM students ORDER BY books_read DESC").all();
    res.json(students);
  });

  app.post("/api/students", (req, res) => {
    const { name, student_id, grade } = req.body;
    try {
      db.prepare("INSERT INTO students (name, student_id, grade) VALUES (?, ?, ?)").run(name, student_id, grade);
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "Student ID already exists" });
    }
  });

  app.delete("/api/students/:id", (req, res) => {
    db.prepare("DELETE FROM students WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.post("/api/students/promote", (req, res) => {
    db.prepare("UPDATE students SET grade = grade + 1").run();
    res.json({ success: true });
  });

  // Teachers
  app.get("/api/teachers", (req, res) => {
    const teachers = db.prepare("SELECT * FROM teachers").all();
    res.json(teachers);
  });

  app.post("/api/teachers", (req, res) => {
    const { name } = req.body;
    db.prepare("INSERT INTO teachers (name) VALUES (?)").run(name);
    res.json({ success: true });
  });

  // Books
  app.get("/api/books", (req, res) => {
    const books = db.prepare("SELECT * FROM books").all();
    res.json(books);
  });

  app.post("/api/books", (req, res) => {
    const { book_id, name, category, quantity } = req.body;
    const date = new Date().toISOString().split('T')[0];
    try {
      db.prepare("INSERT INTO books (book_id, name, category, date_added, quantity, available_quantity) VALUES (?, ?, ?, ?, ?, ?)")
        .run(book_id, name, category, date, quantity, quantity);
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "Book ID already exists" });
    }
  });

  // Loans
  app.get("/api/loans", (req, res) => {
    const loans = db.prepare(`
      SELECT l.*, b.name as book_name, b.category as book_category,
             CASE WHEN l.borrower_type = 'student' THEN s.name ELSE t.name END as borrower_name
      FROM loans l
      JOIN books b ON l.book_id = b.book_id
      LEFT JOIN students s ON l.borrower_id = s.student_id AND l.borrower_type = 'student'
      LEFT JOIN teachers t ON l.borrower_id = t.name AND l.borrower_type = 'teacher'
    `).all();
    res.json(loans);
  });

  app.post("/api/loans/borrow", (req, res) => {
    const { borrower_id, borrower_type, book_id, due_date } = req.body;
    const borrow_date = new Date().toISOString();
    
    const book = db.prepare("SELECT * FROM books WHERE book_id = ?").get(book_id);
    if (!book || book.available_quantity <= 0) {
      return res.status(400).json({ error: "Book not available" });
    }

    const transaction = db.transaction(() => {
      db.prepare("INSERT INTO loans (borrower_id, borrower_type, book_id, borrow_date, due_date) VALUES (?, ?, ?, ?, ?)")
        .run(borrower_id, borrower_type, book_id, borrow_date, due_date);
      
      db.prepare("UPDATE books SET available_quantity = available_quantity - 1 WHERE book_id = ?").run(book_id);
      
      if (borrower_type === 'teacher') {
        db.prepare("UPDATE teachers SET books_taken = books_taken + 1 WHERE name = ?").run(borrower_id);
      }
    });

    transaction();
    res.json({ success: true, message: "The book has successfully removed in the shell" });
  });

  app.post("/api/loans/return/:id", (req, res) => {
    const loanId = req.params.id;
    const return_date = new Date().toISOString();
    
    const loan = db.prepare("SELECT * FROM loans WHERE id = ?").get(loanId);
    if (!loan || loan.status === 'returned') return res.status(400).json({ error: "Invalid loan" });

    const transaction = db.transaction(() => {
      db.prepare("UPDATE loans SET return_date = ?, status = 'returned' WHERE id = ?").run(return_date, loanId);
      db.prepare("UPDATE books SET available_quantity = available_quantity + 1 WHERE book_id = ?").run(loan.book_id);
      
      if (loan.borrower_type === 'student') {
        db.prepare("UPDATE students SET books_read = books_read + 1 WHERE student_id = ?").run(loan.borrower_id);
      } else {
        db.prepare("UPDATE teachers SET books_returned = books_returned + 1 WHERE name = ?").run(loan.borrower_id);
      }
    });

    transaction();
    res.json({ success: true, message: "The book successfully returned back to the shell" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist/index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
