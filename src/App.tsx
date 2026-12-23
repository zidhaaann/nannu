import React, { useState } from 'react';
import { ChatApp } from './components/ChatApp';
import { SetupScreen } from './components/SetupScreen';
import { isSupabaseConfigured } from './lib/supabase';

export const App: React.FC = () => {
  const [previewMode, setPreviewMode] = useState(false);

  if (!isSupabaseConfigured && !previewMode) {
    return <SetupScreen onEnterPreview={() => setPreviewMode(true)} />;
  }

  return (
    <ChatApp
      previewMode={previewMode}
      onExitPreview={() => setPreviewMode(false)}
    />
  );
};

export default App;
