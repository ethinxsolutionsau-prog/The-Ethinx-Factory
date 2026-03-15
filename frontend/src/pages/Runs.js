import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  RefreshCw,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const Runs = () => {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    loadRuns();
    const interval = setInterval(loadRuns, 5000); // Auto-refresh every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const loadRuns = async () => {
    try {
      const response = await runsAPI.list();
      setRuns(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load runs');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'success':
        return (
          <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Success
          </Badge>
        );
      case 'failed':
        return (
          <Badge className="bg-red-500/20 text-red-400 border-red-500/30">
            <XCircle className="w-3 h-3 mr-1" />
            Failed
          </Badge>
        );
      case 'running':
        return (
          <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 animate-pulse">
            <Play className="w-3 h-3 mr-1" />
            Running
          </Badge>
        );
      case 'queued':
        return (
          <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">
            <Clock className="w-3 h-3 mr-1" />
            Queued
          </Badge>
        );
      default:
        return null;
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds) return 'N/A';
    if (seconds < 60) return `${seconds.toFixed(1)}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(0);
    return `${minutes}m ${secs}s`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 text-xl">Loading runs...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="runs-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-100">Runs</h1>
          <p className="text-gray-400 mt-1">View workflow execution history and logs</p>
        </div>
        <Button
          onClick={loadRuns}
          variant="outline"
          className="border-gray-700 text-gray-300"
          data-testid="refresh-runs-button"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {error && (
        <Alert className="bg-red-500/10 border-red-500/50 text-red-400">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {runs.length === 0 ? (
        <Card className="bg-gray-900 border-gray-800">
          <CardContent className="py-16 text-center">
            <div className="text-gray-500 mb-4">
              <Play className="w-16 h-16 mx-auto mb-4" />
              <p className="text-lg">No runs yet</p>
              <p className="text-sm mt-2">Create and run a workflow to see execution history here</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle className="text-gray-100">Execution History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2" data-testid="runs-list">
              {runs.map((run) => (
                <div
                  key={run.id}
                  onClick={() => navigate(`/runs/${run.id}`)}
                  className="flex items-center justify-between p-4 bg-gray-800 hover:bg-gray-750 rounded-lg cursor-pointer transition-colors border border-gray-700 hover:border-cyan-500/30"
                  data-testid={`run-item-${run.id}`}
                >
                  <div className="flex items-center space-x-4 flex-1 min-w-0">
                    {getStatusBadge(run.status)}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-200 truncate">
                        {run.workflow_name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {run.start_time
                          ? formatDistanceToNow(new Date(run.start_time), { addSuffix: true })
                          : 'Not started'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-6 text-sm text-gray-400">
                    <div>
                      <span className="text-gray-500">Duration:</span>{' '}
                      <span className="text-gray-300">{formatDuration(run.duration)}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">Steps:</span>{' '}
                      <span className="text-gray-300">{run.steps_log?.length || 0}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Runs;
