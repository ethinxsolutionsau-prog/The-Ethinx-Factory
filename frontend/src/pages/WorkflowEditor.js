import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { workflowsAPI, runsAPI, promptTemplatesAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Plus,
  Save,
  Play,
  Trash2,
  ArrowUp,
  ArrowDown,
  Loader2,
  ChevronRight,
} from 'lucide-react';

const WorkflowEditor = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = id === 'new';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState('active');
  const [steps, setSteps] = useState([]);
  const [expandedStep, setExpandedStep] = useState(null);
  
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  
  // Prompt templates
  const [promptTemplates, setPromptTemplates] = useState([]);

  // Note: id is from params, setState functions are stable
  const loadWorkflow = useCallback(async () => {
    try {
      const response = await workflowsAPI.get(id);
      const workflow = response.data;
      setName(workflow.name);
      setDescription(workflow.description);
      setTags(workflow.tags.join(', '));
      setStatus(workflow.status);
      setSteps(workflow.steps || []);
    } catch (err) {
      setError('Failed to load workflow');
    } finally {
      setLoading(false);
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Note: setState functions are stable
  const loadPromptTemplates = useCallback(async () => {
    try {
      const response = await promptTemplatesAPI.list();
      setPromptTemplates(response.data);
    } catch (err) {
      console.error('Failed to load prompt templates', err);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isNew) {
      loadWorkflow();
    }
    loadPromptTemplates();
  }, [isNew, loadWorkflow, loadPromptTemplates]);

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Workflow name is required');
      return;
    }

    setSaving(true);
    setError('');

    const data = {
      name,
      description,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      steps: steps.map((step, idx) => ({ ...step, order: idx })),
      status,
    };

    try {
      if (isNew) {
        const response = await workflowsAPI.create(data);
        navigate(`/workflows/${response.data.id}`);
      } else {
        await workflowsAPI.update(id, data);
        setError('');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save workflow');
    } finally {
      setSaving(false);
    }
  };

  const handleRun = async () => {
    if (isNew) {
      setError('Please save the workflow before running');
      return;
    }

    setRunning(true);
    try {
      const response = await runsAPI.create(id);
      navigate(`/runs/${response.data.id}`);
    } catch (err) {
      setError('Failed to start workflow');
    } finally {
      setRunning(false);
    }
  };

  const addStep = () => {
    const newStep = {
      id: `step-${Date.now()}`,
      name: 'New Step',
      type: 'log',
      config: {},
      order: steps.length,
    };
    setSteps([...steps, newStep]);
    setExpandedStep(newStep.id);
  };

  const updateStep = (stepId, updates) => {
    setSteps(steps.map((s) => (s.id === stepId ? { ...s, ...updates } : s)));
  };

  const deleteStep = (stepId) => {
    setSteps(steps.filter((s) => s.id !== stepId));
  };

  const moveStep = (index, direction) => {
    const newSteps = [...steps];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= steps.length) return;
    [newSteps[index], newSteps[newIndex]] = [newSteps[newIndex], newSteps[index]];
    setSteps(newSteps);
  };

  const renderStepConfig = (step) => {
    switch (step.type) {
      case 'ai':
        const useTemplate = step.config.mode === 'template';
        const selectedTemplate = promptTemplates.find(t => t.id === step.config.template_id);
        
        return (
          <div className="space-y-3">
            <div>
              <Label className="text-gray-300">Prompt Mode</Label>
              <Select
                value={step.config.mode || 'raw'}
                onValueChange={(value) =>
                  updateStep(step.id, { 
                    config: { 
                      ...step.config, 
                      mode: value,
                      template_id: null,
                      variables: {}
                    } 
                  })
                }
              >
                <SelectTrigger className="mt-1 bg-gray-800 border-gray-700 text-gray-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="raw">Custom Prompt</SelectItem>
                  <SelectItem value="template">Use Prompt Template</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {useTemplate ? (
              <>
                <div>
                  <Label className="text-gray-300">Select Template</Label>
                  <Select
                    value={step.config.template_id || ''}
                    onValueChange={(value) =>
                      updateStep(step.id, { 
                        config: { 
                          ...step.config, 
                          template_id: value,
                          variables: {}
                        } 
                      })
                    }
                  >
                    <SelectTrigger className="mt-1 bg-gray-800 border-gray-700 text-gray-100">
                      <SelectValue placeholder="Choose a template" />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-800 border-gray-700">
                      {promptTemplates.map((tmpl) => (
                        <SelectItem key={tmpl.id} value={tmpl.id}>
                          {tmpl.name} ({tmpl.category})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedTemplate && selectedTemplate.variables.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-gray-300">Template Variables</Label>
                    {selectedTemplate.variables.map((variable) => (
                      <div key={variable.name}>
                        <Label className="text-gray-400 text-xs">
                          {variable.name} {variable.required && <span className="text-red-400">*</span>}
                        </Label>
                        <Input
                          value={step.config.variables?.[variable.name] || ''}
                          onChange={(e) =>
                            updateStep(step.id, {
                              config: {
                                ...step.config,
                                variables: {
                                  ...(step.config.variables || {}),
                                  [variable.name]: e.target.value
                                }
                              }
                            })
                          }
                          className="mt-1 bg-gray-800 border-gray-700 text-gray-100 text-sm"
                          placeholder={`Enter ${variable.name}`}
                          required={variable.required}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div>
                <Label className="text-gray-300">Prompt</Label>
                <Textarea
                  value={step.config.prompt || ''}
                  onChange={(e) =>
                    updateStep(step.id, { config: { ...step.config, prompt: e.target.value } })
                  }
                  className="mt-1 bg-gray-800 border-gray-700 text-gray-100 min-h-[100px]"
                  placeholder="Enter your prompt here. Use variables like step_0_output"
                />
              </div>
            )}
            
            <div>
              <Label className="text-gray-300">Model</Label>
              <Input
                value={step.config.model || 'gpt-4o'}
                onChange={(e) =>
                  updateStep(step.id, { config: { ...step.config, model: e.target.value } })
                }
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                placeholder="e.g., gpt-4o"
              />
            </div>
            <div>
              <Label className="text-gray-300">Max Tokens</Label>
              <Input
                type="number"
                value={step.config.max_tokens || 1000}
                onChange={(e) =>
                  updateStep(step.id, { config: { ...step.config, max_tokens: parseInt(e.target.value) } })
                }
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
              />
            </div>
          </div>
        );

      case 'http':
        return (
          <div className="space-y-3">
            <div>
              <Label className="text-gray-300">Method</Label>
              <Select
                value={step.config.method || 'GET'}
                onValueChange={(value) =>
                  updateStep(step.id, { config: { ...step.config, method: value } })
                }
              >
                <SelectTrigger className="mt-1 bg-gray-800 border-gray-700 text-gray-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="GET">GET</SelectItem>
                  <SelectItem value="POST">POST</SelectItem>
                  <SelectItem value="PUT">PUT</SelectItem>
                  <SelectItem value="PATCH">PATCH</SelectItem>
                  <SelectItem value="DELETE">DELETE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-gray-300">URL</Label>
              <Input
                value={step.config.url || ''}
                onChange={(e) =>
                  updateStep(step.id, { config: { ...step.config, url: e.target.value } })
                }
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                placeholder="https://api.example.com/endpoint"
              />
            </div>
            <div>
              <Label className="text-gray-300">Headers (JSON)</Label>
              <Textarea
                value={JSON.stringify(step.config.headers || {}, null, 2)}
                onChange={(e) => {
                  try {
                    const headers = JSON.parse(e.target.value);
                    updateStep(step.id, { config: { ...step.config, headers } });
                  } catch (err) {
                    // Invalid JSON, don't update - user is still typing
                    console.debug('Invalid JSON in headers:', err.message);
                  }
                }}
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100 font-mono text-xs"
                placeholder='{"Content-Type": "application/json"}'
              />
            </div>
            <div>
              <Label className="text-gray-300">Body (JSON)</Label>
              <Textarea
                value={JSON.stringify(step.config.body || {}, null, 2)}
                onChange={(e) => {
                  try {
                    const body = JSON.parse(e.target.value);
                    updateStep(step.id, { config: { ...step.config, body } });
                  } catch (err) {
                    // Invalid JSON, don't update - user is still typing
                    console.debug('Invalid JSON in body:', err.message);
                  }
                }}
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100 font-mono text-xs"
                placeholder='{"key": "value"}'
              />
            </div>
          </div>
        );

      case 'log':
        return (
          <div>
            <Label className="text-gray-300">Message</Label>
            <Textarea
              value={step.config.message || ''}
              onChange={(e) =>
                updateStep(step.id, { config: { ...step.config, message: e.target.value } })
              }
              className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
              placeholder="Enter log message. Use variables like step_0_output"
            />
          </div>
        );

      case 'transform':
        return (
          <div>
            <Label className="text-gray-300">Transformation (JSON)</Label>
            <Textarea
              value={step.config.transformation || ''}
              onChange={(e) =>
                updateStep(step.id, { config: { ...step.config, transformation: e.target.value } })
              }
              className="mt-1 bg-gray-800 border-gray-700 text-gray-100 font-mono text-xs min-h-[100px]"
              placeholder="Define your data transformation"
            />
          </div>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 text-xl">Loading workflow...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="workflow-editor">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-100">
            {isNew ? 'Create Workflow' : 'Edit Workflow'}
          </h1>
          <p className="text-gray-400 mt-1">Design your automation workflow</p>
        </div>
        <div className="flex space-x-3">
          <Button
            onClick={() => navigate('/workflows')}
            variant="outline"
            className="border-gray-700 text-gray-300"
            data-testid="cancel-button"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="bg-cyan-500 hover:bg-cyan-600"
            data-testid="save-workflow-button"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save
              </>
            )}
          </Button>
          {!isNew && (
            <Button
              onClick={handleRun}
              disabled={running}
              className="bg-green-500 hover:bg-green-600"
              data-testid="run-workflow-button"
            >
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Run
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert className="bg-red-500/10 border-red-500/50 text-red-400" data-testid="editor-error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Workflow Info */}
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle className="text-gray-100">Workflow Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="name" className="text-gray-300">Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                  placeholder="My Workflow"
                  data-testid="workflow-name-input"
                />
              </div>
              <div>
                <Label htmlFor="description" className="text-gray-300">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                  placeholder="Describe what this workflow does"
                  data-testid="workflow-description-input"
                />
              </div>
              <div>
                <Label htmlFor="tags" className="text-gray-300">Tags (comma-separated)</Label>
                <Input
                  id="tags"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                  placeholder="content, automation, design"
                  data-testid="workflow-tags-input"
                />
              </div>
              <div>
                <Label htmlFor="status" className="text-gray-300">Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="mt-1 bg-gray-800 border-gray-700 text-gray-100" data-testid="workflow-status-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Steps */}
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-gray-100">Workflow Steps</CardTitle>
                <Button
                  onClick={addStep}
                  size="sm"
                  className="bg-cyan-500 hover:bg-cyan-600"
                  data-testid="add-step-button"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Step
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {steps.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <p>No steps yet. Add your first step to get started.</p>
                </div>
              ) : (
                <div className="space-y-3" data-testid="steps-list">
                  {steps.map((step, index) => (
                    <div
                      key={step.id}
                      className="bg-gray-800 border border-gray-700 rounded-lg p-4"
                      data-testid={`step-${index}`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-3 flex-1">
                          <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
                            Step {index + 1}
                          </Badge>
                          <ChevronRight className="w-4 h-4 text-gray-500" />
                          <span className="text-gray-300 font-medium">{step.name}</span>
                          <Badge variant="outline" className="bg-gray-900 border-gray-600 text-gray-400">
                            {step.type}
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Button
                            onClick={() => moveStep(index, 'up')}
                            disabled={index === 0}
                            size="sm"
                            variant="ghost"
                            className="text-gray-400"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </Button>
                          <Button
                            onClick={() => moveStep(index, 'down')}
                            disabled={index === steps.length - 1}
                            size="sm"
                            variant="ghost"
                            className="text-gray-400"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </Button>
                          <Button
                            onClick={() => deleteStep(step.id)}
                            size="sm"
                            variant="ghost"
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                            data-testid={`delete-step-${index}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      {expandedStep === step.id && (
                        <div className="space-y-3 pt-3 border-t border-gray-700">
                          <div>
                            <Label className="text-gray-300">Step Name</Label>
                            <Input
                              value={step.name}
                              onChange={(e) => updateStep(step.id, { name: e.target.value })}
                              className="mt-1 bg-gray-900 border-gray-600 text-gray-100"
                            />
                          </div>
                          <div>
                            <Label className="text-gray-300">Step Type</Label>
                            <Select
                              value={step.type}
                              onValueChange={(value) => updateStep(step.id, { type: value, config: {} })}
                            >
                              <SelectTrigger className="mt-1 bg-gray-900 border-gray-600 text-gray-100">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-gray-800 border-gray-700">
                                <SelectItem value="ai">AI Call</SelectItem>
                                <SelectItem value="http">HTTP Request</SelectItem>
                                <SelectItem value="log">Log Message</SelectItem>
                                <SelectItem value="transform">Transform Data</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          {renderStepConfig(step)}
                        </div>
                      )}

                      <Button
                        onClick={() =>
                          setExpandedStep(expandedStep === step.id ? null : step.id)
                        }
                        variant="ghost"
                        size="sm"
                        className="w-full mt-3 text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10"
                      >
                        {expandedStep === step.id ? 'Collapse' : 'Configure'}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar - Help */}
        <div className="space-y-6">
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle className="text-gray-100">Step Types</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <h4 className="font-medium text-cyan-400 mb-1">AI Call</h4>
                <p className="text-gray-400">Call AI models (GPT, Claude, etc.) with a prompt</p>
              </div>
              <div>
                <h4 className="font-medium text-cyan-400 mb-1">HTTP Request</h4>
                <p className="text-gray-400">Make API calls to external services</p>
              </div>
              <div>
                <h4 className="font-medium text-cyan-400 mb-1">Log Message</h4>
                <p className="text-gray-400">Write messages to the run log</p>
              </div>
              <div>
                <h4 className="font-medium text-cyan-400 mb-1">Transform Data</h4>
                <p className="text-gray-400">Transform and process data between steps</p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle className="text-gray-100">Variables</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              <p className="text-gray-400 mb-2">
                Use variables in your steps with curly braces:
              </p>
              <code className="block bg-gray-800 p-2 rounded text-cyan-400 text-xs">
                {'{'}step_0_output{'}'}
              </code>
              <p className="text-gray-500 mt-2 text-xs">
                Each step's output is available as step_N_output where N is the step number.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default WorkflowEditor;
