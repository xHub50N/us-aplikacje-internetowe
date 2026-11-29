import React from 'react';
import { Tag } from '../../api';
import { X } from 'lucide-react';

interface TagBadgeProps {
  tag: Tag;
  onRemove?: () => void;
  size?: 'sm' | 'md';
}

export const TagBadge: React.FC<TagBadgeProps> = ({ tag, onRemove, size = 'sm' }) => {
  const isSm = size === 'sm';
  const color = tag.color || '#6366f1';

  return (
    <span
      className="task-tag-pill"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: isSm ? '4px' : '5px',
        backgroundColor: `${color}18`,
        border: `1px solid ${color}40`,
        color: color,
        fontSize: isSm ? '10px' : '11.5px',
        fontWeight: 600,
        padding: isSm ? '1px 6px' : '2px 8px',
        borderRadius: '9999px',
        whiteSpace: 'nowrap',
        userSelect: 'none',
        lineHeight: 1.3,
        flexShrink: 0,
      }}
      title={`Etykieta: ${tag.name}`}
    >
      <span
        style={{
          width: isSm ? '5px' : '6px',
          height: isSm ? '5px' : '6px',
          borderRadius: '50%',
          backgroundColor: color,
          flexShrink: 0,
        }}
      />
      <span>{tag.name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            color: color,
            marginLeft: '2px',
            opacity: 0.7,
            transition: 'opacity 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.7')}
          title="Usuń tag"
        >
          <X size={isSm ? 10 : 12} />
        </button>
      )}
    </span>
  );
};
