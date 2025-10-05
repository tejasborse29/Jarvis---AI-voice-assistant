import React, { useState, useRef, useEffect } from 'react';

const WorkspaceArea = ({ content, onContentChange, users }) => {
  const [localContent, setLocalContent] = useState(content);
  const textareaRef = useRef(null);

  useEffect(() => {
    setLocalContent(content);
  }, [content]);

  const handleContentChange = (e) => {
    const newContent = e.target.value;
    setLocalContent(newContent);
    onContentChange(newContent);
  };

  const handleKeyDown = (e) => {
    // Handle tab key
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = textareaRef.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newContent = localContent.substring(0, start) + '  ' + localContent.substring(end);
      setLocalContent(newContent);
      onContentChange(newContent);
      
      // Set cursor position after the inserted spaces
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      }, 0);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* User indicators */}
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            {users.slice(0, 3).map((user, index) => (
              <div
                key={user.socketId}
                className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-medium border-2 border-white"
                title={user.username}
              >
                {user.username.charAt(0).toUpperCase()}
              </div>
            ))}
            {users.length > 3 && (
              <div className="w-8 h-8 bg-gray-400 rounded-full flex items-center justify-center text-white text-xs font-medium border-2 border-white">
                +{users.length - 3}
              </div>
            )}
          </div>
          <span className="text-sm text-gray-600 font-medium">{users.length} user{users.length !== 1 ? 's' : ''} online</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          <span>Real-time sync</span>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1">
        <textarea
          ref={textareaRef}
          value={localContent}
          onChange={handleContentChange}
          onKeyDown={handleKeyDown}
          className="workspace-editor"
          placeholder="Start typing your code, notes, or ideas here...&#10;&#10;This workspace is shared with all team members in real-time.&#10;You can collaborate on code, documentation, or any text content."
          spellCheck={false}
        />
      </div>

      {/* Stats */}
      <div className="mt-4 flex justify-between items-center text-sm text-gray-500 bg-gray-50 p-3 rounded-lg">
        <div>
          Characters: <span className="font-medium text-gray-700">{localContent.length}</span> | 
          Lines: <span className="font-medium text-gray-700">{localContent.split('\n').length}</span>
        </div>
        <div className="text-green-600 font-medium">
          ✓ Synced
        </div>
      </div>
    </div>
  );
};

export default WorkspaceArea;
