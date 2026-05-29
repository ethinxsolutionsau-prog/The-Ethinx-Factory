import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { dashboardAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Activity,
  Workflow,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  Plus,
  AlertCircle,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const Cockpit = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Note: setState functions are stable per React documentation
  const loadDashboard = useCallback(async () => {
    try {
      const response = await dashboardAPI.get();
      setData(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load dashboard data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(loadDashboard, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, [loadDashboard]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'success':
        return 'text-green-400';
      case 'failed':
        return 'text-red-400';
      case 'running':
        return 'text-blue-400';
      case 'queued':
        return 'text-amber-400';
      default:
        return 'text-gray-400';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-green-400" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-400" />;
      case 'running':
        return <Play className="w-5 h-5 text-blue-400 animate-pulse" />;
      case 'queued':
        return <Clock className="w-5 h-5 text-amber-400" />;
      default:
        return <Activity className="w-5 h-5 text-gray-400" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 text-xl">Loading cockpit...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8" data-testid="cockpit-dashboard">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-100">Cockpit</h1>
          <p className="text-gray-400 mt-1">Monitor and manage your workflows</p>
        </div>
        <div className="flex space-x-3">
          <Button
            onClick={() => navigate('/workflows/new')}
            className="bg-cyan-500 hover:bg-cyan-600 text-white"
            data-testid="create-workflow-button"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create Workflow
          </Button>
        </div>
      </div>

      {error && (
        <Alert className="bg-red-500/10 border-red-500/50 text-red-400">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-gray-900 border-gray-800" data-testid="stat-workflows-total">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">Total Workflows</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-3">
              <Workflow className="w-8 h-8 text-cyan-400" />
              <div className="text-3xl font-bold text-gray-100">{data?.stats?.workflows_total || 0}</div>
            </div>
            <p className="text-sm text-gray-500 mt-2">
              {data?.stats?.workflows_active || 0} active
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800" data-testid="stat-workflows-running">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">Running Now</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-3">
              <Play className="w-8 h-8 text-blue-400 animate-pulse" />
              <div className="text-3xl font-bold text-gray-100">{data?.stats?.workflows_running || 0}</div>
            </div>
            <p className="text-sm text-gray-500 mt-2">Active executions</p>
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800" data-testid="stat-runs-today">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">Runs Today</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-3">
              <TrendingUp className="w-8 h-8 text-green-400" />
              <div className="text-3xl font-bold text-gray-100">{data?.stats?.runs_today || 0}</div>
            </div>
            <p className="text-sm text-gray-500 mt-2">
              {data?.stats?.runs_total || 0} total runs
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800" data-testid="stat-success-rate">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">Success Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-3">
              <CheckCircle2 className="w-8 h-8 text-green-400" />
              <div className="text-3xl font-bold text-gray-100">{data?.stats?.runs_success_rate || 0}%</div>
            </div>
            <p className="text-sm text-gray-500 mt-2">All-time average</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Runs */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle className="text-gray-100">Recent Runs</CardTitle>
            <CardDescription className="text-gray-400">Last 10 workflow executions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3" data-testid="recent-runs-list">
              {data?.recent_runs?.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No runs yet</p>
              ) : (
                data?.recent_runs?.slice(0, 10).map((run) => (
                  <div
                    key={run.id}
                    onClick={() => navigate(`/runs/${run.id}`)}
                    className="flex items-center justify-between p-3 bg-gray-800 hover:bg-gray-750 rounded-lg cursor-pointer transition-colors border border-gray-700"
                    data-testid={`run-item-${run.id}`}
                  >
                    <div className="flex items-center space-x-3 flex-1 min-w-0">
                      {getStatusIcon(run.status)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-200 truncate">
                          {run.workflow_name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {run.start_time
                            ? formatDistanceToNow(new Date(run.start_time), { addSuffix: true })
                            : 'Queued'}
                        </p>
                      </div>
                    </div>
                    <span className={`text-xs font-medium ${getStatusColor(run.status)} uppercase`}>
                      {run.status}
                    </span>
                  </div>
                ))
              )}
            </div>
            {data?.recent_runs?.length > 0 && (
              <Button
                onClick={() => navigate('/runs')}
                variant="ghost"
                className="w-full mt-4 text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10"
                data-testid="view-all-runs-button"
              >
                View All Runs
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Alerts & Activity */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle className="text-gray-100">Alerts & Activity</CardTitle>
            <CardDescription className="text-gray-400">Recent system events</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Alerts */}
              {data?.alerts?.length > 0 && (
                <div className="space-y-2" data-testid="alerts-list">
                  {data.alerts.slice(0, 5).map((alert) => (
                    <div
                      key={alert.entity_id || `alert-${alert.timestamp}`}
                      className="flex items-start space-x-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg"
                      data-testid={`alert-item-${alert.entity_id}`}
                    >
                      <AlertCircle className="w-5 h-5 text-red-400 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm text-red-400">{alert.message}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {formatDistanceToNow(new Date(alert.timestamp), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Activity Feed */}
              <div className="space-y-2" data-testid="activity-feed">
                {data?.recent_activity?.slice(0, 5).map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-start space-x-3 p-3 bg-gray-800 rounded-lg border border-gray-700"
                  >
                    <Activity className="w-4 h-4 text-cyan-400 mt-1" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-300">
                        {activity.action.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {(!data?.alerts?.length && !data?.recent_activity?.length) && (
                <p className="text-gray-500 text-center py-8">No recent activity</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="text-gray-100">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => navigate('/workflows/new')}
              className="bg-cyan-500 hover:bg-cyan-600"
              data-testid="quick-action-create-workflow"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Workflow
            </Button>
            <Button
              onClick={() => navigate('/workflows')}
              variant="outline"
              className="border-gray-700 text-gray-300 hover:bg-gray-800"
              data-testid="quick-action-view-workflows"
            >
              <Workflow className="w-4 h-4 mr-2" />
              View Workflows
            </Button>
            <Button
              onClick={() => navigate('/runs')}
              variant="outline"
              className="border-gray-700 text-gray-300 hover:bg-gray-800"
              data-testid="quick-action-view-runs"
            >
              <Play className="w-4 h-4 mr-2" />
              View Runs
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Cockpit;
