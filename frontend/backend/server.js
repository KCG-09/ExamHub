const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        message: "ExamHub backend is running!"
    });
});

app.get("/hello", (req, res) => {
    res.json({
        success: true,
        message: "Hello from ExamHub API!"
    });
});

app.get("/test-db", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            success: true,
            message: "PostgreSQL connection successful!",
            databaseTime: result.rows[0].now
        });
    } catch (error) {
        console.error("Database error:", error.message);

        res.status(500).json({
            success: false,
            message: "PostgreSQL connection failed",
            error: error.message
        });
    }
});

app.get("/api/users", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT id, username, role, full_name, created_at FROM users ORDER BY id"
        );

        res.json({
            success: true,
            users: result.rows
        });
    } catch (error) {
        console.error("Error fetching users:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch users",
            error: error.message
        });
    }
});
app.post("/api/login", async (req, res) => {
    try {
        const { username, password, role } = req.body;

        if (!username || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "Username, password and role are required"
            });
        }

        const result = await pool.query(
            `SELECT id, username, role, full_name, created_at
             FROM users
             WHERE username = $1
             AND password = $2
             AND role = $3`,
            [username, password, role]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid username, password or role"
            });
        }

        res.json({
            success: true,
            message: "Login successful",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Login error:", error.message);

        res.status(500).json({
            success: false,
            message: "Login failed",
            error: error.message
        });
    }
});
// GET all active exams
app.get("/api/exams", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                e.id,
                e.title,
                s.name AS subject,
                e.duration_minutes,
                e.total_marks,
                e.status,
                e.created_at
            FROM exams e
            LEFT JOIN subjects s
                ON e.subject_id = s.id
            WHERE e.status = 'active'
            ORDER BY e.id DESC
        `);

        res.json({
            success: true,
            exams: result.rows
        });

    } catch (error) {
        console.error("Error fetching exams:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch exams",
            error: error.message
        });
    }
});


// GET questions for a specific exam
app.get("/api/exams/:examId/questions", async (req, res) => {
    try {
        const { examId } = req.params;

        const result = await pool.query(`
            SELECT
                q.id,
                q.chapter_id,
                q.correct_option,
                q.question_text,
                q.option_a,
                q.option_b,
                q.option_c,
                q.option_d,
                q.marks,
                q.difficulty,
                eq.question_order
            FROM exam_questions eq
            JOIN questions q
                ON eq.question_id = q.id
            WHERE eq.exam_id = $1
            ORDER BY eq.question_order
        `, [examId]);

        res.json({
            success: true,
            questions: result.rows
        });

    } catch (error) {
        console.error("Error fetching exam questions:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch exam questions",
            error: error.message
        });
    }
});
// CHECK WHETHER A STUDENT HAS ALREADY ATTEMPTED AN EXAM
app.get("/api/exams/:examId/attempt/:userId", async (req, res) => {
    try {
        const { examId, userId } = req.params;

        const result = await pool.query(
            `SELECT id, score, total_marks, submitted_at
             FROM exam_attempts
             WHERE exam_id = $1 AND user_id = $2`,
            [examId, userId]
        );

        if (result.rows.length === 0) {
            return res.json({
                success: true,
                attempted: false,
                attempt: null
            });
        }

        res.json({
            success: true,
            attempted: true,
            attempt: result.rows[0]
        });

    } catch (error) {
        console.error("Attempt check error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to check exam attempt",
            error: error.message
        });
    }
});
// SUBMIT EXAM - ONE ATTEMPT ONLY
app.post("/api/exams/:examId/submit", async (req, res) => {
    try {
        const { examId } = req.params;
        const { userId, answers } = req.body;

        if (!userId || !answers) {
            return res.status(400).json({
                success: false,
                message: "User ID and answers are required"
            });
        }

        // Check whether this student already submitted this exam
        const existing = await pool.query(
            `SELECT id
             FROM exam_attempts
             WHERE exam_id = $1 AND user_id = $2`,
            [examId, userId]
        );

        if (existing.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: "You have already submitted this exam. Re-exam is not allowed."
            });
        }

        // Get exam questions and correct answers
        const result = await pool.query(
            `SELECT
                q.id,
                q.correct_option,
                q.marks
             FROM exam_questions eq
             JOIN questions q
                ON eq.question_id = q.id
             WHERE eq.exam_id = $1
             ORDER BY eq.question_order`,
            [examId]
        );

        const questions = result.rows;

        let earnedMarks = 0;
        let totalMarks = 0;

        questions.forEach((q, index) => {
            const marks = q.marks || 1;
            totalMarks += marks;

            const correctIndex = {
                A: 0,
                B: 1,
                C: 2,
                D: 3
            }[String(q.correct_option).trim().toUpperCase()];

            if (answers[index] === correctIndex) {
                earnedMarks += marks;
            }
        });

        const score = totalMarks > 0
            ? Math.round((earnedMarks / totalMarks) * 1000) / 10
            : 0;

        // Save attempt
        const saved = await pool.query(
            `INSERT INTO exam_attempts
                (exam_id, user_id, score, total_marks)
             VALUES ($1, $2, $3, $4)
             RETURNING id, score, total_marks, submitted_at`,
            [examId, userId, score, totalMarks]
        );

        res.json({
            success: true,
            message: "Exam submitted successfully",
            result: saved.rows[0]
        });

    } catch (error) {
        console.error("Submit exam error:", error.message);

        // Handles race-condition duplicate submissions too
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "You have already submitted this exam. Re-exam is not allowed."
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to submit exam",
            error: error.message
        });
    }
});
app.listen(PORT, () => {
    console.log(`ExamHub backend running at http://localhost:${PORT}`);
});