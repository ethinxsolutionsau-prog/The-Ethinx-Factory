import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { promptTemplatesAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Plus,
  Edit,
  Trash2,
  Save,
  X,
  FileText,
} from 'lucide-react';

const PromptVault = () => {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  
  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState('');
  const [variables, setVariables] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      const response = await promptTemplatesAPI.list();
      setTemplates(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load prompt templates');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingTemplate(null);
    setName('');
    setCategory('general');
    setDescription('');
    setTemplate('');
    setVariables([]);
    setShowDialog(true);
  };

  const handleEdit = (tmpl) => {
    setEditingTemplate(tmpl);
    setName(tmpl.name);
    setCategory(tmpl.category);
    setDescription(tmpl.description);
    setTemplate(tmpl.template);
    setVariables(tmpl.variables || []);
    setShowDialog(true);
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete template "${name}"?`)) return;

    try {
      await promptTemplatesAPI.delete(id);
      setTemplates(templates.filter((t) => t.id !== id));
    } catch (err) {
      alert('Failed to delete template');
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !template.trim()) {
      setError('Name and template are required');
      return;
    }

    setSaving(true);
    setError('');

    const data = {
      name,
      category,
      description,
      template,
      variables,
    };

    try {
      if (editingTemplate) {
        await promptTemplatesAPI.update(editingTemplate.id, data);
      } else {
        await promptTemplatesAPI.create(data);
      }
      await loadTemplates();
      setShowDialog(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  const addVariable = () => {
    setVariables([...variables, { name: '', type: 'string', required: true }]);
  };

  const updateVariable = (index, field, value) => {
    const newVars = [...variables];
    newVars[index][field] = value;
    setVariables(newVars);
  };

  const removeVariable = (index) => {
    setVariables(variables.filter((_, i) => i !== index));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 text-xl">Loading templates...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="prompt-vault-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-100">Prompt Vault</h1>
          <p className="text-gray-400 mt-1">Manage reusable prompt templates for your workflows</p>
        </div>
        <Button
          onClick={handleCreate}
          className="bg-cyan-500 hover:bg-cyan-600 text-white"
          data-testid="create-template-button"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Template
        </Button>
      </div>

      {error && (
        <Alert className="bg-red-500/10 border-red-500/50 text-red-400">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {templates.length === 0 ? (
        <Card className="bg-gray-900 border-gray-800">
          <CardContent className="py-16 text-center">
            <FileText className="w-16 h-16 mx-auto mb-4 text-gray-500" />
            <p className="text-lg text-gray-500">No templates yet</p>
            <p className="text-sm text-gray-400 mt-2">Create your first prompt template to get started</p>
            <Button
              onClick={handleCreate}
              className="bg-cyan-500 hover:bg-cyan-600 mt-4"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tmpl) => (
            <Card
              key={tmpl.id}
              className="bg-gray-900 border-gray-800 hover:border-cyan-500/30 transition-colors"
              data-testid={`template-card-${tmpl.id}`}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg text-gray-100 mb-2">{tmpl.name}</CardTitle>
                    <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 text-xs">
                      {tmpl.category}
                    </Badge>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Button
                      onClick={() => handleEdit(tmpl)}
                      size="sm"
                      variant="ghost"
                      className="text-gray-400 hover:text-cyan-400"
                      data-testid={`edit-template-${tmpl.id}`}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      onClick={() => handleDelete(tmpl.id, tmpl.name)}
                      size="sm"
                      variant="ghost"
                      className="text-gray-400 hover:text-red-400"
                      data-testid={`delete-template-${tmpl.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-gray-400 text-sm mb-3">
                  {tmpl.description || 'No description'}
                </CardDescription>
                <div className="text-xs text-gray-500">
                  {tmpl.variables?.length > 0 ? (
                    <div>
                      <span className="font-medium">{tmpl.variables.length}</span> variable(s)
                    </div>
                  ) : (
                    <div>No variables</div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-gray-900 border-gray-800 text-gray-100 max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-gray-100">
              {editingTemplate ? 'Edit Template' : 'Create Template'}
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              {editingTemplate ? 'Update your prompt template' : 'Create a new reusable prompt template'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-gray-300">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                placeholder="My Prompt Template"
                data-testid="template-name-input"
              />
            </div>

            <div>
              <Label htmlFor="category" className="text-gray-300">Category</Label>
              <Input
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                placeholder="general"
                data-testid="template-category-input"
              />
            </div>

            <div>
              <Label htmlFor="description" className="text-gray-300">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                placeholder="Describe what this template does"
                data-testid="template-description-input"
              />
            </div>

            <div>
              <Label htmlFor="template" className="text-gray-300">Template</Label>
              <Textarea
                id="template"
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="mt-1 bg-gray-800 border-gray-700 text-gray-100 font-mono text-sm min-h-[150px]"
                placeholder="Write your prompt here. Use {{variable_name}} for variables."
                data-testid="template-body-input"
              />
              <p className="text-xs text-gray-500 mt-1">
                Use double curly braces for variables: {'{{variable_name}}'} 
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-gray-300">Variables</Label>
                <Button
                  onClick={addVariable}
                  size="sm"
                  variant="outline"
                  className="border-gray-700 text-gray-300"
                  data-testid="add-variable-button"
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Add Variable
                </Button>
              </div>

              {variables.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">No variables defined</p>
              ) : (
                <div className="space-y-2">
                  {variables.map((variable, index) => (
                    <div
                      key={variable.name ? `var-${variable.name}-${index}` : `var-new-${index}`}
                      className="flex items-center space-x-2 p-3 bg-gray-800 rounded border border-gray-700"
                    >
                      <Input
                        value={variable.name}
                        onChange={(e) => updateVariable(index, 'name', e.target.value)}
                        placeholder="variable_name"
                        className="flex-1 bg-gray-900 border-gray-600 text-gray-100 text-sm"
                      />
                      <select
                        value={variable.type}
                        onChange={(e) => updateVariable(index, 'type', e.target.value)}
                        className="bg-gray-900 border border-gray-600 text-gray-100 rounded px-2 py-1 text-sm"
                      >
                        <option value="string">String</option>
                        <option value="number">Number</option>
                        <option value="boolean">Boolean</option>
                      </select>
                      <label className="flex items-center space-x-1 text-sm text-gray-300">
                        <input
                          type="checkbox"
                          checked={variable.required}
                          onChange={(e) => updateVariable(index, 'required', e.target.checked)}
                          className="rounded"
                        />
                        <span>Required</span>
                      </label>
                      <Button
                        onClick={() => removeVariable(index)}
                        size="sm"
                        variant="ghost"
                        className="text-red-400 hover:text-red-300"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <Button
                onClick={() => setShowDialog(false)}
                variant="outline"
                className="border-gray-700 text-gray-300"
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-cyan-500 hover:bg-cyan-600"
                data-testid="save-template-button"
              >
                {saving ? (
                  <>Saving...</>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Template
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PromptVault;
