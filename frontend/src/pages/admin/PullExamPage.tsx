import { useEffect, useState } from 'react';
import axios from 'axios';
import { DownloadCloud, RefreshCw, Server, Wifi, CheckCircle2, AlertTriangle, Copy, MonitorSmartphone } from 'lucide-react';
import { getAdminAuthConfig } from '../../utils/adminAuth';

const API_BASE = '/api';

type AccessInfo = {
    hostname: string;
    port: number;
    ipv4Addresses: string[];
    studentPortalUrl: string;
    adminPortalUrl: string;
};

export default function PullExamPage() {
    const [cloudUrl, setCloudUrl] = useState('http://localhost:3000');
    const [syncKey, setSyncKey] = useState('');
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error' | 'idle'; message: string }>({ type: 'idle', message: '' });
    const [randomizeQuestions, setRandomizeQuestions] = useState(true);
    const [randomizeOptions, setRandomizeOptions] = useState(true);
    const [savingConfig, setSavingConfig] = useState(false);
    const [accessInfo, setAccessInfo] = useState<AccessInfo | null>(null);

    const loadRandomization = async () => {
        try {
            const res = await axios.get(`${API_BASE}/admin/randomization`, getAdminAuthConfig());
            setRandomizeQuestions(!!res.data.randomizeQuestions);
            setRandomizeOptions(!!res.data.randomizeOptions);
        } catch {
            // no-op
        }
    };

    const loadAccessInfo = async () => {
        try {
            const res = await axios.get(`${API_BASE}/admin/access-info`, getAdminAuthConfig());
            setAccessInfo(res.data);
        } catch {
            setAccessInfo(null);
        }
    };

    const copyText = async (value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setStatus({ type: 'success', message: 'Copied to clipboard.' });
        } catch {
            setStatus({ type: 'error', message: 'Copy failed. Please copy manually.' });
        }
    };

    useEffect(() => {
        loadRandomization();
        loadAccessInfo();
    }, []);

    const saveRandomization = async () => {
        try {
            setSavingConfig(true);
            await axios.post(`${API_BASE}/admin/randomization`, {
                randomizeQuestions,
                randomizeOptions,
            }, getAdminAuthConfig());
            setStatus({ type: 'success', message: 'Randomization settings saved.' });
        } catch (error: any) {
            setStatus({ type: 'error', message: error.response?.data?.error || 'Failed to save randomization settings.' });
        } finally {
            setSavingConfig(false);
        }
    };

    const handleSync = async () => {
        setLoading(true);
        setStatus({ type: 'idle', message: '' });
        try {
            const res = await axios.post(`${API_BASE}/sync`, { cloudUrl, syncKey }, getAdminAuthConfig());
            setStatus({
                type: 'success',
                message: `${res.data.studentCount} candidates and ${res.data.questionCount} questions synced successfully.`,
            });
        } catch (error: any) {
            setStatus({
                type: 'error',
                message: error.response?.data?.error || error.message,
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white border border-gray-200 rounded p-5">
                <h2 className="text-lg font-bold text-gray-900">Provision Local Node</h2>
                <p className="text-sm text-gray-500 mt-1">Download roster and exam package from the campus server.</p>
            </div>

            {status.type !== 'idle' && (
                <div className={`rounded border p-3 flex items-start gap-2 ${
                    status.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                    {status.type === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5" /> : <AlertTriangle className="w-4 h-4 mt-0.5" />}
                    <p className="text-sm">{status.message}</p>
                </div>
            )}

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <div className="bg-white border border-gray-200 rounded p-5 space-y-4">
                    <div>
                        <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Pull Exam Package</h3>
                        <p className="text-xs text-gray-500 mt-1">Use the campus endpoint and synchronization key to provision this node.</p>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Campus Endpoint</label>
                        <div className="relative">
                            <Server className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                value={cloudUrl}
                                onChange={(e) => setCloudUrl(e.target.value)}
                                className="w-full pl-9 pr-3 py-2.5 rounded border border-gray-300 bg-gray-50 text-sm focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wider">Synchronization Key</label>
                        <div className="relative">
                            <Wifi className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                value={syncKey}
                                onChange={(e) => setSyncKey(e.target.value.toUpperCase())}
                                className="w-full pl-9 pr-3 py-2.5 rounded border border-gray-300 bg-gray-50 text-sm font-mono tracking-wider focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                placeholder="EXAM-XXXX-XXXX"
                            />
                        </div>
                    </div>

                    <button
                        onClick={handleSync}
                        disabled={loading || !syncKey}
                        className="w-full py-2.5 px-4 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <DownloadCloud className="w-4 h-4" />}
                        {loading ? 'Syncing...' : 'Pull Exam Package'}
                    </button>
                </div>

                <div className="bg-white border border-gray-200 rounded p-5 space-y-3">
                    <div className="flex items-center gap-2">
                        <MonitorSmartphone className="w-4 h-4 text-blue-700" />
                        <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Exam Access Info</h3>
                    </div>
                    <p className="text-sm text-gray-700">
                        On student computers, open the Student URL below in browser.
                    </p>
                    <div className="space-y-2">
                        <div className="rounded border border-gray-200 bg-gray-50 p-3 flex items-center justify-between gap-3">
                            <div>
                                <p className="text-xs text-gray-500 uppercase tracking-wider">Student Portal URL</p>
                                <p className="text-sm font-mono text-gray-800 break-all">{accessInfo?.studentPortalUrl || `http://localhost:${accessInfo?.port || 4000}`}</p>
                            </div>
                            <button
                                onClick={() => copyText(accessInfo?.studentPortalUrl || `http://localhost:${accessInfo?.port || 4000}`)}
                                className="px-2.5 py-1.5 rounded border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 inline-flex items-center gap-1"
                            >
                                <Copy className="w-3 h-3" />
                                Copy
                            </button>
                        </div>
                        <div className="rounded border border-gray-200 bg-gray-50 p-3 flex items-center justify-between gap-3">
                            <div>
                                <p className="text-xs text-gray-500 uppercase tracking-wider">Admin Portal URL</p>
                                <p className="text-sm font-mono text-gray-800 break-all">{accessInfo?.adminPortalUrl || `http://localhost:${accessInfo?.port || 4000}/admin/login`}</p>
                            </div>
                            <button
                                onClick={() => copyText(accessInfo?.adminPortalUrl || `http://localhost:${accessInfo?.port || 4000}/admin/login`)}
                                className="px-2.5 py-1.5 rounded border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 inline-flex items-center gap-1"
                            >
                                <Copy className="w-3 h-3" />
                                Copy
                            </button>
                        </div>
                    </div>
                    <div className="text-xs text-gray-600 space-y-1">
                        <p><span className="font-semibold">Host Computer:</span> {accessInfo?.hostname || 'Unknown host'}</p>
                        <p><span className="font-semibold">Detected LAN IP(s):</span> {accessInfo?.ipv4Addresses?.length ? accessInfo.ipv4Addresses.join(', ') : 'No external IPv4 detected'}</p>
                        <p>Ensure student computers are on the same LAN and firewall allows port {accessInfo?.port || 4000}.</p>
                    </div>
                </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
                <div className="bg-white border border-gray-200 rounded p-5">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Important</p>
                    <p className="text-sm text-gray-700 leading-relaxed">
                        Do not run provisioning while an exam is active. It can overwrite current local data.
                    </p>
                </div>

                <div className="bg-white border border-gray-200 rounded p-5 space-y-3">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Randomization</p>
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                            type="checkbox"
                            checked={randomizeQuestions}
                            onChange={(e) => setRandomizeQuestions(e.target.checked)}
                        />
                        Shuffle question order per student
                    </label>
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                            type="checkbox"
                            checked={randomizeOptions}
                            onChange={(e) => setRandomizeOptions(e.target.checked)}
                        />
                        Shuffle option order per question
                    </label>
                    <button
                        onClick={saveRandomization}
                        disabled={savingConfig}
                        className="w-full py-2 px-3 rounded border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
                    >
                        {savingConfig ? 'Saving...' : 'Save Randomization Settings'}
                    </button>
                </div>
            </div>
        </div>
    );
}
