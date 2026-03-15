import { useState, useEffect } from 'react';
import { settingsAPI, profileAPI } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Save, Eye, EyeOff } from 'lucide-react';

const Settings = () => {
  const { user } = useAuth();
  
  // Profile state
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileEmail, setProfileEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  // API Keys state
  const [openaiKey, setOpenaiKey] = useState('');
  const [anthropicKey, setAnthropicKey] = useState('');
  const [showOpenaiKey, setShowOpenaiKey] = useState(false);
  const [showAnthropicKey, setShowAnthropicKey] = useState(false);
  const [keysSaving, setKeysSaving] = useState(false);
  const [keysError, setKeysError] = useState('');
  const [keysSuccess, setKeysSuccess] = useState('');

  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.get();
      setSettings(response.data);
    } catch (err) {
      console.error('Failed to load settings', err);
    } finally {
      setLoading(false);
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (newPassword && newPassword !== confirmPassword) {
      setProfileError('New passwords do not match');
      return;
    }

    if (newPassword && newPassword.length < 6) {
      setProfileError('Password must be at least 6 characters');
      return;
    }

    setProfileSaving(true);

    try {
      const data = {
        name: profileName,
        email: profileEmail,
      };

      if (newPassword) {
        data.current_password = currentPassword;
        data.new_password = newPassword;
      }

      await profileAPI.update(data);
      setProfileSuccess('Profile updated successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setProfileError(err.response?.data?.detail || 'Failed to update profile');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleKeysUpdate = async (e) => {
    e.preventDefault();
    setKeysError('');
    setKeysSuccess('');
    setKeysSaving(true);

    try {
      const data = {};
      if (openaiKey) data.openai_api_key = openaiKey;
      if (anthropicKey) data.anthropic_api_key = anthropicKey;

      if (Object.keys(data).length === 0) {
        setKeysError('Please enter at least one API key');
        setKeysSaving(false);
        return;
      }

      await settingsAPI.updateAPIKeys(data);
      setKeysSuccess('API keys updated successfully');
      setOpenaiKey('');
      setAnthropicKey('');
      await loadSettings();
    } catch (err) {
      setKeysError(err.response?.data?.detail || 'Failed to update API keys');
    } finally {
      setKeysSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 text-xl">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div>
        <h1 className="text-3xl font-bold text-gray-100">Settings</h1>
        <p className="text-gray-400 mt-1">Manage your account and integrations</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="bg-gray-900 border border-gray-800">
          <TabsTrigger value="profile" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400" data-testid="tab-profile">
            Profile
          </TabsTrigger>
          <TabsTrigger value="keys" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400" data-testid="tab-api-keys">
            API Keys
          </TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile">
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle className="text-gray-100">Profile Information</CardTitle>
              <CardDescription className="text-gray-400">
                Update your account details and password
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleProfileUpdate} className="space-y-4">
                {profileError && (
                  <Alert className="bg-red-500/10 border-red-500/50 text-red-400" data-testid="profile-error">
                    <AlertDescription>{profileError}</AlertDescription>
                  </Alert>
                )}
                {profileSuccess && (
                  <Alert className="bg-green-500/10 border-green-500/50 text-green-400" data-testid="profile-success">
                    <AlertDescription>{profileSuccess}</AlertDescription>
                  </Alert>
                )}

                <div>
                  <Label htmlFor="name" className="text-gray-300">Name</Label>
                  <Input
                    id="name"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                    data-testid="profile-name-input"
                  />
                </div>

                <div>
                  <Label htmlFor="email" className="text-gray-300">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                    data-testid="profile-email-input"
                  />
                </div>

                <div className="border-t border-gray-800 pt-4 mt-6">
                  <h3 className="text-lg font-medium text-gray-200 mb-4">Change Password</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="currentPassword" className="text-gray-300">Current Password</Label>
                      <Input
                        id="currentPassword"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                        data-testid="current-password-input"
                      />
                    </div>

                    <div>
                      <Label htmlFor="newPassword" className="text-gray-300">New Password</Label>
                      <Input
                        id="newPassword"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                        data-testid="new-password-input"
                      />
                    </div>

                    <div>
                      <Label htmlFor="confirmPassword" className="text-gray-300">Confirm New Password</Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="mt-1 bg-gray-800 border-gray-700 text-gray-100"
                        data-testid="confirm-password-input"
                      />
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={profileSaving}
                  className="bg-cyan-500 hover:bg-cyan-600"
                  data-testid="save-profile-button"
                >
                  {profileSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Changes
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* API Keys Tab */}
        <TabsContent value="keys">
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle className="text-gray-100">API Keys</CardTitle>
              <CardDescription className="text-gray-400">
                Configure your external service API keys for workflow integrations
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleKeysUpdate} className="space-y-4">
                {keysError && (
                  <Alert className="bg-red-500/10 border-red-500/50 text-red-400" data-testid="keys-error">
                    <AlertDescription>{keysError}</AlertDescription>
                  </Alert>
                )}
                {keysSuccess && (
                  <Alert className="bg-green-500/10 border-green-500/50 text-green-400" data-testid="keys-success">
                    <AlertDescription>{keysSuccess}</AlertDescription>
                  </Alert>
                )}

                {/* Current Keys Display */}
                {settings?.api_keys && Object.keys(settings.api_keys).length > 0 && (
                  <div className="bg-gray-800 p-4 rounded-lg border border-gray-700 mb-4">
                    <p className="text-sm text-gray-400 mb-2">Current API Keys:</p>
                    <div className="space-y-2">
                      {Object.entries(settings.api_keys).map(([key, value]) => (
                        <div key={key} className="flex items-center justify-between text-sm">
                          <span className="text-gray-300 capitalize">{key.replace(/_/g, ' ')}:</span>
                          <span className="text-cyan-400 font-mono text-xs">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <Label htmlFor="openaiKey" className="text-gray-300">OpenAI API Key</Label>
                  <div className="relative mt-1">
                    <Input
                      id="openaiKey"
                      type={showOpenaiKey ? 'text' : 'password'}
                      value={openaiKey}
                      onChange={(e) => setOpenaiKey(e.target.value)}
                      className="bg-gray-800 border-gray-700 text-gray-100 pr-10"
                      placeholder="sk-..."                      data-testid="openai-key-input"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOpenaiKey(!showOpenaiKey)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-300"
                    >
                      {showOpenaiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Used for AI workflow steps. Get your key from{' '}
                    <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:text-cyan-300">
                      OpenAI Dashboard
                    </a>
                  </p>
                </div>

                <div>
                  <Label htmlFor="anthropicKey" className="text-gray-300">Anthropic API Key</Label>
                  <div className="relative mt-1">
                    <Input
                      id="anthropicKey"
                      type={showAnthropicKey ? 'text' : 'password'}
                      value={anthropicKey}
                      onChange={(e) => setAnthropicKey(e.target.value)}
                      className="bg-gray-800 border-gray-700 text-gray-100 pr-10"
                      placeholder="sk-ant-..."                      data-testid="anthropic-key-input"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAnthropicKey(!showAnthropicKey)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-300"
                    >
                      {showAnthropicKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Optional. Get your key from{' '}
                    <a href="https://console.anthropic.com/" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:text-cyan-300">
                      Anthropic Console
                    </a>
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={keysSaving}
                  className="bg-cyan-500 hover:bg-cyan-600"
                  data-testid="save-keys-button"
                >
                  {keysSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save API Keys
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Settings;
