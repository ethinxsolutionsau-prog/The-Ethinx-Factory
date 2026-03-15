import { useState, useEffect } from 'react';
import { dashboardAPI } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Activity as ActivityIcon, RefreshCw } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Button } from '@/components/ui/button';

const Activity = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadActivity();
  }, []);

  const loadActivity = async () => {
    try {
      const response = await dashboardAPI.get();
      setActivities(response.data.recent_activity || []);
      setError('');
    } catch (err) {
      setError('Failed to load activity');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getActionColor = (action) => {
    if (action.includes('created')) return 'text-green-400';
    if (action.includes('deleted')) return 'text-red-400';
    if (action.includes('updated')) return 'text-blue-400';
    if (action.includes('failed')) return 'text-red-400';
    if (action.includes('completed')) return 'text-green-400';
    return 'text-gray-400';
  };

  const getActionBadge = (action) => {
    if (action.includes('created')) {
      return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Created</Badge>;
    }
    if (action.includes('deleted')) {
      return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Deleted</Badge>;
    }
    if (action.includes('updated')) {
      return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">Updated</Badge>;
    }
    if (action.includes('failed')) {
      return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Failed</Badge>;
    }
    if (action.includes('completed')) {
      return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Completed</Badge>;
    }
    return <Badge className="bg-gray-500/20 text-gray-400 border-gray-500/30">Activity</Badge>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 text-xl">Loading activity...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="activity-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-100">Activity Log</h1>
          <p className="text-gray-400 mt-1">Track all actions and events in your workspace</p>
        </div>
        <Button
          onClick={loadActivity}
          variant="outline"
          className="border-gray-700 text-gray-300"
          data-testid="refresh-activity-button"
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

      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="text-gray-100">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <ActivityIcon className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg">No activity yet</p>
              <p className="text-sm mt-2">Your workspace activity will appear here</p>
            </div>
          ) : (
            <div className="space-y-3" data-testid="activity-list">
              {activities.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start justify-between p-4 bg-gray-800 rounded-lg border border-gray-700"
                  data-testid={`activity-item-${activity.id}`}
                >
                  <div className="flex items-start space-x-3 flex-1">
                    <ActivityIcon className={`w-5 h-5 mt-1 ${getActionColor(activity.action)}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 mb-1">
                        <p className="text-sm font-medium text-gray-200">
                          {activity.action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </p>
                        {getActionBadge(activity.action)}
                      </div>
                      <p className="text-xs text-gray-400">
                        {activity.entity_type}: {activity.entity_id}
                      </p>
                      {activity.details && Object.keys(activity.details).length > 0 && (
                        <div className="mt-2 text-xs text-gray-500">
                          {Object.entries(activity.details).map(([key, value]) => (
                            <span key={key} className="mr-3">
                              {key}: <span className="text-cyan-400">{value}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 whitespace-nowrap ml-4">
                    {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Activity;
