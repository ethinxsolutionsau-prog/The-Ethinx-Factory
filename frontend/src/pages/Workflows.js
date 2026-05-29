import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { workflowsAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Plus,
  Play,
  Edit,
  Trash2,
  CheckCircle2,
  XCircle,
  Circle,
  MoreVertical,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDistanceToNow } from 'date-fns';

const Workflows = () => {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Note: setState functions (setWorkflows, setError, setLoading) are stable references
  // and do not need to be in the dependency array per React documentation
  const loadWorkflows = useCallback(async () => {
    try {
      const response = await workflowsAPI.list();
      setWorkflows(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load workflows');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadWorkflows();
  }, [loadWorkflows]);

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      await workflowsAPI.delete(id);
      setWorkflows(workflows.filter((w) => w.id !== id));
    } catch (err) {
      alert('Failed to delete workflow');
    }
  };

  const getStatusBadge = (workflow) => {
    if (workflow.status === 'active') {
      return (
        <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Active
        </Badge>
      );
    }
    return (
      <Badge className="bg-gray-500/20 text-gray-400 border-gray-500/30">
        <Circle className="w-3 h-3 mr-1" />
        Inactive
      </Badge>
    );
  };

  const getLastRunBadge = (status) => {
    if (!status) return null;
    if (status === 'success') {
      return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Success</Badge>;
    }
    if (status === 'failed') {
      return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Failed</Badge>;
    }
    return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">{status}</Badge>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 text-xl">Loading workflows...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="workflows-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-100">Workflows</h1>
          <p className="text-gray-400 mt-1">Design and manage your automation workflows</p>
        </div>
        <Button
          onClick={() => navigate('/workflows/new')}
          className="bg-cyan-500 hover:bg-cyan-600 text-white"
          data-testid="create-workflow-button"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Workflow
        </Button>
      </div>

      {error && (
        <Alert className="bg-red-500/10 border-red-500/50 text-red-400">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {workflows.length === 0 ? (
        <Card className="bg-gray-900 border-gray-800">
          <CardContent className="py-16 text-center">
            <div className="text-gray-500 mb-4">
              <Circle className="w-16 h-16 mx-auto mb-4" />
              <p className="text-lg">No workflows yet</p>
              <p className="text-sm mt-2">Create your first workflow to get started</p>
            </div>
            <Button
              onClick={() => navigate('/workflows/new')}
              className="bg-cyan-500 hover:bg-cyan-600 mt-4"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Workflow
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {workflows.map((workflow) => (
            <Card
              key={workflow.id}
              className="bg-gray-900 border-gray-800 hover:border-cyan-500/30 transition-colors cursor-pointer"
              onClick={() => navigate(`/workflows/${workflow.id}`)}
              data-testid={`workflow-card-${workflow.id}`}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0 mr-4">
                    <div className="flex items-center space-x-3 mb-2">
                      <CardTitle className="text-xl text-gray-100">{workflow.name}</CardTitle>
                      {getStatusBadge(workflow)}
                    </div>
                    <CardDescription className="text-gray-400">
                      {workflow.description || 'No description'}
                    </CardDescription>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="sm" data-testid={`workflow-menu-${workflow.id}`}>
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="bg-gray-800 border-gray-700">
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/workflows/${workflow.id}`);
                        }}
                        className="text-gray-300 hover:bg-gray-700"
                      >
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/workflows/${workflow.id}/run`);
                        }}
                        className="text-cyan-400 hover:bg-cyan-500/10"
                      >
                        <Play className="w-4 h-4 mr-2" />
                        Run
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(workflow.id, workflow.name);
                        }}
                        className="text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center space-x-6 text-gray-400">
                    <div>
                      <span className="font-medium">{workflow.steps?.length || 0}</span> steps
                    </div>
                    {workflow.tags?.length > 0 && (
                      <div className="flex items-center space-x-2">
                        {workflow.tags.slice(0, 3).map((tag) => (
                          <Badge
                            key={`${workflow.id}-${tag}`}
                            variant="outline"
                            className="text-xs bg-gray-800 border-gray-700 text-gray-400"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center space-x-4 text-gray-400">
                    {workflow.last_run && (
                      <div className="text-xs">
                        Last run: {formatDistanceToNow(new Date(workflow.last_run), { addSuffix: true })}
                      </div>
                    )}
                    {workflow.last_run_status && getLastRunBadge(workflow.last_run_status)}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Workflows;
