import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
    Clock,
    ChevronRight,
    ChevronLeft,
    Menu,
    Lock,
    Wifi,
    WifiOff,
    Save,
    CheckCircle2,
    AlertTriangle,
    UserCircle,
    Calculator as CalcIcon,
    X,
} from 'lucide-react';

const API_BASE = '/api';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export default function ExamRoom() {
    const navigate = useNavigate();
    const [questions, setQuestions] = useState<any[]>([]);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [timeLeft, setTimeLeft] = useState(0);
    const [loading, setLoading] = useState(true);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [isPaused, setIsPaused] = useState(false);
    const [error, setError] = useState('');
    const [saveState, setSaveState] = useState<SaveState>('idle');
    const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
    const [extraTimeMinutes, setExtraTimeMinutes] = useState(0);
    const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
    
    // Calculator State
    const [showCalculator, setShowCalculator] = useState(false);
    const [calcDisplay, setCalcDisplay] = useState('0');
    const [calcMemory, setCalcMemory] = useState<number | null>(null);
    const [calcOperator, setCalcOperator] = useState<string | null>(null);
    const [calcWaitingForOperand, setCalcWaitingForOperand] = useState(false);

    const autoSubmittedRef = useRef(false);
    const sessionData = JSON.parse(localStorage.getItem('cbt_session') || '{}');
    const { student, examDetails, session } = sessionData;
    const progressKey = student ? `cbt_progress_${student.id}` : 'cbt_progress_unknown';

    const persistProgressLocal = (answersState: Record<string, string>, idx: number) => {
        if (!student) return;
        localStorage.setItem(
            progressKey,
            JSON.stringify({
                answers: answersState,
                currentIdx: idx,
                savedAt: new Date().toISOString(),
            }),
        );
    };

    useEffect(() => {
        if (!student) {
            navigate('/');
            return;
        }

        const fetchQuestions = async () => {
            try {
                const res = await axios.get(`${API_BASE}/questions?studentId=${student.id}`);
                const loadedQuestions = Array.isArray(res.data) ? res.data : [];
                setQuestions(loadedQuestions);

                const serverAnswers = session?.answers
                    ? typeof session.answers === 'string'
                        ? JSON.parse(session.answers)
                        : session.answers
                    : {};
                const localProgress = JSON.parse(localStorage.getItem(progressKey) || '{}');
                const localAnswers = localProgress?.answers || {};
                const mergedAnswers = { ...serverAnswers, ...localAnswers };
                const restoredIdx = Math.max(0, Number(localProgress?.currentIdx ?? session?.lastQuestionIndex ?? 0));
                const safeIdx = Math.min(restoredIdx, Math.max(0, loadedQuestions.length - 1));

                setAnswers(mergedAnswers);
                setCurrentIdx(safeIdx);
                setExtraTimeMinutes(Number(session?.extraTimeMinutes || 0));
                persistProgressLocal(mergedAnswers, safeIdx);

                if (Object.keys(localAnswers).length > 0 || safeIdx > 0) {
                    try {
                        await axios.post(`${API_BASE}/session/bulk-save`, {
                            studentId: student.id,
                            answers: mergedAnswers,
                            currentIndex: safeIdx,
                        });
                    } catch {
                        // Continue offline
                    }
                }

                setLoading(false);
            } catch (loadError) {
                console.error(loadError);
                setError('Critical failure loading exam environment.');
            }
        };

        const refreshSessionStatus = async () => {
            try {
                const res = await axios.get(`${API_BASE}/session/status?studentId=${student.id}`);
                setIsPaused(!!res.data.isPaused);
                const liveExtraTime = Number(res.data.extraTimeMinutes || 0);
                setExtraTimeMinutes(liveExtraTime);

                if (res.data.isSubmitted) {
                    autoSubmittedRef.current = true;
                    localStorage.removeItem('cbt_session');
                    localStorage.removeItem(`cbt_progress_${student.id}`);
                    navigate('/success');
                    return;
                }
            } catch {
                // Ignore background sync errors
            }
        };

        fetchQuestions();
        refreshSessionStatus();
        const statusInterval = setInterval(refreshSessionStatus, 2000);

        const disableContextMenu = (e: MouseEvent) => e.preventDefault();
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (autoSubmittedRef.current) return;
            e.preventDefault();
            e.returnValue = '';
        };

        document.addEventListener('contextmenu', disableContextMenu);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            document.removeEventListener('contextmenu', disableContextMenu);
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            window.removeEventListener('beforeunload', handleBeforeUnload);
            clearInterval(statusInterval);
        };
    }, []);

    const deadlineMs = useMemo(() => {
        const startIso = session?.startTime || new Date().toISOString();
        const startTime = new Date(startIso).getTime();
        const durationMs = Number(examDetails?.durationMinutes || 60) * 60 * 1000;
        const targetEndTime = startTime + durationMs;
        return targetEndTime + extraTimeMinutes * 60 * 1000;
    }, [examDetails?.durationMinutes, session?.startTime, extraTimeMinutes]);

    const forceTimeUp = async () => {
        if (!student || autoSubmittedRef.current) return;
        autoSubmittedRef.current = true;
        try {
            await axios.post(`${API_BASE}/session/submit`, { studentId: student.id });
            localStorage.removeItem('cbt_session');
            localStorage.removeItem(`cbt_progress_${student.id}`);
            navigate('/success');
        } catch {
            autoSubmittedRef.current = false;
        }
    };

    useEffect(() => {
        if (loading) return;
        setTimeLeft(Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000)));
    }, [deadlineMs, loading]);

    useEffect(() => {
        if (loading || isPaused) return;
        const timer = setInterval(() => {
            const remaining = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
            setTimeLeft(remaining);
            if (remaining <= 0) forceTimeUp();
        }, 1000);
        return () => clearInterval(timer);
    }, [loading, isPaused, deadlineMs]);

    const handleSelectOption = async (questionId: string, optionId: string) => {
        if (isPaused || !student) return;
        const newAnswers = { ...answers, [questionId]: optionId };
        setAnswers(newAnswers);
        setSaveState('saving');
        persistProgressLocal(newAnswers, currentIdx);

        try {
            await axios.post(`${API_BASE}/session/save`, {
                studentId: student.id,
                questionId,
                optionId,
                currentIndex: currentIdx,
            });
            setSaveState('saved');
            setLastSavedAt(new Date());
        } catch {
            setSaveState('error');
        }
    };

    const goToReview = () => {
        if (isPaused) return;
        localStorage.setItem(
            'cbt_review',
            JSON.stringify({
                totalQuestions: questions.length,
                answeredCount: Object.keys(answers).length,
            }),
        );
        navigate('/review');
    };

    const handleKeyDown = useCallback(
        (e: KeyboardEvent) => {
            if (loading || isPaused || questions.length === 0) return;
            const targetTag = (e.target as HTMLElement | null)?.tagName || '';
            if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') return;

            const currentQ = questions[currentIdx];
            const options = currentQ?.options || [];

            if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'n') {
                setCurrentIdx((prev) => Math.min(questions.length - 1, prev + 1));
                return;
            }
            if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'p') {
                setCurrentIdx((prev) => Math.max(0, prev - 1));
                return;
            }

            const keyMap: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, e: 4 };
            const index = keyMap[e.key.toLowerCase()];
            if (index !== undefined && index < options.length) {
                handleSelectOption(currentQ.id, options[index].id);
            }
        },
        [loading, isPaused, questions, currentIdx, answers],
    );

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);

    useEffect(() => {
        if (!student || loading) return;
        persistProgressLocal(answers, currentIdx);
    }, [answers, currentIdx, loading]);

    const formatTime = (seconds: number) => {
        const safe = Math.max(0, seconds);
        const h = Math.floor(safe / 3600);
        const m = Math.floor((safe % 3600) / 60);
        const s = safe % 60;
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    // Calculator Logic
    const inputDigit = (digit: string) => {
        if (calcWaitingForOperand) {
            setCalcDisplay(digit);
            setCalcWaitingForOperand(false);
        } else {
            setCalcDisplay(calcDisplay === '0' ? digit : calcDisplay + digit);
        }
    };

    const inputDot = () => {
        if (calcWaitingForOperand) {
            setCalcDisplay('0.');
            setCalcWaitingForOperand(false);
            return;
        }
        if (!calcDisplay.includes('.')) {
            setCalcDisplay(calcDisplay + '.');
        }
    };

    const clearCalc = () => {
        setCalcDisplay('0');
        setCalcMemory(null);
        setCalcOperator(null);
        setCalcWaitingForOperand(false);
    };

    const performOperation = (nextOperator: string) => {
        const inputValue = parseFloat(calcDisplay);

        if (calcMemory === null) {
            setCalcMemory(inputValue);
        } else if (calcOperator) {
            const currentValue = calcMemory || 0;
            let newValue = currentValue;

            if (calcOperator === '+') newValue = currentValue + inputValue;
            else if (calcOperator === '-') newValue = currentValue - inputValue;
            else if (calcOperator === '*') newValue = currentValue * inputValue;
            else if (calcOperator === '/') newValue = currentValue / inputValue;

            setCalcMemory(newValue);
            setCalcDisplay(String(newValue));
        }

        setCalcWaitingForOperand(true);
        setCalcOperator(nextOperator);
    };

    const answeredCount = Object.keys(answers).length;
    const totalQuestions = questions.length;
    const unansweredCount = Math.max(0, totalQuestions - answeredCount);
    const question = questions[currentIdx];

    if (error) {
        return (
            <div className="h-screen flex items-center justify-center bg-rose-50 text-rose-800 p-8 text-center">
                <div className="max-w-lg space-y-3">
                    <AlertTriangle className="w-8 h-8 mx-auto" />
                    <p className="font-bold">Exam workspace could not load.</p>
                    <p className="text-sm">{error}</p>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-100 flex items-center justify-center">
                <div className="text-sm font-bold text-gray-600 uppercase tracking-wider">Preparing exam workspace...</div>
            </div>
        );
    }

    if (!question) {
        return (
            <div className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-white border border-gray-200 rounded-lg shadow-md p-6 text-center space-y-4">
                    <AlertTriangle className="w-8 h-8 mx-auto text-amber-600" />
                    <p className="font-bold text-gray-900">No questions were loaded.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100 font-sans flex flex-col relative overflow-hidden">
            {isPaused && (
                <div className="fixed inset-0 z-[120] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-6">
                    <div className="max-w-lg w-full bg-white rounded-lg border border-gray-200 shadow-xl p-8 text-center">
                        <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center">
                            <Lock className="w-8 h-8" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 uppercase tracking-wide">Examination Paused</h2>
                        <p className="text-sm text-gray-600 mt-3">The invigilator has temporarily paused all terminals.</p>
                    </div>
                </div>
            )}

            {/* Calculator Overlay */}
            {showCalculator && (
                <div className="fixed top-20 right-6 z-[100] w-64 bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 overflow-hidden select-none animate-in fade-in zoom-in duration-200">
                    <div className="bg-slate-800 px-4 py-3 flex items-center justify-between border-b border-slate-700">
                        <div className="flex items-center gap-2 text-slate-300">
                            <CalcIcon className="w-4 h-4" />
                            <span className="text-xs font-bold uppercase tracking-wider">Calculator</span>
                        </div>
                        <button onClick={() => setShowCalculator(false)} className="text-slate-500 hover:text-white transition-colors">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="p-4 bg-black/40 text-right">
                        <div className="text-[10px] text-slate-500 h-4 uppercase font-bold">
                            {calcMemory !== null && `${calcMemory} ${calcOperator || ''}`}
                        </div>
                        <div className="text-3xl font-mono text-emerald-400 overflow-hidden truncate">
                            {calcDisplay}
                        </div>
                    </div>
                    <div className="p-3 grid grid-cols-4 gap-2 bg-slate-900">
                        <button onClick={clearCalc} className="col-span-2 py-3 rounded-lg bg-rose-900/30 text-rose-400 font-bold hover:bg-rose-900/50 transition-colors">C</button>
                        <button onClick={() => performOperation('/')} className="py-3 rounded-lg bg-slate-800 text-blue-400 font-bold hover:bg-slate-700">÷</button>
                        <button onClick={() => performOperation('*')} className="py-3 rounded-lg bg-slate-800 text-blue-400 font-bold hover:bg-slate-700">×</button>
                        
                        {[7, 8, 9].map(n => <button key={n} onClick={() => inputDigit(String(n))} className="py-3 rounded-lg bg-slate-800 text-white font-bold hover:bg-slate-700">{n}</button>)}
                        <button onClick={() => performOperation('-')} className="py-3 rounded-lg bg-slate-800 text-blue-400 font-bold hover:bg-slate-700">−</button>
                        
                        {[4, 5, 6].map(n => <button key={n} onClick={() => inputDigit(String(n))} className="py-3 rounded-lg bg-slate-800 text-white font-bold hover:bg-slate-700">{n}</button>)}
                        <button onClick={() => performOperation('+')} className="py-3 rounded-lg bg-slate-800 text-blue-400 font-bold hover:bg-slate-700">+</button>
                        
                        {[1, 2, 3].map(n => <button key={n} onClick={() => inputDigit(String(n))} className="py-3 rounded-lg bg-slate-800 text-white font-bold hover:bg-slate-700">{n}</button>)}
                        <button onClick={() => performOperation('=')} className="row-span-2 py-3 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-500">=</button>
                        
                        <button onClick={() => inputDigit('0')} className="col-span-2 py-3 rounded-lg bg-slate-800 text-white font-bold hover:bg-slate-700">0</button>
                        <button onClick={inputDot} className="py-3 rounded-lg bg-slate-800 text-white font-bold hover:bg-slate-700">.</button>
                    </div>
                </div>
            )}

            <header className="bg-blue-900 border-b border-blue-800 px-4 md:px-6 py-3 shrink-0">
                <div className="max-w-[1400px] mx-auto flex flex-wrap gap-3 items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => setSidebarOpen((prev) => !prev)} className="md:hidden p-2 rounded border border-blue-700 text-blue-100 hover:bg-blue-800">
                            <Menu className="w-4 h-4" />
                        </button>
                        <div>
                            <p className="text-[11px] text-blue-200 uppercase tracking-[0.2em] font-semibold">CBT Examination</p>
                            <h1 className="text-sm md:text-base font-bold text-white">{examDetails?.subject || examDetails?.name || 'Exam Room'}</h1>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2 items-center">
                        <button 
                            onClick={() => setShowCalculator(!showCalculator)}
                            className={`flex items-center gap-2 px-3 py-1 rounded text-xs font-bold border transition-colors ${showCalculator ? 'bg-white text-blue-900 border-white' : 'bg-blue-800 text-blue-100 border-blue-700 hover:bg-blue-700'}`}
                        >
                            <CalcIcon className="w-3.5 h-3.5" />
                            Calculator
                        </button>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-blue-700 bg-blue-800 text-blue-100 text-xs font-semibold">
                            <UserCircle className="w-3.5 h-3.5" />
                            {student?.admissionNo || 'Candidate'}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border ${isOnline ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                            {isOnline ? 'Connected' : 'Offline'}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded text-xs font-semibold border ${saveState === 'saving' ? 'bg-amber-50 text-amber-700 border-amber-200' : saveState === 'error' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                            {saveState === 'saving' ? <Save className="w-3.5 h-3.5 animate-pulse" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            {saveState === 'saving' ? 'Saving' : `Saved${lastSavedAt ? ` ${lastSavedAt.toLocaleTimeString()}` : ''}`}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded border text-sm font-bold ${timeLeft <= 300 ? 'bg-rose-600 text-white border-rose-600 animate-pulse' : 'bg-slate-900 text-white border-slate-900'}`}>
                            <Clock className="w-4 h-4" />
                            {formatTime(timeLeft)}
                        </span>
                    </div>
                </div>
            </header>

            <main className="flex-1 overflow-hidden">
                <div className="max-w-[1400px] mx-auto h-full flex">
                    <section className="flex-1 overflow-y-auto p-4 md:p-6">
                        <div className="space-y-4">
                            <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
                                <div className="border-b border-gray-200 px-4 md:px-6 py-4 bg-gray-50 flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Question {currentIdx + 1} of {totalQuestions}</p>
                                        <p className="text-sm text-gray-500 mt-1">Marks: <span className="font-bold text-gray-800">{question.marks || 0}</span></p>
                                    </div>
                                </div>

                                <div className="px-4 md:px-6 py-8">
                                    <p className="text-base md:text-lg text-gray-900 leading-relaxed whitespace-pre-wrap mb-8">{question.content}</p>

                                    <div className="mt-6 space-y-3">
                                        {(question.options || []).map((opt: any, index: number) => {
                                            const isSelected = answers[question.id] === opt.id;
                                            const letter = ['A', 'B', 'C', 'D', 'E'][index] || String(index + 1);
                                            return (
                                                <button
                                                    key={opt.id}
                                                    onClick={() => handleSelectOption(question.id, opt.id)}
                                                    className={`w-full text-left border rounded-lg px-4 py-3 transition-colors ${isSelected ? 'border-blue-600 bg-blue-50 shadow-sm' : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50/30'}`}
                                                >
                                                    <div className="flex items-start gap-4">
                                                        <span className={`w-7 h-7 shrink-0 rounded-full border flex items-center justify-center text-xs font-bold ${isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'bg-gray-50 border-gray-300 text-gray-600'}`}>
                                                            {letter}
                                                        </span>
                                                        <span className="text-sm md:text-base text-gray-900 leading-relaxed">{opt.content}</span>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="px-4 md:px-6 py-4 border-t border-gray-200 bg-gray-50 flex items-center justify-between gap-2">
                                    <button
                                        onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                                        disabled={currentIdx === 0}
                                        className="inline-flex items-center px-4 py-2 rounded border border-gray-300 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        <ChevronLeft className="w-4 h-4 mr-1" />
                                        Previous
                                    </button>

                                    {currentIdx === totalQuestions - 1 ? (
                                        <button onClick={goToReview} className="inline-flex items-center px-5 py-2 rounded text-sm font-bold text-white bg-green-600 hover:bg-green-700 shadow-sm">
                                            Review & Submit
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => setCurrentIdx((prev) => Math.min(totalQuestions - 1, prev + 1))}
                                            className="inline-flex items-center px-5 py-2 rounded text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm"
                                        >
                                            Next
                                            <ChevronRight className="w-4 h-4 ml-1" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </section>

                    <aside className={`${sidebarOpen ? 'block' : 'hidden'} md:block w-72 border-l border-gray-200 bg-white overflow-y-auto`}>
                        <div className="p-4 border-b border-gray-200 bg-gray-50">
                            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Exam Navigator</p>
                            <div className="grid grid-cols-2 gap-2 mt-2">
                                <div className="bg-white border border-gray-200 rounded p-1.5 text-center">
                                    <p className="text-[9px] text-gray-400 uppercase">Answered</p>
                                    <p className="text-sm font-bold text-emerald-700">{answeredCount}</p>
                                </div>
                                <div className="bg-white border border-gray-200 rounded p-1.5 text-center">
                                    <p className="text-[9px] text-gray-400 uppercase">Left</p>
                                    <p className="text-sm font-bold text-amber-700">{unansweredCount}</p>
                                </div>
                            </div>
                        </div>

                        <div className="p-3">
                            <div className="grid grid-cols-6 gap-1.5">
                                {questions.map((q, idx) => {
                                    const isCurrent = idx === currentIdx;
                                    const isAnswered = !!answers[q.id];
                                    let base = 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50';
                                    if (isCurrent) base = 'bg-blue-600 text-white border-blue-600 shadow-sm';
                                    else if (isAnswered) base = 'bg-emerald-50 text-emerald-700 border-emerald-200';

                                    return (
                                        <button
                                            key={q.id}
                                            onClick={() => setCurrentIdx(idx)}
                                            className={`w-full aspect-square flex items-center justify-center rounded text-[10px] font-black border transition-all ${base}`}
                                        >
                                            {idx + 1}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="p-3 border-t border-gray-200 mt-auto">
                            <button onClick={goToReview} className="w-full py-2.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2">
                                <CheckCircle2 className="w-4 h-4" />
                                Finish Exam
                            </button>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    );
}
