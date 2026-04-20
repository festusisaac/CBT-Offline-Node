"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initDb = exports.get = exports.all = exports.run = void 0;
const sqlite3_1 = __importDefault(require("sqlite3"));
const path_1 = require("path");
const fs_1 = require("fs");
const dataDir = process.env.CBT_DATA_DIR?.trim() || (0, path_1.join)(__dirname, '..');
(0, fs_1.mkdirSync)(dataDir, { recursive: true });
const dbPath = (0, path_1.join)(dataDir, 'cbt-local.db');
const db = new sqlite3_1.default.Database(dbPath);
const run = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err)
                reject(err);
            else
                resolve(this);
        });
    });
};
exports.run = run;
const all = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err)
                reject(err);
            else
                resolve(rows);
        });
    });
};
exports.all = all;
const get = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err)
                reject(err);
            else
                resolve(row);
        });
    });
};
exports.get = get;
const initDb = async () => {
    await (0, exports.run)(`
        CREATE TABLE IF NOT EXISTS manifest (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    `);
    // Enable High-Concurrency WAL Mode
    await (0, exports.run)(`PRAGMA journal_mode = WAL`);
    await (0, exports.run)(`
        CREATE TABLE IF NOT EXISTS students (
            id TEXT PRIMARY KEY,
            admissionNo TEXT UNIQUE,
            fullName TEXT,
            photoUrl TEXT
        )
    `);
    await (0, exports.run)(`
        CREATE TABLE IF NOT EXISTS questions (
            id TEXT PRIMARY KEY,
            content TEXT,
            marks INTEGER,
            options TEXT -- JSON stringified array of options
        )
    `);
    await (0, exports.run)(`
        CREATE TABLE IF NOT EXISTS exam_sessions (
            studentId TEXT PRIMARY KEY,
            startTime TEXT,
            endTime TEXT,
            updatedAt TEXT,
            isSubmitted INTEGER DEFAULT 0,
            extraTimeMinutes INTEGER DEFAULT 0,
            lastQuestionIndex INTEGER DEFAULT 0,
            answerTimeline TEXT DEFAULT '{}',
            answers TEXT -- JSON stringified object { [questionId]: optionId }
        )
    `);
    await (0, exports.run)(`
        CREATE TABLE IF NOT EXISTS admin_audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            action TEXT NOT NULL,
            actor TEXT NOT NULL,
            clientId TEXT,
            details TEXT,
            createdAt TEXT NOT NULL
        )
    `);
    // Migration for existing DBs
    try {
        await (0, exports.run)(`ALTER TABLE exam_sessions ADD COLUMN extraTimeMinutes INTEGER DEFAULT 0`);
    }
    catch (e) { /* ignore if already exists */ }
    try {
        await (0, exports.run)(`ALTER TABLE exam_sessions ADD COLUMN lastQuestionIndex INTEGER DEFAULT 0`);
    }
    catch (e) { /* ignore if already exists */ }
    try {
        await (0, exports.run)(`ALTER TABLE exam_sessions ADD COLUMN answerTimeline TEXT DEFAULT '{}'`);
    }
    catch (e) { /* ignore if already exists */ }
    try {
        await (0, exports.run)(`ALTER TABLE exam_sessions ADD COLUMN updatedAt TEXT`);
    }
    catch (e) { /* ignore if already exists */ }
    try {
        await (0, exports.run)(`ALTER TABLE students ADD COLUMN photoUrl TEXT`);
    }
    catch (e) { /* ignore if already exists */ }
    console.log('Local Database initialized.');
};
exports.initDb = initDb;
