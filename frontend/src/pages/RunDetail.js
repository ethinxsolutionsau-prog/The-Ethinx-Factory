import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { runsAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  CheckCircle2,
  XCircle,
  Play,
  Clock,
  ArrowLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';

const RunDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [run, setRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadRun();
    const interval = setInterval(loadRun, 3000); // Auto-refresh every 3 seconds
    return () => clearInterval(interval);
  }, [id]);

  const loadRun = async () => {
    try {
      const response = await runsAPI.get(id);
      setRun(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load run details');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'success':
        return (
          <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-sm">
            <CheckCircle2 className="w-4 h-4 mr-1" />
            Success
          </Badge>
        );
      case 'failed':
        return (
          <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-sm">
            <XCircle className="w-4 h-4 mr-1" />
            Failed
          </Badge>
        );
      case 'running':
        return (
          <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-sm animate-pulse">
            <Play className="w-4 h-4 mr-1" />
            Running
          </Badge>
        );
      case 'queued':
        return (
          <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-sm">
            <Clock className="w-4 h-4 mr-1" />
            Queued
          </Badge>
        );
      default:
        return null;
    }
  };

  const getStepStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-green-400" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-400" />;
      case 'running':
        return <Play className="w-5 h-5 text-blue-400 animate-pulse" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds) return 'N/A';
    if (seconds < 60) return `${seconds.toFixed(2)}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(2);
    return `${minutes}m ${secs}s`;
  };

  const calculateStepDuration = (step) => {
    if (!step.start_time || !step.end_time) return null;
    const start = new Date(step.start_time);
    const end = new Date(step.end_time);
    return ((end - start) / 1000).toFixed(2);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 text-xl">Loading run details...</div>
      </div>
    );
  }

  if (!run) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-red-400 text-xl">Run not found</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="run-detail-page">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            onClick={() => navigate('/runs')}
            variant="ghost"
            size="sm"
            className="text-gray-400"
            data-testid="back-to-runs-button"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-100">{run.workflow_name}</h1>
            <p className="text-gray-400 mt-1">Run execution details</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {getStatusBadge(run.status)}
          <Button
            onClick={loadRun}
            variant="outline"
            size="sm"
            className="border-gray-700 text-gray-300"
            data-testid="refresh-run-button"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {error && (
        <Alert className="bg-red-500/10 border-red-500/50 text-red-400">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Run Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gray-900 border-gray-800" data-testid="run-status-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">Status</CardTitle>
          </CardHeader>
          <CardContent>
            {getStatusBadge(run.status)}
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800" data-testid="run-duration-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">Duration</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-100">
              {formatDuration(run.duration)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800" data-testid="run-steps-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">Steps</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-100">
              {run.steps_log?.length || 0}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800" data-testid="run-time-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">Started</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-gray-300">
              {run.start_time
                ? formatDistanceToNow(new Date(run.start_time), { addSuffix: true })
                : 'Not started'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Error Message */}
      {run.error && (
        <Alert className="bg-red-500/10 border-red-500/50 text-red-400" data-testid="run-error-alert">
          <AlertDescription>
            <strong>Error:</strong> {run.error}
          </AlertDescription>
        </Alert>
      )}

      {/* Step Logs */}
      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="text-gray-100">Step-by-Step Execution Log</CardTitle>
        </CardHeader>
        <CardContent>
          {run.steps_log?.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No steps executed yet</p>
          ) : (
            <div className="space-y-4" data-testid="steps-log-list">
              {run.steps_log?.map((step, index) => (
                <div
                  key={step.step_id}
                  className="bg-gray-800 border border-gray-700 rounded-lg p-4"
                  data-testid={`step-log-${index}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      {getStepStatusIcon(step.status)}
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-gray-300 font-medium">{step.step_name}</span>
                          <ChevronRight className="w-4 h-4 text-gray-500" />
                          <Badge variant="outline" className="bg-gray-900 border-gray-600 text-gray-400 text-xs">
                            {step.step_type}
                          </Badge>
                        </div>
                        {step.start_time && (
                          <p className="text-xs text-gray-500 mt-1">
                            {format(new Date(step.start_time), 'HH:mm:ss')}
                            {step.end_time && ` - ${format(new Date(step.end_time), 'HH:mm:ss')}`}
                            {calculateStepDuration(step) && ` (${calculateStepDuration(step)}s)`}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge
                      className={
                        step.status === 'success'
                          ? 'bg-green-500/20 text-green-400 border-green-500/30'
                          : step.status === 'failed'
                          ? 'bg-red-500/20 text-red-400 border-red-500/30'
                          : step.status === 'running'
                          ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                          : 'bg-gray-500/20 text-gray-400 border-gray-500/30'
                      }
                    >
                      {step.status}
                    </Badge>
                  </div>

                  {/* Step Input */}
                  {step.input && Object.keys(step.input).length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs text-gray-400 mb-2 font-medium">Input:</p>
                      <pre className="bg-gray-900 p-3 rounded text-xs text-gray-300 overflow-x-auto border border-gray-700">
                        {JSON.stringify(step.input, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* Step Output */}
                  {step.output && (
                    <div className="mt-3">
                      <p className="text-xs text-gray-400 mb-2 font-medium">Output:</p>
                      <pre className="bg-gray-900 p-3 rounded text-xs text-cyan-300 overflow-x-auto border border-gray-700">
                        {typeof step.output === 'string'
                          ? step.output
                          : JSON.stringify(step.output, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* Step Error */}
                  {step.error && (
                    <div className="mt-3">
                      <p className="text-xs text-red-400 mb-2 font-medium">Error:</p>
                      <pre className="bg-red-500/10 p-3 rounded text-xs text-red-400 overflow-x-auto border border-red-500/30">
                        {step.error}
                      </pre>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default RunDetail;
